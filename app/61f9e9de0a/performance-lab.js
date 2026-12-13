import {loadTour,simulatorScorecards} from './tour-career.js';
import {careerSimulatorHandicap,formatSimulatorHandicap} from './simulator-handicap.js';
import {mountBagTools} from './lab-bag-tools.js';
import {equipmentImage,findEquipmentClub,illustrateClubSelect,readEquipmentBag} from './equipment-collection.js';
import {mountLabEquipment} from './lab-equipment.js';
import {applySignature,signatureDock,clubhouseIcon,signatureHero} from './signature-system.js?v=visual-shell-1';
import {bagGapping,compareEquipment,filterPerformanceRows,measuredPerformanceRows,performanceSession,performanceTrends,summarizePerformance} from './performance-analytics.js';
import {normalizeShotMeasurement} from './measured-shot-dispersion.js';
import {launchMonitorBatch,mergeLaunchMonitorBatch,parseLaunchMonitorCsv,readMonitorExport,mapMonitorExport} from './launch-monitor-import.js';

applySignature(document);
function refreshSimulatorTrend(){
 try{
  const career=loadTour(localStorage);
  const rounds=simulatorScorecards(career);
  if(!rounds.length)return;
  const index=careerSimulatorHandicap(career);
  const average=(rounds.reduce((sum,round)=>sum+round.total,0)/rounds.length).toFixed(1);
  document.getElementById('lab-simulator-trend').textContent=
   'Simulator scoring average '+average+(index.index===null?'':' · Simulator HCP '+formatSimulatorHandicap(index.index));
 }catch{}
}
refreshSimulatorTrend();
window.addEventListener('pageshow',refreshSimulatorTrend);

const hero = signatureHero(document, {title:'The Lab', subtitle:'Player performance', art:'./lab-art/greeting.webp', base:'../../'});
hero.classList.add('signature-standalone-hero');
document.querySelector('.lab-mast').replaceWith(hero);
document.body.classList.add('signature-lab-route');
const dock=signatureDock(document,{base:'../../',current:'lab',icon:clubhouseIcon,labLabel:'The Lab'});
dock.classList.add('signature-clubhouse-dock');
document.body.append(dock);

const key='dagger_shot_log';
const $=id=>document.getElementById(id);
const club=$('club'), sample=$('sample'), session=$('session'), equipment=$('equipment');
const manual=$('manual'), importer=$('import'), edit=$('edit'), chart=$('chart');
const round=value=>Math.round(value*10)/10;
let selected=null, plotted=[], displayed=[];
let bagEntries=[];
const resolveClub=name=>findEquipmentClub(bagEntries,name);
const updateClubArt=illustrateClubSelect(club,resolveClub);
const updateRecordingArt=illustrateClubSelect(manual.elements.club,resolveClub);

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
function lateralSpread(rows,mean){
 if(rows.length<2)return null;
 return Math.sqrt(rows.reduce((sum,{measurement})=>sum+(measurement.lateralYards-mean)**2,0)/rows.length);
}
function renderChart(rows){
 chart.hidden=!rows.length;
 $('chart-empty').hidden=!!rows.length;
 const label=$('chart-reading');
 label.textContent='';
 plotted=[];
 if(!rows.length)return;
 const width=chart.clientWidth,height=chart.clientHeight,dpr=window.devicePixelRatio||1;
 if(!width)return;
 const ctx=chart.getContext('2d');
 chart.width=width*dpr;
 chart.height=height*dpr;
 ctx.scale(dpr,dpr);
 const {carry,lateral}=summarizePerformance(rows);
 const side=Math.max(20,Math.ceil(Math.max(-lateral.min,lateral.max)/5)*5);
 const range=Math.max(20,Math.ceil(Math.max(carry.mean-carry.min,carry.max-carry.mean)/5)*5);
 const centerX=(width-28)/2,centerY=(height-24)/2;
 const radius=Math.min(centerX-7,centerY-8);
 const sx=radius/side,sy=radius/range;
 const x=value=>centerX+value*sx;
 const y=value=>centerY-(value-carry.mean)*sy;
 ctx.strokeStyle='#597365';
 ctx.setLineDash([2,3]);
 for(const ring of [radius,radius*.65]){
  ctx.beginPath();
  ctx.arc(centerX,centerY,ring,0,2*Math.PI);
  ctx.stroke();
 }
 ctx.setLineDash([]);
 ctx.strokeStyle='#91a79b';
 ctx.beginPath();
 ctx.moveTo(centerX,8);ctx.lineTo(centerX,height-29);
 ctx.moveTo(centerX-radius,centerY);ctx.lineTo(centerX+radius,centerY);
 ctx.stroke();
 ctx.font='10px system-ui';
 ctx.fillStyle='#c4d0c5';
 ctx.textAlign='left';
 for(let i=-2;i<=2;i++){
  const value=carry.mean+i*range/2;
  ctx.fillText(round(value),width-25,y(value)+3);
 }
 ctx.textAlign='center';
 for(const [offset,description] of [[-side,' L'],[0,''],[side,' R']]){
  ctx.fillText(offset ? round(Math.abs(offset))+description : 'Target',x(offset),height-9);
 }
 if(rows.length>2){
  const points=rows.map(({measurement})=>[(measurement.lateralYards-lateral.mean)*sx,(carry.mean-measurement.carryYards)*sy]);
  const moment=(a,b)=>points.reduce((sum,p)=>sum+p[a]*p[b],0)/points.length;
  const xx=moment(0,0), yy=moment(1,1), xy=moment(0,1);
  const delta=Math.hypot(xx-yy,2*xy);
  const major=1.5*Math.sqrt((xx+yy+delta)/2);
  const minor=1.5*Math.sqrt(Math.max(0,(xx+yy-delta)/2));
  if(major>0&&minor>0){
   ctx.beginPath();
   ctx.ellipse(x(lateral.mean),centerY,major,minor,Math.atan2(2*xy,xx-yy)/2,0,2*Math.PI);
   ctx.fillStyle='#9ac77b17';ctx.fill();ctx.strokeStyle='#9ac77b';ctx.stroke();
  }
 }
 ctx.fillStyle='#b6e59c';
 for(const row of rows){
  const point={x:x(row.measurement.lateralYards),y:y(row.measurement.carryYards),row};
  ctx.beginPath();ctx.arc(point.x,point.y,2,0,2*Math.PI);ctx.fill();plotted.push(point);
 }
}
const clubLabel=name=>name.replace(/^(\d+)\s*(?:iron|i)$/i,'$1i').replace(/^(\d+)\s*(?:wood|w)$/i,'$1w');
function renderGaps(rows){
 const profiles=bagGapping(rows);
 const max=Math.max(1,...profiles.map(row=>row.mean));
 const nodes=profiles.map(row=>{
  const button=make('button',undefined,'gap-row');
  button.type='button';
  button.setAttribute('aria-pressed',String(row.name===club.value));
  const label=make('abbr',clubLabel(row.name));
  const details=row.count<3?'small sample':row.overlap?'ranges overlap':row.gap!==null?round(row.gap)+' yd median gap':row.count+' shots';
  label.title=row.name+' · '+details;
  button.setAttribute('aria-label',row.name+' · '+round(row.mean)+' yd average · '+details);
  const bar=make('i',undefined,'gap-bar');
  bar.style.height=52*row.mean/max+'px';
  bar.setAttribute('aria-hidden','true');
  button.append(equipmentImage(document,resolveClub(row.name)),make('span',String(round(row.mean))),bar,label);
  button.onclick=()=>{club.value=row.name;render();club.focus();};
  return button;
 });
 $('gapping').replaceChildren(...(nodes.length?nodes:[make('p','No measured club carries in this view.','subline')]));
}
function setMetric(id,stat,unit,precision=0){
 const output=$(id);
 if(!stat){output.textContent='—';return;}
 output.replaceChildren(stat.mean.toLocaleString('en-US',{maximumFractionDigits:precision,minimumFractionDigits:precision})+' ',make('small',unit));
}
function renderTrendChart(id,days,key){
 const svg=$(id);
 const values=days.filter(day=>day[key]);
 svg.hidden=values.length<2;
 svg.replaceChildren();
 if(svg.hidden)return;
 const low=Math.min(...values.map(day=>day[key].mean));
 const high=Math.max(...values.map(day=>day[key].mean));
 const first=Date.parse(values[0].date), last=Date.parse(values.at(-1).date);
 const line=document.createElementNS('http://www.w3.org/2000/svg','polyline');
 line.setAttribute('points',values.map(day=>{
  const x=3+(Date.parse(day.date)-first)*144/(last-first);
  const y=high===low?16:29-26*(day[key].mean-low)/(high-low);
  return x+','+y;
 }).join(' '));
 line.setAttribute('fill','none');
 line.setAttribute('stroke','#9ac77b');
 line.setAttribute('stroke-width','1.5');
 svg.append(line);
}
function render(){
 try{
  bagEntries=readEquipmentBag();
  const effectiveCarry=row=>row.manualCarry??row.carry??0;
  const bag=[...new Set(bagEntries.filter(row=>typeof row?.name==='string'&&row.name.trim())
   .sort((a,b)=>effectiveCarry(b)-effectiveCarry(a)).map(row=>row.name))];
  const ordered=bag.map(name=>[name,name]);
  const rows=measuredPerformanceRows(readList(key));
  $('lab-bag').textContent=equipment.value||(bag.length?bag.length+' clubs':'No bag clubs');
  options(club,[...ordered,...labelPairs(rows.map(row=>row.shot.club).filter(name=>!bag.includes(name)))],'Choose a club');
  if(!club.value&&rows.length)club.value=rows.at(-1).shot.club;
  options(manual.elements.club,ordered,'Choose a bag club');
  updateClubArt();
  updateRecordingArt();
  options(session,labelPairs(rows.map(row=>performanceSession(row.shot))),'All sessions');
  const configurations=labelPairs(rows.flatMap(row=>typeof row.shot.lab?.equipment==='string'&&row.shot.lab.equipment?[row.shot.lab.equipment]:[]));
  options(equipment,configurations,'All equipment');
  for(const id of ['compare-a','compare-b'])options($(id),configurations,'Choose configuration');
  const criteria={session:session.value,from:$('from').value,to:$('to').value,marked:sample.value==='marked'};
  const comparable=filterPerformanceRows(rows,criteria);
  const subset=filterPerformanceRows(comparable,{equipment:equipment.value});
  displayed=filterPerformanceRows(subset,{club:club.value}).filter(row=>row.shot.club===club.value);
  const {carry:profile,lateral,spin,launch}=summarizePerformance(displayed);
  $('lab-total').textContent=subset.length+' shots';
  const sessions=new Set(subset.map(({shot})=>performanceSession(shot))).size;
  $('lab-sessions-count').textContent=sessions?sessions+' '+(sessions===1?'session':'sessions'):'';
  setMetric('mean-carry',profile,'yds');
  setMetric('mean-spin',spin,'rpm');
  const spread=lateral&&lateralSpread(displayed,lateral.mean);
  $('spread').replaceChildren(spread===null?'—':'±'+spread.toFixed(1)+' ',...(spread===null?[]:[make('small','yds')]));
  setMetric('spin-mean',spin,'rpm');
  setMetric('launch-mean',launch,'°',1);
  $('launch-label').textContent=launch?launch.count+' measured shots':'No measured launch';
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
   'Middle 50% carry '+round(profile.low)+'–'+round(profile.high)+' yd · Median miss '+directional(lateral.median)+' · Dispersion ellipse: 1.5 standard deviations.':'';
  $('spin').textContent=spin?round(spin.median)+' rpm median backspin · '+spin.count+' of '+displayed.length+' shots with spin':'';
  if(!spin)$('spin').textContent='No measured spin';
  $('lab-error').hidden=true;
  renderChart(displayed);
  renderGaps(subset);
  const days=performanceTrends(displayed);
  renderTrendChart('spin-trend',days,'spin');
  renderTrendChart('launch-trend',days,'launch');
  const trend=days.map(({date,carry,spin,launch})=>make('p',date+' · '+round(carry.median)+' yd median · '+carry.count+' shots'+(spin?' · '+round(spin.median)+' rpm median ('+spin.count+' measured)':'')+(launch?' · '+launch.mean.toFixed(1)+'° mean launch':''),'lab-history-row'));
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
 edit.elements.spin.value=row.shot.lab?.spin??'';
 edit.elements.launch.value=row.shot.lab?.launch??'';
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
  else {
   const lab={...shot.lab,marked:edit.elements.marked.checked,excluded:edit.elements.excluded.checked};
   for(const field of ['spin','launch']){
    if(edit.elements[field].value==='')delete lab[field];
    else lab[field]=edit.elements[field].valueAsNumber;
   }
   shots[selected.index]={...shot,measurement:validate(edit.elements),lab};
  }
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
$('compare-open').onclick=()=>viewButtons[2].click();
for(const filter of [club,sample,session,equipment,$('from'),$('to'),$('compare-a'),$('compare-b')])filter.onchange=render;
function openRecording(importSession = false){
 const imports = importer.closest('details');
 manual.hidden = importSession;
 imports.open = importSession;
 $('recording').querySelector('[data-import-close]').hidden = !importSession;
 manual.elements.club.value=club.value;
 updateRecordingArt();
 $('record-status').textContent='';
 $('recording').showModal();
}
$('record').onclick=()=>openRecording();
$('overview-import').onclick=()=>openRecording(true);
for(const button of document.querySelectorAll('[data-close]'))button.onclick=()=>button.closest('dialog').close();
manual.onsubmit=event=>{
 event.preventDefault();
 try{
  const shot={club:manual.elements.club.value,measurement:validate(manual.elements),
   source:'performance-lab',date:new Date().toISOString(),result:'Manually entered measurement',lab:metadata(manual)};
  if(!shot.club)throw Error('Add a club to your bag before recording a shot.');
  for(const field of ['spin','launch']){
   if(manual.elements[field].value!=='')shot.lab[field]=manual.elements[field].valueAsNumber;
  }
  write([...readList(key),shot]);
  club.value=shot.club;
  manual.elements.carry.value='';manual.elements.lateral.value='';manual.elements.spin.value='';manual.elements.launch.value='';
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
  for(const key of ['mapClub','mapCarry','mapLateral','mapSpin','mapLaunch']){
   fields[key].value='';
   options(fields[key],columns,key==='mapSpin'?'Skip backspin':key==='mapLaunch'?'Skip launch':'Choose column');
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
  units:fields.mapUnits.value,spin:column('mapSpin'),launch:column('mapLaunch')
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
function refreshBag(){
 render();
 document.dispatchEvent(new Event('dcc:equipment-saved'));
}
const refreshEquipment=mountLabEquipment($('lab-equipment'),refreshBag);
mountBagTools($('lab-bag-tools'),()=>{refreshEquipment();refreshBag();});
const cloud=$('lab-cloud-bag');
cloud.addEventListener('toggle',async()=>{
 if(!cloud.open||cloud.querySelector('.dcc-cloud-utility'))return;
 const status=cloud.querySelector('[data-cloud-bag-host] > p');
 status.textContent='Connecting to Cloud Golf Bag…';
 try{
  await import('./golfer-bag-sync.js');
  status.hidden=true;
 }catch{
  status.textContent='Cloud Golf Bag is unavailable. Reopen The Lab when you have a connection.';
 }
});
if(new URLSearchParams(location.search).get('view')==='equipment')viewButtons[2].click();
render();
