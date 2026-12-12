import test from 'node:test';
import assert from 'node:assert/strict';
import {extractScorecard,mergeScorecardImages,reviewScorecardMetrics} from '../app/61f9e9de0a/tour-scorecard-import.js';
import {checkedNines} from '../app/61f9e9de0a/tour-trackman-layout.js';
import {saveTourRound,loadTour} from '../app/61f9e9de0a/tour-career.js';

test('explicit hole order supports labeled totals and preserves missing and conflicting values',()=>{
 const result=extractScorecard(`Course: TPC Boston
Tees: Blue
Date: 2026-12-06
Player: Austin
Hole 1 2 3 4 5 6 7 8 9 OUT
Austin 4 4 - 3 5 4 4 4 4 32
Gross 4 4 - 3 5 4 4 5 4 33
Hole 10 11 12 13 14 15 16 17 18 IN TOTAL
Strokes 4 4 4 4 4 4 4 4 4 36 68
Total putts: 32`);
 assert.deepEqual(result,{
  course:'TPC Boston',tee:'Blue',date:'2026-12-06',
  scores:[4,4,'',3,5,4,4,'',4,4,4,4,4,4,4,4,4,4],
  metrics:[{label:'Total putts',value:'32'}]
 });
});

test('unidentified numeric data and ambiguous dates stay blank',()=>{
 const result=extractScorecard('Date: 12/06/2026\nCourse: One\nCourse: Two\nHole 1 3 2\nScores 4 4 4');
 assert.equal(result.date,'');
 assert.equal(result.course,'');
 assert.ok(result.scores.every(score=>score===''));
 assert.throws(()=>reviewScorecardMetrics('Total putts: unknown'),/separate line/);
});

test('verified metrics can be corrected without a second scorecard',()=>{
 const map=new Map();
 const storage={getItem:key=>map.get(key),setItem:(key,value)=>map.set(key,value)};
 const input={eventId:'founders',season:2026,division:'simulator',member:'Austin',course:'TPC Boston',
  tee:'Blue',date:'2026-12-06',putting:'auto',mulligans:'none',simulatorRules:'Auto putting',
  scores:Array(18).fill(4).join(' '),metrics:'Total putts: 32'};
 saveTourRound(storage,input);
 assert.throws(()=>saveTourRound(storage,{...input,metrics:'Total putts: 31'}),/already recorded/);
 saveTourRound(storage,{...input,metrics:'Total putts: 31',correct:true});
 const [event]=loadTour(storage).events;
 assert.equal(event.cards.length,1);
 assert.deepEqual(event.cards[0].metrics,[{label:'Total putts',value:'31'}]);
 assert.equal(event.corrections[0].previous.metrics[0].value,'32');
});

test('a Trackman Course Play summary extracts round metadata without turning totals into hole strokes',()=>{
 const card=extractScorecard('Princenbosch Golfclub:\nCourseBC\nJan 19, 2026 + Course Play\nPoints Holes Strokes\n46 18 96');
 assert.equal(card.course,'Princenbosch Golfclub · Course B C');
 assert.equal(card.date,'2026-01-19');
 assert.equal(card.tee,'');
 assert.ok(card.scores.every(score=>score===''));
});

test('the Course Play detail recognizer reads tee, course and date from their labeled surroundings',()=>{
 const scorecard=extractScorecard(`‹ Course Play
Dec 11, 2026
Practice Links SCORE
Par 72-18 Holes 72
Blue Tees - Stroke Play
Scorecard
Key Metrics
FAIRWAY HITS GREENS IN REG.`);
 assert.equal(scorecard.course,'Practice Links');
 assert.equal(scorecard.tee,'Blue');
 assert.equal(scorecard.date,'2026-12-11');
 assert.deepEqual(scorecard.metrics,[]);
 assert.ok(scorecard.scores.every(score=>score===''));
});

test('a cropped score row must reproduce its printed subtotal to suggest individual holes',()=>{
 const rows=checkedNines('4 4 4 4 4 4 4 4 4 36\n4 5 4 4 4 4 4 4 4 36');
 assert.deepEqual(rows,[Array(9).fill(4),null]);
 assert.deepEqual(checkedNines('4 4 4 4 4 4 4 4 4 36'),[]);
});

test('two photos enrich one review and disagreements stay unresolved',()=>{
 const first=extractScorecard('Course: Test Links\nTees: Blue\nTotal strokes: 72');
 const second=extractScorecard('Course: Test Links\nTees: Gold\nTotal putts: 30');
 const review=mergeScorecardImages([first,second]);
 assert.equal(review.course,'Test Links');
 assert.equal(review.total,72);
 assert.equal(review.tee,'');
 assert.deepEqual(review.conflicts,['tees']);
 assert.deepEqual(review.metrics,[{label:'Total putts',value:'30'}]);
});
