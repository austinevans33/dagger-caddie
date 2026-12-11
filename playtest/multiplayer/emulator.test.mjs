import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes, createHash} from 'node:crypto';
import {createRequire} from 'node:module';

const project = 'demo-dagger-multiplayer';
const host = '127.0.0.1';
const key = () => randomBytes(24).toString('base64url');
const hash = value => createHash('sha256').update(value).digest('hex');

async function signup() {
  const response = await fetch(`http://${host}:9199/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake`, {
    method:'POST', headers:{'Content-Type':'application/json'},
    body:JSON.stringify({email:`${key()}@example.test`,password:key(),returnSecureToken:true})
  });
  assert.equal(response.status,200);
  return response.json();
}

async function call(actor, data) {
  // Optional local runner for environments that disallow the Functions
  // emulator's Unix socket. Auth verification and Firestore stay emulated.
  if (process.env.DAGGER_DIRECT_CALL === '1') {
    assert.equal(process.env.GCLOUD_PROJECT,project);
    assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:8180');
    assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:9199');
    const require = createRequire(new URL('./functions/package.json',import.meta.url));
    const {multiplayerCommand} = require('./index.js');
    const {getAuth} = require('firebase-admin/auth');
    const token = actor && await getAuth().verifyIdToken(actor.idToken);
    try { return await multiplayerCommand.run({data,auth:token ? {uid:token.uid,token} : undefined}); }
    catch(error) { throw Object.assign(error,{status:error.code?.replaceAll('-','_').toUpperCase()}); }
  }

  const response = await fetch(`http://${host}:5101/${project}/us-central1/multiplayerCommand`, {
    method:'POST', headers:{'Content-Type':'application/json', ...(actor ? {Authorization:'Bearer '+actor.idToken} : {})},
    body:JSON.stringify({data})
  });
  const payload = await response.json();
  if (payload.error) throw Object.assign(new Error(payload.error.message),{status:payload.error.status});
  return payload.result;
}

test('isolated Firebase Auth and Firestore serialize multiplayer consent and scoring',async t=>{
  const [owner, guest, outsider] = await Promise.all([signup(),signup(),signup()]);
  const id = key();
  const invite = key();
  const thirdInvite = key();
  const go = (actor,action,params={}) => call(actor,{id,action,operationId:key(),...params});
  const rejected = (promise,status) => assert.rejects(promise,{status});
  await rejected(go(null,'read'),'UNAUTHENTICATED');
  const create = {
    id,action:'create',operationId:key(),courseId:'shining-rock',teeId:'gold',
    holes:[9,1,2,3,4,5,6,7,8],
    seats:[{name:'QA Player',team:'Home'},{name:'QA Player',team:'Away',inviteHash:hash(invite)},
      {name:'QA Spectator',inviteHash:hash(thirdInvite)}]
  };
  assert.deepEqual(await call(owner,create),await call(owner,create));
  await rejected(go(guest,'read'),'PERMISSION_DENIED');
  await rejected(go(guest,'join',{slot:1,token:key()}),'PERMISSION_DENIED');
  const join = {id,action:'join',operationId:key(),slot:1,token:invite};
  assert.deepEqual(await call(guest,join),{slot:1});
  assert.deepEqual(await call(guest,join),{slot:1});
  await rejected(go(outsider,'join',{slot:1,token:invite}),'PERMISSION_DENIED');
  await go(outsider,'join',{slot:2,token:thirdInvite});
  const state = await go(guest,'read');
  assert.equal(state.seats[1].uid,guest.localId);
  assert.equal(state.seats[0].uid,owner.localId);
  assert.equal(state.holes[0],9);
  assert.equal(JSON.stringify(state).includes(hash(invite)),false);
  await t.test('client cannot read or write the private rooms even as a member',async ()=>{
    const url = `http://${host}:8180/v1/projects/${project}/databases/(default)/documents/multiplayerV1/${id}`;
    const headers = {Authorization:'Bearer '+owner.idToken,'Content-Type':'application/json'};
    for (const [path,method] of [['','GET'],['/private/invites','GET'],['','PATCH']]) {
      const response = await fetch(url+path,{method,headers,...(method==='PATCH'?{body:'{"fields":{}}'}:{})});
      assert.equal(response.status,403);
    }
  });
  await t.test('ticket consent and settlement are participant-specific and repeat-safe',async ()=>{
    const ticketId = key();
    const offered = await go(owner,'offer',{ticketId,opponentSlot:1,proposition:'QA proposition',odds:150,stakeCents:501,side:'yes'});
    assert.equal(offered.terms.liabilityCents,752);
    assert.deepEqual((await go(outsider,'read')).tickets,{});
    const accept = {ticketId,termsHash:offered.termsHash,expectedRevision:0};
    await rejected(go(owner,'accept',accept),'PERMISSION_DENIED');
    await rejected(go(outsider,'accept',accept),'PERMISSION_DENIED');
    await rejected(go(guest,'accept',{...accept,termsHash:hash('modified')}),'FAILED_PRECONDITION');
    const accepts = await Promise.allSettled([go(guest,'accept',accept),go(guest,'accept',accept)]);
    assert.equal(accepts.filter(x=>x.status==='fulfilled').length,1);
    assert.equal(accepts.find(x=>x.status==='rejected').reason.status,'FAILED_PRECONDITION');
    const proposal = await go(owner,'resolve',{...accept,expectedRevision:1,outcome:'yes'});
    assert.equal(proposal.status,'accepted');
    await rejected(go(owner,'resolve',{...accept,expectedRevision:2,outcome:'yes'}),'FAILED_PRECONDITION');
    const resolved = await go(guest,'resolve',{...accept,expectedRevision:2,outcome:'yes'});
    assert.deepEqual(resolved.obligation,{payerUid:guest.localId,recipientUid:owner.localId,cents:752});
    await go(guest,'mark-paid',{...accept,expectedRevision:3});
    await rejected(go(guest,'mark-paid',{...accept,expectedRevision:4}),'FAILED_PRECONDITION');
    const payment = {id,action:'mark-paid',operationId:key(),...accept,expectedRevision:4};
    assert.equal((await call(owner,payment)).status,'paid');
    assert.equal((await call(owner,payment)).status,'paid');
    await rejected(go(guest,'mark-paid',{...accept,expectedRevision:5}),'FAILED_PRECONDITION');
    assert.equal((await go(guest,'read')).tickets[ticketId].status,'paid');
    for (const [action,actor,expected] of [['decline',guest,'declined'],['withdraw',owner,'withdrawn']]) {
      const created = await go(owner,'offer',{ticketId:key(),opponentSlot:1,proposition:'QA offer',odds:100,stakeCents:200,side:'no'});
      assert.equal((await go(actor,action,{ticketId:created.ticketId,termsHash:created.termsHash,expectedRevision:0})).status,expected);
    }
  });
  await t.test('scores use stable slots and physical holes with a correction journal',async ()=>{
    const slot = 1, hole = 9;
    const score = {id,action:'score',operationId:key(),slot,hole,strokes:4,expectedRevision:0};
    await rejected(call(guest,score),'PERMISSION_DENIED');
    assert.equal((await call(owner,score)).score.revision,1);
    assert.equal((await call(owner,score)).score.revision,1);
    await rejected(call(owner,{...score,strokes:8}),'ALREADY_EXISTS');
    const changes = await Promise.allSettled([5,6].map(strokes=>go(owner,'score',{slot,hole,strokes,expectedRevision:1,reason:'QA correction'})));
    assert.equal(changes.filter(x=>x.status==='fulfilled').length,1);
    assert.equal(changes.find(x=>x.status==='rejected').reason.status,'FAILED_PRECONDITION');
    const undo = await go(owner,'score',{slot,hole,strokes:null,expectedRevision:2,reason:'QA undo'});
    assert.equal(undo.score.strokes,null);
    assert.equal(undo.previousScore.revision,2);
    const recovered = await go(guest,'read');
    assert.equal(recovered.scores['1_9'].revision,3);
    assert.equal(recovered.scores['1_9'].strokes,null);
    await rejected(go(owner,'finish',{expectedRevision:recovered.revision}),'FAILED_PRECONDITION');
    let revision = recovered.revision;
    for (const seat of recovered.seats) {
      for (const physicalHole of recovered.holes) {
        const saved = await go(owner,'score',{slot:seat.slot,hole:physicalHole,strokes:4,
          expectedRevision:seat.slot === 1 && physicalHole === 9 ? 3 : 0,reason:'QA final round'});
        assert.equal(saved.score.strokes,4);
        revision++;
      }
    }
    await rejected(go(guest,'finish',{expectedRevision:revision}),'PERMISSION_DENIED');
    await rejected(go(owner,'finish',{expectedRevision:revision-1}),'FAILED_PRECONDITION');
    assert.equal((await go(owner,'finish',{expectedRevision:revision})).status,'finished');
    await rejected(go(owner,'score',{slot,hole,strokes:6,expectedRevision:4,reason:'QA closed round'}),'FAILED_PRECONDITION');
    const final = await go(guest,'read');
    assert.equal(final.status,'finished');
    assert.equal(Object.keys(final.scores).length,27);
    assert.equal(Object.values(final.tickets).filter(ticket=>ticket.status==='paid').length,1);

  });
});
