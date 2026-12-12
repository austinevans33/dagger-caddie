import {readSoloCard} from './solo-scorecard.js';
import {readActiveRound} from './starters-desk-session.js';
import {applySignature} from './signature-system.js';

const get=id=>document.getElementById(id);
const ticketArt='<svg viewBox="0 0 64 40" aria-hidden="true"><path d="M3 4h58v8a8 8 0 0 0 0 16v8H3v-8a8 8 0 0 0 0-16z" fill="#dfbf7c" stroke="#f4dfad" stroke-width="2"/><path d="M14 9h36v22H14zM18 20h7m14 0h7" fill="none" stroke="#253d2e"/><path d="M32 20c-9-4-4-12 0-6 4-6 9 2 0 6 4-8 12-3 6 1 5 4-3 9-6-1 3 8-5 11-6 4-6 2-8-6 6-4zm0 1c1 4 2 6 4 8" fill="#253d2e" stroke="#253d2e" stroke-width=".8"/></svg>';

function mount(){
 const shell=get('dccSimpleLedger'), form=get('dccPropFormWrap'), list=get('dccPropList');
 if(!shell||!form||!list||shell.querySelector('.stw-hero'))return;
 const panel=shell.querySelector('[data-competition-panel="ticket"]');
 const header=document.createElement('header');
 header.className='stw-hero';
 header.innerHTML='<div class="stw-title">'+ticketArt+'<h2>Ticket Window</h2></div>';
 panel.prepend(header);
 const back=document.createElement('button');
 back.type='button';
 back.className='btn-secondary stw-context-back';
 back.hidden=true;
 let returnTo;
 const prefilled=new Map();
 function useContext(id,value){
  const field=get(id);
  if(value&&!field.value){
   field.value=String(value);
   prefilled.set(field,field.value);
  }
 }
 function clearPrefill(){
  for(const [field,value] of prefilled)if(field.value===value)field.value='';
  prefilled.clear();
 }
 const context=(label,action)=>{
  back.textContent=label;
  returnTo=action;
  back.hidden=!action;
  panel.classList.toggle('stw-contextual',Boolean(action));
 };
 back.addEventListener('click',()=>{
  const leave=returnTo;
  context('',null);
  clearPrefill();
  leave?.();
 });
 header.after(back);
 const clearReturn=()=>{
  if(panel.hidden||document.body.dataset.activeTab!=='bets'){
   context('',null);
   clearPrefill();
  }
 };
 const routeObserver=new MutationObserver(clearReturn);
 routeObserver.observe(panel,{attributes:true,attributeFilter:['hidden']});
 routeObserver.observe(document.body,{attributes:true,attributeFilter:['data-active-tab']});
 applySignature(document);
 const tabs=document.createElement('nav');
 tabs.className='stw-tabs';
 tabs.setAttribute('aria-label','Ticket views');
 const options=[['new','New Ticket'],['all','My Tickets'],['open','Open'],['resolved','Resolved']];
 const empty=document.createElement('p');
 empty.className='stw-empty';
 list.after(empty);
 const tickets=panel.querySelector('.dcc-simple-tickets');
 const title=tickets.querySelector('strong');
 const show=view=>{
  list.dataset.ticketView=view;
  for(const button of tabs.children)button.setAttribute('aria-pressed',String(button.dataset.view===view));
  form.open=view==='new';
  tickets.hidden=view==='new';
  title.textContent=({open:'Open Tickets',resolved:'Resolved Tickets',all:'My Tickets'})[view]||'';
  empty.hidden=view==='new'||view==='all'||Boolean(list.querySelector(`[data-ticket-state="${view}"]`));
  empty.textContent=view==='resolved'?'No resolved tickets yet.':'No open tickets yet.';
 };
 for(const [view,label] of options){
  const button=document.createElement('button');
  button.type='button';button.textContent=label;button.dataset.view=view;
  button.onclick=()=>show(view);
  tabs.append(button);
 }
 back.after(tabs);
 new MutationObserver(()=>show(form.open?'new':list.dataset.ticketView==='new'?'all':list.dataset.ticketView)).observe(list,{childList:true});
 form.addEventListener('toggle',()=>{if(form.open)show('new');else if(list.dataset.ticketView==='new')show('all');});
 const submit=get('dccPropForm').querySelector('.stw-send');
 submit.textContent='Record local ticket';
 submit.insertAdjacentHTML('afterbegin',ticketArt);
 get('dccPropForm').addEventListener('submit',()=>{requestAnimationFrame(()=>{
  const message=get('dccPropMessage');
  if(message.textContent&&form.open)message.scrollIntoView({block:'nearest'});
 });});
 function returnToRound(){
  get('tab-play')?.click();
  get('dccHomeScorecard')?.click();
 }
 function openNew(){
  document.dispatchEvent(new CustomEvent('dcc:competition',{detail:'ticket'}));
  show('new');
 }
 document.addEventListener('click',event=>{
  const entry=event.target.closest('[data-signature-ticket]');
  if(!entry)return;
  const mode=entry.dataset.signatureTicket;
  if(mode==='round')context('Return to round',returnToRound);
  if(mode==='room'){
   context('Return to Money Room',()=>document.dispatchEvent(new CustomEvent('dcc:competition',{detail:'room'})));
   useContext('dccPropMe',entry.dataset.ticketHost);
   useContext('dccPropOther',entry.dataset.ticketOpponent);
  }
  if(mode==='ghost')context('Return to House Ghost',()=>document.dispatchEvent(new CustomEvent('dcc:ghost-destination')));
  if(mode==='round'){
   get('dccPropHole').value='';
   const active=readActiveRound(localStorage),card=readSoloCard(localStorage);
   if(active){
    const {course,tee,holeNumber}=active.selection;
    const identity=[course.providerCourseId,tee.providerTeeId,active.selectedAt].join('|');
    get('dccPropHole').value=card?.identity===identity?card.hole:holeNumber;
   }
  }
  entry.closest('dialog')?.close();
  openNew();
 });
 document.addEventListener('dcc:ticket-new',event=>{
  context('Return to round',returnToRound);
  const hole=event.detail?.hole;
  if(Number.isInteger(hole)&&hole>=1&&hole<=18)get('dccPropHole').value=String(hole);
  openNew();
 });
 show('all');
 const params=new URLSearchParams(location.search);
 if(params.get('signature')==='ticket'){
  const hole=Number(params.get('hole'));
  if(Number.isInteger(hole)&&hole>=1&&hole<=18)get('dccPropHole').value=hole;
  openNew();
 }
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
