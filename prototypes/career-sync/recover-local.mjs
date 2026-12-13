// Draft consumer boundary. The callable authenticates uid and the browser
// supplies a current identity reader. Recovery always uses the original bytes.
export function applyCareerRecovery({plan,expectedLocalRaw,requestUid,currentUid,storage,key,readCareer}){
 if(plan?.action!=='recover'||typeof requestUid!=='string'||!requestUid||
  plan.checkpoint?.uid!==requestUid||plan.checkpoint.revision!==plan.snapshot?.revision||
  plan.checkpoint.careerId!==plan.snapshot.careerId)return {ok:false,reason:'invalid-recovery'};
 if(currentUid()!==requestUid)return {ok:false,reason:'account-changed'};
 if(storage.getItem(key)!==expectedLocalRaw)return {ok:false,reason:'local-career-changed'};
 let career;
 try{career=readCareer(plan.snapshot.raw);}catch{return {ok:false,reason:'invalid-career'};}
 if(career.careerId!==plan.snapshot.careerId)return {ok:false,reason:'invalid-career'};
 try{storage.setItem(key,plan.snapshot.raw);}catch{return {ok:false,reason:'local-write-failed'};}
 return {ok:true,checkpoint:plan.checkpoint};
}
