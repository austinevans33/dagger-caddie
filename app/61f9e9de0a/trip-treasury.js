// All entries describe offline obligations or payments witnessed by the organizer.
const kinds = new Set(['commitment', 'purse', 'expense', 'side-bet', 'bounty']);
const statuses = new Set(['pending', 'confirmed', 'disputed', 'withdrawn']);

export function recordTreasuryEvent(trip, event) {
  const events = trip.treasury ?? [];
  const previous = events.find(row => row.id === event.id);
  if (previous) {
    if (JSON.stringify(previous) === JSON.stringify(event)) return trip;
    throw Error('Event ID already used.');
  }
  const accounts = new Set(['club', ...trip.players.map(player => player.id)]);
  if (!event.id || !event.note?.trim()) throw Error('Describe the entry.');
  if (event.type === 'reverse') {
    const receipt = events.find(row => row.id === event.receipt && ['payment','net-payment'].includes(row.type));
    if (!receipt || events.some(row => row.type === 'reverse' && row.receipt === receipt.id)) throw Error('This receipt cannot be reversed.');
    return {...trip, treasury:[...events,{id:event.id,type:'reverse',receipt:receipt.id,note:event.note}]};
  }
  const reversed = new Set(events.filter(row => row.type === 'reverse').map(row => row.receipt));
  const history = events.filter(row => row.obligation === event.obligation);
  const current = history.filter(row => row.type === 'terms').at(-1);
  const paid = history.filter(row => row.type === 'payment' && !reversed.has(row.id)).reduce((sum,row) => sum + row.cents, 0);
  if (!Number.isSafeInteger(event.cents) || event.cents < 1 || event.cents > 100000000) throw Error('Enter a positive amount in cents.');
  if (event.type === 'net-payment') {
    const suggested = treasurySettlement(trip).find(row => row.from === event.from && row.to === event.to);
    if (!suggested || event.cents > suggested.cents) throw Error('This settlement amount is no longer due.');
  } else if (!event.obligation) throw Error('Choose an obligation.');
  else if (event.type === 'terms') {
    if (!accounts.has(event.from) || !accounts.has(event.to) || event.from === event.to ||
        !kinds.has(event.kind) || !statuses.has(event.status)) throw Error('Invalid obligation.');
    if (current && (current.from !== event.from || current.to !== event.to || current.kind !== event.kind))
      throw Error('Correct the original accounts separately.');
    if (event.cents < paid || (paid && event.status !== 'confirmed')) throw Error('Resolve recorded payments first.');
  } else if (event.type === 'payment') {
    if (events.some(row => row.type === 'net-payment' && !reversed.has(row.id))) throw Error('Use the trip settlement to record this payment.');
    if (current?.status !== 'confirmed' || paid + event.cents > current.cents) throw Error('Payment exceeds confirmed balance.');
  } else throw Error('Unknown Treasury event.');
  return {...trip, treasury:[...events,{...event}]};
}

export function treasurySummary(trip) {
  const obligations = new Map();
  const balances = Object.fromEntries(['club', ...trip.players.map(row => row.id)].map(id => [id,0]));
  const events = trip.treasury ?? [];
  const reversed = new Set(events.filter(row => row.type === 'reverse').map(row => row.receipt));
  for (const row of events) {
    if (row.type === 'reverse' || reversed.has(row.id)) continue;
    if (row.type === 'net-payment') {
      balances[row.from] += row.cents;
      balances[row.to] -= row.cents;
      continue;
    }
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

export function parseTreasuryAmount(value) {
  const match=/^(\d{1,7})(?:\.(\d{1,2}))?$/.exec(String(value).trim());
  if (!match) throw Error('Enter dollars and up to two decimal places.');
  const cents=Number(match[1])*100 + Number((match[2]??'').padEnd(2,'0'));
  if (cents<1 || cents>100000000) throw Error('Enter a positive amount up to $1,000,000.');
  return cents;
}

export function splitTreasuryAmount(cents, ids) {
  if (!Number.isSafeInteger(cents)||cents<1||!ids.length||new Set(ids).size!==ids.length) throw Error('Choose eligible players and a positive amount.');
  const base=Math.floor(cents/ids.length);
  return [...ids].sort().map((id,index)=>({id,cents:base+Number(index<cents%ids.length)}));
}
