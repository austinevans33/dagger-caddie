import {invitationConfirmed, renderRoomHeadquarters} from './signature-room.js';
import {installBingoMoney} from './bbb-money.js?v=ledger-layout-1';
import {installLedgerSettlement} from './ledger-settlement.js';
installLedgerSettlement(window);
installBingoMoney();
import {firebaseConfig} from './firebase-config.js';
import {readActiveRound} from './starters-desk-session.js';
import {readSoloCard} from './solo-scorecard.js?v=premium-paper-9';
import {createRoomSession,singleFlight,invitationFrom} from './room-session.js';
import {createInvitationSharing, drawInvitationQr} from './invitation-qr.js';
import {rememberRoom,forgetRoom,recoverRoom,readWithDeadline,saveRoomArchive} from './room-recovery.js';
const roomStore={getItem:key=>localStorage.getItem(key),setItem:(key,value)=>localStorage.setItem(key,value),removeItem:key=>localStorage.removeItem(key)};
const invitationSharing=createInvitationSharing();

const $=id=>document.getElementById(id);
function memberRoomName(account){
 if(!account || account.isAnonymous) return '';
 const name=account.displayName?.trim() || '';
 return name.length<=24 ? name : '';
}
function roomScorecardName(account){
 return $('roomMe').value.trim()||memberRoomName(account);
}
function showRoomIdentity(account){
 const name=memberRoomName(account);
 const field=$('roomMe');
 const label=field.labels[0];
 field.placeholder=name || 'Name on the scorecard';
 label.textContent=name ? 'Scorecard name (optional override)' : 'Your scorecard name';
 $('roomQuickName').placeholder=name || 'Optional display name';
}
const status=t=>{$('roomStatus').textContent=t;};
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=v=>(v>=0?'+':'−')+'$'+Math.abs(v).toFixed(2);
const isConfigured=firebaseConfig&&firebaseConfig.apiKey&&firebaseConfig.projectId;
let db=null,auth=null,functions=null,room=null,roomId='',invite='',roomUnsub=null,user=null,host=false,session=null;
let connectionVersion=0,actionVersion=0,navigationVersion=0,authInitialized=false,roomServerFresh=false;
// All Heart may propose opening a manual ticket only for this live round.
export function confirmedDareRoomPlayers(roundIdentity, hole) {
 const uid=auth?.currentUser?.uid;
 if(!roomServerFresh || !uid || room?.hostUid!==uid || room.archived ||
    !roundIdentity || room.roundIdentity!==roundIdentity ||
    !Number.isInteger(hole) || hole<1 || hole>18 || room.holes?.[hole] ||
    !Array.isArray(room.players) || room.players.length<2 || room.players.length>4) return 0;
 return room.players.length;
}

document.addEventListener('click',event=>{
 if(!event.isTrusted)return;
 if(event.target.closest?.('[id^="tab-"]'))navigationVersion++;
 if(event.target.closest?.('#roomSetup > summary'))actionVersion++;
},true);
document.addEventListener('input',event=>{if(event.isTrusted&&(event.target.closest?.('#roomSetup')||event.target.id==='roomQuickName'))actionVersion++;},true);
function assertOperation(version,uid){session.assertIdentity(uid);if(version!==actionVersion)throw Error('A newer room action has taken over.');}


// QR appears on the scorekeeper's phone; guests never receive a host QR panel.
let displayedQrLink = '';
function syncHostQr() {
 const anchor = $('roomShareCurrent')?.closest('.action-room-utilities');
 if (!anchor) return;
 let panel = $('roomHostQr');
 if (!host || !roomServerFresh || !roomId || !invite || room?.archived) {
  if (panel) panel.remove();
  displayedQrLink = '';
  return;
 }
 if (!panel) {
  panel = document.createElement('details');
  panel.id = 'roomHostQr';
  panel.open = !invitationConfirmed(roomId, room.players.slice(1));
  const heading = document.createElement('summary');
  heading.textContent = 'Invite players';
  const body = document.createElement('div');
  body.className = 'sr-invite-body';
  const canvas = document.createElement('canvas');
  canvas.id = 'roomHostQrCanvas';
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'Money Room invitation QR code');
  const options = document.createElement('div');
  const label = document.createElement('label');
  label.textContent = 'Room code';
  const code = document.createElement('input');
  code.type = 'text';
  code.readOnly = true;
  code.value = roomId + ':' + invite;
  label.append(code);
  const share = document.createElement('button');
  share.type = 'button';
  share.textContent = 'Share invitation';
  share.onclick = () => $('roomShareCurrent').click();
  options.append(label, share);
  body.append(canvas, options);
  panel.append(heading, body);
  const statusLine = $('roomStatus');
  if (statusLine) statusLine.before(panel);
  else anchor.prepend(panel);
 }
 const link = roomLink();
 if (displayedQrLink !== link) {
  try { drawInvitationQr($('roomHostQrCanvas'), link);displayedQrLink = link; }
  catch { panel.remove(); displayedQrLink = ''; status('QR display unavailable. Use Share Match Invitation instead.'); }
 }
}

function compute(model){
 const players=model.players||[];const n=players.length,holes=model.holes||{},stake=Number(model.stake)||0;
 const totals=Array(n).fill(0),ledger=[];let carry=1,settled=0;
 let cumulativeMatch=0;
 // Skins cannot award later holes until every preceding hole is scored.
 // Otherwise a late score correction can rewrite money already shown as won.
 let skinsSequenceComplete=true,skinsBlockedByGap=false;
 const segs=[{from:1,to:9,finished:false},{from:10,to:18,finished:false},{from:1,to:18,finished:false}];
 for(let hole=1;hole<=18;hole++){
   const scores=holes[hole];const valid=Array.isArray(scores)&&scores.length===n&&scores.every(v=>Number.isInteger(v)&&v>=1&&v<=20);
   let event='—';
   if(!valid&&model.format==='skins')skinsSequenceComplete=false;
   if(valid){
     settled++;
     if(model.format==='skins'){
       if(!skinsSequenceComplete){skinsBlockedByGap=true;event='Pending earlier hole · skins not settled';}
       else {
        const low=Math.min(...scores), winners=scores.map((x,i)=>x===low?i:-1).filter(i=>i>=0);
        if(winners.length===1){const win=winners[0],pot=stake*carry;totals[win]+=(n-1)*pot;for(let i=0;i<n;i++)if(i!==win)totals[i]-=pot;event=players[win]+' · '+carry+' skin'+(carry===1?'':'s');carry=1;}
        else{event='Tie · carry '+carry+' → '+(carry+1);carry++;}
       }
     } else if(model.format==='hole'){
       if(scores[0]===scores[1])event='Halved';else{const w=scores[0]<scores[1]?0:1;totals[w]+=stake;totals[1-w]-=stake;cumulativeMatch+=w===0?1:-1;event=players[w]+' wins';}
     } else if(model.format==='vegas'){
       const a=Math.min(scores[0],scores[1])*10+Math.max(scores[0],scores[1]),b=Math.min(scores[2],scores[3])*10+Math.max(scores[2],scores[3]);const diff=(b-a)*stake;
       totals[0]+=diff/2;totals[1]+=diff/2;totals[2]-=diff/2;totals[3]-=diff/2;event=a+'–'+b+' · '+(diff===0?'Tie':diff>0?'Team 1':'Team 2');
     } else if(model.format==='nassau'){
       event=scores[0]===scores[1]?'Halved':players[scores[0]<scores[1]?0:1]+' wins hole';
     }
   }
   // Nassau settlements are provisional until all holes in a segment are entered.
   if(model.format==='nassau'&&n===2){
     for(const seg of segs){if(seg.to!==hole)continue;let diff=0,count=0;for(let k=seg.from;k<=seg.to;k++){const v=holes[k];if(Array.isArray(v)&&v.length===2&&v.every(x=>Number.isInteger(x)&&x>=1&&x<=20)){count++;diff+=v[0]<v[1]?1:v[0]>v[1]?-1:0;}}
       if(count===seg.to-seg.from+1){seg.finished=true;if(diff!==0){const w=diff>0?0:1;totals[w]+=stake;totals[1-w]-=stake;event+=' · Nassau segment settled';}}}}
   ledger.push({hole,scores:valid?scores:null,event,totals:[...totals],carry});
 }
 return {totals,carry,settled,ledger,matchDiff:cumulativeMatch,skinsPending:model.format==='skins'&&skinsBlockedByGap};
}
function roomLabel(){const me=user?.uid||'';return (me===room?.hostUid?'Scorekeeper':'Read-only member');}
let lastRenderedRoomId=null;
function render(){
 if(!room)return;
 const sameRoom=lastRenderedRoomId===roomId;
 const selectedHole=sameRoom?Number($('roomHole').value):NaN;
 // Keep a scorekeeper's unsaved draft intact if a background snapshot arrives.
 const editingScore=sameRoom&&$('roomScoreRows')?.contains(document.activeElement);
 const draftScores=editingScore?[...$('roomScoreRows').querySelectorAll('input')].map(input=>input.value):null;
 lastRenderedRoomId=roomId;
 host=!!(user?.uid===room.hostUid);
 invitationSharing.prepare(roomLink());
 if(user?.uid&&roomId&&invite){
  if(!room.archived&&!rememberRoom(roomStore,{uid:user.uid,id:roomId,invite,name:(roomScorecardName(user)||room.hostName||'Guest').slice(0,24)}))status('Live room connected. Save your invitation link; this browser cannot remember the room.');
 }
 $('roomScoreSection').hidden=false;
 $('roomEditor').hidden=!host||!!room.archived||!roomServerFresh; $('roomSpectator').hidden=host;
 syncHostQr();
 $('roomInvitationBanner').hidden=true;
 $('roomSetup').open=false;
 
  // THE ACTION — Clear live match identity and role.
  const roleName = host ? 'OFFICIAL SCOREKEEPER' : 'LIVE SPECTATOR';
  const matchState = room.archived ? 'MATCH ARCHIVED' : 'MATCH IN PROGRESS';

  $('roomWho').textContent =
    `${matchState} · ${roleName}\n` +
    `${room.players.join(' vs ')}\n` +
    (room.round?.selection?room.round.selection.course.name+' · '+room.round.selection.tee.name+'\n':'') +
    `${room.format.toUpperCase()} · $${room.stake} per unit`;

  $('roomWho').style.whiteSpace = 'pre-line';
  $('roomWho').style.background = host ? '#193d2d' : '#eee3cd';
  $('roomWho').style.color = host ? '#fff4dc' : '#193d2d';
  $('roomWho').style.border = '1px solid #b79c62';
  $('roomWho').style.borderLeft = '4px solid #b79c62';
  $('roomWho').style.fontWeight = '700';
  $('roomWho').style.lineHeight = '1.9';
  $('roomWho').style.padding = '14px';

 $('roomHostName').value=room.hostName||'Scorekeeper';
 if(!sameRoom||$('roomHole').options.length!==18){
  $('roomHole').innerHTML=Array.from({length:18},(_,i)=>`<option value="${i+1}">Hole ${i+1}</option>`).join('');
 }
 const pending=Array.from({length:18},(_,i)=>i+1).find(i=>!room.holes?.[i])||18;
 $('roomHole').value=String(Number.isInteger(selectedHole)&&selectedHole>=1&&selectedHole<=18?selectedHole:pending);
 $('roomScoreHead').innerHTML='<tr><th>Player</th><th>Strokes</th></tr>';
 const h=Number($('roomHole').value);
 // Leave the currently focused score input mounted. Rebuilding its DOM would
 // dismiss the phone keyboard and interrupt the scorekeeper mid-entry.
 if(!(draftScores&&host&&!room.archived&&h===selectedHole&&draftScores.length===room.players.length))buildInputs(h);
 const x=compute(room);
 renderRoomHeadquarters({id:roomId,model:room,results:x,host,self:roomScorecardName(user)||'Guest',serverFresh:roomServerFresh});
 renderFinishSummary(room,x);
 $('roomStandings').textContent=room.players.map((name,i)=>`${name}: ${money(x.totals[i])}`).join(' · ')+(room.format==='skins'?(x.skinsPending?' · Later skins awaiting missing earlier scores':` · ${x.carry} skin(s) in next pot`):'')+` · ${x.settled} holes scored`;
 $('roomFormatDisplay').textContent=room.format.toUpperCase();$('roomStakeDisplay').textContent='$'+room.stake;$('roomNextDisplay').textContent=String(pending);
 const lead=x.totals.reduce((a,v,i)=>v>x.totals[a]?i:a,0);
 const leader=room.players[lead], loser=room.players.reduce((a,n,i)=>x.totals[i]<x.totals[a]?i:a,0);
 const banter= x.settled===0?'The committee is awaiting the first score. Keith suggests everyone finish warming up their excuses.':
     x.totals.every(v=>v===0)?'Keith: Nobody has won anything yet. This is a remarkable amount of administration for absolutely no profit.':
     'Keith: '+leader+' has the lead. '+room.players[loser]+', your golf is currently a charitable donation with a dress code.';
 $('roomCaddieBanter').textContent=banter;
 $('roomTotalsCards').innerHTML=room.players.map((name,i)=>`<div class="betbox"><strong>${esc(name)}</strong><span style="font-size:17px">${money(x.totals[i])}</span></div>`).join('');
 $('roomLedgerHead').innerHTML='<tr><th>Hole</th>'+room.players.map(n=>'<th>'+esc(n)+'</th>').join('')+'<th>Result</th>'+room.players.map(n=>'<th>'+esc(n)+' $</th>').join('')+'</tr>';
 $('roomLedgerBody').innerHTML=x.ledger.map(row=>'<tr><td>'+row.hole+'</td>'+room.players.map((_,i)=>'<td>'+(row.scores?row.scores[i]:'—')+'</td>').join('')+'<td>'+esc(row.event)+'</td>'+room.players.map((_,i)=>'<td>'+(row.scores?money(row.totals[i]):'—')+'</td>').join('')+'</tr>').join('');
 // A DOM card for each of 18 holes. No narrow multi-column table on iPhone.
   const ledgerRoot=$('roomLedgerCards');
  ledgerRoot.replaceChildren();

  // Keep completed holes visible and unplayed holes collapsible.
  const futureHoles = document.createElement('details');
  futureHoles.className = 'ledger-detail';
  futureHoles.style.marginTop = '12px';

  const futureSummary = document.createElement('summary');
  futureSummary.textContent = 'Show unplayed holes';
  futureHoles.append(futureSummary);

  const futureList = document.createElement('div');
  futureList.className = 'ledger-cards';
  futureHoles.append(futureList);
 for(const row of x.ledger){
  const card=document.createElement('article');card.className='ledger-hole'+(row.scores?'':' pending');card.setAttribute('role','listitem');
  const header=document.createElement('div');header.className='ledger-hole-head';
  const number=document.createElement('strong');number.textContent='Hole '+row.hole;
  const event=document.createElement('span');event.textContent=row.scores?row.event:'Not scored';header.append(number,event);card.append(header);
  if(row.scores){
   room.players.forEach((name,i)=>{const line=document.createElement('div');line.className='ledger-line';const player=document.createElement('span');player.textContent=name;const strokes=document.createElement('span');strokes.textContent=row.scores[i]+' strokes';line.append(player,strokes);card.append(line);});
   const balance=document.createElement('div');balance.className='ledger-balances';
   room.players.forEach((name,i)=>{const chip=document.createElement('span');chip.textContent=name+': '+money(row.totals[i]);balance.append(chip);});card.append(balance);
  }else{const msg=document.createElement('div');msg.className='game-note';msg.textContent='Awaiting scores';card.append(msg);}
     if (row.scores) {
     ledgerRoot.append(card);
   } else {
     futureList.append(card);
   }
 }
  if (futureList.children.length) {
    futureSummary.textContent =
      'Show ' + futureList.children.length + ' unplayed holes';
    ledgerRoot.append(futureHoles);
  }

  if (!ledgerRoot.querySelector('.ledger-hole:not(.pending)')) {
    const emptyMessage = document.createElement('p');
    emptyMessage.className = 'game-note';
    emptyMessage.textContent =
      'The official ledger is ready. Record the first hole to begin.';
    ledgerRoot.prepend(emptyMessage);
  }
 $('roomAudit').textContent=room.lastChange?`Last updated ${new Date(room.lastChange).toLocaleString()} by ${room.lastEditor||'scorekeeper'}. Score history includes the current official value for each hole.`:'';
 $('roomSaveHole').disabled=!host||room.archived||!roomServerFresh;
 $('roomUndoHole').disabled=!host||room.archived||!x.settled||!roomServerFresh;
 $('roomFinish').disabled=!host||room.archived||!roomServerFresh;
 $('roomHole').disabled=!host||room.archived||!roomServerFresh;
 }
function personalScoreForRoomHole(hole){
 if(!host||!roomServerFresh||!room?.roundIdentity||room.players[0]!==room.hostName)return null;
 const round=readActiveRound(roomStore);
 if(!round)return null;
 const {course,tee}=round.selection;
 const identity=[course.providerCourseId,tee.providerTeeId,round.selectedAt].join('|');
 if(room.roundIdentity!==identity)return null;
 const card=readSoloCard(roomStore);
 return card?.identity===identity?card.scores[hole-1]:null;
}
function buildInputs(h){const scores=room?.holes?.[h]||[];
 const hostStroke=personalScoreForRoomHole(h);$('roomScoreRows').innerHTML='';(room?.players||[]).forEach((name,i)=>{const tr=document.createElement('tr'),first=document.createElement('td'),td=document.createElement('td'),input=document.createElement('input'),wrap=document.createElement('div');first.textContent=name;input.type='number';input.min='1';input.max='20';input.inputMode='numeric';input.dataset.player=String(i);input.value=scores[i]??(i===0?hostStroke:null)??'';input.disabled=!host||room.archived||!roomServerFresh;wrap.className='room-score-step';
const step=(sign)=>{const b=document.createElement('button');b.type='button';b.textContent=sign===1?'+':'−';b.disabled=!host||room.archived||!roomServerFresh;b.setAttribute('aria-label',(sign===1?'Increase ':'Decrease ')+name+' score');b.onclick=()=>{input.value=String(Math.max(1,Math.min(20,(Number(input.value)||4)+sign)));};return b;};wrap.append(step(-1),input,step(1));td.append(wrap);tr.append(first,td);$('roomScoreRows').append(tr);});}
$('roomHole').onchange=()=>{if(room)buildInputs(Number($('roomHole').value));};
function archiveLocal(){
 if(!room||!roomId)return;
 try{
  saveRoomArchive(roomStore,{...room,roomId,ended:Date.now(),payouts:compute(room).totals});
  renderMatchHistory();
  window.dispatchEvent(new CustomEvent('dagger:money-room-archive-updated',{detail:{roomId,archived:!!room.archived}}));
  return true;
 }catch(e){status('Match ended, but this phone could not save a local copy: '+e.message);return false;}
}
function settlementLabel(model,x){
 const pending=model.format==='skins'?(x.skinsPending?' · later skins pending earlier hole scores':x.carry>1?' · '+(x.carry-1)+' carried skin(s) unawarded':''):'';
 return x.settled+'/18 holes scored'+pending;
}
function renderFinishSummary(model,x){
 const panel=$('roomFinalSummary');
 if(!panel)return;
 panel.hidden=!model.archived;
 if(!model.archived)return;
 $('roomFinalStatus').textContent=x.skinsPending?'ARCHIVED · INCOMPLETE SKINS':x.settled===18?'OFFICIAL FINAL RESULT':'ARCHIVED · PARTIAL MATCH';
 $('roomFinalMeta').textContent=model.format.toUpperCase()+' · '+settlementLabel(model,x)+' · $'+model.stake+' per unit';
 $('roomFinalPayouts').replaceChildren();
 if(model.format==='nassau'&&x.settled<18){$('roomFinalStatus').textContent='ARCHIVED · INCOMPLETE NASSAU';$('roomFinalMeta').textContent='Not a final settlement · '+settlementLabel(model,x)+' · back-nine/overall may be pending';}
 if(model.format==='skins'&&x.skinsPending)$('roomFinalMeta').textContent='Not a final settlement · '+settlementLabel(model,x);
 model.players.forEach((name,i)=>{
  const row=document.createElement('div');row.className='ledger-line';
  const player=document.createElement('span');player.textContent=name;
  const payout=document.createElement('strong');payout.textContent=money(x.totals[i]);
  row.append(player,payout);$('roomFinalPayouts').append(row);
 });
}
function renderMatchHistory(){
 const list=$('roomMatchHistoryList');if(!list)return;
 list.replaceChildren();
 let records=[];
 try{records=JSON.parse(localStorage.getItem('dagger_room_archives')||'[]');if(!Array.isArray(records))records=[];}catch{}
 const valid=records.filter(v=>v&&Array.isArray(v.players)&&v.roomId).sort((a,b)=>(b.ended||0)-(a.ended||0));
 $('roomMatchHistoryCount').textContent=valid.length+' saved on this phone';
 if(!valid.length){const p=document.createElement('p');p.className='game-note';p.textContent='Completed matches saved on this phone will appear here.';list.append(p);return;}
 valid.slice(0,12).forEach(record=>{
  const card=document.createElement('details');card.className='ledger-detail';
  const title=document.createElement('summary');
  title.textContent=record.players.join(' vs ')+' · '+(record.format||'match').toUpperCase()+' · '+new Date(record.ended||record.created).toLocaleDateString();
  card.append(title);
  const body=document.createElement('div');body.className='ledger-hole';
  const x=compute(record);
  const note=document.createElement('p');note.className='game-note';note.textContent=((record.format==='nassau'&&x.settled<18)?'INCOMPLETE NASSAU · NOT FINAL · ':x.skinsPending?'INCOMPLETE SKINS · NOT FINAL · ':'')+settlementLabel(record,x);body.append(note);
  record.players.forEach((name,i)=>{const line=document.createElement('div');line.className='ledger-line';const label=document.createElement('span');label.textContent=name;const amount=document.createElement('strong');amount.textContent=money(x.totals[i]);line.append(label,amount);body.append(line);});
  const holes=document.createElement('details');holes.className='ledger-detail';
  const holeTitle=document.createElement('summary');holeTitle.textContent='Review hole-by-hole results';holes.append(holeTitle);
  x.ledger.filter(row=>row.scores).forEach(row=>{
   const line=document.createElement('div');line.className='ledger-line';
   const label=document.createElement('span');label.textContent='Hole '+row.hole+' · '+row.event;
   const values=document.createElement('span');values.textContent=row.scores.join(' – ');
   line.append(label,values);holes.append(line);
  });
  body.append(holes);
  card.append(body);list.append(card);
 });
}
function roomLink(){const url=new URL(window.location.href);url.search='';url.hash='';url.searchParams.set('room',roomId);url.searchParams.set('invite',invite);return url.toString();}
function parseInvite(input){return invitationFrom(input)||{id:'',code:''};}
const rand=(size)=>{const a=new Uint8Array(size);crypto.getRandomValues(a);return [...a].map(b=>b.toString(16).padStart(2,'0')).join('');};
function lockRoom(message){
 roomServerFresh=false;
 $('roomEditor').hidden=true;
 for(const id of ['roomSaveHole','roomUndoHole','roomFinish','roomHole'])$(id).disabled=true;
 $('roomHostQr')?.remove();displayedQrLink='';
 if(room&&$('roomScoreSection').querySelector('.sr-headquarters')){
  renderRoomHeadquarters({id:roomId,model:room,results:compute(room),host,self:roomScorecardName(user)||'Guest',serverFresh:false});
 }
 if(message)status(message);
}
async function connect(id,{recovering=false}={}){
 if(roomUnsub)roomUnsub();
 roomUnsub=null;
 // A previous room's controls must never survive the gap while connecting
 // to a different room, even before Firestore sends its first snapshot.
 lockRoom();
 roomId=id;
 const version=++connectionVersion,uid=auth.currentUser?.uid;
 // Do not report a room as connected until a non-cached Firebase snapshot
 // confirms the listener is permitted and the shared document exists.
 let firstConfirmed=false;
 try{
  await readWithDeadline(()=>new Promise((resolve,reject)=>{
   const {doc,onSnapshot}=functions;
   let settled=false;
   const fail=error=>{if(settled)return;settled=true;reject(error);};
   const succeed=()=>{if(settled)return;settled=true;resolve();};
   const disconnect=message=>{
    if(version!==connectionVersion)return;
    ++connectionVersion;
    if(roomUnsub){roomUnsub();roomUnsub=null;}
    roomId='';room=null;host=false;roomServerFresh=false;
    $('roomScoreSection').hidden=true;
    $('roomEditor').hidden=true;
    $('roomSaveHole').disabled=true;
    $('roomUndoHole').disabled=true;
    $('roomFinish').disabled=true;
    $('roomHostQr')?.remove();displayedQrLink='';
    status(message+' Open the invitation again or reload to reconnect.');
   };
   // Firestore must emit metadata-only cache/server transitions, not just score changes.
   // Without this option the offline lockout can miss a lost connection.
   const unsubscribe=onSnapshot(doc(db,'rooms',id),{includeMetadataChanges:true},snap=>{
    if(version!==connectionVersion||auth.currentUser?.uid!==uid)return;
    // Firebase can initially report an empty local cache before the server
    // confirms a perfectly valid room. Never reject an invite from cache alone.
    // Cache-only snapshots mean the server is unverified: lock scoring and QR.
    if(!navigator.onLine||snap.metadata?.fromCache){
     lockRoom('Waiting for the live Money Room server… Scoring is locked until reconnected.');
     return;
    }
    if(!snap.exists()){
     if(firstConfirmed)disconnect('Live room disappeared. Scoring has stopped.');
     else fail(Error('Money Room no longer exists or access was denied.'));
     return;
    }
    // A local score write may temporarily have pendingWrites even with an
    // established live server connection. Do not flash the host QR or editor
    // off for a normal save; also never promote an unconfirmed room to LIVE.
    if(snap.metadata?.hasPendingWrites){
     status(roomServerFresh?'Saving to the connected Money Room…':'Waiting for the live Money Room server…');
     return;
    }
    roomServerFresh=true;
    room=snap.data();
    if(recovering&&room.invite!==invite){fail(Error('The saved invitation no longer matches this room.'));return;}
    if(!firstConfirmed&&room.archived&&!recovering){fail(Error('This Money Room has already finished. Ask the host for a new QR code.'));return;}
    firstConfirmed=true;
    const archived=room.archived&&archiveLocal();
    if(archived)forgetRoom(roomStore,uid,id);
    render();
    if(!room.archived||archived)status('LIVE · Server-confirmed room · '+roomLabel());
    succeed();
   },error=>{if(firstConfirmed)disconnect('Live room disconnected: '+error.message+'. Scoring has stopped.');else fail(error);});
   roomUnsub=unsubscribe;
  }));
 }catch(error){
  if(version===connectionVersion&&!firstConfirmed){
   ++connectionVersion;
   if(roomUnsub){roomUnsub();roomUnsub=null;}
   if(roomId===id){roomId='';room=null;host=false;roomServerFresh=false;}
   $('roomScoreSection').hidden=true;
   $('roomEditor').hidden=true;
  }
  throw error;
 }
}
async function create(){const attempt=++actionVersion;try{
 await initialization;
 if(!session)throw Error('Live syncing is not configured. Follow SETUP_FIREBASE.md.');
 user=await session.current();const operationUid=user.uid;
 const me=roomScorecardName(user);const others=$('roomPlayers').value.split(',').map(x=>x.trim()).filter(Boolean);const players=[me,...others];
 const format=$('roomFormat').value,needed=format==='vegas'?4:format==='hole'||format==='nassau'?2:null;
 if(!me||players.length<2||players.length>4||new Set(players.map(n=>n.toLowerCase())).size!==players.length)throw Error('Enter 2–4 distinct golfer names including yourself.');
 if(needed&&players.length!==needed)throw Error(`${format} requires ${needed} players.`);
 const stake=Number($('roomStake').value);if(!Number.isFinite(stake)||stake<0||stake>10000)throw Error('Invalid stake.');
 const selectedRound=readActiveRound(roomStore);
 const roundContext=selectedRound?{round:selectedRound,roundIdentity:selectedRound.selection.course.providerCourseId+'|'+selectedRound.selection.tee.providerTeeId+'|'+selectedRound.selectedAt}:{};
 const {doc,setDoc}=functions;const id=rand(16),code=rand(8);const model={...roundContext,name:'Dagger Country Club Money Room',hostUid:user.uid,hostName:me,players,format,stake,invite:code,holes:{},archived:false,created:Date.now(),lastChange:Date.now(),lastEditor:me};
 await readWithDeadline(()=>setDoc(doc(db,'rooms',id),model));assertOperation(attempt,operationUid);await readWithDeadline(()=>setDoc(doc(db,'rooms',id,'members',user.uid),{uid:user.uid,name:me,invite:code,joined:Date.now()}));assertOperation(attempt,operationUid);invite=code;room=model;$('roomCode').value=id+':'+code;await connect(id);assertOperation(attempt,operationUid);status('Money Room created and LIVE. You are the ONLY scorekeeper. Share the QR invitation.');
 }catch(e){if(attempt===actionVersion)status('Could not confirm room creation: '+e.message+(e.code==='unavailable'?' The network timed out; check your connection before starting another room.':'')+' No new room was confirmed on this phone.');}}
async function join(){
 const attempt=++actionVersion;
 let stage='validation';
 try{
  stage='connection-startup';
  status('Preparing secure connection to the Money Room…');
  await initialization;
  if(attempt!==actionVersion)return;
  stage='validation';
  if(!session)throw Error('Live syncing is not configured. Follow SETUP_FIREBASE.md.');
 user=await session.current();const operationUid=user.uid;
  const {id,code}=parseInvite($('roomCode').value);
  if(!/^[0-9a-f]{32}$/.test(id)||!/^[0-9a-f]{16}$/.test(code))throw Error('Paste the complete invitation link or ID:code.');
  const name=roomScorecardName(user)||'Guest';if(name.length>24)throw Error('Name is too long.');
  if(!user?.uid)throw Error('Anonymous authentication did not finish. Reload the app.');
  stage='member-registration';status('Verifying invitation and registering your membership…');
  const {doc,setDoc,getDocFromServer}=functions;
  const memberRef=doc(db,'rooms',id,'members',user.uid);
  await readWithDeadline(()=>setDoc(memberRef,{uid:operationUid,name,invite:code,joined:Date.now()}));
  assertOperation(attempt,operationUid);
  stage='room-access';status('Membership accepted. Verifying the live scorecard…');
  const snapshot=await readWithDeadline(()=>getDocFromServer(doc(db,'rooms',id)));
  assertOperation(attempt,operationUid);
  if(!snapshot.exists())throw Error('Room not found. Ask the scorekeeper for a new invitation.');
  if(snapshot.data()?.archived)throw Error('This Money Room is already archived. Ask the host to start a new room.');
  invite=code;roomId=id;room=snapshot.data();
  stage='live-subscription';await connect(id);assertOperation(attempt,operationUid);status('LIVE · Membership verified and shared scorecard connected.');
 }catch(e){
  if(attempt!==actionVersion)return;
  let hint=e.code==='unavailable'?' Connection verification timed out. Check your signal and tap Join again.':'';
  if(e.code==='permission-denied'||/permissions/i.test(e.message)){
   hint=stage==='member-registration'?' The invite may be old or the member security rules may need updating. Confirm that your host sent the link for the currently active room.':' The membership was accepted, but the room read was denied. Check the published Firestore rules.';
  }
  if(incomingInvitation){$('roomInvitationBanner').hidden=false;$('roomQuickJoin').disabled=false;}
  status('Unable to join ('+stage+'): '+e.message+hint+' · If this continues, send this exact message to the caddie developer.');
 }
}
const createOnce=singleFlight(create),joinOnce=singleFlight(join);
$('roomCreate').onclick=createOnce;$('roomJoin').onclick=joinOnce;
$('roomQuickJoin').onclick=()=>{$('roomMe').value=$('roomQuickName').value.trim();$('roomQuickJoin').disabled=true;joinOnce();};
const shareInvite=async(qr=false)=>{if(!roomId){status('Create or join a room first.');return;}try{
 const result=await invitationSharing.share(roomLink(),{qr});
 if(result.kind==='link-copy')status('Invitation link copied.');
 if(result.kind==='qr-download')status(result.linkCopied?'QR invitation saved. Invitation link copied.':'QR invitation saved. Copy the room link manually: '+roomLink());
}catch{status('Copy the room link manually: '+roomLink());}};
$('roomCopy').onclick=singleFlight(()=>shareInvite(false));
$('roomShareCurrent').onclick=singleFlight(()=>shareInvite(true));
$('roomLocalArchive').onclick=()=>{if(!room||!archiveLocal())return;status('Saved a snapshot in this phone’s local archives.');};
renderMatchHistory();
// One save in flight per host phone; update only the selected hole so a stale
// listener snapshot cannot overwrite another hole's scores.
$('roomSaveHole').onclick=singleFlight(async()=>{
 const savingRoomId=roomId,scorekeeperUid=auth?.currentUser?.uid;
 try{
 if(!host||!room||room.archived||!roomServerFresh)throw Error('Scoring requires a fresh server connection and the active scorekeeper.');
 session.assertIdentity(room.hostUid);
 const hole=Number($('roomHole').value);
 if(!Number.isInteger(hole)||hole<1||hole>18)throw Error('Choose a hole from 1 to 18.');
 const scores=[...$('roomScoreRows').querySelectorAll('input')].map(e=>Number(e.value));
 if(scores.length!==room.players.length||scores.some(n=>!Number.isInteger(n)||n<1||n>20))throw Error('Enter a valid stroke score for every player.');
 await functions.updateDoc(functions.doc(db,'rooms',savingRoomId),{
  ['holes.'+hole]:scores,lastEditor:room.hostName,lastChange:Date.now()
 });
 if(roomId===savingRoomId&&auth.currentUser?.uid===scorekeeperUid){
  // Advance only when the scorekeeper still has the saved hole selected.
  // Never jump away from a correction or a hole the user switched to mid-save.
  if(hole<18&&Number($('roomHole').value)===hole){
   $('roomHole').value=String(hole+1);
   buildInputs(hole+1);
  }
  status('Hole '+hole+' recorded and sent to connected members.');
 }
 }catch(e){if(roomId===savingRoomId&&auth.currentUser?.uid===scorekeeperUid)status('Save failed: '+e.message);}
});
$('roomUndoHole').onclick=singleFlight(async()=>{
 const id=roomId,uid=auth?.currentUser?.uid;
 if(!host||!room||room.archived||!roomServerFresh||uid!==room.hostUid)return;
 const recorded=Object.keys(room.holes||{}).map(Number).filter(h=>Number.isInteger(h)&&h>=1&&h<=18&&Array.isArray(room.holes[h]));
 const last=Math.max(0,...recorded);
 if(!last)return;
 if(!confirm('Undo hole '+last+'? Its scores and wager result will be removed for everyone.'))return;
 try{
  session.assertIdentity(room.hostUid);
  await functions.updateDoc(functions.doc(db,'rooms',id),{['holes.'+last]:functions.deleteField(),lastEditor:room.hostName,lastChange:Date.now()});
  if(roomId===id&&auth.currentUser?.uid===uid)status('Hole '+last+' undone. Scores and payouts recalculated for both phones.');
 }catch(e){if(roomId===id)status('Undo failed: '+e.message);}
});
$('roomFinish').onclick=singleFlight(async()=>{
 if(!host||!room||room.archived||!roomServerFresh||auth.currentUser?.uid!==room.hostUid)return;
 const id=roomId,uid=auth.currentUser.uid,x=compute(room);
 if(room.format==='nassau'&&x.settled<18){status('Nassau is not fully settled. Enter all 18 holes before finishing the Money Room. No results were archived.');return;}
 if(room.format==='skins'&&x.skinsPending){status('Skins cannot finish while a later scored hole is blocked by an earlier missing score. Fill the missing hole first. No results were archived.');return;}
 const incomplete=x.settled<18?' Only '+x.settled+' of 18 holes are scored.':'';
 const carry=room.format==='skins'?(x.skinsPending?' Later skins are pending earlier unscored holes.':x.carry>1?' '+(x.carry-1)+' carried skin(s) remain unawarded.':''):'';
 if(!confirm('Finish and archive this match for everyone?'+incomplete+carry+' Final payouts will be shown. This cannot be undone.'))return;
 try{
  session.assertIdentity(room.hostUid);
  // Commit only against the current server document. A second tab or stale
  // snapshot must never finalize a partially scored Nassau.
  await functions.runTransaction(db,async transaction=>{
   const ref=functions.doc(db,'rooms',id),snap=await transaction.get(ref);
   if(!snap.exists())throw Error('Money Room no longer exists.');
   const current=snap.data();
   if(current.hostUid!==uid)throw Error('Only the current scorekeeper may finish this match.');
   if(current.archived)throw Error('This Money Room is already archived.');
   if(current.format==='nassau'&&compute(current).settled!==18)throw Error('Nassau still has unscored holes. Refresh the room before finishing.');
   if(current.format==='skins'&&compute(current).skinsPending)throw Error('Skins has an unscored hole before a later result. Complete the missing hole first.');
   transaction.update(ref,{archived:true,lastChange:Date.now(),lastEditor:current.hostName||'Scorekeeper'});
  });
  if(roomId===id&&auth.currentUser?.uid===uid)status('Match archived on the server. Final settlement will appear after the confirmed room update.');
 }catch(e){if(roomId===id)status('Finish failed: '+e.message);}
});
async function init(){if(!isConfigured){status('Local mode · Live sync is not configured. See SETUP_FIREBASE.md. Local games and Betting still work.');return;}
 try{
 const appMod=await import('https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js');
 const authMod=await import('https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js');
 const fsMod=await import('https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js');
 const app=appMod.initializeApp(firebaseConfig);auth=authMod.getAuth(app);db=fsMod.getFirestore(app);functions=fsMod;
 session=createRoomSession(auth,authMod.signInAnonymously);
 authMod.onAuthStateChanged(auth,next=>{
   if(user?.uid!==next?.uid){
     if(user?.uid){++actionVersion;forgetRoom(roomStore,user.uid);}
     ++connectionVersion;if(roomUnsub)roomUnsub();roomUnsub=null;
     room=null;roomId='';invite='';host=false;roomServerFresh=false;invitationSharing.clear();
     $('roomHostQr')?.remove(); displayedQrLink='';
     $('roomScoreSection').hidden=true;
     $('roomEditor').hidden=true;
     $('roomSaveHole').disabled=true;$('roomFinish').disabled=true;
   }
   user=next;
   showRoomIdentity(next);
   if(next){status('Live sync ready. Create a Money Room, or paste an invite and join.');if(authInitialized&&!incomingInvitation)restoreOnce();}
 });
 showIncomingInvitation();
 user=await session.current();
 authInitialized=true;
 const initialAction=actionVersion;
 const restored=incomingInvitation?false:await restoreOnce();
 if(restored===false&&actionVersion===initialAction&&!roomId&&!incomingInvitation)status('Live sync ready. Create a Money Room, or paste an invite and join.');
 }catch{status('Live sync is unavailable. Check your connection and reopen Money Room.');}}
const incomingInvitation=invitationFrom(window.location.href);
function focusMoneyRoom(){
 if(navigationVersion)return;
 if($('dccSimpleLedger')?.querySelector('[data-competition-panel]')){
  document.dispatchEvent(new CustomEvent('dcc:competition',{detail:'room'}));
 }else if(typeof window.switchTab==='function')window.switchTab('bets');else $('tab-bets')?.click();
 $('moneyRoomSection')?.scrollIntoView({block:'start'});
}
function showIncomingInvitation(){
 if(!incomingInvitation||roomId)return;
 $('roomCode').value=incomingInvitation.id+':'+incomingInvitation.code;
 $('roomInvitationBanner').hidden=true;$('roomSetup').open=false;
 focusMoneyRoom();
 status('Invitation detected. Joining your Money Room automatically…');
}
async function restoreSavedRoom(){
 if(!session||roomId||!auth.currentUser?.uid)return false;
 const uid=auth.currentUser.uid,version=actionVersion;
 const isCurrent=()=>auth.currentUser?.uid===uid&&actionVersion===version&&!roomId;
 try{
  const saved=await recoverRoom({storage:roomStore,uid,incoming:incomingInvitation,isCurrent,readRoom:async id=>{
   status('Reconnecting to your active Money Room…');
   const snapshot=await readWithDeadline(()=>functions.getDocFromServer(functions.doc(db,'rooms',id)));
   return snapshot.exists()?snapshot.data():null;
  }});
  if(!saved||!isCurrent())return false;
  user=auth.currentUser;invite=saved.bookmark.invite;room=saved.room;
  $('roomMe').value=saved.bookmark.name;$('roomCode').value=saved.bookmark.id+':'+invite;
  await connect(saved.bookmark.id,{recovering:true});focusMoneyRoom();return true;
 }catch(error){
  if(isCurrent())status('Could not restore the active room: '+error.message+'. Reconnect or use your invitation to rejoin.');
  return null;
 }
}
const restoreOnce=singleFlight(restoreSavedRoom);
window.addEventListener('offline',()=>{
 if(roomId&&!room?.archived)lockRoom('You’re offline. Scoring will unlock after the server confirms your room.');
});
window.addEventListener('online',()=>{
 if(!authInitialized)return;
 if(roomId&&room&&!room.archived&&!roomServerFresh){
  const id=roomId;
  status('Reconnecting to your active Money Room…');
  connect(id,{recovering:true}).catch(error=>{
   if(roomId&&roomId!==id)return;
   status('Could not reconnect: '+error.message+'. Reopen Money Room or use your invitation to rejoin.');
  });
 }else if(!roomId){
  if(incomingInvitation)joinOnce();else restoreOnce();
 }
});
// Restore the correct destination after the original profile initializer runs.
const selector=$('manualclub');
if(selector&&!selector.children.length){
 const ready=new MutationObserver(()=>{ready.disconnect();if(roomId)focusMoneyRoom();else showIncomingInvitation();});
 ready.observe(selector,{childList:true});
}
// First-tap joins wait for Firebase startup rather than failing before imports load.
const initialization=init();
// Scanning the host QR is the join action: no display-name gate or second tap.
// Wait until Firebase/auth startup settles, then register the invited member.
initialization.then(()=>{if(incomingInvitation&&!roomId){$('roomMe').value=$('roomQuickName').value.trim();joinOnce();}});
