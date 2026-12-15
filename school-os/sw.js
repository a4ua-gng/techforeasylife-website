// School OS service worker: keeps the app shell available offline.
// Data is stored by the app itself (local-first); API calls are never cached here.
const CACHE = 'schoolos-shell-v19';
// Paths are relative to this file, so the app also works from a subfolder (e.g. /school-os/).
const BASE = new URL('./', self.location).pathname;
const SHELL = [
  './', 'index.html', 'css/app.css?v=17', 'css/story.css', 'css/workspace.css?v=19', 'manifest.webmanifest', 'assets/tel-logo.webp', 'assets/temark-te.png', 'assets/icon.svg',
  'js/polyfills.js', 'js/app.js?v=19', 'js/store.js', 'js/ui.js', 'js/registry.js', 'js/seed.js', 'js/pdf.js', 'js/charts.js', 'js/story.js?v=18', 'js/tutorial.js?v=18', 'js/visitor.js',
  'js/shared/core.js', 'js/shared/briefings.js', 'js/shared/narration.js',
  'js/modules/registers.js', 'js/modules/ops.js?v=17', 'js/modules/attendance.js', 'js/modules/exbooks.js', 'js/modules/academics.js',
  'js/modules/comms.js', 'js/modules/reports.js', 'js/modules/dashboard.js?v=19', 'js/modules/fees.js', 'js/modules/settings.js', 'js/modules/email.js',
];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('schoolos-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  const rel = url.pathname.startsWith(BASE) ? url.pathname.slice(BASE.length) : null;
  if (e.request.method !== 'GET' || url.origin !== location.origin || rel === null || rel.startsWith('api/') || rel.startsWith('audio/')) return;
  // Network first so updates arrive immediately; fall back to the cached shell offline.
  e.respondWith(fetch(e.request).then((res) => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
    return res;
  }).catch(() => caches.match(e.request).then((m) => m || (e.request.mode === 'navigate' ? caches.match('index.html') : Response.error()))));
});
