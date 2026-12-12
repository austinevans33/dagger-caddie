// Server-owned archives from finalized events only. The caller supplies the
// circuit and season from the same event object that produced each archive.
export function sharedSeasonStandings(archives,{season,circuit}){
 const editions=new Map();
 for(const archive of archives){
  if(archive.event?.state!=='final'||archive.event.season!==season||archive.event.circuit!==circuit)continue;
  const id=archive.event.id;
  const previous=editions.get(id);
  if(previous&&JSON.stringify(previous.standings)!==JSON.stringify(archive.standings))
   throw Error('Conflicting finalized editions cannot enter the season table.');
  editions.set(id,archive);
 }
 const totals=new Map();
 for(const {event,standings} of editions.values()){
  // Competition conditions may split an edition into multiple ranked flights.
  // Leaderboards never award the same participant twice in one edition.
  const scored=new Set();
  for(const flight of standings){
   if(!flight.final)continue;
   for(const row of flight.rows){
    if(!row.eligible||!Number.isInteger(row.place)||row.place<1||scored.has(row.memberId))continue;
    scored.add(row.memberId);
    const entry=totals.get(row.memberId)??{memberId:row.memberId,fictional:row.fictional===true,
     name:row.name,points:0,victories:0,completedEvents:0};
    entry.completedEvents++;
    entry.victories+=row.place===1?1:0;
    entry.points+=Math.max(0,61-row.place)*(event.major?2:1);
    totals.set(row.memberId,entry);
   }
  }
 }
 const order=[...totals.values()].sort((a,b)=>b.points-a.points||b.victories-a.victories||
  a.memberId.localeCompare(b.memberId));
 let rank=0;
 return order.map((row,index)=>{
  if(!index||row.points!==order[index-1].points||row.victories!==order[index-1].victories)rank=index+1;
  return {...row,rank};
 });
}
