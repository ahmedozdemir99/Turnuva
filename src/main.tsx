import {createRoot} from 'react-dom/client';
import { ClassroomApp } from './classroom/ClassroomApp';
import './index.css';
import { lazy, Suspense } from 'react';

const ChessClub = lazy(() => import('./games/chess/ChessClub').then(module => ({ default: module.ChessClub })));
const params = new URLSearchParams(window.location.search);
const localOnly = import.meta.env.MODE === 'vercel';
const showClub = params.has('satranc') || (localOnly && !params.has('salon') && !params.has('yonetim') && !params.has('oyun'));

createRoot(document.getElementById('root')!).render(
  showClub ? <Suspense fallback={<p role="status" className="p-5">Satranç kulübü açılıyor…</p>}><ChessClub invitation={params.get('room') ?? ''} /></Suspense> : <ClassroomApp />
);

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((error: unknown) => {
      console.warn('Çevrimdışı kullanım hazırlanamadı.', error);
    });
  });
}
