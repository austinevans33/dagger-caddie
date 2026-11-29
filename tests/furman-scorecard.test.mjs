import assert from 'node:assert/strict';
import test from 'node:test';
import {founderCatalogRecords, founderTeesForCourse, founderVerifiedScorecard} from '../app/61f9e9de0a/founders-verified-scorecards.js';
import {loadHoleSketch} from '../app/61f9e9de0a/hole-sketch.js';

const [course] = founderCatalogRecords('Furman');
const tees = founderTeesForCourse(course);
const totals = [[3493,3669],[3203,3397],[2989,3050],[2825,2902],[2424,2806],[2302,2535]];
const sum = values => values.reduce((total,value)=>total+value,0);
const indexes = Array.from({length:18},(_,index)=>index+1);

test('Furman publishes the six official tee totals and distinct handicap groups', () => {
  assert.equal(course.region,'Greenville, SC');
  assert.deepEqual(tees.map(row=>row.name),['Purple','Black','White','White/Gold','Gold','Lavender']);
  tees.forEach((tee,i)=>{
    const card=founderVerifiedScorecard({course,tee});
    const yardages=card.holes.map(hole=>hole.yards);
    assert.deepEqual([sum(yardages.slice(0,9)),sum(yardages.slice(9))],totals[i]);
    assert.equal(tee.totalYards,sum(totals[i]));
    assert.equal(sum(card.holes.map(hole=>hole.par)),72);
    assert.deepEqual(card.holes.map(hole=>hole.handicapMen).sort((a,b)=>a-b),indexes);
    assert.equal(card.holes[0].handicapMen,[6,6,7,7,10,10][i]);
    assert.equal(card.holes[0].handicapWomen,[undefined,undefined,17,17,14,14][i]);
    if(i>=2)assert.deepEqual(card.holes.map(hole=>hole.handicapWomen).sort((a,b)=>a-b),indexes);
    assert.equal(card.livePinDistance,false);
  });
});

test('Furman uses numerical scorecards and does not request unreviewed map geometry', async () => {
  for(const hole of indexes){
    const sketch=await loadHoleSketch({course,tee:tees[0]},hole,{fetcher:async()=>assert.fail('Unreviewed geometry requested')});
    assert.equal(sketch.coverage,'scorecard');
    assert.equal(sketch.shapes.length,0);
  }
});
