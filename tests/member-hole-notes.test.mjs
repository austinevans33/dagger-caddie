import assert from 'node:assert/strict';
import test from 'node:test';
import {readMemberHoleNote,saveMemberHoleNote} from '../app/61f9e9de0a/member-hole-notes.js';

test('Yardage Book edits the original course-and-hole key without disturbing other notes',()=>{
 const data=new Map([['dagger_hole_notes',JSON.stringify({'shining rock|4':'Original','other course|5':'Retain'})]]);
 const storage={getItem:key=>data.get(key),setItem:(key,value)=>data.set(key,value)};
 assert.equal(readMemberHoleNote(storage,' Shining Rock ',4),'Original');
 saveMemberHoleNote(storage,'Shining Rock',4,'New note');
 assert.equal(readMemberHoleNote(storage,'shining rock',4),'New note');
 assert.equal(readMemberHoleNote(storage,'other course',5),'Retain');
 assert.throws(()=>saveMemberHoleNote(storage,'Shining Rock',19,'Out of range'));
 data.set('dagger_hole_notes','broken json');
 assert.throws(()=>saveMemberHoleNote(storage,'Shining Rock',4,'Should not overwrite'));
 assert.equal(data.get('dagger_hole_notes'),'broken json');
});
