import { classroomApi, readSession } from './classroom.ts';
import { sqliteClassroom, type ClassroomStore } from './classroomStore.ts';
export { SchoolClassroom };

import { chessOutcome, gamePosition, isBoardGame, mangalaStartingStones, validTurn, type Action, type Player } from '../src/games/boardGames.ts';
import type { RoomSnapshot } from '../src/games/roomProtocol.ts';
import { createChessClock, flagChessClock, isTimeControl, switchChessClock, timeoutOutcome } from '../src/games/chess/chessClock.ts';
import type { RoomActivity } from '../src/classroom/protocol.ts';

const ROOM_TTL = 48 * 60 * 60 * 1000;
// Mangala rooms stored before the four-stone rules had no initial-count field.
const legacyMangalaStones = 6;
const CODE = /^[A-F0-9]{10}$/;
const TOKEN = /^[0-9a-f]{32}$/;
const randomId = () => crypto.randomUUID().replaceAll('-', '');

const studentHeader = 'X-Zekalig-Student-Id';
const sessionHeader = 'X-Zekalig-Classroom-Authorization';
type Room = RoomSnapshot & { tokens: [string, string | null]; studentIds?: RoomActivity['studentIds'] };
type RoomGateway = Bindings['GAME_ROOMS'];
type ClassroomStub = ReturnType<NonNullable<Bindings['CLASSROOM']>['getByName']>;
const schoolUrl = 'https://school.internal';

export interface RoomTransaction {
  get<T>(key: string): Promise<T | undefined>;
  put<T>(key: string, value: T): Promise<void>;
  setAlarm(time: number): Promise<void>;
}
export interface RoomStorage extends RoomTransaction {
  transaction<T>(callback: (transaction: RoomTransaction) => Promise<T>): Promise<T>;
  deleteAll(): Promise<void>;
}
interface Bindings {
  CLASSROOM?: { getByName(name: string): { fetch(request: Request): Promise<Response> } };
  ZEKALIG_TEACHER_PASSWORD?: string;
  GAME_ROOMS: { getByName(code: string): { fetch(request: Request): Promise<Response> } };
  ASSETS: { fetch(request: Request): Promise<Response> };
}

function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}
function fail(message: string, status: number) {
  return json({ error: message }, status);
}
function snapshot({ code, game, ready, moves, clock, mangalaStones }: Room, now = Date.now()): RoomSnapshot {
  return { code, game, ready, moves, ...(game === 'mangala' && { mangalaStones: mangalaStones ?? legacyMangalaStones }), ...(clock && { clock, serverNow: now }) };
}

export class GameRoom {
  private context: {
    storage: Pick<RoomStorage, 'transaction' | 'deleteAll'>;
    track?: (activity: RoomActivity) => Promise<void>;
  };
  private env?: Bindings;

  constructor(context: {
    storage: Pick<RoomStorage, 'transaction' | 'deleteAll'>;
    track?: (activity: RoomActivity) => Promise<void>;
  }, env?: Bindings) {
    this.context = context;
    this.env = env;
  }

  private async save(storage: RoomTransaction, room: Room, response: Response) {
    const updatedAt = Date.now();
    const expiresAt = updatedAt + ROOM_TTL;
    await storage.put('room', room);
    await storage.setAlarm(expiresAt);
    const position = gamePosition(room.game, room.moves, room.game === 'mangala' ? room.mangalaStones ?? legacyMangalaStones : undefined);
    const flagged = room.clock?.flagged;
    const outcome = 'outcome' in position ? position.outcome :
      flagged != null ? timeoutOutcome(position, flagged) : chessOutcome(position);
    return { response, activity: {
      code: room.code, game: room.game, studentIds: room.studentIds ?? [null, null],
      ready: room.ready, moveCount: room.moves.length, outcome, updatedAt, expiresAt,
    } satisfies RoomActivity };
  }

  private async track(activity: RoomActivity) {
    if (this.context.track) return this.context.track(activity);
    const school = this.env?.CLASSROOM?.getByName('school');
    if (!school) return;
    const response = await school.fetch(new Request(schoolUrl + '/internal/room-activity', {
      method: 'POST', body: JSON.stringify(activity),
    }));
    if (!response.ok) throw new Error('Room activity could not be saved');
  }

  async fetch(request: Request) {
    const path = new URL(request.url).pathname.split('/');
    const code = path[3];
    const operation = path[4] ?? '';
    const auth = request.headers.get('Authorization')?.match(/^Bearer (\w+)$/)?.[1];
    let body: { game?: unknown; move?: unknown; revision?: unknown; timeControl?: unknown };
    try {
      const text = request.method === 'POST' ? await request.text() : '';
      if (text.length > 1024) return fail('İstek çok büyük.', 413);
      body = text ? JSON.parse(text) : {};
      if (!body || typeof body !== 'object' || Array.isArray(body)) return fail('Geçersiz istek.', 400);
    } catch {
      return fail('Geçersiz istek.', 400);
    }

    const studentId = request.headers.get(studentHeader);
    const result = await this.context.storage.transaction(async (storage) => {
      const room = await storage.get<Room>('room');
      if (operation === 'create' && request.method === 'POST') {
        if (room) return fail('Oda kodu kullanımda.', 409);
        if (!isBoardGame(body.game)) return fail('Geçersiz oyun.', 400);
        if (body.timeControl !== undefined && (body.game !== 'chess' || !isTimeControl(body.timeControl))) {
          return fail('Geçersiz süre ayarı.', 400);
        }
        const clock = body.game === 'chess' && isTimeControl(body.timeControl) ? createChessClock(body.timeControl) : null;
        const token = randomId();
        const created: Room = { code, game: body.game, ready: false, moves: [], tokens: [token, null], studentIds: [studentId, null],
          ...(body.game === 'mangala' && { mangalaStones: mangalaStartingStones }), ...(clock && { clock }) };
        return this.save(storage, created, json({ room: snapshot(created), token, side: 0 }, 201));
      }
      if (!room) return fail('Oda bulunamadı veya süresi doldu.', 404);

      const player: Player | null = !auth || !TOKEN.test(auth) ? null :
        room.tokens[0] === auth ? 0 : room.tokens[1] === auth ? 1 : null;
      if (operation === 'join' && request.method === 'POST') {
        if (player !== null) {
          const response = json({ room: snapshot(room), token: auth, side: player });
          if (!studentId || room.studentIds?.[player]) return response;
          room.studentIds ??= [null, null];
          room.studentIds[player] = studentId;
          return this.save(storage, room, response);
        }
        if (room.ready) return fail('Bu oda dolu.', 409);
        const token = randomId();
        room.tokens[1] = token;
        room.ready = true;
        if (room.clock) room.clock.runningSince = Date.now();
        room.studentIds ??= [null, null];
        room.studentIds[1] = studentId;
        return this.save(storage, room, json({ room: snapshot(room), token, side: 1 }));
      }
      if (player === null) return fail('Bu oda oturumuna erişilemiyor.', 403);
      const reading = operation === '' && request.method === 'GET';
      const moving = operation === 'move' && request.method === 'POST';
      const now = Date.now();
      const turn: Player = room.moves.length % 2 === 0 ? 0 : 1;
      if (room.clock && (reading || moving)) {
        const clock = flagChessClock(room.clock, turn, now);
        if (clock !== room.clock) {
          room.clock = clock;
          return this.save(storage, room, json({ room: snapshot(room, now) }));
        }
        if (clock.flagged !== null) return json({ room: snapshot(room, now) });
      }
      if (reading) return json({ room: snapshot(room, now) });
      if (moving) {
        if (!room.ready) return fail('Diğer oyuncuyu bekleyin.', 409);
        if (body.revision !== room.moves.length) return fail('Tahta güncellendi. Hamlenizi yeniden seçin.', 409);
        if (room.moves.length >= 1000) return fail('Bu oda hamle sınırına ulaştı. Yeni bir oda açın.', 409);
        const mangalaStones = room.game === 'mangala' ? room.mangalaStones ?? legacyMangalaStones : undefined;
        if (!validTurn(room.game, room.moves, player, body.move, mangalaStones)) return fail('Bu hamle geçerli değil.', 400);
        room.moves.push(body.move as Action);
        if (room.clock) {
          const position = gamePosition('chess', room.moves);
          const finished = 'board' in position && chessOutcome(position) !== null;
          room.clock = switchChessClock(room.clock, player, now, finished);
        }
        return this.save(storage, room, json({ room: snapshot(room, now) }));
      }
      return fail('İşlem bulunamadı.', 404);
    });
    if (result instanceof Response) return result;
    try { await this.track(result.activity); }
    catch { console.warn('ZekaLig room activity write failed'); }
    return result.response;
  }

  async alarm() {
    await this.context.storage.deleteAll();
  }
}

class SchoolClassroom {
  private classroom: ClassroomStore;
  private env: Bindings;

  constructor(context: { storage: { sql: { exec(statement: string, ...bindings: (string | number | null)[]): Iterable<unknown> } } },
    env: Bindings) {
    this.env = env;
    this.classroom = sqliteClassroom({ query: <T,>(statement: string, ...bindings: (string | number | null)[]) =>
      Array.from(context.storage.sql.exec(statement, ...bindings)) as T[] });
  }

  async fetch(request: Request) {
    const path = new URL(request.url).pathname;
    if (path === '/internal/room-student') {
      const session = await readSession(request, this.classroom, this.env.ZEKALIG_TEACHER_PASSWORD);
      return json({ studentId: session?.role === 'student' ? session.id : null });
    }
    if (path === '/internal/room-activity') {
      await this.classroom.recordRoom(await request.json() as RoomActivity);
      return json({ saved: true });
    }
    return classroomApi(request, this.classroom, this.env.ZEKALIG_TEACHER_PASSWORD,
      request.headers.get('CF-Connecting-IP') ?? undefined);
  }
}

export default {
  async fetch(request: Request, env: Bindings): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/classroom/')) {
      if (Number(request.headers.get('Content-Length') ?? 0) > 2048) return fail('İstek çok büyük.', 413);
      return env.CLASSROOM?.getByName('school').fetch(request) ?? fail('Sınıf paneli kullanılamıyor.', 503);
    }
    if (url.pathname !== '/api/game-rooms' && !url.pathname.startsWith('/api/game-rooms/')) {
      return env.ASSETS.fetch(request);
    }
    const classroom = env.CLASSROOM?.getByName('school');
    return gameRoomRequest(request, env.GAME_ROOMS, classroom && (async (auth) => identifyStudent(classroom, auth)));
  },
};

async function identifyStudent(classroom: ClassroomStub, auth: Request) {
  const response = await classroom.fetch(new Request(schoolUrl + '/internal/room-student', { headers: auth.headers }));
  if (!response.ok) return null;
  const result = await response.json() as { studentId: string | null };
  return result.studentId;
}

export async function gameRoomRequest(request: Request, rooms: RoomGateway, identify?: (auth: Request) => Promise<string | null>) {
  const url = new URL(request.url);
  const origin = request.headers.get('Origin');
  if (origin && origin !== url.origin) return fail('Bu kaynaktan oyun odasına erişilemiyor.', 403);
  const declaredLength = Number(request.headers.get('Content-Length') ?? 0);
  if (declaredLength > 1024) return fail('İstek çok büyük.', 413);
  const creating = url.pathname === '/api/game-rooms' && request.method === 'POST';
  const match = url.pathname.match(/^\/api\/game-rooms\/([^/]+)(?:\/(join|move))?$/);
  if (!creating && (!match || !CODE.test(match[1]))) return fail('Geçerli bir oda kodu girin.', 400);

  const headers = new Headers(request.headers);
  headers.delete(studentHeader);
  headers.delete(sessionHeader);
  headers.delete('cookie');
  if (identify && request.method === 'POST' && (creating || match?.[2] === 'join')) {
    const auth = new Headers();
    const classroomToken = request.headers.get(sessionHeader);
    const cookie = request.headers.get('cookie');
    if (classroomToken) auth.set('Authorization', classroomToken);
    if (cookie) auth.set('Cookie', cookie);
    if (classroomToken || cookie) {
      try {
        const studentId = await identify(new Request(url.origin, { headers: auth }));
        if (studentId) headers.set(studentHeader, studentId);
      } catch { console.warn('ZekaLig room student lookup failed'); }
    }
  }
  const code = creating ? randomId().slice(0, 10).toUpperCase() : match![1];
  if (creating) url.pathname = '/api/game-rooms/' + code + '/create';
  return rooms.getByName(code).fetch(new Request(url, {
    method: request.method,
    headers,
    body: request.method === 'POST' ? await request.text() : undefined,
  }));
}
