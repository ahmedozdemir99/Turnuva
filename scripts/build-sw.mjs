import { createHash } from 'node:crypto';
import { copyFile, readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const dist = new URL('../dist/', import.meta.url);
const packageJson = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
const html=await readFile(new URL('index.html',dist),'utf8');
const isClub=html.includes('href="/manifest-turnuva.webmanifest"');
const appName=isClub?'Oyun Kulübü':'Yap Hamleni';
if(isClub){
  // Keep the legacy manifest URL valid for existing installations. Do not change app ID.
  await copyFile(new URL('manifest-turnuva.webmanifest',dist),new URL('manifest.webmanifest',dist));
}
// Serve the same app at /ac without relying on an installed worker to handle navigation.
await copyFile(new URL('index.html', dist), new URL('ac.html', dist));
const files = (await readdir(dist, { recursive: true, withFileTypes: true }))
  .filter((entry) => entry.isFile() && !entry.name.endsWith('.mp4') && !['sw.js', 'ac.html', '_headers', '_redirects'].includes(entry.name))
  .map((entry) => join(entry.parentPath, entry.name).slice(decodeURIComponent(dist.pathname).length))
  .sort();

const hash = createHash('sha256');
for (const file of files) {
  hash.update(file);
  hash.update(await readFile(new URL(file, dist)));
}
const cachePrefix = `${packageJson.name}-shell-`;
const cacheName = cachePrefix + hash.digest('hex').slice(0, 16);

await writeFile(new URL('sw.js', dist), `
const cacheName = ${JSON.stringify(cacheName)};
const cachePrefix = ${JSON.stringify(cachePrefix)};
const files = new Set(${JSON.stringify(files.map((file) => '/' + file))});

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(cacheName).then((cache) =>
    cache.addAll([...files].map((url) => new Request(url, { cache: 'reload' })))
  ));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key.startsWith(cachePrefix) && key !== cacheName)
      .map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  if (files.has(url.pathname) && url.pathname.endsWith('.webmanifest')) {
    event.respondWith((async () => {
      const response = await fetch(request, { cache: 'no-cache' }).catch(() => undefined);
      return response?.ok ? response : (await caches.match(url.pathname, { cacheName })) ?? response ?? Response.error();
    })());
  } else if (request.mode === 'navigate' && ['/', '/index.html'].includes(url.pathname)) {
    event.respondWith((async () => {
      const response = await fetch(request).catch(() => undefined);
      if (response && response.status < 500) return response;

      const cached = await caches.match('/index.html', { cacheName }).catch(() => undefined);
      if (cached) return cached;
      if (response) return response;

      return new Response(
        '<!doctype html><html lang="tr"><meta charset="utf-8">' +
        '<meta name="viewport" content="width=device-width, initial-scale=1">' +
        '<title>${appName}</title><main><h1>${appName} açılamadı</h1>' +
        '<p>Bağlantını kontrol edip yeniden deneyebilirsin.</p>' +
        '<p><a href="/ac">${appName} uygulamasını yeniden aç</a></p></main></html>',
        { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } }
      );
    })());
  } else if (files.has(url.pathname) && !url.search) {
    event.respondWith(caches.open(cacheName).then(async (cache) =>
      (await cache.match(request)) ?? fetch(request)
    ));
  }
});
`);
