import { classroomApi } from './classroom';
import { sqliteClassroom, type ClassroomStore } from './classroomStore';
export { SchoolClassroom };

import { isBoardGame, validTurn, type Action, type Player } from '../src/games/boardGames';
import type { RoomSnapshot } from '../src/games/roomProtocol';

const ROOM_TTL = 48 * 60 * 60 * 1000;
const CODE = /^[A-F0-9]{10}$/;
const TOKEN = /^[0-9a-f]{32}$/;
const randomId = () => crypto.randomUUID().replaceAll('-', '');

type Room = RoomSnapshot & { tokens: [string, string | null] };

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
function snapshot({ code, game, ready, moves }: Room): RoomSnapshot {
  return { code, game, ready, moves };
}

export class GameRoom {
  constructor(private context: { storage: Pick<RoomStorage, 'transaction' | 'deleteAll'> }) {}

  async fetch(request: Request) {
    const path = new URL(request.url).pathname.split('/');
    const code = path[3];
    const operation = path[4] ?? '';
    const auth = request.headers.get('Authorization')?.match(/^Bearer (\w+)$/)?.[1];
    let body: { game?: unknown; move?: unknown; revision?: unknown };
    try {
      const text = request.method === 'POST' ? await request.text() : '';
      if (text.length > 1024) return fail('İstek çok büyük.', 413);
      body = text ? JSON.parse(text) : {};
      if (!body || typeof body !== 'object' || Array.isArray(body)) return fail('Geçersiz istek.', 400);
    } catch {
      return fail('Geçersiz istek.', 400);
    }

    return this.context.storage.transaction(async (storage) => {
      const room = await storage.get<Room>('room');
      if (operation === 'create' && request.method === 'POST') {
        if (room) return fail('Oda kodu kullanımda.', 409);
        if (!isBoardGame(body.game)) return fail('Geçersiz oyun.', 400);
        const token = randomId();
        const created: Room = { code, game: body.game, ready: false, moves: [], tokens: [token, null] };
        await storage.put('room', created);
        await storage.setAlarm(Date.now() + ROOM_TTL);
        return json({ room: snapshot(created), token, side: 0 }, 201);
      }
      if (!room) return fail('Oda bulunamadı veya süresi doldu.', 404);

      const player: Player | null = !auth || !TOKEN.test(auth) ? null :
        room.tokens[0] === auth ? 0 : room.tokens[1] === auth ? 1 : null;
      if (operation === 'join' && request.method === 'POST') {
        if (player !== null) return json({ room: snapshot(room), token: auth, side: player });
        if (room.ready) return fail('Bu oda dolu.', 409);
        const token = randomId();
        room.tokens[1] = token;
        room.ready = true;
        await storage.put('room', room);
        await storage.setAlarm(Date.now() + ROOM_TTL);
        return json({ room: snapshot(room), token, side: 1 });
      }
      if (player === null) return fail('Bu oda oturumuna erişilemiyor.', 403);
      if (operation === '' && request.method === 'GET') return json({ room: snapshot(room) });
      if (operation === 'move' && request.method === 'POST') {
        if (!room.ready) return fail('Diğer oyuncuyu bekleyin.', 409);
        if (body.revision !== room.moves.length) return fail('Tahta güncellendi. Hamlenizi yeniden seçin.', 409);
        if (room.moves.length >= 1000) return fail('Bu oda hamle sınırına ulaştı. Yeni bir oda açın.', 409);
        if (!validTurn(room.game, room.moves, player, body.move)) return fail('Bu hamle geçerli değil.', 400);
        room.moves.push(body.move as Action);
        await storage.put('room', room);
        await storage.setAlarm(Date.now() + ROOM_TTL);
        return json({ room: snapshot(room) });
      }
      return fail('İşlem bulunamadı.', 404);
    });
  }

  async alarm() {
    await this.context.storage.deleteAll();
  }
}

class SchoolClassroom {
  private classroom: ClassroomStore;

  constructor(context: { storage: { sql: { exec(statement: string, ...bindings: (string | number | null)[]): Iterable<unknown> } } },
    private env: Bindings) {
    this.classroom = sqliteClassroom({ query: <T,>(statement: string, ...bindings: (string | number | null)[]) =>
      Array.from(context.storage.sql.exec(statement, ...bindings)) as T[] });
  }

  fetch(request: Request) {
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
    return gameRoomRequest(request, env.GAME_ROOMS);
  },
};

export async function gameRoomRequest(request: Request, rooms: Bindings['GAME_ROOMS']) {
  const url = new URL(request.url);
  const origin = request.headers.get('Origin');
  if (origin && origin !== url.origin) return fail('Bu kaynaktan oyun odasına erişilemiyor.', 403);
  const declaredLength = Number(request.headers.get('Content-Length') ?? 0);
  if (declaredLength > 1024) return fail('İstek çok büyük.', 413);
  if (url.pathname === '/api/game-rooms' && request.method === 'POST') {
    const code = randomId().slice(0, 10).toUpperCase();
    url.pathname = '/api/game-rooms/' + code + '/create';
    const bodyText = await request.text();
    return rooms.getByName(code).fetch(new Request(url.href, {
      method: 'POST',
      headers: request.headers,
      body: bodyText,
    }));
  }
  const match = url.pathname.match(/^\/api\/game-rooms\/([^/]+)(?:\/(join|move))?$/);
  if (!match || !CODE.test(match[1])) return fail('Geçerli bir oda kodu girin.', 400);
  return rooms.getByName(match[1]).fetch(request);
}
