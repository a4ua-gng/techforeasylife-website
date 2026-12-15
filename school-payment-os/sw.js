// School Payment OS service worker: keeps the app shell available offline and lets the
// page show phone notifications (Android Chrome only shows them through a service worker).
// API calls are never cached here.
const CACHE = 'spos-shell-v2';
const SHELL = [
  './', 'index.html', 'css/app.css', 'css/intro.css', 'manifest.webmanifest', 'assets/tel-logo.webp', 'assets/temark-te.png', 'assets/icon.svg',
  'js/app.js', 'js/util.js', 'js/data.js', 'js/api.js', 'js/charts.js', 'js/dash.js', 'js/phone.js', 'js/pay.js', 'js/guide.js', 'js/intro.js',
];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).catch(() => {}).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== self.location.origin || u.pathname.includes('/api/')) return;
  // Network first, so a new version shows at once; the cache is only for offline.
  e.respondWith(fetch(e.request).then((r) => { if (r.ok && !u.pathname.endsWith('.m4a')) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); } return r; }).catch(() => caches.match(e.request).then((r) => r || caches.match('index.html'))));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((cs) => (cs[0] ? cs[0].focus() : self.clients.openWindow('./'))));
});
