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
