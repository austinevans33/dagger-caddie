import {normalizeShotMeasurement} from './measured-shot-dispersion.js';

export function distribution(values){
 const sorted=values.filter(Number.isFinite).sort((a,b)=>a-b);
 if(!sorted.length)return null;
 function percentile(fraction){
  const point=(sorted.length-1)*fraction,lower=Math.floor(point);
  return sorted[lower]+(sorted[Math.ceil(point)]-sorted[lower])*(point-lower);
 }
 return {count:sorted.length,min:sorted[0],max:sorted.at(-1),mean:sorted.reduce((sum,value)=>sum+value,0)/sorted.length,median:percentile(.5),low:percentile(.25),high:percentile(.75)};
}

export function measurementDate(shot){
 const date=String(shot.lab?.date||shot.date||'').slice(0,10);
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date))return '';
 const parsed=new Date(date+'T00:00:00Z');
 return Number.isFinite(+parsed)&&parsed.toISOString().slice(0,10)===date?date:'';
}

export function performanceSession(shot){
 const batch=typeof shot.launchMonitorBatch==='string'&&shot.launchMonitorBatch
  ?'Import '+shot.launchMonitorBatch.slice(0,8):'';
 const name=typeof shot.lab?.session==='string'?shot.lab.session.trim():'';
 return [measurementDate(shot)||'Undated',shot.lab?.kind,name||batch].filter(Boolean).join(' · ');
}

export function measuredPerformanceRows(shots){
 return shots.flatMap((shot,index)=>{
  const measurement=normalizeShotMeasurement(shot?.measurement);
  return measurement&&typeof shot.club==='string'&&shot.club.trim()?[{shot,index,measurement}]:[];
 });
}

export function filterPerformanceRows(rows,{club='',equipment='',session='',from='',to='',marked=false,includeExcluded=false}={}){
 if(from&&to&&from>to)throw Error('Start date must come before the end date.');
 return rows.filter(({shot})=>{
  const date=measurementDate(shot);
  return (includeExcluded||shot.lab?.excluded!==true)&&(!club||shot.club===club)&&(!equipment||shot.lab?.equipment===equipment)&&
   (!session||performanceSession(shot)===session)&&(!marked||shot.lab?.marked===true)&&
   (!(from||to)||(date&&(!from||date>=from)&&(!to||date<=to)));
 });
}

export function summarizePerformance(rows){
 return {
  carry:distribution(rows.map(({measurement})=>measurement.carryYards)),
  lateral:distribution(rows.map(({measurement})=>measurement.lateralYards)),
  spin:distribution(rows.map(({shot})=>shot.lab?.spin)),
  launch:distribution(rows.map(({shot})=>shot.lab?.launch))
 };
}

export function bagGapping(rows){
 const grouped=new Map();
 for(const row of rows){
  if(!grouped.has(row.shot.club))grouped.set(row.shot.club,[]);
  grouped.get(row.shot.club).push(row);
 }
 const clubs=[...grouped].map(([name,entries])=>({name,...summarizePerformance(entries).carry}))
  .sort((a,b)=>b.median-a.median||a.name.localeCompare(b.name));
 return clubs.map((club,index)=>{
  const previous=clubs[index-1];
  return {...club,gap:previous&&previous.count>=3&&club.count>=3?previous.median-club.median:null,
   overlap:previous&&previous.count>=3&&club.count>=3?previous.low<=club.high:null};
 });
}

export function compareEquipment(rows,club,first,second){
 if(!club||!first||!second||first===second)return null;
 return [first,second].map(equipment=>({
  equipment,...summarizePerformance(filterPerformanceRows(rows,{equipment,club}))
 }));
}


export function performanceTrends(rows){
 const days=new Map();
 for(const row of rows){
  const day=measurementDate(row.shot);
  if(!day)continue;
  if(!days.has(day))days.set(day,[]);
  days.get(day).push(row);
 }
 return [...days].sort(([a],[b])=>a.localeCompare(b)).map(([date,entries])=>({date,...summarizePerformance(entries)}));
}
