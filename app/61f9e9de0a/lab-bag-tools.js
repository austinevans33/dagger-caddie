import {readMonitorExport} from './launch-monitor-import.js';

const fields = {
 profile:'dagger_profile', wedgeFeels:'dagger_wedges', loggedShots:'dagger_shot_log',
 equipmentHistory:'dagger_equipment_history_v1', rangeSessions:'dagger_range_sessions',
 importSignatures:'dagger_import_signatures', greens:'dagger_greens', holeNotes:'dagger_hole_notes',
 selectedCaddie:'dagger_selected_caddie', personality:'dagger_personality', roast:'dagger_roast',
 betState:'dagger_bet_state'
};
const caddies=new Set(['keith','reginald','vinny','kyle']);
const arrays=new Set(['profile','loggedShots','equipmentHistory','rangeSessions','importSignatures']);
const objects=new Set(['wedgeFeels','greens','holeNotes','betState']);
const stored=(key,fallback)=>JSON.parse(localStorage.getItem(key)??JSON.stringify(fallback));
const isObject=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);

function save(values){
 const previous=new Map();
 try{
  for(const [key,value] of Object.entries(values)){
   previous.set(key,localStorage.getItem(key));
   localStorage.setItem(key,JSON.stringify(value));
  }
 }catch(error){
  for(const [key,value] of previous){
   if(value===null)localStorage.removeItem(key);
   else localStorage.setItem(key,value);
  }
  throw error;
 }
}

function snapshot(){
 const result={};
 for(const [field,key] of Object.entries(fields)){
  const raw=localStorage.getItem(key);
  if(raw===null)continue;
  // Older Starter’s Desk builds also wrote the caddie ID as a raw string.
  result[field]=field==='selectedCaddie'&&caddies.has(raw)?raw:JSON.parse(raw);
 }
 result.profile??=[];
 return result;
}

function validateBackup(backup){
 if(!isObject(backup)||!Array.isArray(backup.profile)||backup.profile.some(club=>
  !isObject(club)||typeof club.name!=='string'||!club.name.trim()||
  !Number.isFinite(club.manualCarry??club.carry)||(club.n!=null&&!Number.isFinite(club.n))||
  (club.manualCarry!=null&&!Number.isFinite(club.manualCarry))))throw Error('Choose a valid Dagger bag backup.');
 const next={};
 for(const [field,key] of Object.entries(fields)){
  if(!Object.hasOwn(backup,field))continue;
  const value=backup[field];
  if(arrays.has(field)&&!Array.isArray(value)||objects.has(field)&&!isObject(value))throw Error('The backup contains invalid '+field+'.');
  if(field==='selectedCaddie'&&!caddies.has(value))continue;
  if(field==='personality'&&!['pro','dry','smart'].includes(value))continue;
  if(field==='roast'&&![0,1,2,3].includes(Number(value)))continue;
  if(field==='betState'&&(!Array.isArray(value.results)||value.results.length!==18))throw Error('The backup contains an invalid round record.');
  next[key]=value;
 }
 return next;
}

function download(data,name){
 const link=document.createElement('a');
 const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
 link.href=url;link.download=name;link.click();
 setTimeout(()=>URL.revokeObjectURL(url),1000);
}

function importRange(text,name){
 const signature=[name,text.length,text.slice(0,250),text.slice(-250)].join('|');
 const signatures=stored(fields.importSignatures,[]);
 if(signatures.includes(signature))return 0;
 const {headers,shots}=readMonitorExport(text);
 const [clubColumn,carryColumn,offColumn]=['Club Type','Carry Distance','Carry Deviation Distance'].map(field=>headers.indexOf(field));
 if([clubColumn,carryColumn,offColumn].some(index=>index<0))throw Error('Use Club Type, Carry Distance and Carry Deviation Distance columns in yards.');
 const groups=new Map();
 for(const row of shots){
  const club=row[clubColumn],carry=Number(row[carryColumn]),off=Math.abs(Number(row[offColumn]));
  if(!club||!row[offColumn]||!Number.isFinite(carry)||carry<=0||!Number.isFinite(off))continue;
  const group=groups.get(club)||{total:0,offline:0,n:0};
  group.total+=carry;group.offline+=off;group.n++;
  groups.set(club,group);
 }
 if(!groups.size)throw Error('No usable range shots were found.');
 const profile=stored(fields.profile,[]);
 const sessions=stored(fields.rangeSessions,[]);
 const byClub=Object.fromEntries([...groups].map(([name,{total,n}])=>[name,{carry:total/n,n}]));
 let count=0;
 for(const [club,{total,offline,n}] of groups){
  const old=profile.find(entry=>entry.name===club);
  if(old){
   const previous=Number.isFinite(old.carry)&&Number.isFinite(old.n)&&old.n>0?old.n:0;
   old.carry=((old.carry||0)*previous+total)/(previous+n);
   old.off=Number.isFinite(old.off)?(old.off*previous+offline)/(previous+n):offline/n;
   old.n=previous+n;
  }else profile.push({name:club,carry:total/n,off:offline/n,n});
  count+=n;
 }
 const session={date:new Date().toLocaleDateString(),shots:count,clubs:[...groups.keys()],byClub};
 save({[fields.profile]:profile,[fields.rangeSessions]:[...sessions,session],
  [fields.importSignatures]:[...signatures,signature],dagger_setup_complete:true});
 return count;
}

export function mountBagTools(root,refresh){
 const status=root.querySelector('#lab-bag-tools-status');
 const wedges=root.querySelector('#lab-wedge-feels');
 const updateWedges=()=>{
  const saved=stored(fields.wedgeFeels,{});
  for(const input of wedges.querySelectorAll('input'))input.value=saved[input.name]??'';
 };
 const run=async work=>{
  try{status.textContent=await work();}
  catch(error){status.textContent=error.message||'The operation could not be saved.';}
 };
 const onFile=(id,handler)=>root.querySelector(id).addEventListener('change',event=>{
  const file=event.target.files[0];
  event.target.value='';
  if(file)run(()=>handler(file));
 });
 wedges.addEventListener('submit',event=>{
  event.preventDefault();
  run(()=>{
   const entries=[...new FormData(wedges)].filter(([,value])=>value.trim());
   save({[fields.wedgeFeels]:Object.fromEntries(entries.map(([key,value])=>[key,Number(value)]))});
   return 'Wedge feels saved.';
  });
 });
 wedges.querySelector('[type=reset]').addEventListener('click',event=>{
  event.preventDefault();
  run(()=>{save({[fields.wedgeFeels]:{}});updateWedges();return 'Wedge feels cleared.';});
 });
 root.querySelector('#lab-export-bag').addEventListener('click',()=>run(()=>{
  download(snapshot(),'dagger-bag-backup.json');
  return 'Backup exported.';
 }));
 onFile('#lab-restore-bag',async file=>{
  if(file.size>20_000_000)throw Error('Choose a Dagger backup under 20 MB.');
  const values=validateBackup(JSON.parse(await file.text()));
  if(!window.confirm('Restore the records included in this backup on this device? Your current records will be kept in a recovery copy.'))return 'Restore canceled.';
  const previous=snapshot();
  save({...values,dagger_lab_before_restore_v1:previous,dagger_setup_complete:true});
  updateWedges();refresh();
  return 'Backup restored.';
 });
 root.querySelector('#lab-export-recovery').addEventListener('click',()=>run(()=>{
  const previous=stored('dagger_lab_before_restore_v1',null);
  if(!previous)return 'No previous restore was recorded.';
  download(previous,'dagger-before-restore.json');
  return 'Recovery copy exported.';
 }));
 onFile('#lab-import-range',async file=>{
  if(file.size>256_000)throw Error('Choose a CSV under 256 KB.');
  const count=importRange(await file.text(),file.name);
  if(!count)return 'This range file was already imported.';
  refresh();
  return 'Imported '+count+' range shots into saved club averages.';
 });
 run(()=>{updateWedges();return '';});
}
