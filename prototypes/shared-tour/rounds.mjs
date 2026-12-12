const fail = reason => ({ok: false, reason});

// Inputs are populated by a future authenticated callable. In particular, now,
// uid, membership, event and verified setup data must come from server state.
export function recordRound({event, uid, now, entry, command, verifiedSetupId}) {
 if (!uid || !event.members.some(member => member.uid === uid)) return fail('not-a-member');
 if (entry && entry.uid !== uid) return fail('wrong-entry-owner');
 if (!/^[a-zA-Z0-9_-]{16,96}$/.test(command.id)) return fail('invalid-command-id');
 const history = entry?.history ?? [];
 const signature = JSON.stringify([command.expectedRevision, command.flightId, command.round, command.scores, verifiedSetupId]);
 const retry = history.find(item => item.id === command.id);
 if (retry) return retry.signature === signature ? {ok: true, replay: true, entry} : fail('command-id-reused');
 if (event.state !== 'open' || !Number.isSafeInteger(now) || now < event.opensAt || now >= event.closesAt)
  return fail('event-closed');
 if (command.expectedRevision !== (entry?.revision ?? 0)) return fail('stale-revision');
 const flight = event.flights.find(item => item.id === command.flightId);
 if (!flight || (entry && entry.flightId !== flight.id)) return fail('flight-locked-or-unknown');
 if (!verifiedSetupId || verifiedSetupId !== flight.setupId) return fail('setup-not-eligible');
 const cards = entry?.cards ?? [];
 if (!Number.isInteger(command.round) || command.round < 1 || command.round > event.rounds ||
     command.round > cards.length + 1 || command.round < cards.length) return fail('round-out-of-order');
 if (!Array.isArray(command.scores) || command.scores.length !== 18 ||
     !command.scores.every(score => Number.isInteger(score) && score >= 1 && score <= 20))
  return fail('invalid-scores');
 const card = {round: command.round, scores: [...command.scores], setupId: verifiedSetupId,
  gross: command.scores.reduce((sum, strokes) => sum + strokes, 0), submittedAt: now};
 const prior = cards[command.round - 1];
 if (prior && prior.scores.every((strokes, i) => strokes === card.scores[i])) return fail('unchanged');
 return {ok: true, entry: {
  uid, flightId: flight.id, revision: (entry?.revision ?? 0) + 1,
  cards: [...cards.slice(0, command.round - 1), card],
  history: [...history, {id: command.id, signature, at: now, ...(prior ? {prior} : {})}]
 }};
}

export function projectStandings(event, entries) {
 return event.flights.map(flight => {
  const rows = entries.filter(entry => entry.flightId === flight.id && entry.cards.length).flatMap(entry => {
   const member = event.members.find(member => member.uid === entry.uid);
   if (!member) return [];
   return [{memberId: member.publicId, name: member.displayName, rounds: entry.cards.length,
    gross: entry.cards.reduce((sum, card) => sum + card.gross, 0)}];
  }).sort((a, b) => b.rounds - a.rounds || a.gross - b.gross || a.memberId.localeCompare(b.memberId));
  let place = 0;
  return {flightId: flight.id, division: flight.division, final: event.state === 'final',
   rows: rows.map((row, index) => {
    if (index === 0 || row.rounds !== rows[index - 1].rounds || row.gross !== rows[index - 1].gross) place = index + 1;
    return {...row, place, eligible: row.rounds === event.rounds};
   })};
 });
}


export function finalizeEvent({event, uid, now, entries}) {
 if (!uid || uid !== event.directorUid) return fail('not-the-director');
 if (event.state !== 'open' || !Number.isSafeInteger(now) || now < event.closesAt) return fail('event-not-ready');
 const final = {...event, state: 'final', finalizedAt: now};
 const standings = projectStandings(final, entries).map(flight => ({
  ...flight, champions: flight.rows.filter(row => row.eligible && row.place === 1).map(row => row.memberId)
 }));
 return {ok: true, event: final, standings};
}
