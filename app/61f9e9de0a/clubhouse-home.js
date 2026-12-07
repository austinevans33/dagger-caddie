import {readSoloCard,summarizeSoloCard} from './solo-scorecard.js';
import {readChampionships} from './trip-championship.js';
import {mountTripChampionship} from './trip-championship-ui.js';
/* Dagger Clubhouse: navigation facade only. Do not own scoring, bets or round state. */
import {readYardageHole} from './yardage-navigation.js';
import {founderCatalogRecords,founderTeesForCourse} from './founders-verified-scorecards.js';
import {saveActiveRound,readActiveRound} from './starters-desk-session.js';
(function(){
'use strict';
function openTab(id){
 const tab=document.getElementById('tab-'+id);
 if(tab)tab.click();
}
function selectedHole(){return readYardageHole({session:sessionStorage,local:localStorage})}
function openScorecard(){
 // One shared scorecard. Never create a second scoring state.
 const launch=document.getElementById('dcc-paper-launch');
 if(launch&&!launch.hidden){launch.click();return}
 const dialog=document.getElementById('dcc-paper-dialog');
 if(dialog&&document.getElementById('dcc-solo-scorecard')?.hidden===false){if(!dialog.open)dialog.showModal();return}
 // No active checked-in round: begin with the existing Starter's Desk.
 const starter=document.getElementById('dcc-starter-open');
 if(starter){starter.click();return}
 const tab=document.getElementById('tab-play');if(tab)tab.click();
}
function mount(){
 if(document.getElementById('dccClubhouseHome'))return;
 const caddy=document.querySelector('section.caddie-roster[data-tab="play"]');
 if(!caddy||!caddy.parentNode)return;
 const section=document.createElement('section');
 section.id='dccClubhouseHome';
 section.className='dcc-home';
 section.dataset.tab='play';
 section.setAttribute('aria-label','Dagger Country Club Clubhouse shortcuts');
 section.classList.add('dcc-performance');
 const arrow='<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M3 12h17m-6-6 6 6-6 6"/></svg>';
 section.innerHTML=`
 <header class="dcc-home-header"><h2>Clubhouse</h2></header>
 <div class="dcc-performance-metrics">
  <button id="dccPerformanceIndex" type="button" data-dcc-go="handicap"><strong>—</strong><span>Handicap index</span></button>
  <div><strong id="dccPerformanceProgress">—</strong><span>Holes scored</span></div>
 </div>
 <section class="dcc-current-round" aria-label="Your round">
  <div class="dcc-performance-round-context"><div><span id="dccPerformanceRoundLabel">On the course</span><h3 id="dccPerformanceCourse">Start a round</h3></div><span id="dccHomeHole" hidden></span></div>
  <button class="dcc-home-score" id="dccHomeScorecard" type="button" data-dcc-go="score"><strong>Play Golf</strong>${arrow}</button>
  <p id="dccHomeScoreStatus"></p>
  <a class="dcc-home-feature" id="dccHomeYardage" href="yardage-preview.html?hole=1">Yardage Book ${arrow}</a>
 </section>
 <a class="dcc-performance-lab-link" href="./app/61f9e9de0a/performance-lab.html">Performance Lab ${arrow}</a>
 <p id="dccHomeUpcoming" hidden></p>
 <div id="dccPerformanceTripAnchor" hidden></div>
 <details class="dcc-performance-tools">
  <summary>Club services</summary>
  <div>
   <button type="button" data-dcc-go="games">Games</button>
   <button type="button" data-dcc-go="ghost">House Ghost</button>
   <button type="button" data-dcc-go="ticket">Ticket Window</button>
   <button type="button" data-dcc-go="ledger">Ledger</button>
   <button type="button" data-dcc-go="money">Live Money Room</button>
   <button type="button" data-dcc-go="course">Change course</button>
  </div>
 </details>
 <dialog id="dccHomeHandicapDialog" aria-label="Edit Handicap Index" style="width:min(90vw,400px);max-height:80dvh;overflow:auto;position:relative;padding:24px 20px;border:2px solid #b79c62;border-radius:18px;background:#f3ead7;color:#163b2c">
  <button type="button" id="dccHomeHandicapClose" aria-label="Close handicap editor" style="position:absolute;top:10px;right:10px;width:44px;height:44px;min-height:44px;min-width:44px;max-width:44px;margin:0;padding:0;border:1px solid #b79c62;border-radius:50%;background:#e8dcc2;color:#163b2c;font:normal 26px/1 Georgia,serif;box-shadow:none;-webkit-appearance:none">×</button>
  <h3 style="font:700 27px Georgia,serif;margin:8px 46px 12px 0">Handicap Index</h3>
  <p style="font:14px/1.5 system-ui">Enter your current Handicap Index. Plus handicaps use a negative number.</p>
  <label for="dccHomeHandicapInput" style="display:block;margin:16px 0 6px">Your index</label>
  <input id="dccHomeHandicapInput" type="number" inputmode="decimal" min="-10" max="54" step="0.1" placeholder="e.g. 9.1" style="display:block;width:100%;min-height:48px;font-size:20px">
  <p id="dccHomeHandicapStatus" role="status" aria-live="polite" style="font:13px/1.5 system-ui;min-height:24px"></p>
  <button type="button" id="dccHomeHandicapSave" style="width:100%;min-height:48px;border:1px solid #a78a4f;border-radius:10px;background:#d2ac6d;color:#163b2c;font-weight:700">Save Handicap</button>
 </dialog>
 <dialog id="dccHomeCourseDialog" aria-label="Choose course and tees" style="width:min(92vw,440px);max-height:82dvh;overflow:auto;border:2px solid #b79c62;border-radius:18px;background:#f3ead7;color:#163b2c;padding:20px;position:relative">
  <form method="dialog" style="display:contents"><button type="submit" aria-label="Close Starter’s Desk" style="position:absolute;top:12px;right:12px;display:grid;place-items:center;width:44px;height:44px;min-width:44px;min-height:44px;max-width:44px;padding:0;margin:0;border:1px solid #b79c62;border-radius:50%;background:#e8dcc2;color:#163b2c;font:normal 26px/1 Georgia,serif;box-shadow:none;appearance:none;-webkit-appearance:none">×</button></form>
  <h3 style="font:700 25px Georgia,serif;margin:4px 0 12px">Starter’s Desk</h3>
  <p style="font:13px system-ui">Search published course scorecards. Choosing a new course updates the Yardage Book selection; it does not delete your saved scores.</p>
  <label for="dccHomeCourseSearch">Find a course</label><input id="dccHomeCourseSearch" type="search" autocomplete="off" placeholder="e.g. Kings Grant" style="width:100%;min-height:44px">
  <label for="dccHomeCourseSelect">Course</label><select id="dccHomeCourseSelect" style="width:100%;min-height:44px"></select>
  <label for="dccHomeTeeSelect">Tees</label><select id="dccHomeTeeSelect" style="width:100%;min-height:44px"></select>
  <p id="dccHomeCourseStatus" role="status" style="font:13px system-ui"></p>
  <button id="dccHomeCourseConfirm" type="button" style="width:100%;min-height:48px;background:#d2ac6d;color:#153729;border:1px solid #aa8855;border-radius:10px;font-weight:700">Use This Course</button>
 </dialog>

`;
 caddy.parentNode.insertBefore(section,caddy);
 mountTripChampionship({doc:document,storage:localStorage,target:section.querySelector('#dccPerformanceTripAnchor')});
 // A real source-backed course/tee picker. Never fabricate course identities.
 const search=section.querySelector('#dccHomeCourseSearch');
 const courses=section.querySelector('#dccHomeCourseSelect');
 const tees=section.querySelector('#dccHomeTeeSelect');
 const status=section.querySelector('#dccHomeCourseStatus');
 const confirm=section.querySelector('#dccHomeCourseConfirm');
 let records=[];
 function renderTees(){
  const course=courses.value!==''?records[Number(courses.value)]:null;
  const available=course?founderTeesForCourse(course):[];
  tees.replaceChildren(...available.map((tee,i)=>{const option=document.createElement('option');option.value=String(i);option.textContent=tee.name+' · '+tee.totalYards+' yards';return option}));
  confirm.disabled=!available.length;
  status.textContent=course?course.name+' · '+course.region:'Type at least two letters to find a published course';
 }
 search.addEventListener('input',()=>{
  records=founderCatalogRecords(search.value).slice(0,100);
  courses.replaceChildren(...records.map((course,i)=>{const option=document.createElement('option');option.value=String(i);option.textContent=course.name+' · '+course.region;return option}));
  renderTees();
 });
 courses.addEventListener('change',renderTees);
 confirm.addEventListener('click',()=>{
  const course=courses.value!==''?records[Number(courses.value)]:null;
  const tee=course&&tees.value!==''?founderTeesForCourse(course)[Number(tees.value)]:null;
  if(!course||!tee)return;
  const previous=readActiveRound(localStorage)?.selection;
  if(previous&&(previous.course.providerCourseId!==course.providerCourseId||previous.tee.providerTeeId!==tee.providerTeeId)){
   if(!window.confirm('Switch Yardage Book course and tee? Saved scores stay intact, but the active course context will change.'))return;
  }
  if(!saveActiveRound(localStorage,{course,tee,holeNumber:1})){status.textContent='Could not save course selection on this device';return}
  document.dispatchEvent(new CustomEvent('dcc:course-selected',{detail:{course,tee}}));
  section.querySelector('#dccHomeCourseDialog').close();
  status.textContent='Course selected';
  section.querySelector('#dccHomeHole').textContent='HOLE 1';
 });

 // Retain the entire original header, saved state, and caddy infrastructure.
 // Expose only the approved Clubhouse doors in the home tab.
 document.body.classList.add('dcc-performance-shell','dcc-clubhouse-focus');
 // An explicit Ask Your Caddy action from the Yardage Book may reveal its
 // existing editable composer; never let a hidden question appear "lost".
 if(document.getElementById('dccYardageCaddyArrival')||document.getElementById('aiInput')?.dataset.yardageDraftContext){
  document.body.classList.remove('dcc-clubhouse-focus');
 }
 const nav=document.getElementById('tab-play');
 if(nav){
  nav.setAttribute('aria-label','The Clubhouse');
  nav.title='The Clubhouse';
  const title=nav.querySelector('.dcc-tab-title');
  if(title)title.textContent='The Clubhouse';
  nav.addEventListener('click',()=>document.body.classList.add('dcc-clubhouse-focus'));
 }
 document.getElementById('dccLedgerArchive')?.addEventListener('click',()=>{
  openTab('games');
  const archive=document.getElementById('dccSavedGamesPanel');
  if(!archive)return;
  archive.open=true;
  archive.scrollIntoView({block:'start'});
  archive.querySelector('summary')?.focus({preventScroll:true});
 });
 function syncHole(){const hole=selectedHole();const label=document.getElementById('dccHomeHole');const link=document.getElementById('dccHomeYardage');if(label)label.textContent='HOLE '+hole;if(link)link.href='yardage-preview.html?hole='+hole}
 syncHole();
 section.addEventListener('click',function(e){
  const button=e.target.closest('[data-dcc-go]');
  if(!button)return;
  const target=button.dataset.dccGo;
  if(target==='score')openScorecard();
  else if(target==='games'){openTab('games');document.getElementById('gamesMenu')?.scrollIntoView({block:'start'})}
  else if(target==='ghost'){
   openTab('games');
   const ghost=document.getElementById('dccR91SoloPanel');
   if(ghost){ghost.open=true;ghost.scrollIntoView({block:'start'});}
  }
  else if(target==='handicap'){openHandicapPopup()}
  else if(target==='course'){
   const dialog=document.getElementById('dccHomeCourseDialog');
   if(dialog&&!dialog.open)dialog.showModal();
   document.getElementById('dccHomeCourseSearch')?.focus();
  }
  else if(target==='ledger'){openTab('bets')}
  else if(target==='ticket'){openTab('bets');document.getElementById('dccPropBets')?.scrollIntoView({block:'start'})}
  else if(target==='money'){openTab('bets');document.querySelector('#moneyRoomSection [data-r62-open="roomSetup"]')?.click();document.getElementById('moneyRoomSection')?.scrollIntoView({block:'start'})}
  else if(target==='caddy'){caddy.scrollIntoView({block:'start',behavior:'instant'})}
  else if(target==='bag'||target==='settings'){openTab(target)}
 });
 // Direct popup; the existing Firebase Golfer Memory editor remains the only writer.
 const handicapDialog=section.querySelector('#dccHomeHandicapDialog');
 const handicapInput=section.querySelector('#dccHomeHandicapInput');
 const handicapStatus=section.querySelector('#dccHomeHandicapStatus');
 const handicapSave=section.querySelector('#dccHomeHandicapSave');
 function openHandicapPopup(){
  const source=document.getElementById('golferHandicap');
  handicapInput.value=source?.value||'';
  handicapSave.disabled=!source||source.disabled;
  handicapStatus.textContent=!source?'Golfer Memory is not available. Try reopening Dagger.':source.disabled?'Sign in to your permanent Golfer Account to edit your index.':'Your index is saved to your existing Golfer Memory.';
  if(!handicapDialog.open)handicapDialog.showModal();
 }
 section.querySelector('#dccHomeHandicapClose').addEventListener('click',()=>handicapDialog.close());
 handicapSave.addEventListener('click',()=>{
  const source=document.getElementById('golferHandicap');
  const originalSave=document.getElementById('saveGolferProfile');
  const raw=handicapInput.value.trim();const value=Number(raw);
  if(!source||!originalSave||source.disabled||originalSave.disabled){handicapStatus.textContent='Golfer Memory is not ready. Sign in to your Golfer Account.';return}
  if(!raw||!Number.isFinite(value)||value< -10||value>54||Math.round(value*10)!==value*10){handicapStatus.textContent='Enter an index from -10.0 to 54.0, in tenths.';return}
  source.value=raw;
  source.dispatchEvent(new Event('input',{bubbles:true}));
  originalSave.click();
  handicapStatus.textContent='Saving to Golfer Memory…';
  handicapSave.disabled=true;
  const realStatus=document.getElementById('golferProfileStatus');
  if(!realStatus){handicapSave.disabled=false;handicapStatus.textContent='Save status unavailable.';return}
  const observer=new MutationObserver(()=>{
   const message=realStatus.textContent||'';
   if(/Handicap Index saved to Golfer Memory!/i.test(message)){
    observer.disconnect();handicapSave.disabled=false;handicapDialog.close();
    const header=document.getElementById('dccR106Handicap');if(header)header.textContent='HCP '+value.toFixed(1);
   }else if(/Could not save:|Please sign in|Enter a valid Handicap/i.test(message)){
    observer.disconnect();handicapSave.disabled=false;handicapStatus.textContent=message;
   }
  });
  observer.observe(realStatus,{childList:true,characterData:true,subtree:true});
 });
 // Intercept the legacy banner click before its incorrect Settings navigation.
 document.addEventListener('click',event=>{
  if(event.target.closest('#dccR106Handicap')){event.preventDefault();event.stopImmediatePropagation();openHandicapPopup()}
 },true);
 // Remove the nonfunctional R78 Equipment Tools disclosure without losing its contents.
 // Preserve the original nodes, IDs, input values, and event listeners.
 const equipmentDrawer=document.getElementById('dccR78EquipmentTools');
 if(equipmentDrawer){
  for(const child of Array.from(equipmentDrawer.children)){
   if(child.tagName==='SUMMARY'){child.remove();continue}
   if(child.tagName==='SECTION')child.dataset.tab='bag';
   equipmentDrawer.before(child);
  }
  equipmentDrawer.remove();
 }
 // Existing navigation handlers remain intact; these two doors are simply off the bottom bar.
 for(const tabName of ['bag','settings']){
  const sections=Array.from(document.querySelectorAll('[data-tab="'+tabName+'"]')).filter(el=>el.tagName==='SECTION');
  const first=sections[0];
  if(!first||document.getElementById('dccReturnFrom'+tabName))continue;
  const button=document.createElement('button');button.type='button';
  button.id='dccReturnFrom'+tabName;button.className='dcc-home-return';
  button.textContent='← Back to The Clubhouse';
  button.addEventListener('click',()=>openTab('play'));
  first.insertBefore(button,first.firstChild);
 }
 section.querySelector('#dccHomeYardage').addEventListener('click',syncHole);
 // Keep the House Ghost's real character picker in The Grounds as the source
 // of truth for the cinematic preview. Never modify a wager or match score.
 const ghostTier=document.getElementById('dccGhostTier');
 if(ghostTier){
  const saveGhostTier=()=>{try{sessionStorage.setItem('dccGhostPreviewTier',ghostTier.value)}catch{}};
  saveGhostTier();
  ghostTier.addEventListener('change',saveGhostTier);
 }
 const icons={
  play:'M3 10l9-7 9 7v10H3z M9 20v-6h6v6',
  games:'M7 21V3l11 3-11 4 M4 21h6',
  bets:'M3 6h18v12H3z M14 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0'
 };
 for(const [id,path] of Object.entries(icons)){
  const item=document.querySelector('#tab-'+id+' .nav-ico');
  if(item)item.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><path d="'+path+'"/></svg>';
 }
 const index=section.querySelector('#dccPerformanceIndex strong');
 const indexSource=document.getElementById('dccR106Handicap');
 function refreshIndex(){index.textContent=indexSource?.textContent.trim().replace(/^HCP\s*/i,'')||'—';}
 if(indexSource)new MutationObserver(refreshIndex).observe(indexSource,{childList:true,characterData:true,subtree:true});
 refreshIndex();
 const roundStatus=section.querySelector('#dccHomeScoreStatus');
 const roundTitle=section.querySelector('#dccHomeScorecard strong');
 const upcoming=section.querySelector('#dccHomeUpcoming');
 function refreshClubhouse(){
  syncHole();
  const active=readActiveRound(localStorage);
  const selection=active?.selection;
  const card=readSoloCard(localStorage);
  const identity=selection?selection.course.providerCourseId+'|'+selection.tee.providerTeeId+'|'+active.selectedAt:null;
  const progress=card&&card.identity===identity?summarizeSoloCard(card):null;
  const earned=progress&&progress.count>0;
  roundTitle.textContent=selection?(progress?.complete?'View scorecard':earned?'Resume round':'Open scorecard'):'Play Golf';
  section.querySelector('#dccPerformanceCourse').textContent=selection?.course.name??'Start a round';
  section.querySelector('#dccPerformanceRoundLabel').textContent=selection?(progress?.complete?'Round complete':'Current round'):'On the course';
  section.querySelector('#dccPerformanceProgress').textContent=progress?progress.count+'/'+progress.length:'—';
  roundStatus.textContent=selection?selection.tee.name+' tees · Hole '+(progress?card.hole:selectedHole()):'Choose your course and tees';
  section.querySelector('#dccHomeYardage').hidden=!selection;
  try{
   const today=new Date().toLocaleDateString('sv-SE');
   const next=readChampionships(localStorage).filter(trip=>!trip.archived).flatMap(trip=>
    trip.rounds.filter(round=>round.date>=today).map(round=>({name:trip.name,date:round.date})))
    .sort((a,b)=>a.date.localeCompare(b.date))[0];
   upcoming.hidden=!next;
   upcoming.textContent=next?'Upcoming · '+next.name+' · '+next.date:'';
  }catch{upcoming.hidden=true;}
 }
 refreshClubhouse();
 for(const event of ['dcc:solo-hole-change','dcc:course-selected','dcc:course-cleared'])
  document.addEventListener(event,refreshClubhouse);
 document.getElementById('tab-play')?.addEventListener('click',refreshClubhouse);
 window.addEventListener('pageshow',refreshClubhouse);

}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})();