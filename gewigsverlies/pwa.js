/* Saam ligter – installeer as app en werk self by. */
(function(){
 const BOU = (document.querySelector('meta[name="saam-bou"]') || {}).content || '';
 if (window.__plaaslik) for (const e of document.querySelectorAll('.plaaslik')) e.hidden = false;
 if (!('serviceWorker' in navigator) || !/^https:/.test(location.protocol)) return;
 const hadBeheer = !!navigator.serviceWorker.controller; let herlaai = false;
 navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadBeheer && !herlaai) { herlaai = true; location.reload(); } });
 let reg = null;
 navigator.serviceWorker.register('sw.js', { scope: './', updateViaCache: 'none' }).then(r => { reg = r; r.update().catch(() => {}); }).catch(() => {});
 async function kyk() {
  try {
   const r = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' }); if (!r.ok) return;
   const j = await r.json();
   if (j && j.v && BOU && j.v !== BOU && !herlaai) {
    if (reg) { try { await reg.update(); } catch (e) {} }
    if (!document.querySelector('dialog[open]') && !(document.getElementById('gTeks') || {}).value) { herlaai = true; location.reload(); }
   }
  } catch (e) {}
 }
 setTimeout(kyk, 1500);
 document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') kyk(); });
 let wag = null; const knop = document.getElementById('installeer');
 window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); wag = e; if (knop) knop.hidden = false; });
 window.addEventListener('appinstalled', () => { if (knop) knop.hidden = true; wag = null; });
 if (knop) knop.onclick = async () => { if (!wag) return; wag.prompt(); try { await wag.userChoice; } catch (e) {} wag = null; knop.hidden = true; };
})();
