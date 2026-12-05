// House Ghost safety: archive an unfinished draft before starting over.
// Capture only unfinished matches; completed-match handler stays unchanged.
const DRAFT='dcc_house_ghost_draft_v1',ARCHIVE='dcc_house_ghost_archive_v1';
export function archivePartialGhost(storage,{confirmArchive=()=>false,now=Date.now()}={}){
 const raw=storage.getItem(DRAFT);if(!raw)return {handled:false};
 const draft=JSON.parse(raw);
 if(!draft||!Array.isArray(draft.holes)||!draft.holes.length)return {handled:false};
 const length=draft.holesPlanned===9?9:18;
 const valid=draft.holes.length<=length&&draft.holes.every(h=>h&&[3,4,5].includes(h.par)&&Number.isInteger(h.player)&&h.player>=1&&h.player<=20&&Number.isInteger(h.ghost)&&h.ghost>=1&&h.ghost<=20);
 if(!valid)throw Error('Ghost draft is invalid; refusing to clear it.');
 let lead=0;for(const h of draft.holes){lead+=Math.sign(h.ghost-h.player);}
 const decided=Math.abs(lead)>(length-draft.holes.length)||draft.holes.length===length;
 // Completed matches use the original completion handler and its duplicate protection.
 if(decided)return {handled:false};

 if(!confirmArchive())return {handled:true,archived:false};
 const existing=JSON.parse(storage.getItem(ARCHIVE)||'[]');
 if(!Array.isArray(existing))throw Error('Ghost archive is invalid; draft preserved.');
 const id='ghost-'+now+'-'+Math.random().toString(36).slice(2);
 const record={version:1,id,archivedAt:new Date(now).toISOString(),tier:draft.tier,condition:draft.condition||'normal',holesPlanned:length,startHole:draft.startHole??1,course:draft.course,holes:draft.holes.map(h=>({...h})),result:{lead,status:(decided?'Completed':'Unfinished')+' · '+draft.holes.length+' of '+length+' holes',played:draft.holes.length}};
 // All-or-nothing from the golfer's perspective: never remove the only copy.
 storage.setItem(ARCHIVE,JSON.stringify([record,...existing]));
 try{storage.setItem(DRAFT,JSON.stringify({version:1,tier:draft.tier,holesPlanned:length,condition:null,holes:[]}));}
 catch(error){throw Error('Archived safely, but could not reset the draft. '+error.message);}
 return {handled:true,archived:true};
}
export function installPartialGhostArchive({doc=document,storage=localStorage,refresh=()=>location.reload()}={}){
 installGhostRivalries(doc,storage);
 const reset=doc.getElementById('dccGhostReset');if(!reset)return false;
 reset.addEventListener('click',event=>{
  let current;try{current=JSON.parse(storage.getItem(DRAFT)||'null');}
  catch{return;}
  if(!current?.holes?.length)return;
  try{
   const result=archivePartialGhost(storage,{confirmArchive:()=>confirm('Archive this House Ghost match and start a new one? All recorded holes will be preserved.')});
   if(!result.handled)return;
   event.stopImmediatePropagation();event.preventDefault();
   if(result.archived)refresh();
   else {const message=doc.getElementById('dccGhostMessage');if(message)message.textContent='Current Ghost match retained; no changes made.';}
  }catch(error){
   event.stopImmediatePropagation();event.preventDefault();
   const message=doc.getElementById('dccGhostMessage');
   if(message)message.textContent='Could not safely archive this match. Your current scores were retained.';
   console.warn('House Ghost archive:',error);
  }
 },true);
 return true;
}

// The existing archive is newest first. Rebuild on read so restored and corrected
// archives have one source of truth, including matches saved before rivalries.
export function ghostRivalries(archive){
 const opponents=new Map(),seen=new Set();
 for(const match of Array.isArray(archive)?archive.slice().reverse():[]){
  if(!match?.id||seen.has(match.id)||!match.tier||![9,18].includes(match.holesPlanned)||
     !Array.isArray(match.holes)||match.holes.length>match.holesPlanned)continue;
  let lead=0,outcome=null;
  for(const [index,hole] of match.holes.entries()){
   if(![hole?.player,hole?.ghost].every(score=>Number.isInteger(score)&&score>=1&&score<=20))break;
   lead+=Math.sign(hole.ghost-hole.player);
   const left=match.holesPlanned-index-1;
   if(!left||Math.abs(lead)>left){
    outcome=lead>0?'wins':lead<0?'losses':'halves';
    break;
   }
  }
  if(!outcome)continue;
  seen.add(match.id);
  const row=opponents.get(match.tier)??{tier:match.tier,wins:0,losses:0,halves:0,streak:0,courses:new Map()};
  row[outcome]++;
  row.streak=outcome==='halves'?0:outcome==='wins'?Math.max(0,row.streak)+1:Math.min(0,row.streak)-1;
  let course;
  try{course=JSON.parse(match.course)?.selection?.course;}catch{}
  if(course?.providerCourseId&&course.name){
   const key=JSON.stringify([course.provider,course.providerCourseId]);
   const record=row.courses.get(key)??{name:course.name,wins:0,losses:0,halves:0};
   record[outcome]++;
   row.courses.set(key,record);
  }
  opponents.set(match.tier,row);
 }
 return Array.from(opponents.values(),row=>({...row,courses:Array.from(row.courses.values())}));
}

function installGhostRivalries(doc,storage){
 const host=doc.getElementById('clubRecordsSection'),archiveList=doc.getElementById('dccGhostArchiveList');
 if(!host||!archiveList||doc.getElementById('dccGhostRivalries'))return;
 const panel=doc.createElement('details'),title=doc.createElement('summary'),list=doc.createElement('ul');
 panel.id='dccGhostRivalries';title.textContent='House Ghost rivalries';
 panel.append(title,list);host.append(panel);
 const record=row=>row.wins+' wins · '+row.losses+' losses · '+row.halves+' halves';
 function render(){
  let rows=[];
  try{rows=ghostRivalries(JSON.parse(storage.getItem(ARCHIVE)||'[]'));}catch{}
  panel.hidden=!rows.length;
  const labels=Array.from(doc.getElementById('dccGhostTier')?.options??[]);
  list.replaceChildren(...rows.map(row=>{
   const li=doc.createElement('li');
   const name=labels.find(option=>option.value===row.tier)?.textContent.trim().split(' · ')[0]||'House Ghost';
   li.textContent=name+' (simulated opponent) · '+record(row);
   if(Math.abs(row.streak)>1)li.append(' · '+Math.abs(row.streak)+(row.streak>0?' wins':' losses')+' in a row');
   if(row.courses.length){
    const byCourse=doc.createElement('ul');
    for(const course of row.courses){
     const item=doc.createElement('li');item.textContent=course.name+' · '+record(course);byCourse.append(item);
    }
    li.append(byCourse);
   }
   return li;
  }));
 }
 render();
 new MutationObserver(render).observe(archiveList,{childList:true});
 doc.defaultView?.addEventListener('storage',event=>{if(event.key===ARCHIVE||event.key===null)render();});
}
