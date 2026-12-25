/* Offline-copy check, plus the backup and restore panel in the History tab. */
(function(){
'use strict';
const S=window.VKStore,$=id=>document.getElementById(id);
const el=(t,a,...kids)=>{const e=document.createElement(t);Object.entries(a||{}).forEach(([k,v])=>k==='text'?e.textContent=v:k==='cls'?e.className=v:e.setAttribute(k,v));e.append(...kids);return e};

/* ---------- is the whole app stored on this phone? ---------- */
async function offlineCheck(){
  const o=$('offline-status');
  const fail=t=>{o.className='status';o.textContent=t};
  if(!('serviceWorker' in navigator))return fail('This browser cannot keep an offline copy.');
  try{
    await navigator.serviceWorker.register('sw.js').catch(e=>{if(navigator.onLine!==false)throw e});
    await Promise.race([navigator.serviceWorker.ready,new Promise((_,r)=>setTimeout(()=>r(new Error('timeout')),90000))]);
    const need=['./','index.html','store.js','backup.js','kdata.json','xlsx.full.min.js','fonts.css'];
    const hits=await Promise.all(need.map(f=>caches.match(new URL(f,location.href).href)));
    if(hits.some(x=>!x))throw new Error('incomplete');
    o.className='status ok';o.textContent='✓ Ready to use without internet.';
  }catch(e){fail('Offline copy is not complete yet. Stay connected and reopen the app.')}
}

/* ---------- panel ---------- */
const status=el('span',{cls:'status',id:'bk-status',role:'status'});
const info=el('p',{cls:'status',id:'bk-info',style:'margin:0'});
const preview=el('div',{cls:'builder',id:'bk-preview',hidden:''});
const file=el('input',{type:'file',id:'bk-file',accept:'.json,.txt,application/json,text/plain',hidden:''});
const ta=el('textarea',{id:'bk-ta',rows:'5','aria-label':'Pasted backup text',placeholder:'Paste the backup text here',style:'width:100%;font:16px var(--mono);background:var(--bg);color:var(--ink);border:1px solid var(--line);border-radius:8px;padding:8px'});
const check=el('button',{type:'button',text:'Check pasted text'});
const pasteBox=el('div',{id:'bk-pastebox',hidden:'',style:'display:grid;gap:8px'},ta,el('div',{},check));
const bSave=el('button',{cls:'primary',type:'button',id:'bk-save',text:'Back up now'});
const bPick=el('button',{type:'button',id:'bk-pick',text:'Restore from a file'});
const bPaste=el('button',{type:'button',id:'bk-paste',text:'Paste backup text'});
const panel=el('section',{cls:'panel',id:'backupPanel','aria-labelledby':'bkh'},
  el('h2',{id:'bkh',text:'Backup and restore'}),info,el('div',{cls:'amount'},bSave,bPick,bPaste,file),pasteBox,status,preview,
  el('p',{cls:'status',style:'margin:0',text:'Your entries exist only on this iPhone. After “Back up now”, choose “Save to Files”.'}));
$('tab-hist').append(panel);

const say=t=>{status.textContent=t};
bSave.onclick=async()=>{
  try{const n=await S.writeBackup();say('Backup made with '+n+' days.');refresh()}
  catch(e){say(e&&e.code==='declined'?'Backup cancelled.':'Backup failed: '+(e&&e.message||e))}
};
bPick.onclick=()=>{file.value='';file.click()};
file.onchange=async()=>{const f=file.files[0];if(f)read(await f.text())};
bPaste.onclick=()=>{pasteBox.hidden=false;pasteBox.style.display='grid';ta.focus()};
check.onclick=()=>read(ta.value);

function read(text){
  preview.hidden=true;
  let p;try{p=S.parseBackup(text)}catch(e){return say('Nothing was changed: '+e.message)}
  if(!p.days.length&&!p.recipes.length)return say('That backup has no entries.');
  const o=S.plan(p),d=p.days;say('');
  const ow=el('input',{type:'checkbox',id:'bk-ow'});
  const go=el('button',{cls:'primary',type:'button',id:'bk-go',text:'Import'}),no=el('button',{type:'button',text:'Cancel'});
  preview.replaceChildren(
    el('b',{text:d.length+' days'+(d.length?' ('+d[0].date+' to '+d[d.length-1].date+')':'')+(p.recipes.length?', '+p.recipes.length+' recipes':'')}),
    el('span',{text:o.add.length+' new · '+o.same+' already here · '+o.change.length+' different'+(p.skipped?' · '+p.skipped+' unreadable, skipped':'')}));
  if(o.change.length)preview.append(el('label',{style:'display:flex;gap:8px;align-items:center'},ow,el('span',{text:'Replace the '+o.change.length+' different ones with the version in the backup'})));
  preview.append(el('div',{style:'display:flex;gap:8px'},go,no));preview.hidden=false;
  no.onclick=()=>{preview.hidden=true};
  go.onclick=async()=>{
    go.disabled=true;
    try{const r=await S.applyImport(p,ow.checked);preview.hidden=true;pasteBox.hidden=true;pasteBox.style.display='none';ta.value='';
      say('Imported: '+r.added+' added, '+r.replaced+' replaced, '+(r.kept+r.same)+' left as they were. The app now holds '+S.count()+' days.');refresh()}
    catch(e){say('Import failed, nothing changed: '+(e&&e.message||e));go.disabled=false}
  };
}
function goTo(){document.querySelector('[data-tab="hist"]').click();panel.scrollIntoView({block:'start'})}
function refresh(){
  const m=S.meta(),n=S.count(),ban=$('bk-banner'),age=m.at?(Date.now()-Date.parse(m.at))/864e5:Infinity;
  info.textContent=n+' days on this iPhone. '+(m.at?'Last backup '+new Date(m.at).toLocaleDateString()+' ('+m.n+' days).':'No backup made yet.');
  const show=(t,b)=>{const x=el('button',{type:'button',text:b});x.onclick=goTo;ban.replaceChildren(el('span',{text:t}),x);ban.hidden=false};
  if(!n)show('No entries on this iPhone yet. Bring in your history from a backup file.','Import history');
  else if(age>14&&n>(m.n||0))show(m.at?'Your last backup is '+Math.floor(age)+' days old.':'These entries have no backup yet.','Back up');
  else ban.hidden=true;
}
pasteBox.style.display='none';
S.init().then(()=>{refresh();S.onChange(refresh)}).catch(()=>{});
offlineCheck();
})();
