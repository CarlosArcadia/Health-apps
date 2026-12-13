/* INR Log on-device storage.
   Replaces the claude.ai artifact storage with IndexedDB on this phone, and offers
   the same small API the page already uses: window.claude.use('db' | 'user' | 'downloads').
   Also exposes window.INRStore for backup, restore and import. */
(function(){
'use strict';
const DBNAME='inrlog', STORE='docs', VER=1;
const mem=new Map();            // path -> data
const listeners=new Set();      // {kind:'doc'|'col', path, cb}
let idb=null, ready=null;

function openIDB(){
  return new Promise((res,rej)=>{
    const r=indexedDB.open(DBNAME,VER);
    r.onupgradeneeded=()=>{r.result.createObjectStore(STORE)};
    r.onsuccess=()=>res(r.result);
    r.onerror=()=>rej(r.error);
  });
}
function loadAll(){
  return new Promise((res,rej)=>{
    const tx=idb.transaction(STORE,'readonly'),st=tx.objectStore(STORE),req=st.openCursor();
    req.onsuccess=()=>{const c=req.result;if(c){mem.set(c.key,c.value);c.continue()}else res()};
    req.onerror=()=>rej(req.error);
  });
}
function init(){
  if(!ready){
    ready=(async()=>{
      idb=await openIDB();await loadAll();
      try{if(navigator.storage&&navigator.storage.persist)await navigator.storage.persist()}catch(e){}
    })();
  }
  return ready;
}
function writeMany(puts,dels){
  return new Promise((res,rej)=>{
    const tx=idb.transaction(STORE,'readwrite'),st=tx.objectStore(STORE);
    (puts||[]).forEach(([k,v])=>st.put(v,k));
    (dels||[]).forEach(k=>st.delete(k));
    tx.oncomplete=()=>{(puts||[]).forEach(([k,v])=>mem.set(k,v));(dels||[]).forEach(k=>mem.delete(k));res()};
    tx.onerror=()=>rej(tx.error);tx.onabort=()=>rej(tx.error||new Error('Write aborted'));
  });
}
const clone=o=>JSON.parse(JSON.stringify(o));
function docSnap(path){const v=mem.get(path);return {id:path.split('/').pop(),exists:v!==undefined,data:()=>v===undefined?undefined:clone(v)}}
function colSnap(col,field,dir,lim){
  const pre=col+'/',docs=[];
  mem.forEach((v,k)=>{if(k.startsWith(pre)&&k.indexOf('/',pre.length)<0)docs.push({id:k.slice(pre.length),v})});
  if(field)docs.sort((a,b)=>{const x=a.v[field],y=b.v[field];const c=x<y?-1:x>y?1:0;return dir==='desc'?-c:c});
  const out=lim?docs.slice(0,lim):docs;
  return {size:out.length,empty:!out.length,docs:out.map(d=>({id:d.id,exists:true,data:()=>clone(d.v)}))};
}
function notify(){
  listeners.forEach(l=>{
    try{l.cb(l.kind==='doc'?docSnap(l.path):colSnap(l.path,l.field,l.dir,l.lim))}catch(e){console.error(e)}
  });
}
function docRef(path){
  return {
    id:path.split('/').pop(),path,
    async get(){await init();return docSnap(path)},
    async set(data){await init();await writeMany([[path,clone(data)]]);notify()},
    async delete(){await init();await writeMany(null,[path]);notify()},
    onSnapshot(cb,err){
      const l={kind:'doc',path,cb};listeners.add(l);
      init().then(()=>cb(docSnap(path)),e=>err&&err(e));
      return ()=>listeners.delete(l);
    }
  };
}
function query(col,field,dir,lim){
  return {
    orderBy(f,d){return query(col,f,d||'asc',lim)},
    limit(n){return query(col,field,dir,n)},
    async get(){await init();return colSnap(col,field,dir,lim)},
    onSnapshot(cb,err){
      const l={kind:'col',path:col,field,dir,lim,cb};listeners.add(l);
      init().then(()=>cb(colSnap(col,field,dir,lim)),e=>err&&err(e));
      return ()=>listeners.delete(l);
    }
  };
}
const db={
  collection(name){const q=query(name);q.doc=id=>docRef(name+'/'+id);return q},
  doc(path){return docRef(path)}
};

/* ---------- saving a file on iPhone: share sheet first, then a plain download ---------- */
async function saveFile(filename,text,mime){
  mime=mime||'text/plain';
  try{
    const f=new File([text],filename,{type:mime});
    if(navigator.canShare&&navigator.canShare({files:[f]})){
      try{await navigator.share({files:[f],title:filename});return 'shared'}
      catch(e){if(e&&e.name==='AbortError'){const x=new Error('declined');x.code='declined';throw x}}
    }
  }catch(e){if(e&&e.code==='declined')throw e}
  const url=URL.createObjectURL(new Blob([text],{type:mime}));
  const a=document.createElement('a');a.href=url;a.download=filename;document.body.appendChild(a);a.click();
  setTimeout(()=>{URL.revokeObjectURL(url);a.remove()},4000);
  return 'downloaded';
}
const downloads={save:({filename,data,mime})=>saveFile(filename,data,mime)};
const user={can:()=>true,name:'This iPhone'};

window.claude={use:async(name)=>{
  if(name==='db'){await init();return db}
  if(name==='user')return user;
  if(name==='downloads')return downloads;
  throw new Error('Not available: '+name);
}};

/* ---------- backup / restore / import ---------- */
const FIELDS=['cc','penn','corr','dose'];
function cleanRow(x){
  if(!x||typeof x!=='object')return null;
  const date=String(x.date||'').trim();
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date))return null;
  const r={date};
  FIELDS.forEach(k=>{const v=x[k];if(v!==''&&v!=null){const n=typeof v==='number'?v:Number(String(v).replace(',','.'));if(isFinite(n))r[k]=n}});
  if(x.bactrim===true||x.bactrim===1||/^(1|yes|true|y|x)$/i.test(String(x.bactrim==null?'':x.bactrim).trim()))r.bactrim=true;
  if(typeof x.note==='string'&&x.note.trim())r.note=x.note;
  return r;
}
function parseCSV(text){
  const rows=[];let row=[],f='',q=false;
  for(let i=0;i<text.length;i++){
    const c=text[i];
    if(q){if(c==='"'){if(text[i+1]==='"'){f+='"';i++}else q=false}else f+=c}
    else if(c==='"')q=true;
    else if(c===','){row.push(f);f=''}
    else if(c==='\n'||c==='\r'){if(c==='\r'&&text[i+1]==='\n')i++;row.push(f);rows.push(row);row=[];f=''}
    else f+=c;
  }
  if(f!==''||row.length){row.push(f);rows.push(row)}
  return rows.filter(r=>r.some(c=>c.trim()!==''));
}
const COLS={date:['date'],cc:['coaguchek','cc','coaguchek_inr'],penn:['penn','penn_inr','lab'],corr:['corrected_inr','corrected','corr'],
  dose:['warfarin_mg','dose_mg','dose','warfarin'],bactrim:['bactrim'],note:['note','notes']};
function fromCSV(text){
  const t=parseCSV(text.replace(/^﻿/,''));if(!t.length)throw new Error('The file is empty.');
  const head=t[0].map(h=>h.trim().toLowerCase().replace(/\s+/g,'_'));
  const idx={};Object.keys(COLS).forEach(k=>{idx[k]=head.findIndex(h=>COLS[k].includes(h))});
  if(idx.date<0)throw new Error('No "Date" column found in the CSV.');
  return t.slice(1).map(r=>{const o={};Object.keys(idx).forEach(k=>{if(idx[k]>=0)o[k]=r[idx[k]]});return o});
}
function parseBackup(text,filename){
  text=String(text||'').trim();let settings=null,raw;
  if(/^[\[{]/.test(text)){
    let j;
    try{j=JSON.parse(text)}
    catch(e){j=text.split(/\n+/).filter(Boolean).map(l=>JSON.parse(l))} // JSON Lines
    if(Array.isArray(j))raw=j;
    else if(j&&Array.isArray(j.readings)){raw=j.readings;settings=j.settings&&typeof j.settings==='object'?j.settings:null}
    else throw new Error('This JSON file is not an INR Log backup.');
    raw=raw.map(x=>x&&x.data&&!x.date?Object.assign({date:x.id},x.data):x); // tolerate {id,data} dumps
  }else raw=fromCSV(text);
  const rows=[],bad=[];const seen=new Map();
  raw.forEach((x,i)=>{const r=cleanRow(x);if(r)seen.set(r.date,r);else bad.push(i+2)});
  seen.forEach(r=>rows.push(r));rows.sort((a,b)=>a.date<b.date?-1:1);
  return {rows,settings,skipped:bad.length,file:filename||''};
}
const same=(a,b)=>JSON.stringify(cleanRow(a))===JSON.stringify(cleanRow(b));
function plan(parsed){
  const out={add:[],change:[],same:0};
  parsed.rows.forEach(r=>{const cur=mem.get('readings/'+r.date);if(cur===undefined)out.add.push(r);else if(same(cur,r))out.same++;else out.change.push(r)});
  return out;
}
async function applyImport(parsed,opts){
  await init();
  const p=plan(parsed),puts=[];
  p.add.forEach(r=>puts.push(['readings/'+r.date,r]));
  if(opts&&opts.overwrite)p.change.forEach(r=>puts.push(['readings/'+r.date,r]));
  if(opts&&opts.settings&&parsed.settings)puts.push(['settings/main',clone(parsed.settings)]);
  if(puts.length)await writeMany(puts);
  notify();
  return {added:p.add.length,updated:opts&&opts.overwrite?p.change.length:0,kept:opts&&opts.overwrite?0:p.change.length,same:p.same};
}
function allReadings(){const a=[];mem.forEach((v,k)=>{if(k.startsWith('readings/'))a.push(clone(v))});a.sort((x,y)=>x.date<y.date?-1:1);return a}
function backupJSON(){
  return JSON.stringify({app:'INR Log',format:1,exported:new Date().toISOString(),count:allReadings().length,
    settings:mem.get('settings/main')||null,readings:allReadings()},null,1);
}
const META='inrlog.meta';
function meta(){try{return JSON.parse(localStorage.getItem(META)||'{}')}catch(e){return {}}}
function setMeta(m){try{localStorage.setItem(META,JSON.stringify(Object.assign(meta(),m)))}catch(e){}}
async function writeBackup(){
  await init();
  const n=allReadings().length,d=new Date(),stamp=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  const how=await saveFile('INR_backup_'+stamp+'.json',backupJSON(),'application/json');
  setMeta({lastBackup:d.toISOString(),lastBackupCount:n});
  return {n,how};
}
window.INRStore={init,parseBackup,plan,applyImport,allReadings,backupJSON,writeBackup,saveFile,meta,setMeta,
  count:()=>allReadings().length};
})();
