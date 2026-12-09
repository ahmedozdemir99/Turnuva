import { createHash, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { boardTitles, chessOutcome, gamePosition, isBoardGame, validTurn } from '../src/games/boardGames.ts';
import type { Action, BoardGame, Outcome, Player } from '../src/games/boardGames.ts';
import { archiveChessPgn } from '../src/games/chess/archiveNotation.ts';
import { isManagedFixture, isPublicFixture, type ManagedFixture, type PublicFixture, type TeacherPublication } from '../src/live/publicFixtures.ts';

export const LIVE_GAMES = Object.freeze(Object.keys(boardTitles) as BoardGame[]);
export const LIVE_MIN_PLAYERS = 2;
export const LIVE_MAX_PLAYERS = 16;
export const LIVE_TTL_MS = 24 * 60 * 60 * 1000;
export const LIVE_MAX_MATCH_ACTIONS = 400;

type TournamentStatus = 'waiting' | 'active' | 'finished' | 'cancelled';
type MatchStatus = 'pending' | 'active' | 'done';
type MatchSummary = {
  id: string;
  round: number;
  players: [number, number];
  status: MatchStatus;
  /** Omitted until final; null is a draw. */
  winner?: number | null;
  teacherDecision?: number;
};
type StoredMatch = MatchSummary & { moves: Action[]; turn: Player };
export type StudentLabel = {name:string;classroom:string};
export type LiveState = {
  id: string;
  game: BoardGame;
  expiresAt: number;
  hostHash: string;
  teacherTitle?: string;
  publicationHidden?: boolean;
  studentRoom?: { inviteCode: string; capacity: number; joinUntil: number; teacher?: boolean; prepared?: boolean };
  playerHashes: string[];
  studentLabels?: (StudentLabel|null)[];
  status: TournamentStatus;
  round: number;
  matches: StoredMatch[];
};
export type LiveView = {
  id: string;
  game: BoardGame;
  status: TournamentStatus;
  role: 'host' | 'player' | 'viewer';
  player?: number;
  playerCount: number;
  capacity?: number;
  inviteCode?: string;
  joinUntil?: number;
  teacherRoom?: boolean;
  teacherTitle?: string;
  prepared?: boolean;
  roster?: {player:number;name?:string;classroom?:string;member?:string}[];
  round: number;
  matches: MatchSummary[];
  standings: { player: number; played: number; points: number }[];
  playing?: { id: string; side: Player; moves: Action[]; revision: number; turn: Player };
};
export type LiveMutation = {
  kind: 'start' | 'move' | 'join' | 'cancel' | 'prepare' | 'reopen' | 'remove-player' | 'edit-teacher-room' | 'rename-player' | 'set-result' | 'reshuffle';
  token?: string;
  member?: string;
  matchId?: string;
  revision?: number;
  move?: Action;
  title?: unknown;
  game?: unknown;
  capacity?: unknown;
  name?: unknown;
  classroom?: unknown;
  winner?: unknown;
  expectedDecision?: unknown;
  expectedStatus?: unknown;
};

export class LiveError extends Error {
  readonly statusCode: number;
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = 'LiveError';
    this.status = status;
    this.statusCode = status;
  }
}

const secret = () => randomBytes(32).toString('base64url');
const hash = (token: string) => createHash('sha256').update(token).digest('hex');
const matchesToken = (candidate: Buffer, digest: string) => timingSafeEqual(candidate, Buffer.from(digest, 'hex'));
const sameSeat = (m: StoredMatch, n: number) => m.players[0] === n ? 0 : m.players[1] === n ? 1 : undefined;

/** A Berger rotation. Seat 0 is a bye; no synthetic game is created for it. */
function schedule(count: number, order?: readonly number[]): StoredMatch[] {
  const ring = order ? [...order] : Array.from({ length: count }, (_, n) => n + 1);
  if (count % 2) ring.push(0);
  const fixtures: StoredMatch[] = [];
  for (let i = 0; i < ring.length - 1; i++) {
    let board = 0;
    for (let j = 0; j < ring.length / 2; j++) {
      const a = ring[j], b = ring[ring.length - 1 - j];
      if (!a || !b) continue;
      const swap = j === 0 && i % 2 === 1;
      fixtures.push({ id: 'r' + (i + 1) + 'm' + (++board), round: i + 1, players: swap ? [b, a] : [a, b], status: 'pending', moves: [], turn: 0 });
    }
    ring.splice(1, 0, ring.pop()!);
  }
  return fixtures;
}

export function createLiveTournament(game: BoardGame, players: number, now = Date.now()) {
  if (!isBoardGame(game)) throw new LiveError(400, 'Bu oyun canlı turnuvaya uygun değil.');
  if (!Number.isInteger(players) || players < LIVE_MIN_PLAYERS || players > LIVE_MAX_PLAYERS)
    throw new LiveError(400, 'Oyuncu sayısı 2 ile 16 arasında olmalı.');
  const hostToken = secret();
  const playerTokens = Array.from({ length: players }, secret);
  const state: LiveState = {
    id: randomBytes(16).toString('base64url'),
    game,
    expiresAt: now + LIVE_TTL_MS,
    hostHash: hash(hostToken),
    playerHashes: playerTokens.map(hash),
    status: 'waiting',
    round: 0,
    matches: schedule(players),
  };
  return { state, hostToken, playerTokens };
}

export function parseStudentLabel(name:unknown,classroom:unknown):StudentLabel {
  const clean=(input:unknown)=>typeof input==='string'&&input.length<=100?input.normalize('NFKC').trim().replace(/ +/g,' '):'';
  const n=clean(name);
  const c=clean(classroom).toLocaleUpperCase('tr-TR');
  if(n.length<2||n.length>40||!/^\p{L}[\p{L}\p{M} .’'-]*$/u.test(n)) throw new LiveError(400,'Öğrenci adını gir. Soyad gerekmiyor.');
  if(!/^(?:[1-9]|1[0-2])(?:[ .\/-]?[A-ZÇĞİÖŞÜ]{1,3})?$/u.test(c)) throw new LiveError(400,'Sınıfı 8-A gibi yaz.');
  return {name:n,classroom:c};
}

/** Student room: the creator plays as seat 1; no administrator password is collected. */
export function createStudentRoom(game: BoardGame, capacity: number, now = Date.now(), label?: StudentLabel) {
  const { state, hostToken } = createLiveTournament(game, capacity, now);
  state.studentRoom = { inviteCode: randomInt(0,10000).toString().padStart(4,'0'), capacity, joinUntil: now + 30*60*1000 };
  state.playerHashes = [state.hostHash];
  if(label)state.studentLabels=[label];
  state.matches = [];
  return { state, token: hostToken };
}

function parseTeacherTitle(value:unknown) {
  if(value===undefined)return '';
  if(typeof value!=='string'||value.length>100||/[\u0000-\u001f\u007f]/u.test(value))throw new LiveError(400,'En fazla 60 karakterlik bir turnuva adı yaz.');
  const title=value.normalize('NFKC').trim().replace(/ +/g,' ');
  if(title.length>60)throw new LiveError(400,'En fazla 60 karakterlik bir turnuva adı yaz.');
  return title;
}

export function createTeacherRoom(game: BoardGame, capacity:number, now=Date.now(), title?:unknown){
  const room=createStudentRoom(game,capacity,now);
  room.state.studentRoom!.teacher=true;
  room.state.playerHashes=[];
  const name=parseTeacherTitle(title);
  if(name)room.state.teacherTitle=name;
  return room;
}

export function joinStudentRoom(state: LiveState, now=Date.now(), label?: StudentLabel) {
  if (!state.studentRoom || state.status !== 'waiting') throw new LiveError(409, 'Oda başlamış veya kapanmış.');
  if (state.studentRoom.prepared) throw new LiveError(409, 'Katılım kapandı; fikstür hazırlandı.');
  if (now>=state.studentRoom.joinUntil) throw new LiveError(410, 'Davet kodunun süresi doldu. Yeni bir oda aç.');
  if (state.playerHashes.length >= state.studentRoom.capacity) throw new LiveError(409, 'Oda dolu.');
  const token = secret();
  return {state:{...state,playerHashes:[...state.playerHashes,hash(token)],
    ...(label||state.studentLabels ? {studentLabels:[...(state.studentLabels ?? state.playerHashes.map(()=>null)),label??null]} : {})},token};
}

export function requireTeacherRoom(state: LiveState) {
  if(state.studentRoom?.teacher!==true)throw new LiveError(403,'Yalnızca okul ve sınıf turnuvaları öğretmen tarafından yönetilebilir.');
}

function identify(state: LiveState, token?: string, manageTeacher=false): Pick<LiveView, 'role' | 'player'> {
  if(manageTeacher){requireTeacherRoom(state);return {role:'host'};}
  if (!token) return { role: 'viewer' };
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) throw new LiveError(403, 'Turnuva anahtarı geçersiz.');
  const candidate = Buffer.from(hash(token), 'hex');
  const isHost = matchesToken(candidate, state.hostHash);
  let player = 0;
  for (let i = 0; i < state.playerHashes.length; i++)
    if (matchesToken(candidate, state.playerHashes[i])) player = i + 1;
  if (isHost) return { role: 'host', ...(state.studentRoom && !state.studentRoom.teacher && {player:1}) };
  if (player) return { role: 'player', player };
  throw new LiveError(403, 'Turnuva anahtarı geçersiz.');
}

// A room organizer capability is necessary but no longer sufficient for teacher rooms.
export function requiresTeacherSession(state: LiveState, token?: string) {
  return Boolean(state.studentRoom?.teacher && token && matchesToken(Buffer.from(hash(token), 'hex'), state.hostHash));
}

/** This allowlist is shared by the directory projection and privacy tests.
 * The database query only selects these values, not the raw room state. */
export type FixtureDirectoryRow = {
  id: unknown;
  game: unknown;
  status: unknown;
  teacher: unknown;
  prepared: unknown;
  expiresAt: unknown;
  playerCount: unknown;
  hidden?: unknown;
  title?: unknown;
};

export function projectPublicFixture(row: FixtureDirectoryRow, now = Date.now()): PublicFixture | null {
  if(row.teacher!==true || row.hidden===true || typeof row.expiresAt!=='number' || row.expiresAt<=now)return null;
  const status=row.status==='waiting'&&row.prepared===true?'prepared':
    row.status==='active'||row.status==='finished'?row.status:null;
  const fixture={id:row.id,game:row.game,status,createdAt:row.expiresAt-LIVE_TTL_MS,playerCount:row.playerCount};
  return isPublicFixture(fixture)?fixture:null;
}

export function projectManagedFixture(row:FixtureDirectoryRow, now=Date.now()):ManagedFixture|null {
  if(row.teacher!==true||typeof row.expiresAt!=='number'||row.expiresAt<=now)return null;
  const status=row.status==='waiting'&&row.prepared===true?'prepared':row.status;
  const fixture={id:row.id,game:row.game,status,createdAt:row.expiresAt-LIVE_TTL_MS,playerCount:row.playerCount,
    hidden:row.hidden===true,title:typeof row.title==='string'?row.title:''};
  return isManagedFixture(fixture)?fixture:null;
}

export function projectTeacherPublication(row: FixtureDirectoryRow, now=Date.now()):TeacherPublication|null {
  if(row.status!=='finished')return null;
  const entry=projectPublicFixture({...row,hidden:false},now);
  return entry?{...entry,status:'finished',hidden:row.hidden===true}:null;
}

export function projectRememberedStudentFixture(row: FixtureDirectoryRow, ownIds: readonly string[], now = Date.now()): PublicFixture | null {
  if(row.teacher===true || typeof row.id!=='string' || !ownIds.includes(row.id)
    || (row.status!=='active' && row.status!=='finished')
    || typeof row.expiresAt!=='number' || row.expiresAt<=now)return null;
  const fixture={id:row.id,game:row.game,status:row.status,createdAt:row.expiresAt-LIVE_TTL_MS,playerCount:row.playerCount};
  return isPublicFixture(fixture)?fixture:null;
}

export function projectLive(state: LiveState, token?: string, manageTeacher=false): LiveView {
  const identity = identify(state, token, manageTeacher);
  if(identity.role==='viewer'&&state.publicationHidden===true&&state.studentRoom?.teacher&&state.status==='finished')
    throw new LiveError(410,'Bu turnuvanın sonuçları yayından kaldırıldı.');
  const standings = state.playerHashes.map((_, i) => ({ player: i + 1, played: 0, points: 0 }));
  for (const m of state.matches) {
    if (m.status !== 'done') continue;
    for (const p of m.players) {
      const row = standings[p - 1];
      row.played++;
      row.points += m.winner === null ? 0.5 : m.winner === p ? 1 : 0;
    }
  }
  standings.sort((a, b) => b.points - a.points || a.player - b.player);
  const next = identity.player === undefined ? undefined : state.matches.find(m => m.status === 'active' && m.players.includes(identity.player!));
  const roster=identity.role==='viewer'?undefined:state.playerHashes.map((hash,i)=>{
    const showName=identity.role==='host'||identity.player===i+1||state.round>0||state.studentRoom?.prepared;
    return {player:i+1,...(showName&&state.studentLabels?.[i]||{}),...(identity.role==='host'&&{member:hash.slice(0,16)})};
  });
  return {
    id: state.id, game: state.game, status: state.status, ...identity,
    playerCount: state.playerHashes.length,
    ...(state.studentRoom && {capacity:state.studentRoom.capacity,joinUntil:state.studentRoom.joinUntil}),
    ...(state.studentRoom?.teacher && {teacherRoom:true,prepared:!!state.studentRoom.prepared,
      ...(identity.role==='host' && {teacherTitle:state.teacherTitle??''})}),
    ...(state.studentRoom && state.status==='waiting' && !state.studentRoom.prepared && identity.role==='host' && {inviteCode:state.studentRoom.inviteCode}),
    round: state.round,
    matches: state.matches.map(m => ({
      id: m.id, round: m.round, players: [...m.players], status: m.status,
      ...(m.winner !== undefined && { winner: m.winner }),
      ...(m.teacherDecision && {teacherDecision:m.teacherDecision}),
    })),
    standings,
    ...(roster && {roster}),
    ...(next && { playing: { id: next.id, side: sameSeat(next, identity.player!)!, moves: [...next.moves], revision: next.moves.length, turn: next.turn } }),
  };
}

/** Return a chess score sheet only to a participant in this match or its teacher organizer. */
export function projectChessArchive(state:LiveState,matchId:string,token?:string,manageTeacher=false){
  const identity=identify(state,token,manageTeacher);
  const match=state.matches.find(m=>m.id===matchId);
  if(!match||state.game!=='chess'||match.status!=='done'||match.winner===undefined)
    throw new LiveError(404,'Tamamlanmış satranç maçı bulunamadı.');
  if(!(state.studentRoom?.teacher&&identity.role==='host') &&
    (identity.player===undefined||!match.players.includes(identity.player)))
    throw new LiveError(403,'Notasyon yalnızca oyuncular ve düzenleyen öğretmen için açık.');
  const side:Outcome=match.winner===null?'draw':match.winner===match.players[0]?0:1;
  return {pgn:archiveChessPgn(match.moves,side),plies:match.moves.length,decision:match.teacherDecision??0};
}

function beginRound(state: LiveState, round: number) {
  const matches = state.matches.filter(m => m.round === round);
  if (!matches.length) { state.status = 'finished'; return; }
  state.status = 'active';
  state.round = round;
  for (const m of matches) m.status = 'active';
}

function appendAction(state: LiveState, match: StoredMatch, move: Action) {
  match.moves.push(move);
  const position = gamePosition(state.game, match.moves);
  const result: Outcome = 'outcome' in position ? position.outcome : chessOutcome(position);
  match.turn = 'outcome' in position ? position.turn : position.turn() === 'w' ? 0 : 1;
  if (result === null && match.moves.length < LIVE_MAX_MATCH_ACTIONS) return;
  match.status = 'done';
  match.winner = result === null || result === 'draw' ? null : match.players[result];
  if (!state.matches.some(m => m.round === state.round && m.status !== 'done'))
    beginRound(state, state.round + 1);
}

export function mutateLive(state: LiveState, input: LiveMutation, manageTeacher=false): LiveState {
  const identity = identify(state, input.token, manageTeacher);
  if (identity.role === 'viewer') throw new LiveError(403, 'Bu bağlantı salt okunurdur.');
  if (input.kind === 'join') {
    if (identity.role !== 'player') throw new LiveError(403, 'Yalnızca oyuncu bağlantısı kullanılabilir.');
    if (state.status === 'cancelled') throw new LiveError(409, 'Turnuva iptal edildi.');
    return state;
  }
  if(input.kind==='edit-teacher-room'||input.kind==='rename-player'||input.kind==='set-result'){
    if(identity.role!=='host'||!state.studentRoom?.teacher)throw new LiveError(403,'Bu işlem yalnızca turnuvayı düzenleyen öğretmene açık.');
    if(state.status==='cancelled')throw new LiveError(409,'Kapatılmış turnuva düzenlenemez.');
    const next=structuredClone(state);
    if(input.kind==='edit-teacher-room'){
      next.teacherTitle=parseTeacherTitle(input.title);
      if(input.game!==undefined||input.capacity!==undefined){
        if(state.status!=='waiting'||state.studentRoom.prepared)throw new LiveError(409,'Oyun ve kapasite yalnızca fikstür hazırlanmadan önce değiştirilebilir.');
        if(typeof input.game!=='string'||!isBoardGame(input.game))throw new LiveError(400,'Oyun seçimi geçersiz.');
        if(typeof input.capacity!=='number'||!Number.isInteger(input.capacity)||input.capacity<LIVE_MIN_PLAYERS||input.capacity>LIVE_MAX_PLAYERS||input.capacity<state.playerHashes.length)
          throw new LiveError(400,'Kapasite 2–16 arasında ve kayıtlı öğrenci sayısından az olmamalı.');
        next.game=input.game;
        next.studentRoom!.capacity=input.capacity;
      }
      return next;
    }
    if(input.kind==='rename-player'){
      if(typeof input.member!=='string'||!/^[a-f0-9]{16}$/.test(input.member))throw new LiveError(400,'Öğrenci bilgisi geçersiz.');
      const idx=state.playerHashes.findIndex(h=>h.startsWith(input.member!));
      if(idx<0)throw new LiveError(409,'Bu öğrenci artık turnuvada değil.');
      const labels=next.studentLabels??=next.playerHashes.map(()=>null);
      labels[idx]=parseStudentLabel(input.name,input.classroom);
      return next;
    }
    const match=next.matches.find(m=>m.id===input.matchId);
    if(!match)throw new LiveError(404,'Maç bulunamadı.');
    if((state.status!=='active'&&state.status!=='finished') || match.status==='pending')
      throw new LiveError(409,'Yalnızca başlamış veya tamamlanmış maçın sonucu düzenlenebilir.');
    if(input.expectedDecision!==(match.teacherDecision??0)||input.expectedStatus!==match.status)
      throw new LiveError(409,'Maç güncellendi. Yeni durumu kontrol edip tekrar dene.');
    const winner=input.winner;
    if(winner!==null&&(typeof winner!=='number'||!match.players.includes(winner)))throw new LiveError(400,'Maçtaki iki oyuncudan birini veya beraberliği seç.');
    if(match.status==='done'&&match.winner===winner)return state;
    const wasActive=match.status==='active';
    match.status='done';
    match.winner=winner;
    match.teacherDecision=(match.teacherDecision??0)+1;
    if(wasActive&&!next.matches.some(m=>m.round===next.round&&m.status!=='done'))beginRound(next,next.round+1);
    return next;
  }
  if(input.kind==='remove-player'){
    if(identity.role!=='host'||!state.studentRoom)throw new LiveError(403,'Yalnızca oda sahibi katılımcı çıkarabilir.');
    if(state.status!=='waiting'||state.studentRoom.prepared)throw new LiveError(409,'Önce katılımı yeniden aç.');
    if(typeof input.member!=='string'||!/^[a-f0-9]{16}$/.test(input.member))throw new LiveError(400,'Oyuncu bilgisi geçersiz.');
    const pos=state.playerHashes.findIndex(h=>h.startsWith(input.member!));
    if(pos<0)throw new LiveError(409,'Oyuncu zaten ayrılmış.');
    if(state.playerHashes[pos]===state.hostHash)throw new LiveError(400,'Oda sahibi kendini çıkaramaz.');
    const next=structuredClone(state);
    next.playerHashes.splice(pos,1);
    next.studentLabels?.splice(pos,1);
    return next;
  }
  if(input.kind==='reshuffle'){
    if(identity.role!=='host'||!state.studentRoom?.teacher)throw new LiveError(403,'Yalnızca düzenleyen öğretmen fikstürü değiştirebilir.');
    const count=state.playerHashes.length;
    if(state.status!=='waiting'||!state.studentRoom.prepared||count<2)
      throw new LiveError(409,'Yalnızca hazırlanmış ve başlamamış bir fikstür yeniden eşleştirilebilir.');
    const order=Array.from({length:count},(_,i)=>i+1);
    for(let i=count-1;i>0;i--){
      const j=randomInt(i+1);
      [order[i],order[j]]=[order[j],order[i]];
    }
    let matches=schedule(count,order);
    if(matches.every((m,i)=>m.players[0]===state.matches[i]?.players[0]&&m.players[1]===state.matches[i]?.players[1])) {
      [order[0],order[1]]=[order[1],order[0]];
      matches=schedule(count,order);
    }
    return {...state,matches};
  }
  if (input.kind==='prepare'||input.kind==='reopen'){
    if(identity.role!=='host'||!state.studentRoom?.teacher)throw new LiveError(403,'Bu işlem yalnızca turnuvayı düzenleyene açık.');
    if(state.status!=='waiting')throw new LiveError(409,'Başlamış turnuvanın fikstürü değiştirilemez.');
    const next=structuredClone(state);
    if(input.kind==='prepare'){
      if(next.playerHashes.length<2)throw new LiveError(409,'Fikstür için en az iki öğrenci gerekli.');
      next.studentRoom!.prepared=true;
      next.matches=schedule(next.playerHashes.length);
    }else{
      next.studentRoom!.prepared=false;
      next.studentRoom!.joinUntil=Math.min(next.expiresAt,Date.now()+30*60*1000);
      next.matches=[];
    }
    return next;
  }
  if (input.kind === 'start' || input.kind === 'cancel') {
    if (identity.role !== 'host') throw new LiveError(403, 'Bu işlem yalnızca düzenleyiciye açık.');
    if (input.kind === 'start' && state.status !== 'waiting') throw new LiveError(409, 'Turnuva zaten başlatıldı veya kapatıldı.');
    if (input.kind === 'cancel' && state.status !== 'waiting' && state.status !== 'active')
      throw new LiveError(409, 'Turnuva zaten kapatıldı.');
    const next = structuredClone(state);
    if (input.kind === 'start') {
      if (next.studentRoom) {
        if (next.playerHashes.length<2)throw new LiveError(409,'Başlamak için en az iki öğrenci gerekli.');
        if(next.studentRoom.teacher && !next.studentRoom.prepared)throw new LiveError(409,'Önce fikstürü oluştur.');
        if(!next.studentRoom.teacher)next.matches=schedule(next.playerHashes.length);
      }
      beginRound(next, 1);
    }
    else {
      next.status = 'cancelled';
      for (const m of next.matches) if (m.status === 'active') m.status = 'pending';
    }
    return next;
  }
  if (input.kind !== 'move') throw new LiveError(400, 'Bilinmeyen işlem.');
  if ((identity.role !== 'player' && !(state.studentRoom && !state.studentRoom.teacher && identity.role==='host')) || identity.player === undefined)
    throw new LiveError(403, 'Hamle için kendi oyuncu bağlantınla gel.');
  const match = state.matches.find(m => m.id === input.matchId);
  const side = match && sameSeat(match, identity.player);
  if (!match || side === undefined) throw new LiveError(403, 'Bu maça atanmadın.');
  if (state.status !== 'active' || match.status !== 'active')
    throw new LiveError(409, 'Bu maç şu anda açık değil.');
  if (input.revision !== match.moves.length) throw new LiveError(409, 'Maç güncellendi. Hamleyi yeniden dene.');
  const action = input.move;
  if (typeof action !== 'number' && typeof action !== 'string')
    throw new LiveError(400, 'Hamle bilgisi eksik.');
  if (side !== match.turn || !validTurn(state.game, match.moves, side, action))
    throw new LiveError(422, 'Bu hamle geçerli değil.');
  const next = structuredClone(state);
  appendAction(next, next.matches.find(m => m.id === match.id)!, action);
  return next;
}
