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
 shell.className='signature-secondary';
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
 const recovery = document.createElement('section');
 recovery.dataset.tab = 'settings';
 recovery.className = 'signature-secondary signature-data-recovery';
 const tools = document.createElement('details');
 const summary = document.createElement('summary');
 summary.textContent = 'Competition backups';
 const vault = desk.querySelector('.dcc-r66-archive');
 vault.querySelector('summary').textContent = 'Saved side bets';
 tools.append(summary, vault, gameBackup, gameBackupStatus);
 recovery.append(tools);
 get('memberRecapSection').before(recovery);
 panels.ledger.append(get('dccTicketFinancialHistory'),get('dccRecordedSettlements'),get('dccPropHistoryWrap'),
  localHistory,get('dccLedgerRecordsLinks'));

 const room=get('moneyRoomSection');
 if(room){
  room.removeAttribute('data-tab');
  room.classList.remove('hidden-panel');
  room.removeAttribute('inert');
  room.removeAttribute('aria-hidden');
  room.querySelector('.dcc-r95-live-head strong').textContent='Money Room';
  const archive=room.querySelector('.dcc-r95-archive');
  if(archive)panels.ledger.append(archive);
  const utility=room.querySelector('.action-room-utilities');
  const actions=document.createElement('details');
  actions.className='action-room-utilities signature-room-records';
  const label=document.createElement('summary');
  label.textContent='Invitations and records';
  actions.append(label,utility.querySelector('.action-room-utility-buttons'));
  utility.replaceWith(actions);
  const groupWagers=get('newWagers');
  groupWagers.querySelector('summary span').textContent='Local group scoring';
  panels.room.append(room,get('dccLiveAction'),groupWagers);
 }
 if(get('dccVisibleTickets'))get('dccVisibleTickets').hidden=true;
 const games=get('gamesMenu');
 const navigation=shell.querySelector('.competition-links');
 const groundsHeading=games?.querySelector('.games-desk-heading');
 const setup=get('roomSetup');
 if(setup){
  const name=setup.querySelector('.room-setup-name');
  const host=setup.querySelector('.room-setup-host');
  const join=setup.querySelector('.room-setup-join');
  host.querySelector('h3').textContent='Set up the match';
  join.querySelector('h3').textContent='Invitation';
  const modes=document.createElement('div');
  modes.className='signature-room-entry';
  modes.setAttribute('role','group');
  modes.setAttribute('aria-label','Room setup');
  const controls=new Map();
  for(const [panel,label] of [[host,'Host a match'],[join,'Join a match']]){
   const button=document.createElement('button');
   button.type='button';
   button.textContent=label;
   button.onclick=()=>selectMode(panel);
   modes.append(button);
   controls.set(panel,button);
  }
  function selectMode(active){
   for(const [panel,button] of controls){
    panel.hidden=active!==panel;
    button.setAttribute('aria-pressed',String(active===panel));
   }
  }
  name.before(modes);
  selectMode(host);
  setup.querySelector('summary span').textContent='Match setup';
  setup.querySelector('summary small').remove();
  const format=get('roomFormat');
  const roster=get('roomPlayers');
  const updateRosterHint=()=>{
   const count={nassau:1,hole:1,vegas:3}[format.value];
   roster.placeholder=count === 1 ? 'Name of one golfer'
    : count === 3 ? 'Three names, separated by commas' : 'One to three names, separated by commas';
  };
  format.addEventListener('change',updateRosterHint);
  updateRosterHint();
 }
 function selectNavigation(view){
  for(const control of navigation.querySelectorAll('[data-competition]')){
   if(control.dataset.competition===view)control.setAttribute('aria-current','page');
   else control.removeAttribute('aria-current');
  }
 }
 function placeNavigation(){
  if(document.body.dataset.activeTab==='games'&&groundsHeading){
   groundsHeading.after(navigation);
   selectNavigation('grounds');
  }else{
   shell.prepend(navigation);
   selectNavigation(Object.keys(panels).find(view=>!panels[view].hidden));
  }
 }
 new MutationObserver(placeNavigation).observe(document.body,{attributes:true,attributeFilter:['data-active-tab']});

 function show(view){
  if(view==='grounds'){
   document.body.classList.remove('masterpiece-ghost-open');
   get('tab-games')?.click();
   placeNavigation();
   window.scrollTo(0,0);
   return;
  }
  if(!panels[view])return;
  for(const [name,panel] of Object.entries(panels))panel.hidden=name!==view;
  if(view==='room'&&get('roomScoreSection')?.hidden)get('roomSetup').open=true;
  get('tab-bets')?.click();
  placeNavigation();
  window.scrollTo(0,0);
 }
 document.addEventListener('click',event=>{
  const control=event.target.closest('[data-competition]');
  if(control)show(control.dataset.competition);
 });
 document.addEventListener('dcc:competition',event=>show(event.detail));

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
 panels.ledger.hidden=false;
 placeNavigation();
 const requested=new URLSearchParams(location.search).get('signature');
 if(['grounds','ledger','room'].includes(requested))show(requested);
 syncInvitation();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})();
