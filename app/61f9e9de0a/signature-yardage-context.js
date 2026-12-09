import {readActiveRound,sameActiveRound} from './starters-desk-session.js';
import {yardageSelectionKey} from './yardage-navigation.js';
import {buildCaddyClubBaseline} from './caddy-club-baseline.js';
import {normalizeShotMeasurement,measuredClubProfile} from './measured-shot-dispersion.js';
import {ghostShotPlayback} from './house-ghost-playback.js?v=ghost-match-1';
import {placeGhostShots,SKETCH_WIDTH,SKETCH_HEIGHT} from './hole-sketch.js?v=founders-reference-2';
import {planMappedGhostRecovery} from './ghost-mapped-landings.js';

const TARGET_KEY='dcc_yardage_targets_v1';

export function readYardageJSON(storage,key) {
 try {return JSON.parse(storage.getItem(key));} catch {return null;}
}
function targetScope(active) {
 const selection=yardageSelectionKey(active?.selection);
 return selection?JSON.stringify([selection,active.selectedAt]):null;
}
export function yardageTargets(storage,active,hole) {
 const saved=readYardageJSON(storage,TARGET_KEY);
 if(!saved?.scope||saved.scope!==targetScope(active))return {};
 return saved.byHole?.[hole]||{};
}
export function saveYardageTarget(storage,active,hole,strategy,yards) {
 const scope=targetScope(active);
 if(!scope||!Number.isInteger(hole)||hole<1||hole>18||!['conservative','aggressive'].includes(strategy)||!Number.isInteger(yards)||yards<20||yards>400)return false;
 try {
  const saved=readYardageJSON(storage,TARGET_KEY);
  const byHole=saved?.scope===scope?saved.byHole:{};
  const targets={...byHole?.[hole],[strategy]:yards};
  storage.setItem(TARGET_KEY,JSON.stringify({scope,byHole:{...byHole,[hole]:targets}}));
  return true;
 } catch {return false;}
}

export function yardageClubAdvice(storage,target) {
 const shots=readYardageJSON(storage,'dagger_shot_log');
 const bag=readYardageJSON(storage,'dagger_profile');
 const baseline=buildCaddyClubBaseline(bag,target,shots);
 if(!baseline)return null;
 const club=baseline.choices[0];
 const dots=Array.isArray(shots)?shots.filter(shot=>shot?.club===club.name&&shot.lab?.excluded!==true)
  .map(shot=>normalizeShotMeasurement(shot.measurement)).filter(Boolean).slice(-30):[];
 return {club,dots,profile:measuredClubProfile(shots,club.name)};
}

export function yardageGhostMatch(storage,hole) {
 const draft=readYardageJSON(storage,'dcc_house_ghost_draft_v1');
 const active=readActiveRound(storage);
 let ghostRound;
 try {ghostRound=JSON.parse(draft?.course);} catch {return null;}
 if(!sameActiveRound(active,ghostRound)||!['scratch','fiveTen','tenFifteen','fifteenTwenty'].includes(draft.tier))return null;
 const result=draft.pending?.hole===hole?draft.pending:(Array.isArray(draft.holes)?draft.holes.find(item=>item.holeNumber===hole):null);
 if(!result||![3,4,5].includes(result.par)||!Number.isInteger(result.ghost)||result.ghost<1||result.ghost>20)return null;
 return {hole:{...result,hole},tier:draft.tier,played:result!==draft.pending};
}

export function yardageGhostPlayback({match,sketch,holes,selection,count,revealed}) {
 const {hole,tier}=match;
 const seed=[selection.course.providerCourseId,selection.tee.providerTeeId].join('|');
 const playback=ghostShotPlayback({count,holeNumber:hole.hole,holes,tier,seed,
  courseName:selection.course.name,matchHole:hole,shotsRevealed:revealed});
 const route=sketch?.annotations?.route;
 if(!route)return {playback,start:null,shots:[]};
 const placement=placeGhostShots(playback.visibleShots,route);
 const shots=planMappedGhostRecovery(placement.shots,sketch.shapes,SKETCH_WIDTH,SKETCH_HEIGHT,shot=>{
  const original=playback.visibleShots[shot.number-1];
  return placeGhostShots([{...original,x:.5}],route).shots[0];
 });
 return {playback,start:placement.start,shots};
}
