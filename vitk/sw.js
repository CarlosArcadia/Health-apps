/* Offline copy of Vitamin K Ledger. Bump VERSION when any file changes.
   Always answers from the stored copy, so a dead, slow or captive (airplane wifi) connection cannot
   stop the app from opening. A new VERSION is fetched in the background and appears on the next launch. */
const VERSION='vitk-v1';
const FILES=['./','index.html','store.js','backup.js','kdata.json','xlsx.full.min.js','fonts.css','manifest.webmanifest','icons/icon-192.png','icons/icon-512.png','icons/apple-touch-icon.png',
'fonts/87bf0650804d.woff2','fonts/b87346fdc77f.woff2','fonts/cd00287fa8a6.woff2'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(VERSION).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting()))});
// caches are shared by every app on this site: remove only this app's old versions
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('vitk-')&&k!==VERSION).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET'||new URL(r.url).origin!==location.origin)return;
  e.respondWith(caches.open(VERSION).then(c=>c.match(r,{ignoreSearch:true}).then(m=>m||(r.mode==='navigate'?c.match('index.html'):null))).then(m=>m||fetch(r).then(res=>{
    // a stored file went missing: put it back
    if(res.ok&&!res.redirected){const cp=res.clone();e.waitUntil(caches.open(VERSION).then(c=>c.put(r,cp)))}
    return res;
  })));
});
