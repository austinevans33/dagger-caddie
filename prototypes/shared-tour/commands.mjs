import {finalizeEvent,projectStandings,recordRound} from './rounds.mjs';

const fail=reason=>({ok:false,reason});
const validId=value=>typeof value==='string'&&/^[a-zA-Z0-9_-]{3,96}$/.test(value);

// This surface mirrors callable request.auth. Store is an injected transaction
// adapter in the prototype. No Firebase collection or callable is registered.
export function createSharedTourCommands({store,resolveSetup,clock=Date.now}) {
 return async function sharedTour(request){
  const uid=request.auth?.uid;
  if(typeof uid!=='string'||!uid)return fail('unauthenticated');
  const {action,eventId,...command}=request.data??{};
  if(!validId(eventId)||!['submit','standings','finalize'].includes(action))return fail('invalid-request');
  return store.transact(eventId,async tx=>{
   const event=await tx.readEvent();
   if(!event||!event.members.some(member=>member.uid===uid))return fail('event-unavailable');

   if(action==='submit'){
    const [entry,verifiedSetupId]=await Promise.all([
     tx.readEntry(uid),resolveSetup({event,uid,evidenceId:command.evidenceId,tx})
    ]);
    const result=recordRound({event,uid,now:clock(),entry,command,verifiedSetupId});
    if(!result.ok)return result;
    if(!result.replay)await tx.writeEntry(uid,result.entry);
    return {ok:true,revision:result.entry.revision,replay:result.replay??false};
   }

   if(action==='standings') {
    const standings=event.state==='final'?await tx.readArchive():projectStandings(event,await tx.listEntries());
    return {ok:true,standings};
   }

   if(uid!==event.directorUid)return fail('not-the-director');
   const result=finalizeEvent({event,uid,now:clock(),entries:await tx.listEntries()});
   if(!result.ok)return result;
   await tx.writeFinal(result.event,result.standings);
   return {ok:true,standings:result.standings};
  });
 };
}
