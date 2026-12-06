import {founderFactoryEntries, founderFactoryInventory, founderTeesForCourse} from './founders-verified-scorecards.js';

export function tripCourses() {
 const inventory=new Map(founderFactoryInventory().map(row=>[row.id,row]));
 return founderFactoryEntries().map(({selection:{course},source,provenance})=>({
  ...course,...inventory.get(course.providerCourseId),tees:founderTeesForCourse(course),source,provenance
 }));
}

const words=['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve'];
const number='(\\d+|'+words.slice(1).join('|')+')';
function quantity(prompt,pattern,fallback){
 const raw=prompt.match(new RegExp(number+pattern,'i'))?.[1];
 return raw===undefined?fallback:Number(raw)||words.indexOf(raw.toLowerCase());
}
function validDate(date){
 const value=new Date(date);
 return Number.isFinite(+value)&&value.toISOString().slice(0,10)===date;
}

export function planTrip(prompt,courses=tripCourses()){
 const normalized=prompt.toLowerCase();
 const group=quantity(prompt,'\\s+(?:guys|people|players|golfers)\\b',4);
 const duration=quantity(prompt,'[- ]day(?:s)?\\b',3);
 const rounds=quantity(prompt,'\\s+(?:championship\\s+)?rounds?\\b',Math.min(3,duration));
 const dates=prompt.match(/\b\d{4}-\d{2}-\d{2}\b/g)??[];
 const start=dates[0]??'';
 const end=dates[1]??'';
 if(dates.some(date=>!validDate(date))||end&&end<start)throw Error('Enter a valid date range.');
 if(group<2||group>32||rounds>12||rounds>duration||end&&(Date.parse(end)-Date.parse(start))/86400000+1<rounds)
  throw Error('Use 2–32 players and fit up to 12 rounds into the trip dates.');
 const amount=pattern=>Number(pattern.exec(prompt)?.[1]?.replaceAll(',',''))||null;
 const golfBudget=amount(/\$([\d,]+)\s*(?:per person\s*)?for golf/i);
 const totalBudget=amount(/\$([\d,]+)\s*(?:total|for the whole trip)/i);
 const locations=courses.flatMap(course=>[course.region?.split(',')[0],course.region?.split(',').at(-1)?.trim(),course.name]).filter(value=>value?.length>2);
 const place=[...new Set(locations)].sort((a,b)=>b.length-a.length).find(value=>normalized.includes(value.toLowerCase()));
 if(!place)throw Error('Include a destination from the verified catalog, such as Pinehurst or Fayetteville.');
 const matching=courses.filter(course=>(course.name+' '+course.region).toLowerCase().includes(place.toLowerCase()));
 if(matching.length<rounds)throw Error('There are too few distinct verified courses in '+place+' for that many rounds.');
 const byLength=(a,b)=>Math.max(...a.tees.map(t=>t.totalYards))-Math.max(...b.tees.map(t=>t.totalYards));
 const alphabetical=[...matching].sort((a,b)=>a.name.localeCompare(b.name,undefined,{numeric:true}));
 const options=[{name:'Varied course lineup',courses:alphabetical.slice(0,rounds),reason:'Verified courses in '+place}];
 const long=[...matching].sort(byLength).slice(-rounds);
 if(long.some((course,i)=>course.id!==options[0].courses[i].id))
  options.push({name:'Longer-course lineup',courses:long,reason:'Longest published tees, with the longest course last'});
 if(/challenging|difficult|finale/.test(normalized))options.reverse();
 return {prompt,place,group,duration,rounds,start,end,golfBudget,totalBudget,options};
}
