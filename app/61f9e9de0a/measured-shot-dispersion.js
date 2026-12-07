// Target yardages, outcomes and simulated Ghost traces are not measurements.
export function normalizeShotMeasurement(value) {
  if (value?.source !== 'launch-monitor' ||
      !Number.isFinite(value.carryYards) || value.carryYards < 1 || value.carryYards > 700 ||
      !Number.isFinite(value.lateralYards) || Math.abs(value.lateralYards) > 300) return null;
  return {source:'launch-monitor',carryYards:value.carryYards,lateralYards:value.lateralYards};
}

export function measuredClubDispersion(shots,club) {
  if (!Array.isArray(shots) || typeof club !== 'string' || !club.trim()) return null;
  const measured = shots.filter(shot=>shot?.club===club&&shot.lab?.excluded!==true)
    .map(shot=>normalizeShotMeasurement(shot.measurement))
    .filter(Boolean).slice(-30);
  if (measured.length < 3) return null;
  const carries=measured.map(shot=>shot.carryYards),misses=measured.map(shot=>shot.lateralYards);
  return {count:measured.length,carry:[Math.min(...carries),Math.max(...carries)],lateral:[Math.min(...misses),Math.max(...misses)]};
}

export function describeMeasuredBag(shots,clubNames) {
  if(!Array.isArray(clubNames))return '';
  const rounded=range=>range.map(value=>Math.round(value*10)/10).join(' to ');
  const observations=[];
  for(const club of [...new Set(clubNames)].slice(0,14)) {
    const result=measuredClubDispersion(shots,club);
    if(!result)continue;
    observations.push(club+' ('+result.count+' measured, carry '+rounded(result.carry)+
      ' yd, lateral '+rounded(result.lateral)+' yd)');
  }
  return observations.join('; ');
}

export function measuredClubProfile(shots,club) {
  if(!Array.isArray(shots)||typeof club!=='string'||!club)return null;
  const measured=shots.filter(shot=>shot?.club===club&&shot.lab?.excluded!==true)
    .map(shot=>normalizeShotMeasurement(shot.measurement)).filter(Boolean).slice(-30);
  if(!measured.length)return null;
  const carry=measured.map(shot=>shot.carryYards).sort((a,b)=>a-b);
  const lateral=measured.map(shot=>shot.lateralYards).sort((a,b)=>a-b);
  const middle=values=>(values[Math.floor((values.length-1)/2)]+values[Math.floor(values.length/2)])/2;
  const quartile=(values,fraction)=>{
    const index=(values.length-1)*fraction, lower=Math.floor(index);
    return values[lower]+(values[Math.ceil(index)]-values[lower])*(index-lower);
  };
  const middleHalf=values=>[quartile(values,.25),quartile(values,.75)];
  return {carryMiddleHalf:middleHalf(carry),lateralMiddleHalf:middleHalf(lateral),
    count:measured.length,typicalCarry:middle(carry),typicalLateral:middle(lateral),
    sample:measured.length<3?'too few shots for dispersion':measured.length<10?'small sample':
      measured.length<25?'moderate sample':'larger sample'};
}

export function describeTypicalMeasuredShots(shots,clubs){
  const round=value=>Math.round(value*10)/10;
  return [...new Set(clubs)].slice(0,14).flatMap(club=>{
    const profile=measuredClubProfile(shots,club);
    if(!profile||profile.count<3)return [];
    return [club+' '+round(profile.typicalCarry)+' yd median carry, '+round(profile.typicalLateral)+
      ' yd median lateral, '+profile.count+' shots ('+profile.sample+')'];
  }).join('; ');
}
