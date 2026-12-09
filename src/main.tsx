import {createRoot} from 'react-dom/client';
import { isAiStudioClub, isClubBuild, isVercelClub } from './clubMode';
import { ClassroomApp } from './classroom/ClassroomApp';
import './index.css';
import { lazy, Suspense, useCallback, useState } from 'react';

const ChessClub = lazy(() => import('./games/chess/ChessClub').then(module => ({ default: module.ChessClub })));
const ClubGuidePage = lazy(() => import('./games/ClubGuidePage').then(module => ({ default: module.ClubGuidePage })));
const GameArchivePage = lazy(() => import('./games/GameArchivePage').then(module => ({ default: module.GameArchivePage })));
const ClubProgressPage = lazy(() => import('./games/ClubProgressPage').then(module => ({ default: module.ClubProgressPage })));
const PlayClub = lazy(() => import('./games/PlayClub').then(module => ({ default: module.PlayClub })));
const LiveTournamentPage = lazy(() => import('./live/LiveTournamentPage').then(module => ({ default: module.LiveTournamentPage })));
const TeacherGate = lazy(() => import('./live/TeacherGate').then(module => ({ default: module.TeacherGate })));
const TournamentManager = lazy(() => import('./App'));
const PublicTournamentPage = lazy(() => import('./components/PublicTournamentPage').then(module => ({ default: module.PublicTournamentPage })));
const params = new URLSearchParams(window.location.search);
const tournamentView = isClubBuild ? params.get('turnuva') : null;
const legacyClassroom = isAiStudioClub && !tournamentView &&
  (params.has('sinif') || params.has('yonetim') || params.get('oyun')==='1' || params.has('room'));
const showChess = !params.has('yonetim') && (params.has('satranc') ||
  (isClubBuild && !legacyClassroom && ['chess','satranc'].includes(params.get('oyun') ?? '')));

function page(){
  switch(tournamentView){
    case 'canli': return <LiveRoute />;
    case 'yonetim': return <TeacherGate><TournamentManager /></TeacherGate>;
    case 'ogrenci':
    case 'yayin': return <PublicTournamentPage />;
  }
  if(isVercelClub&&params.has('yonetim'))return <TeacherGate><TournamentManager /></TeacherGate>;
  if(isClubBuild&&!legacyClassroom){
    if(params.get('arsiv')==='1')return <GameArchivePage />;
    if(params.get('gelisim')==='1')return <ClubProgressPage />;
    if(params.has('rehber'))return <ClubGuidePage />;
  }
  if(showChess)return <ChessClub invitation={params.get('room')??''} onlineAllowed={!isClubBuild||legacyClassroom}/>;
  return isClubBuild&&!legacyClassroom?<PlayClub />:<ClassroomApp />;
}

function LiveRoute() {
  const [requiresTeacher,setRequiresTeacher]=useState(params.get('kip')==='ogretmen');
  const requireTeacher=useCallback(()=>setRequiresTeacher(true),[]);
  return requiresTeacher
    ? <TeacherGate><LiveTournamentPage teacherAuthorized /></TeacherGate>
    : <LiveTournamentPage onTeacherRequired={requireTeacher} />;
}

createRoot(document.getElementById('root')!).render(
  <Suspense fallback={<p role="status" className="p-5">Oyun Kulübü açılıyor…</p>}>
    {page()}
  </Suspense>
);

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((error: unknown) => {
      console.warn('Çevrimdışı kullanım hazırlanamadı.', error);
    });
  });
}
