import {ghostEngraving,GHOST_TIER_NAMES} from './dagger-engravings.js';
import {clubhouseIcon,signatureBrand,signatureDock} from './signature-system.js?v=visual-shell-3';
import {readActiveRound,sameActiveRound} from './starters-desk-session.js';
import {getRoundEnvironment} from './round-environment.js';
import {describeCaddyConditions} from './caddy-conditions-ui.js?v=weather-cache-22';
import {buildCaddyClubBaseline} from './caddy-club-baseline.js';
import {normalizeShotMeasurement} from './measured-shot-dispersion.js';

import {yardageTargets,saveYardageTarget} from './signature-yardage-context.js';

const paths={
 book:'m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15',
 target:'M12 1v5m0 12v5M1 12h5m12 0h5 M12 4a8 8 0 1 0 0 16 8 8 0 1 0 0-16 M12 10a2 2 0 1 0 0 4 2 2 0 1 0 0-4',
 ticket:'M3 6h18v3a3 3 0 0 0 0 6v3H3v-3a3 3 0 0 0 0-6zM15 7v3m0 4v3',
 wind:'M3 10h12a3 3 0 1 0-3-3M2 14h17a3 3 0 1 1-3 3M5 18h5',
 sun:'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M19 5l-1.5 1.5m-11 11L5 19M12 7a5 5 0 1 0 0 10 5 5 0 1 0 0-10',
 ghost:'M4 21V10a8 8 0 0 1 16 0v11l-4-3-4 3-4-3zM9 10h.1m5.9 0h.1'
};
const icon=name=>'<svg class="signature-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[name]+'"/></svg>';

export function mountSignatureLiveRound({doc,storage,dialog,body,onSave,onAdvance}){
 const style=doc.createElement('link');
 style.rel='stylesheet';
 style.href=new URL('./signature-live-round.css?v=visual-shell-3',import.meta.url).href;
 doc.head.append(style);
 dialog.classList.add('signature-live-round');
 const view=doc.createElement('div');
 view.className='slr';
 view.innerHTML=`
  <header class="slr-hero">
   <div class="slr-heading">
    <div><span class="slr-label">Live round</span><h1 id="slr-course"></h1><p class="slr-sub" id="slr-tee"></p></div>
    <div class="slr-weather"><strong id="slr-temperature">—</strong><p class="slr-sub" id="slr-wind">Weather unavailable</p></div>
   </div>
  </header>
  <section class="slr-distance" aria-label="Hole yardage">
   <div class="slr-side"><span class="slr-label">Par</span><strong id="dccPerformancePar">—</strong><span class="slr-label">HCP</span><strong id="slr-stroke-index">—</strong></div>
   <div><div class="slr-yard" id="dccPerformanceYards">—</div><span class="slr-label" id="slr-distance-label">Verified tee yards</span></div>
   <div class="slr-side"><strong>—</strong><span class="slr-label">Back</span><div class="slr-middle"><strong id="slr-middle">—</strong><span class="slr-label">Middle</span></div><strong>—</strong><span class="slr-label">Front</span></div>
  </section>
  <button type="button" class="slr-panel slr-caddy" data-slr="caddy">
   <span><span class="slr-label">Intelligent Caddy</span><strong id="slr-club">Set target yardage</strong><span class="slr-sub" id="slr-carry">Use your saved club carries</span></span>
   <svg id="slr-scatter" viewBox="0 0 112 80" role="img" aria-label="Measured shot dispersion" hidden><path d="M56 0V80M0 40H112" fill="none" stroke="currentColor" stroke-dasharray="2 3"/><g></g></svg>
  </button>
  <nav class="slr-shortcuts" aria-label="Round tools">
   <a id="dccPerformanceYardage" href="yardage-preview.html">${icon('book')}Yardage Book</a>
   <button type="button" data-slr="target">${icon('target')}Targets</button>
   <button type="button" data-signature-ticket="round">${icon('ticket')}Ticket Window</button>
   <button type="button" data-slr="weather">${icon('wind')}Wind / Weather</button>
  </nav>
  <button type="button" class="slr-panel slr-match" data-slr="competition">
   <span class="slr-opponent">${icon('ghost')}<img width="82" height="82" alt="" hidden></span>
   <span><span class="slr-label">House Ghost</span><strong id="slr-ghost">House Ghost</strong><span class="slr-sub" id="slr-ghost-state">Open competition</span></span>
   <span class="slr-game"><span class="slr-label">Round game</span><strong id="slr-game">No game</strong><span class="slr-sub" id="slr-game-state">Games &amp; wagers</span></span>
  </button>
  <section class="slr-panel slr-score" aria-label="Score entry">
   <button type="button" id="slr-minus" aria-label="Decrease score">−</button>
   <div><strong id="slr-draft">—</strong><div class="slr-label" id="slr-score-label">Score</div></div>
   <button type="button" id="slr-plus" aria-label="Increase score">+</button>
   <div class="slr-total"><div class="slr-label" id="slr-thru">0 scored</div><strong id="slr-total-score">—</strong></div>
  </section>
  <div class="slr-hole-nav"><button id="dcc-paper-prev" type="button">‹ Previous</button><button id="slr-save" type="button">Save &amp; next ›</button><button id="slr-sun" type="button" aria-label="Outdoor high contrast" aria-pressed="false">${icon('sun')}</button></div>
  <p id="slr-error" class="slr-sub" role="status" hidden></p>
  <div class="slr-detail" id="slr-details" hidden>
   <form id="slr-target" hidden><label for="slr-target-value">Actual remaining yards to your target</label>
    <input id="slr-target-value" type="number" min="1" max="700" step="1" inputmode="numeric" required>
    <label for="slr-target-kind">Target</label><select id="slr-target-kind"><option value="target">Selected target</option><option value="middle">Green middle</option></select>
    <button type="submit">Set target</button></form>
   <div id="slr-weather-detail" hidden><p id="slr-weather-source"></p><button type="button" data-slr="refresh">Refresh weather</button></div>
   <div id="slr-competition" hidden><button type="button" data-slr="ghost">House Ghost</button><button type="button" data-slr="games">Games</button><button type="button" data-slr="ticket">Wagers</button><button type="button" data-slr="money">Money Room</button></div>
  </div>`;
 const brand=signatureBrand(doc);
 const close=doc.createElement('button');
 close.type='button';
 close.className='dcc-paper-close';
 close.setAttribute('aria-label','Back to Clubhouse');
 close.textContent='‹';
 brand.append(close);
 view.querySelector('.slr-hero').prepend(brand);
 body.prepend(view);
 const $=id=>view.querySelector('#'+id);
 const set=(id,value)=>{$(id).textContent=value;};
 const read=key=>{try{return JSON.parse(storage.getItem(key)||'null');}catch{return null;}};
 const showError=message=>{$('slr-error').hidden=!message;set('slr-error',message||'');};
 let context,environment,draft,target,holeKey,detail='',weatherRequest=0;
 const routes={
  clubhouse:()=>dialog.close(),play:()=>body.parentElement.scrollTo(0,0),
  trip:()=>openClubhouse('trip'),more:()=>openClubhouse('more')
 };
 function openClubhouse(action){
  dialog.close();
  if(action==='trip')doc.getElementById('dcc-trip-open')?.click();
  else if(action==='more')doc.querySelector('body > .signature-dock button:last-child')?.click();
  else doc.querySelector('#dccClubhouseHome [data-dcc-go="'+action+'"]')?.click();
 }
 const dock=signatureDock(doc,{current:'play',icon:clubhouseIcon,labLabel:'The Lab',actions:routes});
 dock.classList.add('signature-clubhouse-dock','slr-dock');
 dialog.append(dock);
 view.querySelector('.dcc-paper-close').onclick=routes.clubhouse;
 let outdoor=read('dcc_live_round_outdoor_v1')===true;
 function setOutdoor(){
  dialog.classList.toggle('slr-outdoor',outdoor);
  $('slr-sun').setAttribute('aria-pressed',String(outdoor));
 }
 setOutdoor();
 $('slr-sun').onclick=()=>{
  outdoor=!outdoor;
  try{storage.setItem('dcc_live_round_outdoor_v1',JSON.stringify(outdoor));}catch{}
  setOutdoor();
 };
 function score(){
  const saved=context.state.scores[context.state.hole-1];
  const value=draft??saved;
  set('slr-draft',value??'—');
  set('slr-score-label',draft!==null&&draft!==saved?'Unsaved score':'Score');
  $('slr-minus').disabled=value===1;
  $('slr-plus').disabled=value===15;
  $('slr-save').disabled=draft===null&&saved===null;
  const last=context.position===context.order.length-1;
  set('slr-save',draft!==null?(last?'Save score':'Save & next ›'):last?'Score saved':'Next hole ›');
  if(last&&draft===null)$('slr-save').disabled=true;
 }
 for(const [id,delta] of [['slr-minus',-1],['slr-plus',1]])$(id).onclick=()=>{
  const saved=context.state.scores[context.state.hole-1];
  const initial=context.facts?.par;
  draft=draft!==null||saved!==null?Math.max(1,Math.min(15,(draft??saved)+delta)):
   delta>0?(initial??1):Math.max(1,(initial??2)-1);
  showError('');
  score();
 };
 $('slr-save').onclick=()=>{
  if(draft===null){onAdvance();return;}
  if(!onSave(draft)){showError('Score could not be saved. Try again.');return;}
  draft=null;
  score();
 };
 function showDetail(name){
  detail=name===detail?'':name;
  $('slr-details').hidden=!detail;
  for(const id of ['target','weather-detail','competition'])$('slr-'+id).hidden=id!==detail;
  if(detail==='target'){
   $('slr-target-value').value=target?.yards??'';
   $('slr-target-kind').value=target?.kind??'target';
  }
  if(detail)$('slr-details').scrollIntoView({block:'nearest'});
 }
 $('slr-target').onsubmit=event=>{
  event.preventDefault();
  target={yards:$('slr-target-value').valueAsNumber,kind:$('slr-target-kind').value};
  saveYardageTarget(doc.defaultView.sessionStorage,context.active,context.state.hole,'conservative',target.yards);
  renderCaddy();
  showDetail('');
 };
 function renderCaddy(){
  const {facts}=context;
  set('dccPerformanceYards',target?.yards??facts?.yards??'—');
  set('slr-distance-label',target?.kind==='middle'?'Entered to middle':target?'Entered target yards':facts?'Verified tee yards':'Yardage unavailable');
  set('slr-middle',target?.kind==='middle'?target.yards:'—');
  const shots=read('dagger_shot_log');
  const choice=buildCaddyClubBaseline(read('dagger_profile'),target?.yards,shots)?.choices[0];
  set('slr-club',choice?choice.name:target?'Ask your Caddy':'Set target yardage');
  set('slr-carry',choice?Math.round(choice.carry)+' yd '+(choice.measured?'measured median':'saved carry')+' · Neutral':target?'Open your shot briefing':'Enter actual remaining yards');
  const svg=$('slr-scatter');
  const dots=choice?.measured&&Array.isArray(shots)?shots.filter(shot=>shot?.club===choice.name&&shot.lab?.excluded!==true)
   .map(shot=>normalizeShotMeasurement(shot.measurement)).filter(Boolean).slice(-choice.measured.count):[];
  svg.toggleAttribute('hidden',!dots.length);
  const width=Math.max(10,...dots.map(m=>Math.abs(m.lateralYards)));
  const height=Math.max(10,...dots.map(m=>Math.abs(m.carryYards-choice.carry)));
  svg.querySelector('g').replaceChildren(...dots.map(m=>{
   const dot=doc.createElementNS('http://www.w3.org/2000/svg','circle');
   dot.setAttribute('cx',String(56+50*m.lateralYards/width));
   dot.setAttribute('cy',String(40-34*(m.carryYards-choice.carry)/height));
   dot.setAttribute('r','1.6');
   return dot;
  }));
 }
 function renderWeather(){
  if(!context)return;
  const usable=environment&&sameActiveRound(context.active,environment)?environment:null;
  const weather=describeCaddyConditions(context.active,usable).weather;
  const current=weather.startsWith('Open-Meteo model');
  const model=current?usable.weather:null;
  set('slr-temperature',model?Math.round(model.temperatureF)+'°F':'—');
  const dir=model?['N','NE','E','SE','S','SW','W','NW'][Math.round(model.windDegrees/45)%8]:'';
  set('slr-wind',model?Math.round(model.windMph)+' mph from '+dir:'Weather unavailable');
  set('slr-weather-source',weather+(model?(usable.weatherState==='model-cached'?' · Cached':'')+' · '+new Date(model.observedAt).toLocaleTimeString([], {hour:'numeric',minute:'2-digit'}):''));
 }
 async function refreshWeather(){
  const active=readActiveRound(storage);
  const request=++weatherRequest;
  try{
   const result=await getRoundEnvironment({storage,signal:AbortSignal.timeout?.(7000)});
   if(request!==weatherRequest||!sameActiveRound(active,readActiveRound(storage))||result.state==='selection-changed')return;
   environment=result;renderWeather();
  }catch{if(request===weatherRequest)renderWeather();}
 }
 doc.addEventListener('dcc:round-environment',event=>{environment=event.detail;renderWeather();});
 view.addEventListener('click',event=>{
  const action=event.target.closest('[data-slr]')?.dataset.slr;
  if(['target','weather','competition'].includes(action)){showDetail(action==='weather'?'weather-detail':action);return;}
  if(action==='refresh'){refreshWeather();return;}
  if(action==='caddy'){
   if(!target){showDetail('target');return;}
   openClubhouse('caddy');
   const yards=doc.getElementById('yards');
   if(yards){yards.value=String(target.yards);yards.dispatchEvent(new Event('input',{bubbles:true}));}
  }else if(action)openClubhouse(action);
 });
 return {
  opened:refreshWeather,
  render(next){
   context=next;
   const {active,state,facts,summary}=next;
   const key=state.identity+'|'+state.hole;
   if(holeKey!==key){
    holeKey=key;draft=null;
    const saved=yardageTargets(doc.defaultView.sessionStorage,active,state.hole).conservative;
    target=saved?{yards:saved,kind:'target'}:null;
    if(detail)showDetail('');
    showError('');
   }
   const [courseName,...layout]=active.selection.course.name.split(' — ');
   set('slr-course',courseName);
   set('slr-tee',[...layout,active.selection.tee.name+' tees','Hole '+state.hole+' of '+(active.selection.course.holeCount??18)].join(' · '));
   set('dccPerformancePar',facts?.par??'—');
   set('slr-stroke-index',facts?.handicap??([facts?.handicapMen,facts?.handicapWomen].filter((v,i,a)=>Number.isInteger(v)&&a.indexOf(v)===i).join('/')||'—'));
   $('dccPerformanceYardage').href='yardage-preview.html?hole='+state.hole;
   set('slr-thru',summary.count+' scored');
   const relative=summary.relativeToPar;
   set('slr-total-score',summary.count?(relative===null?'':(relative===0?'E':relative>0?'+'+relative:String(relative))+' · ')+summary.total:'—');
   const ghost=read('dcc_house_ghost_draft_v1');
   let ghostRound;
   try{ghostRound=JSON.parse(ghost?.course);}catch{}
   const ghostActive=sameActiveRound(active,ghostRound)&&(ghost?.holes?.length||ghost?.pending);
   const ghostName=ghostActive&&Object.hasOwn(GHOST_TIER_NAMES,ghost?.tier)?GHOST_TIER_NAMES[ghost.tier]:'';
   set('slr-ghost',ghostName||'House Ghost');
   set('slr-ghost-state',ghostName?doc.getElementById('dccGhostPosition')?.textContent||'Match in progress':'Open competition');
   const portrait=view.querySelector('.slr-opponent img');
   const artwork=ghostName?ghostEngraving({tier:ghost.tier}):null;
   if(artwork&&portrait.src!==artwork)portrait.src=artwork;
   portrait.hidden=!artwork;
   view.querySelector('.slr-opponent svg').hidden=!!artwork;
   const game=read('dagger_foursome_active');
   const format=game?.roundIdentity===state.identity?{nassau:'Nassau',skins:'Skins',hole:'Head-to-head'}[game.format]:null;
   set('slr-game',format||'No game');
   set('slr-game-state',format?'Local · '+(doc.getElementById('wLead')?.textContent||'In progress'):'Games & wagers');
   score();renderCaddy();renderWeather();
  }
 };
}
