import {readSoloCard} from './solo-scorecard.js';
import {readActiveRound} from './starters-desk-session.js';
import {applySignature,clubhouseIcon,signatureDock,signatureIcon} from './signature-system.js';

const get=id=>document.getElementById(id);
const ticketArt='<svg viewBox="0 0 64 40" aria-hidden="true"><path d="M3 4h58v8a8 8 0 0 0 0 16v8H3v-8a8 8 0 0 0 0-16z" fill="#dfbf7c" stroke="#f4dfad" stroke-width="2"/><path d="M14 9h36v22H14zM18 20h7m14 0h7" fill="none" stroke="#253d2e"/><path d="M32 20c-9-4-4-12 0-6 4-6 9 2 0 6 4-8 12-3 6 1 5 4-3 9-6-1 3 8-5 11-6 4-6 2-8-6 6-4zm0 1c1 4 2 6 4 8" fill="#253d2e" stroke="#253d2e" stroke-width=".8"/></svg>';

function mount(){
 const shell=get('dccSimpleLedger'), form=get('dccPropFormWrap'), list=get('dccPropList');
 if(!shell||!form||!list||shell.querySelector('.stw-hero'))return;
 const header=document.createElement('header');
 header.className='stw-hero';
 header.innerHTML='<div class="stw-brand"><img src="./dcc-brand-transparent.png" alt="Dagger Country Club"><img src="./dcc-approved-seal.png" alt="Dagger circular seal"></div><div class="stw-title">'+ticketArt+'<h2>The Ticket Window</h2></div><p>In-the-moment wagers</p>';
 shell.insertBefore(header,shell.firstChild);
 applySignature(document);
 const dock=signatureDock(document,{current:'play',icon:clubhouseIcon,labLabel:'The Lab'});
 dock.classList.add('stw-dock');
 shell.append(dock);
 const tabs=document.createElement('nav');
 tabs.className='stw-tabs';
 tabs.setAttribute('aria-label','Ticket views');
 const options=[['new','New Ticket'],['all','My Tickets'],['open','Open'],['resolved','Resolved']];
 const empty=document.createElement('p');
 empty.className='stw-empty';
 list.after(empty);
 const show=view=>{
  list.dataset.ticketView=view;
  shell.dataset.stwView=view;
  for(const button of tabs.children)button.setAttribute('aria-pressed',String(button.dataset.view===view));
  form.open=view==='new';
  const state=view==='resolved'?'resolved':'open';
  empty.hidden=view==='all'||Boolean(list.querySelector(`[data-ticket-state="${state}"]`));
  empty.textContent=state==='resolved'?'No resolved tickets yet.':'No open tickets yet.';
  shell.querySelector('.dcc-simple-tickets-title strong').textContent={
   new:'Open Tickets',open:'Open Tickets',resolved:'Resolved Tickets',all:'My Tickets'
  }[view];
 };
 for(const [view,label] of options){
  const button=document.createElement('button');
  button.type='button';button.textContent=label;button.dataset.view=view;
  button.onclick=()=>show(view);
  tabs.append(button);
 }
 header.after(tabs);
 new MutationObserver(()=>show(form.open?'new':list.dataset.ticketView==='new'?'all':list.dataset.ticketView)).observe(list,{childList:true});
 form.addEventListener('toggle',()=>{if(form.open)show('new');else if(list.dataset.ticketView==='new')show('all');});
 get('dccPropForm').querySelector('.stw-send').insertAdjacentHTML('afterbegin',ticketArt);
 const roomAction=document.createElement('button');
 roomAction.type='button';roomAction.dataset.signatureTicket='room';roomAction.className='btn-secondary';
 roomAction.innerHTML=signatureIcon('money')+' Ticket Window';
 const room=get('moneyRoomSection');
 room?.querySelector('.dcc-r95-live-head')?.after(roomAction);
 get('dccPropForm').addEventListener('submit',()=>{requestAnimationFrame(()=>{
  const message=get('dccPropMessage');
  if(message.textContent&&form.open)message.scrollIntoView({block:'nearest'});
 });});
 function openNew(){
  get('tab-bets')?.click();
  show('new');
  get('dccPropText').focus({preventScroll:true});
  header.scrollIntoView({block:'start'});
 }
 document.addEventListener('click',event=>{
  const entry=event.target.closest('[data-signature-ticket]');
  if(!entry)return;
  const mode=entry.dataset.signatureTicket;
  if(mode==='round'&&!get('dccPropHole').value){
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
 show('all');
 const params=new URLSearchParams(location.search);
 if(params.get('signature')==='ticket'){
  const hole=Number(params.get('hole'));
  if(Number.isInteger(hole)&&hole>=1&&hole<=18)get('dccPropHole').value=hole;
  openNew();
 }
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
