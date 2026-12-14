// Ou Kantoor-adres: hierdie service worker verwyder homself. Kantoor woon nou by /nv-kantoor/.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.indexOf('kantoor-') === 0) await caches.delete(k);
  await self.registration.unregister();
  for (const c of await self.clients.matchAll()) c.navigate('https://wernerzorro9-eng.github.io/nv-kantoor/');
})()));
