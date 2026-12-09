import { isAiStudioClub } from '../clubMode';
import { classroomRequest, getAuthHeaders } from '../classroom/client';
import type { ClassroomSession } from '../classroom/protocol';
import type { TeacherPublication } from './publicFixtures';
import type { Action, BoardGame, Player } from '../games/boardGames';

export type LiveView = {
  id: string; game: BoardGame; status: 'waiting'|'active'|'finished'|'cancelled';
  role: 'host'|'player'|'viewer'; player?: number; playerCount: number; capacity?: number; inviteCode?: string; joinUntil?: number; teacherRoom?: boolean; teacherTitle?: string; prepared?: boolean; roster?: {player:number;name?:string;classroom?:string;member?:string}[]; round: number;
  matches: {id:string;round:number;players:[number,number];status:'pending'|'active'|'done';winner?:number|null;teacherDecision?:number}[];
  standings: {player:number;played:number;points:number}[];
  playing?: {id:string;side:Player;moves:Action[];revision:number;turn:Player};
};
type RoomResult = {view:LiveView;token:string};
type ViewResult = {view:LiveView};
type ArchiveRequest = {kind:'archive-match';id:string;token?:string;manage?:boolean;matchId:string};
type ArchiveResult = {pgn:string;plies:number;decision:number};
type Availability = {enabled:boolean;games?:BoardGame[]};
type TeacherRequest = {kind:'teacher-session'|'teacher-logout'}|{kind:'teacher-login';code:string};
type TeacherResult = {authorized:boolean};
type PublicationListRequest = {kind:'publication-list'};
type PublicationSetRequest = {kind:'publication-set';id:string;hidden:boolean};
type AvailabilityRequest = {kind:'availability'};
type RoomRequest = {kind:'create';game:BoardGame;players:number;mode?:'teacher';title?:string;name?:string;classroom?:string}|{kind:'join-room';code:string;name:string;classroom:string};
type DeleteRequest = {kind:'delete-teacher-room';id:string;confirm:true};
type ViewRequest = ({kind:'read'|'start'|'cancel'|'prepare'|'reopen'|'reshuffle';id:string;token?:string} |
  {kind:'remove-player';id:string;token?:string;member:string}|
  {kind:'edit-teacher-room';id:string;token?:string;title:string;game?:BoardGame;capacity?:number}|
  {kind:'rename-player';id:string;token?:string;member:string;name:string;classroom:string}|
  {kind:'set-result';id:string;token?:string;matchId:string;winner:number|null;expectedDecision:number;expectedStatus:'active'|'done'}|
  {kind:'move';id:string;token?:string;matchId:string;revision:number;move:Action}) & {manage?:boolean};

export class LiveRequestError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}
export function liveRequest(input: PublicationListRequest, signal?:AbortSignal): Promise<{publications:TeacherPublication[]}>;
export function liveRequest(input: PublicationSetRequest, signal?:AbortSignal): Promise<{hidden:boolean}>;
export function liveRequest(input: DeleteRequest, signal?:AbortSignal): Promise<{deleted:true}>;
export function liveRequest(input: ArchiveRequest, signal?:AbortSignal): Promise<ArchiveResult>;
export function liveRequest(input: TeacherRequest, signal?:AbortSignal): Promise<TeacherResult>;
export function liveRequest(input: AvailabilityRequest, signal?:AbortSignal): Promise<Availability>;
export function liveRequest(input: RoomRequest, signal?:AbortSignal): Promise<RoomResult>;
export function liveRequest(input: ViewRequest, signal?:AbortSignal): Promise<ViewResult>;
export async function liveRequest(input: AvailabilityRequest|RoomRequest|ViewRequest|TeacherRequest|ArchiveRequest|PublicationListRequest|PublicationSetRequest|DeleteRequest, signal?:AbortSignal):Promise<Availability|RoomResult|ViewResult|TeacherResult|ArchiveResult|{publications:TeacherPublication[]}|{hidden:boolean}|{deleted:true}>{
  if(isAiStudioClub){
    if(input.kind==='teacher-login'){
      const {session}=await classroomRequest<{session:ClassroomSession}>('teacher-login',{password:input.code});
      return {authorized:session?.role==='teacher'};
    }
    if(input.kind==='teacher-logout'){
      await classroomRequest('logout',{});
      return {authorized:false};
    }
  }
  const response = await fetch('/api/live-tournament', {method:'POST',headers:{'Content-Type':'application/json',...(isAiStudioClub&&getAuthHeaders())},
    body:JSON.stringify(input), cache:'no-store', signal, credentials:'same-origin'});
  if (!response.headers.get('Content-Type')?.includes('application/json')) {
    throw new LiveRequestError('Canlı turnuva sunucusuna ulaşılamadı.',response.status);
  }
  const packet=await response.json();
  if (!response.ok) throw new LiveRequestError(typeof packet.error==='string'?packet.error:'İşlem tamamlanamadı.',response.status);
  return packet;
}
export function liveUrl(origin: string, id?:string, token?:string, teacher=false) {
  const url=new URL('/',origin);
  url.searchParams.set('turnuva','canli');
  if(teacher) url.searchParams.set('kip','ogretmen');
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


/** Shared ranks use competition ranking: equal points share a place, with no arbitrary tiebreak. */
export function liveStandings(rows: LiveView['standings']) {
  return rows.map(row=>({...row,place:rows.findIndex(other=>other.points===row.points)+1}));
}
