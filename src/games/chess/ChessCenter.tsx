import { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Download, GitBranch, RotateCw } from 'lucide-react';
import { buildStudy, centerGroups, studyLines, type StudyLine } from './chessCenterData';
import { ChessBoard } from './ChessBoard';
import { turkishNotation } from './formatArchivePgn';
import type { ChessSettingsState } from './chessPreferences';
import './chessCenter.css';

const quiet = () => {};
export function ChessCenter({settings,onLesson}: {settings:ChessSettingsState;onLesson:(id:string)=>void}) {
  const [entry, setEntry] = useState(() => studyLines.find(line => line.id === new URLSearchParams(location.search).get('varyant')) ?? studyLines[0]);
  const group = entry.group;
  const groupLines = studyLines.filter(line => line.group===group);
  const family = entry.family;
  const variations = groupLines.filter(line=>line.family===family);
  const heading=useRef<HTMLHeadingElement>(null);
  useEffect(()=>{heading.current?.focus({preventScroll:true});},[]);
  function select(line:StudyLine) {
    setEntry(line);
    const url=new URL(location.href);
    url.searchParams.set('varyant',line.id);
    history.replaceState(null,'',url);
  }

  return <section className="center-stack" aria-labelledby="center-heading">
    <header className="center-hero">
      <p className="center-kicker"><GitBranch size={16} aria-hidden="true"/> Satranç çalışma masası</p>
      <h1 id="center-heading" ref={heading} tabIndex={-1}>Varyant ve Taktik Merkezi</h1>
      <p>{studyLines.length} çalışma: Açılış fikirlerini karşılaştır, taktikleri ve oyun sonlarını hamle hamle incele.</p>
    </header>
    <section className="center-panel center-stack" aria-label="Çalışma seç">
      <div className="center-filters center-categories" role="group" aria-label="Çalışma bölümleri">
        {centerGroups.map(g=><button className="center-button" key={g} type="button" aria-pressed={g===group}
          onClick={()=>{if(g!==group)select(studyLines.find(line=>line.group===g)!);}}>{g}</button>)}
      </div>
      <div className="center-selects">
        <label>Çalışma ailesi<select value={family} onChange={e=>select(groupLines.find(l=>l.family===e.target.value)!)}>{[...new Set(groupLines.map(l=>l.family))].map(f=><option key={f}>{f}</option>)}</select></label>
        <label>Varyant / örnek<select value={entry.id} onChange={e=>select(variations.find(l=>l.id===e.target.value)!)}>{variations.map(l=><option key={l.id} value={l.id}>{l.name}</option>)}</select></label>
      </div>
      {variations.length>1 && <div className="center-filters center-variations" role="group" aria-label="Aynı ailedeki varyantlar">
        {variations.map(l=><button key={l.id} type="button" className="center-button center-chip" aria-pressed={l.id===entry.id} onClick={()=>select(l)}>{l.name}</button>)}
      </div>}
    </section>
    <StudyDesk key={entry.id} line={entry} settings={settings} onLesson={onLesson}/>
  </section>;
}

function StudyDesk({line,settings,onLesson}: {line:StudyLine;settings:ChessSettingsState;onLesson:(id:string)=>void}) {
  const [ply,setPly]=useState(0);
  const [flipped,flip]=useState(false);
  const [tr,setTr]=useState(true);
  const complete=useMemo(()=>buildStudy(line),[line]);
  const moves=useMemo(()=>complete.history({verbose:true}),[complete]);
  const position=useMemo(()=>buildStudy(line,ply),[line,ply]);
  const side=((line.fen?.split(' ')[1]==='b')!==flipped)?1:0;
  const notation=(i:number)=>tr?turkishNotation(moves[i].san):moves[i].san;
  const rows=useMemo(()=>{
    const result:{number:number;white?:number;black?:number}[]=[];
    moves.forEach((m,i)=>{
      const number=Number(m.before.split(' ')[5]);
      if(result.at(-1)?.number!==number)result.push({number});
      result[result.length-1][m.color==='w'?'white':'black']=i;
    });
    return result;
  },[moves]);
  function download() {
    const copy=buildStudy(line);
    copy.setHeader('Event',line.family+' / '+line.name);
    const result=copy.isCheckmate()?(copy.turn()==='w'?'0-1':'1-0'):copy.isDraw()?'1/2-1/2':'*';
    copy.setHeader('Result',result);
    const uri=URL.createObjectURL(new Blob([copy.pgn()+'\n'],{type:'application/x-chess-pgn'}));
    const a=document.createElement('a');a.href=uri;a.download=line.id+'.pgn';a.click();
    window.setTimeout(()=>URL.revokeObjectURL(uri),10000);
  }
  return <div className="center-desk">
    <div className="center-panel center-stack">
      <h2 className="center-study-name">{line.name}</h2>
      <ChessBoard position={position} moveCount={ply} side={side} selected={null} destinations={[]} canPlay={false}
        status={ply===0?'Başlangıç konumu':ply===moves.length?'Örnek çizgi tamamlandı':(position.turn()==='w'?'Sıra beyazda':'Sıra siyahta')}
        finished={false} suppressTerminalNotice onSquare={quiet} playSound={quiet} preferences={settings.preferences}/>
      <div className="center-controls" role="group" aria-label="Tahtada hamle gezintisi">
        <button className="center-button" type="button" aria-label="İlk konum" title="İlk konum" onClick={()=>setPly(0)} disabled={ply===0}><ChevronsLeft size={19}/></button>
        <button className="center-button" type="button" aria-label="Önceki hamle" title="Önceki hamle" onClick={()=>setPly(p=>Math.max(0,p-1))} disabled={ply===0}><ChevronLeft size={19}/></button>
        <p aria-live="polite">{ply?notation(ply-1):'Başlangıç'} <small>{ply}/{moves.length}</small></p>
        <button className="center-button" type="button" aria-label="Sonraki hamle" title="Sonraki hamle" onClick={()=>setPly(p=>Math.min(moves.length,p+1))} disabled={ply===moves.length}><ChevronRight size={19}/></button>
        <button className="center-button" type="button" aria-label="Son konum" title="Son konum" onClick={()=>setPly(moves.length)} disabled={ply===moves.length}><ChevronsRight size={19}/></button>
      </div>
      <button type="button" className="center-button center-wide" onClick={()=>flip(v=>!v)}><RotateCw size={16} aria-hidden="true"/> Tahtayı çevir</button>
    </div>
    <div className="center-stack">
      <section className="center-panel center-stack" aria-label="Varyant planı">
        <p className="center-kicker">{line.group} · {line.family}</p>
        <h3>Bu konumda neye bakmalı?</h3>
        <p>{line.idea}</p>
        <details><summary>Çalışmanın püf noktası</summary><p>{line.takeaway}</p></details>
        <button className="center-button center-accent" type="button" onClick={()=>onLesson(line.id)}><BookOpen size={17} aria-hidden="true"/> Akademi’de tahtada uygula</button>
        {line.source&&<a href={line.source} target="_blank" rel="noreferrer">Kaynak: Lichess</a>}
      </section>
      <section className="center-panel center-stack" aria-labelledby="center-notation">
        <div className="center-notation-head"><h3 id="center-notation">Hamle notasyonu</h3><button className="center-button" type="button" aria-label="Türkçe notasyon" aria-pressed={tr} onClick={()=>setTr(v=>!v)}>{tr?'Türkçe':'SAN'}</button></div>
        <table className="center-notation">
          <thead><tr><th scope="col">No.</th><th scope="col">Beyaz</th><th scope="col">Siyah</th></tr></thead>
          <tbody>{rows.map(row=><tr key={row.number}><th scope="row">{row.number}</th>{[row.white,row.black].map((i,color)=><td key={color}>{i===undefined?'·':<button className="center-button" type="button" aria-current={ply===i+1?'step':undefined} onClick={()=>setPly(i+1)}>{notation(i)}</button>}</td>)}</tr>)}</tbody>
        </table>
        <button className="center-button center-wide" type="button" onClick={download}><Download size={16} aria-hidden="true"/> PGN indir</button>
      </section>
    </div>
  </div>;
}
