/* ZainFractal offline app shell. Bump version when changing app assets. */
'use strict';
const SCOPE = self.registration.scope;
const CACHE_PREFIX = 'zainfractal-shell-' + encodeURIComponent(SCOPE) + '-';
const VERSION = CACHE_PREFIX + 'pwa-1';
const absolute = path => new URL(path, SCOPE).href;
const INDEX = absolute('index.html');
const ASSETS = [
  './','index.html','style.css?v=4','math.js','app.js','worker.js','pwa.js',
  'logo.png','manifest.webmanifest','favicon.ico?v=2','favicon-32.png?v=2',
  'favicon-64.png?v=2','apple-touch-icon.png?v=2','app-icon-192.png',
  'app-icon-512.png','app-icon-maskable-512.png'
];
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(VERSION);
    // Do not accept an incomplete installation; maintain the previous working cache.
    await cache.addAll(ASSETS.map(path => new Request(absolute(path), {cache:'reload'})));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(CACHE_PREFIX) && key !== VERSION).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || !request.url.startsWith(SCOPE)) return;
  // Use a version-consistent app shell; workers and their importScripts work offline.
  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      const cache = await caches.open(VERSION);
      const shell = await cache.match(INDEX);
      return shell || fetch(request);
    })());
    return;
  }
  event.respondWith((async () => {
    const cache = await caches.open(VERSION);
    const cached = await cache.match(request);
    if (cached) return cached;
    // Non-shell requests stay network-only, rather than caching arbitrary data.
    return fetch(request);
  })());
});
