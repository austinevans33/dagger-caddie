import test from 'node:test';
import assert from 'node:assert/strict';
import {forgetRoom,readRoomBookmark,recoverRoom,rememberRoom,saveRoomArchive} from '../app/61f9e9de0a/room-recovery.js';

const bookmark={id:'a'.repeat(32),invite:'b'.repeat(16),uid:'guest',name:'Guest'};
function localStorage(){
 const values=new Map();
 return {getItem:key=>values.get(key),setItem:(key,value)=>values.set(key,value),removeItem:key=>values.delete(key)};
}
test('a matching saved participant can recover the confirmed archived room',async()=>{
 const storage=localStorage();
 rememberRoom(storage,bookmark);
 const room={archived:true,invite:bookmark.invite,holes:{1:[4,5]}};
 const args={storage,uid:'guest',readRoom:async()=>room,isCurrent:()=>true};
 const recovered=await recoverRoom(args);
 assert.equal(recovered.room,room);
 assert.ok(readRoomBookmark(storage,'guest'));
 assert.equal(await recoverRoom({...args,uid:'stranger'}),null);
 const record={roomId:bookmark.id,ended:15,archived:true,payouts:[1,-1]};
 saveRoomArchive(storage,record);
 saveRoomArchive(storage,{...record,ended:20});
 forgetRoom(storage,'guest',bookmark.id);
 assert.deepEqual(JSON.parse(storage.getItem('dagger_room_archives')),[record]);
});

test('stale credentials cannot recover a finished room and broken local history is preserved',async()=>{
 const storage=localStorage();
 rememberRoom(storage,bookmark);
 const args={storage,uid:'guest',isCurrent:()=>true};
 assert.equal(await recoverRoom({...args,readRoom:async()=>({archived:true,invite:'c'.repeat(16)})}),null);
 assert.equal(readRoomBookmark(storage,'guest'),null);
 storage.setItem('dagger_room_archives','{}');
 assert.throws(()=>saveRoomArchive(storage,{roomId:bookmark.id}),/unreadable/);
 assert.equal(storage.getItem('dagger_room_archives'),'{}');
});
