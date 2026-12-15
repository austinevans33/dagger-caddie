import {clearOfflineMember,clearQueuedScorecard,loadCapture,offlineMember,queueScorecard,rememberChampionship} from './shared-tour-capture.js';
import {loadTour,parseScores,recordSharedScorecards} from './tour-career.js';
import {firebaseConfig} from './firebase-config.js';
import {extractScorecard, mergeScorecardImages, readScorecardImage} from './tour-scorecard-import.js';

const el=name=>document.getElementById('shared-'+name);
const lobby=el('lobby'), join=el('join'), create=el('create').querySelector('form'), card=el('card');
const fragment=new URLSearchParams(location.hash.slice(1));
const params=new URLSearchParams(location.search);
const initialEvent=params.get('event');
const previousEvent=params.get('after');
const openEventUrl=id=>'./shared-tour.html?event='+encodeURIComponent(id);
const status=text=>{el('status').textContent=text;};
const formValues=form=>Object.fromEntries(new FormData(form));
const matchFields=(a,b)=>a.trim().replace(/\s+/g,' ').toLowerCase()===b.trim().replace(/\s+/g,' ').toLowerCase();
let session=0, current=null, busy=false, timer, correction=null, uid=null, offline=false;
let invoke;
const localDate=()=>{
 const date=new Date();
 return new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,10);
};
const createId=()=>crypto.randomUUID();

function table(target,heads,rows,empty){
 const table=document.createElement('table');
 const header=table.createTHead().insertRow();
 for(const title of heads){
  const th=document.createElement('th');
  th.textContent=title; header.append(th);
 }
 const body=table.createTBody();
 for(const values of rows){
  const row=body.insertRow();
  for(const value of values)row.insertCell().textContent=value;
 }
 el(target).replaceChildren(rows.length?table:document.createTextNode(empty));
}

function pendingCard(){
 return uid&&current?loadCapture(localStorage,uid,current.id)?.pending:null;
}
function showQueue(){
 const pending=pendingCard();
 el('pending').hidden=!pending;
 el('retry').hidden=!pending||!navigator.onLine;
 el('discard').hidden=!pending;
 el('pending').textContent=pending?'Round '+pending.data.round+' · '+pending.data.gross+' strokes saved on this device. Awaiting Shared Tour sync.':'';
 card.querySelector('[type=submit]').disabled=!!pending;
}
function capture(event){
 try{rememberChampionship(localStorage,uid,event,true);recordSharedScorecards(localStorage,uid,event);}catch{
  status('Your device could not save this championship for offline entry.');
 }
}
function render(event){
 const previous=current;
 const revisionChanged=previous?.id===event.id&&previous.revision!==event.revision;
 current=event;
 if(revisionChanged){
  correction=null;
  card.reset();
  el('reason').hidden=true;
  el('ocr').textContent='';
  status('Your saved entry changed. Review the current round before signing another scorecard.');
 }
 lobby.hidden=true;
 el('event').hidden=false;
 el('event-name').textContent=event.name;
 el('conditions').textContent=[event.course,event.tees,event.platform,{auto:'Automatic Putting',gimme:'Gimme Putting',manual:'Manual Putting'}[event.putting],'No Mulligans'].join(' · ');
 el('windows').textContent=event.windows[0].opensAt>event.serverNow?
  'Opens '+new Date(event.windows[0].opensAt).toLocaleString(undefined,{timeZone:event.timeZone}):event.featuredUntil?
  'Featured through '+new Date(event.featuredUntil).toLocaleDateString(undefined,{timeZone:event.timeZone}):'';
 el('invite').hidden=offline||!event.director||!event.inviteOpen;
 el('lock').hidden=offline||!event.director||!event.inviteOpen;
 el('continue').hidden=offline||!event.canContinue;
 el('continue').href='./shared-tour.html?after='+encodeURIComponent(event.id);
 const self=event.membership.find(member=>member.memberId===event.memberId);
 const canEnter=event.state==='open'&&self?.status!=='Withdrawn';
 const number=correction??event.cards.length+1;
 const window=event.windows[number-1];
 const open=canEnter&&window&&event.serverNow>=window.opensAt;
 el('card-section').hidden=!open;
 el('withdraw').hidden=offline||!canEnter;
 el('round').textContent=correction?'Correct Round '+number:'Round '+number;
 if(previous?.id!==event.id||revisionChanged){
  card.elements.course.value=event.course;
  card.elements.tees.value=event.tees;
  card.elements.date.value=localDate();
  card.elements.platform.value=event.compatibleSoftware?(event.cards.at(-1)?.platform??event.platform):event.platform;
  card.elements.device.value=event.cards.at(-1)?.device??'';
 }
 card.elements.platform.disabled=!event.compatibleSoftware;
 const history=el('card-history');
 history.replaceChildren(...event.cards.map(saved=>{
  const line=document.createElement('p');
  line.textContent='Round '+saved.round+' Signed · '+saved.gross+' strokes';
  if(canEnter){
   const button=document.createElement('button');
   button.type='button';button.className='tour-table-toggle';button.textContent='Correct Round '+saved.round;
   button.onclick=()=>{
    correction=saved.round;render(event);el('reason').hidden=false;
    card.elements.date.value=saved.date;card.elements.gross.value=saved.gross;
    card.elements.scores.value=saved.scores?.join(' ')??'';
    card.elements.device.value=saved.device??'';
    card.elements.par.value=saved.par??'';
    card.elements.platform.value=saved.platform??event.platform;
    card.elements.confirmed.checked=false;card.elements.gross.focus();
   };
   line.append(button);
  }
  return line;
 }));
 table('members',['Golfer','Rounds','Status'],event.membership.map(row=>[row.name,row.rounds,row.status]),'Members appear after they join.');
 table('board',['Position','Golfer','Rounds','Gross'],event.standings[0].rows.map(row=>[row.place,row.name,row.rounds,row.gross]),offline?'Standings refresh when you reconnect.':'The field appears after the first signed scorecard.');
 el('season-section').hidden=!event.seasonStandings.length;
 table('season',['Rank','Golfer','Points'],event.seasonStandings.map(row=>[row.rank,row.name,row.points]),'Season points appear when the championship ends.');
 el('link-record').hidden=true;
 try{el('link-record').hidden=offline||!uid||!!loadTour(localStorage).sharedMemberUid;}catch{}
 showQueue();
}

async function doAction(action,body={},onError){
 if(busy)return;
 busy=true;
 const requestSession=session;
 const controls=[...document.querySelectorAll('button')].filter(button=>!button.disabled);
 controls.forEach(button=>button.disabled=true);
 try{
  const result=await invoke({action,...body});
  if(requestSession===session)return result;
 }catch(error){
  if(requestSession===session){
   status(error.message||'Connection interrupted. Please retry.');
   onError?.(error);
  }
 }
 finally{busy=false;controls.forEach(button=>button.disabled=false);}
}
async function refresh(){
 if(!current||offline||busy||document.hidden)return;
 const requestSession=session;
 try{
  const event=await invoke({action:'read',eventId:current.id});
  if(requestSession===session&&current&&!busy&&event.serverNow>=current.serverNow&&event.revision>=current.revision){capture(event);render(event);}
 }catch(error){
  if(requestSession!==session||busy)return;
  if(error.code==='functions/permission-denied'||error.code==='functions/unauthenticated'){
   clearInterval(timer);
   current=null;
   clearOfflineMember(localStorage);
   el('event').hidden=true;
   status('Shared Tour access has ended for this session.');
  }else status('Standings could not refresh. Your saved results remain available after reconnecting.');
 }
}
function go(id){location.replace(openEventUrl(id));}
join.onsubmit=async event=>{
 event.preventDefault();
 const result=await doAction('join',{eventId:fragment.get('event'),invite:fragment.get('invite'),...formValues(join)});
 if(result)go(result.id);
};
let createAttempt;
create.onsubmit=async event=>{
 event.preventDefault();
 const {featuredUntil:featured,opensAt:opening,...values}=formValues(create);
 values.compatibleSoftware=create.elements.compatibleSoftware.checked;
 const featuredUntil=featured?new Date(featured).getTime():null;
 const opensAt=opening?new Date(opening).getTime():null;
 const fingerprint=JSON.stringify([values,featuredUntil,opensAt]);
 if(createAttempt?.fingerprint!==fingerprint)createAttempt={fingerprint,id:createId()};
 const result=await doAction('create',{...values,featuredUntil,opensAt,timeZone:Intl.DateTimeFormat().resolvedOptions().timeZone,mutationId:createAttempt.id,...(previousEvent?{previousEvent}:{})});
 if(result)go(result.id);
};
el('invite').onclick=async()=>{
 const result=await doAction('invite',{eventId:current.id});
 if(!result)return;
 const url=new URL('./shared-tour.html',location.href);
 url.hash=new URLSearchParams({event:result.eventId,invite:result.invite});
 const output=el('invite-result');output.hidden=false;
 output.querySelector('input').value=url.href;
 output.querySelector('input').select();
};
el('lock').onclick=async()=>{
 if(!confirm('Close invitations? Joined golfers can still play at their own pace.'))return;
 const result=await doAction('lock-membership',{eventId:current.id});
 if(result)render(result);
};
el('withdraw').onclick=async()=>{
 if(!confirm('Withdraw from this championship? Your signed rounds remain on file.'))return;
 const result=await doAction('withdraw',{eventId:current.id});
 if(result)render(result);
};
card.querySelector('[type=file]').onchange=async event=>{
 const files=[...event.target.files];
 const context=current?.id;
 const revision=correction;
 const output=el('ocr');
 if(!files.length)return;
 if(files.length>4){output.textContent='Choose up to four images of the same round.';return;}
 const submit=card.querySelector('button');
 submit.disabled=true;
 try{
  const photos=[];
  for(const [index,file] of files.entries()){
   const text=await readScorecardImage(file,percent=>{output.textContent='Reading photo '+(index+1)+' · '+percent+'%';});
   photos.push(extractScorecard(text));
  }
  if(current?.id!==context||correction!==revision)return;
  const merged=mergeScorecardImages(photos);
  if(merged.course)card.elements.course.value=merged.course;
  if(merged.tee)card.elements.tees.value=merged.tee;
  if(merged.date)card.elements.date.value=merged.date;
  if(merged.par)card.elements.par.value=merged.par;
  if(merged.total!==null&&merged.total!==undefined)card.elements.gross.value=merged.total;
  card.elements.scores.value=merged.scores?.every(Number.isInteger)?merged.scores.join(' '):'';
  el('hole-details').open=!!card.elements.scores.value;
  card.elements.confirmed.checked=false;
  output.textContent='Review the extracted details against the scorecard before signing.';
 }catch(error){output.textContent=error.message;}
 finally{submit.disabled=false;}
};
async function syncScorecard(){
 if(offline||!navigator.onLine||!invoke||busy)return;
 const pending=pendingCard();
 if(!pending)return;
 const owner=uid;
 const result=await doAction(pending.action,{...pending.data,mutationId:pending.mutationId});
 if(!result||owner!==uid)return;
 try{clearQueuedScorecard(localStorage,uid,result.id,pending.mutationId);}catch{
  status('The leaderboard updated, but the local retry is still saved. It can be retried safely.');
  return;
 }
 correction=null;el('reason').hidden=true;el('ocr').textContent='';
 card.reset();
 card.elements.course.value=result.course;
 card.elements.tees.value=result.tees;
 card.elements.date.value=localDate();
 card.elements.device.value=result.cards.at(-1)?.device??'';
 card.elements.platform.value=result.cards.at(-1)?.platform??result.platform;
 capture(result);
 render(result);
 status('Scorecard Signed · Shared leaderboard updated.');
}
el('retry').onclick=()=>{if(offline)location.reload();else void syncScorecard();};
el('link-record').onclick=()=>{
 if(!uid||!current||offline||!confirm('Use signed Shared Tour rounds from this Dagger account in this device’s Club Record and Simulator HCP?'))return;
 try{
  recordSharedScorecards(localStorage,uid,current,{link:true});
  el('link-record').hidden=true;
  status('Shared Tour scorecards are linked to this device’s Club Record.');
 }catch(error){status(error.message);}
};
el('discard').onclick=()=>{
 const pending=pendingCard();
 if(!pending||!confirm('Discard the scorecard saved on this device? Any round already signed on the server will remain recorded.'))return;
 clearQueuedScorecard(localStorage,uid,current.id,pending.mutationId);
 showQueue();
};
card.onsubmit=event=>{
 event.preventDefault();
 if(!current||!uid)return;
 const values=formValues(card);
 if(!matchFields(values.course,current.course)||!matchFields(values.tees,current.tees)){
  status('The course and tees on this scorecard must match the championship.');
  return;
 }
 try{
  const scores=values.scores.trim()?parseScores(values.scores):null;
  const gross=Number(values.gross);
  if(scores&&scores.reduce((sum,stroke)=>sum+stroke,0)!==gross)throw Error('Gross score must match the hole scores.');
  const action=correction?'correct':'submit';
  queueScorecard(localStorage,uid,current.id,action,{eventId:current.id,expectedRevision:current.revision,
   round:correction??current.cards.length+1,course:values.course,tees:values.tees,platform:values.platform??current.platform,
   device:values.device,...(values.par?{par:Number(values.par)}:{}),putting:current.putting,mulligans:current.mulligans,date:values.date,gross,scores,
   confirmed:card.elements.confirmed.checked,reason:values.reason??''});
  showQueue();
  status('Scorecard saved on this device.');
  void syncScorecard();
 }catch(error){status(error.message||'This device could not save the scorecard.');}
};
function showOffline(){
 const member=offlineMember(localStorage);
 const event=member&&loadCapture(localStorage,member.uid,initialEvent??member.eventId)?.event;
 if(!event)return false;
 offline=true;
 uid=member.uid;
 render(event);
 status('Offline · Capture your scorecard now. Reopen Shared Tour when connected to sync.');
 return true;
}

async function start(){
 const [appSdk,authSdk,functionsSdk]=await Promise.all([
  import('https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js'),
  import('https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js'),
  import('https://www.gstatic.com/firebasejs/11.10.0/firebase-functions.js')
 ]);
 const app=appSdk.getApps()[0]??appSdk.initializeApp(firebaseConfig);
 const auth=authSdk.getAuth(app);
 const callable=functionsSdk.httpsCallable(functionsSdk.getFunctions(app,'us-central1'),firebaseConfig.projectId==='dagger-caddie-money-room'?'sharedTourPilot':'sharedTour');
 invoke=async data=>(await callable(data)).data;
 authSdk.onAuthStateChanged(auth,async user=>{
  session++; const requestSession=session;
  uid=user&&!user.isAnonymous?user.uid:null;
  offline=false;
  clearInterval(timer);current=null;correction=null;
  card.reset();el('reason').hidden=true;el('ocr').textContent='';
  el('invite-result').hidden=true;el('invite-result').querySelector('input').value='';
  el('event').hidden=true;lobby.hidden=true;
  el('account').hidden=!!user&&!user.isAnonymous;
  if(!uid){clearOfflineMember(localStorage);status('Sign in to your Dagger member account, then reopen this invitation or championship link.');return;}
  status('');
  join.hidden=!fragment.has('invite');
  if(initialEvent){
   const result=await doAction('read',{eventId:initialEvent},error=>{
    if(['functions/permission-denied','functions/unauthenticated','functions/not-found'].includes(error.code))
     clearOfflineMember(localStorage);
    else if(!navigator.onLine||['functions/unavailable','functions/deadline-exceeded','auth/network-request-failed'].includes(error.code))showOffline();
   });
   if(result&&requestSession===session){
    capture(result);render(result);void syncScorecard();
    timer=setInterval(refresh,12000);
   }
   return;
  }
  const result=await doAction('list');
  if(!result||requestSession!==session)return;
  lobby.hidden=false;
  if(previousEvent)el('create').open=true;
  el('events').replaceChildren(...result.events.map(event=>{
   const link=document.createElement('a');link.className='tour-table-toggle';
   link.href=openEventUrl(event.id);link.textContent=event.name;return link;
  }));
 });
 document.addEventListener('visibilitychange',refresh);
}
window.addEventListener('online',()=>{
 if(offline)location.reload();
 else void syncScorecard();
});
if(!navigator.onLine){
 if(!showOffline())status('Open your championship while connected to prepare it for offline scorecard capture.');
}else start().catch(()=>{
 if(!showOffline())status('Membership could not be reached. Check your connection and reopen Shared Tour.');
});

