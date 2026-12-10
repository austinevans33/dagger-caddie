// Presentation only. The Money Room engine supplies confirmed snapshots and settled totals.
const element = (tag, text, className) => {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
};
const formats = {skins:'Skins', nassau:'Nassau', hole:'Match by hole', vegas:'Vegas'};
const signedMoney = value => (value < 0 ? '−' : value > 0 ? '+' : '') + '$' + Math.abs(value).toFixed(2);
const currency = value => '$' + Number(value).toFixed(2);
const page = id => document.getElementById(id);
let board, context, group, standings, momentum, wagers, roomFormat, settle;
let currentRoom, confirmed = new Set();

function confirmKey(id) { return 'dcc_room_roster_confirmation_v1:' + id; }
function readConfirmations(id) {
  try {
    const names = JSON.parse(sessionStorage.getItem(confirmKey(id)) || '[]');
    return new Set(Array.isArray(names) ? names.filter(name => typeof name === 'string') : []);
  } catch { return new Set(); }
}

function tile(title, contents) {
  const section = element('section', undefined, 'sr-tile');
  section.append(element('h3', title), contents);
  return section;
}

function mount() {
  const root = page('roomScoreSection');
  board = element('div', undefined, 'sr-headquarters');
  context = element('p', undefined, 'sr-context');
  group = element('ul', undefined, 'sr-roster');
  standings = element('ol', undefined, 'sr-standings');
  momentum = element('div', undefined, 'sr-momentum');
  wagers = element('div', undefined, 'sr-wagers');
  roomFormat = element('div', undefined, 'sr-formats');
  const upper = element('div', undefined, 'sr-grid');
  const results = tile('Live standings', standings);
  results.append(element('h3', 'Match momentum'), momentum);
  upper.append(tile('The group', group), results);
  const lower = element('div', undefined, 'sr-grid');
  lower.append(tile('Active wagers', wagers), tile('Game formats', roomFormat));
  settle = element('button', 'Settle & close', 'sr-settle');
  settle.type = 'button';
  settle.onclick = () => page('roomFinish').click();
  board.append(context, upper, lower, settle);
  root.prepend(board);
}

function drawMomentum(rows, players) {
  if (!rows.length) {
    momentum.replaceChildren(element('p', 'Momentum starts with the first scored hole.'));
    return;
  }
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 190 60');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', 'Recorded payout trend by hole for ' + players.join(', '));
  const values = rows.flatMap(row => row.totals);
  const extent = Math.max(1, ...values.map(Math.abs));
  const baseline = document.createElementNS(ns, 'path');
  baseline.setAttribute('d','M6 30H184');
  baseline.setAttribute('class','sr-zero');
  svg.append(baseline);
  players.forEach((_, index) => {
    const line = document.createElementNS(ns, 'polyline');
    line.setAttribute('points', ['6,30', ...rows.map(row => (6 + row.hole * 178 / 18) + ',' + (30 - row.totals[index] * 24 / extent))].join(' '));
    line.setAttribute('class', 'sr-track sr-track-' + index);
    svg.append(line);
  });
  const label = element('p', 'Payout trend · through hole ' + rows.at(-1).hole);
  momentum.replaceChildren(svg, label);
}

export function renderRoomHeadquarters({id, model, results, host, self, serverFresh}) {
  if (!board) mount();
  if (currentRoom !== id) {
    currentRoom = id;
    confirmed = readConfirmations(id);
  }
  const names = model.players;
  const course = model.round?.selection?.course?.name;
  context.textContent = [model.archived ? 'Archived' : serverFresh ? 'Round live' : 'Reconnecting',
    course, names.length + ' golfers', results.settled + ' of 18 scored'].filter(Boolean).join(' · ');
  settle.hidden = !host || !serverFresh || model.archived;
  const spectators = names.slice(1);
  group.replaceChildren(...names.map((name, index) => {
    const row = element('li');
    const badge = element('span', name.trim().charAt(0).toUpperCase(), 'sr-monogram');
    badge.setAttribute('aria-hidden', 'true');
    const identity = element('span');
    const mine = serverFresh && !host && name.toLowerCase() === self.toLowerCase();
    identity.append(element('strong', name), element('small', index === 0 ? 'Scorekeeper' : mine ? 'You · joined' : host && confirmed.has(name) ? 'Host confirmed' : 'On roster'));
    row.append(badge, identity);
    if (host && serverFresh && index > 0 && !model.archived) {
      const flag = element('button', confirmed.has(name) ? 'Confirmed' : 'Confirm');
      flag.type = 'button';
      flag.setAttribute('aria-label', 'Confirm ' + name + ' has joined on their phone');
      flag.setAttribute('aria-pressed', String(confirmed.has(name)));
      flag.onclick = () => {
        if (confirmed.has(name)) confirmed.delete(name);
        else confirmed.add(name);
        try { sessionStorage.setItem(confirmKey(id), JSON.stringify([...confirmed])); } catch {}
        if (spectators.every(person => confirmed.has(person))) page('roomHostQr')?.removeAttribute('open');
        renderRoomHeadquarters({id, model, results, host, self, serverFresh});
        group.querySelectorAll('button')[index - 1]?.focus();
      };
      row.append(flag);
    }
    return row;
  }));
  const order = names.map((name, index) => ({name, value:results.totals[index], index}));
  order.sort((a,b) => b.value - a.value);
  standings.replaceChildren(...order.map(entry => {
    const row = element('li');
    const key = element('span', undefined, 'sr-key sr-key-' + entry.index);
    key.setAttribute('aria-hidden','true');
    const place = order.findIndex(other => other.value === entry.value) + 1;
    row.append(key, element('span', place + '. ' + entry.name), element('strong', signedMoney(entry.value)));
    return row;
  }));
  drawMomentum(results.ledger.filter(row=>row.scores), names);
  const title = formats[model.format] || model.format;
  wagers.replaceChildren(element('strong', model.archived ? 'Match settled' : title),
    element('p', model.archived ? 'See the official final card.' : currency(model.stake) + ' per unit · ' + results.settled + ' of 18 scored'));
  const ticket = element('button', 'Local tickets ›');
  ticket.type = 'button';
  ticket.dataset.signatureTicket = 'room';
  wagers.append(ticket);
  roomFormat.replaceChildren(...Object.values(formats).map(name => {
    const label = element('span', name);
    if (name === title) label.setAttribute('aria-current','true');
    return label;
  }));
  if (host) {
    const explanation = element('p', 'Confirm golfers after they join on their phones.', 'sr-confirm-note');
    if (!model.archived && serverFresh && !spectators.every(name => confirmed.has(name))) {
      const note = element('li');
      note.append(explanation);
      group.append(note);
    }
  }
}

export function invitationConfirmed(id, guests) {
  const confirmedForRoom = currentRoom === id ? confirmed : readConfirmations(id);
  return guests.length > 0 && guests.every(name => confirmedForRoom.has(name));
}
