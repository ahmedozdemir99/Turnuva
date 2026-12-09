import { BookOpen, ChevronLeft, CirclePlay, Gamepad2 } from 'lucide-react';
import { guideVideos } from './guideVideos';
import { InstallButton } from '../components/InstallButton';
import { GAMES } from '../constants/games';
import { GameGuide, type GuideGame } from './GameGuide';
import { clubGameUrl, clubGuideUrl, gameCatalog, readGuideRoute } from './gameCatalog';
import './playClub.css';

export function ClubGuidePage(){
  const params=new URLSearchParams(location.search);
  const game=readGuideRoute(params.get('rehber'),params.get('oyun'));
  const hasVideo=Boolean(guideVideos[game]);
  const video=hasVideo&&params.get('video')==='1';
  const playable=gameCatalog.find(item=>item.photo===game);
  const select=(next:GuideGame)=>{location.assign(clubGuideUrl(next,video))};
  const play=(next:GuideGame)=>{
    const entry=gameCatalog.find(item=>item.photo===next);
    if(entry)location.assign(clubGameUrl(entry.id));
  };
  return <div className="play-club">
    <header className="play-club-top"><div className="play-top-inner">
      <a className="play-brand" href="/"><img src="/icons/turnuva-chess.svg?v=3" alt="" width="44" height="44"/><span>Oyun Kulübü</span></a>
      <div className="play-top-actions"><InstallButton/></div>
    </div></header>
    <main className="play-shell play-guide-page">
      <a className="play-back" href="/#oyunlar"><ChevronLeft size={18} aria-hidden="true"/> Tüm oyunlar</a>
      <nav className="play-guide-tabs" aria-label={GAMES[game].label+' anlatım seçenekleri'}>
        <a href={clubGuideUrl(game)} aria-current={!video?'page':undefined}><BookOpen size={17} aria-hidden="true"/> Yazılı Rehber</a>
        {hasVideo&&<a href={clubGuideUrl(game,true)} aria-current={video?'page':undefined}><CirclePlay size={17} aria-hidden="true"/> Video</a>}
        {playable&&<a href={clubGameUrl(playable.id)}><Gamepad2 size={17} aria-hidden="true"/> Oyuna Dön</a>}
      </nav>
      <GameGuide selected={game} defaultOpenVideo={video} onSelect={select} onPlay={play}
        onClose={()=>location.assign('/#oyunlar')}/>
    </main>
    <footer className="play-footer">Oyun Kulübü <span>Oyun rehberleri</span></footer>
  </div>;
}
