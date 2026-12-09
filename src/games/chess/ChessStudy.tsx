import { GameNotice } from '../GameNotice';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type PieceSymbol, type Square } from 'chess.js';
import { ArrowUpDown, Crosshair, FileUp, RotateCcw } from 'lucide-react';
import { ChessBoard } from './ChessBoard';
import { ChessNotation, turkishNotation } from './ChessNotation';
import { useChessAudio } from './useChessAudio';
import { moveCode, playCode, seedAnalysis } from './chessClubData';
import { ChessPiece, pieceNames } from './ChessPiece';
import type { ChessSettingsState } from './chessPreferences';

const material:Record<PieceSymbol,number>={p:1,n:3,b:3,r:5,q:9,k:0};
function materialScore(position:Chess){
  return position.board().flat().reduce((value,piece)=>value+(piece ? material[piece.type]*(piece.color==='w'?1:-1):0),0);
}
export function ChessStudy({settings,initialPgn=''}:{settings:ChessSettingsState;initialPgn?:string}){
  const [game,setGame]=useState(()=>{try{return initialPgn?seedAnalysis(initialPgn,false):new Chess()}catch{return new Chess()}});
  const [ply,setPly]=useState<number|null>(null);
  const [flipped,setFlipped]=useState(false);
  const [from,setFrom]=useState<Square|null>(null);
  const [promotion,setPromotion]=useState<string[]>([]);
  const [input,setInput]=useState(initialPgn);
  const [format,setFormat]=useState<'pgn'|'fen'>('pgn');
  const [error,setError]=useState('');
  const [engine,setEngine]=useState<{uci?:string;depth:number}|null>(null);
  const [busy,setBusy]=useState(false);
  const worker=useRef<Worker|null>(null);
  const audio=useChessAudio(settings.preferences);
  const history=useMemo(()=>game.history({verbose:true}),[game]);
  const pos=useMemo(()=>{
    if(ply===null||ply>=history.length)return game;
    const c=new Chess(history[0]?.before??game.fen());
    history.slice(0,ply).forEach(m=>playCode(c,moveCode(m)));
    return c;
  },[game,history,ply]);
  useEffect(()=>{worker.current?.terminate();worker.current=null;setEngine(null);setBusy(false);setFrom(null);setPromotion([]);return ()=>{worker.current?.terminate();worker.current=null}},[pos]);
  const canPlay=!pos.isGameOver();
  const legal=(s:Square)=>pos.moves({square:s,verbose:true}).map(moveCode);
  function apply(move:string){
    try{
      const c=new Chess(history[0]?.before??game.fen());
      history.slice(0,ply??history.length).forEach(m=>playCode(c,moveCode(m)));
      playCode(c,move);
      setGame(c);setPly(null);setError('');
    }catch{setError('Bu hamle bu konumda oynanamıyor.')}
  }
  function target(s:Square,t:Square){
    const candidates=legal(s).filter(m=>m.slice(2,4)===t);
    if(candidates.length===1){apply(candidates[0]);return true}
    if(candidates.length>1){setPromotion(candidates);return true}
    return false;
  }
  function load(text=input,isFen=format==='fen'){
    try{setGame(seedAnalysis(text.trim(),isFen));setPly(null);setError('')}
    catch(e){setError(e instanceof Error && /İnceleme|inceleme|PGN içinde|küçük/.test(e.message)?e.message:'PGN veya FEN okunamadı. Geçerli bir konum veya oyun dosyası seç.')}
  }
  function recommend(){
    if(busy||!canPlay)return;
    try{
      const w=new Worker(new URL('./chessStudy.worker.ts',import.meta.url),{type:'module'});
      worker.current=w;setBusy(true);
      w.onmessage=(event:MessageEvent<{move?:string;depth:number}>)=>{setEngine({uci:event.data.move,depth:event.data.depth});setBusy(false);w.terminate();worker.current=null};
      w.onerror=()=>{setError('Yerel motor başlatılamadı.');setBusy(false);w.terminate();worker.current=null};
      w.postMessage(pos.fen());
    }catch{setError('Yerel motor bu tarayıcıda açılamadı.');setBusy(false)}
  }
  let recommended='';
  if(engine?.uci){try{recommended=turkishNotation(playCode(new Chess(pos.fen()),engine.uci).san)}catch{}}
  return <div className="club-panel-stack">
    <section className="club-light-panel">
      <div className="club-panel-title"><div><span className="club-overline">ANALİZ MASASI</span><h2>Konumu yeniden düşün.</h2></div><Crosshair aria-hidden="true"/></div>
      <p className="club-subtext">Tahtada iki tarafı da oynat. Bir PGN oyunu veya FEN konumu aç, hamleleri gez ve yerel motordan öneri al.</p>
      <div className="club-inline-actions">
        <button type="button" className="club-action" aria-pressed={format==='pgn'} onClick={()=>setFormat('pgn')}>PGN oyunu</button>
        <button type="button" className="club-action" aria-pressed={format==='fen'} onClick={()=>setFormat('fen')}>FEN konumu</button>
        <label className="club-action"><FileUp aria-hidden="true" size={16}/>PGN Dosyası Seç<input type="file" accept=".pgn,text/plain" className="sr-only" onChange={async e=>{
          const file=e.currentTarget.files?.[0];e.currentTarget.value='';
          if(!file)return;
          if(file.size>100000){setError('PGN dosyası 100 KB sınırını aşıyor.');return}
          try{const src=await file.text();setFormat('pgn');setInput(src);load(src,false)}catch{setError('PGN dosyası okunamadı.')}
        }}/></label>
      </div>
      <textarea className="club-input" rows={3} aria-label="PGN veya FEN metni" value={input} onChange={e=>setInput(e.target.value)}
        placeholder={format==='pgn'?'Örn. 1. e4 e5 2. Nf3 Nc6':'Bir FEN konumu yapıştır'} maxLength={100000}/>
      <div className="club-inline-actions"><button className="club-action club-gold-action" type="button" onClick={()=>load()} disabled={!input.trim()}>Konumu Yükle</button>
      <button type="button" className="club-action" onClick={()=>{setGame(new Chess());setPly(null);setError('');setInput('')}}><RotateCcw aria-hidden="true" size={16}/>Başlangıç</button></div>
      <GameNotice tone="warning" label="KONUM YÜKLENEMEDİ" title={error || undefined}/>
    </section>
    <div className="club-study-layout" onPointerDownCapture={audio.unlock} onKeyDownCapture={audio.unlock}>
      <div className="min-w-0 space-y-2">
        <ChessBoard position={pos} moveCount={ply??history.length} side={flipped?1:0} selected={from} destinations={from?legal(from).map(m=>m.slice(2,4)):[]}
          canPlay={canPlay&&!promotion.length} status={pos.isGameOver()?'Konum tamamlandı':pos.turn()==='w'?'Beyaz oynar':'Siyah oynar'} finished={pos.isGameOver()}
          playSound={audio.play} preferences={settings.preferences} onSquare={sq=>{
            if(!canPlay||promotion.length)return;
            if(from&&target(from,sq))return;setFrom(pos.get(sq)?.color===pos.turn()?sq:null)
          }} onDropMove={(s,t)=>{if(canPlay&&!promotion.length)target(s,t)}}/>
        {promotion.length>0&&<div className="club-inline-actions" aria-label="Piyon terfisi">{promotion.map(m=>{
          const t=m[4] as 'q'|'r'|'n'|'b';return <button key={m} type="button" className="club-action" onClick={()=>apply(m)}><span className="club-promotion"><ChessPiece type={t} color={pos.turn()} style={settings.preferences.pieces}/></span>{pieceNames[t]}</button>
        })}<button type="button" className="club-action" onClick={()=>setPromotion([])}>İptal</button></div>}
      </div>
      <aside className="min-w-0 space-y-3">
        <section className="club-light-panel">
          <span className="club-overline">KONUM BİLGİSİ</span>
          <p className="club-subtext">Materyal dengesi: <strong>{materialScore(pos)===0?'Dengede':(materialScore(pos)>0?'Beyaz +':'Siyah +')+Math.abs(materialScore(pos))}</strong></p>
          <div className="club-inline-actions">
            <button type="button" className="club-action club-gold-action" onClick={recommend} disabled={busy||!canPlay}>{busy?'Hesaplanıyor…':'Hamle Öner'}</button>
            <button type="button" className="club-action" onClick={()=>setFlipped(v=>!v)}><ArrowUpDown aria-hidden="true" size={16}/>Çevir</button>
          </div>
          <GameNotice tone={recommended?'hint':'info'} label="ANALİZ MOTORU" title={engine ? recommended ? `Önerilen hamle: ${recommended}` : 'Bu konumda öneri bulunamadı.' : undefined} detail={engine&&recommended ? `Derinlik: ${engine.depth}` : undefined}/>
          {engine?.uci&&recommended&&<button type="button" className="club-action" onClick={()=>apply(engine.uci!)}>Öneriyi Oyna</button>}
        </section>
        <ChessNotation position={game} viewPly={ply} onSelectPly={setPly}/>
      </aside>
    </div>
  </div>;
}
