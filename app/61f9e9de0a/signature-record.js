import {careerSimulatorHandicap,formatSimulatorHandicap} from './simulator-handicap.js';
import {loadTour,simulatorScorecards,status as tourStatus,leaderboard as tourLeaderboard} from './tour-career.js';
import {clubhouseIcon, signatureDock, signatureHero} from './signature-system.js?v=visual-shell-1';
import {readChampionships} from './trip-championship.js';
import {allHeartClubRecord} from './all-heart-journal.js';
import {mountAllHeartReceipt} from './all-heart-moment-card.js';
import {ghostRivalries} from './ghost-partial-archive.js';
import {readActiveRound} from './starters-desk-session.js';
import {readSoloCard, summarizeSoloCard} from './solo-scorecard.js';
import {SOLO_ARCHIVE_KEY} from './solo-round-reset.js';

const get = id => document.getElementById(id);
const tabs = [...document.querySelectorAll('.record-tabs a')];
const hero = signatureHero(document, {title:'Club Record', subtitle:'Championships · Performance · Rivalries · Legacy', art:'./all-heart-art/heritage.webp', base:'./'});
hero.classList.add('signature-standalone-hero');
document.querySelector('.record-hero').replaceWith(hero);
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
    ['Handicap Index', get('record-handicap')?.textContent || '—'],
    ['Best 18 gross', eighteens.length ? Math.min(...eighteens) : '—'],
    ['Best 9 gross', nines.length ? Math.min(...nines.map(round => round.total)) : '—']
  ];
  get('record-metrics').replaceChildren(...counts.map(([label, value], index) => {
    const metric = document.createElement('div');
    const number = element('strong', value);
    if (index === 0) number.id = 'record-handicap';
    metric.append(element('small', label), number);
    return metric;
  }));
  const stats = [
    ['Completed rounds', rounds?.length ?? '—'],
    ['18-hole average gross', eighteens.length ? (eighteens.reduce((a,b) => a+b,0)/eighteens.length).toFixed(1) : '—'],
    ['18-hole scorecards', rounds ? eighteens.length : '—'],
    ['9-hole scorecards', rounds ? nines.length : '—']
  ];
  const tour=read(()=>loadTour(localStorage));
  for(const [division,label] of [['simulator','Simulator'],['outdoor','Outdoor']]){
    const events=tour?.events.filter(event=>event.division===division)??[];
    const cards=events.flatMap(event=>event.cards);
    if(!cards.length)continue;
    stats.push([label+' Tour rounds',cards.length],
      [label+' Tour best gross',Math.min(...cards.map(card=>card.total))],
      [label+' Tour victories',events.filter(event=>tourStatus(event)==='Complete'&&
        tourLeaderboard(event).some(row=>row.id==='member'&&!row.cut&&row.rank===1)).length]);
  }
  const simulator=tour?simulatorScorecards(tour):[];
  const simHandicap=tour?careerSimulatorHandicap(tour):null;
  get('record-simulator-index').textContent=simHandicap?.index==null?
   `${simHandicap?.eligible.length??0} of 3 eligible rounds · ${simulator.length} simulator rounds saved`:
   formatSimulatorHandicap(simHandicap.index)+(simHandicap.provisional?' · Provisional':' · Established')+
    ' · '+{auto:'Automatic putting',gimme:'Gimmes',manual:'Manual putting'}[simHandicap.putting];
  const method={published:'Published outdoor reference',member:'Member-entered',simulator:'Simulator rating',standard:'Standard Dagger Settings'};
  get('record-simulator-differentials').replaceChildren(...(simHandicap?.eligible??[]).slice(-5).reverse().map(row=>
   element('li',`${row.date} · ${row.card.course} · ${row.card.total} gross · ${row.differential.toFixed(1)} differential · ${method[row.reference.method]} (${row.reference.rating}/${row.reference.slope})`)));
  get('record-simulator-history').replaceChildren(...(simHandicap?.history??[]).slice(-10).reverse().map(row=>
   element('li',`${row.date} · Simulator HCP ${formatSimulatorHandicap(row.index)}`)));
  if(simulator.length)stats.push(['Simulator rounds',simulator.length],
    ['Best simulator gross',Math.min(...simulator.map(round=>round.total))],
    ['Simulator scoring average',(simulator.reduce((sum,round)=>sum+round.total,0)/simulator.length).toFixed(1)]);
  get('record-career').replaceChildren(...stats.flatMap(([label,value]) => [element('dt',label),element('dd',value)]));
  const formatNames = {gross: 'Gross', net: 'Net', 'team-gross': 'Team gross', 'team-net': 'Team net', match: 'Match play', mixed: 'Mixed'};
  const earnedReceipts = (receipts || []).filter(entry => ['beat','matched','won'].includes(entry.receipt?.outcome));
  function editionCard(trip) {
    const champions = Array.isArray(trip.champions) ? trip.champions.filter(name => typeof name === 'string') : [];
    const day = trip.rounds?.[0]?.date;
    const date = formatDate(day ? day + 'T12:00:00' : null);
    const node = card(trip.name, [formatNames[trip.format], date, champions.length ? 'Champion · ' + champions.join(', ') : 'Archived edition'].filter(Boolean).join(' · '));
    node.classList.add('record-edition');
    if (date) node.prepend(element('small', day.slice(0,4) + ' edition'));
    return node;
  }
  const editionRows = archived.map(editionCard);
  showList('record-showcase', archived.slice(0, 4).map(editionCard),
    editions ? 'No championship editions archived on this device.' : 'Championship history is unavailable.');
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
  for(const round of [...simulator].sort((a,b)=>b.date.localeCompare(a.date)))
    roundRows.push(card(round.course,[round.source,round.tee,formatDate(round.date+'T12:00:00'),round.total+' gross'].join(' · ')));
  showList('record-rounds', roundRows, rounds ? 'No completed scorecards on this device.' : 'Scorecard history is unavailable.');
  get('record-latest').textContent = archived.length ? archived.length + (archived.length === 1 ? ' archived edition' : ' archived editions') : 'No archived editions';
  get('record-earned').textContent = earnedReceipts.length ? earnedReceipts.length + ' earned' : 'No earned receipts';
  get('record-rivals').textContent = opponentRecords.length ? opponentRecords.length + (opponentRecords.length === 1 ? ' recorded rivalry' : ' recorded rivalries') : 'No completed rivalries';
}
window.addEventListener('pageshow', refreshRecord);
window.addEventListener('storage', refreshRecord);
refreshRecord();

function observeIndex(uid, profile) {
  const at = profile.handicapUpdatedAt?.toMillis?.() ?? profile.handicapUpdatedAt?.toDate?.()?.getTime();
  const value = profile.handicapIndex;
  if (!Number.isFinite(at) || !Number.isFinite(value)) return [];
  const key = 'dcc_confirmed_index_history_v1:' + uid;
  let stored = [];
  try {
    const list = JSON.parse(localStorage.getItem(key) || '[]');
    if (Array.isArray(list)) stored = list;
  } catch {}
  const records = new Map(stored.filter(row => Number.isFinite(row?.at) && Number.isFinite(row?.value)).map(row => [row.at,row.value]));
  records.set(at,value);
  const observations = [...records.entries()].sort((a,b) => a[0]-b[0]).slice(-24);
  try { localStorage.setItem(key, JSON.stringify(observations.map(([at,value])=>({at,value})))); } catch {}
  return observations;
}

function showIndexHistory(observations) {
  const chart = get('record-index-chart');
  chart.replaceChildren();
  get('record-index-dates').replaceChildren(...observations.slice().reverse().map(([date, value]) =>
    element('li', formatDate(date) + ' · ' + value.toFixed(1))));
  get('record-index-summary').textContent = observations.length > 1 ? observations.length + ' dated, confirmed index observations'
    : observations.length ? 'One confirmed observation · ' + formatDate(observations[0][0])
    : 'No confirmed history available.';
  if (observations.length < 2) return;
  const namespace = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(namespace,'svg');
  const values = observations.map(([,value])=>value);
  const low = Math.min(...values), span = Math.max(1,Math.max(...values)-low);
  const first = observations[0][0], last = observations.at(-1)[0];
  const coordinates = observations.map(([date,value])=>[9+(date-first)*180/(last-first),48-(value-low)*42/span]);
  svg.setAttribute('viewBox','0 0 198 55');
  svg.setAttribute('role','img');
  svg.setAttribute('aria-label','Confirmed Handicap Index progression');
  const line = document.createElementNS(namespace,'polyline');
  line.setAttribute('points',coordinates.map(point=>point.join(',')).join(' '));
  svg.append(line);
  coordinates.forEach(([x,y])=>{
    const dot = document.createElementNS(namespace,'circle');
    dot.setAttribute('cx',x);
    dot.setAttribute('cy',y);
    dot.setAttribute('r','2.5');
    svg.append(dot);
  });
  chart.append(svg);
}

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
    showIndexHistory([]);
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
      showIndexHistory(observeIndex(user.uid,profile));
      get('record-observed-index').textContent = 'Confirmed Handicap Index ' + index + (saved ? ' · ' + saved : '');
    } catch {
      if (auth.currentUser?.uid === user.uid) get('record-account').textContent = 'Signed in · Golfer Memory unavailable.';
    }
  });
}
readMember().catch(() => {get('record-account').textContent = 'Golfer Memory unavailable.';});
