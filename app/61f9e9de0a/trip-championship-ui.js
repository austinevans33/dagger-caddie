import {readActiveRound} from './starters-desk-session.js';
import {archiveChampionship,bindChampionshipCard,championshipStandings,createChampionship,createNextEdition,matchPlayOrder,postChampionshipHole,postChampionshipScore,readChampionships,replaceIncompleteCard,saveChampionship,syncChampionshipCard} from './trip-championship.js';

export function mountTripChampionship({doc,storage,target}){
 if(!target||doc.getElementById('dcc-trip-championship'))return;
 const panel=doc.createElement('dialog');
 panel.id='dcc-trip-championship';
 panel.setAttribute('aria-label','The Invitational');
 panel.style.cssText='width:min(92vw,560px);max-height:84dvh;overflow:auto;background:#f3ead7;color:#163b2c;border:2px solid #b79c62;border-radius:18px';
 panel.innerHTML=`
 <button type="button" id="dcc-trip-close" class="btn-secondary">Back to Clubhouse</button>
 <details><summary>Plan a championship</summary>
 <form id="dcc-trip-create">
  <label>Championship name <input name="name" placeholder="Championship name" required maxlength="80"></label>
  <label>Format <select name="format"><option value="gross">Individual gross</option><option value="net">Individual net</option><option value="team-gross">Team gross</option><option value="team-net">Team net</option><option value="match">Head-to-head match play</option></select></label>
  <label>Players, one per line as name | playing handicap | team
   <textarea name="players" rows="3" placeholder="Austin | 9 | Blue" required></textarea>
  </label>
  <label>Rounds, one per line as YYYY-MM-DD | course name on scorecard | holes | optional starting hole
   <textarea name="rounds" rows="3" placeholder="2026-12-05 | Shining Rock Golf Club — The Rock | 18" required></textarea>
  </label>
  <button type="button" id="dcc-trip-current-course" class="btn-secondary">Add current course</button>
  <button type="submit" class="btn-secondary">Create trip</button>
 </form></details>
 <label>Current trip or past championship <select id="dcc-trip-select"></select></label>
 <section id="dcc-trip-hq" hidden aria-label="Tournament HQ">
  <h3>Tournament HQ</h3><p id="dcc-trip-honors" hidden></p><button type="button" id="dcc-trip-next" class="btn-secondary" hidden>Start next edition</button><ul id="dcc-trip-itinerary"></ul>
  <ol id="dcc-trip-ranks" aria-label="Championship standings"></ol>
  <form id="dcc-trip-scoring">
   <label>Round <select name="round"></select></label>
   <label>Player <select name="player"></select></label>
   <button type="button" id="dcc-trip-link" class="btn-secondary">Link my scorecard</button>
   <button type="button" id="dcc-trip-unlink" class="btn-secondary" hidden>Replace incomplete link</button>
   <label id="dcc-trip-gross">Completed gross for another player <input name="gross" type="number" min="9" max="270" required></label>
   <fieldset id="dcc-trip-match" hidden disabled>
    <legend>Match-play score</legend>
    <label>Physical hole <select name="hole"></select></label>
    <label>Strokes <input name="strokes" type="number" min="1" max="15" required></label>
   </fieldset>
   <button type="submit" class="btn-secondary">Post score</button>
   <button type="button" id="dcc-trip-archive" class="btn-secondary">Archive championship</button>
  </form>
 </section>
 <p role="status" id="dcc-trip-status"></p>`;
 const $=id=>panel.querySelector('#dcc-trip-'+id);
 const scoreForm=$('scoring'),roundSelect=scoreForm.elements.round,playerSelect=scoreForm.elements.player;
 const picker=$('select'),status=$('status');
 let selected='',previousEdition=null;
 const option=(value,label)=>{const node=doc.createElement('option');node.value=value;node.textContent=label;return node;};
 const textItem=text=>{const li=doc.createElement('li');li.textContent=text;return li;};
 function fill(select,options,remember){
  select.replaceChildren(...options);
  if(remember&&[...select.options].some(item=>item.value===remember))select.value=remember;
 }
 function render(){
  const all=readChampionships(storage);
  fill(picker,all.map(trip=>option(trip.id,trip.name+(trip.archived?' · Archived':''))),selected);
  selected=picker.value;
  const trip=all.find(item=>item.id===selected);
  $('hq').hidden=!trip;
  if(!trip)return;
  $('honors').hidden=!trip.archived;
  $('honors').textContent=trip.archived?'Champions · '+(trip.champions??championshipStandings(trip).filter(row=>row.rank===1).map(row=>row.name)).join(', '):'';
  $('next').hidden=!trip.archived;
  $('itinerary').replaceChildren(...trip.rounds.map(round=>textItem(round.date+' · '+round.course+' · '+round.holes+' holes'+(round.startHole?' · Start on '+round.startHole:''))));
  $('ranks').replaceChildren(...championshipStandings(trip).map(row=>textItem(
   (row.rank?'#'+row.rank+' · ':'')+row.name+' · '+row.complete+'/'+trip.rounds.length+' rounds'+
   (row.total===null?'': ' · '+row.total+(trip.format==='match'?' match points':trip.format.endsWith('net')?' net':' gross'))+' · '+row.holes+' holes posted'
  )));
  scoreForm.hidden=trip.archived;
  fill(roundSelect,trip.rounds.map(round=>option(round.id,round.date+' · '+round.course)),roundSelect.value);
  fill(playerSelect,trip.players.map(player=>option(player.id,player.name)),playerSelect.value);
  const key=roundSelect.value+':'+playerSelect.value;
  const round=trip.rounds.find(row=>row.id===roundSelect.value);
  const match=trip.format==='match';
  $('match').hidden=$('match').disabled=!match;
  $('gross').hidden=scoreForm.elements.gross.disabled=match;
  if(match)fill(scoreForm.elements.hole,matchPlayOrder(round).map(hole=>option(hole,'Hole '+hole)),scoreForm.elements.hole.value);
  $('unlink').hidden=!trip.bindings[key]||trip.results[key]?.holes===round?.holes;
 }
 const run=fn=>{
  try{fn();render();}catch(error){status.textContent=error.message;}
 };
 const active=()=>readChampionships(storage).find(trip=>trip.id===selected);
 const save=trip=>{saveChampionship(storage,trip);selected=trip.id;};
 const lines=value=>value.split(/\r?\n/).filter(line=>line.trim()).map(line=>line.split('|').map(item=>item.trim()));
 $('current-course').addEventListener('click',()=>run(()=>{
  const active=readActiveRound(storage);
  if(!active)throw Error('Pick a course in Starter’s Desk first.');
  const now=new Date();
  const date=[now.getFullYear(),now.getMonth()+1,now.getDate()].map(value=>String(value).padStart(2,'0')).join('-');
  const course=active.selection.course;
  const field=$('create').elements.rounds;
  field.value=[field.value.trim(),date+' | '+course.name+' | '+(course.holeCount??18)].filter(Boolean).join('\n');
 }));
 $('next').addEventListener('click',()=>run(()=>{
  previousEdition=active();
  const form=$('create'),fields=form.elements;
  form.closest('details').open=true;
  fields.name.value=previousEdition.name;
  fields.format.value=previousEdition.format;
  fields.players.value=previousEdition.players.map(player=>[player.name,player.allowance,player.team].join(' | ')).join('\n');
  fields.rounds.value='';
  fields.rounds.focus();
  status.textContent='Roster and format copied. Add the new itinerary.';
 }));
 $('create').addEventListener('submit',event=>{
  event.preventDefault();
  run(()=>{
   const fields=event.currentTarget.elements;
   const config={
    name:fields.name.value,format:fields.format.value,
    players:lines(fields.players.value).map(([name,allowance,team])=>({name,allowance:allowance?Number(allowance):0,team})),
    rounds:lines(fields.rounds.value).map(([date,course,holes,start])=>({date,course,holes:Number(holes),startHole:start?Number(start):undefined}))
   };
   const id=crypto.randomUUID();
   save(previousEdition?createNextEdition(previousEdition,config,id):createChampionship(config,id));
   previousEdition=null;
   status.textContent='Championship saved on this device.';
  });
 });
 picker.addEventListener('change',()=>run(()=>{selected=picker.value;previousEdition=null;status.textContent='';}));
 roundSelect.addEventListener('change',()=>run(()=>{}));
 playerSelect.addEventListener('change',()=>run(()=>{}));
 $('link').addEventListener('click',()=>run(()=>{
  save(bindChampionshipCard(storage,active(),roundSelect.value,playerSelect.value));
  status.textContent='Linked. Keep scoring on your ordinary scorecard.';
 }));
 $('unlink').addEventListener('click',()=>run(()=>{
  if(!doc.defaultView.confirm('Replace this incomplete scorecard link and clear its trip scores?'))return;
  save(replaceIncompleteCard(active(),roundSelect.value,playerSelect.value));
  status.textContent='Incomplete link removed.';
 }));
 scoreForm.addEventListener('submit',event=>{
  event.preventDefault();
  run(()=>{
   const trip=active(),roundId=roundSelect.value,playerId=playerSelect.value;
   const {gross,hole,strokes}=scoreForm.elements;
   save(trip.format==='match'?postChampionshipHole(trip,roundId,playerId,Number(hole.value),Number(strokes.value)):
    postChampionshipScore(trip,roundId,playerId,Number(gross.value)));
   strokes.value='';
   scoreForm.elements.gross.value='';
   status.textContent='Score posted.';
  });
 });
 $('archive').addEventListener('click',()=>run(()=>{
  const archive=archiveChampionship(active());
  if(!doc.defaultView.confirm('Archive this completed championship?'))return;
  save(archive);
  status.textContent='Championship added to trip history.';
 }));
 function synchronize(){
  run(()=>{
   for(const trip of readChampionships(storage)){
    const updated=syncChampionshipCard(storage,trip);
    if(updated!==trip)saveChampionship(storage,updated);
   }
  });
 }
 doc.addEventListener('dcc:solo-hole-change',synchronize);
 const open=doc.createElement('button');
 open.id='dcc-trip-open';open.type='button';open.className='dcc-home-course';
 open.textContent='The Invitational';
 open.addEventListener('click',()=>{synchronize();panel.showModal();});
 $('close').addEventListener('click',()=>panel.close());
 target.insertAdjacentElement('beforebegin',open);
 doc.body.append(panel);
 synchronize();
}
