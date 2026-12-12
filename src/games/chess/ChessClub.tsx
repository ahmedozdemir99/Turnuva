import { isClubBuild, supportsQuickOnlineRooms } from '../../clubMode';
import { lazy, Suspense, useState } from 'react';
import {
  Archive, ArrowRight, ArrowLeft, BookOpen, CirclePlay, Clock3, Crosshair, Download, Gamepad2, GitBranch, History,
  Medal, MonitorPlay, Puzzle, Settings2, ShieldCheck, Swords, Trophy, Users,
} from 'lucide-react';
import type { GameResult } from '../../classroom/protocol';
import { InstallButton } from '../../components/InstallButton';
import { BoardDesk } from '../BoardDesk';
import { FullScreenPlay } from '../FullScreenPlay';
import { recordClubProgress } from '../clubProgress';
import { clubGuideUrl } from '../gameCatalog';
import '../playClub.css';
import type { Difficulty } from '../boardGames';
import { ChessSettings } from './ChessSettings';
import { chessTimeControls, type TimeControl } from './chessClock';
import { clubPuzzles, readClubGames, type ClubGame } from './chessClubData';
import { academyLessonCount } from './chessLessons';
import { useChessPreferences } from './chessPreferences';
import './chessClub.css';

const Center=lazy(()=>import('./ChessCenter').then(m=>({default:m.ChessCenter})));
const Academy=lazy(()=>import('./ChessAcademy').then(m=>({default:m.ChessAcademy})));
const Tactics=lazy(()=>import('./ChessTactics').then(m=>({default:m.ChessTactics})));
const Study=lazy(()=>import('./ChessStudy').then(m=>({default:m.ChessStudy})));
const marks=[
  {id:'play',label:'Oyna',icon:Swords,hint:'Rakibini ve süreyi seç'},
  {id:'puzzles',label:'Bulmacalar',icon:Puzzle,hint:'Günlük, temalı, süreli'},
  {id:'learn',label:'Akademi',icon:BookOpen,hint:'Derslerle geliş'},
  {id:'center',label:'Varyant Merkezi',icon:GitBranch,hint:'Açılış, taktik ve oyun sonu'},
  {id:'analysis',label:'Analiz',icon:Crosshair,hint:'PGN, FEN ve yerel motor'},
  {id:'history',label:'Maçlarım',icon:History,hint:'Kayıtlı oyunların'},
  {id:'settings',label:'Ayarlar',icon:Settings2,hint:'Tahtanı kişiselleştir'},
] as const;
type Page=typeof marks[number]['id'];
const pageIds:Record<string,Page>={oyna:'play',bulmaca:'puzzles',ders:'learn',merkez:'center',analiz:'analysis',maclar:'history',ayarlar:'settings'};
const codes:Record<Page,string>={play:'oyna',puzzles:'bulmaca',learn:'ders',center:'merkez',analysis:'analiz',history:'maclar',settings:'ayarlar'};
const presets:TimeControl[]=['untimed','bullet','blitz','rapid','rapid-15','classical'];
const levels:Record<Difficulty,{label:string;hint:string}>={
  easy:{label:'Çırak',hint:'Öğrenirken hata yapmana alan açar.'},
  normal:{label:'Kulüp Oyuncusu',hint:'Taş değişimlerini ve karşı hamleleri hesaplar.'},
  hard:{label:'Usta',hint:'Taktik tehditleri daha derin tarar.'},
};

function firstPage():Page {
  return pageIds[new URLSearchParams(location.search).get('satranc')??'']??'play';
}

export function ChessClub({ invitation='', onlineAllowed=supportsQuickOnlineRooms, onResult, compact=false }: {
  invitation?: string; onlineAllowed?: boolean; onResult?: (result:GameResult)=>void;compact?:boolean;
}) {
  const settings=useChessPreferences();
  const [page,setPage]=useState<Page>(firstPage);
  const [lessonId,setLessonId]=useState(()=>new URLSearchParams(location.search).get('ders')??'');
  const [analysis,setAnalysis]=useState({pgn:'',key:0});
  const [games,setGames]=useState(readClubGames);
  const [opponent,setOpponent]=useState<'solo'|'local'|'online'>(invitation&&onlineAllowed?'online':'solo');
  const [difficulty,setDifficulty]=useState<Difficulty>('easy');
  const [timing,setTiming]=useState<TimeControl>('untimed');
  const [session,setSession]=useState<{id:number;opponent:'solo'|'local'|'online';difficulty:Difficulty;timing:TimeControl}|null>(
    invitation&&onlineAllowed?{id:1,opponent:'online',difficulty:'easy',timing:'untimed'}:null
  );
  const [onlineHint,setOnlineHint]=useState(false);
  function choose(next:Page,scroll=true,lesson='',variant=''){
    setPage(next);
    setLessonId(lesson);
    if(next==='history')setGames(readClubGames());
    const url=new URL(window.location.href);
    url.searchParams.set('satranc',codes[next]);
    if (lesson) url.searchParams.set('ders',lesson); else url.searchParams.delete('ders');
    if (variant) url.searchParams.set('varyant',variant); else if(next!=='center') url.searchParams.delete('varyant');
    window.history.replaceState(null,'',url);
    if(scroll)requestAnimationFrame(()=>document.getElementById('club-current')?.scrollIntoView({block:'start'}));
  }
  function analyze(pgn:string){
    setAnalysis(current=>({pgn,key:current.key+1}));choose('analysis');
  }
  function launch(){
    if(session&&!window.confirm('Açık oyun değişecek. Yeni oyuna başlansın mı?'))return;
    const id=(session?.id??0)+1;
    setSession({id,opponent,difficulty,timing});
    requestAnimationFrame(()=>document.getElementById('club-board')?.scrollIntoView({block:'start'}));
  }

  return <div className={`chess-club play-theme ${compact?'club-compact':''}`}>
    {!compact&&<header className="club-topbar">
      <div className="club-top-inner">
        <a className="club-brand" href="/">
          <img src="/icons/turnuva-chess.svg?v=3" width="47" height="47" alt=""/>
          <span><strong>Oyun Kulübü</strong><small>SATRANÇ</small></span>
        </a>
        <div className="club-top-actions"><a className="club-other" href="/"><ArrowLeft size={15} aria-hidden="true"/> Tüm Oyunlar</a><div className="club-install"><InstallButton/></div></div>
      </div>
    </header>}
    <div className="club-layout">
      <aside className="club-sidebar">
        <span className="club-overline">KULÜP MENÜSÜ</span>
        <nav aria-label="Satranç kulübü menüsü" className="club-nav">{marks.map(({id,label,icon:Icon,hint})=><button className="club-nav-item" type="button" key={id}
          aria-current={page===id?'page':undefined} onClick={()=>choose(id,false)}><Icon size={19} aria-hidden="true"/>
          <span><strong>{label}</strong><small>{hint}</small></span>{page===id&&<ArrowRight size={14} aria-hidden="true" className="club-nav-arrow"/>}</button>)}</nav>
        <div className="club-nav-note"><ShieldCheck size={18} aria-hidden="true"/><p>Oyun geçmişi ve tercihler bu cihazda kalır. Üyelik gerekmez.</p></div>
      </aside>
      <main id="club-current" className="club-main">
        <div hidden={page!=='play'} className="club-panel-stack">
          <section className="club-hero">
            <div className="club-hero-copy">
              <span className="club-hero-tag"><Medal size={15} aria-hidden="true"/> SATRANÇ KULÜBÜ</span>
              <h1>Tahta hazır.<br/><em>Hamle sende.</em></h1>
              <p>Bilgisayarla çalış, bir arkadaşınla aynı tahtayı paylaş ya da bir taktik dene.</p>
              <div className="club-inline-actions club-even-actions"><button type="button" className="club-action club-gold-action" onClick={()=>document.getElementById('club-match')?.scrollIntoView({block:'start'})}>Oyun Kur <ArrowRight aria-hidden="true" size={16}/></button>
                <button type="button" className="club-action club-glass" onClick={()=>choose('puzzles')}>Günün Bulmacası</button></div>
            </div>
            <div className="club-hero-art" aria-hidden="true"><div className="club-art-grid"/><img src="/icons/turnuva-chess.svg" alt="" width="268" height="268"/></div>
          </section>
          <div className="club-stat-grid">
            <button className="club-stat" type="button" onClick={()=>choose('puzzles')}><Puzzle aria-hidden="true"/><span><strong>{clubPuzzles.length} taktik</strong><small>Bulmaca atölyesi</small></span></button>
            <button className="club-stat" type="button" onClick={()=>choose('learn')}><BookOpen aria-hidden="true"/><span><strong>{academyLessonCount} ders</strong><small>Satranç akademisi</small></span></button>
            <button className="club-stat" type="button" onClick={()=>choose('analysis')}><Crosshair aria-hidden="true"/><span><strong>PGN &amp; FEN</strong><small>Analiz masası</small></span></button>
          </div>
          <section id="club-match" className="club-light-panel">
            <div className="play-guide-actions" aria-label="Satranç rehberi ve videosu">
              <a className="club-action" href={clubGuideUrl('satranc')} target="_blank" rel="noopener"><BookOpen size={17} aria-hidden="true"/> Nasıl Oynanır?</a>
              <a className="club-action" href={clubGuideUrl('satranc',true)} target="_blank" rel="noopener"><CirclePlay size={17} aria-hidden="true"/> Video Anlatım</a>
            </div>

            <div className="club-panel-title"><div><span className="club-overline">YENİ OYUN</span><h2>Masayı kur</h2></div><Clock3 aria-hidden="true"/></div>
            <div className="club-mode-grid">
              <button type="button" className="club-action" aria-pressed={opponent==='solo'} onClick={()=>setOpponent('solo')}><MonitorPlay size={17} aria-hidden="true"/>Bilgisayara Karşı</button>
              <button type="button" className="club-action" aria-pressed={opponent==='local'} onClick={()=>setOpponent('local')}><Users size={17} aria-hidden="true"/>İki Kişi · Aynı Cihaz</button>
              {onlineAllowed
                ? <button type="button" className="club-action" aria-pressed={opponent==='online'} onClick={()=>setOpponent('online')}><Gamepad2 size={17} aria-hidden="true"/>Çevrimiçi · Oda</button>
                : <button type="button" className="club-action" aria-expanded={onlineHint} onClick={()=>setOnlineHint(x=>!x)}><Gamepad2 size={17} aria-hidden="true"/>Çevrimiçi Durumu</button>}
            </div>
            {onlineHint&&!onlineAllowed&&<p className="club-feedback">{isClubBuild
              ?<>Çevrimiçi maçlar ve okul turnuvaları için <a href="/?turnuva=canli">Turnuva Merkezi · Oyun Odaları</a> bölümünü kullanabilirsin.</>
              :'Bu yayında çevrimiçi oda sunucusu bağlı değil. Bilgisayara karşı veya aynı cihazda iki kişi oynayabilirsin.'}</p>}
            {opponent==='solo'&&<div className="space-y-2"><p className="club-field-title">Rakip seviyesi</p><div className="club-inline-actions club-even-options">
              {(Object.entries(levels) as [Difficulty,typeof levels.easy][]).map(([id,item])=><button key={id} type="button" className="club-action" aria-pressed={difficulty===id} onClick={()=>setDifficulty(id)}>{item.label}</button>)}
            </div><p className="club-subtext">{levels[difficulty].hint}</p></div>}
            <div className="space-y-2"><p className="club-field-title">Süre</p><div className="club-inline-actions club-even-options">
              {presets.map(id=><button key={id} type="button" className="club-action" onClick={()=>setTiming(id)} aria-pressed={timing===id}>{chessTimeControls[id].label}</button>)}
            </div></div>
            <div className="club-inline-actions club-even-actions"><button type="button" className="club-action club-gold-action" onClick={launch}><Swords size={17} aria-hidden="true"/>{session?'Yeni Oyun Başlat':'Oyunu Başlat'}</button>
            {session&&<button type="button" className="club-action" onClick={()=>document.getElementById('club-board')?.scrollIntoView({block:'start'})}>Açık Oyuna Dön</button>}</div>
          </section>
          {session&&<section id="club-board" className="club-light-panel club-board">
            <div className="club-panel-title"><div><span className="club-overline">MAÇ MASASI</span><h2>Oyun tahtası</h2></div><Trophy aria-hidden="true"/></div>
            <BoardDesk key={session.id} selectedGame="chess" difficulty={session.difficulty} invitation={invitation} onResult={result=>{if(isClubBuild)recordClubProgress(result);onResult?.(result);}}
              chessSettings={settings} initialControl={session.timing} initialMode={session.opponent} onlineAllowed={onlineAllowed} onChessAnalyze={analyze}/>
          </section>}
        </div>
        <Suspense fallback={<p className="club-light-panel" role="status">Satranç alanı açılıyor…</p>}>
          {page==='learn'&&<div className="club-light-panel club-academy"><FullScreenPlay title="Satranç Akademisi"><Academy key={lessonId} initialLessonId={lessonId} settings={settings} onBack={()=>choose('play')} onCenter={id=>choose('center',true,'',id)}/></FullScreenPlay></div>}
          {page==='center'&&<div className="club-light-panel club-center"><FullScreenPlay title="Varyant ve Taktik Merkezi"><Center settings={settings} onLesson={id=>choose('learn',true,id)}/></FullScreenPlay></div>}
          {page==='puzzles'&&<div className="club-light-panel"><FullScreenPlay title="Satranç Bulmacaları"><Tactics settings={settings}/></FullScreenPlay></div>}
          {page==='analysis'&&<div className="club-light-panel"><FullScreenPlay title="Satranç Analizi"><Study key={analysis.key} initialPgn={analysis.pgn} settings={settings}/></FullScreenPlay></div>}
        </Suspense>
        {page==='history'&&<section className="club-light-panel">
          <div className="club-panel-title"><div><span className="club-overline">OYUN GEÇMİŞİ</span><h2>Maçlarım</h2></div><History aria-hidden="true"/></div>
          <p className="club-subtext">Bitirdiğin veya tahtada kaydettiğin maçlar burada. Son 100 kayıt bu tarayıcıda saklanır.</p>
          {isClubBuild&&<a className="club-action" href="/?arsiv=1"><Archive size={16} aria-hidden="true"/> Tüm Oyun Arşivi</a>}
          {!games.length?<div className="club-empty"><History size={25} aria-hidden="true"/><p>Henüz kayıt yok. Bir maç oyna veya açık maçını kaydet.</p><button type="button" className="club-action club-gold-action" onClick={()=>choose('play')}>Oyuna Git</button></div>:<div className="club-history">
            {games.map(g=><GameCard key={g.id} game={g} onOpen={()=>analyze(g.pgn)}/>)}
          </div>}
        </section>}
        {page==='settings'&&<section className="club-light-panel">
          <div className="club-panel-title"><div><span className="club-overline">KİŞİSELLEŞTİR</span><h2>Kulüp ayarları</h2></div><Settings2 aria-hidden="true"/></div>
          <p className="club-subtext">Tahta, taş, ses ve animasyon tercihleri bu tarayıcıda saklanır.</p>
          <ChessSettings {...settings} />
          <div className="club-inline-actions"><div className="club-install club-install-invert"><InstallButton/></div><a className="club-action" href="/icons/turnuva-chess-512.png" download="Turnuva-Satranc-Ikonu.png"><Download aria-hidden="true" size={16}/>İkonu İndir</a></div>
        </section>}
        <footer className="club-footer"><span>Oyun Kulübü</span><span>Satranç</span></footer>
      </main>
    </div>
  </div>;
}

function GameCard({game,onOpen}:{game:ClubGame;onOpen:()=>void}){
  function download(){
    const href=URL.createObjectURL(new Blob([game.pgn],{type:'application/x-chess-pgn'}));
    const a=document.createElement('a');a.href=href;a.download='turnuva-mac.pgn';a.click();setTimeout(()=>URL.revokeObjectURL(href),1500);
  }
  const d=new Date(game.date);
  return <article className="club-history-row">
    <div><strong>{game.label}</strong><p>{game.result} · {Number.isFinite(d.getTime())?d.toLocaleDateString('tr-TR'):'Tarih yok'}</p></div>
    <div className="club-inline-actions"><button type="button" className="club-action" onClick={onOpen}>Analiz Et <ArrowRight size={15} aria-hidden="true"/></button><button type="button" className="club-action" onClick={download}>PGN İndir</button></div>
  </article>
}
