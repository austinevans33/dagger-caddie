import test from 'node:test';
import {createHash} from 'node:crypto';
import * as competition from '../app/61f9e9de0a/tour-career.js';
import assert from 'node:assert/strict';
import {calendar,field,crownQualification,saveTourRound} from '../app/61f9e9de0a/tour-career.js';
import {clubhouseTour,identities,roster,seasonArchive,tourHistory} from '../app/61f9e9de0a/tour-universe.js';

test('every established competitor keeps their ID and a distinct stable biography and portrait',()=>{
 const pros=Object.values(roster);
 assert.equal(pros.length,60);
 assert.deepEqual(pros.map(pro=>pro.id),Array.from({length:60},(_,i)=>"pro-"+(i+1)));
 for(const key of ["name","surname","abbreviation"])assert.equal(new Set(pros.map(pro=>pro[key].toLocaleLowerCase())).size,60);
 assert.deepEqual(pros.slice(0,59).map(pro=>pro.id),field.map(pro=>pro.id));
 assert.equal(new Set(pros.map(pro=>pro.bio)).size,60);
 assert.equal(new Set(pros.map(pro=>JSON.stringify(pro.portrait))).size,60);
 assert.deepEqual(Object.keys(identities),calendar.map(event=>event.id));
});

const card=(stroke)=>({total:stroke*18,scores:Array(18).fill(stroke),date:'2026-12-06'});
const completed=(id,season=2026)=>({
 eventId:id,season,division:'simulator',member:'Member',name:id,rounds:2,
 cards:[card(3),card(3)]
});

test('Crown Final grants an invitation from earned finishes and preserves existing entries',()=>{
 const wins=['founders','sandhills','coastal'].map(id=>completed(id));
 assert.equal(crownQualification(wins.slice(0,2)).eligible,false);
 assert.equal(crownQualification(wins).eligible,true);
 const major={...completed('heritage'),tier:'Major',rounds:4,cards:[card(3),card(3),card(3),card(3)]};
 assert.equal(crownQualification([major]).eligible,true);
 assert.equal(crownQualification([{...completed('crown'),rounds:4}]).eligible,true);
 const storage={getItem:()=>null,setItem:()=>assert.fail('locked entry may not write')};
 assert.throws(()=>saveTourRound(storage,{eventId:'crown',season:2026,division:'simulator',date:'2026-12-06',
  course:'A',tee:'B',member:'Member',putting:'auto',mulligans:'none',simulatorRules:'Auto',
  scores:Array(18).fill(4).join(' ')}),/Crown Final entry requires/);
});

test('archives preserve champion editions and derive consistent pro starts across seasons',()=>{
 const {profiles,editions}=tourHistory([completed('founders',2025),completed('sandhills')]);
 assert.equal(profiles.get('pro-1').starts,2);
 assert.equal(editions[0].winners[0].id,'member');
 assert.deepEqual(seasonArchive(editions).map(({year,eventCount})=>[year,eventCount]),[[2026,1],[2025,1]]);
});

test('Clubhouse opens the saved active championship without creating a career entry',()=>{
 const empty=clubhouseTour({getItem:()=>null},2026);
 assert.match(empty.href,/event=founders/);
 assert.equal(empty.text.Action,'Enter championship');
 const current={...completed('sandhills'),name:'Sandhills Classic',division:'outdoor',cards:[card(4)]};
 const storage={getItem:()=>JSON.stringify({version:1,events:[current]})};
 const resume=clubhouseTour(storage,2027);
 assert.match(resume.href,/season=2026&division=outdoor#round$/);
 assert.match(resume.text.Gazette,/72 in round 1/);
 assert.equal(resume.text.Action,'Resume championship');
});
function competitionDigest({calendar,leaderboard,seasonStandings,status}){
 const events=calendar.filter(event=>event.rounds).flatMap(def=>[2026,2027].flatMap(season=>
 ['simulator','outdoor'].flatMap(division=>[1,2,def.rounds].map((rounds,index)=>({
  ...def,eventId:def.id,season,division,member:'Fixture',
  cards:Array.from({length:rounds},()=>({total:index===0?72:index===1?94:69})),
  ...(index===2?{fictionalRounds:{'pro-3':[72,70,80,65]}}:{})
 })))));
 const results=events.map(event=>[status(event),leaderboard(event).map(({id,rank,total,cut,scores})=>({id,rank,total,cut,scores}))]);
 const standings=seasonStandings(events).map(({id,points,wins,earnings})=>({id,points,wins,earnings}));
 return createHash('sha256').update(JSON.stringify({results,standings})).digest('hex');
}

test('identity presentation preserves the Opening Day competition digest',()=>{
 assert.equal(competitionDigest(competition),'20d12c94bc52250cccead80e4f38249a1a75fc1a3d8129b9a4dacf7deaedf2af');
});

test('the founding field has 54 American professionals and six named international professionals',()=>{
 const players=Object.values(roster);
 assert.equal(players.filter(player=>player.nationality==='United States').length,54);
 assert.deepEqual(players.filter(player=>player.region==='International').map(player=>player.nationality).sort(),
  ['Australia','Ireland','Japan','Scotland','South Africa','Sweden']);
 const distribution={'Southeast':18,'Texas and Southwest':9,'Midwest':8,'Northeast':7,'West Coast':7,'Mountain West':5,'International':6};
 for(const [region,count] of Object.entries(distribution))assert.equal(players.filter(player=>player.region===region).length,count);
 assert.ok(players.every(player=>player.hometown.includes(', ')&&Number.isInteger(player.age)));
 assert.deepEqual([roster['pro-1'].name,roster['pro-1'].age,roster['pro-1'].hometown],['Keith Longbottom',47,'Pinehurst, North Carolina']);
 assert.deepEqual([roster['pro-2'].name,roster['pro-2'].age,roster['pro-2'].hometown],['Lance Minnows',29,'Myrtle Beach, South Carolina']);
});
