import {normalizeShotMeasurement} from './measured-shot-dispersion.js';

const HEADER='club,carry_yards,lateral_yards';
const NUMBER=/^-?\d+(?:\.\d+)?$/;
const MAX_ROWS=500;

export function parseLaunchMonitorCsv(text,bag) {
  if(typeof text!=='string'||text.length>64_000)throw Error('Use a CSV of up to 64 KB.');
  const [header,...lines]=text.trim().replace(/^\uFEFF/,'').split(/\r?\n/);
  if(header?.toLowerCase().split(',').map(field=>field.trim()).join(',')!==HEADER)
    throw Error('Use the header club,carry_yards,lateral_yards.');
  const clubs=new Map(bag.map(name=>[name.trim().toLowerCase(),name]));
  const rows=[];
  for(const [index,line] of lines.entries()){
    if(!line.trim())continue;
    if(rows.length===MAX_ROWS)throw Error('Import up to 500 shots at a time.');
    const [label,carry,lateral,...rest]=line.split(',').map(field=>field.trim());
    const club=clubs.get(label.toLowerCase());
    const measurement=normalizeShotMeasurement({
      source:'launch-monitor',carryYards:NUMBER.test(carry)?Number(carry):NaN,
      lateralYards:NUMBER.test(lateral)?Number(lateral):NaN,
    });
    if(!club||!measurement||rest.length)throw Error('Check the club and measured yardages on line '+(index+2)+'.');
    rows.push({club,measurement});
  }
  if(!rows.length)throw Error('Add at least one measured shot.');
  return rows;
}

export async function launchMonitorBatch(rows, now=new Date()) {
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(rows)));
  const id=Array.from(new Uint8Array(hash),value=>value.toString(16).padStart(2,'0')).join('');
  return rows.map((row,index)=>({...row,date:now.toISOString(),source:'launch-monitor-import',launchMonitorBatch:id,
    launchMonitorRow:index,result:'Measured launch-monitor shot'}));
}

export function mergeLaunchMonitorBatch(saved,batch) {
  if(!Array.isArray(saved))throw Error('Shot history is invalid.');
  const existing=new Set(saved.filter(row=>typeof row?.launchMonitorBatch==='string')
    .map(row=>row.launchMonitorBatch+':'+row.launchMonitorRow));
  const added=batch.filter(row=>!existing.has(row.launchMonitorBatch+':'+row.launchMonitorRow));
  return {shots:[...saved,...added],count:added.length};
}

// Read configurable CSV exports without guessing vendor field names or units.
// Standard single-line CSV fields can be quoted. Multi-line cells are rejected.
export function readMonitorExport(text) {
  if(typeof text!=='string'||text.length>256_000)throw Error('Use a CSV of up to 256 KB.');
  const lines=text.replace(/^\uFEFF/,'').trim().split(/\r?\n/).filter(line=>line.trim());
  if(lines.length<2||lines.length>501)throw Error('Choose 1 to 500 shot rows with a header.');
  const field=/(?:"((?:[^"]|"")*)"|([^",]*))(,|$)/gy;
  const rows=lines.map((line,index)=>{
    const result=[];
    let offset=0;
    while(offset<line.length){
      field.lastIndex=offset;
      const found=field.exec(line);
      if(!found||field.lastIndex<=offset)throw Error('Check the CSV quotes on line '+(index+1)+'.');
      result.push((found[1]?.replace(/""/g,'"')??found[2]).trim());
      offset=field.lastIndex;
      if(!found[3]&&offset<line.length)throw Error('Check the CSV fields on line '+(index+1)+'.');
      if(!found[3])break;
      if(offset===line.length)result.push('');
    }
    return result;
  });
  const [headers,...shots]=rows;
  if(headers.length<3||shots.some(row=>row.length!==headers.length))throw Error('Every shot row must match the CSV header.');
  return {headers,shots};
}

export function mapMonitorExport(table,{club,carry,lateral,units,spin=null,launch=null},bag) {
  const columns=[club,carry,lateral,...[spin,launch].filter(column=>column!==null)];
  if(new Set(columns).size!==columns.length||columns.some(i=>!Number.isInteger(i)||i<0||i>=table.headers.length))
    throw Error('Choose separate measurement columns.');
  if(!/\bcarry\b/i.test(table.headers[carry])||/\b(total|side|lateral)\b/i.test(table.headers[carry]))
    throw Error('Choose a measured carry column. Total and side are separate fields.');
  if(!/\b(side|lateral|offline|off.line)\b/i.test(table.headers[lateral]))
    throw Error('Choose a signed side or lateral column.');
  if(spin!==null&&(!/\b(?:backspin|spin(?:[ _-]+rate)?)\b/i.test(table.headers[spin])||/\b(?:axis|side|lateral)\b/i.test(table.headers[spin])))
    throw Error('Choose a measured backspin or spin-rate column in rpm.');
  if(launch!==null&&(!/\b(?:launch|angle)\b/i.test(table.headers[launch])||/\b(?:direction|side|horizontal)\b/i.test(table.headers[launch])))
    throw Error('Choose the measured vertical launch angle in degrees.');
  if(!['yards','meters'].includes(units))throw Error('Confirm the export distance units.');
  const normalize=name=>name.trim().toLowerCase().replace(/^([1-9])\s*(?:i|iron)$/,'$1 iron');
  const bagByLabel=new Map();
  for(const name of bag){
    const key=normalize(name);
    bagByLabel.set(key,bagByLabel.has(key)?null:name);
  }
  const distance=value=>NUMBER.test(value)?Number(value)/(units==='meters'?0.9144:1):NaN;
  return table.shots.map((row,index)=>{
    const name=bagByLabel.get(normalize(row[club]));
    const measurement=normalizeShotMeasurement({source:'launch-monitor',carryYards:distance(row[carry]),lateralYards:distance(row[lateral])});
    if(!name||!measurement)throw Error('Check bag names, signed lateral and carry on shot '+(index+1)+'.');
    const lab={};
    for(const [key,column,min,max,label] of [['spin',spin,0,25000,'spin in rpm'],['launch',launch,-90,90,'launch angle in degrees']]){
      if(column===null||row[column]==='')continue;
      const value=NUMBER.test(row[column])?Number(row[column]):NaN;
      if(!Number.isFinite(value)||value<min||value>max)throw Error('Check '+label+' on shot '+(index+1)+'.');
      lab[key]=value;
    }
    return Object.keys(lab).length?{club:name,measurement,lab}:{club:name,measurement};
  });
}

export function reviseImportedMeasurement(saved,{batch,row},measurement) {
  if(!Array.isArray(saved))throw Error('Shot history is invalid.');
  const index=saved.findIndex(shot=>shot?.source==='launch-monitor-import'&&
    shot.launchMonitorBatch===batch&&shot.launchMonitorRow===row);
  if(index<0)throw Error('This imported shot is no longer in the history.');
  const next=[...saved];
  if(measurement===null){next.splice(index,1);return next;}
  const verified=normalizeShotMeasurement({...measurement,source:'launch-monitor'});
  if(!verified)throw Error('Enter valid measured carry and signed lateral yards.');
  next[index]={...next[index],measurement:verified};
  return next;
}
