import {createHash,randomBytes,randomUUID} from 'node:crypto';
import {projectStandings} from './rounds.mjs';
import {sharedSeasonStandings} from './season.mjs';

const tokenPattern=/^[A-Za-z0-9_-]{32}$/;
const keyPattern=/^[A-Za-z0-9_-]{16,96}$/;
const platforms=['Full Swing Pro 2.0','TrackMan','Foresight / FSX','GSPro','E6 Connect','Golfzon','Uneekor','Home Tee Hero','Awesome Golf','Other'];
const devices=['garmin-r10','full-swing-pro-2','other'];
const hash=value=>createHash('sha256').update(value).digest('hex');
const label=(value,max)=>typeof value==='string'?value.trim().slice(0,max):'';
const normalized=value=>label(value,120).toLowerCase().replace(/\s+/g,' ');
const bounds=(value,min,max)=>Number.isInteger(value)&&value>=min&&value<=max;
const day=86400000;
function playingDate(timestamp,timeZone){
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(timestamp);
 const byType=Object.fromEntries(parts.map(({type,value})=>[type,value]));
 return [byType.year,byType.month,byType.day].join('-');
}
const rejected=(code,message)=>{throw Object.assign(new Error(message),{sharedTourCode:code});};
const invalid=message=>rejected('invalid-argument',message);
const state=message=>rejected('failed-precondition',message);
const unavailable=()=>rejected('not-found','Championship unavailable.');

function fictionalScores(event,roster){
 return roster.map(pro=>({id:pro.id,name:pro.abbreviation,grossRounds:event.windows.map((_,index)=>{
  let seed=2166136261;
  for(const char of [event.season,event.id,'simulator',pro.id,index+1].join('|'))seed=Math.imul(seed^char.charCodeAt(0),16777619);
  return pro.baseline+(seed>>>0)%11-5;
 })}));
}

function newEvent(body,uid,now,id,roster,member){
 const name=label(body.name,70),course=label(body.course,100),tees=label(body.tees,60);
 const putting=body.putting;
 const timeZone=label(body.timeZone,80)||'UTC';
 try{playingDate(now,timeZone);}catch{invalid('Invalid championship time zone.');}
 if(!name||!course||!tees||!platforms.includes(body.platform)||!['auto','gimme','manual'].includes(putting))invalid('Set the course, tees, simulator and putting rules.');
 const opensAt=body.opensAt??now;
 if(!bounds(opensAt,now-60000,now+90*day))invalid('Choose an opening time within the next 90 days.');
 const featuredUntil=body.featuredUntil??null;
 if(featuredUntil!==null&&!bounds(featuredUntil,opensAt,now+90*day))invalid('Choose a featured date within 90 days.');
 const windows=[{opensAt},{opensAt}];
 const event={id,name,course,tees,platform:body.platform,compatibleSoftware:body.compatibleSoftware===true,putting,timeZone,mulligans:'none',division:'simulator',
  circuit:'simulator',season:Number(playingDate(opensAt,timeZone).slice(0,4)),rounds:2,windows,opensAt,
  featuredUntil,membershipLocked:false,seriesId:id,directorUid:uid,memberUids:[uid],members:[member],entries:[],
  invitations:[],state:'open'};
 event.flights=[{id:'simulator',division:'simulator',fictionalField:fictionalScores(event,roster)}];
 return event;
}

function cardFrom(body,event,now){
 if(normalized(body.course)!==normalized(event.course)||normalized(body.tees)!==normalized(event.tees)||
  !platforms.includes(body.platform)||(body.platform!==event.platform&&!event.compatibleSoftware)||body.putting!==event.putting||body.mulligans!==event.mulligans||body.confirmed!==true)
  invalid('Confirm that the scorecard matches the locked competition conditions.');
 const device=body.device||undefined;
 if(device!==undefined&&!devices.includes(device))invalid('Choose a supported launch monitor.');
 const par=body.par;
 if(par!==undefined&&!bounds(par,54,80))invalid('Provide a valid course par or leave it blank.');
 const scores=body.scores??null;
 if(scores!==null&&(!Array.isArray(scores)||scores.length!==18||scores.some(score=>!bounds(score,1,20))))
  invalid('Enter exactly 18 valid hole scores.');
 if(!bounds(body.gross,18,360)||(scores&&scores.reduce((sum,score)=>sum+score,0)!==body.gross))
  invalid('Enter a gross score that agrees with the scorecard.');
 const date=body.date;
 const at=typeof date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(date)?Date.parse(date):NaN;
 if(!Number.isFinite(at)||new Date(at).toISOString().slice(0,10)!==date)invalid('Enter a valid round date.');
 return {round:body.round,scores,gross:body.gross,date,submittedAt:now,
  ...(device?{device}:{}),...(par?{par}:{}),...(body.platform!==event.platform?{platform:body.platform}:{})};
}

function updateEntry(event,body,uid,now){
 const entry=event.entries.find(item=>item.uid===uid)??{uid,flightId:'simulator',cards:[],history:[],revision:0};
 if(!keyPattern.test(body.mutationId??''))invalid('Missing scorecard request identity.');
 const card=cardFrom(body,event,now);
 const reason=body.action==='correct'?label(body.reason,120):'';
 const signature=hash(JSON.stringify([body.action,body.expectedRevision,card.round,card.date,card.gross,card.scores,reason,
  ...(card.device||card.platform||card.par?[card.device??null,card.platform??null,...(card.par?[card.par]:[])]:[])]));
 const retry=entry.history.find(item=>item.id===body.mutationId);
 if(retry){
  if(retry.signature!==signature)state('This request identity already belongs to a different scorecard.');
  return event;
 }
 if(event.state!=='open'||entry.withdrawn)state('Your entry is closed.');
 if(body.expectedRevision!==entry.revision)state('Your entry changed on another device. Review the latest scorecard.');
 if(entry.history.length>=16)state('This entry has reached its correction limit.');
 if(!bounds(card.round,1,event.rounds))invalid('Invalid championship round.');
 const window=event.windows[card.round-1];
 if(now<window.opensAt)state('This round has not opened yet.');
 if(card.date<playingDate(window.opensAt,event.timeZone)||card.date>playingDate(now,event.timeZone))
  invalid('The playing date is outside the round window.');
 const prior=entry.cards.find(item=>item.round===card.round);
 if(body.action==='correct'){
  if(!prior||!reason)invalid('Select your saved scorecard and supply a correction reason.');
  if(JSON.stringify([prior.date,prior.gross,prior.scores,prior.device,prior.platform,prior.par])===JSON.stringify([card.date,card.gross,card.scores,card.device,card.platform,card.par]))state('The scorecard has not changed.');
 } else if(prior||card.round!==entry.cards.length+1)state('This round is already recorded or an earlier round is missing.');
 const cards=prior?entry.cards.map(item=>item.round===card.round?card:item):[...entry.cards,card];
 const next={...entry,cards,revision:entry.revision+1,history:[...entry.history,
  {id:body.mutationId,signature,at:now,...(prior?{prior,reason}:{})}]};
 return {...event,entries:[...event.entries.filter(item=>item.uid!==uid),next]};
}

function finalize(event,now){
 if(event.state==='final'||!event.membershipLocked||!event.members.every(member=>{
  const entry=event.entries.find(item=>item.uid===member.uid);
  return entry?.withdrawn||entry?.cards.length===event.rounds;
 }))return event;
 const final={...event,state:'final',finalizedAt:now};
 const archive=projectStandings(final,event.entries.filter(entry=>!entry.withdrawn)).map(flight=>({
  ...flight,champions:flight.rows.filter(row=>row.eligible&&row.place===1).map(row=>row.memberId)
 }));
 return {...final,archive};
}

function snapshot(event,uid,now){
 const entry=event.entries.find(item=>item.uid===uid);
 const standings=event.archive??projectStandings(event,event.entries.filter(item=>!item.withdrawn));
 const rows=event.members.map(member=>{
  const current=event.entries.find(item=>item.uid===member.uid);
  const rounds=current?.cards.length??0;
  const status=current?.withdrawn?'Withdrawn':rounds===event.rounds?'Complete':rounds?'In Progress':'Not Yet Played';
  return {memberId:member.publicId,name:member.displayName,rounds,status};
 });
 const {id,name,course,tees,platform,putting,timeZone,mulligans,windows,featuredUntil,state,season}=event;
 return {id,name,course,tees,platform,compatibleSoftware:event.compatibleSoftware===true,putting,timeZone,mulligans,windows,featuredUntil,state,season,serverNow:now,
  seriesId:event.seriesId,canContinue:!event.successorId&&event.directorUid===uid,
  inviteOpen:!event.membershipLocked&&event.id===event.seriesId, director:event.directorUid===uid,memberId:event.members.find(member=>member.uid===uid).publicId,revision:entry?.revision??0,cards:entry?.cards??[],
  membership:rows,standings};
}

// Store transactions serialize scores, membership, invitations and final results per event.
// This service deliberately uses only the authenticated identity and server clock.
export function sharedTourService({store,roster,clock=Date.now,allowMember}){
 return async request=>{
  const uid=request.auth?.uid;
  if(!uid||request.auth.token?.firebase?.sign_in_provider==='anonymous')
   rejected('unauthenticated','Sign in to your Dagger member account.');
  if(allowMember&&!(await allowMember(uid)))
   rejected('permission-denied','This Dagger account is outside the Shared Tour pilot.');
  const body=request.data;
  if(!body||typeof body!=='object'||Array.isArray(body))invalid('Invalid Shared Tour request.');
  const {action}=body;
  const member={uid,publicId:randomUUID(),displayName:label(request.auth.token?.name,45)||label(body.displayName,45)};
  if(action==='list'){
   return {events:(await store.list(uid)).map(({id,name,state,featuredUntil})=>({id,name,state,featuredUntil}))};
  }
  if(!['create','join','invite','read','submit','correct','withdraw','lock-membership'].includes(action))invalid('Unknown Shared Tour action.');
  if(action==='create'&&(!keyPattern.test(body.mutationId??'')||!member.displayName))invalid('Enter your golfer name.');
  const id=action==='create'?hash(uid+'|'+body.mutationId):body.eventId;
  if(typeof id!=='string'||!/^[a-f0-9]{64}$/.test(id))invalid('Invalid championship link.');
  const result=await store.transact(id,async tx=>{
   const now=clock();
   const stored=await tx.read();
   if(!stored){
    if(action!=='create')unavailable();
    let event=newEvent(body,uid,now,id,roster,member);
    if(body.previousEvent){
     if(typeof body.previousEvent!=='string'||!/^[a-f0-9]{64}$/.test(body.previousEvent))invalid('Invalid preceding championship.');
     const previous=await tx.readEvent(body.previousEvent);
     if(!previous||previous.directorUid!==uid)unavailable();
     const final=finalize({...previous,membershipLocked:true},now);
     if(final.successorId)state('This championship already has a successor.');
     if(final.season!==event.season)state('Start a new series for the new season.');
     event={...event,seriesId:final.seriesId,memberUids:final.memberUids,members:final.members,membershipLocked:true};
     tx.writeEvent(final.id,{...final,successorId:id});
    }
    tx.write(event);
    return snapshot(event,uid,now);
   }
   let event=stored;
   const joined=event.memberUids.includes(uid);
   if(action==='join'&&!joined){
    const invite=typeof body.invite==='string'&&tokenPattern.test(body.invite)?hash(body.invite):null;
    if(!invite||!event.invitations.some(item=>item.hash===invite&&!item.claimed&&now<item.expiresAt))unavailable();
    if(!member.displayName)invalid('Enter your golfer name.');
    if(event.membershipLocked||event.members.length>=16)state('Championship entry has closed.');
    event={...event,memberUids:[...event.memberUids,uid],members:[...event.members,member],
     invitations:event.invitations.map(item=>item.hash===invite?{...item,claimed:true}:item)};
   } else if(!joined)unavailable();
   if(action==='invite'){
    if(uid!==event.directorUid)rejected('permission-denied','Only the director can invite players.');
    if(event.id!==event.seriesId||event.membershipLocked||event.members.length>=16)state('Championship entry has closed.');
    const active=event.invitations.filter(item=>!item.claimed&&item.expiresAt>now);
    if(active.length>=16)state('Too many unused invitations.');
    const token=randomBytes(24).toString('base64url');
    tx.write({...event,invitations:[...active,{hash:hash(token),expiresAt:now+2*day,claimed:false}]});
    return {eventId:id,invite:token};
   }
   if(action==='submit'||action==='correct')event=updateEntry(event,body,uid,now);
   if(action==='lock-membership'){
    if(uid!==event.directorUid)rejected('permission-denied','Only the director can close invitations.');
    if(!event.membershipLocked)event={...event,membershipLocked:true};
   }
   if(action==='withdraw'){
    if(event.state!=='open')state('This championship has ended.');
    const entry=event.entries.find(item=>item.uid===uid)??{uid,flightId:'simulator',cards:[],history:[],revision:0};
    event={...event,entries:[...event.entries.filter(item=>item.uid!==uid),{...entry,withdrawn:true}]};
   }
   event=finalize(event,now);
   if(event!==stored)tx.write(event);
   return snapshot(event,uid,now);
  });
  if(!result.seriesId)return result;
  const editions=await store.listSeries(result.seriesId);
  return {...result,seasonStandings:sharedSeasonStandings(
   editions.filter(event=>event.archive).map(event=>({event,standings:event.archive})),
   {season:result.season,circuit:'simulator'})};
 };
}
