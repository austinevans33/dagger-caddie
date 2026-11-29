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
