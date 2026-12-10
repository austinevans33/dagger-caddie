/* Dagger on-course UX: compact growing game catalog and a genuine caddy turn.
   The real game engine and AI composer remain mounted; this script only changes
   the surrounding navigation/presentation. No score, wager or backend writes. */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const CADDIES={
 keith:{name:'Keith',role:'Head Caddy',photo:'keith_portrait.png'},
 reginald:{name:'Reginald',role:'Traditions',photo:'reginald_portrait.png'},
 vinny:{name:'Vinny',role:'Wagering',photo:'vinny_portrait.png'},
 kyle:{name:'Kyle',role:'Almost enlisted',photo:'kyle_portrait.png'}
};
function caddyId(){
 try{
  const saved=localStorage.getItem('dagger_selected_caddie');
  if(saved){
   let id=saved;
   try{id=JSON.parse(saved)}catch{}
   if(typeof id==='string'&&Object.hasOwn(CADDIES,id))return id;
  }
 }catch{}
 const active=document.querySelector('.staff-pick.active[data-caddie]')?.dataset.caddie;
 return Object.hasOwn(CADDIES,active)?active:'keith';
}
function returnHole(){
 let hole=1;
 try{const n=Number(sessionStorage.getItem('dccCaddyReturnHole'));if(Number.isInteger(n)&&n>=1&&n<=18)hole=n;}catch{}
 try{sessionStorage.removeItem('dccCaddyTurn');}catch{}
 location.assign('yardage-preview.html?hole='+hole);
}
function mountCaddyTurn(){
 const ai=document.querySelector('section.ai-card[data-tab="play"]');
 if(!ai||$('dccCaddyTurnHead'))return;
 const heading=ai.querySelector('.dcc-caddy-heading');
 if(!heading)return;
 const bar=document.createElement('section');bar.id='dccCaddyTurnHead';bar.className='dcc-caddy-turn-head';
 bar.setAttribute('aria-label','Your on-course caddy');
 bar.innerHTML='<div class="dcc-caddy-turn-top"><button type="button" id="dccBackToHole">← Back to hole</button><button type="button" id="dccTurnChangeCaddy">Change caddy</button></div><div class="dcc-caddy-turn-person"><img id="dccTurnPortrait" alt="" loading="eager"><div><small>ON YOUR BAG</small><h2 id="dccTurnName"></h2><p id="dccTurnRole"></p></div></div><p class="dcc-caddy-turn-prompt">What are we thinking on this shot?</p>';
 heading.before(bar);
 function refresh(){
  const id=caddyId(),caddy=CADDIES[id];
  $('dccTurnPortrait').src=caddy.photo;
  $('dccTurnPortrait').alt=caddy.name+' portrait';
  $('dccTurnName').textContent=caddy.name;
  $('dccTurnRole').textContent=caddy.role;
 }
 $('dccBackToHole').addEventListener('click',returnHole);
 $('dccTurnChangeCaddy').addEventListener('click',()=>{
  const starter=$('dcc-starter-open');
  if(starter)starter.click();
  else{
   // Fall back to the original roster without rewriting its selection logic.
   document.body.classList.remove('dcc-caddy-turn');
   document.querySelector('.caddie-roster')?.scrollIntoView({block:'start'});
  }
 });
 document.addEventListener('dcc:caddy-selected',refresh);
 document.querySelectorAll('.staff-pick[data-caddie]').forEach(pick=>pick.addEventListener('click',refresh));
 window.addEventListener('storage',event=>{if(event.key==='dagger_selected_caddie')refresh()});
 refresh();
 let activated=false;
 try{activated=sessionStorage.getItem('dccCaddyTurn')==='1'}catch{}
 if(!activated)return;
 $('tab-play')?.click();
 document.body.classList.remove('dcc-clubhouse-focus');
 document.body.classList.add('dcc-caddy-turn');
 // An explicit Clubhouse tab selection exits the conversation cleanly.
 $('tab-play')?.addEventListener('click',()=>{
  try{sessionStorage.removeItem('dccCaddyTurn')}catch{}
  document.body.classList.remove('dcc-caddy-turn');
  document.body.classList.add('dcc-clubhouse-focus');
 });
 // Keep the actual AI input, handler and history, rather than creating a fake assistant.
 ai.scrollIntoView({block:'start',behavior:'instant'});
 // Auto focus can cause Safari to zoom/jump; focus after user taps into the input.
}
function mount(){mountCaddyTurn();}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})();