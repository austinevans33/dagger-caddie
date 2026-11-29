// Accumulate sourced US course identities and prioritize review without promoting discoveries.
import {createHash} from 'node:crypto';
import {readFile,rename,writeFile} from 'node:fs/promises';
import {parseArgs} from 'node:util';
import {founderFactoryInventory,founderCatalogRecords,founderMapRecord} from '../app/61f9e9de0a/founders-verified-scorecards.js';

const {values:{state,region,snapshot,sha,source,inventory,preflight,qualification,exceptions},positionals}=parseArgs({
  options:Object.fromEntries(['state','region','snapshot','sha','source','inventory','preflight','qualification','exceptions'].map(key=>[key,{type:'string'}])),
});
if(positionals.length||!inventory)throw Error('Provide --inventory and optionally a pinned regional snapshot');
const states=new Set('AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY'.split(' '));
const mapApi='https://api.openstreetmap.org/api/0.6/map.json?bbox=';
const geofabrik=/^https:\/\/download\.geofabrik\.de\/north-america\/us\/(?:[a-z-]+\/)?[a-z-]+(?:-latest|-[0-9]{6})\.osm\.pbf$/;
if(state&&!states.has(state))throw Error('Invalid US state');
if([region,snapshot,sha,source].some(Boolean)&&
 (!states.has(state)||!region?.trim()||!snapshot||!/^[a-f0-9]{64}$/.test(sha??'')||
   !(source?.startsWith(mapApi)||geofabrik.test(source??''))))throw Error('Invalid regional source pin');

const compare=(left,right)=>left.localeCompare(right,'en');
const normalized=name=>name.normalize('NFKD').replace(/\p{Mark}/gu,'').toLowerCase().replace(/[^a-z0-9]/gu,'');
const clubName=name=>normalized(name).replace(/(?:golfclub|golfcourse)$/u,'');
const curated=founderFactoryInventory();
const courseState=course=>course.region.match(/, ([A-Z]{2})$/)?.[1];
const osmId=url=>{
  const match=/^https:\/\/www\.openstreetmap\.org\/(node|way|relation)\/([1-9]\d*)(?:\/)?$/.exec(url??'');
  return match?match[1]+':'+match[2]:null;
};
const mappedIdentities=new Map();
for(const entry of curated){
  const course=founderCatalogRecords(entry.name).find(item=>item.providerCourseId===entry.id);
  const id=osmId(founderMapRecord(course)?.source);
  if(!id)continue;
  if(!mappedIdentities.has(id))mappedIdentities.set(id,[]);
  mappedIdentities.get(id).push(entry.id);
}

let database={version:1,imports:{},observations:{}};
try {database=JSON.parse(await readFile(inventory,'utf8'));}
catch(error) {if(error.code!=='ENOENT')throw error;}
if(database.version!==1||!database.imports||!database.observations)throw Error('Invalid course inventory version');

if(snapshot){
  const bytes=await readFile(snapshot);
  if(createHash('sha256').update(bytes).digest('hex')!==sha)throw Error('Regional source SHA-256 mismatch');
  const data=JSON.parse(bytes);
  if(!Array.isArray(data.elements))throw Error('Invalid OSM snapshot');
  if(geofabrik.test(source)&&(data.upstream?.source!==source||!(/^[a-f0-9]{64}$/).test(data.upstream?.sha256??'')))
    throw Error('State extract source or input SHA-256 is missing');
  const importId=state+':'+region+':'+sha;
  const entries=[];
  for(const item of data.elements) {
    const name=typeof item.tags?.name==='string'?item.tags.name.trim():'';
    if(item.tags?.leisure!=='golf_course'||!name||!['node','way','relation'].includes(item.type)||
       !Number.isSafeInteger(item.id)||item.id<=0)continue;
    const evidence={id:item.type+':'+item.id,state,name,town:item.tags['addr:city']??null};
    entries.push(evidence);
  }
  database.imports[importId]={state,region,source,sha,namedFeatures:entries.length,
    ...(data.upstream?.source===source?{upstreamSha256:data.upstream.sha256}:{})};
  for(const entry of entries) {
    const previous=database.observations[entry.id]??[];
    database.observations[entry.id]=[...previous.filter(row=>row.importId!==importId),{...entry,importId}];
  }
  const pending=inventory+'.'+process.pid+'.tmp';
  await writeFile(pending,JSON.stringify(database,null,2)+'\n',{flag:'wx'});
  await rename(pending,inventory);
}

let drawingRows=[];
if(preflight) {
  const report=JSON.parse(await readFile(preflight,'utf8'));
  drawingRows=report.courses;
  if(!Array.isArray(drawingRows))throw Error('Invalid course preflight report');
}
const drawings=new Map(drawingRows.map(row=>[row.id,row]));
const qualificationEvidence=new Map();
if(qualification){
  const input=JSON.parse(await readFile(qualification,'utf8'));
  if(!Array.isArray(input))throw Error('Qualification evidence must be an array');
  const ids=new Set(curated.map(entry=>entry.id));
  for(const row of input){
    if(!ids.has(row.courseId)||qualificationEvidence.has(row.courseId)||
       !/^[a-f0-9]{40}$/.test(row.head??'')||!/^https:\/\/github\.com\/austinevans33\/dagger-caddie\/actions\/runs\/\d+$/.test(row.run??'')||
       !['scorecard-only','partially-mapped','fully-mapped'].includes(row.mapping)||!row.checks?.trim())
      throw Error('Invalid course-specific qualification evidence');
    qualificationEvidence.set(row.courseId,row);
  }
}
const queue=[];
const sameName=new Map();
for(const rows of Object.values(database.observations)){
  const states=new Set(rows.map(row=>row.state));
  const names=new Set(rows.map(row=>normalized(row.name)));
  const {id,name,town,state}=rows[0];
  const exact=mappedIdentities.get(id)??[];
  const hint=curated.filter(item=>courseState(item)===state&&clubName(item.name)===clubName(name));
  const record={id,name,state,town,observations:rows.length,status:'official-scorecard-needed',possibleMatches:hint.map(item=>item.id)};
  if(states.size>1||names.size>1||exact.length>1)record.status='identity-review';
  else if(exact.length===1) Object.assign(record,{status:'catalog-linked',catalogId:exact[0]});
  else if(hint.length)record.status='identity-review';
  const key=state+':'+normalized(name);
  if(!sameName.has(key))sameName.set(key,[]);
  sameName.get(key).push(record);
  queue.push(record);
}
for(const group of sameName.values()){
  if(group.length>1)for(const record of group)if(record.status!=='catalog-linked')record.status='identity-review';
}
queue.sort((a,b)=>compare(a.state,b.state)||compare(a.name,b.name)||compare(a.id,b.id));
const reviewed=curated.filter(item=>!state||courseState(item)===state).map(item=>{
  const row=drawings.get(item.id);
  const mapped=row?.mappedHoles;
  const mapping=!row?'unmeasured':mapped===row.holeCount?'fully-mapped':
    mapped>0||row.partialHoles?.length?'partially-mapped':'scorecard-only';
  const evidence=qualificationEvidence.get(item.id);
  return {id:item.id,name:item.name,region:item.region,scorecardReady:item.scorecardReady,
    ghostReady:row?.ghostReady??null,mapping,mappedHoles:mapped??null,holeCount:row?.holeCount??null,partialHoles:row?.partialHoles??[],
    releaseQualification:row?.ghostReady&&evidence?.mapping===mapping?evidence:'unrecorded'};
});
const exceptionRows=exceptions?JSON.parse(await readFile(exceptions,'utf8')):[];
if(!Array.isArray(exceptionRows)||exceptionRows.some(row=>!curated.some(item=>item.id===row.courseId)||
   !['geometry','scorecard'].includes(row.kind)||!row.reason?.trim()||!Array.isArray(row.holes)||
   row.holes.some(hole=>!Number.isInteger(hole)||hole<1||hole>18)))
  throw Error('Invalid course source exception');
const selectedIds=new Set(reviewed.map(row=>row.id));
const sourceExceptions=exceptionRows.filter(row=>selectedIds.has(row.courseId));
const geometryBlocked=new Set(sourceExceptions.filter(row=>row.kind==='geometry').map(row=>row.courseId));
const mappingQueue=reviewed.filter(row=>row.scorecardReady&&row.mapping!=='fully-mapped'&&!geometryBlocked.has(row.id));
const scope=queue.filter(item=>!state||item.state===state);
console.log(JSON.stringify({
  inventoryCoverage:'sampled regional input, not a national census',
  imports:Object.values(database.imports),
  counts:{osmNamedFeatures:scope.length,exactCatalogLinks:scope.filter(r=>r.status==='catalog-linked').length,
    identityReview:scope.filter(r=>r.status==='identity-review').length,scorecardReady:reviewed.filter(r=>r.scorecardReady).length,
    mappedHoles:preflight?reviewed.reduce((total,row)=>total+(row.mappedHoles??0),0):null,
    partialHoles:preflight?reviewed.reduce((total,row)=>total+row.partialHoles.length,0):null,
    ghostReady:reviewed.filter(r=>r.ghostReady).length,partiallyMapped:reviewed.filter(r=>r.mapping==='partially-mapped').length,
    fullyMapped:reviewed.filter(r=>r.mapping==='fully-mapped').length,releaseQualifiedIndividually:reviewed.filter(r=>r.releaseQualification!=='unrecorded').length},
  discoveryQueue:scope,mappingQueue,sourceExceptions,reviewed,
},null,2));
