/* Saam ligter – plaaslike stoor vir die GitHub-weergawe.
   In Claude gebruik die app Claude se gedeelde stoor. Buite Claude stoor hierdie lêer alles
   net op hierdie toestel (IndexedDB), met dieselfde soort opdragte, sodat app.js onveranderd bly. */
(function(){
 if (window.claude) return;
 window.__plaaslik = true;
 const DBN = 'saam-ligter', ST = 'docs';
 const mem = new Map(); let idb = null;
 const open = new Promise(res => {
  try {
   const r = indexedDB.open(DBN, 1);
   r.onupgradeneeded = () => r.result.createObjectStore(ST);
   r.onsuccess = () => { idb = r.result; const tx = idb.transaction(ST, 'readonly'), s = tx.objectStore(ST), c = s.openCursor();
    c.onsuccess = () => { const k = c.result; if (k) { mem.set(k.key, k.value); k.continue(); } else res(); }; c.onerror = () => res(); };
   r.onerror = () => res();
  } catch (e) { res(); }
 });
 const skryf = (k, v) => new Promise((res, rej) => {
  if (!idb) { v === undefined ? mem.delete(k) : mem.set(k, v); return res(); }
  try {
   const tx = idb.transaction(ST, 'readwrite'), s = tx.objectStore(ST);
   v === undefined ? s.delete(k) : s.put(v, k);
   tx.oncomplete = () => { v === undefined ? mem.delete(k) : mem.set(k, v); res(); };
   tx.onerror = tx.onabort = () => { const e = new Error('stoor'); e.code = (tx.error && tx.error.name === 'QuotaExceededError') ? 'quota_exceeded' : 'unknown'; rej(e); };
  } catch (e) { e.code = 'unknown'; rej(e); }
 });
 const kloon = v => v == null ? v : JSON.parse(JSON.stringify(v));
 const nuweId = () => { const a = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'; let s = ''; const b = crypto.getRandomValues(new Uint8Array(20)); for (const x of b) s += a[x % 62]; return s; };
 const skoon = p => String(p).replace(/^\/+|\/+$/g, '');
 const luisteraars = new Set();
 let wagtend = false;
 const roep = () => { if (wagtend) return; wagtend = true; setTimeout(() => { wagtend = false; for (const l of [...luisteraars]) { try { l(); } catch (e) { console.warn(e); } } }, 0); };
 const meta = { fromCache: false, hasPendingWrites: false };
 function docSnap(pad) { const v = mem.get(pad), id = pad.split('/').pop(); return { id, ref: docRef(pad), exists: v !== undefined, data: () => kloon(v), metadata: meta }; }
 function qSnap(pad, orde, lim) {
  const pre = pad + '/'; let docs = [];
  for (const [k, v] of mem) if (k.startsWith(pre) && k.indexOf('/', pre.length) < 0) docs.push({ id: k.slice(pre.length), v });
  if (orde) { const [f, r] = orde; docs.sort((a, b) => { const x = a.v && a.v[f], y = b.v && b.v[f]; return (x < y ? -1 : x > y ? 1 : 0) * (r === 'desc' ? -1 : 1); }); }
  if (lim != null) docs = docs.slice(0, lim);
  const ds = docs.map(d => ({ id: d.id, ref: docRef(pre + d.id), exists: true, data: () => kloon(d.v), metadata: meta }));
  return { docs: ds, size: ds.length, empty: !ds.length, metadata: meta, forEach: f => ds.forEach(f) };
 }
 function luister(maak, cb) { const f = () => cb(maak()); luisteraars.add(f); open.then(f); return () => luisteraars.delete(f); }
 function docRef(p) {
  const pad = skoon(p);
  return { id: pad.split('/').pop(), path: pad,
   get: async () => { await open; return docSnap(pad); },
   set: async d => { await open; await skryf(pad, kloon(d)); roep(); },
   update: async d => { await open; await skryf(pad, Object.assign({}, mem.get(pad) || {}, kloon(d))); roep(); },
   delete: async () => { await open; await skryf(pad, undefined); roep(); },
   onSnapshot: (cb, err) => luister(() => docSnap(pad), cb),
   collection: c => colRef(pad + '/' + c) };
 }
 function colRef(p, orde, lim) {
  const pad = skoon(p);
  return { id: pad.split('/').pop(), path: pad,
   doc: id => docRef(pad + '/' + (id || nuweId())),
   add: async d => { const r = docRef(pad + '/' + nuweId()); await r.set(d); return r; },
   orderBy: (f, r) => colRef(pad, [f, r || 'asc'], lim),
   limit: n => colRef(pad, orde, n),
   get: async () => { await open; return qSnap(pad, orde, lim); },
   onSnapshot: (cb, err) => luister(() => qSnap(pad, orde, lim), cb) };
 }
 const db = { collection: colRef, doc: docRef };
 let ekId = null; try { ekId = localStorage.getItem('saam-ligter-ek'); if (!ekId) { ekId = 'ek-' + nuweId(); localStorage.setItem('saam-ligter-ek', ekId); } } catch (e) { ekId = 'ek-toestel'; }
 const user = { id: async () => ekId, canEdit: async () => true };
 window.claude = { use: async n => n === 'db' ? db : n === 'user' ? user : null };
 try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (e) {}
})();
