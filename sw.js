/* Aplikace se otevře i bez internetu. VERZE a SOUBORY doplňuje sestav.py, po změně se stáhne nová verze. */
const VERZE='fnv-4c53f94be8f6',SOUBORY=["./", "app.js", "icon-180.png", "icon-192.png", "icon-512.png", "icon-maskable-512.png", "jadro.js", "manifest.webmanifest", "style.css", "telefon.css", "telefon.js", "zalozky.js"];
self.addEventListener('install',e=>e.waitUntil(caches.open(VERZE).then(c=>c.addAll(SOUBORY.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('fnv-')&&x!==VERZE).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return; // data z Epicu jdou vždy ze sítě
  e.respondWith(caches.open(VERZE).then(c=>c.match(e.request.mode==='navigate'?'./':e.request,{ignoreSearch:true})).then(r=>r||fetch(e.request)))});
