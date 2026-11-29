import assert from 'node:assert/strict';
import test from 'node:test';
import {archiveChampionship,bindChampionshipCard,championshipStandings,createChampionship,createNextEdition,postChampionshipScore,readChampionships,saveChampionship,syncChampionshipCard} from '../app/61f9e9de0a/trip-championship.js';
import {saveActiveRound} from '../app/61f9e9de0a/starters-desk-session.js';
import {saveSoloScore,startSoloCard,setSoloLength} from '../app/61f9e9de0a/solo-scorecard.js';

const memory=()=>{const data=new Map();return {getItem:key=>data.get(key),setItem:(key,value)=>data.set(key,value)};};
const players=[{name:'Austin',team:'Blue',allowance:8},{name:'Ben',team:'Green',allowance:3}];
const rounds=[{date:'2026-12-05',course:'The Rock',holes:18},{date:'2026-12-06',course:'The Valley',holes:18}];
const selection={course:{provider:'opengolfapi',providerCourseId:'rock',name:'The Rock',region:'MA'},tee:{providerTeeId:'white',name:'White',totalYards:6100},holeNumber:18};
test('ordinary scores wrap, corrections update standings, and a different active round cannot replace a saved result',()=>{
 const storage=memory();
 saveActiveRound(storage,selection,1760000000000);
 startSoloCard(storage);
 let trip=bindChampionshipCard(storage,createChampionship({name:'Cup De Diesel Nips',format:'net',players,rounds},'trip'),'r0','p0');
 saveSoloScore(storage,4);
 trip=syncChampionshipCard(storage,trip);
 assert.deepEqual(championshipStandings(trip).find(row=>row.name==='Austin'),{name:'Austin',complete:0,holes:1,total:null,rank:null});
 for(let i=1;i<18;i++)saveSoloScore(storage,4);
 trip=syncChampionshipCard(storage,trip);
 assert.equal(championshipStandings(trip)[0].total,64);
 saveSoloScore(storage,5);
 trip=saveChampionship(storage,syncChampionshipCard(storage,trip));
 assert.equal(readChampionships(storage)[0].results['r0:p0'].gross,73);
 assert.equal(championshipStandings(trip)[0].total,65);
 assert.throws(()=>postChampionshipScore(trip,'r0','p0',72),/linked scorecard/);
 saveActiveRound(storage,selection,1760000001000);
 startSoloCard(storage);
 assert.equal(syncChampionshipCard(storage,trip),trip);
});
test('team ranking applies only completed round allowances and archive locks the result',()=>{
 const storage=memory();
 let trip=createChampionship({name:'Cup',format:'team-net',players,rounds},'trip');
 trip=postChampionshipScore(trip,'r0','p0',80);
 trip=postChampionshipScore(trip,'r0','p1',75);
 assert.deepEqual(championshipStandings(trip).map(row=>[row.rank,row.total]),[[1,72],[1,72]]);
 assert.throws(()=>archiveChampionship(trip),/Complete every/);
 trip=postChampionshipScore(trip,'r1','p0',78);
 trip=postChampionshipScore(trip,'r1','p1',76);
 trip=saveChampionship(storage,archiveChampionship(trip));
 assert.throws(()=>saveChampionship(storage,{...trip,archived:false}),/archived/);
 assert.deepEqual(championshipStandings(trip).map(row=>row.total),[142,145]);
});
test('shortening the active card removes a stale partially recorded 18-hole trip result',()=>{
 const storage=memory();
 saveActiveRound(storage,selection,1760000000000);
 startSoloCard(storage);
 saveSoloScore(storage,4);
 const trip=bindChampionshipCard(storage,createChampionship({name:'Cup',format:'gross',players,rounds},'trip'),'r0','p0');
 setSoloLength(storage,9);
 assert.deepEqual(syncChampionshipCard(storage,trip).results,{});
});

test('a shotgun start matches the ordinary scorecard and an annual edition resets results',()=>{
 const storage=memory();
 saveActiveRound(storage,selection,1760000000000);
 startSoloCard(storage);
 const config={name:'Custom Cup',format:'gross',players,rounds:[{...rounds[0],startHole:18}]};
 let trip=createChampionship(config,'2026');
 assert.throws(()=>bindChampionshipCard(storage,createChampionship({...config,rounds:[{...rounds[0],startHole:1}]},'wrong'),'r0','p0'),/starting hole/);
 for (const [id,total] of [['p0',72],['p1',73]]) trip=postChampionshipScore(trip,'r0',id,total);
 trip=archiveChampionship(trip);
 assert.deepEqual(trip.champions,['Austin']);
 const next=createNextEdition(trip,{...config,rounds:[{...rounds[0],date:'2027-12-05'}]},'2027');
 assert.equal(next.seriesId,'2026');
 assert.equal(next.previousEditionId,'2026');
 assert.equal(next.archived,false);
 assert.deepEqual(next.results,{});
 assert.deepEqual(next.players,trip.players);
});

test('rotated head-to-head play counts compared holes only and records a clinched match',async()=>{
 const {postChampionshipHole,matchPlayOrder}=await import('../app/61f9e9de0a/trip-championship.js');
 const storage=memory();
 saveActiveRound(storage,selection,1760000000000);
 startSoloCard(storage);
 const round={...rounds[0],startHole:18};
 assert.deepEqual(matchPlayOrder(round).slice(0,3),[18,1,2]);
 let trip=bindChampionshipCard(storage,createChampionship({name:'Cup',format:'match',players,rounds:[round]},'trip'),'r0','p0');
 trip=postChampionshipHole(trip,'r0','p1',18,5);
 assert.equal(championshipStandings(trip)[0].holes,0);
 assert.throws(()=>archiveChampionship(trip),/Complete every/);
 for(const hole of matchPlayOrder(round).slice(0,10)){
  saveSoloScore(storage,4);
  trip=postChampionshipHole(syncChampionshipCard(storage,trip),'r0','p1',hole,5);
 }
 assert.deepEqual(championshipStandings(trip).map(row=>[row.name,row.holes,row.total]),[['Austin',10,1],['Ben',10,0]]);
 assert.deepEqual(archiveChampionship(trip).champions,['Austin']);
});
