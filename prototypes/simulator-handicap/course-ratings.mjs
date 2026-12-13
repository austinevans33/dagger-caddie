// Published outdoor reference data for Course Factory. Each tuple is
// [tee, rating category, par, rating, slope]. Geometry is independent.
export const publishedCourses=[
 {id:'pebble-beach-golf-links-ca',name:'Pebble Beach Golf Links',aliases:['Pebble Beach'],
  source:'https://ncrdb.usga.org/courseTeeInfo?CourseID=7817',
  tees:[['Blue','M',72,74.9,144]]},
 {id:'tpc-boston-ma',name:'TPC Boston',aliases:[],
  source:'https://ncrdb.usga.org/courseTeeInfo?CourseID=18038',
  tees:[['Championship','M',72,76.6,155]]},
 {id:'tpc-sawgrass-stadium-fl',name:'TPC Sawgrass — The Players Stadium Course',
  aliases:['TPC Sawgrass Stadium Course','TPC Sawgrass - Stadium Course','The Players Stadium Course'],
  source:'https://www.fsga.org/Club/Detail/c3a1bb43-86a5-4354-9730-85b8cb5d7e6c',
  tees:[['TPC','M',72,76.8,155],['Blue','M',72,73.9,148],['Blue / White','M',72,72.3,144],
   ['White','M',72,70.8,138],['White / Green','M',72,68.1,126],['Green','M',72,65.8,116],
   ['White','F',72,77.4,149],['White / Green','F',72,74,141],['Green','F',72,71.1,134]]},
 {id:'paynes-valley-mo',name:"Payne's Valley",aliases:['Paynes Valley'],
  source:'https://bigcedar.com/wp-content/uploads/2021/07/Paynes-Valley-Scorecard.pdf',
  tees:[['Tiger','M',72,75.6,132],['Blue','M',72,73.2,125],['Combo','M',72,71.3,122],
   ['White','M',72,69.4,119],['White','F',72,75.3,130],['Red','M',72,64,102],['Red','F',72,68.6,115]]}
];

const normalize=value=>String(value??'').normalize('NFKC').toLowerCase()
 .replace(/[‘’]/g,"'").replace(/\btees?\s*$/,'').replace(/\s*\/\s*/g,' / ').replace(/\s+/g,' ').trim();

export function publishedTee(course,tee,category){
 const matches=publishedCourses.filter(entry=>[entry.name,...entry.aliases].some(alias=>normalize(alias)===normalize(course)));
 if(matches.length!==1)return null;
 const [entry]=matches;
 const tees=entry.tees.filter(([name,ratingCategory])=>normalize(name)===normalize(tee)&&ratingCategory===category);
 if(tees.length!==1)return null;
 const [name,ratingCategory,par,rating,slope]=tees[0];
 return {courseId:entry.id,tee:name,category:ratingCategory,par,rating,slope,source:entry.source,scope:'outdoor-reference'};
}

// Platform evidence must explicitly match the labels on a saved round. This
// list becomes populated as simulator scorecards or vendor sources are verified.
export const simulatorRatedTees=[];
export function simulatorTeeLookup(records=simulatorRatedTees){
 return card=>{
  const matches=records.filter(row=>row.verified===true&&row.scope==='simulator'&&
   row.source&&normalize(row.platform)===normalize(card.simulatorRules)&&
   normalize(row.course)===normalize(card.course)&&normalize(row.tee)===normalize(card.tee)&&
   (row.category===undefined||row.category===card.ratingCategory));
  return matches.length===1?matches[0]:null;
 };
}
