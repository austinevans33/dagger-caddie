'use strict';

const {createHash} = require('node:crypto');
const digest = value => createHash('sha256').update(value).digest('hex');
const isId = value => typeof value === 'string' && /^[a-zA-Z0-9_-]{22,64}$/.test(value);
const text = (value, limit) => typeof value === 'string' && value.trim().length > 0 && value.length <= limit;
const int = (value, low, high) => Number.isSafeInteger(value) && value >= low && value <= high;
const fail = (code, message) => { throw Object.assign(new Error(message), {code}); };

function validate({action, id, operationId}) {
  if (!isId(id)) fail('invalid-argument', 'Invalid room identifier.');
  if (action !== 'read' && !isId(operationId)) fail('invalid-argument', 'Invalid operation identifier.');
}

function createRoom(uid, input, now) {
  const {courseId, teeId, holes, seats} = input;
  if (!text(courseId, 100) || !text(teeId, 100) ||
      !Array.isArray(holes) || ![9, 18].includes(holes.length) ||
      new Set(holes).size !== holes.length || !holes.every(hole => int(hole, 1, 18)) ||
      !Array.isArray(seats) || !int(seats.length, 2, 4) ||
      seats.some(seat => !seat || !text(seat.name, 30) ||
        (seat.team != null && !text(seat.team, 24)) ||
        (seat.inviteHash != null && !/^[a-f0-9]{64}$/.test(seat.inviteHash))) ||
      seats[0].inviteHash != null ||
      seats.slice(1).some(seat => !seat.inviteHash) ||
      new Set(seats.slice(1).map(seat => seat.inviteHash)).size !== seats.length - 1) {
    fail('invalid-argument', 'Invalid round or participant slots.');
  }
  return {
    room: {
      id: input.id, hostUid: uid, courseId, teeId, holes: [...holes], revision: 0, status: 'live',
      seats: seats.map(({name, team}, slot) => ({slot, name: name.trim(), team: team ?? null, uid: slot === 0 ? uid : null})),
      scores: {}, tickets: {}, updatedAt: now
    },
    invites: seats.slice(1).map(({inviteHash}) => inviteHash)
  };
}

function requireRevision(actual, expected) {
  if (actual !== expected) fail('failed-precondition', 'The record changed. Refresh and try again.');
}
function requireHost(state, uid) {
  if (uid !== state.hostUid) fail('permission-denied', 'Only the scorekeeper can change scores.');
  if (state.status !== 'live') fail('failed-precondition', 'This round is complete.');
}
function mutateScore(state, uid, body, now) {
  requireHost(state, uid);
  const {slot, hole, strokes, expectedRevision, reason} = body;
  if (!int(slot, 0, state.seats.length - 1) || !state.seats[slot].uid ||
      !state.holes.includes(hole) || (strokes !== null && !int(strokes, 1, 20))) {
    fail('invalid-argument', 'Invalid participant, hole, or stroke count.');
  }
  const key = `${slot}_${hole}`;
  const current = state.scores[key];
  requireRevision(current?.revision ?? 0, expectedRevision);
  if ((current || reason != null) && !text(reason, 160)) fail('invalid-argument', 'A correction or undo needs a reason.');
  if ((current?.strokes ?? null) === strokes) fail('failed-precondition', 'The recorded score is unchanged.');
  state.scores[key] = {
    slot, hole, strokes, revision: expectedRevision + 1, actorUid: uid, updatedAt: now, reason: reason?.trim() ?? null
  };
  return {score: state.scores[key], previousScore: current ?? null};
}

function offer(state, uid, body, now) {
  if (state.status !== 'live') fail('failed-precondition', 'This round is complete.');
  const {ticketId, opponentSlot, proposition, odds, stakeCents, side} = body;
  const opponent = int(opponentSlot, 0, state.seats.length - 1) ? state.seats[opponentSlot].uid : null;
  if (!isId(ticketId) || !opponent || opponent === uid || !text(proposition, 160) ||
      !int(odds, 1, 100000) || !int(stakeCents, 1, 1000000) || !['yes', 'no'].includes(side)) {
    fail('invalid-argument', 'Invalid wager terms or opponent.');
  }
  if (Object.hasOwn(state.tickets, ticketId)) fail('already-exists', 'This ticket already exists.');
  if (Object.keys(state.tickets).length >= 32) fail('resource-exhausted', 'This room has reached its ticket limit.');
  // Odds are hundredths of a unit. Round positive liability to the nearest cent.
  const liabilityCents = Math.floor((stakeCents * odds + 50) / 100);
  if (!liabilityCents) fail('invalid-argument', 'Potential liability must be at least one cent.');
  const terms = {creatorUid: uid, opponentUid: opponent, proposition: proposition.trim(), odds, stakeCents, liabilityCents, side};
  state.tickets[ticketId] = {
    terms, termsHash: digest(JSON.stringify(terms)), status: 'offered', revision: 0, updatedAt: now
  };
  return {ticketId, ...state.tickets[ticketId]};
}

function updateTicket(state, uid, body, now) {
  const {action, ticketId, expectedRevision, termsHash, outcome} = body;
  const ticket = isId(ticketId) && state.tickets[ticketId];
  if (!ticket || ![ticket.terms.creatorUid, ticket.terms.opponentUid].includes(uid)) {
    fail('permission-denied', 'This ticket is private to its participants.');
  }
  const creator = uid === ticket.terms.creatorUid;
  requireRevision(ticket.revision, expectedRevision);
  if (termsHash !== ticket.termsHash) fail('failed-precondition', 'The presented terms do not match this ticket.');
  if (['accept','decline','withdraw'].includes(action)) {
    if (creator !== (action === 'withdraw')) fail('permission-denied', 'Only the appropriate ticket participant can respond.');
    if (ticket.status !== 'offered') fail('failed-precondition', 'This offer is closed.');
    if (state.status !== 'live' && action === 'accept') fail('failed-precondition', 'This round is complete.');
    ticket.status = {accept:'accepted', decline:'declined', withdraw:'withdrawn'}[action];
    if (action === 'accept') { ticket.acceptedBy = uid; ticket.acceptedAt = now; }
  } else if (action === 'resolve') {
    if (ticket.status !== 'accepted' || !['yes','no','void'].includes(outcome)) fail('failed-precondition', 'Invalid outcome or ticket status.');
    if (!ticket.outcomeProposal || ticket.outcomeProposal.value !== outcome) {
      ticket.outcomeProposal = {uid, value:outcome};
    } else if (ticket.outcomeProposal.uid !== uid) {
      ticket.outcome = outcome;
      ticket.status = outcome === 'void' ? 'voided' : 'resolved';
      if (outcome !== 'void') {
        const {creatorUid, opponentUid, stakeCents, liabilityCents, side} = ticket.terms;
        ticket.obligation = outcome === side
          ? {payerUid:opponentUid, recipientUid:creatorUid, cents:liabilityCents}
          : {payerUid:creatorUid, recipientUid:opponentUid, cents:stakeCents};
      }
    } else fail('failed-precondition', 'The other participant needs to confirm the outcome.');
  } else if (action === 'mark-paid') {
    if (ticket.status !== 'resolved') fail('failed-precondition', 'Only a resolved obligation can be marked paid.');
    if (!ticket.paymentReportedBy) ticket.paymentReportedBy = uid;
    else if (ticket.paymentReportedBy !== uid) {
      ticket.status = 'paid';
      ticket.paymentConfirmedBy = uid;
      ticket.paidAt = now;
    } else fail('failed-precondition', 'The other participant needs to confirm payment.');
  } else fail('invalid-argument', 'Unknown ticket action.');
  ticket.revision++;
  ticket.updatedAt = now;
  return {ticketId, ...ticket};
}

function execute(state, invites, uid, body, now) {
  const member = state.seats.find(seat => seat.uid === uid);
  if (body.action === 'join') {
    const {slot, token} = body;
    if (state.status !== 'live' || member || !int(slot, 1, state.seats.length - 1) ||
        !isId(token) || state.seats[slot].uid || digest(token) !== invites?.[slot - 1]) {
      fail('permission-denied', 'This invitation cannot be claimed.');
    }
    state.seats[slot].uid = uid;
    return {slot};
  }
  if (!member) fail('permission-denied', 'Room membership is required.');
  if (body.action === 'score') return mutateScore(state, uid, body, now);
  if (body.action === 'offer') return offer(state, uid, body, now);
  if (body.action === 'finish') {
    requireHost(state, uid);
    requireRevision(state.revision, body.expectedRevision);
    if (!state.seats.every(seat => seat.uid && state.holes.every(hole => state.scores[`${seat.slot}_${hole}`]?.strokes))) {
      fail('failed-precondition', 'Every participant must have a confirmed score on every hole.');
    }
    state.status = 'finished';
    return {status:state.status};
  }
  return updateTicket(state, uid, body, now);
}

function view(state, uid) {
  if (!state.seats.some(seat => seat.uid === uid)) fail('permission-denied', 'Room membership is required.');
  const {tickets, ...room} = state;
  return {
    ...room, tickets:Object.fromEntries(Object.entries(tickets).filter(([, ticket]) =>
      [ticket.terms.creatorUid, ticket.terms.opponentUid].includes(uid)))
  };
}

module.exports = {createRoom, digest, execute, fail, validate, view};
