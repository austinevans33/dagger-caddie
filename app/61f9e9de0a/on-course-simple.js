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
 bar.innerHTML='<div class="dcc-caddy-turn-top"><button type="button" id="dccBackToHole">← Back to hole</button><button type="button" id="dccTurnChangeCaddy" aria-controls="dccCaddySettings" aria-expanded="false">Caddy settings</button></div><div class="dcc-caddy-turn-person"><img id="dccTurnPortrait" alt="" loading="eager"><div><small>ON YOUR BAG</small><h2 id="dccTurnName"></h2><p id="dccTurnRole"></p></div></div><div id="dccCaddySettings" hidden></div>';
 heading.before(bar);
 function refresh(){
  const id=caddyId(),caddy=CADDIES[id];
  $('dccTurnPortrait').src=caddy.photo;
  $('dccTurnPortrait').alt=caddy.name+' portrait';
  $('dccTurnName').textContent=caddy.name;
  $('dccTurnRole').textContent=caddy.role;
 }
  $('dccBackToHole').addEventListener('click',()=>{
  try{if(sessionStorage.getItem('dccCaddyTurn')==='1'){returnHole();return;}}catch{}
  $('tab-play')?.click();
 });
 try{if(sessionStorage.getItem('dccCaddyTurn')!=='1')$('dccBackToHole').textContent='← Clubhouse';}catch{}
 const settings=bar.querySelector('#dccCaddySettings');
 $('dccTurnChangeCaddy').addEventListener('click',()=>{
  settings.hidden=!settings.hidden;
  $('dccTurnChangeCaddy').setAttribute('aria-expanded',String(!settings.hidden));
 });
 function movePreferences(){
  const staff=document.querySelector('.staff-office');
  const previous=staff?.closest('.dcc-r65-drawer');
  const roster=document.querySelector('.caddie-roster');
  const profiles=document.createElement('details');
  const profileTitle=document.createElement('summary');
  profileTitle.textContent='Meet the caddies';
  profiles.append(profileTitle);
  const officeRoster=$('officeRoster');
  if(officeRoster){
   officeRoster.hidden=true;
   officeRoster.previousElementSibling.hidden=true;
  }
  for(const node of [...(roster?.children??[]),staff,$('legacyKeithPersonality'),$('aiVoiceToggle'),$('aiReset'),$('aiSaveMemory')]){
   if(!node)continue;
   node.removeAttribute('data-tab');
   node.classList.remove('hidden-panel');
   node.removeAttribute('aria-hidden');
   node.removeAttribute('inert');
   (node===staff?profiles:settings).append(node);
  }
  if(staff)settings.append(profiles);
  if(previous&&!previous.querySelector('section,.staff-office'))previous.hidden=true;
 }
 queueMicrotask(movePreferences);
 document.addEventListener('dcc:caddy-selected',refresh);
 document.querySelectorAll('.staff-pick[data-caddie]').forEach(pick=>pick.addEventListener('click',refresh));
 window.addEventListener('storage',event=>{if(event.key==='dagger_selected_caddie')refresh()});
 refresh();
 function activate(){
  let turn=false;
  try{turn=sessionStorage.getItem('dccCaddyTurn')==='1';}catch{}
  $('tab-play')?.click();
  if(turn)try{sessionStorage.setItem('dccCaddyTurn','1');}catch{}
  $('dccBackToHole').textContent=turn?'← Back to hole':'← Clubhouse';
  document.body.classList.remove('dcc-clubhouse-focus');
  document.body.classList.add('dcc-caddy-turn');
  ai.scrollIntoView({block:'start',behavior:'instant'});
 }
 document.addEventListener('dcc:caddy-open',activate);
 const viewport=window.visualViewport;
 const syncKeyboard=()=>{
  const inComposer=document.activeElement===$('aiInput');
  document.body.classList.toggle('dcc-caddy-keyboard',!!viewport&&inComposer&&innerHeight-viewport.height>120);
 };
 viewport?.addEventListener('resize',syncKeyboard);
 $('aiInput')?.addEventListener('focus',syncKeyboard);
 $('aiInput')?.addEventListener('blur',()=>document.body.classList.remove('dcc-caddy-keyboard'));

 $('tab-play')?.addEventListener('click',()=>{
  try{sessionStorage.removeItem('dccCaddyTurn')}catch{}
  document.body.classList.remove('dcc-caddy-turn');
 });
 try{if(sessionStorage.getItem('dccCaddyTurn')==='1')queueMicrotask(activate);}catch{}

}
function mount(){mountCaddyTurn();}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})();