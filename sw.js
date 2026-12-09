/* Service worker: permite usar la app sin conexión una vez instalada. */
const CACHE = 'benchlab-v11';
const FILES = ['./', './index.html', './manifest.json', './css/styles.css', './icons/icon.svg', './icons/icon-192.png', './icons/icon-512.png',
  './lib/html2pdf.bundle.min.js', './lib/docx.umd.js', './lib/supabase.js', './js/config.js', './js/cloud.js', './js/account.js',
  './js/db.js', './js/common.js', './js/board.js', './js/library.js', './js/export.js', './js/sessions.js', './js/app.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))); self.clients.claim(); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;   // la nube (Supabase) nunca se cachea
  // Red primero (para recibir actualizaciones) y caché si no hay conexión.
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
