// Offline-Speicher: erst Netz (für Updates), sonst gespeicherte Dateien
const CACHE = 'weltkenner-v2';
const FILES = ['./','index.html','style.css','data.js','icons.js','map.js','info.js','app.js','manifest.webmanifest','icons/icon.svg','icons/icon-180.png','icons/icon-192.png','icons/icon-512.png'];
self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(CACHE);
  await c.addAll(FILES);
  const txt = await (await c.match('data.js')).text();
  const data = JSON.parse(txt.slice(txt.indexOf('=')+1, txt.lastIndexOf(';')));
  await c.addAll(data.countries.map(x => `flags/${x.code.toLowerCase()}.svg`));
  self.skipWaiting();
})()));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('weltkenner-') && k!==CACHE).map(k => caches.delete(k)))).then(() => clients.claim())));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  const flag = url.pathname.includes('/flags/');
  e.respondWith((async () => {
    const c = await caches.open(CACHE), hit = await c.match(e.request);
    if (flag && hit) return hit;
    try { const res = await fetch(e.request); if (res.ok) c.put(e.request, res.clone()); return res; }
    catch { return hit || Response.error(); }
  })());
});
