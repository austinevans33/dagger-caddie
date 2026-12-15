const prefix='dcc_shared_capture_v1:';
const key=(uid,event)=>prefix+JSON.stringify([uid,event]);
const read=(storage,name)=>{
 try{return JSON.parse(storage.getItem(name));}catch{return null;}
};
export function loadCapture(storage,uid,event){
 return read(storage,key(uid,event));
}
function save(storage,uid,event,capture){
 storage.setItem(key(uid,event),JSON.stringify(capture));
 return capture;
}
export function rememberChampionship(storage,uid,event,getState=false){
 if(!uid)return;
 const saved=loadCapture(storage,uid,event.id)??{};
 const {id,name,course,tees,platform,compatibleSoftware,putting,mulligans,timeZone,windows,serverNow,state,memberId,revision,cards,membership}=event;
 const own=membership.find(item=>item.memberId===memberId);
 const result=save(storage,uid,id,{...saved,event:{id,name,course,tees,platform,compatibleSoftware,
  putting,mulligans,timeZone,windows,serverNow,state,memberId,revision,cards,membership:own?[own]:[],
  standings:[{rows:[]}],seasonStandings:[]}});
 if(getState)storage.setItem(prefix+'last',JSON.stringify({uid,eventId:id}));
 return result;
}
export function clearOfflineMember(storage){
 storage.removeItem(prefix+'last');
}
export function offlineMember(storage){
 return read(storage,prefix+'last');
}
export function queueScorecard(storage,uid,event,action,data,id=()=>globalThis.crypto.randomUUID()){
 const saved=loadCapture(storage,uid,event)??{};
 if(saved.pending){
  if(JSON.stringify([action,data])===JSON.stringify([saved.pending.action,saved.pending.data]))return saved.pending;
  throw Error('A scorecard is already waiting to sync. Retry or discard that scorecard first.');
 }
 const draft={action,data,mutationId:id()};
 save(storage,uid,event,{...saved,pending:draft});
 return draft;
}
export function clearQueuedScorecard(storage,uid,event,mutationId){
 const saved=loadCapture(storage,uid,event);
 if(saved?.pending?.mutationId!==mutationId)return false;
 const {pending,...rest}=saved;
 save(storage,uid,event,rest);
 return true;
}
