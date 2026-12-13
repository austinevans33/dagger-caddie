import {careerSimulatorHandicap} from '../../app/61f9e9de0a/simulator-handicap.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import {loadTour,saveSimulatorRound,saveTourRound,TOUR_KEY} from '../../app/61f9e9de0a/tour-career.js';
import {readCareerBackup,restoreCareerBackup} from '../../app/61f9e9de0a/tour-career-recovery.js';
import {planCareerSync} from './reconcile.mjs';
import {careerSnapshotService} from './snapshots.mjs';
import {firestoreCareerStore} from './firestore-store.mjs';

function device(){
 const data=new Map();
 return {getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value)};
}

test('a real-format backup restores practice cards, a Tour card, and the same provisional handicap',async()=>{
 const original=device(),replacement=device();
 const conditions={course:'Pebble Beach',tee:'Blue',putting:'auto',mulligans:'none',simulatorRules:'Full Swing Pro 2.0'};
 const first=saveSimulatorRound(original,{...conditions,date:'2026-12-12',total:'74'});
 const record=saveTourRound(original,{...conditions,eventId:'founders',season:2026,division:'simulator',
  member:'Test Member',date:'2026-12-13',total:'72'});
 saveSimulatorRound(original,{...conditions,course:'Unlisted NC Course',date:'2026-12-10',total:'68',par:72});
 const raw=original.getItem(TOUR_KEY);
 const originalIndex=careerSimulatorHandicap(loadTour(original));
 assert.equal(originalIndex.provisional,true);
 assert.equal(originalIndex.eligible.length,3);
 const validated=readCareerBackup(raw);
 assert.equal(validated.practiceRounds[0].id,first.id);
 assert.equal(validated.events[0].cards[0].signature,record.cards[0].signature);

 const cloudData=new Map();
 const uid='test-member';
 const db={
  collection(name){
   assert.equal(name,'memberCareerSnapshots');
   return {doc(id){
    assert.match(id,/^[0-9a-f]{64}$/);
    return {id,get:async()=>({data:()=>cloudData.get(id)})};
   }};
  },
  runTransaction:async operation=>operation({
   get:ref=>ref.get(),
   set:(ref,value)=>cloudData.set(ref.id,value)
  })
 };
 const service=careerSnapshotService({readCareer:readCareerBackup,store:firestoreCareerStore(db)});
 const plan=planCareerSync({uid,localRaw:raw,cloud:null,readCareer:readCareerBackup});
 assert.equal(plan.action,'confirm-import');
 const submitted=await service({auth:{uid},data:{action:'save',raw,
  mutationId:'test-career-migration',expectedRevision:plan.expectedRevision}});
 assert.equal(submitted.snapshot.revision,1);
 const current=(await service({auth:{uid},data:{action:'read'}})).current;
 const recover=planCareerSync({uid,localRaw:null,cloud:current,readCareer:readCareerBackup});
 assert.equal(recover.action,'recover');
 restoreCareerBackup(replacement,recover.snapshot.raw);
 assert.deepEqual(loadTour(replacement),validated);
 assert.equal(replacement.getItem(TOUR_KEY),raw);
 const restoredIndex=careerSimulatorHandicap(loadTour(replacement));
 assert.deepEqual(restoredIndex,originalIndex);
 assert.equal(restoredIndex.eligible[0].reference.method,'standard');
 assert.throws(()=>restoreCareerBackup(replacement,recover.snapshot.raw),/already exists/);
 assert.equal((await service({auth:{uid:'other-member'},data:{action:'read'}})).current,null);
});
