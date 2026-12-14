import assert from 'node:assert/strict';
import test from 'node:test';
import {loadTour,recordSharedScorecards,saveSimulatorRound,saveTourRound,simulatorScorecards,status} from '../app/61f9e9de0a/tour-career.js';
import {careerSimulatorHandicap} from '../app/61f9e9de0a/simulator-handicap.js';
import {readCareerBackup} from '../app/61f9e9de0a/tour-career-recovery.js';
import {clearQueuedScorecard,loadCapture,queueScorecard} from '../app/61f9e9de0a/shared-tour-capture.js';

function storage(){
 const map=new Map();
 return {getItem:key=>map.get(key)??null,setItem:(key,value)=>map.set(key,value),removeItem:key=>map.delete(key)};
}
const base={member:'Golfer',course:'Away course',tee:'Blue',par:72,date:'2026-12-11',total:72,putting:'auto',mulligans:'none'};

test('Garmin and Full Swing keep independent setup preferences and eligible history',()=>{
 const store=storage();
 for(const [index,[device,simulatorRules]] of [
  ['full-swing-pro-2','Full Swing Pro 2.0'],['garmin-r10','E6 Connect'],['garmin-r10','Home Tee Hero']
 ].entries())saveSimulatorRound(store,{...base,date:'2026-12-'+(11+index),device,simulatorRules});
 const career=loadTour(store);
 assert.equal(career.preferences.simulator.setups.length,3);
 assert.equal(career.preferences.simulator.setups[1].device,'garmin-r10');
 assert.equal(career.practiceRounds[0].simulatorRules,'Full Swing Pro 2.0');
 assert.equal(careerSimulatorHandicap(career).eligible.length,3);
 assert.equal(careerSimulatorHandicap(career).index,-2);
 assert.deepEqual(readCareerBackup(JSON.stringify(career)),career);
});

test('solo Tour locks material conditions while allowing alternate software for the same layout',()=>{
 const store=storage();
 const entry={...base,device:'full-swing-pro-2',simulatorRules:'Full Swing Pro 2.0',season:2026,division:'simulator',eventId:'founders'};
 saveTourRound(store,entry);
 const away={...entry,device:'garmin-r10',simulatorRules:'Awesome Golf',date:'2026-12-12'};
 assert.throws(()=>saveTourRound(store,away),/locked/);
 assert.throws(()=>saveTourRound(store,{...away,layoutConfirmed:true,tee:'Black'}),/locked/);
 assert.throws(()=>saveTourRound(store,{...away,layoutConfirmed:true,mulligans:'allowed'}),/locked/);
 assert.equal(status(saveTourRound(store,{...away,layoutConfirmed:true})),'Complete');
 assert.equal(simulatorScorecards(loadTour(store))[1].simulatorRules,'Awesome Golf');
});

test('queued offline scorecard keeps its owner and original mutation ID across reloads',()=>{
 const store=storage();
 const command={date:'2026-12-11',gross:72,expectedRevision:0};
 const pending=queueScorecard(store,'owner','event','submit',command,()=> 'first');
 assert.equal(loadCapture(store,'other','event'),null);
 assert.deepEqual(loadCapture(store,'owner','event').pending,pending);
 assert.equal(queueScorecard(store,'owner','event','submit',command,()=> 'second').mutationId,'first');
 assert.throws(()=>queueScorecard(store,'owner','event','submit',{...command,gross:75}),/already waiting/);
 assert.equal(clearQueuedScorecard(store,'owner','event','second'),false);
 assert.equal(clearQueuedScorecard(store,'owner','event','first'),true);
 assert.equal(loadCapture(store,'owner','event').pending,undefined);
});

test('shared receipts link only the selected account and avoid duplicate Club Record statistics',()=>{
 const store=storage();
 saveSimulatorRound(store,{...base,device:'garmin-r10',simulatorRules:'GSPro'});
 const event={id:'championship',name:'Championship',course:base.course,tees:base.tee,putting:'auto',mulligans:'none',
  platform:'GSPro',cards:[{round:1,date:base.date,gross:72,device:'garmin-r10',par:72},
   {round:2,date:'2026-12-12',gross:74,device:'garmin-r10',platform:'Awesome Golf',par:72}]};
 assert.equal(recordSharedScorecards(store,'owner',event),false);
 assert.equal(recordSharedScorecards(store,'owner',event,{link:true}),true);
 assert.equal(recordSharedScorecards(store,'other',event),false);
 assert.throws(()=>recordSharedScorecards(store,'other',event,{link:true}),/another Dagger account/);
 assert.equal(recordSharedScorecards(store,'owner',event),true);
 const career=loadTour(store);
 assert.equal(simulatorScorecards(career).length,2);
 assert.equal(simulatorScorecards(career)[1].simulatorRules,'Awesome Golf');
 assert.equal(careerSimulatorHandicap(career).eligible.length,2);
 assert.deepEqual(readCareerBackup(JSON.stringify(career)),career);
});
