import assert from 'node:assert/strict';
import test from 'node:test';
import {TOUR_KEY,saveTourRound} from '../app/61f9e9de0a/tour-career.js';
import {restoreCareerBackup} from '../app/61f9e9de0a/tour-career-recovery.js';

test('an explicit career restore keeps the original card, ID and simulated rounds byte for byte',()=>{
 const storage=()=>{
  const state=new Map();
  return {getItem:key=>state.get(key),setItem:(key,value)=>state.set(key,value)};
 };
 const original=storage();
 saveTourRound(original,{eventId:'founders',season:2026,division:'simulator',member:'Test member',
  course:'Test course',tee:'Blue',date:'2026-12-11',simulatorRules:'Full Swing Pro 2.0',
  putting:'auto',mulligans:'none',scores:'4 '.repeat(18)});
 const backup=original.getItem(TOUR_KEY);
 const destination=storage();
 const restored=restoreCareerBackup(destination,backup);
 assert.equal(destination.getItem(TOUR_KEY),backup);
 assert.equal(restored.events[0].cards[0].total,72);
 assert.throws(()=>restoreCareerBackup(destination,backup),/already exists/);
 const damaged=JSON.parse(backup);
 damaged.events[0].cards[0].total=73;
 assert.throws(()=>restoreCareerBackup(storage(),JSON.stringify(damaged)),/complete/);
});
