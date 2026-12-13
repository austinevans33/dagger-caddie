import test from 'node:test';
import assert from 'node:assert/strict';
import {careerSimulatorHandicap,simulatorDifferential} from '../app/61f9e9de0a/simulator-handicap.js';
import {referenceDifficulty,readDifficulty} from '../app/61f9e9de0a/simulator-ratings.js';
import {loadTour,saveSimulatorRound,saveTourRound} from '../app/61f9e9de0a/tour-career.js';
import {readCareerBackup} from '../app/61f9e9de0a/tour-career-recovery.js';
import {extractScorecard,mergeScorecardImages} from '../app/61f9e9de0a/tour-scorecard-import.js';

const card={course:'Pebble Beach',tee:'Blue Tees',simulatorRules:'Full Swing Pro 2.0',putting:'auto',mulligans:'none',total:68};

test('reference hierarchy uses published tees, rejects conflicting layout evidence and defaults to par and neutral slope',()=>{
 const published=referenceDifficulty(card);
 assert.deepEqual([published.rating,published.slope,published.yards,published.method],[74.9,144,6802,'published']);
 const virtual=referenceDifficulty(card,{},()=>({rating:73,slope:133,par:72,source:'Fixture'}));
 assert.equal(virtual.method,'simulator');
 assert.equal(virtual.rating,73);
 assert.equal(referenceDifficulty({...card,difficulty:{yards:5800,par:72}}).method,'standard');
 assert.equal(referenceDifficulty({...card,course:'Unknown course',difficulty:{par:72,rating:72.5,slope:120}}).method,'member');
 const neutral=referenceDifficulty({...card,course:'Unknown course',difficulty:{par:72}});
 assert.deepEqual(neutral,{par:72,rating:72,slope:113,method:'standard'});
 assert.equal(simulatorDifferential(card,neutral,{putting:'auto'}).value,-4);
 assert.equal(referenceDifficulty({...card,course:'Unknown course'}),null);
 assert.throws(()=>readDifficulty({rating:'72'}),/Enter both/);
 assert.equal(referenceDifficulty({...card,course:'TPC Sawgrass',tee:'Blue'}),null);
 assert.equal(referenceDifficulty({...card,course:'TPC Sawgrass Stadium Course',tee:'Blue'}).holes.length,18);
});

test('three dated cards establish a provisional handicap, preserve Tour and backups, and reject alias duplicates',()=>{
 const data=new Map();
 const storage={getItem:key=>data.get(key)??null,setItem:(key,raw)=>data.set(key,raw)};
 saveSimulatorRound(storage,{...card,date:'2026-12-12'});
 saveSimulatorRound(storage,{...card,course:'Other NC course',tee:'Blue',date:'2026-12-10',total:68,par:72});
 saveTourRound(storage,{...card,total:72,date:'2026-12-11',eventId:'founders',season:2026,division:'simulator',member:'Fixture'});
 assert.throws(()=>saveSimulatorRound(storage,{...card,course:'Pebble Beach Golf Links',tee:'Blue',date:'2026-12-11',total:72}),/already recorded/);
 const raw=[...data.values()][0];
 const career=loadTour(storage);
 const result=careerSimulatorHandicap(career);
 assert.equal(result.provisional,true);
 assert.deepEqual(result.eligible.map(row=>row.date),['2026-12-10','2026-12-11','2026-12-12']);
 assert.equal(result.index,-7.4);
 assert.equal(career.events[0].cards.length,1);
 assert.equal(readCareerBackup(raw).practiceRounds[1].difficulty.par,72);
 assert.equal([...data.values()][0],raw);
});

test('scorecard review suggests only explicitly labeled total par and yardage',()=>{
 const one=extractScorecard('Course: Example\nTees: Blue\nPar 72 · 18 Holes\nTotal yardage: 6,450');
 const other=extractScorecard('Course: Example\nPar: 71');
 assert.equal(one.par,72);
 assert.equal(one.yards,6450);
 assert.equal(mergeScorecardImages([one,other]).par,'');
 assert.equal(mergeScorecardImages([one,other]).yards,6450);
});
