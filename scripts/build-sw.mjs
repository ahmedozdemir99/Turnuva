import { createHash } from 'node:crypto';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const dist = new URL('../dist/', import.meta.url);
const packageJson = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
const files = (await readdir(dist, { recursive: true, withFileTypes: true }))
  .filter((entry) => entry.isFile() && !['sw.js', '_headers', '_redirects'].includes(entry.name))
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

  if (request.mode === 'navigate' && ['/', '/index.html'].includes(url.pathname)) {
    event.respondWith((async () => {
      const response = await fetch(request).catch(() => Response.error());
      if (response.type !== 'error' && response.status < 500) return response;

      const cache = await caches.open(cacheName);
      return (await cache.match('/index.html')) ?? response;
    })());
  } else if (files.has(url.pathname) && !url.search) {
    event.respondWith(caches.open(cacheName).then(async (cache) =>
      (await cache.match(request)) ?? fetch(request)
    ));
  }
});
`);
