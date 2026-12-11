/* Competition destinations reuse the existing room, ticket and settlement controls. */
(function(){
'use strict';
const get=id=>document.getElementById(id);

function mount(){
 const desk=get('dccPropBets');
 if(!desk||get('dccSimpleLedger'))return;
 desk.classList.add('dcc-simple-ledger');
 const stylesheet=document.createElement('link');
 stylesheet.rel='stylesheet';
 stylesheet.href='./app/61f9e9de0a/signature-money.css';
 document.head.append(stylesheet);

 const shell=document.createElement('div');
 shell.id='dccSimpleLedger';
 const links='<nav class="signature-money-links competition-links" aria-label="Competition destinations">'+
  '<button type="button" data-competition="grounds">The Grounds</button>'+
  '<button type="button" data-competition="room">Money Room</button>'+
  '<button type="button" data-competition="ticket">Ticket Window</button>'+
  '<button type="button" data-competition="ledger">Ledger</button></nav>';
 shell.innerHTML=links+
  '<section data-competition-panel="ledger"><header class="dcc-simple-head"><h2>Ledger</h2><p>Balances and settlement history</p></header>'+
  '<div class="dcc-simple-numbers"><div><small>OPEN TICKETS</small><strong id="dccSimpleBetCount"></strong></div><div><small>ALL-TIME NET POSITION</small><strong id="dccSimpleNet"></strong></div></div></section>'+
  '<section data-competition-panel="ticket" hidden><section class="dcc-simple-tickets"><div class="dcc-simple-tickets-title"><strong></strong></div><div id="dccSimpleListHost"></div></section></section>'+
  '<section data-competition-panel="room" hidden></section>';
 desk.prepend(shell);
 const panels=Object.fromEntries([...shell.querySelectorAll('[data-competition-panel]')].map(panel=>[panel.dataset.competitionPanel,panel]));
 const form=get('dccPropFormWrap');
 panels.ticket.prepend(form);
 get('dccSimpleListHost').append(get('dccPropList'));
 const legacyNew=get('dccPropNew');
 legacyNew.hidden=true;
 panels.ticket.append(legacyNew);
 shell.append(get('dccPropMessage'));
 get('dccLedgerRecordsLinks').removeAttribute('data-tab');
 const localHistory=get('actionRecords');
 localHistory.querySelector('summary span').textContent='Local game settlements';
 const gameBackup=document.createElement('button');
 const gameBackupStatus=document.createElement('p');
 gameBackup.type='button';
 gameBackup.className='btn-secondary';
 gameBackup.textContent='Export games and bets backup';
 gameBackupStatus.setAttribute('role','status');
 gameBackup.addEventListener('click',()=>{
  try{
   const read=(key,fallback)=>JSON.parse(localStorage.getItem(key)??fallback);
   const data={
    activeW:read('dagger_foursome_active','null'),wHistory:read('dagger_foursome_history','[]'),
    activeG:read('dagger_bbb_active','null'),gHistory:read('dagger_bbb_history','[]')
   };
   const link=document.createElement('a');
   const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
   link.href=url;link.download='dagger-games-and-bets-backup.json';link.click();
   setTimeout(()=>URL.revokeObjectURL(url),1000);
   gameBackupStatus.textContent='Game backup exported.';
  }catch{gameBackupStatus.textContent='Saved games could not be read. Check local storage and try again.';}
 });
 localHistory.append(gameBackup,gameBackupStatus);
 panels.ledger.append(get('dccTicketFinancialHistory'),get('dccRecordedSettlements'),get('dccPropHistoryWrap'),
  localHistory,get('dccLedgerRecordsLinks'),desk.querySelector('.dcc-r66-archive'));

 const room=get('moneyRoomSection');
 if(room){
  room.removeAttribute('data-tab');
  room.classList.remove('hidden-panel');
  room.removeAttribute('inert');
  room.removeAttribute('aria-hidden');
  room.querySelector('.dcc-r95-live-head strong').textContent='Money Room';
  const archive=room.querySelector('.dcc-r95-archive');
  if(archive)panels.ledger.append(archive);
  const groupWagers=get('newWagers');
  groupWagers.querySelector('summary span').textContent='Local group scoring';
  panels.room.append(room,get('dccLiveAction'),groupWagers);
 }
 if(get('dccVisibleTickets'))get('dccVisibleTickets').hidden=true;
 const games=get('gamesMenu');
 games?.querySelector('.games-desk-heading')?.insertAdjacentHTML('afterend',links);

 function show(view){
  if(view==='grounds'){
   document.body.classList.remove('masterpiece-ghost-open');
   get('tab-games')?.click();
   window.scrollTo(0,0);
   return;
  }
  if(!panels[view])return;
  for(const [name,panel] of Object.entries(panels))panel.hidden=name!==view;
  for(const control of shell.querySelectorAll('[data-competition]')){
   if(control.dataset.competition===view)control.setAttribute('aria-current','page');
   else control.removeAttribute('aria-current');
  }
  if(view==='room'&&get('roomScoreSection')?.hidden)get('roomSetup').open=true;
  get('tab-bets')?.click();
  window.scrollTo(0,0);
 }
 document.addEventListener('click',event=>{
  const control=event.target.closest('[data-competition]');
  if(control)show(control.dataset.competition);
 });
 document.addEventListener('dcc:competition',event=>show(event.detail));
 games?.querySelector('[data-competition="grounds"]')?.setAttribute('aria-current','page');

 const invited=get('roomInvitationBanner');
 const syncInvitation=()=>{if(invited&&!invited.hidden)show('room');};
 if(invited)new MutationObserver(syncInvitation).observe(invited,{attributes:true,attributeFilter:['hidden']});

 const sync=()=>{
  get('dccSimpleBetCount').textContent=get('dccPropOpenCount').textContent;
  get('dccSimpleNet').textContent=get('dccPropTotal').textContent;
 };
 const totals=desk.querySelector('.dcc-r66-stats');
 if(totals)new MutationObserver(sync).observe(totals,{childList:true,subtree:true});
 sync();
 shell.querySelector('[data-competition="ledger"]').setAttribute('aria-current','page');
 const requested=new URLSearchParams(location.search).get('signature');
 if(['grounds','ledger','room'].includes(requested))show(requested);
 syncInvitation();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})();
