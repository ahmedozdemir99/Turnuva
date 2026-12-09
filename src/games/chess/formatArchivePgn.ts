import { Chess } from 'chess.js';
import type { GameArchiveRecord } from '../gameArchive';

const tagLine=/^\s*\[([A-Za-z][A-Za-z0-9_]*)\s+"((?:[^"\\]|\\.)*)"\]\s*$/u;
const terminal=/\s*(?:^|\s)(1-0|0-1|1\/2-1\/2|\*)\s*$/u;
const results=new Set(['1-0','0-1','1/2-1/2']);
const dateParts=new Intl.DateTimeFormat('en',{year:'numeric',month:'2-digit',day:'2-digit',timeZone:'Europe/Istanbul'});
const pieceLetters:Record<string,string>={K:'Ş',Q:'V',R:'K',B:'F',N:'A'};

export function turkishNotation(san:string){
  return san.replace(/^[KQRBN]|(?<==)[QRBN]/g,piece=>pieceLetters[piece]);
}
export function archivePgnDate(at:number){
  const parts=dateParts.formatToParts(at);
  const get=(type:string)=>parts.find(p=>p.type===type)?.value;
  return [get('year'),get('month'),get('day')].join('.');
}

function getPgnParts(pgn:string){
  const lines=pgn.trimStart().replace(/\r\n?/g,'\n').split('\n');
  const tags=new Map<string,string>();
  let i=0;
  for(;i<lines.length;i++){
    if(!lines[i].trim())continue;
    const match=lines[i].match(tagLine);
    if(!match)break;
    tags.set(match[1],match[2]);
  }
  return {tags,body:lines.slice(i).join('\n').trim()};
}

function chessState(pgn:string):Chess|undefined{
  try{const chess=new Chess();chess.loadPgn(pgn);return chess;}
  catch{return undefined;}
}
export function prepareArchiveNotation(record:Pick<GameArchiveRecord,'pgn'|'at'|'mode'|'outcome'>){
  const source=record.pgn??'';
  const {tags,body}=getPgnParts(source);
  const position=chessState(source);
  const explicit=record.outcome==='white'||(record.mode==='solo'&&record.outcome==='win')?'1-0':
    record.outcome==='black'||(record.mode==='solo'&&record.outcome==='loss')?'0-1':
    record.outcome==='draw'?'1/2-1/2':null;
  const knownResult=[tags.get('Result'),body.match(terminal)?.[1]].find(r=>r&&results.has(r));
  const boardResult=record.outcome==='unfinished'?null:position?.isCheckmate()?(position.turn()==='w'?'0-1':'1-0'):
    position?.isDraw()?'1/2-1/2':null;
  const result=explicit??knownResult??boardResult??'*';
  const metadata=[
    ['Event',record.mode==='tournament'?'Oyun Kulübü Turnuvası':'Oyun Kulübü'],
    ['Site','Oyun Kulübü'],
    ['Date',archivePgnDate(record.at)],
    ['Round','?'],
    ['White',record.mode==='solo'?'Oyuncu':'Beyaz'],
    ['Black',record.mode==='solo'?'Bilgisayar':'Siyah'],
    ['Result',result],
  ];
  const normalized=new Map<string,string>();
  for(const [name,fallback] of metadata){
    const old=tags.get(name);
    normalized.set(name,name==='Result'||!old||/^[?.\s]+$/.test(old)?fallback:old);
  }
  for(const [name,value] of tags)if(!normalized.has(name))normalized.set(name,value);
  const movetext=body.replace(terminal,'').trimEnd();
  const headers=[...normalized].map(([tag,value])=>'['+tag+' "'+value+'"]').join('\n');
  const download=headers+'\n\n'+(movetext?movetext+' ':'')+result+'\n';
  const moves=new Map<number,{number:number;white?:string;black?:string}>();
  for(const move of position?.history({verbose:true})??[]){
    const number=Number(move.before.split(' ')[5]);
    const row=moves.get(number)??{number};
    if(move.color==='w')row.white=turkishNotation(move.san);else row.black=turkishNotation(move.san);
    moves.set(number,row);
  }
  return {download,rows:[...moves.values()],movetext};
}
