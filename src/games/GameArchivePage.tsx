import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { Archive, ArrowLeft, Download, FileText, LockKeyhole, Trophy } from 'lucide-react';
import { gameNames } from '../classroom/protocol';
import {
  decodeGameBackup, encodeGameBackup, restoreGameBackup, GAME_BACKUP_MAX_BYTES, archiveModes, archiveOutcomes, gameArchiveChanged, gameArchiveKey, readGameArchive,
  type ArchiveGame, type GameArchiveRecord,
} from './gameArchive';
import { archivePgnDate, prepareArchiveNotation } from './chess/formatArchivePgn';
import { clubGamesKey } from './chess/chessClubData';
import './playClub.css';
import './gameArchive.css';

const dateFormatter=new Intl.DateTimeFormat('tr-TR',{dateStyle:'medium',timeStyle:'short'});
const PAGE_SIZE=20;

function savePgn(entry:GameArchiveRecord, notation:string) {
  if(entry.game!=='chess'||!entry.pgn)return;
  const url=URL.createObjectURL(new Blob([notation],{type:'application/x-chess-pgn;charset=utf-8'}));
  const download=document.createElement('a');
  download.href=url;
  download.download='oyun-kulubu-satranc-'+archivePgnDate(entry.at).replaceAll('.','-')+'.pgn';
  document.body.append(download);
  try{download.click();}finally{download.remove();window.setTimeout(()=>URL.revokeObjectURL(url),1000);}
}

function GameArchiveBackup() {
  const input = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<GameArchiveRecord[]>();
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const report = (err: unknown) => setError(err instanceof Error ? err.message : 'Yedek işlemi tamamlanamadı.');
  const select = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.currentTarget.files?.[0];
    e.currentTarget.value = '';
    if (!file) return;
    setPending(undefined); setNote(''); setError('');
    try {
      if (file.size > GAME_BACKUP_MAX_BYTES) throw new Error('Yedek dosyası 5 MB sınırını aşıyor.');
      setPending(decodeGameBackup(await file.text()));
    } catch (err) { report(err); }
  };
  return <details className="game-archive-body play-studio-card">
    <summary>Oyun arşivi yedekleme</summary>
    <p className="game-archive-count">Kişisel oyun sonuçları ve satranç hamleleri yedeklenir; turnuva fikstürleri dahil değildir.</p>
    <div className="flex flex-wrap gap-2">
      <button type="button" className="play-quiet" onClick={() => {
        setError(''); setNote('');
        try {
          const url = URL.createObjectURL(new Blob([encodeGameBackup()], {type:'application/json'}));
          const a = document.createElement('a');
          a.href = url; a.download = 'oyun-arsivi-'+new Date().toISOString().slice(0,10)+'.json';
          document.body.append(a);
          try { a.click(); } finally { a.remove(); setTimeout(() => URL.revokeObjectURL(url), 10000); }
          setNote('İndirme başlatıldı. Yedeği özel bir yerde sakla.');
        } catch (err) { report(err); }
      }}><Download size={16} aria-hidden="true"/> Oyun arşivi yedeği indir</button>
      <button type="button" className="play-quiet" onClick={() => input.current?.click()}>JSON yedeği seç ve geri yükle</button>
      <input ref={input} hidden type="file" accept=".json,application/json" aria-label="Oyun arşivi yedeği" onChange={select}/>
    </div>
    {pending && <div className="flex flex-wrap items-center gap-2">
      <p>{pending.length} kayıt bulundu. Mevcut kayıtlar korunur.</p>
      <button type="button" className="play-quiet" disabled={!pending.length} onClick={() => {
        try {
          const added = restoreGameBackup(pending);
          setPending(undefined); setError(''); setNote(added ? added+' oyun kaydı eklendi.' : 'Eklenecek yeni kayıt yok.');
        } catch (err) { report(err); }
      }}>Yeni kayıtları ekle</button>
      <button type="button" className="play-quiet" onClick={() => setPending(undefined)}>Vazgeç</button>
    </div>}
    {note && <p role="status">{note}</p>}
    {error && <p role="alert">{error}</p>}
  </details>;
}

function ArchiveNotation({entry}:{entry:GameArchiveRecord}){
  const [expanded,setExpanded]=useState(false);
  const score=useMemo(()=>expanded?prepareArchiveNotation(entry):null,[entry,expanded]);
  return <details className="game-archive-notation" onToggle={e=>setExpanded(e.currentTarget.open)}>
    <summary><FileText size={16} aria-hidden="true"/> Satranç hamleleri</summary>
    {score&&<>
      {score.rows.length>0?<div className="archive-move-scroll" tabIndex={0} aria-label="Kaydırılabilir satranç hamleleri">
        <table className="archive-move-table" aria-label="Satranç hamleleri">
          <thead><tr><th scope="col">No</th><th scope="col">Beyaz</th><th scope="col">Siyah</th></tr></thead>
          <tbody>{score.rows.map(row=><tr key={row.number}><th scope="row">{row.number}</th><td>{row.white??'–'}</td><td>{row.black??'–'}</td></tr>)}</tbody>
        </table>
      </div>:score.movetext?<pre>{score.movetext}</pre>:<p className="game-archive-count">Bu kayıtta hamle yok.</p>}
      <button type="button" className="play-quiet" onClick={()=>savePgn(entry,score.download)}>
        <Download size={16} aria-hidden="true"/> PGN indir
      </button>
    </>}
  </details>;
}

export function GameArchivePage(){
  const [entries,setEntries]=useState(readGameArchive);
  const [game,setGame]=useState<ArchiveGame|'all'>('all');
  const [mode,setMode]=useState<keyof typeof archiveModes|'all'>('all');
  const [limit,setLimit]=useState(PAGE_SIZE);
  useEffect(()=>{
    const refresh=()=>setEntries(readGameArchive());
    const onStorage=(event:StorageEvent)=>{if(!event.key||event.key===gameArchiveKey||event.key===clubGamesKey)refresh();};
    window.addEventListener(gameArchiveChanged,refresh);
    window.addEventListener('storage',onStorage);
    window.addEventListener('pageshow',refresh);
    return ()=>{
      window.removeEventListener(gameArchiveChanged,refresh);
      window.removeEventListener('storage',onStorage);
      window.removeEventListener('pageshow',refresh);
    };
  },[]);
  const filtered=useMemo(()=>entries.filter(entry=>(game==='all'||entry.game===game)&&(mode==='all'||entry.mode===mode)),[entries,game,mode]);
  return <div className="play-club">
    <header className="play-club-top"><div className="play-top-inner">
      <a className="play-brand" href="/"><img src="/icons/turnuva-chess.svg?v=3" alt="" width="44" height="44"/><span>Oyun Kulübü</span></a>
      <a className="play-quiet" href="/#oyunlar"><ArrowLeft size={16} aria-hidden="true"/> Oyunlara dön</a>
    </div></header>
    <main className="play-shell game-archive-shell">
      <section className="play-studio-intro">
        <span className="play-studio-icon"><Archive size={27} aria-hidden="true"/></span>
        <div><p className="play-kicker">OYUNCU DEFTERİ</p><h1>Oyun Arşivi</h1>
          <p>Oyun sonuçlarını, bulmaca kayıtlarını ve satranç hamlelerini yeniden aç.</p></div>
      </section>
      <p className="game-archive-private"><LockKeyhole size={16} aria-hidden="true"/> Arşiv bu tarayıcıda saklanır, cihazlar arasında eşitlenmez.</p>
      <GameArchiveBackup />
      <section className="play-studio-card game-archive-body" aria-labelledby="archive-list-heading">
        <h2 id="archive-list-heading">Geçmiş oyunlar</h2>
        <div className="game-archive-filters">
          <label>Oyun<select value={game} onChange={e=>{setGame(e.currentTarget.value as typeof game);setLimit(PAGE_SIZE);}}>
            <option value="all">Tüm oyunlar</option>
            {Object.entries(gameNames).sort((a,b)=>a[1].localeCompare(b[1],'tr')).map(([id,name])=><option key={id} value={id}>{name}</option>)}
          </select></label>
          <label>Oyun türü<select value={mode} onChange={e=>{setMode(e.currentTarget.value as typeof mode);setLimit(PAGE_SIZE);}}>
            <option value="all">Tüm türler</option>
            {Object.entries(archiveModes).map(([id,name])=><option key={id} value={id}>{name}</option>)}
          </select></label>
        </div>
        <p className="game-archive-count" role="status">{filtered.length===0?'Henüz kayıt görünmüyor.':filtered.length+' kayıt'}</p>
        {!filtered.length?<div className="game-archive-empty">
          <Trophy size={22} aria-hidden="true"/>
          <p>{entries.length?'Bu seçimle eşleşen oyun yok.':'Bir oyun bitirdiğinde sonucu burada görebilirsin.'}</p>
          {!entries.length&&<a className="play-primary" href="/#oyunlar">Bir oyun seç</a>}
        </div>:<ul className="game-archive-items">
          {filtered.slice(0,limit).map(entry=><li key={entry.id}>
            <div className="game-archive-line">
              <div><h3>{gameNames[entry.game]}</h3><p>{archiveModes[entry.mode]} · <time dateTime={new Date(entry.at).toISOString()}>{dateFormatter.format(entry.at)}</time></p></div>
              <span className="game-archive-outcome" data-outcome={entry.outcome}>{archiveOutcomes[entry.outcome]}</span>
            </div>
            {entry.pgn&&<ArchiveNotation entry={entry}/>}
          </li>)}
        </ul>}
        {filtered.length>limit&&<button type="button" className="play-quiet" onClick={()=>setLimit(limit+PAGE_SIZE)}>Daha fazla göster</button>}
      </section>
    </main>
    <footer className="play-footer">Oyun Kulübü <span>Kişisel oyun arşivi</span></footer>
  </div>;
}
