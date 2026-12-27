// Saam ligter – service worker. Kyk altyd eers op die net vir die nuutste weergawe; sonder sein wys dit die laaste gestoorde een.
const BOU = '1798367959-e795-b2';
const KAS = 'saam-ligter-' + BOU;
const KERN = ['./', 'index.html', 'app.js', 'firebase-config.js', 'wolk.js', 'plaaslik.js', 'pwa.js', 'manifest.json', 'ikoon.jpg', 'medaljes.jpg', 'rubik.woff2', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(KAS).then(c => Promise.all(KERN.map(u => c.add(new Request(u, { cache: 'reload' })).catch(() => {})))));
});
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('saam-ligter-') && k !== KAS && k !== 'saam-ligter-sdk') await caches.delete(k);
  await self.clients.claim();
})()));
async function netEerste(r) {
  const net = fetch(r, { cache: 'no-cache' }).then(res => { if (res && res.ok) { const c = res.clone(); caches.open(KAS).then(k => k.put(r, c)).catch(() => {}); } return res; });
  const tyd = new Promise(res => setTimeout(res, 4000));
  try { const f = await Promise.race([net, tyd]); if (f) return f; } catch (_) {}
  const k = await caches.open(KAS);
  const m = (await k.match(r)) || (await k.match(r, { ignoreSearch: true })) || (r.mode === 'navigate' ? (await k.match('./')) || (await k.match('index.html')) : undefined);
  if (m) return m;
  try { return await net; } catch (_) { return new Response('Geen sein nie', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } }); }
}
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.hostname === 'www.gstatic.com' && u.pathname.startsWith('/firebasejs/')) {
    e.respondWith(caches.open('saam-ligter-sdk').then(async k => (await k.match(r)) || fetch(r).then(res => { if (res.ok || res.type === 'opaque') k.put(r, res.clone()); return res; })));
    return;
  }
  if (u.origin !== location.origin || !u.pathname.startsWith(new URL(self.registration.scope).pathname)) return;
  if (u.pathname.endsWith('/version.json')) return;
  e.respondWith(netEerste(r));
});
