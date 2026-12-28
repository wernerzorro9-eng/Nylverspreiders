/* Saam ligter – gedeelde stoor deur Firebase vir die GitHub-weergawe.
   Werk net as firebase-config.js 'n konfigurasie gee (window.SAAM_FB). Dit bied dieselfde opdragte as
   Claude se stoor, sodat app.js onveranderd bly. Wie mag lees en skryf, besluit die Firestore-reëls. */
(function(){
 if (window.claude || !window.SAAM_FB) return;
 window.__wolk = true;
 const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
 const laai = s => new Promise((ja, nee) => { const e = document.createElement('script'); e.src = s; e.onload = ja; e.onerror = () => nee(new Error('laai ' + s)); document.head.appendChild(e); });
 const kodes = { 'permission-denied': 'invalid_argument', 'resource-exhausted': 'quota_exceeded', 'unauthenticated': 'invalid_argument' };
 const fout = e => { if (e && e.code && kodes[e.code]) { const n = new Error(e.message); n.code = kodes[e.code]; n.fbCode = e.code; return n; } return e; };
 const vang = p => p.catch(e => { throw fout(e); });
 let fs = null, auth = null;
 function docRef(r) {
  return { id: r.id, path: r.path,
   get: () => vang(r.get()),
   set: d => vang(r.set(d)),
   update: d => vang(r.update(d)),
   delete: () => vang(r.delete()),
   onSnapshot: (cb, err) => r.onSnapshot({ includeMetadataChanges: true }, cb, e => err && err(fout(e))),
   collection: c => colRef(r.collection(c)) };
 }
 function colRef(q, c) {
  c = c || q;
  return { id: c.id, path: c.path,
   doc: id => docRef(id ? c.doc(id) : c.doc()),
   add: d => vang(c.add(d)).then(docRef),
   orderBy: (f, r) => colRef(q.orderBy(f, r || 'asc'), c),
   limit: n => colRef(q.limit(n), c),
   get: () => vang(q.get()),
   onSnapshot: (cb, err) => q.onSnapshot({ includeMetadataChanges: true }, cb, e => err && err(fout(e))) };
 }
 // ---------- aanteken-skerm ----------
 let skerm = null;
 function wys(teks, knop, opdrag, tweede) {
  if (!skerm) {
   skerm = document.createElement('div');
   skerm.style.cssText = 'position:fixed;inset:0;z-index:20;display:grid;place-items:center;text-align:center;background:#0076b8;color:#fff;padding:24px;font:17px/1.5 Rubik,system-ui,sans-serif';
   skerm.innerHTML = '<div style="max-width:420px"><img src="medaljes.jpg" alt="" style="width:min(220px,60vw);border-radius:24px;display:block;margin:0 auto 18px"><h1 style="font-size:32px;margin:0 0 10px">Saam ligter</h1><p id="wTeks" style="margin:0 0 18px"></p><button id="wKnop" style="min-height:56px;width:100%;border:0;border-radius:14px;background:#fff;color:#111;font:inherit;font-weight:700"></button><button id="wTwee" style="margin-top:10px;min-height:48px;width:100%;border:0;background:none;color:#fff;text-decoration:underline;font:inherit"></button></div>';
   document.body.appendChild(skerm);
  }
  skerm.hidden = false;
  skerm.querySelector('#wTeks').textContent = teks;
  const k = skerm.querySelector('#wKnop'); k.hidden = !knop; k.textContent = knop || ''; k.disabled = false; k.onclick = opdrag || null;
  const t = skerm.querySelector('#wTwee'); t.hidden = !tweede; t.textContent = tweede ? tweede[0] : ''; t.onclick = tweede ? tweede[1] : null;
 }
 const weg = () => { if (skerm) skerm.hidden = true; };
 async function teken() {
  const p = new firebase.auth.GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' });
  try { await auth.signInWithPopup(p); }
  catch (e) {
   if (/popup-blocked|operation-not-supported|popup-closed-by-browser/.test(e.code || '')) return auth.signInWithRedirect(p);
   if (!/popup-closed-by-user|cancelled-popup-request/.test(e.code || '')) wys('Aanteken het nie gewerk nie. Kyk of jy internet het en probeer weer.', 'Teken in met Google', teken);
  }
 }
 const gereed = (async () => {
  await laai(SDK + 'firebase-app-compat.js');
  await Promise.all([laai(SDK + 'firebase-auth-compat.js'), laai(SDK + 'firebase-firestore-compat.js')]);
  firebase.initializeApp(window.SAAM_FB);
  auth = firebase.auth(); fs = firebase.firestore();
  try { await fs.enablePersistence({ synchronizeTabs: true }); } catch (e) {}
  try { await auth.getRedirectResult(); } catch (e) {}
  return new Promise(ja => {
   auth.onAuthStateChanged(async u => {
    if (!u) return wys('Teken in met jou Google-rekening om by jou groep aan te sluit.', 'Teken in met Google', teken);
    wys('Laai tans…');
    try { await fs.collection('lede').limit(1).get(); }
    catch (e) {
     if (e && e.code === 'permission-denied') return wys('Die rekening ' + (u.email || '') + ' is nog nie in die groep nie. Vra die persoon wat die app opgestel het om jou by te voeg.', 'Kies ’n ander rekening', async () => { await auth.signOut(); teken(); });
    }
    weg(); ja(u);
   });
  });
 })().catch(e => { wys('Die app kan nie nou oopmaak nie. Kyk of jy internet het en maak dit weer oop.'); throw e; });
 const db = { collection: p => colRef(fs.collection(p)), doc: p => docRef(fs.doc(p)) };
 window.claude = { use: async n => { const u = await gereed; if (n === 'db') return db; if (n === 'user') return { id: async () => u.uid, canEdit: async () => true, isOwner: async () => !!window.SAAM_EIENAAR && String(u.email || '').toLowerCase() === String(window.SAAM_EIENAAR).toLowerCase() }; return null; } };
 window.saamTekenUit = () => auth && auth.signOut().then(() => location.reload());
})();
