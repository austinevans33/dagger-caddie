import assert from 'node:assert/strict';
import test from 'node:test';
import {createHash} from 'node:crypto';
import {mkdtemp,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';

test('replayed snapshots keep exact identity, ambiguous links queued and no release claims',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'dcc-inventory-'));
 try{
  const input=join(dir,'input.json'), db=join(dir,'inventory.json');
  const bytes=JSON.stringify({elements:[{id:17348373,type:'relation',tags:{leisure:'golf_course',name:'Shining Rock Golf Club'}},
   {id:5,type:'way',tags:{leisure:'golf_course',name:'Shining Rock Golf Club'}},
   {id:9,type:'way',tags:{leisure:'golf_course',name:'Same Club'}},
   {id:10,type:'way',tags:{leisure:'golf_course',name:'Same Club'}},
   {id:33,type:'way',tags:{leisure:'golf_course'}}]});
  await writeFile(input,bytes);
  const sha=createHash('sha256').update(bytes).digest('hex');
  const run=(...args)=>spawnSync(process.execPath,['scripts/course-factory-inventory.mjs','--inventory',db,...args],{encoding:'utf8'});
  const args=['--snapshot',input,'--region','town','--sha',sha,'--state','MA','--source','https://api.openstreetmap.org/api/0.6/map.json?bbox=0,0,1,1'];
  for(let repeat=0;repeat<2;repeat++){
   const result=run(...args);
   assert.equal(result.status,0,result.stderr);
   const report=JSON.parse(result.stdout);
   assert.equal(report.counts.osmNamedFeatures,4);
   assert.equal(report.counts.exactCatalogLinks,1);
   assert.equal(report.counts.identityReview,3);
   assert.equal(report.counts.releaseQualifiedIndividually,0);
   assert.equal(report.imports.length,1);
  }
  assert.equal(JSON.parse(run('--state','NC').stdout).counts.osmNamedFeatures,0);
  const report=join(dir,'preflight.json');
  await writeFile(report,JSON.stringify({courses:[{id:'shining-rock-northbridge-ma',ghostReady:true,
   mappedHoles:18,holeCount:18}]}));
  const evidence=['--preflight',report,'--qualification','docs/course-factory/release-evidence.json'];
  assert.equal(JSON.parse(run(...evidence).stdout).counts.releaseQualifiedIndividually,1);
  await writeFile(report,JSON.stringify({courses:[{id:'shining-rock-northbridge-ma',ghostReady:true,
   mappedHoles:17,holeCount:18}]}));
  assert.equal(JSON.parse(run(...evidence).stdout).counts.releaseQualifiedIndividually,0);
  assert.match(run(...args.slice(0,4),'--sha','0'.repeat(64),...args.slice(6)).stderr,/SHA-256 mismatch/);
 }finally{await rm(dir,{recursive:true,force:true});}
});
