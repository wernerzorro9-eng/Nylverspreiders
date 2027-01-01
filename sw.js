// Nylverspreiders service worker v2 – werk sonder sein.
// Bladsy en data: probeer die net vir 'n kort rukkie, anders wys dadelik die laaste gestoorde weergawe.
// Prente, etikette, lettertipes: wys dadelik uit die stoor, en werk dit stilweg by as daar sein is.
const RT = 'nyl-v1';            // alles wat al gesien is (bly altyd behou)
const SHELL = 'nyl-shell-19';    // die app se raamwerk
const CORE = ["./", "index.html", "manifest.json", "search-af.json", "search-en.json", "icons/apple-touch-icon.png", "icons/icon-192.png", "img/logos/agrisol.png", "img/logos/hipro.png", "img/logos/juava.png", "img/logos/kalkor.png", "img/logos/nvirotek.png", "img/logos/nyl-watermerk.png", "img/logos/nylverspreiders-wit2.png", "img/logos/nylverspreiders.png", "img/logos/quantum.png", "img/logos/soygro.png", "img/logos/triotrade.png", "img/logos/winfert.png"];
const LATER = ["hl.json", "img/icons/mulders-kaart.png", "img/icons/sakrekenaar.png", "img/icons/t-kunsmisprogramme-af.png", "img/icons/t-spuitprogramme-af.png", "img/icons/waterontledings.png", "img/icons/weer3.png", "img/home-hero.jpg", "img/home-hero12.jpg", "img/home-hero14.jpg", "img/home-hero19.jpg", "img/home-hero2.jpg", "img/home-hero20.jpg", "img/home-hero21.jpg", "img/home-hero25.jpg", "img/home-hero26.jpg", "img/home-hero27.jpg", "img/home-hero28.jpg", "img/home-hero33.jpg", "img/home-hero37.jpg", "img/home-hero38.jpg", "img/home-hero39.jpg", "img/home-hero40.jpg", "img/home-hero41.jpg", "img/home-hero42.jpg", "img/home-hero45.jpg", "img/home-hero47.jpg", "img/home-hero5.jpg", "img/home-hero57.jpg", "img/home-hero59.jpg", "img/home-hero6.jpg", "img/home-hero60.jpg", "img/home-hero61.jpg", "img/home-hero66.jpg", "img/home-hero67.jpg", "img/home-hero68.jpg", "img/home-hero69.jpg", "img/home-hero7.jpg", "img/home-hero70.jpg", "img/home-hero71.jpg", "img/home-hero72.jpg", "img/home-hero73.jpg", "img/home-hero74.jpg", "img/home-hero75.jpg", "weer/index.html", "weer/data.json", "weer/logo.png", "weer/maan.png", "weer/plekke_za.json", "mulders-kaart.html", "waterontleding.html", "water-analysis.html"];
const TIMEOUT = 3500;
self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(SHELL).then(c => Promise.all(CORE.map(u => c.add(new Request(u, {cache: 'reload'})).catch(() => {})))));
});
self.addEventListener('activate', e => e.waitUntil((async () => {
  const ks = await caches.keys();
  await Promise.all(ks.filter(k => k.startsWith('nyl-') && k !== RT && k !== SHELL).map(k => caches.delete(k)));
  await self.clients.claim();
  // stilweg in die agtergrond: skyfies, hulpmiddels en weer-app vir later sonder sein
  const c = await caches.open(RT);
  for (const u of LATER) { try { if (!(await c.match(u))) { const r = await fetch(u); if (r.ok) await c.put(u, r); } } catch (_) {} }
})()));
const isPage = r => r.mode === 'navigate' || /\.(html|json)$/.test(new URL(r.url).pathname) || new URL(r.url).pathname.endsWith('/');
async function fromCache(r) {
  const m = async (q, o) => (await (await caches.open(RT)).match(q, o)) || (await (await caches.open(SHELL)).match(q, o));
  return (await m(r)) || (await m(r, {ignoreSearch: true})) ||
         (r.mode === 'navigate' ? (await m('./')) || (await m('index.html')) : undefined);
}
function save(r, res) { if (res && (res.ok || res.type === 'opaque')) { const c = res.clone(); caches.open(RT).then(ca => ca.put(r, c)).catch(() => {}); } return res; }
async function networkFirst(r) {
  const net = fetch(r, {cache: 'no-cache'}).then(res => save(r, res));
  const timer = new Promise(res => setTimeout(res, TIMEOUT));
  try {
    const first = await Promise.race([net, timer]);
    if (first) return first;
  } catch (_) {}
  const cached = await fromCache(r);
  if (cached) return cached;
  try { return await net; } catch (_) { return new Response('Geen sein nie', {status: 503, headers: {'Content-Type': 'text/plain; charset=utf-8'}}); }
}
async function cacheFirst(r, e) {
  const cached = await fromCache(r);
  const net = fetch(r).then(res => save(r, res)).catch(() => undefined);
  if (cached) { e.waitUntil(net); return cached; }
  const res = await net;
  return res || new Response('', {status: 504});
}
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (!/^https?:$/.test(u.protocol)) return;
  const same = u.origin === location.origin;
  if (same && u.pathname.indexOf('/kantoor/') !== -1) return; // Kantoor is 'n eie app – nie hierdie app se saak nie
  const okHost = same || /(^|\.)(fonts\.googleapis\.com|fonts\.gstatic\.com|cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net|server\.arcgisonline\.com|tile\.openstreetmap\.org)$/.test(u.hostname);
  if (!okHost) return;
  e.respondWith(same && isPage(r) ? networkFirst(r) : cacheFirst(r, e));
});
