'use strict';
const {initializeApp} = require('firebase-admin/app');
const {getFirestore} = require('firebase-admin/firestore');
const {onCall, HttpsError} = require('firebase-functions/v2/https');
const commands = require('./commands');

initializeApp();
const db = getFirestore();

function canonical(value) {
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (value && typeof value === 'object') return '{' + Object.keys(value).sort()
    .map(key => JSON.stringify(key) + ':' + canonical(value[key])).join(',') + '}';
  return JSON.stringify(value);
}

exports.multiplayerCommand = onCall({region:'us-central1', maxInstances:2, timeoutSeconds:15}, async request => {
  if (!['demo-dagger-multiplayer','dagger-country-club-staging'].includes(process.env.GCLOUD_PROJECT)) {
    throw new HttpsError('failed-precondition', 'Multiplayer is enabled for the isolated test projects only.');
  }
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Sign in to continue.');
  if (request.auth.token.firebase?.sign_in_provider === 'anonymous') {
    throw new HttpsError('permission-denied', 'A permanent account is required for shared play.');
  }
  const body = request.data;
  if (!body || typeof body !== 'object' || Array.isArray(body) || JSON.stringify(body).length > 6000) {
    throw new HttpsError('invalid-argument', 'Invalid command.');
  }
  try {
    commands.validate(body);
    const room = db.collection('multiplayerV1').doc(body.id);
    if (body.action === 'read') {
      const snap = await room.get();
      if (!snap.exists) commands.fail('permission-denied', 'Room access is unavailable.');
      return commands.view(snap.data(), uid);
    }
    const operation = room.collection('operations').doc(commands.digest(JSON.stringify([uid, body.operationId])));
    const fingerprint = commands.digest(canonical(body));
    const now = Date.now();
    return await db.runTransaction(async transaction => {
      const [snap, replay] = await transaction.getAll(room, operation);
      if (replay.exists) {
        const record = replay.data();
        if (record.fingerprint !== fingerprint) commands.fail('already-exists', 'This operation was used for a different request.');
        return record.result;
      }
      const privateInvite = room.collection('private').doc('invites');
      let state, result;
      if (body.action === 'create') {
        if (snap.exists) commands.fail('already-exists', 'Room already exists.');
        const created = commands.createRoom(uid,body,now);
        state = created.room;
        result = {id: body.id, revision: 0};
        transaction.create(room, state);
        transaction.create(privateInvite, {hashes:created.invites});
      } else {
        if (!snap.exists) commands.fail('permission-denied', 'Room access is unavailable.');
        state = snap.data();
        const invite = body.action === 'join' ? (await transaction.get(privateInvite)).data()?.hashes : null;
        result = commands.execute(state, invite, uid, body, now);
        state.revision++;
        state.updatedAt = now;
        transaction.set(room, state);
      }
      transaction.create(operation, {fingerprint, result, actorUid:uid, action:body.action, recordedAt:now});
      return result;
    });
  } catch (error) {
    const domainCodes = ['invalid-argument','permission-denied','failed-precondition','already-exists','resource-exhausted'];
    if (domainCodes.includes(error.code)) throw new HttpsError(error.code,error.message);
    console.error('Multiplayer transaction failed', {code:error.code});
    throw new HttpsError('unavailable', 'Could not confirm the operation. Reconnect and retry with the same request.');
  }
});
