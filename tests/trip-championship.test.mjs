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

test('verified scorecard birdies confirm and ordinary corrections remove an award',async()=>{
 const {createTripBounty}=await import('../app/61f9e9de0a/trip-championship.js');
 const {founderCatalogRecords,founderTeesForCourse}=await import('../app/61f9e9de0a/founders-verified-scorecards.js');
 const {setSoloHole}=await import('../app/61f9e9de0a/solo-scorecard.js');
 const course=founderCatalogRecords('Shining Rock').find(row=>row.name.includes('The Rock'));
 const tee=founderTeesForCourse(course).find(row=>row.name==='Gold');
 const storage=memory();
 saveActiveRound(storage,{course,tee,holeNumber:1},1760000000000);
 startSoloCard(storage);
 const built=createChampionship({name:'Cup',format:'gross',players,rounds:[{...rounds[0],course:course.name}]},'trip');
 let trip=createTripBounty(built,{id:'birdie',kind:'birdie',title:'First hole birdie',roundId:'r0',playerId:'p0',hole:1});
 trip=bindChampionshipCard(storage,trip,'r0','p0');
 saveSoloScore(storage,3);
 trip=syncChampionshipCard(storage,trip);
 assert.deepEqual(trip.bounties[0].claim,{confirmed:true,evidence:'Hole 1 · 3 strokes on par 4'});
 setSoloHole(storage,1);
 saveSoloScore(storage,4);
 assert.equal(syncChampionshipCard(storage,trip).bounties[0].claim,null);
});

test('observed bounty claims require separate local confirmation before becoming records',async()=>{
 const {claimTripBounty,confirmTripBounty,createTripBounty}=await import('../app/61f9e9de0a/trip-championship.js');
 let trip=createChampionship({name:'Cup',format:'gross',players,rounds},'trip');
 trip=createTripBounty(trip,{id:'pin',kind:'pin',title:'Pin leader',criteria:'Closest verified distance',roundId:'r0',playerId:'p1',hole:4});
 assert.throws(()=>confirmTripBounty(trip,'pin'),/observed result/);
 trip=claimTripBounty(trip,'pin','4 feet from the cup');
 assert.equal(trip.bounties[0].claim.confirmed,false);
 trip=confirmTripBounty(trip,'pin');
 assert.deepEqual(trip.bounties[0].claim,{evidence:'4 feet from the cup',confirmed:true});
 assert.throws(()=>claimTripBounty(trip,'pin','1 foot'),/cannot be edited/);
});

test('only completed All Heart receipts from the bound ordinary scorecard enter the trip',async()=>{
 const {ALL_HEART_HISTORY}=await import('../app/61f9e9de0a/all-heart-journal.js');
 const storage=memory();
 saveActiveRound(storage,selection,1760000000000);
 const card=startSoloCard(storage);
 const trip=bindChampionshipCard(storage,createChampionship({name:'Cup',format:'gross',players,rounds},'trip'),'r0','p0');
 const receipt={id:'finished-legend',hole:18,headline:'MATCHED THE CHALLENGE.'};
 storage.setItem(ALL_HEART_HISTORY,JSON.stringify([
  {state:'completed',roundId:'another-round',receipt:{...receipt,id:'skip-other-round'}},
  {state:'offered',roundId:card.identity,receipt:{...receipt,id:'skip-offer'}},
  {state:'completed',roundId:card.identity,receipt},
 ]));
 const synced=syncChampionshipCard(storage,trip);
 assert.deepEqual(synced.allHeart,[{...receipt,roundId:'r0',playerId:'p0'}]);
 assert.equal(syncChampionshipCard(storage,synced),synced);
});

test('the Honors Board keeps annual champions and lifetime finishes within their own series',async()=>{
 const {seriesHonors}=await import('../app/61f9e9de0a/trip-championship.js');
 const config={name:'Cup',format:'gross',players,rounds:[rounds[0]]};
 const finish=(trip,a,b)=>archiveChampionship(postChampionshipScore(postChampionshipScore(trip,'r0','p0',a),'r0','p1',b));
 const first=finish(createChampionship(config,'2026'),72,73);
 const nextConfig={...config,rounds:[{...config.rounds[0],date:'2027-10-01'}]};
 const second=finish(createNextEdition(first,nextConfig,'2027'),76,71);
 const other=finish(createChampionship(config,'other-cup'),70,73);
 const current=createNextEdition(second,nextConfig,'2028');
 const honors=seriesHonors([first,second,other,current],current);
 assert.deepEqual(honors.editions.map(row=>[row.id,row.champions]),[['2027',['Ben']],['2026',['Austin']]]);
 assert.deepEqual(honors.lifetime.map(row=>[row.name,row.titles,row.editions,row.bestFinish]),[['Austin',1,2,1],['Ben',1,2,1]]);
});

test('a recovered shotgun championship ignores gaps and post-clinch holes before renewing',async()=>{
 const {matchPlayOrder,postChampionshipHole,seriesHonors}=await import('../app/61f9e9de0a/trip-championship.js');
 const storage=memory();
 const config={name:'Cup De Diesel Nips',format:'match',players,
  rounds:rounds.map(round=>({...round,startHole:18}))};
 let trip=saveChampionship(storage,createChampionship(config,'2026'));
 const order=matchPlayOrder(trip.rounds[0]);
 const postPair=(round,hole,a,b)=>{
  trip=postChampionshipHole(trip,round,'p0',hole,a);
  trip=postChampionshipHole(trip,round,'p1',hole,b);
 };
 for(const hole of order.slice(1,11))postPair('r0',hole,5,4);
 assert.equal(championshipStandings(trip)[0].holes,0);
 assert.throws(()=>archiveChampionship(trip),/Complete every/);

 for(const hole of order)postPair('r0',hole,4,5);
 // Extra ordinary scores remain editable, but the match ended 10 up with 8 to play.
 for(const hole of order.slice(10))postPair('r0',hole,4,3);
 for(const hole of order)postPair('r1',hole,4,4);
 trip=saveChampionship(storage,trip);
 trip=readChampionships(storage)[0];
 assert.deepEqual(championshipStandings(trip).map(row=>[row.name,row.holes,row.total]),
  [['Austin',28,1.5],['Ben',28,.5]]);
 assert.deepEqual(archiveChampionship(trip).champions,['Austin']);
 trip=saveChampionship(storage,archiveChampionship(trip));
 const next=saveChampionship(storage,createNextEdition(trip,{...config,
  rounds:config.rounds.map(round=>({...round,date:round.date.replace('2026','2027')}))},'2027'));
 assert.deepEqual(next.players,trip.players);
 assert.deepEqual(next.results,{});
 assert.deepEqual(seriesHonors(readChampionships(storage),next).editions.map(row=>row.champions),[['Austin']]);
});

test('mixed gross, net and shotgun matches crown individual and team points leaders after corrections',async()=>{
 const {mixedCompetition,postChampionshipHole,seriesHonors}=await import('../app/61f9e9de0a/trip-championship.js');
 const roster=[...players,{name:'Ray',team:'Blue',allowance:0},{name:'Jay',team:'Green',allowance:1}];
 const schedule=['gross','net','match'].map((format,i)=>({...rounds[0],date:'2026-12-0'+(i+1),startHole:18,format}));
 const config={name:'Cup De Diesel Nips',format:'mixed',players:roster,rounds:schedule};
 const storage=memory();
 let trip=createChampionship(config,'mixed-2026');
 saveActiveRound(storage,selection,1760000000000);
 startSoloCard(storage);
 trip=bindChampionshipCard(storage,trip,'r0','p0');
 for(let i=0;i<18;i++)saveSoloScore(storage,4);
 trip=syncChampionshipCard(storage,trip);
 for(const [roundId,totals] of [['r0',[null,73,81,80]],['r1',[80,75,80,80]]]){
  totals.forEach((score,i)=>{if(score!==null)trip=postChampionshipScore(trip,roundId,'p'+i,score);});
 }
 trip=postChampionshipScore(trip,'r0','p2',80);
 for(const hole of [1,2,3,4,5,6,7,8,9,18]){
  trip=postChampionshipHole(trip,'r2','p0',hole,4);
  trip=postChampionshipHole(trip,'r2','p1',hole,5);
  if(hole===9)assert.equal(championshipStandings(trip).find(row=>row.name==='Austin').complete,2);
 }
 for(let hole=1;hole<=18;hole++){
  for(const id of ['p2','p3'])trip=postChampionshipHole(trip,'r2',id,hole,4);
 }
 saveChampionship(storage,trip);
 trip=readChampionships(storage)[0];
 const {individuals,teams}=mixedCompetition(trip);
 assert.deepEqual(individuals.map(row=>[row.name,row.total,row.rank]),[['Austin',2.5,1],['Jay',2,2],['Ray',1,3],['Ben',.5,4]]);
 assert.deepEqual(teams.map(row=>[row.name,row.total]),[['Blue',3.5],['Green',2.5]]);
 const {createTripBounty,claimTripBounty,confirmTripBounty,postTreasuryEvents}=await import('../app/61f9e9de0a/trip-championship.js');
 const {treasurySettlement,treasurySummary,splitTreasuryAmount}=await import('../app/61f9e9de0a/trip-treasury.js');
 trip=createTripBounty(trip,{id:'pin',kind:'pin',title:'Closest on 18',criteria:'Measured from cup',roundId:'r2',playerId:'p0',hole:18});
 trip=confirmTripBounty(claimTripBounty(trip,'pin','4 feet'),'pin');
 saveChampionship(storage,trip);
 const obligation=(id,from,to,cents,kind)=>({id,obligation:id,from,to,cents,kind,type:'terms',status:'confirmed',note:id});
 const expenses=splitTreasuryAmount(4001,roster.map((_,i)=>'p'+i)).filter(row=>row.id!=='p1')
  .map(row=>obligation('lodging-'+row.id,row.id,'p1',row.cents,'expense'));
 trip=postTreasuryEvents(storage,trip.id,[...expenses,obligation('champion','club','p0',5000,'purse'),
  obligation('side-bet','p0','p2',1100,'side-bet'),obligation('bounty:pin','club',trip.bounties[0].playerId,1200,'bounty')]);
 const finished=saveChampionship(storage,archiveChampionship(trip));
 const transfers=treasurySettlement(finished);
 assert.ok(transfers.length>0);
 postTreasuryEvents(storage,trip.id,transfers.map((row,i)=>({...row,id:'receipt-'+i,type:'net-payment',note:'Confirmed in person'})));
 const recovered=readChampionships(storage)[0];
 assert.ok(Object.values(treasurySummary(recovered).balances).every(value=>value===0));
 const next=saveChampionship(storage,createNextEdition(recovered,{...config,rounds:schedule.map(round=>({...round,date:round.date.replace('2026','2027')}))},'mixed-2027'));
 assert.deepEqual(next.players,recovered.players);
 assert.deepEqual(treasurySettlement(next),[]);
 assert.deepEqual(seriesHonors(readChampionships(storage),next).editions[0].champions,['Austin']);
 assert.equal(mixedCompetition(next).individuals[0].total,null);
});

test('Featured Match uses the closest underway pairing and only contiguous compared holes',async()=>{
 const {featuredChampionshipMatch,postChampionshipHole}=await import('../app/61f9e9de0a/trip-championship.js');
 const roster=[...players,{name:'Chris',team:'Blue',allowance:0},{name:'Dan',team:'Green',allowance:0}];
 const round={...rounds[0],format:'match',startHole:18};
 let trip=createChampionship({name:'Cup',format:'mixed',players:roster,rounds:[round]},'trip');
 const selected=trip.rounds[0];
 assert.equal(featuredChampionshipMatch(trip,selected),null);
 for(const [player,hole,score] of [
  ['p0',18,4],['p1',18,5],['p2',18,4],['p3',18,4],['p2',2,4],['p3',2,5]
 ])trip=postChampionshipHole(trip,'r0',player,hole,score);
 let match=featuredChampionshipMatch(trip,selected);
 assert.equal(match.first.name,'Chris');
 assert.equal(match.second.name,'Dan');
 assert.deepEqual(match.holes,[{hole:18,lead:0,change:0}]);
 trip=postChampionshipHole(trip,'r0','p2',1,5);
 trip=postChampionshipHole(trip,'r0','p3',1,4);
 match=featuredChampionshipMatch(trip,selected);
 assert.deepEqual(match.holes,[{hole:18,lead:0,change:0},{hole:1,lead:-1,change:-1},{hole:2,lead:0,change:1}]);
});
