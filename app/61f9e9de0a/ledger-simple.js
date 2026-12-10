/* One Ledger surface backed by the original ticket, payment, and room engines. */
(function(){
'use strict';
const $=id=>document.getElementById(id);
function mount(){
 const desk=$('dccPropBets');
 if(!desk||$('dccSimpleLedger'))return;
 desk.classList.add('dcc-simple-ledger');
 const stylesheet=document.createElement('link');
 stylesheet.rel='stylesheet';
 stylesheet.href='./app/61f9e9de0a/signature-money.css';
 document.head.append(stylesheet);
 const branding='<div class="signature-money-brand"><img src="dcc-brand-transparent.png" alt="Dagger Country Club"><img src="dcc-approved-seal.png" alt="Dagger circular seal"></div>';
 const games=document.querySelector('#gamesMenu .games-desk-heading');
 if(games){
  games.classList.add('signature-money-hero');
  games.insertAdjacentHTML('afterbegin',branding);
  games.insertAdjacentHTML('afterend','<nav class="signature-money-links signature-games-tabs" aria-label="Games services"><button type="button" data-games-ledger>Ledger</button><button type="button" data-games-room>Money Room</button></nav>');
 }

 const shell=document.createElement('div');
 shell.id='dccSimpleLedger';
 shell.innerHTML='<header class="dcc-simple-head signature-money-hero">'+branding+'<h2>The Ledger</h2><p>Recorded wagers and settlements</p></header>'+
  '<nav class="signature-money-links" aria-label="Competition services"><button type="button" data-money-games>Games</button><button type="button" data-money-room>Money Room</button><a href="./?signature=trip">Trip Treasury</a></nav>'+
  '<div class="dcc-simple-numbers"><div><small>OPEN BETS</small><strong id="dccSimpleBetCount">0</strong></div><div><small>ALL-TIME NET POSITION</small><strong id="dccSimpleNet">$0.00</strong></div></div>'+
  '<section class="dcc-simple-tickets"><div class="dcc-simple-tickets-title"><strong>My Tickets</strong><div id="dccSimpleTicketAction"></div></div><div id="dccSimpleListHost"></div></section>'+
  '<details class="dcc-simple-room"><summary>Live Money Room</summary><div id="dccSimpleRoomHost"></div></details>';
 desk.prepend(shell);
 const tickets=shell.querySelector('.dcc-simple-tickets');
 $('dccSimpleTicketAction').append($('dccPropNew'));
 $('dccSimpleListHost').append($('dccPropList'));
 tickets.append($('dccRecordedSettlements'),$('dccPropHistoryWrap'));
 const form=$('dccPropFormWrap');
 shell.insertBefore(form,tickets);
 const room=$('moneyRoomSection');
 if(room){
  const roomHeader=room.querySelector('.dcc-r95-live-head');
  roomHeader?.classList.add('signature-money-hero');
  roomHeader?.insertAdjacentHTML('afterbegin',branding);
  roomHeader?.insertAdjacentHTML('afterend',
   '<nav class="signature-money-links signature-room-tabs" aria-label="Money Room views">'+
   '<button type="button" aria-current="page" data-room-view="room">Money Room</button>'+
   '<button type="button" data-room-view="games">Games</button>'+
   '<button type="button" data-room-view="ledger">Ledger</button>'+
   '<button type="button" data-room-view="details">Details</button></nav>');
  room.querySelector('.signature-room-tabs')?.addEventListener('click',event=>{
   const view=event.target.closest('[data-room-view]')?.dataset.roomView;
   if(view==='games')$('tab-games')?.click();
   if(view==='room')roomHeader.scrollIntoView({block:'start'});
   if(view==='ledger'){
    shell.querySelector('.dcc-simple-room').open=false;
    shell.querySelector('.dcc-simple-head').scrollIntoView({block:'start'});
   }
   if(view==='details'){
    const details=$('roomScoreSection').hidden?$('roomSetup'):room.querySelector('.game-live');
    if(details){details.open=true;details.scrollIntoView({block:'start'});}
   }
  });
  room.removeAttribute('data-tab');
  room.classList.remove('hidden-panel');
  room.removeAttribute('inert');
  room.removeAttribute('aria-hidden');
  $('dccSimpleRoomHost').append(room);
 }
 const old=$('dccVisibleTickets');
 if(old)old.hidden=true;
 // Open the same connected room from every entrance, including invite recovery.
 function openRoom(){
  const drawer=shell.querySelector('.dcc-simple-room');
  if(drawer)drawer.open=true;
 }
 shell.querySelector('[data-money-games]').addEventListener('click',()=>$('tab-games')?.click());
 shell.querySelector('[data-money-room]').addEventListener('click',()=>{
  openRoom();
  room?.scrollIntoView({block:'start'});
 });
 document.addEventListener('click',event=>{
  if(event.target.closest('[data-dcc-go="money"],[data-dcc-door="money"],#dccGamesMoneyRoom,[data-r62-open="roomSetup"]'))openRoom();
 },true);
 document.querySelector('[data-games-ledger]')?.addEventListener('click',()=>{
  const drawer=shell.querySelector('.dcc-simple-room');
  drawer.open=false;
  $('tab-bets')?.click();
  shell.querySelector('.dcc-simple-head').scrollIntoView({block:'start'});
 });
 document.querySelector('[data-games-room]')?.addEventListener('click',()=>{
  $('tab-bets')?.click();
  openRoom();
  room?.querySelector('[data-r62-open="roomSetup"]')?.click();
  room?.scrollIntoView({block:'start'});
 });
 const live=$('roomScoreSection');
 const invited=$('roomInvitationBanner');
 const syncRoom=()=>{if(live&&!live.hidden||invited&&!invited.hidden)openRoom();};
 const roomObserver=new MutationObserver(syncRoom);
 for(const node of [live,invited])if(node)roomObserver.observe(node,{attributes:true,attributeFilter:['hidden']});
 syncRoom();
 const sync=()=>{
  $('dccSimpleBetCount').textContent=$('dccPropOpenCount')?.textContent||'0';
  $('dccSimpleNet').textContent=$('dccPropTotal')?.textContent||'$0.00';
 };
 const totals=desk.querySelector('.dcc-r66-stats');
 if(totals)new MutationObserver(sync).observe(totals,{childList:true,subtree:true});
 sync();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})();
