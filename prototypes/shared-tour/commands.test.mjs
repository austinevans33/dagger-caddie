import test from 'node:test';
import assert from 'node:assert/strict';
import {createSharedTourCommands} from './commands.mjs';

test('callable boundary resolves trusted setup, conceals membership and reads immutable final standings',async()=>{
 let now=15;
 let event={state:'open',opensAt:10,closesAt:20,rounds:1,directorUid:'owner',
  members:[{uid:'owner',publicId:'member-01',displayName:'Member'}],
  flights:[{id:'pilot',division:'simulator',setupId:'locked-config'}]};
 const entries=new Map();
 let archive;
 const store={transact:async (id,fn)=>{
  assert.equal(id,'founders-2026');
  return fn({readEvent:()=>event,readEntry:uid=>entries.get(uid),writeEntry:(uid,entry)=>entries.set(uid,entry),
   listEntries:()=>[...entries.values()],readArchive:()=>archive,writeFinal:(final,standings)=>{event=final;archive=standings;}});
 }};
 const submit=createSharedTourCommands({store,clock:()=>now,resolveSetup:async({evidenceId})=>
  evidenceId==='reviewed-evidence'?'locked-config':undefined});
 const run=(uid,action,fields={})=>submit({auth:uid?{uid}:null,data:{eventId:'founders-2026',action,...fields}});
 assert.deepEqual(await run(null,'standings'),{ok:false,reason:'unauthenticated'});
 assert.deepEqual(await run('outside','standings'),{ok:false,reason:'event-unavailable'});
 const card={id:'command-for-round-one',flightId:'pilot',round:1,scores:Array(18).fill(4),expectedRevision:0};
 assert.equal((await run('owner','submit',{...card,verifiedSetupId:'locked-config'})).reason,'setup-not-eligible');
 assert.deepEqual(await run('owner','submit',{...card,evidenceId:'reviewed-evidence'}),{ok:true,replay:false,revision:1});
 now=20;
 const final=await run('owner','finalize');
 assert.deepEqual(final.standings[0].champions,['member-01']);
 assert.deepEqual(await run('owner','standings'),final);
 assert.equal(JSON.stringify(final).includes('owner'),false);
 assert.equal(entries.get('owner').cards.length,1);
});
