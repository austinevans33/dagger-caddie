import assert from 'node:assert/strict';
import test from 'node:test';
import {checkpointFor,planCareerSync} from './reconcile.mjs';

const uid='club-member';
const readCareer=JSON.parse;
const raw=(total,careerId='member-career')=>JSON.stringify({careerId,total});
const cloud=(total,revision)=>({raw:raw(total),careerId:'member-career',revision});
const original=cloud(72,1);
const checkpoint=checkpointFor(uid,original);
const analyze=fields=>planCareerSync({uid,readCareer,checkpoint,cloud:original,localRaw:raw(72),...fields});

test('migration requires consent and backups on unrelated or concurrent histories',()=>{
 assert.deepEqual(analyze({checkpoint:null,cloud:null}),{action:'confirm-import',expectedRevision:0});
 assert.equal(analyze({localRaw:raw(72,'other')}).reason,'different-careers');
 assert.equal(analyze({uid:'different-member'}).reason,'account-changed');
 assert.equal(analyze({localRaw:raw(70),cloud:cloud(71,2)}).reason,'both-devices-changed');
 assert.equal(analyze({checkpoint:null,localRaw:raw(70)}).reason,'unknown-common-revision');
 assert.equal(analyze({cloud:{...original,raw:raw(70)}}).reason,'cloud-snapshot-changed-without-revision');
});
test('known revisions permit recovery on a new device and compare-and-set uploads on an edited device',()=>{
 assert.equal(analyze({localRaw:null,checkpoint:null}).snapshot.raw,raw(72));
 assert.equal(analyze({cloud:cloud(71,2)}).snapshot.raw,raw(71));
 assert.equal(analyze({cloud:cloud(71,2),localRaw:raw(71)}).checkpoint.revision,2);
 assert.deepEqual(analyze({localRaw:raw(70)}),{action:'upload',expectedRevision:1});
 assert.equal(analyze({cloud:null}).reason,'cloud-snapshot-missing');
});
