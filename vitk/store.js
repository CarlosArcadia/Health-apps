/* Vitamin K Ledger on-device storage.
   Replaces the claude.ai artifact storage with IndexedDB on this phone, behind the small API the
   page already uses: window.claude.use('db' | 'user' | 'downloads'). Photo features need Claude, so
   'sample' is absent and the page hides them. Exposes window.VKStore for backup and restore. */
(function(){
'use strict';
const DBNAME='vitk-ledger', STORE='docs', UID='local';
const DAYS='data/users/'+UID, RECIPES=DAYS+'/profile/recipes', SETTINGS=DAYS+'/settings';
const DATE=/^\d{4}-\d{2}-\d{2}$/;
const mem=new Map(), listeners=new Set();
let idb=null, ready=null;
const clone=o=>JSON.parse(JSON.stringify(o));

function openIDB(){
  return new Promise((res,rej)=>{
    const r=indexedDB.open(DBNAME,1);
    r.onupgradeneeded=()=>{r.result.createObjectStore(STORE)};
    r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);
  });
}
function loadAll(){
  return new Promise((res,rej)=>{
    const req=idb.transaction(STORE,'readonly').objectStore(STORE).openCursor();
    req.onsuccess=()=>{const c=req.result;if(c){mem.set(c.key,c.value);c.continue()}else res()};
    req.onerror=()=>rej(req.error);
  });
}
function ls(k){try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}}
function init(){
  if(!ready)ready=(async()=>{
    idb=await openIDB();await loadAll();
    // The page also keeps a copy in localStorage. If the database is empty but that copy is not, recover from it.
    if(!mem.size){
      const puts=[],d=ls('vk-days')||{},r=ls('vk-recipes')||{};
      Object.keys(d).forEach(k=>{if(DATE.test(k)&&d[k])puts.push([DAYS+'/'+k,Object.assign({entries:[]},d[k],{date:k})])});
      Object.keys(r).forEach(k=>{if(r[k])puts.push([RECIPES+'/'+k,r[k]])});
      if(puts.length)await writeMany(puts);
    }
    try{if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{})}catch(e){}
  })();
  return ready;
}
function writeMany(puts,dels){
  return new Promise((res,rej)=>{
    const tx=idb.transaction(STORE,'readwrite'),st=tx.objectStore(STORE);
    (puts||[]).forEach(([k,v])=>st.put(v,k));(dels||[]).forEach(k=>st.delete(k));
    tx.oncomplete=()=>{(puts||[]).forEach(([k,v])=>mem.set(k,v));(dels||[]).forEach(k=>mem.delete(k));res()};
    tx.onerror=()=>rej(tx.error);tx.onabort=()=>rej(tx.error||new Error('Write aborted'));
  });
}
function docSnap(path){const v=mem.get(path);return {id:path.split('/').pop(),exists:v!==undefined,data:()=>v===undefined?undefined:clone(v)}}
function colDocs(col){const pre=col+'/',a=[];mem.forEach((v,k)=>{if(k.startsWith(pre)&&k.indexOf('/',pre.length)<0)a.push({id:k.slice(pre.length),v})});return a}
function colSnap(col,field,dir,lim){
  let docs=colDocs(col);
  if(field){docs=docs.filter(d=>d.v[field]!==undefined);
    docs.sort((a,b)=>{const x=a.v[field],y=b.v[field],c=x<y?-1:x>y?1:0;return dir==='desc'?-c:c})}
  if(lim)docs=docs.slice(0,lim);
  return {size:docs.length,empty:!docs.length,docs:docs.map(d=>({id:d.id,exists:true,data:()=>clone(d.v)}))};
}
function notify(){listeners.forEach(l=>{try{l()}catch(e){console.error(e)}})}
function listen(snap,cb,err){
  const l=()=>cb(snap());
  init().then(()=>{listeners.add(l);l()}).catch(e=>err&&err(e));
  return ()=>listeners.delete(l);
}
function docRef(path){return {
  id:path.split('/').pop(),path,
  collection:name=>colRef(path+'/'+name),
  async get(){await init();return docSnap(path)},
  async set(data){await init();await writeMany([[path,clone(data)]]);notify()},
  async delete(){await init();await writeMany(null,[path]);notify()},
  onSnapshot:(cb,err)=>listen(()=>docSnap(path),cb,err)
}}
function query(col,field,dir,lim){return {
  orderBy:(f,d)=>query(col,f,d||'asc',lim),
  limit:n=>query(col,field,dir,n),
  async get(){await init();return colSnap(col,field,dir,lim)},
  onSnapshot:(cb,err)=>listen(()=>colSnap(col,field,dir,lim),cb,err)
}}
function colRef(name){const q=query(name);q.doc=id=>docRef(name+'/'+id);return q}

/* ---------- saving a file on iPhone: share sheet first, then a plain download ---------- */
async function saveFile(filename,data){
  const mime=/\.json$/.test(filename)?'application/json':/\.csv$/.test(filename)?'text/csv':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  const f=new File([data],filename,{type:mime});
  if(navigator.canShare&&navigator.canShare({files:[f]})){
    try{await navigator.share({files:[f],title:filename});return}
    catch(e){if(e&&e.name==='AbortError'){const x=new Error('declined');x.code='declined';throw x}}
  }
  const url=URL.createObjectURL(f),a=document.createElement('a');
  a.href=url;a.download=filename;document.body.appendChild(a);a.click();
  setTimeout(()=>{URL.revokeObjectURL(url);a.remove()},4000);
}

window.claude={use:async name=>{
  if(name==='db'){await init();return {collection:colRef,doc:docRef}}
  if(name==='user')return {id:async()=>UID};
  if(name==='downloads')return {save:({filename,data})=>saveFile(filename,data)};
  return null;
}};

/* ---------- backup and restore ---------- */
const num=v=>v===null||v===undefined||v===''||!isFinite(+v)?null:+v;
const str=(v,n)=>String(v==null?'':v).slice(0,n);
function cleanDay(x){
  if(!x||typeof x!=='object'||!DATE.test(x.date)||isNaN(new Date(x.date+'T12:00')))return null;
  const r=clone(x);
  r.entries=(Array.isArray(x.entries)?x.entries:[]).filter(e=>e&&typeof e==='object').map(e=>Object.assign(clone(e),{g:num(e.g)||0}));
  ['us','fr','rc','est'].forEach(k=>r.entries.forEach(e=>{if(e[k])e[k].ug=num(e[k].ug)}));
  if('warf' in r)r.warf=num(r.warf);
  if('inr' in r)r.inr=(Array.isArray(x.inr)?x.inr:[]).filter(i=>i&&num(i.v)>0).map(i=>({v:num(i.v),src:i.src==='lab'?'lab':'cc',t:str(i.t,5),note:str(i.note,200)}));
  if('medNote' in r)r.medNote=str(r.medNote,500);
  return r;
}
function cleanRecipe(x){
  if(!x||typeof x!=='object'||!/^[\w-]{1,64}$/.test(x.id)||!x.name||!Array.isArray(x.ings))return null;
  const r=clone(x);r.name=str(x.name,200);r.servings=num(x.servings);r.cookedG=num(x.cookedG);
  r.ings=x.ings.filter(i=>i&&i.name).map(i=>({o:i.o==='us'?'us':'fr',id:i.id,name:str(i.name,300),g:num(i.g)||0,ug:num(i.ug)}));
  return r;
}
function parseBackup(text){
  let j;try{j=JSON.parse(String(text||'').trim())}catch(e){throw new Error('this is not a Vitamin K backup, or part of it is missing.')}
  if(!j||!Array.isArray(j.days))throw new Error('this is not a Vitamin K backup.');
  const out={days:[],recipes:[],settings:null,skipped:0};
  j.days.forEach(x=>{const r=cleanDay(x);if(r)out.days.push(r);else out.skipped++});
  (Array.isArray(j.recipes)?j.recipes:[]).forEach(x=>{const r=cleanRecipe(x);if(r)out.recipes.push(r);else out.skipped++});
  const s=j.settings;
  if(s&&typeof s==='object'){const o={};['target','inrLo','inrHi'].forEach(k=>{if(num(s[k])>0)o[k]=num(s[k])});if(Object.keys(o).length)out.settings=o}
  out.days.sort((a,b)=>a.date<b.date?-1:1);
  return out;
}
const canon=v=>Array.isArray(v)?v.map(canon):v&&typeof v==='object'?Object.keys(v).sort().reduce((o,k)=>{if(v[k]!==undefined&&v[k]!==null)o[k]=canon(v[k]);return o},{}):v;
const same=(a,b)=>JSON.stringify(canon(a))===JSON.stringify(canon(b));
const blank=d=>!(d.entries||[]).length&&d.warf==null&&!(d.inr||[]).length&&!d.medNote;
function plan(p){
  const o={add:[],change:[],same:0};
  const one=(path,v,isDay)=>{const c=mem.get(path);if(c===undefined||(isDay&&blank(c)&&!blank(v)))o.add.push([path,v]);else if(same(c,v))o.same++;else o.change.push([path,v])};
  p.days.forEach(d=>one(DAYS+'/'+d.date,d,true));p.recipes.forEach(r=>one(RECIPES+'/'+r.id,r));
  return o;
}
async function applyImport(p,overwrite){
  await init();
  const o=plan(p),puts=o.add.concat(overwrite?o.change:[]);
  if(p.settings&&(overwrite||!mem.has(SETTINGS)))puts.push([SETTINGS,p.settings]);
  if(puts.length)await writeMany(puts);
  notify();
  return {added:o.add.length,replaced:overwrite?o.change.length:0,kept:overwrite?0:o.change.length,same:o.same};
}
const allDays=()=>colDocs(DAYS).filter(d=>DATE.test(d.id)&&!blank(d.v)).map(d=>clone(d.v)).sort((a,b)=>a.date<b.date?-1:1);
function backupJSON(){
  const days=allDays();
  return JSON.stringify({app:'Vitamin K Ledger',format:1,exported:new Date().toISOString(),count:days.length,
    settings:mem.get(SETTINGS)||null,recipes:colDocs(RECIPES).map(d=>clone(d.v)),days},null,1);
}
const meta=()=>ls('vk-backup-meta')||{};
async function writeBackup(){
  await init();
  const d=new Date(),n=allDays().length,p=x=>String(x).padStart(2,'0');
  await saveFile('VitaminK_backup_'+d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())+'.json',backupJSON());
  try{localStorage.setItem('vk-backup-meta',JSON.stringify({at:d.toISOString(),n}))}catch(e){}
  return n;
}
window.VKStore={init,parseBackup,plan,applyImport,backupJSON,writeBackup,meta,count:()=>allDays().length,onChange:f=>listeners.add(f)};
})();
