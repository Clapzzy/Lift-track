// Lift Log service worker: keeps the app's files on the phone so it opens without internet.
// Your workout log is NOT stored here; it lives in localStorage and is never touched by this file.
// Bump VERSION whenever a cached file changes, so phones pick up the new copy and drop the old one.
const VERSION = 'v1';
const CACHE = 'liftlog-' + VERSION;
const FILES = ['./', './index.html', './manifest.webmanifest', './icon-180.png', './icon-512.png', './fonts/manrope.woff2'];

// 1. Install: download every file once and put it in this version's cache.
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

// 2. Activate: delete caches left by older versions, then start handling requests right away.
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('liftlog-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// 3. Fetch: every request from the app passes through here.
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (req.mode === 'navigate') {
    // The page itself: try the network first so updates arrive, fall back to the saved copy offline.
    e.respondWith(fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put('./index.html', copy)); }
      return res;
    }).catch(() => caches.match('./index.html')));
    return;
  }
  // Everything else (icons, font): use the saved copy, and only go to the network if it's missing.
  e.respondWith(caches.match(req).then(hit => hit || fetch(req)));
});
