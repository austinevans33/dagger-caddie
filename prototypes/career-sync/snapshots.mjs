import {createHash} from 'node:crypto';

// Authenticated transport and a transactional adapter are injected.
// No browser storage or production cloud state is changed by this module.
export function careerSnapshotService({store,readCareer,clock=Date.now}){
 return async ({auth,data})=>{
  const uid=auth?.uid;
  if(!uid||auth.token?.firebase?.sign_in_provider==='anonymous')
   return {ok:false,reason:'member-sign-in-required'};
  if(!data||!['read','save'].includes(data.action))
   return {ok:false,reason:'invalid-request'};
  if(data.action==='read'){
   const current=await store.read(uid);
   return {ok:true,current:current?.snapshot??null};
  }
  const {raw,expectedRevision,mutationId}=data;
  if(typeof raw!=='string'||Buffer.byteLength(raw)>500000||
   !Number.isInteger(expectedRevision)||expectedRevision<0||
   typeof mutationId!=='string'||!/^[\w-]{16,96}$/.test(mutationId))
   return {ok:false,reason:'invalid-request'};

  let career;
  try{career=readCareer(raw);}catch{return {ok:false,reason:'invalid-career'};}
  const careerId=career?.careerId;
  if(typeof careerId!=='string'||!careerId)
   return {ok:false,reason:'invalid-career'};
  const fingerprint=createHash('sha256').update(raw).digest('hex');
  return store.transact(uid,async tx=>{
   const current=await tx.read();
   const previous=current?.snapshot;
   const receipts=current?.receipts??[];
   const replay=receipts.find(entry=>entry.mutationId===mutationId);
   if(replay)return replay.fingerprint===fingerprint&&replay.expectedRevision===expectedRevision?
    {ok:true,snapshot:previous,replay:true}:{ok:false,reason:'mutation-id-reused'};
   if(previous&&previous.careerId!==careerId)return {ok:false,reason:'different-career',revision:previous.revision};
   if(expectedRevision!==(previous?.revision??0))
    return {ok:false,reason:'revision-conflict',revision:previous?.revision??0};
   const snapshot={careerId,raw,revision:expectedRevision+1,updatedAt:clock()};
   await tx.write({snapshot,receipts:[...receipts.slice(-15),{mutationId,fingerprint,expectedRevision}]});
   return {ok:true,snapshot};
  });
 };
}
