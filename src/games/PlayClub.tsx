import { useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, BookOpen, Gamepad2, Grid2X2, Puzzle, Sparkles } from 'lucide-react';
import { GAMES } from '../constants/games';
import { GameThumbnail } from '../components/GameThumbnail';
import { InstallButton } from '../components/InstallButton';
import { BoardDesk } from './BoardDesk';
import { isBoardGame, type Difficulty } from './boardGames';
import { GameGuide } from './GameGuide';
import { clubGameUrl, findClubGame, gameCatalog } from './gameCatalog';
import { FullScreenPlay } from './FullScreenPlay';
import { PuzzleDesk, RebusDesk } from './PuzzleDesk';
import { useChessPreferences } from './chess/chessPreferences';
import './playClub.css';

type Filter = 'all'|'board'|'puzzle';
const filters = [{id:'all', label:'Tümü'}, {id:'board', label:'Masa Oyunları'}, {id:'puzzle', label:'Bulmacalar'}] as const;
const isPuzzle = (id:string) => !isBoardGame(id);
const brand = '/icons/oyun-kulubu.svg';

export function PlayClub(){
  const params=new URLSearchParams(location.search);
  const entry=findClubGame(params.get('oyun'));
  const [filter,setFilter]=useState<Filter>('all');
  const [guide,setGuide]=useState(params.has('rehber'));
  const [difficulty,setDifficulty]=useState<Difficulty>(entry?.id==='rebus'?'normal':'easy');
  const guideButton=useRef<HTMLButtonElement>(null);
  const settings=useChessPreferences();
  return <div className="play-club">
    <header className="play-club-top"><div className="play-top-inner">
      <a className="play-brand" href="/"><img src={brand} alt="" width="44" height="44"/><span>Oyun Kulübü</span></a>
      <div className="play-top-actions">{entry&&<a className="play-quiet" href="/"><Grid2X2 aria-hidden="true" size={16}/> Tüm Oyunlar</a>}<InstallButton/></div>
    </div></header>
    {!entry ? <main className="play-shell">
      <section className="play-hero">
        <div>
          <p className="play-kicker"><Sparkles size={16} aria-hidden="true"/> STRATEJİ · ZEKA · EĞLENCE</p>
          <h1>Her oyunda<br/>yeni bir <em>hamle.</em></h1>
          <p>Arkadaşınla aynı ekranda oyna, bilgisayara meydan oku ya da bir bulmaca çöz.</p>
          <a className="play-primary" href="#oyunlar">Oyunları Keşfet <ArrowDown size={16} aria-hidden="true"/></a>
        </div>
        <div className="play-hero-art" aria-hidden="true"><div className="play-mosaic"><Grid2X2/><Puzzle/><Gamepad2/><Sparkles/></div></div>
      </section>
      <section className="play-library" id="oyunlar" aria-labelledby="library-title">
        <div className="play-section-title">
          <div><p className="play-kicker">KULÜP KOLEKSİYONU</p><h2 id="library-title">Oyunlar ve bulmacalar</h2></div>
          <div className="play-filters" role="group" aria-label="Oyun kategorileri">
            {filters.map(f=><button type="button" key={f.id} onClick={()=>setFilter(f.id)} aria-pressed={filter===f.id}>{f.label}</button>)}
          </div>
        </div>
        <div className="play-library-grid">
          {gameCatalog.filter(({id})=> filter==='all'||(filter==='puzzle')===isPuzzle(id)).map(({id,photo,name,icon:Icon})=><a key={id} className="play-game-card" href={clubGameUrl(id)} aria-label={name}>
            <div className="play-cover"><GameThumbnail gameType={photo} decorative className="play-game-photo"/><span className="play-card-icon"><Icon size={20} aria-hidden="true"/></span></div>
            <div className="play-card-body">
              <span className="play-category">{isPuzzle(id)?'BULMACA':'MASA OYUNU'}</span>
              <h3>{name}</h3>
              <p>{GAMES[photo].shortDesc}</p>
              <span className="play-card-link">Oyna <ArrowRight size={15} aria-hidden="true"/></span>
            </div>
          </a>)}
        </div>
      </section>
    </main>: <main className="play-shell play-studio">
      <a className="play-back" href="/"><ArrowLeft size={16} aria-hidden="true"/> Oyunlara dön</a>
      <section className="play-studio-intro">
        <span className="play-studio-icon"><entry.icon aria-hidden="true" size={27}/></span>
        <div><p className="play-kicker">{isPuzzle(entry.id)?'BULMACA ATÖLYESİ':'OYUN MASASI'}</p><h1>{entry.name}</h1><p>{GAMES[entry.photo].shortDesc}</p></div>
      </section>
      {guide && <GameGuide selected={entry.photo} defaultOpenVideo={false} onSelect={next=>{
        const game=gameCatalog.find(x=>x.photo===next);
        if(game&&game.id!==entry.id)location.assign(clubGameUrl(game.id)+(game.id==='chess'?'':'&rehber=1'));
      }} onClose={()=>{setGuide(false);requestAnimationFrame(()=>guideButton.current?.focus())}}
        onPlay={next=>{
          if(next===entry.photo){setGuide(false);return}
          const game=gameCatalog.find(x=>x.photo===next);if(game) location.assign(clubGameUrl(game.id));
        }}/>}
      <section className="play-studio-card" hidden={guide} aria-label={entry.name+' oyun alanı'}>
        <div className="play-options">
          <button className="play-quiet" type="button" ref={guideButton} onClick={()=>{setGuide(true);requestAnimationFrame(()=>document.getElementById('guide-heading')?.focus())}}><BookOpen size={17} aria-hidden="true"/> Nasıl Oynanır?</button>
          <label><span>Zorluk</span><select value={difficulty} onChange={e=>setDifficulty(e.target.value as Difficulty)} aria-label="Zorluk"><option value="easy">Kolay</option><option value="normal">Orta</option><option value="hard">Zor</option></select></label>
        </div>
        <FullScreenPlay title={entry.name}>
          {isBoardGame(entry.id)? <BoardDesk key={entry.id} selectedGame={entry.id} invitation="" difficulty={difficulty} onlineAllowed={false} chessSettings={settings}/>
            : entry.id==='rebus'?<RebusDesk key={difficulty} difficulty={difficulty}/>
              : <PuzzleDesk key={entry.id+difficulty} kind={entry.id} difficulty={difficulty}/>}
        </FullScreenPlay>
      </section>
    </main>}
    <footer className="play-footer">Oyun Kulübü <span>Reklamsız · Üyeliksiz</span></footer>
  </div>;
}
