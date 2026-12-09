import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(({mode}) => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      ...(mode === 'vercel' || mode === 'aistudio' ? [{
        name: 'oyun-kulubu-branding',
        transformIndexHtml(html: string) {
          return html.replaceAll('Yap Hamleni — Zekâ Oyunları ve Okul Turnuvaları', 'Oyun Kulübü')
            .replaceAll('content="Yap Hamleni"', 'content="Oyun Kulübü"')
            .replace('<meta property="og:type" content="website" />', '<meta property="og:type" content="website" />\n    <meta property="og:site_name" content="Oyun Kulübü" />\n    <meta name="twitter:title" content="Oyun Kulübü" />')
            .replaceAll('#781e48', '#21182f')
            .replaceAll('Satranç, Mangala ve bulmacalar oyna. Arkadaşlarınla oda kur, okul turnuvalarını ve oyun sonuçlarını takip et.', 'Satranç, Mangala, Türk Daması, Sudoku ve daha fazlası: 14 oyun ve bulmaca.')
            .replace('/manifest.webmanifest', '/manifest-turnuva.webmanifest')
            .replace('type="image/png" sizes="48x48" href="/icons/matris-favicon.png"', 'type="image/svg+xml" href="/icons/turnuva-chess.svg?v=3"')
            .replace('/icons/matris-apple-180.png', '/icons/turnuva-chess-180.png?v=3');
        },
      }] : []),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(import.meta.dirname, 'dist');
          if (mode === 'vercel' || mode === 'aistudio') fs.rmSync(path.join(distDir, 'assets/aistudio'), {recursive: true, force: true});
          const srcAssets = path.resolve(import.meta.dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    server: {
      fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/data/**'] },
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
