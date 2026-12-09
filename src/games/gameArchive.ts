import { gameNames, type GameResult } from '../classroom/protocol';
import { clubGamesKey, readClubGames } from './chess/chessClubData';

export const gameArchiveKey = 'oyun-kulubu-arsiv-v1';
export const gameArchiveChanged = 'oyun-kulubu-arsiv-guncellendi';
export const archiveModes = {
  solo:'Bilgisayara karşı', local:'Aynı cihazda', online:'Çevrimiçi', puzzle:'Bulmaca', tournament:'Turnuva',
} as const;
export const archiveOutcomes = {
  win:'Galibiyet', loss:'Yenilgi', draw:'Beraberlik', solved:'Çözüldü',
  revealed:'Çözüm gösterildi', white:'Beyaz kazandı', black:'Siyah kazandı',
  blue:'Mavi kazandı', burgundy:'Bordo kazandı', unfinished:'Bitmemiş kayıt',
} as const;
export type ArchiveGame = GameResult['game'];
export type ArchiveOutcome = keyof typeof archiveOutcomes;
export type GameArchiveInput = {
  id:string; game:ArchiveGame; mode:keyof typeof archiveModes; outcome:ArchiveOutcome; pgn?:string; at?:number;
};
export type GameArchiveRecord = Omit<GameArchiveInput,'at'> & {at:number};
const capacity = 600;
const maxPgn = 96_000;
const maxStorage = 1_600_000;

function archiveId(input:string) {
  // The fingerprint is only for local dedup. Never persist raw room IDs or keys here.
  let a=0x811c9dc5,b=0x9e3779b1;
  for(const char of input){
    const code=char.codePointAt(0)!;
    a=Math.imul(a^code,0x01000193);
    b=Math.imul(b^code,0x85ebca77);
  }
  return (a>>>0).toString(36).padStart(7,'0')+(b>>>0).toString(36).padStart(7,'0');
}

function validAt(value:unknown):value is number {
  return typeof value==='number'&&Number.isSafeInteger(value)&&value>0&&value<8.64e15;
}
function pgnFor(game:ArchiveGame,value:unknown) {
  return game==='chess'&&typeof value==='string'&&value.length<=maxPgn?value.trim()||undefined:undefined;
}
function isRecord(value:unknown):value is GameArchiveRecord {
  if(!value||typeof value!=='object')return false;
  const r=value as GameArchiveRecord;
  return typeof r.id==='string'&&/^[a-z0-9]{14}$/u.test(r.id)&&typeof r.game==='string'&&Object.hasOwn(gameNames,r.game)&&
    typeof r.mode==='string'&&Object.hasOwn(archiveModes,r.mode)&&typeof r.outcome==='string'&&Object.hasOwn(archiveOutcomes,r.outcome)&&validAt(r.at);
}
function readNative():GameArchiveRecord[] {
  try {
    const raw=localStorage.getItem(gameArchiveKey);
    if(!raw||raw.length>maxStorage)return [];
    const list:unknown=JSON.parse(raw);
    if(!Array.isArray(list))return [];
    const seen=new Set<string>();
    return list.slice(0,capacity).filter(isRecord).flatMap(r=>{
      if(seen.has(r.id))return [];
      seen.add(r.id);
      const pgn=pgnFor(r.game,r.pgn);
      return [{id:r.id,game:r.game,mode:r.mode,outcome:r.outcome,at:r.at,...(pgn&&{pgn})}];
    });
  }catch{return [];}
}
export function findGameArchiveEntry(id:string):GameArchiveRecord|undefined {
  return readNative().find(r=>r.id===archiveId(id));
}
export function saveGameArchive(entry:GameArchiveInput):void {
  if(!entry||typeof entry.id!=='string'||entry.id.length<1||entry.id.length>256||
    typeof entry.game!=='string'||!Object.hasOwn(gameNames,entry.game)||
    typeof entry.mode!=='string'||!Object.hasOwn(archiveModes,entry.mode)||
    typeof entry.outcome!=='string'||!Object.hasOwn(archiveOutcomes,entry.outcome))return;
  try {
    const id=archiveId(entry.id), prior=readNative(), current=prior.find(r=>r.id===id);
    if(current&&(current.game!==entry.game||current.mode!==entry.mode))return;
    if(current&&current.outcome!=='unfinished'&&entry.outcome==='unfinished')return;
    const pgn=pgnFor(entry.game,entry.pgn)??current?.pgn;
    if(current&&current.outcome===entry.outcome&&current.pgn===pgn)return;
    const record:GameArchiveRecord={id,game:entry.game,mode:entry.mode,outcome:entry.outcome,
      at:current?.at??(validAt(entry.at)?entry.at:Date.now()),...(pgn&&{pgn})};
    const proposed=[record,...prior.filter(r=>r.id!==id)].slice(0,capacity);
    let raw=JSON.stringify(proposed);
    while(raw.length>maxStorage&&proposed.length>1){
      proposed.pop();
      raw=JSON.stringify(proposed);
    }
    if(raw.length>maxStorage)return;
    localStorage.setItem(gameArchiveKey,raw);
    if(typeof window!=='undefined')window.dispatchEvent(new Event(gameArchiveChanged));
  }catch{/* Disabled storage should not interrupt the game. */}
}
export function removeLiveArchive(roomId:string,matchIds:string[]):void {
  const rawIds=new Set(matchIds.map(id=>`live:${roomId}:${id}`));
  const ids=new Set([...rawIds].map(archiveId));
  try {
    localStorage.setItem(gameArchiveKey,JSON.stringify(readNative().filter(record=>!ids.has(record.id))));
    localStorage.setItem(clubGamesKey,JSON.stringify(readClubGames().filter(record=>!rawIds.has(record.id))));
    if(typeof window!=='undefined')window.dispatchEvent(new Event(gameArchiveChanged));
  }catch{/* The server deletion does not depend on cached games. */}
}

export function readGameArchive():GameArchiveRecord[] {
  const native=readNative(), byId=new Map(native.map(r=>[r.id,r]));
  const ids=new Set(byId.keys());
  // The established chess archive is still available, and prior games also appear here.
  const previous=readClubGames().flatMap(record=>{
    if(typeof record.id!=='string'||record.id.length>256)return [];
    const id=archiveId(record.id),at=new Date(record.date).getTime(),pgn=record.pgn?.trim();
    if(!validAt(at)||!pgn||pgn.length>maxPgn)return [];
    const existing=byId.get(id);
    if(existing?.game==='chess'&&!existing.pgn)existing.pgn=pgn;
    if(ids.has(id)||native.some(r=>r.pgn===pgn&&Math.abs(r.at-at)<60_000))return [];
    ids.add(id);
    const mode=record.label.startsWith('Aynı cihaz')?'local':record.label.startsWith('Çevrimiçi')?'online':'solo';
    const outcome=record.result==='Beyaz kazandı'?'white':record.result==='Siyah kazandı'?'black':record.result==='Berabere'?'draw':'unfinished';
    return [{id,game:'chess',mode,outcome,at,pgn} satisfies GameArchiveRecord];
  });
  return [...native,...previous].sort((a,b)=>b.at-a.at);
}
