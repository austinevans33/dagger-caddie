import {professionalRoster} from './tour-roster.js';
import {calendar,championshipAvailable,crownQualification,leaderboard,loadTour,seasonStandings,status} from './tour-career.js';

const previews = [
 ['Founders Hall','A white-column clubhouse overlooks the opening tee. The first trophy on the calendar belongs to the player who settles in fastest.'],
 ['The Sandhills','Pines frame exposed sand and wide landing areas. The demanding part begins with the approach.'],
 ['Heritage Links','An old stone manor watches over an uneven approach. The season’s first major asks for four rounds of patience.'],
 ['Blackwood Reserve','Blackwater threads the forest. A wide-looking tee shot can leave the wrong angle into the green.'],
 ['The Coastal Links','Out on the headland, the wind can change by the hole. The safest line at dawn may be gone by the turn.'],
 ['Sovereign Heath','Heather and plateau greens reward the player who controls flight. Four rounds decide the Sovereign trophy.'],
 ['Iron Crown Valley','Slate peaks frame narrow corridors. The closing holes punish a chase that starts too late.'],
 ['The President’s Grounds','The flags go up for team week. The event awaits a verified team format.'],
 ['Dagger National','The club’s own major closes on a long walk toward the clubhouse. Expect a tight leaderboard when the field turns for home.'],
 ['Crown Lake','The lake catches the evening light beside the home hole. The last trophy of the season rewards a year’s work.']
];
export const identities=Object.fromEntries(calendar.map((event,index)=>[event.id,{
 setting:previews[index][0],
 preview:previews[index][1],
 art:'./tour-art/'+event.id+'.webp'
}]));

// In canonical roster order. Keep pro IDs and scoring data from tour-career.js.
const biographies = [
 'Longbottom grew up playing tight approaches in Pinehurst. He measures practice in up-and-downs and keeps a handwritten list of every missed cut.',
 'Minnows learned to attack wide coastal fairways in Myrtle Beach. He would rather take on a carry and own the miss than hit two shots from a safe yardage.',
 'Has a low bullet off the tee and takes the long route around every practice green.',
 'Still calls his first club pro after a bad round. Has a second career as a meticulous putter fitter.',
 'The field hears his laugh from two tees away. The laughter stops when the scorecards come out.',
 'An exacting range player who wears out the center of a wedge before he will change grooves.',
 'Marks a line on every ball with a green pencil. Never watches the leaderboard until the eighteenth tee.',
 'Walked four playoff holes to earn his Tour card. Brings a spare pair of socks for every round.',
 'A junior champion who took the long route through qualifying. His best days usually start with a short warmup.',
 'Takes the return of a short missed putt personally. Often the last player putting after sunset.',
 'Spent two seasons working the bag room between starts. Has the strongest memory for green contours in the field.',
 'Takes practice swings with a short iron while walking to the tee. His evening meal is identical on tournament days.',
 'Talks freely about bad decisions, rarely about bad luck. He keeps annotated scorecards from his best rounds.',
 'Spent his first winters hitting knockdowns under a railway bridge. Avoids an elevated tee if practice starts late.',
 'Played his first qualifying event with borrowed irons. Now travels with a complete spare set.',
 'A former club champion who teaches junior clinics in the off-season. Starts every warmup with half wedges.',
 'Collects pins from his first visit to each club. In difficult conditions he puts the driver away early.',
 'Can tell the difference between two nearly identical wedges by the sound at impact.',
 'A patient front-runner who trusts the carry number even when the crowd wants an aggressive line.',
 'Polishes his own shoes on the morning of every final round. Never replaces a trusted putter grip midseason.',
 'Learned to play on tight municipal tracks. Prefers a blind landing to a wide-open tee.',
 'Travels with his brother when schedules allow. Keeps the same yardage-book cover from his first professional start.',
 'Warmed up by hitting punch shots into a net during his early years. Still does it before windy rounds.',
 'Takes extensive notes on his opponents’ finish patterns. Says he studies them to improve his own pacing.',
 'Rarely visits the putting green before a round. Gives himself one pace putt beside the first tee.',
 'Has rebuilt his swing twice. Checks one takeaway position if a round starts to drift.',
 'Takes on tucked pins with a launch window he practices over an old flag at his home club.',
 'Usually plays the first practice round alone. Leaves a day early if the course will let him walk it before sunrise.',
 'Came through open qualifying as a late entry. Still checks tee sheets on the evening before every event.',
 'Favorite holes ask for two different shot shapes. Hits his irons almost anonymously until a difficult approach.',
 'Helped lay sod at his first club. Reads grain by looking at where the green drains.',
 'Uses the shortest driver in the field. Insists the extra fairway is worth more than the extra yard.',
 'Plays unusually fast once he has a number. Slows down noticeably when a lead comes into view.',
 'Worked a night shift through his first qualifying season. Evening starts still feel like home to him.',
 'Always knows how the field is scoring. Rarely knows where he stands relative to them until he signs.',
 'Names every putter he has won with. Keeps the others in a closet at home.',
 'Starts a practice round on the next hole after the clubhouse. He wants the quietest stretch first.',
 'Offers his caddy an immediate second opinion after any uncommitted swing. Moves on quietly once he gets it.',
 'Has a favorite short-game flight he calls the skip. The landing matters more to him than the spin.',
 'Keeps the same itinerary even on a week where he leads. His home course asks him to send back tournament pencils.',
 'Started golf with a right-handed rental set and stayed with it. Throws and writes left-handed.',
 'Practices awkward lies after the range has cleared. Most of his equipment changes are to his wedges.',
 'Reads first putts from below the hole even if it means walking across the green twice.',
 'Works hard to stay visible on tour. Spends the first half of a season picking courses that suit him.',
 'Keeps a small compass tucked into his yardage book. Learns the prevailing wind before he learns the route.',
 'Can feel a change in swing weight from the first rehearsal. Never tells his fitter which club he thinks is heavier.',
 'Grades a round on decision quality before looking at his card. A clean bogey can earn a check mark.',
 'Uses low-spinning chips on fast greens. Practices them by placing a coin where he wants the first bounce.',
 'Tracks how far an approach lands from its spot, not the pin. Carries a separate notebook for bad numbers.',
 'Favors even tempos through a long event. His caddy deliberately leaves the watch in the locker.',
 'Stays after rounds to answer questions from junior golfers. Keeps competition conversations short before play.',
 'Owns unusually old irons for a new professional. Trusts their distances under pressure.',
 'Lists weather as the first thing in his practice notes. Changes his routine whenever the wind changes direction.',
 'Learned to read greens on a nine-hole course. Likes a putting surface that shows its trouble from the tee.',
 'Starts most driving sessions with a sensible target then moves to narrower windows as he warms up.',
 'Can travel light enough to take only a carry-on and a bag. His pre-round coffee is usually the local option.',
 'Took most of his early lessons in the winter. Travels with rain gloves even for the driest weeks.',
 'Treats final-round pairings as an opportunity to learn. Asks his playing partner one question after the round.',
 'The last player to earn his inaugural Tour spot. Has a printed picture of his first qualifying tee on his locker.'
];

export const roster = Object.fromEntries(Object.values(professionalRoster).map((pro,index)=>[pro.id,{
 ...pro,
 bio:biographies[index]??'A late arrival to elite golf who learned on municipal courses in Lagos. He is building his competitive record while awaiting a championship start.'
}]));

export function tourHistory(events) {
 const profiles=new Map();
 const editions=[];
 for(const event of events){
  if(status(event)==='In progress')continue;
  const order=leaderboard(event);
  const member=order.find(row=>row.id==='member');
  editions.push({event,winners:order.filter(row=>!row.cut&&row.rank===1)});
  for(const row of order.filter(row=>row.fictional)){
   const history=profiles.get(row.id)??{starts:0,wins:0,majors:0,cuts:0,duels:0,memberWins:0,ties:0,recent:null};
   history.starts++;
   if(row.cut) history.cuts++;
   if(!row.cut&&row.rank===1){
    history.wins++;
    if(event.tier==='Major')history.majors++;
   }
   if(member&&!member.cut&&!row.cut&&Math.abs(member.total-row.total)<=2){
    history.duels++;
    if(member.total<row.total)history.memberWins++;
    if(member.total===row.total)history.ties++;
    const previous=history.recent;
    const date=event.cards.at(-1).date;
    if(!previous||date>=previous.date)history.recent={date,event:event.name,margin:member.total-row.total};
   }
   profiles.set(row.id,history);
  }
 }
 return {profiles,editions};
}

export function seasonArchive(editions) {
 const years=new Map();
 for(const {event} of editions) {
  const season=years.get(event.season)??[];
  season.push(event);
  years.set(event.season,season);
 }
 return [...years.entries()].sort(([a],[b])=>b-a).map(([year,events])=>({
  year,eventCount:events.length,leaders:seasonStandings(events).slice(0,3)
 }));
}

export function clubhouseTour(storage,year){
 let events=[];
 try { events=loadTour(storage).events; } catch {}
 const current=[...events].filter(event=>status(event)==='In progress')
  .sort((a,b)=>b.cards.at(-1).date.localeCompare(a.cards.at(-1).date))[0];
 const latest=[...events].sort((a,b)=>b.cards.at(-1).date.localeCompare(a.cards.at(-1).date))[0];
 const season=(current??latest)?.season??year;
 const division=(current??latest)?.division??'simulator';
 const records=events.filter(event=>event.season===season&&event.division===division);
 const finished=records.filter(event=>status(event)!=='In progress').length;
 const upcoming=calendar.find(event=>event.rounds>0&&championshipAvailable(season,event.id)&&
  (event.id!=='crown'||crownQualification(records).eligible)&&
  !records.some(record=>record.eventId===event.id));
 const eventId=current?.eventId??upcoming?.id??latest?.eventId??calendar[0].id;
 const identity=calendar.find(event=>event.id===eventId);
 const query=new URLSearchParams({event:eventId,season:String(season),division});
 const fieldResults=current?leaderboard(current):[];
 const member=fieldResults.find(row=>row.id==='member');
 const table=seasonStandings(records);
 const standing=table.find(row=>row.id==='member');
 const rank=standing?1+table.findIndex(row=>row.points===standing.points&&row.wins===standing.wins):null;
 const divisionEvents=events.filter(event=>event.division===division);
 const {profiles,editions}=tourHistory(divisionEvents);
 const victories=editions.filter(edition=>edition.winners.some(row=>row.id==='member')).length;
 const rival=[...profiles.entries()].filter(([,record])=>record.duels>=2)
  .sort(([idA,a],[idB,b])=>b.duels-a.duels||b.recent.date.localeCompare(a.recent.date)||idA.localeCompare(idB))[0];
 const latestResult=latest&&status(latest)!=='In progress'?leaderboard(latest).find(row=>row.id==='member'):null;
 const headline=member
  ? `Gazette · ${current.cards.at(-1).total} in round ${current.cards.length} · Place ${member.rank}`
  : latestResult?`Gazette · ${latest.name} · ${latestResult.cut?'Missed the cut':latestResult.rank===1?'Victory':'Finished '+latestResult.rank}`:'';
 const progress=rank?`Season rank ${rank}`:`${finished} of ${calendar.filter(event=>event.rounds).length} championships complete`;
 const achievement=victories?` · ${victories} career ${victories===1?'victory':'victories'}`:'';
 return {href:'./tour.html?'+query+(current?'#round':''),art:identities[eventId].art,text:{
  Championship:identity.name,
  Season:`${season} · ${division==='simulator'?'Simulator':'Outdoor'} · ${progress}${current?'':achievement}`,
  Gazette:!current&&rival&&!latestResult?.cut&&latestResult?.rank!==1?`Featured rival · ${roster[rival[0]].name}`:headline,
  Action:current?'Resume championship':upcoming?'Enter championship':'Open career'
 }};
}
