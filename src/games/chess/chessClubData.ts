import { Chess, type Square } from 'chess.js';
import { lessonPosition, lessons } from './chessLessons';

export interface ClubPuzzle {
  id: string; title: string; objective: string; fen: string; solution: string[]; theme: 'Mat'|'Taktik'|'Oyun sonu'; note: string;
}
function puzzleFromLesson(id: string, theme: ClubPuzzle['theme']): ClubPuzzle {
  const lesson = lessons.find(entry=>entry.id===id)!;
  return {id,title:lesson.title,objective:lesson.goal,fen:lessonPosition(lesson).fen(),solution:lesson.line,note:lesson.takeaway,theme};
}
const original: ClubPuzzle[] = [
  puzzleFromLesson('arka-sira','Mat'), puzzleFromLesson('catal','Taktik'),
  puzzleFromLesson('vezir-mati','Mat'), puzzleFromLesson('acmaz','Taktik'),
  puzzleFromLesson('terfi','Oyun sonu'), puzzleFromLesson('sis','Taktik'),
  puzzleFromLesson('merdiven-mati','Mat'), puzzleFromLesson('acilan-sah','Taktik'),
  puzzleFromLesson('kale-mati','Mat'), puzzleFromLesson('karsilik','Oyun sonu'),
  puzzleFromLesson('pat','Mat'),
];
function flipSquare(s:string){return s[0]+String(9-Number(s[1]))}
export const clubPuzzles: ClubPuzzle[] = [...original,...original.filter(p=>p.theme==='Mat').map((p):ClubPuzzle=>{
  const rows=p.fen.split(' ')[0].split('/').reverse().join('/').replace(/[a-z]/gi,s=>s===s.toLowerCase()?s.toUpperCase():s.toLowerCase());
  return {...p,id:p.id+'-siyah',title:p.title+' · Siyah',objective:'Siyahla bir hamlede matı bul.',fen:rows+' b - - 0 1',
    solution:p.solution.map(m=>flipSquare(m.slice(0,2))+flipSquare(m.slice(2,4))+m.slice(4)),
    note:'Şahın kaçış karelerini kapatıp şah çektiğinde konum mat olur.'};
})];
export function localDay(date=new Date()){return [date.getFullYear(),date.getMonth()+1,date.getDate()].map(n=>String(n).padStart(2,'0')).join('-')}
export function dailyPuzzle(date=new Date()){
  const day=Math.floor(Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())/86400000);
  return clubPuzzles[((day%clubPuzzles.length)+clubPuzzles.length)%clubPuzzles.length];
}
export function moveCode(move:{from:string;to:string;promotion?:string}) {return move.from+move.to+(move.promotion??'')}
export function playCode(chess:Chess,code:string){return chess.move({from:code.slice(0,2) as Square,to:code.slice(2,4) as Square,promotion:code[4]})}
export function checkPuzzleMove(puzzle:ClubPuzzle,cursor:number,move:string) {
  if(puzzle.solution[cursor]===move)return true;
  if(puzzle.theme!=='Mat'||puzzle.solution.length!==1)return false;
  try{const c=new Chess(puzzle.fen);playCode(c,move);return c.isCheckmate()}catch{return false}
}
export type ClubGame = {id:string;pgn:string;date:string;result:string;label:string;plies:number};
export const clubGamesKey='turnuva-chess-history-v1';
export function readClubGames():ClubGame[]{
  try{
    const value=JSON.parse(localStorage.getItem(clubGamesKey)??'[]');
    return Array.isArray(value)?value.filter(x=>x&&typeof x.id==='string'&&typeof x.pgn==='string'&&x.pgn.length<100000&&typeof x.date==='string'&&typeof x.label==='string'&&typeof x.result==='string').slice(0,100):[];
  }catch{return []}
}
export function putClubGame(record:ClubGame) {
  const items=[record,...readClubGames().filter(x=>x.id!==record.id)].slice(0,100);
  localStorage.setItem(clubGamesKey,JSON.stringify(items));
  return items;
}
export function seedAnalysis(value:string,isFen:boolean) {
  if(value.length>100_000)throw Error('Analiz için daha küçük bir PGN dosyası seç.');
  const position=new Chess();
  if (isFen) position.load(value); else {position.loadPgn(value);if(!position.history().length&&!position.getHeaders().FEN)throw Error('PGN içinde yasal bir hamle bulunamadı.')}
  if(position.history().length>360)throw Error('Bu inceleme en çok 360 yarım hamle destekliyor.');
  return position;
}
