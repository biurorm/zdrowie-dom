// Service Worker, działanie offline
// Strategia: najpierw sieć (nowa wersja wchodzi od razu), bez zasięgu z pamięci.
const CACHE = 'zdrowie-dom-v8';
const FILES = ['./', './index.html', './style.css', './ikony.js', './font/clash600.woff2', './font/inter.woff2', './font/inter-ext.woff2', './app.js', './config.js', './vendor/supabase.js', './manifest.json', 
  './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(u => new Request(u, { cache: 'reload' }))).catch(() => {})));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('zdrowie-dom-') && k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin || !url.pathname.startsWith(new URL(self.registration.scope).pathname)) return;
  event.respondWith(
    fetch(event.request, { cache: 'no-cache' }).then(resp => {
      const clone = resp.clone();
      caches.open(CACHE).then(c => { try { c.put(event.request, clone); } catch (e) {} });
      return resp;
    }).catch(() => caches.match(event.request, { ignoreSearch: true }).then(c => c || caches.match('./index.html')))
  );
});

self.addEventListener('push', (event) => {
  let d = {}; try { d = event.data.json(); } catch (e) {}
  event.waitUntil(self.registration.showNotification(d.tytul || 'Zdrowie', { body: d.tresc || '', icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: d.tag || undefined }));
});
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(clients.matchAll({ type: 'window' }).then(o => { const w = o.find(x => x.url.startsWith(self.registration.scope)); return w ? w.focus() : clients.openWindow('./'); }));
});
