import test from 'node:test';
import assert from 'node:assert/strict';
import {planTrip,tripCourses} from '../app/61f9e9de0a/trip-architect.js';

test('Pinehurst brief preserves constraints and proposes distinct sourced courses',()=>{
 const catalog=tripCourses();
 const plan=planTrip('Four-day golf trip for eight guys around Pinehurst. Three championship rounds, $500 per person for golf, one premium course, one hidden gem and a challenging finale.',catalog);
 assert.equal(plan.golfBudget,500);
 assert.equal(plan.group,8);
 assert.equal(plan.duration,4);
 assert.equal(plan.rounds,3);
 assert.equal(plan.options.length,2);
 for (const {courses} of plan.options) {
  assert.equal(new Set(courses.map(course=>course.id)).size,3);
  assert.ok(courses.every(course=>course.scorecardReady&&course.ghostScorecardReady&&course.tees.length));
 }
});
test('unknown destinations and incompatible round counts are surfaced',()=>{
 assert.throws(()=>planTrip('Two days on Mars'),/destination/);
 assert.throws(()=>planTrip('Two-day Pinehurst trip with three rounds'),/fit/);
 assert.throws(()=>planTrip('Pinehurst 2027-02-30'),/date range/);
});

test('official Pinehurst access and maintenance constrain itinerary options',()=>{
 const plan=planTrip('Pinehurst 2027-07-30 for four players, one round, public only.');
 assert.deepEqual(plan.options.map(option=>option.courses[0].id),['pinehurst-no-3-nc','pinehurst-no-5-nc']);
 assert.throws(()=>planTrip('Pinehurst 2027-01-10, one round, public only.'),/access requirements/);
});

test('an itinerary refinement retains the original trip and changes only requested constraints',async()=>{
 const {refineTrip}=await import('../app/61f9e9de0a/trip-architect.js');
 const original=planTrip('Four-day Pinehurst trip starting 2027-04-12 for eight players, three rounds, $600 per person for golf.');
 const publicPlan=refineTrip(original,'Avoid resort stays and set golf to $450 per person');
 assert.equal(publicPlan.golfBudget,450);
 assert.equal(publicPlan.group,8);
 assert.deepEqual(publicPlan.datesOfPlay,original.datesOfPlay);
 assert.ok(publicPlan.options.every(option=>option.courses.every(course=>['pinehurst-no-1-nc','pinehurst-no-3-nc','pinehurst-no-5-nc'].includes(course.id))));
 const harder=refineTrip(publicPlan,'Make it more challenging');
 assert.equal(harder.golfBudget,450);
 assert.equal(harder.dayGuest,true);
 assert.throws(()=>refineTrip(harder,'Make it cheaper'),/Try/);
});

test('itinerary ordering reserves the only open date for a closing course',()=>{
 const plan=planTrip('Three-day Pinehurst trip starting 2027-07-29 for four players, three rounds, public only.');
 assert.equal(plan.options.length,2);
 for(const {courses} of plan.options){
  assert.equal(courses[0].id,'pinehurst-no-1-nc');
  assert.equal(new Set(courses.map(course=>course.id)).size,3);
 }
});
