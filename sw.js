// Network first, so updates appear right away. The cache is the offline copy.
const PREFIX = 'resolution-tracker-';
const CACHE = `${PREFIX}v3`;
const FILES = ['./', 'index.html', 'widget.html', 'styles.css', 'manifest.webmanifest', 'js/store.js', 'js/colors.js',
  'js/common.js', 'js/app.js', 'js/widget.js', 'icons/icon.svg', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
  ...['instrument-sans', 'figtree', 'nunito', 'atkinson-hyperlegible-next', 'newsreader',
    'hanken-grotesk', 'lexend', 'bricolage-grotesque', 'fraunces'].map((f) => `fonts/${f}.woff2`)];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  // Other projects on the same github.io address share this storage, so only touch our own.
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const res = await fetch(e.request);
      if (res.ok) e.waitUntil(cache.put(e.request, res.clone()));
      return res;
    } catch {
      return (await cache.match(e.request, { ignoreSearch: true })) || Response.error();
    }
  })());
});
