import test from 'node:test';
import assert from 'node:assert/strict';
import {simulatorDifferential,simulatorIndexHistory} from './index.mjs';

const conditions={simulatorRules:'Full Swing Pro 2.0',putting:'auto'};
const tee={verified:true,source:'test fixture',rating:72,slope:113};
const score=(n,total)=>({id:'round-'+n,date:'2026-12-'+String(n).padStart(2,'0'),total,
 ...conditions,mulligans:'none'});
const index=cards=>simulatorIndexHistory(cards,()=>tee,conditions);

test('a separate simulator index uses a verified tee, compatible conditions and the best eight of twenty',()=>{
 assert.equal(index([score(1,72),score(2,75)]).index,null);
 assert.equal(index([score(1,72),score(2,77),score(3,76)]).index,-2);
 const cards=[score(1,65),...Array.from({length:20},(_,i)=>score(i+2,73+i))];
 assert.equal(index([...cards,cards.at(-1)]).eligible.length,21);
 assert.equal(index(cards).index,4.5);
 assert.equal(simulatorDifferential(score(2,80),{...tee,slope:140},conditions).value,6.5);
 assert.match(simulatorDifferential(score(2,80),null,conditions).reason,/rating and slope/);
 assert.match(simulatorDifferential({...score(2,80),putting:'manual'},tee,conditions).reason,/Different/);
 assert.match(simulatorDifferential({...score(2,80),mulligans:'allowed'},tee,conditions).reason,/Mulligans/);
});
