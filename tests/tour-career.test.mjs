import assert from 'node:assert/strict';
import test from 'node:test';
import {field,leaderboard,loadTour,saveTourRound,seasonStandings,status} from '../app/61f9e9de0a/tour-career.js';

const round={eventId:'founders',member:'Fixture golfer',season:2026,division:'simulator',
 course:'Simulator course',tee:'Gold',date:'2026-12-12',putting:'auto',mulligans:'none',simulatorRules:'QA simulator auto-putt',scores:'4 '.repeat(18)};
function storage(){
 const data=new Map();
 return {getItem:key=>data.get(key),setItem:(key,value)=>data.set(key,value)};
}

test('one scorecard creates a 60-player field and locked, persistent conditions',()=>{
 const store=storage();
 const first=saveTourRound(store,round);
 assert.equal(field.length,59);
 assert.equal(new Set(field.map(row=>row.name)).size,59);
 assert.equal(leaderboard(first).length,60);
 assert.equal(Object.keys(first.fictionalRounds).length,59);
 assert.equal(loadTour(store).events[0].cards[0].total,72);
 assert.throws(()=>saveTourRound(store,round),/already recorded/);
 assert.throws(()=>saveTourRound(store,{...round,putting:'manual',date:'2026-12-13'}),/locked/);
 const finished=saveTourRound(store,{...round,date:'2026-12-13'});
 assert.equal(status(finished),'Complete');
 assert.equal(seasonStandings([finished]).length,60);
 const corrected=saveTourRound(store,{...round,date:'2026-12-13',scores:'3 '.repeat(18),correct:true});
 assert.equal(corrected.corrections[0].previous.total,72);
 assert.equal(corrected.cards.length,2);
 assert.equal(corrected.cards[1].total,54);
 assert.deepEqual(leaderboard(finished).filter(x=>x.fictional),leaderboard(corrected).filter(x=>x.fictional).map(row=>{
  const previous=leaderboard(finished).find(x=>x.id===row.id);
  return {...row,rank:previous.rank};
 }));
});

test('major field cuts after two rounds, and low scores advance to a four-round finish',()=>{
 const store=storage();
 const major={...round,eventId:'heritage'};
 saveTourRound(store,{...major,scores:'8 '.repeat(18)});
 const cut=saveTourRound(store,{...major,scores:'8 '.repeat(18),date:'2026-12-13'});
 assert.equal(status(cut),'Missed cut');
 assert.equal(leaderboard(cut)[0].scores.length,4);
 assert.equal(leaderboard(cut).find(row=>row.id==='member').scores.length,2);
 assert.equal(seasonStandings([cut])[0].wins,1);
 assert.throws(()=>saveTourRound(store,{...major,date:'2026-12-14'}),/concluded/);
 const winner=storage();
 for(let day=12;day<=15;day++)saveTourRound(winner,{...major,date:'2026-12-'+day,scores:'3 '.repeat(18)});
 const event=loadTour(winner).events[0];
 assert.equal(status(event),'Complete');
 assert.equal(leaderboard(event)[0].id,'member');
 assert(leaderboard(event).some(row=>row.cut&&row.scores.length===2));
 assert.equal(seasonStandings([event])[0].wins,1);
});

test('a total-only round advances an existing career without adding fictional hole data',()=>{
 const store=storage();
 const original=saveTourRound(store,round);
 const legacy=loadTour(store);
 delete legacy.preferences;
 store.setItem('dcc_solo_tour_v1',JSON.stringify(legacy));
 assert.throws(()=>saveTourRound(store,{...round,scores:'',total:'72'}),/already recorded/);
 const next=saveTourRound(store,{...round,date:'2026-12-13',scores:'',total:'74'});
 assert.deepEqual(next.cards[0],original.cards[0]);
 assert.deepEqual(next.fictionalRounds,original.fictionalRounds);
 assert.equal(loadTour(store).careerId,legacy.careerId);
 assert.equal(next.cards[1].total,74);
 assert.equal('scores' in next.cards[1],false);
 assert.equal(status(next),'Complete');
 assert.equal(leaderboard(next).find(row=>row.id==='member').total,146);
 const raw=store.getItem('dcc_solo_tour_v1');
 assert.throws(()=>saveTourRound({...store,setItem(){throw Error('Storage full');}},
  {...round,eventId:'sandhills',date:'2026-12-14',scores:'',total:'75'}),/Storage full/);
 assert.equal(store.getItem('dcc_solo_tour_v1'),raw);
});

test('practice scorecards share recovery and preferences without advancing a championship',async()=>{
 const {saveSimulatorRound,simulatorScorecards}=await import('../app/61f9e9de0a/tour-career.js');
 const {readCareerBackup}=await import('../app/61f9e9de0a/tour-career-recovery.js');
 const store=new Map();
 const storage={getItem:key=>store.get(key)??null,setItem:(key,value)=>store.set(key,value)};
 const practice={course:'Pebble Beach',tee:'Blue',date:'2026-12-13',putting:'auto',mulligans:'none',
  simulatorRules:'Full Swing Pro 2.0',total:'72',metrics:'Total putts: 30'};
 const card=saveSimulatorRound(storage,practice);
 const history=loadTour(storage);
 assert.deepEqual(history.events,[]);
 assert.equal(simulatorScorecards(history)[0].total,72);
 assert.equal(readCareerBackup([...store.values()][0]).practiceRounds[0].id,card.id);
 assert.equal(history.preferences.simulator.simulatorRules,'Full Swing Pro 2.0');
 assert.throws(()=>saveSimulatorRound(storage,practice),/already recorded/);
 assert.throws(()=>saveTourRound(storage,{...practice,eventId:'founders',season:2026,division:'simulator',member:'Member'}),/already recorded/);
 const corrected=saveSimulatorRound(storage,{...practice,total:'71',practiceId:card.id,expectedCard:JSON.stringify(card)});
 assert.equal(corrected.id,card.id);
 assert.equal(corrected.corrections[0].total,72);
 assert.equal(simulatorScorecards(loadTour(storage)).length,1);
});

test('calendar opening dates gate early play and never expire an unlocked championship',async()=>{
 const {calendar,championshipAvailable,championshipOpening}=await import('../app/61f9e9de0a/tour-career.js');
 for(const event of calendar.filter(event=>event.rounds)){
  assert.equal(championshipOpening(2026,event.id),null);
  const opening=Date.parse(championshipOpening(2027,event.id));
  assert.equal(championshipAvailable(2027,event.id,opening-1),false);
  assert.equal(championshipAvailable(2027,event.id,opening),true);
  assert.equal(championshipAvailable(2027,event.id,Date.parse('2030-06-01')),true);
 }
});
