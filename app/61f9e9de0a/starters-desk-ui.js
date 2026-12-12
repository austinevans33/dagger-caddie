import {loadTour} from './tour-career.js';
import {loadHoleSketch} from './hole-sketch.js';
import {invitationFrom} from './room-session.js';
// Starter's Desk UI prototype. No fictitious course search results.
// Opens on member request until a verified course catalog is connected.
import {readActiveRound,clearActiveRound,saveActiveRound} from './starters-desk-session.js';
import {searchOpenGolfCourses,loadOpenGolfTees} from './opengolf-catalog.js';
import {getRoundEnvironment} from './round-environment.js';
import {roundHoleOrder} from './round-hole-order.js';
import {readSoloCard} from './solo-scorecard.js?v=premium-paper-9';
import {SOLO_ARCHIVE_KEY,archiveAndClearSoloRound} from './solo-round-reset.js';
export function mountStartersDesk({doc=document,storage=localStorage}={}){
 if(doc.getElementById('dcc-starter-open'))return;
 const style=doc.createElement('style');
 style.textContent=`
 #dcc-starter-open{border:1px solid #b79c62;background:#173528;color:#f3e9d3;border-radius:12px;padding:10px 14px;font:700 12px system-ui;cursor:pointer}
 #dcc-starter-dialog{border:1px solid #b79c62;border-radius:18px;background:#102d21;color:#f5edda;max-width:min(94vw,490px);max-height:calc(100dvh - 28px);overscroll-behavior:contain;width:100%;padding:0;box-shadow:0 15px 60px #0008}
 #dcc-starter-dialog::backdrop{background:#101e19b8}
 .dcc-starter-head{background:#173528;color:#f3e9d3;text-align:center;padding:16px 18px;border-radius:17px 17px 0 0}
 #dcc-starter-dialog .dcc-starter-eyebrow{color:#d8ba77;letter-spacing:.18em;font:800 10px system-ui}
 #dcc-starter-dialog .dcc-starter-head h2{font:normal 30px Georgia,serif;margin:10px 0;color:#f3e9d3!important;opacity:1}
 .dcc-starter-body{padding:16px;display:grid;gap:9px}
 .dcc-starter-body p{margin:0;line-height:1.5}\n .dcc-starter-body input,.dcc-starter-body select{padding:11px;border-radius:8px;width:100%;box-sizing:border-box;border:1px solid #b79c62}\n .dcc-starter-choices{display:flex;gap:6px;flex-wrap:wrap}
 #dcc-starter-dialog .dcc-starter-choices button{min-height:44px;text-align:left;padding:7px 10px;color:#f5edda}
 #dcc-starter-dialog .dcc-starter-choices button[aria-pressed=true]{background:#e0c189;color:#112a1f}
 #dcc-starter-results{display:grid;gap:6px;max-height:200px;overflow:auto}
 .dcc-starter-body button{padding:12px;border-radius:10px;border:1px solid #b79c62;background:#173528;color:#f3e9d3;cursor:pointer}
 #dcc-starter-dialog .dcc-starter-body,#dcc-starter-dialog .dcc-starter-body label,#dcc-starter-dialog #dcc-starter-current,#dcc-starter-dialog #dcc-starter-results{color:#f5edda}
 #dcc-starter-dialog .dcc-starter-head p{color:#f3e9d3}
 #dcc-starter-dialog .dcc-starter-body input,#dcc-starter-dialog .dcc-starter-body select{background:#17382a;color:#f5edda;font-size:16px;min-height:44px}
 #dcc-starter-dialog .dcc-starter-body input::placeholder{color:#b8c6bc;opacity:1}
 #dcc-starter-dialog .dcc-starter-body button:disabled{opacity:.55;cursor:not-allowed}
 .dcc-starter-body button.secondary{background:#17382a;color:#f5edda;text-align:left}
 `;
 doc.head.append(style);
 const button=doc.createElement('button');button.id='dcc-starter-open';button.type='button';button.textContent='THE STARTER’S DESK';
 const dialog=doc.createElement('dialog');dialog.id='dcc-starter-dialog';
 dialog.setAttribute('aria-label','Dagger Country Club Starter’s Desk');
 dialog.classList.add('signature-secondary');
 dialog.innerHTML=`<header class="dcc-starter-head"><h2>Starter’s Desk</h2></header><div class="dcc-starter-body"><p id="dcc-starter-current"></p><label for="dcc-starter-query">Course name</label><input id="dcc-starter-query" placeholder="Search a golf course by name" maxlength="100"/><button type="button" id="dcc-starter-search">Find courses</button><div id="dcc-starter-results" aria-live="polite"></div><label for="dcc-starter-tees">Your tees</label><select id="dcc-starter-tees" disabled><option value="">Select a course first</option></select><label for="dcc-starter-start">Starting hole</label><select id="dcc-starter-start" disabled><option value="1">Hole 1</option></select><label for="dcc-starter-caddy">Your caddy</label><select id="dcc-starter-caddy" aria-label="Choose your caddy"><option value="keith">Keith · Head Caddy</option><option value="reginald">Reginald · Traditions</option><option value="vinny">Vinny · Wagering</option><option value="kyle">Kyle · Almost enlisted</option></select><button type="button" id="dcc-starter-checkin" disabled>Begin Round</button><button class="secondary" id="dcc-starter-later" type="button">Back to Clubhouse</button><p style="font-size:10px;opacity:.75">Course data © OpenStreetMap contributors (ODbL 1.0) via OpenGolfAPI.</p></div>`;
 const query=dialog.querySelector('#dcc-starter-query');
 query.type='search';
 query.enterKeyHint='search';
 const search=dialog.querySelector('#dcc-starter-search');
 query.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();search.click();}});
 const results=dialog.querySelector('#dcc-starter-results');
 const tees=dialog.querySelector('#dcc-starter-tees');
 const teeChoices=doc.createElement('div');
 teeChoices.className='dcc-starter-choices';
 teeChoices.setAttribute('role','group');
 teeChoices.setAttribute('aria-label','Your tees');
 tees.after(teeChoices);
 const recent=doc.createElement('div');
 recent.className='dcc-starter-choices';
 recent.setAttribute('role','group');
 recent.setAttribute('aria-label','Previously played courses');
 search.after(recent);
 const start=dialog.querySelector('#dcc-starter-start');
 const checkin=dialog.querySelector('#dcc-starter-checkin');
 let selected=null,available=[],requestId=0,layoutRequest;
 const layout=doc.createElement('p');
 layout.hidden=true;
 layout.setAttribute('role','status');
 start.after(layout);
 const clearLayout=()=>{
  layoutRequest?.abort();
  layout.hidden=true;
 };
 async function refreshLayout(){
  clearLayout();
  const tee=available[Number(tees.value)];
  if(checkin.disabled||!selected||!tee)return;
  const request=new AbortController();
  layoutRequest=request;
  layout.hidden=false;
  layout.textContent='Checking starting-hole map coverage…';
  try{
   const sketch=await loadHoleSketch({course:selected,tee},Number(start.value),{signal:request.signal});
   if(!request.signal.aborted)layout.textContent=sketch.coverage==='layout'?'Mapped starting hole · Yardage Book and House Ghost':
    sketch.coverage==='partial'?'Partial starting-hole map · Scorecard available':'Scorecard available · No starting-hole map';
  }catch{
   if(!request.signal.aborted)layout.textContent='Starting-hole map unavailable · Scorecard available';
  }
 }
 const caddyPicker=dialog.querySelector('#dcc-starter-caddy');
 const options=doc.createElement('details');
 options.className='signature-round-options';
 options.hidden=true;
 const optionsLabel=doc.createElement('summary');
 optionsLabel.textContent='Round settings';
 const startLabel=dialog.querySelector('[for="dcc-starter-start"]');
 const caddyLabel=dialog.querySelector('[for="dcc-starter-caddy"]');
 startLabel.before(options);
 options.append(optionsLabel,startLabel,start,caddyLabel,caddyPicker);
 options.after(layout);

 const validCaddies=new Set(['keith','reginald','vinny','kyle']);
 function syncCaddy(){try{const id=storage.getItem('dagger_selected_caddie');caddyPicker.value=validCaddies.has(id)?id:'keith';}catch{caddyPicker.value='keith';}}
 function chooseCaddy(){
  const id=caddyPicker.value;if(!validCaddies.has(id))return;
  try{storage.setItem('dagger_selected_caddie',id);}catch{}
  // Delegate to the original staff selector, which owns all portraits,
  // dialogue, voice personalization and its existing saved preference.
  const picker=doc.querySelector('.staff-pick[data-caddie="'+id+'"]');
  if(picker)picker.click();
  doc.dispatchEvent(new CustomEvent('dcc:caddy-selected',{detail:{caddy:id}}));
 }
 syncCaddy();
 caddyPicker.addEventListener('change',chooseCaddy);
 search.addEventListener('click',async()=>{
  query.blur();
  options.hidden=true;
  options.open=false;
  clearLayout();
  const current=++requestId;selected=null;available=[];checkin.disabled=true;tees.disabled=true;start.disabled=true;
  tees.replaceChildren(new Option('Select a course first',''));
  teeChoices.replaceChildren();
  results.textContent='Consulting the course register…';
  try{
   const list=await searchOpenGolfCourses(query.value);
   if(current!==requestId)return;
   results.replaceChildren();
   teeChoices.replaceChildren();
   if(!list.length){results.textContent='No courses found. Try another name, or enter the clubhouse without checking in.';return;}
   for(const course of list){
    const item=doc.createElement('button');item.type='button';item.className='secondary';
    item.textContent=course.name+' · '+course.region;
    item.addEventListener('click',async()=>{
     clearLayout();
     const turn=++requestId;selected=null;checkin.disabled=true;tees.disabled=true;start.disabled=true;teeChoices.replaceChildren();
     results.textContent='Checking the available tees…';
     try{
      const entries=await loadOpenGolfTees(course);
      if(turn!==requestId)return;
      if(!entries.length){results.textContent='No verified tees available for this course yet. Try another course or enter without checking in.';return;}
      selected=entries[0].course;available=entries[0].tees;
      const selectionTitle=doc.createElement('strong');
      selectionTitle.textContent=selected.name;
      results.replaceChildren(selectionTitle);
      tees.replaceChildren(new Option('Select your tees',''),...available.map((t,i)=>new Option(t.name+' · '+t.totalYards+' yards',String(i))));
      teeChoices.replaceChildren(...available.map((tee,index)=>{
       const choice=doc.createElement('button');
       choice.type='button';
       choice.textContent=tees.options[index+1].textContent;
       choice.dataset.teeChoice=String(index);
       choice.setAttribute('aria-pressed','false');
       choice.addEventListener('click',()=>{
        tees.value=String(index);
        tees.dispatchEvent(new Event('change',{bubbles:true}));
       });
       return choice;
      }));
      tees.hidden=true;
      dialog.querySelector('[for="dcc-starter-tees"]').hidden=true;
      const order=roundHoleOrder({count:selected.holeCount??18});
      start.replaceChildren(...order.map(hole=>new Option('Hole '+hole,String(hole))));
      start.disabled=false;
      tees.disabled=false;
      options.hidden=false;
     }catch{if(turn===requestId)results.textContent='Could not retrieve tee details. You can enter without checking in.';}
    });
    results.append(item);
   }
  }catch{if(current===requestId)results.textContent='Course register unavailable. Enter the clubhouse and try again later.';}
 });
 tees.addEventListener('change',()=>{
  checkin.disabled=!selected||!available[Number(tees.value)]||tees.value==='';
  for(const choice of teeChoices.children)choice.setAttribute('aria-pressed',String(choice.dataset.teeChoice===tees.value));
  refreshLayout();
 });
 start.addEventListener('change',refreshLayout);
 dialog.addEventListener('close',clearLayout);
 checkin.addEventListener('click',()=>{
  const tee=available[Number(tees.value)];
  if(!selected||!tee||tees.value==='')return;
  const previous=readActiveRound(storage);
  if(previous){
   const existing=readSoloCard(storage);
   const haveScores=!!existing?.scores.some(Number.isInteger);
   const explanation=haveScores?'Your current solo scorecard will be archived before starting this round. Continue?':'Start a new round and replace your existing course check-in?';
   if(!confirm(explanation))return;
   const result=archiveAndClearSoloRound(storage);
   if(!result.ok){results.textContent='Could not safely archive the current round. Your scores were retained.';return;}
  }
  chooseCaddy();
  const holeNumber=Number(start.value);
  if(saveActiveRound(storage,{course:selected,tee,holeNumber})){
   doc.dispatchEvent(new CustomEvent('dcc:course-selected',{detail:{course:selected,tee,holeNumber}}));
   dialog.close();
   // Check-in never waits on the network; verified hole data arrives separately.
   getRoundEnvironment({storage}).then(context=>{if(context.state!=='selection-changed')doc.dispatchEvent(new CustomEvent('dcc:round-environment',{detail:context}));}).catch(()=>{});
  }else results.textContent='This browser could not remember your selection. You can still enter without checking in.';
 });
 button.addEventListener('click',()=>{
  syncCaddy();
  let names=[];
  try{
   const archive=JSON.parse(storage.getItem(SOLO_ARCHIVE_KEY)||'[]');
   if(Array.isArray(archive))names=[...new Set(archive.filter(row=>row.card?.scores?.some(Number.isInteger))
    .map(row=>row.selection?.course?.name).filter(name=>typeof name==='string'&&name.trim()))].slice(0,3);
  }catch{/* Older or unreadable archives leave search available. */}
  recent.replaceChildren(...names.map(name=>{
   const shortcut=doc.createElement('button');
   shortcut.type='button';shortcut.textContent=name;
   shortcut.addEventListener('click',()=>{query.value=name;search.click();});
   return shortcut;
  }));
  recent.hidden=!names.length;
  const active=readActiveRound(storage);
  dialog.querySelector('#dcc-starter-current').textContent=active?`Checked in: ${active.selection.course.name} · ${active.selection.tee.name} · Hole ${active.selection.holeNumber}`:'No course checked in yet.';
  if(!dialog.open)dialog.showModal();
  refreshLayout();
 });
 doc.addEventListener('dcc:request-new-round',()=>{
  const active=readActiveRound(storage);
  if(!active)return;
  const existing=readSoloCard(storage);
  const haveScores=!!existing?.scores.some(Number.isInteger);
  if(!confirm(haveScores?'Archive your current solo scorecard and choose a new course?':'Clear your current check-in and choose a new course?'))return;
  const result=archiveAndClearSoloRound(storage);
  if(!result.ok){results.textContent='Could not safely archive your round. Nothing was intentionally discarded.';return;}
  // Invalidate any previous course/tee requests so a late response cannot restore a stale selection.
  ++requestId;selected=null;available=[];query.value='';checkin.disabled=true;tees.disabled=true;start.disabled=true;tees.replaceChildren(new Option('Select a course first',''));
  teeChoices.replaceChildren();
  results.textContent='Round archived. Search for a new course to check in.';
  dialog.querySelector('#dcc-starter-current').textContent='No course checked in yet.';
  doc.dispatchEvent(new CustomEvent('dcc:course-cleared'));
  if(!dialog.open)dialog.showModal();
 });
 dialog.querySelector('#dcc-starter-later').addEventListener('click',()=>{try{sessionStorage.setItem('dcc_starter_skipped_session_v1','1');}catch{}dialog.close();});
 dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close();});
 // Keep course changes with the Caddy's course report, not as a large
 // masthead button above the country-club branding. The scorecard's
 // Change Course / New Round action remains available independently.
 const heading=doc.querySelector('.ai-card[data-tab="play"] .dcc-caddy-heading');
 const reportActions=doc.getElementById('dcc-caddy-conditions-actions');
 const fallback=doc.querySelector('.ai-card[data-tab="play"]')||doc.querySelector('[data-tab="play"]')||doc.body;
 button.textContent='CHANGE COURSE';
 button.setAttribute('aria-label','Open the Starter’s Desk to choose or change course and tees');
 if(heading){
  const actions=doc.createElement('div');actions.id='dcc-round-switches';
  actions.style.cssText='display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;margin:12px 0 6px';
  button.style.cssText='width:100%;min-width:0;min-height:44px;white-space:normal';
  const changeCaddy=doc.createElement('button');changeCaddy.id='dcc-change-caddy';changeCaddy.type='button';
  changeCaddy.textContent='CHANGE CADDY';
  changeCaddy.style.cssText='width:100%;min-width:0;min-height:44px;border:1px solid #b79c62;background:#173528;color:#f3e9d3;border-radius:12px;padding:10px;font:700 12px system-ui;cursor:pointer';
  changeCaddy.addEventListener('click',()=>{button.click();caddyPicker.focus();});
  actions.append(button,changeCaddy);heading.append(actions);
 }else (reportActions||fallback).append(button);
 doc.body.append(dialog);
 // First visit: offer the course register once per browser tab, without
 // blocking the clubhouse on repeat opens when a user chose to skip.
 try{
  const destination=new URLSearchParams(doc.defaultView?.location.search).get('signature');
  if(!['ticket','trip','room','ledger','grounds','ghost','bag-tools','account','more'].includes(destination)&&!invitationFrom(doc.defaultView?.location.href)&&!readActiveRound(storage)&&!loadTour(storage).events.length&&sessionStorage.getItem('dcc_starter_skipped_session_v1')!=='1'){
   setTimeout(()=>{if(!dialog.open)button.click();},0);
  }
 }catch{/* Session storage can be disabled; manual entry remains available. */}
 return {open:()=>button.click(),clear:()=>clearActiveRound(storage)};
}
