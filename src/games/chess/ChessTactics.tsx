import { isClubBuild } from '../../clubMode';
import { saveGameArchive } from '../gameArchive';
import { recordClubProgress } from '../clubProgress';
import { GameNotice, type NoticeTone } from '../GameNotice';
import { useEffect, useMemo, useState } from 'react';
import { Chess, type Square } from 'chess.js';
import { CalendarDays, ChevronRight, Flame, Lightbulb, Puzzle, RotateCcw } from 'lucide-react';
import { ChessBoard } from './ChessBoard';
import { ChessPiece, pieceNames } from './ChessPiece';
import { useChessAudio } from './useChessAudio';
import { clubPuzzles, checkPuzzleMove, dailyPuzzle, localDay, moveCode, playCode, type ClubPuzzle } from './chessClubData';
import type { ChessSettingsState } from './chessPreferences';

type Mode='daily'|'practice'|'rush';
type Progress={ solved:string[]; daily:string; best:number };
const progressKey='turnuva-chess-puzzles-v1';
export function readTactics():Progress {
  try { const x=JSON.parse(localStorage.getItem(progressKey)||'{}');
    return {solved:Array.isArray(x.solved)?clubPuzzles.map(p=>p.id).filter(id=>x.solved.includes(id)):[],
      daily:typeof x.daily==='string'?x.daily:'',best:Number.isSafeInteger(x.best)?Math.max(0,x.best):0};
  }catch{return {solved:[],daily:'',best:0}}
}

export function ChessTactics({settings}: {settings:ChessSettingsState}) {
  const [mode,setMode]=useState<Mode>('daily');
  const [theme,setTheme]=useState<'Tümü'|ClubPuzzle['theme']>('Tümü');
  const [index,setIndex]=useState(0);
  const [attempt,setAttempt]=useState(0);
  const [progress,setProgress]=useState(readTactics);
  const [rush,setRush]=useState<{until:number; correct:number; wrong:number; finished:boolean}|null>(null);
  const [now,setNow]=useState(Date.now);
  const available=useMemo(()=>clubPuzzles.filter(p=>mode==='rush'||theme==='Tümü'||p.theme===theme),[mode,theme]);
  const challenge=mode==='daily'?dailyPuzzle():available[index%available.length];
  const seconds=rush?Math.max(0,Math.ceil((rush.until-now)/1000)):180;
  const rushActive=mode==='rush'&&Boolean(rush&&!rush.finished&&seconds>0);
  useEffect(()=>{
    if(!rushActive)return;
    const n=window.setInterval(()=>setNow(Date.now()),200);
    return ()=>window.clearInterval(n);
  },[rushActive]);
  const persist=(next:Progress)=>{setProgress(next);try{localStorage.setItem(progressKey,JSON.stringify(next))}catch{}};
  function change(next:Mode){setMode(next);setIndex(0);setAttempt(n=>n+1);setRush(null)}
  return <div className="club-panel-stack">
    <section className="club-light-panel">
      <div className="club-panel-title"><div><span className="club-overline">TAKTİK ATÖLYESİ</span><h2>Her hamlede bir fikir.</h2></div><Puzzle aria-hidden="true" /></div>
      <div className="club-mode-grid" aria-label="Bulmaca modu">
        {([['daily','Günün Bulmacası',CalendarDays],['practice','Temaya Göre Çöz',Puzzle],['rush','3 Dakika Meydan Okuma',Flame]] as const).map(([id,label,Icon])=>
        <button key={id} type="button" className="club-action" aria-pressed={mode===id} onClick={()=>change(id)}><Icon aria-hidden="true" size={17}/>{label}</button>)}
      </div>
      {mode==='practice'&&<div className="club-inline-actions" aria-label="Bulmaca teması">
        {(['Tümü','Mat','Taktik','Oyun sonu'] as const).map(t=><button key={t} type="button" className="club-action" aria-pressed={theme===t} onClick={()=>{setTheme(t);setIndex(0);setAttempt(n=>n+1)}}>{t}</button>)}
      </div>}
      {mode==='daily'&&<p className="club-subtext">{progress.daily===localDay()?'Bugünün bulmacası tamamlandı. Tekrar çözebilirsin.':'Her gün farklı bir konum. Süre sınırı yok.'}</p>}
      {mode==='practice'&&<p className="club-subtext">{index+1} / {available.length} · Toplam {progress.solved.length} farklı konum çözüldü.</p>}
      {mode==='rush'&&<div className="club-inline-actions">
        <button type="button" className="club-action club-gold-action" onClick={()=>{const stamp=Date.now();setNow(stamp);setIndex(0);setAttempt(n=>n+1);setRush({until:stamp+180000,correct:0,wrong:0,finished:false})}}>{rushActive?'Yeniden Başlat':'Turu Başlat'}</button>
        <p className="club-subtext">{rush&&rushActive?`${seconds} sn · ${rush.correct} doğru · ${rush.wrong}/3 hata`:rush?`Tur tamamlandı: ${rush.correct} doğru · En iyi: ${progress.best}`:`180 saniye, üç hata hakkı · En iyi: ${progress.best}`}</p>
      </div>}
      {mode==='rush'&&rush&&!rushActive&&<GameNotice tone={rush.correct>0?'award':'info'} label="TUR SONU" title={`${rush.correct} doğru hamle`} detail={`En iyi skor: ${progress.best}`}/>}
    </section>
    {(mode!=='rush'||rushActive)&&<PuzzlePosition key={challenge.id+':'+attempt} puzzle={challenge} settings={settings} showHints={mode!=='rush'}
      onWrong={()=>{
        if(mode==='rush'&&rush&&rushActive){const wrong=rush.wrong+1;setRush({...rush,wrong,finished:wrong>=3});if(wrong<3)setIndex(n=>n+1)}
      }}
      onSolved={()=>{
        if(isClubBuild){
          const result={game:'chess',mode:'puzzle',outcome:'solved',id:'tactic:'+challenge.id+(mode==='daily'?':'+localDay():'')} as const;
          recordClubProgress(result);saveGameArchive(result);
        }
        const next={...progress,solved:[...new Set([...progress.solved,challenge.id])],daily:mode==='daily'?localDay():progress.daily,best:mode==='rush'&&rush?Math.max(progress.best,rush.correct+1):progress.best};
        persist(next);
        if(mode==='rush'&&rush&&rushActive){const correct=rush.correct+1, end=index+1>=available.length;setRush({...rush,correct,finished:end});if(!end)setIndex(n=>n+1)}
      }}
      onNext={mode==='practice'?()=>{setIndex(n=>(n+1)%available.length);setAttempt(n=>n+1)}:undefined}
      onReset={()=>setAttempt(n=>n+1)} />}
  </div>;
}

function PuzzlePosition({puzzle,settings,showHints,onWrong,onSolved,onNext,onReset}: {
  puzzle:ClubPuzzle;settings:ChessSettingsState;showHints:boolean;onWrong:()=>void;onSolved:()=>void;onNext?:()=>void;onReset:()=>void;
}) {
  const audio=useChessAudio(settings.preferences);
  const [moves,setMoves]=useState<string[]>([]);
  const [from,setFrom]=useState<Square|null>(null);
  const [promotion,setPromotion]=useState<string[]>([]);
  const [feedback,setFeedback]=useState('');
  const [tone,setTone]=useState<NoticeTone>('info');
  const position=useMemo(()=>{const c=new Chess(puzzle.fen);moves.forEach(m=>playCode(c,m));return c},[puzzle,moves]);
  const done=moves.length>=puzzle.solution.length;
  const legal=(s:Square)=>position.moves({square:s,verbose:true}).map(moveCode);
  function apply(code:string) {
    if(done)return;
    setPromotion([]);setFrom(null);
    if(!checkPuzzleMove(puzzle,moves.length,code)){setTone('warning');setFeedback('Bu hamle hedefi karşılamıyor. Yeniden dene.');onWrong();return}
    const next=[...moves,code];
    if(puzzle.solution[next.length])next.push(puzzle.solution[next.length]);
    setMoves(next);
    if(next.length>=puzzle.solution.length){setTone('award');setFeedback(puzzle.note);onSolved()}
    else {setTone('success');setFeedback('Doğru. Rakibin cevabından sonra sıradaki hamleyi bul.');}
  }
  function target(start:Square,end:Square){
    const candidates=legal(start).filter(m=>m.slice(2,4)===end);
    if(candidates.length===1){apply(candidates[0]);return true}
    if(candidates.length>1){setPromotion(candidates);return true}
    return false;
  }
  function choose(square:Square){
    if(done||promotion.length)return;
    if(from&&target(from,square))return;
    setFrom(position.get(square)?.color===position.turn()?square:null);
  }
  return <div className="club-study-layout" onPointerDownCapture={audio.unlock} onKeyDownCapture={audio.unlock}>
    <ChessBoard position={position} moveCount={moves.length} side={puzzle.fen.split(' ')[1]==='w'?0:1}
      selected={from} destinations={from?legal(from).map(m=>m.slice(2,4)):[]} canPlay={!done&&!promotion.length}
      status={done?'Bulmaca tamamlandı':position.turn()==='w'?'Beyaz oynar':'Siyah oynar'} finished={done} resultInParent={done}
      onSquare={choose} onDropMove={(start,end)=>{if(!done&&!promotion.length)target(start,end)}} playSound={audio.play} preferences={settings.preferences}/>
    <section className="club-light-panel">
      <span className="club-overline">{puzzle.theme}</span><h3>{puzzle.title}</h3><p className="club-subtext">{puzzle.objective}</p>
      {promotion.length>0&&<div className="club-inline-actions" aria-label="Piyon terfisi">{promotion.map(m=>{
        const t=m[4] as 'q'|'r'|'n'|'b';return <button key={m} type="button" className="club-action" onClick={()=>apply(m)}><span className="club-promotion"><ChessPiece type={t} color={position.turn()} style={settings.preferences.pieces}/></span>{pieceNames[t]}</button>
      })}<button type="button" className="club-action" onClick={()=>setPromotion([])}>İptal</button></div>}
      <GameNotice tone={tone} label={done ? 'BULMACA TAMAMLANDI' : undefined}
        title={done ? (position.isCheckmate() ? 'Şah mat!' : 'Doğru çözüm!') : feedback || undefined}
        detail={done ? feedback : undefined}/>
      <div className="club-inline-actions">{showHints&&!done&&<button type="button" className="club-action" onClick={()=>{
        const square=puzzle.solution[moves.length]?.slice(0,2) as Square|undefined;
        if(square){setFrom(square);setTone('hint');setFeedback('Bu taşın tehdit edebileceği kareleri incele.')}
      }}><Lightbulb aria-hidden="true" size={16}/>İpucu</button>}
      {showHints&&<button type="button" className="club-action" onClick={onReset}><RotateCcw aria-hidden="true" size={15}/>Baştan</button>}
      {onNext&&<button type="button" className="club-action club-gold-action" onClick={onNext}>Sonraki<ChevronRight aria-hidden="true" size={16}/></button>}</div>
    </section>
  </div>
}
