// Network-first: selalu ambil versi terbaru, cache hanya cadangan offline.
// Font Google (Inter & ikon Material) di-cache agar tampilan tetap utuh saat offline.
// API Apps Script (lintas origin) tidak di-cache.
const V = 'myapp-v2', FONT = 'myapp-fonts-v1';
const CORE = ['./', 'index.html', 'manifest.json', 'icon-192.png', 'icon.svg', 'icon-180.png'];

// allSettled: satu file ikon yang belum ada tidak lagi menggagalkan seluruh instalasi SW
addEventListener('install', e => e.waitUntil(
  caches.open(V).then(c => Promise.allSettled(CORE.map(u => c.add(u)))).then(() => skipWaiting())));

addEventListener('activate', e => e.waitUntil(
  caches.keys().then(k => Promise.all(k.filter(x => x !== V && x !== FONT).map(x => caches.delete(x)))).then(() => clients.claim())));

addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET') return;

  if (u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com') {
    e.respondWith(caches.open(FONT).then(async c => {
      const hit = await c.match(r);
      const net = fetch(r).then(res => {
        if (res.ok || res.type === 'opaque') e.waitUntil(c.put(r, res.clone()).catch(() => {}));
        return res;
      }).catch(() => hit || Response.error());
      return hit || net;
    }));
    return;
  }

  if (u.origin !== location.origin) return;
  e.respondWith(fetch(r).then(res => {
    if (res.status === 200) { const c = res.clone(); e.waitUntil(caches.open(V).then(x => x.put(r, c)).catch(() => {})); }
    return res;
  }).catch(async () =>
    (await caches.match(r, { ignoreSearch: true })) ||
    (r.mode === 'navigate' ? await caches.match('index.html') : 0) || Response.error()));
});
