import {createRoot} from 'react-dom/client';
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
const TeacherPublications = lazy(() => import('./live/TeacherPublications').then(module => ({ default: module.TeacherPublications })));
const TournamentManager = lazy(() => import('./App'));
const PublicTournamentPage = lazy(() => import('./components/PublicTournamentPage').then(module => ({ default: module.PublicTournamentPage })));
const params = new URLSearchParams(window.location.search);
const localOnly = import.meta.env.MODE === 'vercel';
const tournamentView = localOnly ? params.get('turnuva') : null;
const showChess = !params.has('yonetim') && (params.has('satranc') || (localOnly && ['chess','satranc'].includes(params.get('oyun') ?? '')));

function LiveRoute() {
  const [requiresTeacher,setRequiresTeacher]=useState(params.get('kip')==='ogretmen');
  const requireTeacher=useCallback(()=>setRequiresTeacher(true),[]);
  return requiresTeacher
    ? <TeacherGate><LiveTournamentPage /></TeacherGate>
    : <LiveTournamentPage onTeacherRequired={requireTeacher} />;
}

createRoot(document.getElementById('root')!).render(
  <Suspense fallback={<p role="status" className="p-5">Oyun Kulübü açılıyor…</p>}>
    {tournamentView === 'canli' ? <LiveRoute /> : tournamentView === 'yayin' ? <TeacherGate><TeacherPublications /></TeacherGate> : tournamentView === 'yonetim' || (localOnly && params.has('yonetim')) ? <TeacherGate><TournamentManager /></TeacherGate> : tournamentView === 'ogrenci' ? <PublicTournamentPage /> : localOnly && params.get('arsiv')==='1' ? <GameArchivePage /> : localOnly && params.get('gelisim')==='1' ? <ClubProgressPage /> : localOnly && params.has('rehber') && !params.has('yonetim') ? <ClubGuidePage /> : showChess ? <ChessClub invitation={params.get('room') ?? ''} /> : localOnly && !params.has('yonetim') ? <PlayClub /> : <ClassroomApp />}
  </Suspense>
);

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((error: unknown) => {
      console.warn('Çevrimdışı kullanım hazırlanamadı.', error);
    });
  });
}
