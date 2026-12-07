import {normalizeShotMeasurement} from './measured-shot-dispersion.js';
import {launchMonitorBatch,mergeLaunchMonitorBatch,parseLaunchMonitorCsv} from './launch-monitor-import.js';

const key='dagger_shot_log';
const $=id=>document.getElementById(id);
const club=$('club'), sample=$('sample'), session=$('session'), equipment=$('equipment');
const manual=$('manual'), importer=$('import'), edit=$('edit'), chart=$('chart');
const round=value=>Math.round(value*10)/10;
let selected=null, plotted=[], displayed=[];

function readList(name){
 const data=JSON.parse(localStorage.getItem(name)??'[]');
 if(!Array.isArray(data))throw Error('Saved history is unreadable.');
 return data;
}
function write(shots){localStorage.setItem(key,JSON.stringify(shots));}
function make(tag,copy,cls){
 const node=document.createElement(tag);
 if(copy!==undefined)node.textContent=copy;
 if(cls)node.className=cls;
 return node;
}
function options(select,values,emptyLabel){
 const previous=select.value;
 const entries=emptyLabel?[new Option(emptyLabel,'')]:[];
 select.replaceChildren(...entries,...values.map(([id,label])=>new Option(label,id)));
 if(values.some(([id])=>id===previous))select.value=previous;
}
const labelPairs=labels=>[...new Set(labels)].sort((a,b)=>a.localeCompare(b,undefined,{numeric:true})).map(label=>[label,label]);
function group(shot){
 const day=typeof shot.date==='string'&&/^\d{4}-\d\d-\d\d/.test(shot.date)?shot.date.slice(0,10):'Undated';
 return [day,shot.lab?.kind,shot.lab?.session||(!shot.lab&&shot.launchMonitorBatch?'Import '+shot.launchMonitorBatch.slice(0,8):'')].filter(Boolean).join(' · ');
}
function metadata(form){
 return {kind:form.elements.kind.value,session:form.elements.session.value.trim(),equipment:form.elements.equipment.value.trim()};
}
function validate(fields){
 const result=normalizeShotMeasurement({source:'launch-monitor',carryYards:fields.carry.valueAsNumber,lateralYards:fields.lateral.valueAsNumber});
 if(!result)throw Error('Enter valid measured carry and lateral yardages.');
 return result;
}
function sortedStats(values){
 const sorted=[...values].sort((a,b)=>a-b);
 function percentile(fraction){
  const point=(sorted.length-1)*fraction,lower=Math.floor(point);
  return sorted[lower]+(sorted[Math.ceil(point)]-sorted[lower])*(point-lower);
 }
 return {median:percentile(.5),low:percentile(.25),high:percentile(.75),count:sorted.length};
}
const stats=rows=>sortedStats(rows.map(({measurement})=>measurement.carryYards));
function directional(value){
 return value===0?'on line':round(Math.abs(value))+' yd '+(value<0?'left':'right');
}
function renderChart(rows){
 chart.hidden=!rows.length;
 $('chart-empty').hidden=!!rows.length;
 const label=$('chart-reading');
 plotted=[];
 if(!rows.length){label.textContent='';return;}
 const ctx=chart.getContext('2d');
 const width=chart.clientWidth,height=chart.clientHeight,dpr=window.devicePixelRatio||1;
 if(!width)return;
 chart.width=width*dpr;chart.height=height*dpr;ctx.scale(dpr,dpr);
 const left=37,right=width-12,top=16,bottom=height-34;
 const lateral=rows.map(row=>row.measurement.lateralYards);
 const carries=rows.map(row=>row.measurement.carryYards);
 const side=Math.max(10,Math.ceil(Math.max(...lateral.map(Math.abs))/5)*5);
 const min=Math.max(0,Math.floor((Math.min(...carries)-5)/10)*10);
 const max=Math.ceil((Math.max(...carries)+5)/10)*10;
 const x=v=>left+(v-min)/(max-min)*(right-left);
 const y=v=>top+(side-v)/(2*side)*(bottom-top);
 ctx.font='11px system-ui';
 for(let i=0;i<=4;i++){
  const carry=min+(max-min)*i/4,offset=side-side*i/2;
  ctx.strokeStyle='#3e524e';
  ctx.setLineDash([]);ctx.beginPath();ctx.moveTo(x(carry),top);ctx.lineTo(x(carry),bottom);ctx.stroke();
  ctx.strokeStyle=offset===0?'#a1c7b9':'#3e524e';ctx.setLineDash(offset===0?[4,4]:[]);
  ctx.beginPath();ctx.moveTo(left,y(offset));ctx.lineTo(right,y(offset));ctx.stroke();
  ctx.fillStyle='#ccdcd4';ctx.textAlign='right';ctx.fillText((offset>0?'+':'')+round(offset),left-6,y(offset)+4);
  ctx.textAlign='center';ctx.fillText(round(carry),x(carry),bottom+15);
 }
 ctx.fillText('Carry (yd)',(left+right)/2,height-3);
 ctx.fillStyle='#c1eedb';
 for(const row of rows){
  const point={x:x(row.measurement.carryYards),y:y(row.measurement.lateralYards),row};
  ctx.beginPath();ctx.arc(point.x,point.y,3.6,0,2*Math.PI);ctx.fill();plotted.push(point);
 }
 label.textContent='Dashed line = target. Left is negative. Tap a shot to inspect it.';
}
function renderGaps(rows){
 const grouped=new Map();
 for(const row of rows){
  if(!grouped.has(row.shot.club))grouped.set(row.shot.club,[]);
  grouped.get(row.shot.club).push(row);
 }
 const profiles=[...grouped].map(([name,shots])=>({name,...stats(shots)})).sort((a,b)=>b.median-a.median);
 const min=Math.min(...profiles.map(row=>row.low))-5,max=Math.max(...profiles.map(row=>row.high))+5;
 const percent=value=>100*(value-min)/(max-min)+'%';
 const nodes=profiles.map((row,index)=>{
  const before=profiles[index-1];
  const overlap=before?.count>=3&&row.count>=3&&before.low<=row.high;
  const button=make('button',undefined,'gap-row');
  button.type='button';
  const name=make('span',row.name);
  name.append(make('small',row.count<3?'Few shots':overlap?'Ranges overlap':row.count+' shots'));
  const value=make('span',round(row.median)+' yd');
  if(row.count>=3)value.append(make('small',round(row.low)+'–'+round(row.high)+' yd'));
  const interval=make('span',undefined,'interval');
  interval.setAttribute('aria-hidden','true');
  interval.style.setProperty('--left',percent(row.low));
  interval.style.setProperty('--width',100*(row.high-row.low)/(max-min)+'%');
  interval.style.setProperty('--median',percent(row.median));
  if(row.count>=3)interval.append(make('i'));
  interval.append(make('b'));
  button.append(name,value,interval);
  button.onclick=()=>{club.value=row.name;render();club.focus();};
  return button;
 });
 $('gapping').replaceChildren(...(nodes.length?nodes:[make('p','No measured club carries in this view.','subline')]));
}
function render(){
 try{
  const bag=readList('dagger_profile').map(row=>row?.name).filter(name=>typeof name==='string'&&name.trim());
  const rows=readList(key).flatMap((shot,index)=>{
   const measurement=normalizeShotMeasurement(shot?.measurement);
   return measurement&&typeof shot.club==='string'&&shot.club.trim()?[{shot,index,measurement}]:[];
  });
  options(club,labelPairs([...bag,...rows.map(row=>row.shot.club)]),'Choose a club');
  if(!club.value&&rows.length)club.value=rows.at(-1).shot.club;
  options(manual.elements.club,labelPairs(bag),'Choose a bag club');
  options(session,labelPairs(rows.map(row=>group(row.shot))),'All sessions');
  options(equipment,labelPairs(rows.flatMap(row=>row.shot.lab?.equipment?[row.shot.lab.equipment]:[])),'All equipment');
  const subset=rows.filter(({shot})=>(sample.value==='all'||shot.lab?.marked===true)&&
    (!session.value||group(shot)===session.value)&&(!equipment.value||shot.lab?.equipment===equipment.value));
  displayed=subset.filter(row=>row.shot.club===club.value);
  const profile=displayed.length?stats(displayed):null;
  $('median').textContent=profile?round(profile.median)+' yd':'—';
  $('count').textContent=displayed.length;
  $('sample-size').textContent=displayed.length?(displayed.length<10?'Small sample':displayed.length<25?'Moderate sample':'Larger sample'):'';
  const lateral=displayed.length?sortedStats(displayed.map(row=>row.measurement.lateralYards)):null;
  $('chart-summary').textContent=profile?.count>=3?
   'Middle 50% carry '+round(profile.low)+'–'+round(profile.high)+' yd · Median miss '+directional(lateral.median):'';
  const spin=displayed.map(row=>row.shot.lab?.spin).filter(Number.isFinite);
  $('spin').textContent=spin.length?round(sortedStats(spin).median)+' rpm median backspin · '+spin.length+' of '+displayed.length+' shots with spin':'';
  $('spin').hidden=!spin.length;
  $('lab-error').hidden=true;
  renderChart(displayed);
  renderGaps(subset);
  const nodes=[...displayed].reverse().map(row=>{
   const {shot,measurement}=row;
   const spin=Number.isFinite(shot.lab?.spin)?' · '+round(shot.lab.spin)+' rpm':'';
   const button=make('button',round(measurement.carryYards)+' yd carry · '+directional(measurement.lateralYards)+spin,'shot-row');
   button.type='button';
   button.append(make('small',group(shot)+(shot.lab?.equipment?' · '+shot.lab.equipment:'')+(shot.lab?.marked?' · Marked':'')));
   button.onclick=()=>beginEdit(row);
   return button;
  });
  $('shots').replaceChildren(...(nodes.length?nodes:[make('p','No measured shots in this view.','subline')]));
 }catch(error){$('lab-error').textContent=error.message;$('lab-error').hidden=false;}
}
function beginEdit(row){
 selected={index:row.index,snapshot:JSON.stringify(row.shot)};
 edit.elements.carry.value=row.measurement.carryYards;
 edit.elements.lateral.value=row.measurement.lateralYards;
 edit.elements.marked.checked=row.shot.lab?.marked===true;
 $('edit-status').textContent='';
 $('editing').showModal();
}
function saveEdit(remove){
 try{
  const shots=readList(key),shot=shots[selected.index];
  if(JSON.stringify(shot)!==selected.snapshot)throw Error('This shot changed in another window. Reopen it to edit.');
  if(remove)shots.splice(selected.index,1);
  else shots[selected.index]={...shot,measurement:validate(edit.elements),lab:{...shot.lab,marked:edit.elements.marked.checked}};
  write(shots);
  $('editing').close();
  render();
 }catch(error){$('edit-status').textContent=error.message;}
}
for(const filter of [club,sample,session,equipment])filter.onchange=render;
$('record').onclick=()=>{
 manual.elements.club.value=club.value;
 $('record-status').textContent='';
 $('recording').showModal();
};
for(const button of document.querySelectorAll('[data-close]'))button.onclick=()=>button.closest('dialog').close();
manual.onsubmit=event=>{
 event.preventDefault();
 try{
  const shot={club:manual.elements.club.value,measurement:validate(manual.elements),
   source:'performance-lab',date:new Date().toISOString(),result:'Manually entered measurement',lab:metadata(manual)};
  if(!shot.club)throw Error('Add a club to your bag before recording a shot.');
  if(manual.elements.spin.value!=='')shot.lab.spin=manual.elements.spin.valueAsNumber;
  write([...readList(key),shot]);
  club.value=shot.club;
  manual.elements.carry.value='';manual.elements.lateral.value='';manual.elements.spin.value='';
  $('recording').close();render();
 }catch(error){$('record-status').textContent=error.message;}
};
importer.onsubmit=async event=>{
 event.preventDefault();
 const submit=importer.querySelector('button');
 submit.disabled=true;
 try{
  const names=Array.from(manual.elements.club.options,row=>row.value).filter(Boolean);
  const batch=(await launchMonitorBatch(parseLaunchMonitorCsv(importer.elements.csv.value,names)))
   .map(shot=>({...shot,lab:metadata(importer)}));
  const merged=mergeLaunchMonitorBatch(readList(key),batch);
  if(merged.count){write(merged.shots);importer.elements.csv.value='';}
  $('record-status').textContent=merged.count?'Imported '+merged.count+' measured shots.':'These shots are already in your history.';
  render();
 }catch(error){$('record-status').textContent=error.message;}
 finally{submit.disabled=false;}
};
edit.onsubmit=event=>{event.preventDefault();saveEdit(false);};
$('delete-shot').onclick=()=>{if(window.confirm('Delete this measured shot?'))saveEdit(true);};
chart.onclick=event=>{
 const position=chart.getBoundingClientRect();
 const x=event.clientX-position.left,y=event.clientY-position.top;
 const nearest=plotted.reduce((best,point)=>{
  const distance=Math.hypot(x-point.x,y-point.y);
  return distance<(best?.distance??22)?{distance,row:point.row}:best;
 },null);
 if(nearest){
  const m=nearest.row.measurement;
  $('chart-reading').textContent=round(m.carryYards)+' yd carry · '+directional(m.lateralYards);
 }
};
window.addEventListener('resize',()=>renderChart(displayed));
window.addEventListener('storage',event=>{if(event.key===key||event.key==='dagger_profile')render();});
window.addEventListener('pageshow',render);
render();
