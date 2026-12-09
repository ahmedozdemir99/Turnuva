import type { Action, BoardGame, Player } from '../games/boardGames';

export type LiveView = {
  id: string; game: BoardGame; status: 'waiting'|'active'|'finished'|'cancelled';
  role: 'host'|'player'|'viewer'; player?: number; playerCount: number; capacity?: number; inviteCode?: string; joinUntil?: number; teacherRoom?: boolean; prepared?: boolean; roster?: {player:number;name?:string;classroom?:string;member?:string}[]; round: number;
  matches: {id:string;round:number;players:[number,number];status:'pending'|'active'|'done';winner?:number|null}[];
  standings: {player:number;played:number;points:number}[];
  playing?: {id:string;side:Player;moves:Action[];revision:number;turn:Player};
};
type RoomResult = {view:LiveView;token:string};
type ViewResult = {view:LiveView};
type Availability = {enabled:boolean;games?:BoardGame[]};
type AvailabilityRequest = {kind:'availability'};
type RoomRequest = {kind:'create';game:BoardGame;players:number;mode?:'teacher';name?:string;classroom?:string}|{kind:'join-room';code:string;name:string;classroom:string};
type ViewRequest = {kind:'read'|'start'|'cancel'|'prepare'|'reopen';id:string;token?:string} |
  {kind:'remove-player';id:string;token:string;member:string}|
  {kind:'move';id:string;token:string;matchId:string;revision:number;move:Action};

export class LiveRequestError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}
export function liveRequest(input: AvailabilityRequest, signal?:AbortSignal): Promise<Availability>;
export function liveRequest(input: RoomRequest, signal?:AbortSignal): Promise<RoomResult>;
export function liveRequest(input: ViewRequest, signal?:AbortSignal): Promise<ViewResult>;
export async function liveRequest(input: AvailabilityRequest|RoomRequest|ViewRequest, signal?:AbortSignal):Promise<Availability|RoomResult|ViewResult>{
  const response = await fetch('/api/live-tournament', {method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify(input), cache:'no-store', signal, credentials:'same-origin'});
  if (!response.headers.get('Content-Type')?.includes('application/json')) {
    throw new LiveRequestError('Canlı turnuva sunucusuna ulaşılamadı.',response.status);
  }
  const packet=await response.json();
  if (!response.ok) throw new LiveRequestError(typeof packet.error==='string'?packet.error:'İşlem tamamlanamadı.',response.status);
  return packet;
}
export function liveUrl(origin: string, id?:string, token?:string) {
  const url=new URL('/',origin);
  url.searchParams.set('turnuva','canli');
  if(id) url.searchParams.set('id',id);
  if(token) url.hash=new URLSearchParams({token}).toString();
  return url.href;
}
export function seatLabel(player:number){ return player ? 'OY-'+String(player).padStart(2,'0') : 'BAY'; }
export function activeTournament(status:LiveView['status']){return status==='waiting'||status==='active';}

export function normalizeRoomCode(value: string) { return value.replace(/[ -]/gu,'').toUpperCase(); }
export function roomInviteUrl(origin: string, code:string) {
  const url=new URL(liveUrl(origin));url.searchParams.set('katil',normalizeRoomCode(code));return url.href;
}
