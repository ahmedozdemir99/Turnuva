import {createRoot} from 'react-dom/client';
import { ClassroomApp } from './classroom/ClassroomApp';
import './index.css';

createRoot(document.getElementById('root')!).render(<ClassroomApp />);

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((error: unknown) => {
      console.warn('Çevrimdışı kullanım hazırlanamadı.', error);
    });
  });
}
