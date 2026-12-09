import type { Action, BoardGame, Player } from '../games/boardGames';

export type LiveView = {
  id: string; game: BoardGame; status: 'waiting'|'active'|'finished'|'cancelled';
  role: 'host'|'player'|'viewer'; player?: number; playerCount: number; round: number;
  matches: {id:string;round:number;players:[number,number];status:'pending'|'active'|'done';winner?:number|null}[];
  standings: {player:number;played:number;points:number}[];
  playing?: {id:string;side:Player;moves:Action[];revision:number;turn:Player};
  joined?: boolean;
};
type CreateResult = {view:LiveView;hostToken:string;playerTokens:string[]};
type ViewResult = {view:LiveView};
type Availability = {enabled:boolean;games?:BoardGame[]};
type AvailabilityRequest = {kind:'availability'};
type CreateRequest = {kind:'create';game:BoardGame;players:number;accessKey:string};
type ViewRequest = {kind:'read'|'start'|'join'|'cancel';id:string;token?:string} |
  {kind:'move';id:string;token:string;matchId:string;revision:number;move:Action};

export class LiveRequestError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}
export function liveRequest(input: AvailabilityRequest, signal?:AbortSignal): Promise<Availability>;
export function liveRequest(input: CreateRequest, signal?:AbortSignal): Promise<CreateResult>;
export function liveRequest(input: ViewRequest, signal?:AbortSignal): Promise<ViewResult>;
export async function liveRequest(input: AvailabilityRequest|CreateRequest|ViewRequest, signal?:AbortSignal):Promise<Availability|CreateResult|ViewResult>{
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
