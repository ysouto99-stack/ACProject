'use strict';
const CACHE = 'acproject-v2';
const FILES = ['./','index.html','css/style.css','js/app.js','js/extra.js','manifest.webmanifest','icons/icon-192.png','icons/icon-512.png',
  'fonts/atkinson-hyperlegible-latin-400-normal.woff2','fonts/atkinson-hyperlegible-latin-700-normal.woff2','img/1f198.svg','img/1f333.svg','img/1f34e.svg','img/1f3a7.svg','img/1f4a1.svg','img/1f4a7.svg','img/1f4ac.svg','img/1f4d6.svg','img/1f507.svg','img/1f512.svg','img/1f621.svg','img/1f622.svg','img/1f628.svg','img/1f6b6.svg','img/1f6bd.svg','img/1f6cf.svg','img/1f912.svg','img/1f915.svg','img/1f917.svg','img/1f92f.svg','img/1f9f8.svg','img/1fac2.svg','img/23f8.svg','img/2753.svg','img/1f37d.svg','img/1f392.svg','img/1f3ae.svg','img/1f455.svg','img/1f4cb.svg','img/1f4da.svg','img/1f634.svg','img/1f642.svg','img/1f6bf.svg','img/1f971.svg','img/1f9d8.svg','img/1faa5.svg','img/2b50.svg'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(keys => Promise.all(keys.filter(k => k.startsWith('acproject-') && k !== CACHE).map(k => caches.delete(k))))
  .then(() => self.clients.claim())));
// rede primeiro (recebe atualizações); cache quando offline
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return res;
  }).catch(() => caches.match(e.request, { ignoreSearch:true })));
});
