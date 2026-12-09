import { saveGameArchive } from './gameArchive';
import type { GameResult } from '../classroom/protocol';
import { recordClubProgress } from './clubProgress';
import { useState } from 'react';
import { Archive, ArrowDown, ArrowLeft, ArrowRight, BookOpen, CirclePlay, Gamepad2, Grid2X2, LockKeyhole, Puzzle, Sparkles, Trophy, CalendarDays } from 'lucide-react';
import { GAMES } from '../constants/games';
import { GameThumbnail } from '../components/GameThumbnail';
import { InstallButton } from '../components/InstallButton';
import { supportsQuickOnlineRooms } from '../clubMode';
import { BoardDesk } from './BoardDesk';
import { isBoardGame, type BoardGame, type Difficulty } from './boardGames';
import { clubGameUrl, clubGuideUrl, findClubGame, gameCatalog } from './gameCatalog';
import { guideVideos } from './guideVideos';
import { PuzzleDesk, RebusDesk } from './PuzzleDesk';
import { useChessPreferences } from './chess/chessPreferences';
import './playClub.css';

type Filter = 'all'|'board'|'puzzle';
const filters = [{id:'all', label:'Tümü'}, {id:'board', label:'Masa Oyunları'}, {id:'puzzle', label:'Bulmacalar'}] as const;
const isPuzzle = (id:string) => !isBoardGame(id);
const brand = '/icons/turnuva-chess.svg?v=3';
function savePuzzleResult(result:GameResult){
  recordClubProgress(result);
  saveGameArchive(result);
}

export function PlayClub(){
  const params=new URLSearchParams(location.search);
  const invitation=params.get('room')??'';
  const [roomGame,setRoomGame]=useState<BoardGame|null>(null);
  const entry=findClubGame(roomGame)??findClubGame(params.get('oyun'))??(invitation&&supportsQuickOnlineRooms?findClubGame('mangala'):undefined);
  const [filter,setFilter]=useState<Filter>('all');
  const [difficulty,setDifficulty]=useState<Difficulty>(entry?.id==='rebus'?'normal':'easy');
  const settings=useChessPreferences();
  return <div className="play-club">
    <header className="play-club-top"><div className={`play-top-inner${entry?'':' play-home-top'}`}>
      <a className="play-brand" href="/"><img src={brand} alt="" width="44" height="44"/><span>Oyun Kulübü</span></a>
      {entry ? <div className="play-top-actions"><a className="play-quiet" href="/"><Grid2X2 aria-hidden="true" size={16}/> Tüm Oyunlar</a><InstallButton/></div>
        : <>
          <nav className="play-home-nav" aria-label="Oyun Kulübü ana menüsü">
            <a className="play-quiet" href="/?turnuva=ogrenci"><Trophy aria-hidden="true" size={16}/><span>Turnuvalar</span></a>
            <a className="play-quiet" href="/?arsiv=1"><Archive aria-hidden="true" size={16}/><span>Oyun Arşivi</span></a>
            <a className="play-primary play-teacher-entry" href="/?turnuva=canli&amp;kip=ogretmen&amp;giris=1"><LockKeyhole aria-hidden="true" size={16}/><span>Öğretmen Girişi</span></a>
          </nav>
          <div className="play-top-actions play-top-install"><InstallButton/></div>
        </>}
    </div></header>
    {!entry ? <main className="play-shell">
      <section className="play-hero">
        <div>
          <p className="play-kicker"><Sparkles size={16} aria-hidden="true"/> STRATEJİ · ZEKA · EĞLENCE</p>
          <h1>Her oyunda<br/>yeni bir <em>hamle.</em></h1>
          <p>Arkadaşınla aynı ekranda oyna, bilgisayara meydan oku ya da bir bulmaca çöz.</p>
          <div className="play-hero-actions" aria-label="Kulüp kısayolları">
            <a className="play-primary" href="#oyunlar"><ArrowDown size={16} aria-hidden="true"/><span>Oyunları Keşfet</span></a>
            <a className="play-quiet" href="/?gelisim=1"><Trophy size={16} aria-hidden="true"/><span>Rozetler ve Gelişim</span></a>
          </div>
        </div>
        <div className="play-hero-art" aria-hidden="true"><div className="play-mosaic"><Grid2X2/><Puzzle/><Gamepad2/><Sparkles/></div></div>
      </section>
      <section id="turnuvalar" className="play-tournaments" aria-labelledby="tournament-home-title">
        <span className="play-tournament-mark"><Trophy size={25} aria-hidden="true"/></span>
        <div className="play-tournament-copy"><p className="play-kicker">OKUL VE SINIF TURNUVALARI</p>
          <h2 id="tournament-home-title">Turnuva Merkezi</h2>
          <p>Öğrenci odalarında davet koduyla oyna; fikstür ve sonuçları takip et.</p>
        </div>
        <div className="play-tournament-actions">
          <a className="play-primary" href="/?turnuva=canli"><Trophy size={16} aria-hidden="true"/> Oyun Odaları</a>
          <a className="play-quiet" href="/?turnuva=ogrenci"><CalendarDays size={16} aria-hidden="true"/> Fikstür ve Sonuçlar</a>
        </div>
      </section>
      <section className="play-library" id="oyunlar" aria-labelledby="library-title">
        <div className="play-section-title">
          <div><p className="play-kicker">KULÜP KOLEKSİYONU · {gameCatalog.length} OYNANABİLİR OYUN</p><h2 id="library-title">Oyunlar ve bulmacalar</h2><a className="play-guide-entry" href={clubGuideUrl('satranc')}><BookOpen size={16} aria-hidden="true"/> Tüm rehberler ve videolar</a></div>
          <div className="play-filters" role="group" aria-label="Oyun kategorileri">
            {filters.map(f=><button type="button" key={f.id} onClick={()=>setFilter(f.id)} aria-pressed={filter===f.id}>{f.label}</button>)}
          </div>
        </div>
        <div className="play-library-grid">
          {gameCatalog.filter(({id})=> filter==='all'||(filter==='puzzle')===isPuzzle(id)).map(({id,photo,name,icon:Icon})=><article key={id} className="play-game-card">
            <a className="play-cover" href={clubGameUrl(id)} aria-label={name}><GameThumbnail gameType={photo} decorative className="play-game-photo"/><span className="play-card-icon"><Icon size={20} aria-hidden="true"/></span></a>
            <div className="play-card-body">
              <span className="play-category">{isPuzzle(id)?'BULMACA':'MASA OYUNU'}</span>
              <h3>{name}</h3>
              <p>{GAMES[photo].shortDesc}</p>
              <div className="play-card-tools">
                <a href={clubGameUrl(id)} aria-label={name+' oyna'}>Oyna <ArrowRight size={14} aria-hidden="true"/></a>
                <a href={clubGuideUrl(photo)} aria-label={name+' rehberi'}><BookOpen size={14} aria-hidden="true"/> Rehber</a>
                {guideVideos[photo]&&<a href={clubGuideUrl(photo,true)} aria-label={name+' videosu'}><CirclePlay size={14} aria-hidden="true"/> Video</a>}
              </div>
            </div>
          </article>)}
        </div>
      </section>
    </main>: <main className="play-shell play-studio">
      <a className="play-back" href="/"><ArrowLeft size={16} aria-hidden="true"/> Oyunlara dön</a>
      <section className="play-studio-intro">
        <span className="play-studio-icon"><entry.icon aria-hidden="true" size={27}/></span>
        <div><p className="play-kicker">{isPuzzle(entry.id)?'BULMACA ATÖLYESİ':'OYUN MASASI'}</p><h1>{entry.name}</h1><p>{GAMES[entry.photo].shortDesc}</p></div>
      </section>
      <section className="play-studio-card" aria-label={entry.name+' oyun alanı'}>
        <div className="play-options">
          <div className="play-guide-actions">
            <a className="play-quiet" href={clubGuideUrl(entry.photo)} target="_blank" rel="noopener"><BookOpen size={17} aria-hidden="true"/> Nasıl Oynanır?</a>
            {guideVideos[entry.photo]&&<a className="play-quiet" href={clubGuideUrl(entry.photo,true)} target="_blank" rel="noopener"><CirclePlay size={17} aria-hidden="true"/> Video Anlatım</a>}
          </div>
          <label><span>Zorluk</span><select value={difficulty} onChange={e=>setDifficulty(e.target.value as Difficulty)} aria-label="Zorluk"><option value="easy">Kolay</option><option value="normal">Orta</option><option value="hard">Zor</option></select></label>
        </div>
        {isBoardGame(entry.id)? <BoardDesk key={invitation?'invite':entry.id} selectedGame={entry.id} invitation={invitation} difficulty={difficulty} onlineAllowed={supportsQuickOnlineRooms} onRoomGameChange={setRoomGame} chessSettings={settings} onResult={recordClubProgress}/>
            : entry.id==='rebus'?<RebusDesk key={difficulty} difficulty={difficulty} onResult={savePuzzleResult}/>
              : <PuzzleDesk key={entry.id+difficulty} kind={entry.id} difficulty={difficulty} onResult={savePuzzleResult}/>}
      </section>
    </main>}
    <footer className="play-footer">Oyun Kulübü <span>Reklamsız · Üyeliksiz</span></footer>
  </div>;
}
