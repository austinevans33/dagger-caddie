// All entries describe offline obligations or payments witnessed by the organizer.
const kinds = new Set(['commitment', 'purse', 'expense', 'side-bet']);
const statuses = new Set(['pending', 'confirmed', 'disputed', 'withdrawn']);

export function recordTreasuryEvent(trip, event) {
  const events = trip.treasury ?? [];
  const previous = events.find(row => row.id === event.id);
  if (previous) {
    if (JSON.stringify(previous) === JSON.stringify(event)) return trip;
    throw Error('Event ID already used.');
  }
  const accounts = new Set(['club', ...trip.players.map(player => player.id)]);
  if (!event.id || !event.obligation || !event.note?.trim()) throw Error('Describe the entry.');
  const history = events.filter(row => row.obligation === event.obligation);
  const current = history.filter(row => row.type === 'terms').at(-1);
  const paid = history.filter(row => row.type === 'payment').reduce((sum,row) => sum + row.cents, 0);
  if (!Number.isSafeInteger(event.cents) || event.cents < 1 || event.cents > 100000000) throw Error('Enter a positive amount in cents.');
  if (event.type === 'terms') {
    if (!accounts.has(event.from) || !accounts.has(event.to) || event.from === event.to ||
        !kinds.has(event.kind) || !statuses.has(event.status)) throw Error('Invalid obligation.');
    if (current && (current.from !== event.from || current.to !== event.to || current.kind !== event.kind))
      throw Error('Correct the original accounts separately.');
    if (event.cents < paid || (paid && event.status !== 'confirmed')) throw Error('Resolve recorded payments first.');
  } else if (event.type === 'payment') {
    if (current?.status !== 'confirmed' || paid + event.cents > current.cents) throw Error('Payment exceeds confirmed balance.');
  } else throw Error('Unknown Treasury event.');
  return {...trip, treasury:[...events,{...event}]};
}

export function treasurySummary(trip) {
  const obligations = new Map();
  const balances = Object.fromEntries(['club', ...trip.players.map(row => row.id)].map(id => [id,0]));
  for (const row of trip.treasury ?? []) {
    const prior = obligations.get(row.obligation);
    if (row.type === 'terms') obligations.set(row.obligation,{...row,paid:prior?.paid ?? 0});
    else prior.paid += row.cents;
  }
  for (const row of obligations.values()) {
    if (row.status !== 'confirmed') continue;
    const remaining = row.cents - row.paid;
    balances[row.from] -= remaining;
    balances[row.to] += remaining;
    if (!remaining) row.status = 'paid';
  }
  return {obligations:[...obligations.values()],balances};
}

// Pair outstanding debts and credits in stable account order for offline settlement.
export function treasurySettlement(trip) {
  const {balances} = treasurySummary(trip);
  const accounts = Object.keys(balances).sort();
  const creditors = accounts.filter(id => balances[id] > 0);
  const transfers = [];
  let next = 0;
  for (const from of accounts) {
    while (balances[from] < 0) {
      const to = creditors[next];
      const cents = Math.min(-balances[from], balances[to]);
      transfers.push({from, to, cents});
      balances[from] += cents;
      balances[to] -= cents;
      if (balances[to] === 0) next++;
    }
  }
  return transfers;
}
