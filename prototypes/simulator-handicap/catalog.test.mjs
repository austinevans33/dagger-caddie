import assert from 'node:assert/strict';
import test from 'node:test';
import {publishedTee,simulatorTeeLookup} from './course-ratings.mjs';
import {careerSimulatorHandicap} from './career-history.mjs';
import {saveSimulatorRound,saveTourRound,loadTour} from '../../app/61f9e9de0a/tour-career.js';

test('published ratings preserve tee identity and avoid ambiguous substitutions',()=>{
 assert.equal(publishedTee('Pebble Beach','Blue Tees','M').slope,144);
 assert.equal(publishedTee('TPC Boston','Championship','M').rating,76.6);
 assert.equal(publishedTee('TPC Sawgrass Stadium Course','White','F').rating,77.4);
 assert.equal(publishedTee('TPC Sawgrass','Blue','M'),null);
 assert.equal(publishedTee("Payne’s Valley",'Black','M'),null);
 assert.equal(simulatorTeeLookup()({course:'Pebble Beach',tee:'Blue',simulatorRules:'Full Swing Pro 2.0'}),null);
});

test('new platform evidence backfills signed Tour and ordinary rounds without rewriting backups',()=>{
 let raw=null;
 const storage={getItem:()=>raw,setItem:(_,value)=>{raw=value;}};
 const conditions={simulatorRules:'Full Swing Pro 2.0',putting:'auto'};
 const round={...conditions,course:'Pebble Beach',tee:'Blue',mulligans:'none'};
 saveSimulatorRound(storage,{...round,date:'2026-12-10',total:74});
 saveTourRound(storage,{...round,date:'2026-12-11',total:72,eventId:'founders',season:2026,division:'simulator',member:'Test'});
 saveSimulatorRound(storage,{...round,date:'2026-12-12',total:76});
 const before=raw,career=loadTour(storage);
 const unrated=careerSimulatorHandicap(career,conditions);
 assert.equal(unrated.index,null);
 assert.equal(unrated.excluded.length,3);
 const fixture={verified:true,scope:'simulator',source:'synthetic evidence for test',
  platform:conditions.simulatorRules,course:round.course,tee:round.tee,rating:72,slope:113};
 assert.equal(careerSimulatorHandicap(career,conditions,[fixture]).index,-2);
 assert.deepEqual(careerSimulatorHandicap(career,conditions,[fixture]).eligible.map(row=>row.differential),[2,0,4]);
 assert.equal(careerSimulatorHandicap(career,conditions,[fixture,fixture]).index,null);
 assert.equal(raw,before);
});
