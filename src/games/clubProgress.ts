import { gameNames, modeNames, outcomeNames, type GameResult } from '../classroom/protocol';

export const clubProgressKey='oyun-kulubu-gelisim-v1';
export const clubProgressChanged='club-progress-changed';
const maxEntries=1200;
type Outcome=Exclude<GameResult['outcome'],'revealed'>;
export type ClubProgressEntry = Pick<GameResult,'game'|'mode'> & { fingerprint:string; outcome:Outcome; at:number };
export type ClubProgressStats = {completed:number;wins:number;solved:number;games:number;days:number};
export type ClubProgressDay = {date:Date; matches:number; solved:number};
type Badge = {id:string;title:string;metric:keyof ClubProgressStats;goal:number;description:string};

export const clubBadges = [
  {id:'first',title:'İlk Adım',metric:'completed',goal:1,description:'Bir maç bitir veya bir bulmaca çöz.'},
  {id:'wins',title:'Üç Galibiyet',metric:'wins',goal:3,description:'Üç maç kazan.'},
  {id:'solver',title:'Bulmaca Ustası',metric:'solved',goal:5,description:'Beş bulmacayı çöz.'},
  {id:'variety',title:'Oyun Kaşifi',metric:'games',goal:4,description:'Dört farklı oyunda bir etkinlik tamamla.'},
  {id:'habit',title:'Düzenli Oyuncu',metric:'days',goal:5,description:'Beş farklı günde bir etkinlik tamamla.'},
] satisfies Badge[];

function isOutcome(value: string): value is Outcome {
  return value!=='revealed'&&Object.hasOwn(outcomeNames,value);
}
function consistent(mode:GameResult['mode'],outcome:Outcome) {
  return (mode==='puzzle')===(outcome==='solved');
}
function isEntry(value:unknown):value is ClubProgressEntry {
  if(!value||typeof value!=='object')return false;
  const r=value as ClubProgressEntry;
  return typeof r.fingerprint==='string'&&/^[a-z0-9]{1,20}$/.test(r.fingerprint)&&typeof r.game==='string'&&Object.hasOwn(gameNames,r.game)&&
    typeof r.mode==='string'&&Object.hasOwn(modeNames,r.mode)&&typeof r.outcome==='string'&&isOutcome(r.outcome)&&consistent(r.mode,r.outcome)&&
    Number.isSafeInteger(r.at)&&r.at>0&&r.at<=Date.now()+86_400_000;
}

function fingerprint(id:string) {
  // Local deduplication only. Store no raw room identifiers or invitation codes.
  let first=2166136261, second=2654435761;
  for(const char of id) {
    first=Math.imul(first^char.charCodeAt(0),16777619);
    second=Math.imul(second^char.charCodeAt(0),2246822507);
  }
  return (first>>>0).toString(36).padStart(7,'0')+(second>>>0).toString(36).padStart(7,'0');
}

export function readClubProgress():ClubProgressEntry[] {
  try {
    const raw=localStorage.getItem(clubProgressKey);
    if(!raw||raw.length>500_000)return [];
    const parsed:unknown=JSON.parse(raw);
    if(!Array.isArray(parsed))return [];
    const unique=new Map<string,ClubProgressEntry>();
    for(const entry of parsed.slice(-maxEntries)) {
      if(isEntry(entry))unique.set(entry.fingerprint,{fingerprint:entry.fingerprint,game:entry.game,mode:entry.mode,outcome:entry.outcome,at:entry.at});
    }
    return [...unique.values()];
  } catch {return [];}
}

export function recordClubProgress(result:GameResult, revise=false):void {
  if(typeof result.id!=='string'||!result.id||result.id.length>128||!Object.hasOwn(gameNames,result.game)||
    !Object.hasOwn(modeNames,result.mode)||!isOutcome(result.outcome)||!consistent(result.mode,result.outcome))return;
  const key=fingerprint(`${result.mode}:${result.game}:${result.id}`);
  const entries=readClubProgress();
  const previous=entries.find(entry=>entry.fingerprint===key);
  if(previous&&(!revise||previous.outcome===result.outcome))return;
  const snapshot=previous?entries.map(entry=>entry.fingerprint===key?{...entry,outcome:result.outcome}:entry):
    [...entries,{fingerprint:key,game:result.game,mode:result.mode,outcome:result.outcome,at:Date.now()}].slice(-maxEntries);
  try {
    localStorage.setItem(clubProgressKey,JSON.stringify(snapshot));
    if(typeof window!=='undefined')window.dispatchEvent(new Event(clubProgressChanged));
  } catch {/* A blocked browser store should not interrupt a game. */}
}

const dayKey=(date:Date)=>[date.getFullYear(),date.getMonth(),date.getDate()].join('/');
export function summarizeClubProgress(entries:readonly ClubProgressEntry[]):ClubProgressStats {
  return {
    completed:entries.length,
    wins:entries.filter(r=>r.outcome==='win').length,
    solved:entries.filter(r=>r.outcome==='solved').length,
    games:new Set(entries.map(r=>r.game)).size,
    days:new Set(entries.map(r=>dayKey(new Date(r.at)))).size,
  };
}

export function weeklyClubProgress(entries:readonly ClubProgressEntry[],now=new Date()):ClubProgressDay[] {
  const days=Array.from({length:7},(_,i)=>({
    date:new Date(now.getFullYear(),now.getMonth(),now.getDate()-6+i),matches:0,solved:0,
  }));
  const byKey=new Map(days.map(day=>[dayKey(day.date),day]));
  for(const entry of entries) {
    const slot=byKey.get(dayKey(new Date(entry.at)));
    if(slot) {
      if(entry.outcome==='solved')slot.solved++;
      else slot.matches++;
    }
  }
  return days;
}
