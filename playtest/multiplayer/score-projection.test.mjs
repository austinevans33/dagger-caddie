import {test} from 'node:test';
import assert from 'node:assert/strict';
import {projectConfirmedCompetitionScores as project} from './score-projection.mjs';

test('separate competitions consume the same corrected physical-hole source by UID',()=>{
  const room={id:'round',revision:5,holes:[9,1,2,3,4,5,6,7,8],
    seats:[{uid:'host',slot:0},{uid:'guest',slot:1}],
    scores:{'1_9':{slot:1,hole:9,strokes:5},'0_9':{slot:0,hole:9,strokes:4}}};
  const game={roundIdentity:'round',players:['Same name','Same name'],participantUids:['guest','host']};
  for (const format of ['nassau','skins']) {
    const setup={...game,format};
    const original=project(room,setup);
    assert.deepEqual(original.holes[8],[5,4]);
    assert.deepEqual(original.holes[0],[null,null]);
    assert.equal(original.maySettleWagers,false);
    const undone={...room,revision:6,scores:{...room.scores,'1_9':{slot:1,hole:9,strokes:null}}};
    assert.deepEqual(project(undone,setup).holes[8],[null,4]);
    assert.deepEqual(original.holes[8],[5,4]);
  }
  assert.equal(project(room,{...game,format:'bbb'}).status,'incompatible');
  assert.equal(project(room,{...game,participantUids:['host','host'],format:'skins'}).status,'incompatible');
  assert.equal(project(room,{...game,roundIdentity:'other',format:'skins'}).status,'incompatible');
});
