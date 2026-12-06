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
