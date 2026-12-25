/* Offline cache for the Atlas. Bump VERSION when files change. */
const VERSION='atlas-enc-v1';
const FILES=['./','index.html','atlas.enc','fonts.css','manifest.webmanifest','icons/icon-192.png','icons/icon-512.png','icons/apple-touch-icon.png','fonts/01a7bb0282f3.woff2','fonts/1772d8b1c110.woff2','fonts/5ca4c3a527db.woff2','fonts/7903fe30d647.woff2','fonts/8aaa1aea42ab.woff2','fonts/8eff34b5edcf.woff2','fonts/8f419e32b049.woff2','fonts/904ac685a1ca.woff2','fonts/e05b6e900e1a.woff2','fonts/ee5077508f9f.woff2','fonts/effb1ea2f9ac.woff2','fonts/f6667783d2bb.woff2'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(VERSION).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('atlas-')&&k!==VERSION).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET'||new URL(r.url).origin!==location.origin)return;
  e.respondWith(fetch(r).then(res=>{if(res&&res.ok){const cp=res.clone();caches.open(VERSION).then(c=>c.put(r,cp))}return res})
    .catch(()=>caches.match(r,{ignoreSearch:true}).then(m=>m||caches.match('index.html'))));
});
