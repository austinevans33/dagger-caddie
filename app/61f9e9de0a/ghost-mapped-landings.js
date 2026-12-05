// Classify illustrative shot endings against the verified pencil drawing.
// No score adjustment, physical carry, penalty, or recorded player shot.
const SURFACES=[
  ['water','mapped water'],['bunker','mapped bunker'],['green','mapped green'],
  ['tee','mapped tee area'],['fairway','mapped fairway'],['rough','mapped rough'],
];

function inside(point,ring){
  let match=false;
  const [x,y]=point;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [ax,ay]=ring[i],[bx,by]=ring[j];
    if((ay>y)!==(by>y)&&x<(bx-ax)*(y-ay)/(by-ay)+ax)match=!match;
  }
  return match;
}

export function labelMappedGhostLandings(shots,shapes,width,height) {
  if(!Array.isArray(shapes)||!shapes.length)return shots;
  return shots.map(shot=>{
    if(shot.kind!=='simulated'||shot.lie==='Holed'||shot.club==='Putter'||!Number.isFinite(shot.x)||!Number.isFinite(shot.y))return shot;
    const point=[shot.x*width,shot.y*height];
    const surface=SURFACES.find(([type])=>shapes.some(shape=>shape.type===type&&
      Array.isArray(shape.points)&&shape.points.length>=3&&inside(point,shape.points)&&
      !shape.interiors?.some(ring=>inside(point,ring))));
    return surface?{...shot,mappedLanding:surface[1]}:shot;
  });
}

// A verified bunker or rough can trigger an illustrative safe-line recovery.
// Commit to the center line only if its plotted endpoint is on playable art.
export function planMappedGhostRecovery(shots,shapes,width,height,centerLine) {
  if(!shapes?.length)return shots;
  const planned=[];
  for(const shot of shots){
    const previous=planned.at(-1)?.mappedLanding;
    let next=labelMappedGhostLandings([shot],shapes,width,height)[0];
    if(['mapped bunker','mapped rough'].includes(previous)&&shot.club!=='Putter'&&shot.lie!=='Holed'){
      const candidate=centerLine(shot);
      const [label]=labelMappedGhostLandings([candidate],shapes,width,height);
      if(['mapped green','mapped fairway'].includes(label.mappedLanding))
        next={...label,club:'Recovery shot',distanceLabel:'simulated safe line'};
    }
    planned.push(next);
  }
  return planned;
}

export const GHOST_PERSONALITIES=Object.freeze({
  professional:'The Professional',gunslinger:'The Gunslinger',
  grinder:'The Grinder',veteran:'The Veteran'
});

// Apply shot-selection and shape tendencies to a preview, preserving its fixed score.
export function styleGhostShot(shot,personality){
  if(!Object.hasOwn(GHOST_PERSONALITIES,personality)||shot.club==='Putter'||shot.lie==='Holed')return shot;
  const spread=shot.x-.5;
  if(personality==='professional')return {...shot,x:.5+spread*.45};
  if(personality==='grinder')return shot.number===1?shot:{...shot,x:.5+spread*.38};
  if(personality==='veteran')return {...shot,x:.5+spread*.65,y:shot.number===1?shot.y+.06:shot.y,
    distanceLabel:shot.number===1?'simulated conservative tee shot':shot.distanceLabel};
  return {...shot,x:.5+spread*1.65,y:shot.number===1?Math.max(.09,shot.y-.07):shot.y,
    distanceLabel:shot.number===1?'simulated aggressive tee shot':shot.distanceLabel};
}
