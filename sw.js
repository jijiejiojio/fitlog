const CACHE_NAME = 'fitlog-shell-v1';
const APP_SHELL = [
  './', './index.html', './style.css', './app.js', './pwa.js',
  './supabase-repository.js', './manifest.webmanifest', './icons/fitlog-icon.svg'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== location.origin) return;
  // HTML 与运行时配置优先读取网络，保证 GitHub Pages 发布后可以获得更新。
  if (event.request.mode === 'navigate' || url.pathname.endsWith('/supabase-config.js')) {
    event.respondWith(fetch(event.request).catch(() => caches.match('./index.html')));
    return;
  }
  event.respondWith(caches.match(event.request).then(hit => hit || fetch(event.request).then(response => {
    const copy = response.clone();
    caches.open(CACHE_NAME).then(cache => cache.put(event.request, copy));
    return response;
  })));
});
