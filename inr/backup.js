/* Backup, restore and first-run import panel for the INR Log iPhone app. */
(function(){
'use strict';
const S=window.INRStore;
const el=(t,a,kids)=>{const e=document.createElement(t);if(a)Object.keys(a).forEach(k=>{if(k==='text')e.textContent=a[k];else if(k==='cls')e.className=a[k];else e.setAttribute(k,a[k])});(kids||[]).forEach(c=>e.appendChild(c));return e};
const fmtDate=iso=>{try{return new Date(iso).toLocaleDateString(undefined,{year:'numeric',month:'short',day:'numeric'})}catch(e){return iso}};

function build(){
  const host=document.getElementById('settings');if(!host)return;
  const box=el('details',{open:'',id:'backupPanel',style:'margin-top:18px'});
  box.appendChild(el('summary',{style:'font-weight:650;color:var(--ink);font-size:16px',text:'Backup and restore'}));
  const info=el('p',{cls:'footer-note',id:'bk-info'});
  const bBackup=el('button',{cls:'ghost',type:'button',id:'bk-save',text:'Back up now (JSON file)'});
  const bImport=el('button',{cls:'ghost',type:'button',id:'bk-pick',text:'Restore or import a file…'});
  const bPaste=el('button',{cls:'ghost',type:'button',id:'bk-paste',text:'Paste copied data…'});
  const pasteBox=el('div',{id:'bk-pastebox',hidden:''});
  const ta=el('textarea',{rows:'6',id:'bk-ta','aria-label':'Pasted INR data',placeholder:'Paste the CSV or backup text here',style:'width:100%;box-sizing:border-box;font-family:ui-monospace,Menlo,monospace;font-size:13px'});
  const bCheck=el('button',{cls:'ghost',type:'button',text:'Check pasted data'});
  pasteBox.appendChild(ta);pasteBox.appendChild(el('div',{cls:'row-btns'},[bCheck]));
  const file=el('input',{type:'file',id:'bk-file',accept:'.json,.csv,.txt,.jsonl,application/json,text/csv,text/plain',hidden:''});
  const status=el('p',{cls:'sub',id:'bk-status',role:'status',style:'margin:8px 0 0'});
  const preview=el('div',{id:'bk-preview',hidden:''});
  box.appendChild(info);
  box.appendChild(el('div',{cls:'row-btns'},[bBackup,bImport,bPaste,file]));
  box.appendChild(pasteBox);
  box.appendChild(status);box.appendChild(preview);
  box.appendChild(el('p',{cls:'footer-note',text:'Your readings are stored only on this iPhone, inside this app. iOS can erase app data if the app is deleted or storage runs low, so save a backup to Files or iCloud Drive after each week of entries. "Restore or import" accepts a backup made here, or the CSV exported from the old INR Log artifact.'}));
  host.appendChild(box);

  bBackup.addEventListener('click',async()=>{
    status.textContent='Preparing backup…';status.style.color='';
    try{const r=await S.writeBackup();status.textContent='Backup ready with '+r.n+' entries. Choose "Save to Files" in the share sheet.';status.style.color='var(--good)';refresh()}
    catch(e){status.textContent=e&&e.code==='declined'?'Backup cancelled.':'Backup failed: '+(e&&e.message||e);status.style.color=e&&e.code==='declined'?'':'var(--crit)'}
  });
  bImport.addEventListener('click',()=>{file.value='';file.click()});
  bPaste.addEventListener('click',async()=>{pasteBox.hidden=false;try{const t=await navigator.clipboard.readText();if(t&&t.trim())ta.value=t}catch(e){}ta.focus()});
  bCheck.addEventListener('click',()=>{
    try{const r=S.parseBackup(ta.value,'Pasted data');if(!r.rows.length)throw new Error('No dated entries found in the pasted text.');pasteBox.hidden=true;showPreview(r)}
    catch(e){status.textContent='Could not read the pasted text: '+(e&&e.message||e);status.style.color='var(--crit)'}
  });
  file.addEventListener('change',async()=>{
    const f=file.files&&file.files[0];if(!f)return;
    try{const text=await f.text();showPreview(S.parseBackup(text,f.name))}
    catch(e){status.textContent='Could not read that file: '+(e&&e.message||e);status.style.color='var(--crit)'}
  });

  function showPreview(parsed){
    const p=S.plan(parsed);preview.replaceChildren();preview.hidden=false;status.textContent='';
    const first=parsed.rows[0],last=parsed.rows[parsed.rows.length-1];
    preview.appendChild(el('p',{style:'margin:10px 0 4px;font-weight:600',text:parsed.file+': '+parsed.rows.length+' entries'+(first?' ('+first.date+' to '+last.date+')':'')+'.'}));
    const ul=el('ul',{cls:'sub',style:'margin:4px 0 8px 18px;padding:0'});
    ul.appendChild(el('li',{text:p.add.length+' new'}));
    ul.appendChild(el('li',{text:p.same+' already here, identical'}));
    ul.appendChild(el('li',{text:p.change.length+' already here, different'}));
    if(parsed.skipped)ul.appendChild(el('li',{text:parsed.skipped+' rows skipped (no valid date)'}));
    if(parsed.settings)ul.appendChild(el('li',{text:'Includes settings (target band, calibration line, Bactrim days)'}));
    preview.appendChild(ul);
    const ow=el('input',{type:'checkbox',id:'bk-ow'}),ows=el('input',{type:'checkbox',id:'bk-set'});
    if(p.change.length)preview.appendChild(el('label',{style:'display:flex;gap:8px;align-items:center;margin:4px 0'},[ow,el('span',{text:'Replace the '+p.change.length+' different entries with the file\'s version'})]));
    if(parsed.settings){if(S.count()===0)ows.checked=true;preview.appendChild(el('label',{style:'display:flex;gap:8px;align-items:center;margin:4px 0'},[ows,el('span',{text:'Also restore settings from the file'})]))}
    const go=el('button',{cls:'primary',type:'button',text:'Import'}),cancel=el('button',{cls:'ghost',type:'button',text:'Cancel'});
    preview.appendChild(el('div',{cls:'row-btns'},[go,cancel]));
    cancel.addEventListener('click',()=>{preview.hidden=true});
    go.addEventListener('click',async()=>{
      go.disabled=true;
      try{
        const r=await S.applyImport(parsed,{overwrite:ow.checked,settings:ows.checked});
        preview.hidden=true;
        status.textContent='Imported: '+r.added+' added, '+r.updated+' replaced, '+r.kept+' kept as they were, '+r.same+' identical. The app now holds '+S.count()+' entries.';
        status.style.color='var(--good)';refresh();
      }catch(e){status.textContent='Import failed, nothing changed: '+(e&&e.message||e);status.style.color='var(--crit)';go.disabled=false}
    });
  }
}

function refresh(){
  const m=S.meta(),n=S.count(),info=document.getElementById('bk-info');
  if(info)info.textContent=n+' entries on this iPhone. '+(m.lastBackup?'Last backup: '+fmtDate(m.lastBackup)+' ('+m.lastBackupCount+' entries).':'No backup made yet from this app.');
  const ban=document.getElementById('bk-banner');if(!ban)return;
  const days=m.lastBackup?(Date.now()-Date.parse(m.lastBackup))/864e5:Infinity;
  if(n===0){
    ban.hidden=false;ban.replaceChildren(document.createTextNode('No readings on this iPhone yet. To bring in your history, open Settings and tap "Restore or import a file…". '),goBtn('Open Settings'));
  }else if(days>14&&n>(m.lastBackupCount||0)){
    ban.hidden=false;ban.replaceChildren(document.createTextNode((m.lastBackup?'Last backup was '+Math.floor(days)+' days ago. ':'No backup yet. ')+'Your readings live only on this phone. '),goBtn('Back up now'));
  }else ban.hidden=true;
}
function goBtn(label){
  const b=el('button',{cls:'ghost',type:'button',text:label,style:'margin-left:6px'});
  b.addEventListener('click',()=>{const t=document.querySelector('#tabs [data-tab="settings"]');if(t)t.click();const p=document.getElementById('backupPanel');if(p){p.open=true;p.scrollIntoView({block:'start'})}});
  return b;
}
function addBanner(){
  const ro=document.getElementById('roBanner');if(!ro)return;
  const b=el('div',{cls:'banner',id:'bk-banner',hidden:'',style:'margin-bottom:10px'});ro.parentNode.insertBefore(b,ro);
}
async function start(){
  build();addBanner();
  await S.init();refresh();
  setInterval(refresh,60000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
  // refresh counts after entries are saved or deleted
  document.addEventListener('click',e=>{if(e.target&&(e.target.id==='btn-save'||e.target.id==='btn-del'))setTimeout(refresh,400)});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
