/* Password lock, encrypted storage, backup and restore for the Planner.
   Nothing leaves the device. The plan is kept only as AES-256-GCM ciphertext;
   the key comes from the password (PBKDF2-SHA-256, 600,000 rounds) and is never stored. */
(function(){
'use strict';
const KEY='planner-vault',META='planner-meta',ITER=600000,$=i=>document.getElementById(i),enc=new TextEncoder(),dec=new TextDecoder();
const b64=u=>{let s='';new Uint8Array(u).forEach(b=>s+=String.fromCharCode(b));return btoa(s);},un=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const ls={get(k){try{return localStorage.getItem(k);}catch(e){return null;}},set(k,v){localStorage.setItem(k,v);},del(k){try{localStorage.removeItem(k);}catch(e){}}};
let key=null,salt=null,iter=ITER,content=null,queue=Promise.resolve(),pending=null,hiddenAt=0,lastTouch=Date.now();
async function derive(pw,s,n){const base=await crypto.subtle.importKey('raw',enc.encode(pw.normalize('NFKC')),'PBKDF2',false,['deriveKey']);
 return crypto.subtle.deriveKey({name:'PBKDF2',salt:s,iterations:n,hash:'SHA-256'},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);}
async function seal(obj,k,s,n){const iv=crypto.getRandomValues(new Uint8Array(12)),ct=await crypto.subtle.encrypt({name:'AES-GCM',iv},k,enc.encode(JSON.stringify(obj)));
 return JSON.stringify({kind:'planner-encrypted',v:1,saved:new Date().toISOString(),iter:n,salt:b64(s),iv:b64(iv),ct:b64(ct)});}
async function openBlob(text,pw){const e=JSON.parse(text);if(!(e.iter>=100000&&e.iter<=5000000))throw new Error('This file is not valid.');const s=un(e.salt),k=await derive(pw,s,e.iter);let pt;
 try{pt=await crypto.subtle.decrypt({name:'AES-GCM',iv:un(e.iv)},k,un(e.ct));}catch(x){throw new Error('Wrong password.');}
 return {k,s,n:e.iter,c:JSON.parse(dec.decode(pt))};}
function classify(text){let o;try{o=JSON.parse(text);}catch(e){throw new Error('This is not a Planner file.');}
 if(o&&o.kind==='planner-encrypted'&&o.ct&&o.iv&&o.salt)return 'encrypted';
 if(o&&o.kind==='planner-data'&&o.names&&o.k&&o.inc&&o.budget&&o.defaults)return 'data';
 throw new Error('This is not a Planner file.');}
/* writes run one after another; the last one always holds the newest content */
function save(){queue=queue.then(async()=>{if(!key)return;try{ls.set(KEY,await seal(content,key,salt,iter));warn('');}catch(e){warn('Your last change could not be saved on this device. Make a backup now.');}});return queue;}
const warn=t=>{const w=$('vaultWarn');w.textContent=t;w.hidden=!t;};
const meta=()=>{try{return JSON.parse(ls.get(META))||{};}catch(e){return {};}};
/* ---------- screens ---------- */
function screen(n){document.querySelectorAll('#gate form').forEach(f=>f.hidden=f.id!==n);$('gate').hidden=!n;$('app').hidden=!!n;$('bar').hidden=!!n;$('gateErr').textContent='';}
const err=t=>{$('gateErr').textContent=t;};
async function busy(f,fn){const b=f.querySelector('button[type=submit]'),t=b.textContent;b.disabled=true;b.textContent='Working…';err('');try{await fn();}catch(e){err(e.message||String(e));}b.disabled=false;b.textContent=t;}
function begin(){document.querySelectorAll('#gate input').forEach(i=>i.value='');screen('');
 window.startPlanner(content.data,{get:k=>k==='rp2-state'?content.state:content.scen,set(k,v){if(k==='rp2-state')content.state=v;else content.scen=v;save();return true;}});
 info();if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});}
function info(){const m=meta();$('bkInfo').textContent=m.backup?'Last backup: '+new Date(m.backup).toLocaleDateString(undefined,{year:'numeric',month:'long',day:'numeric'})+'.':'No backup made yet from this device.';}
const read=i=>new Promise((ok,no)=>{const f=i.files&&i.files[0];if(!f)return no(new Error('Choose a file first.'));if(f.size>5e6)return no(new Error('This is not a Planner file.'));f.text().then(ok,no);});
$('fPick').onsubmit=e=>{e.preventDefault();busy(e.target,async()=>{const t=await read($('gFile')),k=classify(t);pending=t;screen(k==='data'?'fNew':'fOpenFile');});};
$('fNew').onsubmit=e=>{e.preventDefault();busy(e.target,async()=>{const a=$('gNew').value,b=$('gNew2').value;
 if(a.length<10)throw new Error('Use at least 10 characters.');if(a!==b)throw new Error('The two passwords are different.');
 salt=crypto.getRandomValues(new Uint8Array(16));iter=ITER;key=await derive(a,salt,iter);content={data:JSON.parse(pending),state:null,scen:{}};pending=null;
 ls.set(KEY,await seal(content,key,salt,iter));begin();});};
$('fOpenFile').onsubmit=e=>{e.preventDefault();busy(e.target,async()=>{const r=await openBlob(pending,$('gFilePw').value);ls.set(KEY,pending);pending=null;key=r.k;salt=r.s;iter=r.n;content=r.c;begin();});};
$('fUnlock').onsubmit=e=>{e.preventDefault();busy(e.target,async()=>{const r=await openBlob(ls.get(KEY),$('gPw').value);key=r.k;salt=r.s;iter=r.n;content=r.c;begin();});};
$('gForgot').onclick=()=>{$('gEraseBox').hidden=false;};
$('gErase').onclick=()=>{ls.del(KEY);ls.del(META);$('gEraseBox').hidden=true;screen('fPick');};
document.querySelectorAll('[data-back]').forEach(b=>b.onclick=()=>{pending=null;screen(ls.get(KEY)?'fUnlock':'fPick');});
/* ---------- inside the app ---------- */
const lock=()=>{const go=()=>location.reload();Promise.race([queue,new Promise(r=>setTimeout(r,1500))]).then(go,go);$('app').hidden=true;$('bar').hidden=true;};
document.querySelectorAll('[data-lock]').forEach(b=>b.onclick=lock);
const say=(t,bad)=>{const s=$('bkMsg');s.textContent=t;s.className=bad?'bad':'note';};
$('bkSave').onclick=async()=>{try{const text=ls.get(KEY),n='Planner-backup-'+new Date().toLocaleDateString('en-CA')+'.json',f=new File([text],n,{type:'application/json'});
  if(navigator.canShare&&navigator.canShare({files:[f]}))await navigator.share({files:[f]});
  else{const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=n;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),6e4);}
  ls.set(META,JSON.stringify({backup:new Date().toISOString()}));info();say('Backup made. It opens only with your password.');}
 catch(e){say(e.name==='AbortError'?'Backup cancelled.':'The backup did not work: '+e.message,e.name!=='AbortError');}};
let rest=null;
$('rsFile').onchange=async()=>{$('rsBox').hidden=true;rest=null;try{const t=await read($('rsFile')),k=classify(t);rest={t,k};$('rsPwRow').hidden=k!=='encrypted';
  $('rsTxt').textContent=k==='encrypted'?'This replaces everything on this device with the backup. Its password becomes the password here.':'This replaces your plan data and current settings. Saved scenarios stay.';$('rsBox').hidden=false;say('');}catch(e){say(e.message,true);}};
$('rsGo').onclick=async()=>{if(!rest)return;$('rsGo').disabled=true;try{
  if(rest.k==='encrypted'){await openBlob(rest.t,$('rsPw').value);await queue;key=null;ls.set(KEY,rest.t);}
  else{content.data=JSON.parse(rest.t);content.state=null;await save();}
  location.reload();}catch(e){say(e.message,true);$('rsGo').disabled=false;}};
$('cpGo').onclick=async()=>{const o=$('cpOld').value,a=$('cpNew').value,b=$('cpNew2').value;try{
  if(a.length<10)throw new Error('Use at least 10 characters.');if(a!==b)throw new Error('The two new passwords are different.');
  await queue;await openBlob(ls.get(KEY),o);const s=crypto.getRandomValues(new Uint8Array(16)),k=await derive(a,s,ITER);salt=s;iter=ITER;key=k;await save();
  ['cpOld','cpNew','cpNew2'].forEach(i=>$(i).value='');say('Password changed. Older backups still open with the old one, so make a new backup.');}catch(e){say(e.message==='Wrong password.'?'The current password is wrong.':e.message,true);}};
/* hide the screen in the app switcher; lock after 2 minutes away or 10 idle */
document.addEventListener('visibilitychange',()=>{if(document.hidden){hiddenAt=Date.now();$('cover').hidden=!key;}else{if(key&&Date.now()-hiddenAt>12e4)return lock();$('cover').hidden=true;}});
['pointerdown','keydown','scroll'].forEach(t=>addEventListener(t,()=>{lastTouch=Date.now();},{passive:true}));
setInterval(()=>{if(key&&!document.hidden&&Date.now()-lastTouch>6e5)lock();},15000);
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
if(!(window.crypto&&crypto.subtle)){screen('fPick');err('This browser cannot encrypt. Open the page over https in Safari.');}
else screen(ls.get(KEY)?'fUnlock':'fPick');
})();
