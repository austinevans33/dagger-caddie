const NS='http://www.w3.org/2000/svg';
const validStrokes=value=>Number.isInteger(value)&&value>=1&&value<=20;

// A read-only timeline of recorded holes. Stop at the same clinch boundary as match play.
export function ghostMomentum(holes,order){
 const results=[];
 let lead=0,wins=0,losses=0,halves=0;
 if(Array.isArray(holes)){
  for(const [index,hole] of holes.slice(0,order.length).entries()){
   const physical=order[index];
   if(!validStrokes(hole?.player)||!validStrokes(hole.ghost)||(hole.holeNumber!=null&&hole.holeNumber!==physical))break;
   const change=Math.sign(hole.ghost-hole.player);
   const outcome=change>0?'you':change<0?'ghost':'half';
   lead+=change;
   if(change>0)wins++;
   else if(change<0)losses++;
   else halves++;
   results.push({hole:physical,outcome,lead});
   if(Math.abs(lead)>order.length-results.length)break;
  }
 }
 const left=order.length-results.length;
 const status=lead===0?(left?'All square':'Match halved'):
  Math.abs(lead)+(Math.abs(lead)>left&&left?' & '+left:' up')+' · '+(lead>0?'You':'Ghost');
 return {results,wins,losses,halves,status};
}

export function renderGhostMomentum(doc,{results,wins,losses,halves,status}){
 const el=id=>doc.getElementById(id);
 el('momentum').hidden=false;
 doc.querySelector('.ghost-score').hidden=false;
 el('playerWins').textContent=wins;
 el('ghostWins').textContent=losses;
 el('holesPlayed').textContent='Thru '+results.length;
 el('matchPosition').textContent=status;
 el('momentumPosition').textContent=status;
 const chart=el('momentumChart');
 chart.toggleAttribute('hidden',!results.length);
 const legend=el('momentumLegend');
 if(!results.length){
  legend.textContent='Momentum starts after the first recorded hole.';
  return;
 }
 const labels=['You '+wins,'Halved '+halves,'Ghost '+losses];
 legend.replaceChildren(...labels.map((label,index)=>{
  const key=doc.createElement('span');
  key.className='legend-'+['you','half','ghost'][index];
  key.textContent=label;
  return key;
 }));
 const names={you:'you won',half:'halved',ghost:'Ghost won'};
 const step=292/Math.max(results.length,6);
 const extent=Math.max(2,...results.map(entry=>Math.abs(entry.lead)));
 const graph=results.map((entry,index)=>({...entry,x:14+step*(index+1),y:36-26*entry.lead/extent}));
 const node=(tag,attrs={},text)=>{
  const element=doc.createElementNS(NS,tag);
  for(const [name,value] of Object.entries(attrs))element.setAttribute(name,value);
  if(text!==undefined)element.textContent=text;
  return element;
 };
 chart.setAttribute('aria-label',results.map(({hole,outcome})=>'Hole '+hole+': '+names[outcome]).join('; '));
 chart.replaceChildren(
  node('line',{x1:14,y1:36,x2:306,y2:36,class:'momentum-axis'}),
  node('polyline',{points:['14,36',...graph.map(({x,y})=>x+','+y)].join(' '),class:'momentum-line'})
 );
 for(const {hole,outcome,x,y} of graph){
  const dot=node('circle',{cx:x,cy:y,r:3.4,class:'momentum-point '+outcome,'data-hole':hole,'data-outcome':outcome});
  dot.append(node('title',{},'Hole '+hole+' · '+names[outcome]));
  chart.append(dot,node('text',{x,y:78,class:'momentum-hole'},String(hole)));
 }
}
