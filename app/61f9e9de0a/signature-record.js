import {clubhouseIcon, signatureDock} from './signature-system.js';
import {readChampionships} from './trip-championship.js';
import {allHeartClubRecord} from './all-heart-journal.js';
import {mountAllHeartReceipt} from './all-heart-moment-card.js';
import {ghostRivalries} from './ghost-partial-archive.js';
import {readActiveRound} from './starters-desk-session.js';
import {readSoloCard, summarizeSoloCard} from './solo-scorecard.js';
import {SOLO_ARCHIVE_KEY} from './solo-round-reset.js';

const get = id => document.getElementById(id);
const tabs = [...document.querySelectorAll('.record-tabs a')];
document.body.append(signatureDock(document, {current: 'more', icon: clubhouseIcon, labLabel: 'The Lab'}));

function selectTab() {
  const view = tabs.find(tab => tab.hash === location.hash) || tabs[0];
  for (const tab of tabs) {
    const selected = tab === view;
    if (selected) tab.setAttribute('aria-current', 'page');
    else tab.removeAttribute('aria-current');
    get(tab.hash.slice(1)).hidden = !selected;
  }
}
window.addEventListener('hashchange', selectTab);
selectTab();

function read(loader) {
  try { return loader(localStorage); }
  catch { return null; }
}

function list(key) {
  return read(storage => {
    const rows = JSON.parse(storage.getItem(key) || '[]');
    return Array.isArray(rows) ? rows : null;
  });
}

function element(tag, text) {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}

function card(title, detail) {
  const node = document.createElement('article');
  node.append(element('h3', title), element('p', detail));
  return node;
}

function showList(id, rows, message) {
  const container = get(id);
  container.replaceChildren(...(rows.length ? rows : [element(container.tagName === 'UL' ? 'li' : 'p', message)]));
}

function formatDate(value) {
  const date = new Date(value);
  return value != null && Number.isFinite(date.getTime())
    ? date.toLocaleDateString(undefined, {dateStyle: 'medium'})
    : '';
}

function completedCards() {
  const archive = list(SOLO_ARCHIVE_KEY);
  if (!archive) return null;
  const active = read(readActiveRound);
  const saved = read(readSoloCard);
  const rows = archive.slice().reverse();
  if (saved && active) {
    const {course, tee} = active.selection;
    const identity = [course.providerCourseId, tee.providerTeeId, active.selectedAt].join('|');
    if (saved.identity === identity) rows.unshift({...active, identity, card: saved});
  }
  const seen = new Set();
  return rows.flatMap(row => {
    const savedCard = row?.card;
    if (!savedCard || !Array.isArray(savedCard.scores) || savedCard.scores.length !== 18 ||
        savedCard.scores.some(score => score !== null && (!Number.isInteger(score) || score < 1 || score > 20))) return [];
    const key = row.identity || savedCard.identity;
    const result = summarizeSoloCard(savedCard);
    if (!key || seen.has(key) || !result.complete) return [];
    seen.add(key);
    return [{...result, selectedAt: row.selectedAt, selection: row.selection}];
  });
}

function refreshRecord() {
  const editions = read(readChampionships);
  const archived = (editions || []).filter(trip => trip?.archived && typeof trip.name === 'string');
  const receipts = read(allHeartClubRecord);
  const rivals = list('dcc_house_ghost_archive_v1');
  const opponentRecords = ghostRivalries(rivals);
  const rounds = completedCards();
  const eighteens = (rounds || []).filter(round => round.length === 18).map(round => round.total);
  const nines = (rounds || []).filter(round => round.length === 9);
  const counts = [
    ['18-hole gross best', eighteens.length ? Math.min(...eighteens) : '—'],
    ['18-hole cards', rounds ? eighteens.length : '—'],
    ['9-hole cards', rounds ? nines.length : '—']
  ];
  get('record-metrics').replaceChildren(...counts.map(([label, value]) => {
    const metric = document.createElement('div');
    metric.append(element('small', label), element('strong', value));
    return metric;
  }));
  const formatNames = {gross: 'Gross', net: 'Net', 'team-gross': 'Team gross', 'team-net': 'Team net', match: 'Match play', mixed: 'Mixed'};
  const editionRows = archived.map(trip => {
    const champions = Array.isArray(trip.champions) ? trip.champions.filter(name => typeof name === 'string') : [];
    const date = formatDate(trip.rounds?.[0]?.date ? trip.rounds[0].date + 'T12:00:00' : null);
    return card(trip.name, [formatNames[trip.format], date, champions.length ? 'Champion · ' + champions.join(', ') : 'Archived edition'].filter(Boolean).join(' · '));
  });
  const reception = (receipts || []).map(entry => mountAllHeartReceipt(document, entry));
  const names = {scratch: 'The Undertaker', fiveTen: 'The Sandbagger', tenFifteen: 'The Weekend Menace', fifteenTwenty: 'The Liability'};
  const recordLine = ({wins, losses, halves}) => wins + ' won · ' + losses + ' lost · ' + halves + ' halved';
  const ghostRows = opponentRecords.map(row => {
    const node = card(names[row.tier] || 'House Ghost', recordLine(row));
    for (const course of row.courses) node.append(element('p', course.name + ' · ' + recordLine(course)));
    return node;
  });
  const roundRows = (rounds || []).map(round => card(round.selection?.course?.name || 'Saved scorecard', [
    round.selection?.tee?.name, formatDate(round.selectedAt), round.length + ' holes', round.total + ' gross'
  ].filter(Boolean).join(' · ')));
  showList('record-editions', editionRows, editions ? 'No archived championships on this device.' : 'Championship history is unavailable.');
  showList('record-receipts', reception, receipts ? 'No earned All Heart receipts on this device.' : 'All Heart history is unavailable.');
  showList('record-matches', ghostRows, rivals ? 'No completed Ghost rivalries on this device.' : 'Ghost history is unavailable.');
  showList('record-rounds', roundRows, rounds ? 'No completed scorecards on this device.' : 'Scorecard history is unavailable.');
  get('record-latest').textContent = archived[0]?.name || get('record-editions').textContent;
  get('record-earned').textContent = receipts?.length ? receipts.length + ' earned' : get('record-receipts').textContent;
  get('record-rivals').textContent = opponentRecords.length ? opponentRecords.length + ' recorded rivalries' : get('record-matches').textContent;
}
window.addEventListener('pageshow', refreshRecord);
window.addEventListener('storage', refreshRecord);
refreshRecord();

async function readMember() {
  const {firebaseConfig} = await import('./firebase-config.js');
  const [{initializeApp, getApps}, {getAuth, onAuthStateChanged}, {getFirestore, getDocFromServer, doc}] = await Promise.all([
    import('https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js'),
    import('https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js'),
    import('https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js')
  ]);
  const app = getApps()[0] || initializeApp(firebaseConfig);
  const auth = getAuth(app);
  onAuthStateChanged(auth, async user => {
    get('record-member').textContent = user && !user.isAnonymous ? user.displayName || 'Club Member' : 'Club Member';
    get('record-account').textContent = user && !user.isAnonymous ? 'Signed in · Golfer Memory' : 'Sign in to view your confirmed Handicap Index.';
    get('record-handicap').textContent = '—';
    get('record-observed-index').textContent = 'Confirmed Handicap Index appears when Golfer Memory is available.';
    if (!user || user.isAnonymous) return;
    try {
      const snapshot = await getDocFromServer(doc(getFirestore(app), 'golfers', user.uid));
      if (auth.currentUser?.uid !== user.uid) return;
      const profile = snapshot.data();
      if (!Number.isFinite(profile?.handicapIndex)) return;
      const index = profile.handicapIndex.toFixed(1);
      const saved = formatDate(profile.handicapUpdatedAt?.toDate?.());
      get('record-handicap').textContent = index;
      get('record-observed-index').textContent = 'Confirmed Handicap Index ' + index + (saved ? ' · ' + saved : '');
    } catch {
      if (auth.currentUser?.uid === user.uid) get('record-account').textContent = 'Signed in · Golfer Memory unavailable.';
    }
  });
}
readMember().catch(() => {get('record-account').textContent = 'Golfer Memory unavailable.';});
