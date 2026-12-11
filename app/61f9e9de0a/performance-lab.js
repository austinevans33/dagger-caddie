import {applySignature,signatureDock} from './signature-system.js';
import {bagGapping,compareEquipment,filterPerformanceRows,measuredPerformanceRows,performanceSession,performanceTrends,summarizePerformance} from './performance-analytics.js';
import {normalizeShotMeasurement} from './measured-shot-dispersion.js';
import {launchMonitorBatch,mergeLaunchMonitorBatch,parseLaunchMonitorCsv,readMonitorExport,mapMonitorExport} from './launch-monitor-import.js';

applySignature(document);
document.body.classList.add('signature-lab-route');
document.body.append(signatureDock(document,{base:'../../',current:'lab'}));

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
function metadata(form){
 return {date:form.elements.date.value,kind:form.elements.kind.value,session:form.elements.session.value.trim(),equipment:form.elements.equipment.value.trim()};
}
function validate(fields){
 const result=normalizeShotMeasurement({source:'launch-monitor',carryYards:fields.carry.valueAsNumber,lateralYards:fields.lateral.valueAsNumber});
 if(!result)throw Error('Enter valid measured carry and lateral yardages.');
 return result;
}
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
 const x=v=>left+(v+side)/(2*side)*(right-left);
 const y=v=>bottom-(v-min)/(max-min)*(bottom-top);
 ctx.font='11px system-ui';
 for(let i=0;i<=4;i++){
  const carry=min+(max-min)*i/4,offset=-side+side*i/2;
  ctx.strokeStyle=offset===0?'#a1c7b9':'#3e524e';
  ctx.setLineDash(offset===0?[4,4]:[]);
  ctx.beginPath();ctx.moveTo(x(offset),top);ctx.lineTo(x(offset),bottom);ctx.stroke();
  ctx.strokeStyle='#3e524e';ctx.setLineDash([]);
  ctx.beginPath();ctx.moveTo(left,y(carry));ctx.lineTo(right,y(carry));ctx.stroke();
  ctx.fillStyle='#ccdcd4';ctx.textAlign='right';ctx.fillText(round(carry),left-6,y(carry)+4);
  ctx.textAlign='center';ctx.fillText(offset===0?'Target':round(Math.abs(offset))+(offset<0?' L':' R'),x(offset),bottom+15);
 }
 ctx.textAlign='left';
 ctx.fillText('Carry (yd)',left,11);
 ctx.fillStyle='#c1eedb';
 for(const row of rows){
  const point={x:x(row.measurement.lateralYards),y:y(row.measurement.carryYards),row};
  ctx.beginPath();ctx.arc(point.x,point.y,3.6,0,2*Math.PI);ctx.fill();plotted.push(point);
 }
 label.textContent='Tap a shot to inspect its carry and miss.';
}
function renderGaps(rows){
 const profiles=bagGapping(rows);
 const min=Math.min(...profiles.map(row=>row.low))-5,max=Math.max(...profiles.map(row=>row.high))+5;
 const percent=value=>100*(value-min)/(max-min)+'%';
 const nodes=profiles.map(row=>{

  const button=make('button',undefined,'gap-row');
  button.type='button';
  const name=make('span',row.name);
  name.append(make('small',row.count<3?'Few shots':row.overlap?'Ranges overlap':row.gap!==null?round(row.gap)+' yd gap':row.count+' shots'));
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
  const rows=measuredPerformanceRows(readList(key));
  $('lab-bag').textContent=(bag.length?bag.length+' bag clubs':'No bag clubs')+' · '+rows.length+' recorded shots';
  options(club,labelPairs([...bag,...rows.map(row=>row.shot.club)]),'Choose a club');
  if(!club.value&&rows.length)club.value=rows.at(-1).shot.club;
  options(manual.elements.club,labelPairs(bag),'Choose a bag club');
  options(session,labelPairs(rows.map(row=>performanceSession(row.shot))),'All sessions');
  const configurations=labelPairs(rows.flatMap(row=>typeof row.shot.lab?.equipment==='string'&&row.shot.lab.equipment?[row.shot.lab.equipment]:[]));
  options(equipment,configurations,'All equipment');
  for(const id of ['compare-a','compare-b'])options($(id),configurations,'Choose configuration');
  const criteria={session:session.value,from:$('from').value,to:$('to').value,marked:sample.value==='marked'};
  const comparable=filterPerformanceRows(rows,criteria);
  const subset=filterPerformanceRows(comparable,{equipment:equipment.value});
  displayed=filterPerformanceRows(subset,{club:club.value}).filter(row=>row.shot.club===club.value);
  const {carry:profile,lateral,spin}=summarizePerformance(displayed);
  const comparison=compareEquipment(comparable,club.value,$('compare-a').value,$('compare-b').value);
  $('compare-results').replaceChildren(...(comparison?comparison.map(row=>{
   const data=row.carry;
   return make('p',row.equipment+' · '+(data?round(data.median)+' yd median · '+data.count+' shots'+
    (row.spin?' · '+round(row.spin.median)+' rpm median ('+row.spin.count+' with spin)':''):'No matching shots'));
  }):[make('p','Choose two configurations for the selected club.','subline')]));
  $('median').textContent=profile?round(profile.median)+' yd':'—';
  $('count').textContent=displayed.length;
  $('sample-size').textContent=displayed.length?(displayed.length<10?'Small sample':displayed.length<25?'Moderate sample':'Larger sample'):'';
  $('chart-summary').textContent=profile?.count>=3?
   'Middle 50% carry '+round(profile.low)+'–'+round(profile.high)+' yd · Median miss '+directional(lateral.median):'';
  $('spin').textContent=spin?round(spin.median)+' rpm median backspin · '+spin.count+' of '+displayed.length+' shots with spin':'';
  $('spin').hidden=!spin;
  $('lab-error').hidden=true;
  renderChart(displayed);
  renderGaps(subset);
  const days=performanceTrends(displayed);
  const trend=days.map(({date,carry,spin})=>make('p',date+' · '+round(carry.median)+' yd median · '+carry.count+' shots'+(spin?' · '+round(spin.median)+' rpm median ('+spin.count+' measured)':''),'lab-history-row'));
  $('trend-list').replaceChildren(...(trend.length?trend:[make('p','Record dated measurements to see trends.','subline')]));
  const history=filterPerformanceRows(rows,{...criteria,club:club.value,equipment:equipment.value,includeExcluded:true})
   .filter(row=>row.shot.club===club.value);
  const sessionCounts=new Map();
  for(const {shot} of history){
   const label=performanceSession(shot);
   sessionCounts.set(label,(sessionCounts.get(label)||0)+1);
  }
  $('session-history').replaceChildren(...[...sessionCounts].reverse().map(([label,count])=>make('p',label+' · '+count+' shots','lab-history-row')));
  const nodes=[...history].reverse().map(row=>{
   const {shot,measurement}=row;
   const spin=Number.isFinite(shot.lab?.spin)?' · '+round(shot.lab.spin)+' rpm':'';
   const button=make('button',round(measurement.carryYards)+' yd carry · '+directional(measurement.lateralYards)+spin,'shot-row');
   button.type='button';
   button.append(make('small',performanceSession(shot)+(shot.lab?.equipment?' · '+shot.lab.equipment:'')+(shot.lab?.marked?' · Marked':'')+(shot.lab?.excluded===true?' · Excluded':'')));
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
 edit.elements.excluded.checked=row.shot.lab?.excluded===true;
 $('edit-status').textContent='';
 $('editing').showModal();
}
function saveEdit(remove){
 try{
  const shots=readList(key),shot=shots[selected.index];
  if(JSON.stringify(shot)!==selected.snapshot)throw Error('This shot changed in another window. Reopen it to edit.');
  if(remove)shots.splice(selected.index,1);
  else shots[selected.index]={...shot,measurement:validate(edit.elements),lab:{...shot.lab,marked:edit.elements.marked.checked,excluded:edit.elements.excluded.checked}};
  write(shots);
  $('editing').close();
  render();
 }catch(error){$('edit-status').textContent=error.message;}
}
const viewButtons=document.querySelectorAll('[data-lab-view]');
for(const button of viewButtons)button.addEventListener('click',()=>{
 for(const tab of viewButtons)tab.setAttribute('aria-pressed',String(button===tab));
 for(const panel of document.querySelectorAll('[data-lab-panel]'))panel.hidden=panel.id!=='lab-'+button.dataset.labView;
 if(button.dataset.labView==='overview')renderChart(displayed);
});
for(const filter of [club,sample,session,equipment,$('from'),$('to'),$('compare-a'),$('compare-b')])filter.onchange=render;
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
let mappedTable=null;
function clearMapping(){
 mappedTable=null;
 $('lab-mapping').hidden=true;
}
importer.elements.csv.addEventListener('input',clearMapping);
$('lab-csv-file').onchange=async event=>{
 const file=event.target.files[0];
 if(!file)return;
 try{
  if(file.size>256000)throw Error('Use a CSV of up to 256 KB.');
  const contents=await file.text();
  if(event.target.files[0]!==file)return;
  importer.elements.csv.value=contents;
  clearMapping();
  $('record-status').textContent='File loaded. Map columns for nonstandard exports.';
 }catch(error){$('record-status').textContent=error.message;}
};
$('lab-map').onclick=()=>{
 try{
  mappedTable=readMonitorExport(importer.elements.csv.value);
  const fields=importer.elements;
  const columns=mappedTable.headers.map((name,index)=>[String(index),name]);
  for(const key of ['mapClub','mapCarry','mapLateral','mapSpin']){
   fields[key].value='';
   options(fields[key],columns,key==='mapSpin'?'Skip backspin':'Choose column');
  }
  fields.mapUnits.value='';
  $('lab-mapping').hidden=false;
  $('record-status').textContent='';
 }catch(error){clearMapping();$('record-status').textContent=error.message;}
};
function importRows(names){
 if(!mappedTable)return parseLaunchMonitorCsv(importer.elements.csv.value,names);
 const fields=importer.elements;
 const column=name=>fields[name].value===''?null:Number(fields[name].value);
 return mapMonitorExport(mappedTable,{
  club:column('mapClub'),carry:column('mapCarry'),lateral:column('mapLateral'),
  units:fields.mapUnits.value,spin:column('mapSpin')
 },names);
}
importer.onsubmit=async event=>{
 event.preventDefault();
 const submit=event.submitter??importer.querySelector('[type=submit]');
 submit.disabled=true;
 try{
  const names=Array.from(manual.elements.club.options,row=>row.value).filter(Boolean);
  const sessionDetails=metadata(importer);
  const batch=(await launchMonitorBatch(importRows(names)))
   .map(shot=>({...shot,lab:{...shot.lab,...sessionDetails}}));
  const merged=mergeLaunchMonitorBatch(readList(key),batch);
  if(merged.count){write(merged.shots);importer.elements.csv.value='';$('lab-csv-file').value='';clearMapping();}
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
