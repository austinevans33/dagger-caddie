import {founderCatalogRecords,founderTeesForCourse,founderVerifiedScorecard} from '../../app/61f9e9de0a/founders-verified-scorecards.js';
import {planTrip} from '../../app/61f9e9de0a/trip-architect.js';

const root=document.querySelector('#app');
const parameters=new URLSearchParams(location.search);
const allowed=['performance','luxury','wildcard'];
const concept=allowed.includes(parameters.get('concept'))?parameters.get('concept'):'performance';
const screens={home:'Clubhouse',round:'Round',trip:'Invitational'};
let screen=Object.hasOwn(screens,parameters.get('screen'))?parameters.get('screen'):'home';
let hole=1;
const scores=new Map();
const course=founderCatalogRecords("King's Grant").find(row=>row.providerCourseId==='kings-grant-fayetteville-nc');
const tee=founderTeesForCourse(course).find(row=>row.providerTeeId==='blue');
const scorecard=founderVerifiedScorecard({course,tee,holeNumber:1});
const scene=await fetch('../../app/61f9e9de0a/course-art/kings-grant-fayetteville-nc.json').then(response=>response.json());
const pinehurst=planTrip('Four-day Pinehurst trip starting 2027-04-12 for eight players, three rounds, $600 per person for golf.');
const icons={
 home:'<path d="M3 10 12 3l9 7v10H3zM9 20v-6h6v6"/>',
 round:'<path d="M7 21V3l11 3-11 4M4 21h6"/>',
 trip:'<path d="M8 21h8m-4 0v-5M7 4h10v5a5 5 0 0 1-10 0zM7 6H3v2a4 4 0 0 0 4 4m10-6h4v2a4 4 0 0 1-4 4"/>',
 arrow:'<path d="M4 12h15m-6-6 6 6-6 6"/>',back:'<path d="M20 12H5m6-6-6 6 6 6"/>'
};
const icon=name=>`<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;
const brand='<img class="brand" src="../../dcc-brand-transparent.png" alt="Dagger Country Club" width="412" height="160">';
const seal='<img class="seal" src="../../dcc-approved-seal.png" alt="Dagger Country Club circular seal" width="490" height="424">';
const button=(label,target,style='primary')=>`<button class="${style}" data-screen="${target}">${label}${icon('arrow')}</button>`;
const nav=()=>`<nav aria-label="App sections">${Object.entries(screens).map(([target,label])=>`<button data-screen="${target}" aria-current="${target===screen?'page':'false'}">${icon(target)}<span>${label}</span></button>`).join('')}</nav>`;
const fixtureNote='<span class="demo">Design lab · demo round</span>';
const roundName="King’s Grant";
const dateText=(date)=>new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',timeZone:'UTC'}).format(new Date(date));
function locationMap(horizontal=false){
 const items=scene.features.filter(item=>item.properties.holes?.includes(hole));
 const rings=items.flatMap(({geometry,properties})=>{
  if(geometry.type==='Polygon')return geometry.coordinates.map(points=>({points,layer:properties.layer,closed:true}));
  if(geometry.type==='LineString')return [{points:geometry.coordinates,layer:properties.layer,closed:false}];
  return [];
 });
 const pts=rings.flatMap(row=>row.points);
 if(!pts.length)return '<div class="map-empty">Scorecard view</div>';
 const route=rings.find(r=>r.layer==='hole')?.points;
 const start=route?.[0]??pts[0],end=route?.at(-1)??pts.at(-1);
 const radians=Math.PI/180;
 const latitudeScale=Math.cos(start[1]*radians);
 const vx=(end[0]-start[0])*latitudeScale,vy=end[1]-start[1],angle=Math.atan2(vy,vx);
 const projectVertical=([x,y])=>[(x-start[0])*latitudeScale*Math.sin(angle)-(y-start[1])*Math.cos(angle),
  -((x-start[0])*latitudeScale*Math.cos(angle)+(y-start[1])*Math.sin(angle))];
 const project=point=>{const [x,y]=projectVertical(point);return horizontal?[-y,x]:[x,y];};
 const projected=pts.map(project);
 const minX=Math.min(...projected.map(p=>p[0])),maxX=Math.max(...projected.map(p=>p[0]));
 const minY=Math.min(...projected.map(p=>p[1])),maxY=Math.max(...projected.map(p=>p[1]));
 const scale=Math.min(265/Math.max(maxX-minX,1e-6),175/Math.max(maxY-minY,1e-6));
 const pos=xy=>{const [x,y]=project(xy);return [160+(x-(minX+maxX)/2)*scale,108+(y-(minY+maxY)/2)*scale].map(n=>n.toFixed(2));};
 const shapes=rings.sort((a,b)=>Number(a.layer==='hole')-Number(b.layer==='hole')).map(r=>`<path class="geo-${r.layer}" d="M${r.points.map(p=>pos(p).join(',')).join(' L')}${r.closed?' Z':''}"/>`);
 const points=[[start,'tee'],[end,'green']].map(([point,label])=>{const [x,y]=pos(point);return `<circle class="map-end" cx="${x}" cy="${y}" r="${label==='tee'?4:5}"/>`;});
 return `<svg class="hole-map" viewBox="0 0 320 216" role="img" aria-label="Verified King’s Grant hole ${hole} routing">${shapes.join('')}${points.join('')}</svg>`;
}
const yardage=()=>scorecard.holes[hole-1];
const facts=()=>`<div class="facts"><span><b>${yardage().par}</b><small>Par</small></span><span><b>${yardage().yards}</b><small>Blue tees · yd</small></span><span><b>${scores.get(hole)??'–'}</b><small>Strokes</small></span></div>`;
const stepper=()=>`<div class="hole-switch"><button data-step="-1" aria-label="Previous hole" ${hole===1?'disabled':''}>${icon('back')}</button><span>Hole ${hole} / 18</span><button data-step="1" aria-label="Next hole" ${hole===18?'disabled':''}>${icon('arrow')}</button></div>`;
const scoring=()=>`<fieldset class="scoring"><legend>Strokes</legend><div>${Array.from({length:9},(_,i)=>i+1).map(value=>`<button aria-pressed="${scores.get(hole)===value}" data-score="${value}">${value}</button>`).join('')}</div></fieldset>`;
const dayRows=(option=pinehurst.options[0])=>`<ol class="days">${option.courses.map((c,i)=>`<li><span>${dateText(pinehurst.datesOfPlay[i])}</span><strong>${c.name}</strong></li>`).join('')}</ol>`;
const itinerarySwitch=()=>`<div class="itinerary-switch" aria-label="Itinerary choices">${pinehurst.options.map((p,i)=>`<button data-itinerary="${i}" aria-pressed="${i===optionIndex}">${i===0?'Varied lineup':'Longer tees'}</button>`).join('')}</div>`;
let optionIndex=0;
const options=()=>`<p class="muted">${pinehurst.options[optionIndex].reason}</p>${dayRows(pinehurst.options[optionIndex])}`;
const budget='<span class="muted">Fees unverified</span>';
const layouts={
 performance:{
 home:()=>`<header class="top">${brand}${fixtureNote}</header><div class="intro"><small>Player overview</small><h1>Clubhouse</h1></div><div class="statline"><span><b>9.1</b>Handicap index</span><span><b>${scores.size}<i>/18</i></b>Holes scored</span></div><article class="telemetry"><div><small>Round in progress</small><h2>${roundName}</h2></div>${locationMap()}${button('Resume round','round')}</article><button data-screen="trip" class="quiet">Pinehurst itinerary ${icon('arrow')}</button>`,
 round:()=>`<header class="top"><span>${roundName}</span>${fixtureNote}</header>${stepper()}<h1>Hole ${String(hole).padStart(2,'0')}</h1>${facts()}<div class="plot">${locationMap()}<span>Verified hole routing</span></div>${scoring()}`,
 trip:()=>`<header class="top"><span>Trip Architect</span>${fixtureNote}</header><div class="intro"><small>Apr 12–15, 2027</small><h1>Pinehurst</h1></div><div class="statline"><span><b>08</b>Players</span><span><b>03</b>Rounds</span><span><b>$600</b>Golf target / pp</span></div>${itinerarySwitch()}${options()}${budget}`
 },
 luxury:{
 home:()=>`<header class="top"><span>Dagger Country Club</span>${fixtureNote}</header><h1>The<br>Clubhouse.</h1><div class="editorial-meta"><span>Handicap index</span><b>9.1</b></div><article class="feature"><p class="muted">On the course</p><h2>${roundName}</h2><p>Blue tees · ${scores.size} of 18 scored</p>${button('Resume round','round')}</article><button data-screen="trip" class="quiet">The Invitational ${icon('arrow')}</button>`,
 round:()=>`<header class="top"><span>${roundName}</span>${fixtureNote}</header><div class="editorial-hole"><h1>No. ${hole}</h1><div>${yardage().yards}<small>Scorecard yards · Blue</small></div></div><div class="folio">${locationMap()}<p>Verified hole routing · Par ${yardage().par}</p></div>${stepper()}${scoring()}`,
 trip:()=>`<header class="top"><span>The Invitational</span>${fixtureNote}</header><div class="editorial-trip"><div><p>April 12–15, 2027</p><h1>Pinehurst<br>Invitational</h1></div>${seal}</div><div class="editorial-meta">8 players · 3 rounds<br>$600 golf target per player</div>${itinerarySwitch()}${options()}${budget}`
 },
 wildcard:{
 home:()=>`<header class="top"><span>Dagger Country Club</span>${fixtureNote}</header><article class="route-ticket"><div class="ticket-body"><span>Current round · Blue tees</span><h1>King’s<br>Grant</h1><p>Hole ${hole} · ${scores.size} of 18 scored</p></div>${locationMap(true)}<div class="ticket-body">${button('Resume round','round')}</div></article><div class="field-links"><span><b>9.1</b>Handicap index</span><button data-screen="trip">Pinehurst trip ${icon('arrow')}</button></div>`,
 round:()=>`<header class="top"><span>${roundName}</span>${fixtureNote}</header><div class="tactical-head"><b>${String(hole).padStart(2,'0')}</b><div>Hole ${hole}<h1>${yardage().yards}<small>yd</small></h1><p>Par ${yardage().par} · Blue tees</p></div></div>${scoring()}${stepper()}<div class="map-field">${locationMap(true)}<span>Verified routing</span></div>`,
 trip:()=>`<header class="top"><span>The Invitational</span>${fixtureNote}</header><div class="ticket-mast"><h1>Road to<br>Pinehurst</h1><span class="index">03<small>Rounds</small></span></div><article class="route-ticket"><div class="ticket-body"><strong>Apr 12–15, 2027</strong><p>8 players · $600 golf target / pp</p>${itinerarySwitch()}${options()}${budget}</div></article>`
 }
};
function render(){
 document.documentElement.dataset.concept=concept;
 root.innerHTML=`<main id="screen" data-screen-name="${screen}">${layouts[concept][screen]()}</main>${nav()}`;
 document.title=screens[screen]+' · Dagger Design Lab';
}
root.addEventListener('click',event=>{
 const target=event.target.closest('button');
 if(!target)return;
 if(target.dataset.screen){screen=target.dataset.screen;window.scrollTo(0,0);}
 else if(target.dataset.step)hole+=Number(target.dataset.step);
 else if(target.dataset.score)scores.set(hole,Number(target.dataset.score));
 else if(target.dataset.itinerary!==undefined)optionIndex=Number(target.dataset.itinerary);
 else return;
 const focusKey=Object.entries(target.dataset)[0];
 render();
 root.querySelector(`button[data-${focusKey[0]}="${focusKey[1]}"]`)?.focus({preventScroll:true});
});
render();
