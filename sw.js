// Awqat service worker: app shell offline, network-first for data.
const V = 'awqat-v17';
const PICS = 'photos-awqat-1';
const SHELL = [
  './', 'index.html', 'config.js', 'css/app.css', 'manifest.webmanifest',
  'js/app.js', 'js/home.js', 'js/photos.js', 'js/pages.js', 'js/prayer.js', 'js/store.js', 'js/ui.js', 'js/net.js', 'js/alerts.js', 'js/ocr.js', 'js/hw.js', 'data/hwnet.json', 'js/plan.js',
  'fonts/Kufam.woff2', 'fonts/Outfit-Regular.woff2', 'fonts/Outfit-Medium.woff2', 'fonts/Outfit-SemiBold.woff2',
  'data/content.js', 'data/places.js', 'vendor/adhan.js', 'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-180.png'
];

self.addEventListener('install', (e) => {
  // 'reload' skips the browser's own cache, so old and new files never mix.
  e.waitUntil(caches.open(V).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const old = (await caches.keys()).filter((k) => k !== V && k.startsWith('awqat-'));
    await Promise.all(old.map((k) => caches.delete(k)));
    await self.clients.claim();
    // A page still showing the version before this one opens again on the new one.
    if (old.length) {
      // Without its #, since going to the same # wouldn't load anything.
      for (const c of await self.clients.matchAll({ type: 'window' })) c.navigate(c.url.split('#')[0]).catch(() => {});
    }
  })());
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const same = url.origin === self.location.origin;
  const font = /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  // Photos never change at the same address, so one copy is kept for good.
  if (url.hostname === 'images.unsplash.com') {
    e.respondWith(caches.open(PICS).then(async (c) => (await c.match(req)) || fetch(req).then((r) => { if (r.ok) c.put(req, r.clone()); return r; })));
    return;
  }
  if (same || font) {
    // stale-while-revalidate for the shell and fonts
    e.respondWith(caches.open(V).then(async (c) => {
      const hit = await c.match(req, { ignoreSearch: same });
      const net = fetch(req).then((r) => { if (r.ok || r.type === 'opaque') c.put(req, r.clone()); return r; }).catch(() => hit);
      return hit || net;
    }));
  }
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then((cs) => cs.length ? cs[0].focus() : self.clients.openWindow('./')));
});
