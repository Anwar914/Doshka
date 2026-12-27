// Offline copy for the installed (home screen) app. Network first, so updates always win; the cache is the fallback.
const CACHE = 'muhandis-v1';
const PAGES = ['./', 'pwa.js', 'manifest.webmanifest', 'assets/poster-pruefstand.webp', 'assets/poster-teardown.webp', 'thermo/', 'miyar/',
  'werkstoff/', ...['practice.js', 'labs2d.js', 'labs3d.js', 'utm3d.js', 'vendor/three.bundle.js'].map((f) => 'werkstoff/' + f)];
const CDN = 'https://cdnjs.cloudflare.com/ajax/libs/';
const LIBS = ['gsap/3.12.5/gsap.min.js', 'gsap/3.12.5/ScrollTrigger.min.js', 'three.js/r128/three.min.js'].map((f) => CDN + f);
const HOSTS = ['cdnjs.cloudflare.com', 'fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then((c) => Promise.all([
    c.addAll(PAGES),
    ...LIBS.map((u) => fetch(u, { mode: 'no-cors' }).then((r) => c.put(u, r)).catch(() => {})),
  ])));
});
self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('muhandis-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));

self.addEventListener('fetch', (e) => {
  const { request: q } = e, url = new URL(q.url), own = q.url.startsWith(self.registration.scope);
  if (q.method !== 'GET' || q.headers.has('range') || !(own || HOSTS.includes(url.hostname))) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE), hit = await cache.match(q, { ignoreSearch: own });
    if (hit && !own) return hit; // versioned CDN files do not change
    const net = fetch(q).then((r) => { if (r.ok || r.type === 'opaque') cache.put(q, r.clone()); return r; });
    if (!hit) return net;
    net.catch(() => {});
    return Promise.race([net, new Promise((_, no) => setTimeout(no, 4000))]).catch(() => hit);
  })());
});
