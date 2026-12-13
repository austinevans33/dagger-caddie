import {floridaCourses} from './florida-course-factory.js';
// Published outdoor reference data for Course Factory. Each tuple is
// [tee, rating category, par, rating, slope]. Geometry is independent.
export const publishedCourses=[
 {id:'pebble-beach-golf-links-ca',name:'Pebble Beach Golf Links',aliases:['Pebble Beach'],
  source:'https://ncrdb.usga.org/courseTeeInfo?CourseID=7817',
  tees:[['Blue','M',72,74.9,144,6802],['Gold','M',72,73.4,137,6472],['White','M',72,71.7,135,6083],['White','F',72,76.2,139,6083],['Green','M',72,68.7,126,5547],['Green','F',72,72.9,134,5547],['Red','M',72,67.3,124,5125],['Red','F',72,71.7,132,5125]]},
 {id:'tpc-boston-ma',name:'TPC Boston',aliases:[],
  source:'https://tpc.com/boston/wp-content/uploads/sites/20/2024/11/2024_Scorecard.pdf',
  tees:[['Championship','M',72,77.2,154,7282],['Gold','M',72,74.6,144,6990],['Black','M',72,72.1,139,6454],['Blended','M',72,70.9,135,6213],['White','M',72,70.1,132,6035],['White','F',72,75.9,137,6035],['Blue','M',72,66.1,122,5147],['Blue','F',72,70.7,131,5147]]},
 {id:'tpc-sawgrass-stadium-fl',name:'TPC Sawgrass — The Players Stadium Course',
  aliases:['TPC Sawgrass Stadium Course','TPC Sawgrass - Stadium Course','The Players Stadium Course','TPC Sawgrass - The Players Stadium Course'],
  source:'https://www.fsga.org/Club/Detail/c3a1bb43-86a5-4354-9730-85b8cb5d7e6c',
  tees:[['TPC','M',72,76.8,155,7271],['Blue','M',72,73.9,148],['Blue / White','M',72,72.3,144],
   ['White','M',72,70.8,138],['White / Green','M',72,68.1,126],['Green','M',72,65.8,116],
   ['White','F',72,77.4,149],['White / Green','F',72,74,141],['Green','F',72,71.1,134]]},
 {id:'paynes-valley-mo',name:"Payne's Valley",aliases:['Paynes Valley'],
  source:'https://bigcedar.com/wp-content/uploads/2021/07/Paynes-Valley-Scorecard.pdf',
  tees:[['Tiger','M',72,75.6,132,7370],['Blue','M',72,73.2,125,6876],['Combo','M',72,71.3,122,6505],
   ['White','M',72,69.4,119,6133],['White','F',72,75.3,130,6133],['Red','M',72,64,102,4957],['Red','F',72,68.6,115,4957]]}
];

export const normalizeTee=value=>String(value??'').normalize('NFKC').toLowerCase()
 .replace(/[‘’]/g,"'").replace(/\btees?\s*$/,'').replace(/\s*\/\s*/g,' / ').replace(/\s+/g,' ').trim();

function matchCourse(course){
 const matches=publishedCourses.filter(entry=>[entry.name,...entry.aliases].some(alias=>normalizeTee(alias)===normalizeTee(course)));
 return matches.length===1?matches[0]:null;
}

export function courseKey(course){
 return matchCourse(course)?.id??normalizeTee(course);
}

export function publishedTee(course,tee,category){
 const entry=matchCourse(course);
 if(!entry)return null;
 const tees=entry.tees.filter(([name,ratingCategory])=>normalizeTee(name)===normalizeTee(tee)&&ratingCategory===category);
 if(tees.length!==1)return null;
 const [name,ratingCategory,par,rating,slope,yards]=tees[0];
 const factory=floridaCourses.find(course=>course.id===entry.id);
 const factoryYards=factory?.tees[name==='TPC'?'the-players':normalizeTee(name)]?.yards;
 const pebbleBlue=entry.id==='pebble-beach-golf-links-ca'&&name==='Blue'?
  [378,509,397,333,189,498,107,416,483,444,370,202,401,559,393,400,182,541]
   .map((yards,index)=>({yards,par:[4,5,4,4,3,5,3,4,4,4,4,3,4,5,4,4,3,5][index]})):undefined;
 const holes=pebbleBlue??factoryYards?.map((yards,index)=>({yards,par:factory.par[index]}));
 return {courseId:entry.id,course:entry.name,tee:name,category:ratingCategory,par,rating,slope,
  yards:factoryYards?.reduce((sum,value)=>sum+value,0)??yards,holes,
  scorecardSource:pebbleBlue?'https://www.pebblebeach.com/content/uploads/PebbleBeach-Scorecard.pdf':factory?.source?.url,
  source:entry.source,scope:'outdoor-reference'};
}

export function difficultyKey(card){
 return JSON.stringify([courseKey(card.course),normalizeTee(card.tee),normalizeTee(card.simulatorRules),card.difficulty?.category??'M']);
}

export function readDifficulty(input){
 const get=key=>input[key]===''||input[key]==null?undefined:Number(input[key]);
 const par=get('par'),yards=get('yards'),rating=get('rating'),slope=get('slope');
 if(par!==undefined&&(!Number.isInteger(par)||par<54||par>80))
  throw Error('Enter an 18-hole par between 54 and 80.');
 if(yards!==undefined&&(!Number.isInteger(yards)||yards<2000||yards>10000))
  throw Error('Enter a total yardage between 2,000 and 10,000.');
 if((rating!==undefined||slope!==undefined)&&
  (!Number.isFinite(rating)||rating<40||rating>100||!Number.isInteger(slope)||slope<55||slope>155))
  throw Error('Enter both a course rating (40–100) and a slope (55–155).');
 const category=input.category==='F'?'F':undefined;
 return Object.fromEntries(Object.entries({par,yards,rating,slope,category}).filter(([,value])=>value!==undefined));
}

// Platform evidence must explicitly match the labels on a saved round. This
// list becomes populated as simulator scorecards or vendor sources are verified.
export const simulatorRatedTees=[];
export function simulatorTeeLookup(records=simulatorRatedTees){
 return card=>{
  const matches=records.filter(row=>row.verified===true&&row.scope==='simulator'&&
   row.source&&normalizeTee(row.platform)===normalizeTee(card.simulatorRules)&&
   normalizeTee(row.course)===normalizeTee(card.course)&&normalizeTee(row.tee)===normalizeTee(card.tee)&&
   (row.category===undefined||row.category===(card.difficulty?.category??'M')));
  return matches.length===1?matches[0]:null;
 };
}


export function referenceDifficulty(card,manual={},lookup=simulatorTeeLookup()){
 const entered=card.difficulty??{};
 const outdoor=publishedTee(card.course,card.tee,entered.category??'M');
 const virtual=lookup(card);
 const consistent=outdoor&&(!entered.par||outdoor.par===entered.par)&&
  (!entered.yards||(outdoor.yards&&Math.abs(entered.yards-outdoor.yards)<=Math.max(150,outdoor.yards*.04)));
 if(virtual)return {...virtual,method:'simulator',par:entered.par??virtual.par};
 if(consistent)return {...outdoor,method:'published'};
 const knownPars=new Set(matchCourse(card.course)?.tees.map(row=>row[2]));
 const par=entered.par??manual.par??outdoor?.par??(knownPars.size===1?[...knownPars][0]:undefined);
 const own=manual.rating!==undefined?manual:entered;
 if(Number.isFinite(own.rating)&&own.rating>=40&&own.rating<=100&&
  Number.isInteger(own.slope)&&own.slope>=55&&own.slope<=155)
  return {par,rating:own.rating,slope:own.slope,method:'member'};
 if(Number.isInteger(par)&&par>=54&&par<=80)return {par,rating:par,slope:113,method:'standard'};
 return null;
}
