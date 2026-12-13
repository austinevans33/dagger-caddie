import {loadTour} from './tour-career.js';
import {careerSimulatorHandicap,formatSimulatorHandicap} from './simulator-handicap.js';
import {clubhouseTour} from './tour-universe.js';
import {findEquipmentClub,illustrateClubSelect,readEquipmentBag} from './equipment-collection.js';
import {applySignature,signatureDock,clubhouseIcon,mountSignatureHeader,signatureHero} from './signature-system.js?v=visual-shell-3';
import {SOLO_ARCHIVE_KEY} from './solo-round-reset.js';
import {ghostEngraving,GHOST_TIER_NAMES} from './dagger-engravings.js';
import {ghostRivalries} from './ghost-partial-archive.js';
import {readSoloCard,summarizeSoloCard} from './solo-scorecard.js';
import {readChampionships} from './trip-championship.js';
import {mountTripChampionship} from './trip-championship-ui.js?v=visual-shell-1';
/* Dagger Clubhouse: navigation facade only. Do not own scoring, bets or round state. */
import {readYardageHole} from './yardage-navigation.js';
import {readActiveRound} from './starters-desk-session.js';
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
 section.classList.add('signature-home');
 const signatureStyles = applySignature(document);
 const style = document.createElement('link');
 style.rel = 'stylesheet';
 style.href = new URL('./signature-clubhouse.css?v=visual-shell-1', import.meta.url).href;
 document.head.append(style);
 const arrow='<span class="signature-arrow" aria-hidden="true">›</span>';
 section.innerHTML=`
 <header class="signature-hero">
  <span class="signature-eyebrow">The Clubhouse</span>
  <h1 id="signatureWelcome">Welcome to Dagger</h1>
  <div class="signature-stats">
   <button id="dccPerformanceIndex" class="signature-stat" type="button" data-dcc-go="handicap" aria-label="Edit Handicap Index"><span class="signature-eyebrow">Outdoor HCP</span><strong>—</strong></button>
   <a class="signature-stat" href="club-record.html#stats" aria-label="Simulator handicap details"><span class="signature-eyebrow">Sim HCP</span><strong id="signatureSimIndex">—</strong></a>
   <div class="signature-stat"><span class="signature-eyebrow" title="Average of up to five recent 18-hole scores">Recent (5)</span><strong id="signatureRecent">—</strong></div>
   <div class="signature-stat"><span class="signature-eyebrow" title="Best saved 18-hole score">Best</span><strong id="signatureBest">—</strong></div>
  </div>
 </header>
 <a class="signature-feature signature-tour-entry" href="./tour.html">
  <span class="signature-eyebrow">The Dagger Tour</span>
  <strong class="signature-card-title" id="signatureTourChampionship"></strong>
  <span class="signature-sub" id="signatureTourSeason"></span>
  <span class="signature-sub" id="signatureTourGazette"></span>
  <span id="signatureTourAction"></span>
 </a>
 <button class="signature-resume" id="dccHomeScorecard" type="button" data-dcc-go="score">
  <span class="signature-play" aria-hidden="true">▷</span>
  <span class="signature-card-copy"><span class="signature-eyebrow" id="dccPerformanceCourse"></span>
   <strong class="signature-card-title">Play Golf</strong><span class="signature-sub" id="dccHomeScoreStatus"></span></span>${arrow}
 </button>
 <span id="dccHomeHole" hidden></span><span id="dccPerformanceProgress" hidden></span>
 <div class="signature-quick" aria-label="Quick actions">
  <button type="button" data-dcc-go="caddy">${clubhouseIcon('caddy')}<span>Caddy</span></button>
  <a href="./app/61f9e9de0a/performance-lab.html" aria-label="Performance Lab">${clubhouseIcon('lab')}<span>The Lab</span></a>
  <button type="button" data-dcc-go="quick-games">${clubhouseIcon('trip')}<span>The Grounds</span></button>
  <button type="button" data-dcc-go="quick-money">${clubhouseIcon('money')}<span>Money Room</span></button>
 </div>
 <div class="signature-sectionhead"><span class="signature-eyebrow">Up next</span>
  <button type="button" data-dcc-go="trip">View All →</button></div>
 <div id="dccPerformanceTripAnchor" hidden></div>
 <div class="signature-sectionhead"><span class="signature-eyebrow">Rivalry</span></div>
 <button id="signatureRivalry" class="signature-feature signature-rival" type="button" data-dcc-go="ghost">
  <span class="signature-art" aria-hidden="true"></span>
  <span class="signature-card-copy"><strong id="signatureOpponent" class="signature-card-title">House Ghost</strong>
   <span class="signature-sub" id="signatureRivalLabel">Start a rivalry</span><span id="signatureRecord" hidden></span></span>
  <span class="signature-rematch" id="signatureRivalCourse" hidden><small>REMATCH</small><span></span></span>${arrow}
 </button>
 <dialog class="signature-services" aria-labelledby="signature-services-title">
  <header><h2 id="signature-services-title">Club Services</h2>
   <button type="button" class="signature-services-close" aria-label="Close Club Services">×</button></header>
  <div>
   <h3>On the course</h3>
   <a id="dccHomeYardage" href="yardage-preview.html?hole=1">Yardage Book</a>
   <button type="button" data-dcc-go="course">Starter’s Desk</button>
   <h3>Competition</h3>
   <button type="button" data-dcc-go="trip">The Invitational</button>
   <button type="button" data-dcc-go="games">The Grounds</button>
   <button type="button" data-dcc-go="ghost">House Ghost</button>
   <button type="button" data-dcc-go="ticket">Ticket Window</button>
   <button type="button" data-dcc-go="ledger">Ledger</button>
   <button type="button" data-dcc-go="money">Money Room</button>
   <h3>Membership</h3>
   <button type="button" data-dcc-go="account">Member Account</button>
   <a href="club-record.html">Club Record</a>
   <a href="./app/61f9e9de0a/performance-lab.html?view=equipment">Lab Equipment</a>
  </div>
 </dialog>
 <dialog id="dccHomeHandicapDialog" aria-label="Edit Handicap Index" style="width:min(90vw,400px);max-height:80dvh;overflow:auto;position:relative;padding:24px 20px;border:2px solid #b79c62;border-radius:18px;background:#f3ead7;color:#163b2c">
  <button type="button" id="dccHomeHandicapClose" aria-label="Close handicap editor" style="position:absolute;top:10px;right:10px;width:44px;height:44px;min-height:44px;min-width:44px;max-width:44px;margin:0;padding:0;border:1px solid #b79c62;border-radius:50%;background:#e8dcc2;color:#163b2c;font:normal 26px/1 Georgia,serif;box-shadow:none;-webkit-appearance:none">×</button>
  <h3 style="font:700 27px Georgia,serif;margin:8px 46px 12px 0">Handicap Index</h3>
  <p style="font:14px/1.5 system-ui">Enter your current Handicap Index. Plus handicaps use a negative number.</p>
  <label for="dccHomeHandicapInput" style="display:block;margin:16px 0 6px">Your index</label>
  <input id="dccHomeHandicapInput" type="number" inputmode="decimal" min="-10" max="54" step="0.1" placeholder="e.g. 9.1" style="display:block;width:100%;min-height:48px;font-size:20px">
  <p id="dccHomeHandicapStatus" role="status" aria-live="polite" style="font:13px/1.5 system-ui;min-height:24px"></p>
  <button type="button" id="dccHomeHandicapSave" style="width:100%;min-height:48px;border:1px solid #a78a4f;border-radius:10px;background:#d2ac6d;color:#163b2c;font-weight:700">Save Handicap</button>
 </dialog>

`;
 caddy.parentNode.insertBefore(section,caddy);
 mountTripChampionship({doc:document,storage:localStorage,target:section.querySelector('#dccPerformanceTripAnchor')});
 const tripOpen=section.querySelector('#dcc-trip-open');
 tripOpen.setAttribute('aria-label','The Invitational');
 tripOpen.className='signature-feature signature-trip';
 tripOpen.innerHTML=`<span class="signature-art" aria-hidden="true"></span><span class="signature-card-copy">
  <span class="signature-eyebrow">The Invitational</span><strong id="dccHomeUpcoming" class="signature-card-title"></strong>
  <span class="signature-sub" id="signatureTripDetails"></span></span>${arrow}`;
 // Keep the existing account control and its listeners.
 // Expose only the approved Clubhouse doors in the home tab.
 document.body.classList.add('dcc-performance-shell','dcc-clubhouse-focus','dcc-signature-shell');
 const mast=document.querySelector('header.mast');
 if(mast){
  const seal=document.createElement('img');
  seal.className='signature-seal';
  seal.src='dcc-approved-seal.png';seal.alt='Dagger Country Club circular seal';
  mast.prepend(seal);
  mountSignatureHeader(mast,{account:document.getElementById('dccR62Account')});
 }
 document.addEventListener('toggle',event=>{
  const outer=event.target;
  if(!outer.matches?.('#dccR86Clubhouse > .dcc-r86-drawer[open]'))return;
  const tools=outer.querySelector(':scope > details:is(#dccR79ClubTools,.dcc-r65-drawer)');
  if(tools)tools.open=true;
 },true);
 const services=section.querySelector('.signature-services');
 document.body.append(services);
 services.querySelector('.signature-services-close').onclick=()=>services.close();
 services.addEventListener('click',event=>{if(event.target===services)services.close();});
 const playMenu=document.createElement('dialog');
 playMenu.className='signature-services';
 playMenu.setAttribute('aria-labelledby','signature-play-title');
 playMenu.innerHTML=`<header><h2 id="signature-play-title">Play</h2>
  <button type="button" class="signature-services-close" aria-label="Close Play">×</button></header>
  <div class="signature-service-grid">
   <button type="button" data-outdoor>Outdoor Round</button>
   <a href="./tour.html?mode=simulator">Simulator Round</a>
   <a href="./tour.html">Tour Championship</a>
  </div>`;
 document.body.append(playMenu);
 playMenu.querySelector('.signature-services-close').onclick=()=>playMenu.close();
 playMenu.querySelector('[data-outdoor]').onclick=()=>{playMenu.close();openScorecard();};
 playMenu.addEventListener('click',event=>{if(event.target===playMenu)playMenu.close();});
 const actions={
  clubhouse:()=>{openTab('play');window.scrollTo(0,0);},
  play:()=>{if(!playMenu.open)playMenu.showModal();},
  trip:()=>tripOpen.click(),
  more:()=>{if(!services.open)services.showModal();}
 };
 const dock=signatureDock(document,{current:'clubhouse',actions,icon:clubhouseIcon,labLabel:'The Lab'});
 dock.classList.add('signature-clubhouse-dock');
 document.body.append(dock);
 const syncDock=()=>{
  const active=document.body.dataset.activeTab;
  const selected=services.open?4:active==='play'?(document.body.classList.contains('dcc-clubhouse-focus')?0:1):4;
  for(const [index,control] of [...dock.children].entries()){
   if(index===selected)control.setAttribute('aria-current','page');
   else control.removeAttribute('aria-current');
  }
 };
 new MutationObserver(syncDock).observe(document.body,{attributes:true,attributeFilter:['class','data-active-tab']});
 services.addEventListener('toggle',syncDock);
 syncDock();
 const requested=new URLSearchParams(location.search).get('signature');
 const account = document.createElement('button');
 account.type = 'button';
 account.textContent = 'Account';
 account.className = 'signature-hero-account';
 account.addEventListener('click', () => document.getElementById('dccR62Account')?.click());
 const hero = signatureHero(document, {
  title:'Live Round', art:'./live-round-art/landscape.webp', account
 });
 mast?.after(hero);
 const destinations = {
  games:['The Grounds', './signature-fairway-640.webp'],
  bets:['The Ledger', './signature-money-clubhouse.webp'],
  settings:['Member Account', './invitational-art/heritage.webp'],
  play:['AI Caddy', './live-round-art/landscape.webp']
 };
 function syncHero(){
  const tab = document.body.dataset.activeTab;
  const competition = document.querySelector('#dccSimpleLedger [data-competition][aria-current="page"]')?.dataset.competition;
  const destination = tab === 'bets' && competition === 'room' ? ['Money Room', './signature-money-clubhouse.webp']
   : tab === 'bets' && competition === 'ticket' ? ['Ticket Window', './signature-money-clubhouse.webp']
   : tab === 'games' && document.body.classList.contains('masterpiece-ghost-open') ? ['House Ghost', './clubhouse-art/round.webp']
   : destinations[tab];
  const home = tab === 'play' && document.body.classList.contains('dcc-clubhouse-focus');
  const show = !!destination && !home;
  if (document.body.classList.contains('signature-destination-active') !== show)
   document.body.classList.toggle('signature-destination-active', show);
  hero.hidden = !show;
  if (!show) return;
  const [title, art] = destination;
  const heading = hero.querySelector('h1');
  heading.textContent = title;
  const ticket = tab === 'bets' && competition === 'ticket' && document.querySelector('.stw-title svg');
  if (ticket) heading.prepend(ticket.cloneNode(true));
  hero.style.setProperty('--signature-hero-art', `url("${new URL(art, import.meta.url).href}")`);
 }
 new MutationObserver(syncHero).observe(document.body, {attributes:true,attributeFilter:['class','data-active-tab']});
 document.addEventListener('dcc:competition', syncHero);
 const competitionNav = document.querySelector('#dccSimpleLedger');
 if (competitionNav) new MutationObserver(syncHero).observe(competitionNav, {
  subtree:true,attributes:true,attributeFilter:['aria-current']
 });
 syncHero();
 const tendency=document.querySelector('#shotTendenciesContent select');
 illustrateClubSelect(tendency,name=>findEquipmentClub(readEquipmentBag(),name));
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
 function serviceAction(e){
  const button=e.target.closest('[data-dcc-go]');
  if(!button)return;
  if(services.contains(button))services.close();
  const target=button.dataset.dccGo.replace(/^quick-/,'');
  if(target==='score')openScorecard();
  else if(target==='games'){document.dispatchEvent(new CustomEvent('dcc:competition',{detail:'grounds'}));}
  else if(target==='ghost'){document.dispatchEvent(new CustomEvent('dcc:ghost-destination'));}
  else if(target==='trip'){actions.trip()}
  else if(target==='handicap'){openHandicapPopup()}
  else if(target==='course'){document.getElementById('dcc-starter-open')?.click();}
  else if(['ledger','ticket','money'].includes(target)){
   document.dispatchEvent(new CustomEvent('dcc:competition',{detail:target==='money'?'room':target}));
  }
  else if(target==='caddy'){
   document.dispatchEvent(new CustomEvent('dcc:caddy-open'));
  }
  else if(target==='account'){document.getElementById('dccR62Account')?.click();}
  else if(target==='bag'||target==='settings'){openTab(target)}
 }
 section.addEventListener('click',serviceAction);
 services.addEventListener('click',serviceAction);
 // Direct popup; the existing Firebase Golfer Memory editor remains the only writer.
 const handicapDialog=section.querySelector('#dccHomeHandicapDialog');
 const handicapInput=section.querySelector('#dccHomeHandicapInput');
 const handicapStatus=section.querySelector('#dccHomeHandicapStatus');
 const handicapSave=section.querySelector('#dccHomeHandicapSave');
 let savingHandicap=false;
 function openHandicapPopup(){
  const source=document.getElementById('golferHandicap');
  if(!savingHandicap){
   handicapInput.value=source?.dataset.savedHandicap??'';
   handicapStatus.textContent=source?.disabled?
    document.getElementById('golferProfileStatus')?.textContent||'Golfer Memory is unavailable.':
    'Your index is saved to your existing Golfer Memory.';
  }
  handicapSave.disabled=savingHandicap;
  if(!handicapDialog.open)handicapDialog.showModal();
 }
 section.querySelector('#dccHomeHandicapClose').addEventListener('click',()=>handicapDialog.close());
 handicapSave.addEventListener('click',async()=>{
  if(!document.getElementById('golferHandicap')){
   handicapStatus.textContent='Golfer Memory is unavailable. Check your connection and retry.';
   return;
  }
  savingHandicap=true;
  handicapSave.disabled=true;
  handicapInput.disabled=true;
  handicapStatus.textContent='Saving to Golfer Memory…';
  try{
   // Load on demand so offline scoring and Clubhouse navigation stay independent of Firebase.
   const {saveHandicapIndex}=await import('./golfer-profile.js');
   await saveHandicapIndex(handicapInput.value);
   handicapDialog.close();
  }catch(error){
   handicapStatus.textContent=error.message||'Golfer Memory is unavailable. Check your connection and retry.';
  }finally{
   savingHandicap=false;
   handicapSave.disabled=false;
   handicapInput.disabled=false;
  }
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
 services.querySelector('#dccHomeYardage').addEventListener('click',syncHole);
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
 const indexObserver=new MutationObserver(refreshIndex);
 function refreshIndex(){
  const saved=document.getElementById('golferHandicap')?.dataset.savedHandicap;
  const status=document.getElementById('golferProfileStatus')?.textContent?.trim();
  index.textContent=saved||'—';
  index.parentElement.title=saved?'Saved Handicap Index '+saved:status||'Handicap Index is unavailable.';
 }
 const profileStatus=document.getElementById('golferProfileStatus');
 if(profileStatus)indexObserver.observe(profileStatus,{childList:true,characterData:true,subtree:true});
 document.addEventListener('dcc:handicap-updated',refreshIndex);
 refreshIndex();
 function readHistory(key){
  try{const data=JSON.parse(localStorage.getItem(key)||'[]');return Array.isArray(data)?data:[];}
  catch{return [];}
 }
 const member=document.getElementById('dccR60MemberHeader');
 function refreshGreeting(){
  const name=member?.textContent?.match(/^MEMBER PROFILE · (.+)$/i)?.[1]?.trim();
  const isPersonal=name&&!/^(local|founding member)$/i.test(name);
  const heading=section.querySelector('#signatureWelcome');
  const hour=new Date().getHours();
  const greeting=hour<12?'Good Morning,':hour<18?'Good Afternoon,':'Good Evening,';
  if(isPersonal)heading.replaceChildren(greeting,document.createElement('br'),name+'.');
  else heading.textContent='Welcome to Dagger';
 }
 if(member)new MutationObserver(refreshGreeting).observe(member,{childList:true,characterData:true,subtree:true});
 refreshGreeting();
 const roundStatus=section.querySelector('#dccHomeScoreStatus');
 const roundTitle=section.querySelector('#dccHomeScorecard strong');
 const upcoming=section.querySelector('#dccHomeUpcoming');
 function refreshClubhouse(){
  let simIndex=null;
  try{simIndex=careerSimulatorHandicap(loadTour(localStorage)).index;}catch{}
  section.querySelector('#signatureSimIndex').textContent=formatSimulatorHandicap(simIndex);
  const tour=clubhouseTour(localStorage,new Date().getFullYear());
  const feature=section.querySelector('.signature-tour-entry');
  feature.href=tour.href;
  feature.style.setProperty('--signature-tour-art',`url("${new URL(tour.art,import.meta.url).href}")`);
  for(const [id,value] of Object.entries(tour.text))section.querySelector('#signatureTour'+id).textContent=value;
  syncHole();
  const active=readActiveRound(localStorage);
  const selection=active?.selection;
  const card=readSoloCard(localStorage);
  const identity=selection?selection.course.providerCourseId+'|'+selection.tee.providerTeeId+'|'+active.selectedAt:null;
  const progress=card&&card.identity===identity?summarizeSoloCard(card):null;
  const earned=progress&&progress.count>0;
  const history=readHistory(SOLO_ARCHIVE_KEY).filter(row=>row?.card);
  if(progress?.complete&&!history.some(row=>row.identity===identity))history.push({card});
  const totals=history.flatMap(({card})=>{
   if(card.length!==18||card.scores?.length!==18||!card.scores.every(score=>Number.isInteger(score)&&score>=1&&score<=20))return [];
   return [card.scores.reduce((total,score)=>total+score,0)];
  });
  const recent=totals.slice(-5);
  section.querySelector('#signatureRecent').textContent=recent.length?(recent.reduce((a,b)=>a+b,0)/recent.length).toFixed(1):'—';
  section.querySelector('#signatureBest').textContent=totals.length?Math.min(...totals):'—';
  const rivals=ghostRivalries(readHistory('dcc_house_ghost_archive_v1'));
  const total=entry=>entry.wins+entry.losses+entry.halves;
  const opponent=rivals.sort((a,b)=>total(b)-total(a))[0];
  const name=Object.hasOwn(GHOST_TIER_NAMES,opponent?.tier)?GHOST_TIER_NAMES[opponent.tier]:null;
  const engraving=ghostEngraving({tier:opponent?.tier});
  const art=section.querySelector('.signature-rival .signature-art');
  if(engraving)art.style.setProperty('--signature-rival-engraving',`url("${engraving}")`);
  else art.style.removeProperty('--signature-rival-engraving');
  const record=section.querySelector('#signatureRecord');
  const courseHint=section.querySelector('#signatureRivalCourse');
  const course=opponent?.courses.sort((a,b)=>total(b)-total(a))[0];
  section.querySelector('#signatureOpponent').textContent=name||'House Ghost';
  section.querySelector('#signatureRivalLabel').textContent=opponent?'Head-to-Head':'Start a rivalry';
  record.hidden=!opponent;
  record.textContent=opponent?`${opponent.wins}W – ${opponent.losses}L – ${opponent.halves}H`:'';
  courseHint.hidden=!course;
  courseHint.querySelector('span').textContent=course?`Rematch at ${course.name}`:'';
  roundTitle.textContent=selection?(progress?.complete?'View scorecard':earned?'Resume round':'Open scorecard'):'Play Golf';
  roundTitle.closest('button').setAttribute('aria-label',roundTitle.textContent);
  section.querySelector('#dccPerformanceCourse').textContent=selection?.course.name??'Starter’s Desk';
  section.querySelector('#dccPerformanceProgress').textContent=progress?progress.count+'/'+progress.length:'—';
  const hole=progress?card.hole:selectedHole();
  roundStatus.textContent=selection?selection.tee.name+' tees · Hole '+hole+
   (progress?' · '+progress.count+'/'+progress.length+' scored':''):'Choose your course and tees';
  services.querySelector('#dccHomeYardage').hidden=!selection;
  let next;
  try{
   const today=new Date().toLocaleDateString('sv-SE');
   next=readChampionships(localStorage).filter(trip=>!trip.archived).flatMap(trip=>
    trip.rounds.filter(round=>round.date>=today).map(round=>({name:trip.name,date:round.date,course:round.course})))
    .sort((a,b)=>a.date.localeCompare(b.date))[0];
  }catch{}
  upcoming.textContent=next?.name||'The Invitational';
  const date=next?new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',timeZone:'UTC'}).format(new Date(next.date)):'';
  section.querySelector('#signatureTripDetails').textContent=next?[next.course,date].filter(Boolean).join(' · '):'Plan a championship';
 }
 document.getElementById('dcc-trip-championship')?.addEventListener('close',refreshClubhouse);
 refreshClubhouse();
 for(const event of ['dcc:solo-hole-change','dcc:course-selected','dcc:course-cleared'])
  document.addEventListener(event,refreshClubhouse);
 document.getElementById('tab-play')?.addEventListener('click',refreshClubhouse);
 window.addEventListener('pageshow',refreshClubhouse);
 window.addEventListener('storage',refreshClubhouse);
 const ready = link => link.sheet ? Promise.resolve() : new Promise(resolve => {
  link.addEventListener('load', resolve, {once:true});
 });
 Promise.all([ready(signatureStyles), ready(style)]).then(() => {
  if (requested === 'account') document.getElementById('dccR62Account')?.click();
  else if (requested === 'ghost') document.dispatchEvent(new CustomEvent('dcc:ghost-destination'));
  else if (['play','trip','more'].includes(requested)) actions[requested]();
  document.documentElement.classList.remove('signature-starting');
 });

}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})();