import {createHash} from 'node:crypto';

const fingerprint=raw=>createHash('sha256').update(raw).digest('hex');

export function checkpointFor(uid,snapshot){
 return {uid,careerId:snapshot.careerId,revision:snapshot.revision,hash:fingerprint(snapshot.raw)};
}

// Only plans an action. Import, replacement and writes are applied by a caller
// after any required member consent and the relevant compare-and-set check.
export function planCareerSync({uid,localRaw,cloud,checkpoint,readCareer}){
 if(typeof uid!=='string'||!uid)return {action:'pause',reason:'sign-in-required'};
 if(checkpoint&&checkpoint.uid!==uid)return {action:'review',reason:'account-changed'};
 let local,remote;
 try{
  local=localRaw===null?null:readCareer(localRaw);
  remote=cloud===null?null:readCareer(cloud.raw);
  if((localRaw!==null&&!local?.careerId)||(cloud!==null&&(!remote?.careerId||
   remote.careerId!==cloud.careerId||!Number.isSafeInteger(cloud.revision)||cloud.revision<1)))
   throw Error('Invalid career record.');
 }catch{return {action:'review',reason:'invalid-career'};}
 if(!cloud){
  if(checkpoint)return {action:'review',reason:'cloud-snapshot-missing'};
  return local?{action:'confirm-import',expectedRevision:0}:{action:'idle'};
 }
 if(checkpoint&&(cloud.careerId!==checkpoint.careerId||cloud.revision<checkpoint.revision))
  return {action:'review',reason:'cloud-snapshot-stale'};
 if(local&&local.careerId!==cloud.careerId)return {action:'review',reason:'different-careers'};
 const remoteHash=fingerprint(cloud.raw);
 if(checkpoint&&cloud.revision===checkpoint.revision&&remoteHash!==checkpoint.hash)
  return {action:'review',reason:'cloud-snapshot-changed-without-revision'};
 const nextCheckpoint=checkpointFor(uid,cloud);
 if(!local)return {action:'recover',snapshot:cloud,checkpoint:nextCheckpoint};
 const localHash=fingerprint(localRaw);
 if(localHash===remoteHash)return {action:'current',checkpoint:nextCheckpoint};
 if(!checkpoint)return {action:'review',reason:'unknown-common-revision'};
 if(cloud.revision===checkpoint.revision)return {action:'upload',expectedRevision:checkpoint.revision};
 if(localHash===checkpoint.hash)return {action:'recover',snapshot:cloud,checkpoint:nextCheckpoint};
 return {action:'review',reason:'both-devices-changed'};
}
