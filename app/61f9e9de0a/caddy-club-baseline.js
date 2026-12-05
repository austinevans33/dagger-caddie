import {measuredClubProfile} from './measured-shot-dispersion.js';
// Deterministic, wind-neutral club reference from the golfer's OWN saved carries.
// Never treat tee yardage as remaining distance or turn a model wind into an exact adjustment.
export function buildCaddyClubBaseline(profile,remainingYards,shots=[]){
 const target=Number(remainingYards);
 if(remainingYards==null||String(remainingYards).trim()===''||
  !Number.isFinite(target)||target<20||target>400)return null;
 if(!Array.isArray(profile))return null;
 const clubs=profile.slice(0,40).map(c=>{
  const carry=Number(c?.manualCarry??c?.carry);
  const name=typeof c?.name==='string'?c.name.trim().slice(0,36):'';
  const measured=measuredClubProfile(shots,name);
  if(measured?.count>=5)return {name,carry:measured.typicalCarry,measured};
  return {name,carry};
 }).filter(c=>c.name&&Number.isFinite(c.carry)&&c.carry>=20&&c.carry<=400);
 if(!clubs.length)return null;
 clubs.sort((a,b)=>Math.abs(a.carry-target)-Math.abs(b.carry-target)||b.carry-a.carry);
 const picks=clubs.slice(0,2);
 return Object.freeze({
  targetYards:Math.round(target),
  choices:Object.freeze(picks.map(c=>Object.freeze({...c,differenceYards:Math.round(c.carry-target)}))),
  source:picks.some(c=>c.measured)?'player-bag-comparison':'golfer-saved-carry',
  instruction:'Neutral carry comparison only. Adjust for lie, elevation, observed wind direction, and rollout. No verified live pin distance.'
 });
}
export function formatCaddyClubBaseline(baseline){
 if(!baseline?.choices?.length)return 'Save club carry distances in your Locker to see a neutral club reference.';
 if(baseline.choices.some(choice=>choice.measured)){
  const describe=choice=>{
   const m=choice.measured;
   if(!m)return choice.name+' '+Math.round(choice.carry)+' yd saved carry';
   const miss=Math.round(m.typicalLateral);
   const direction=miss===0?'centered median':Math.abs(miss)+' yd '+(miss<0?'left':'right')+' median';
   return choice.name+' '+Math.round(choice.carry)+' yd median carry ('+m.count+' measured, '+m.sample+'), middle half '+m.carryMiddleHalf.map(Math.round).join('–')+' yd, '+direction+', lateral middle half '+m.lateralMiddleHalf.map(Math.round).join(' to ')+' yd (left negative)';
  };
  return 'For '+baseline.targetYards+' yd · '+baseline.choices.map(describe).join(' / ')+ ' · neutral conditions only';
 }
 return 'Your carries · '+baseline.choices.map(c=>c.name+' '+Math.round(c.carry)+' yd').join(' / ')+
  ' · target '+baseline.targetYards+' yd · neutral conditions only';
}
