import {founderFactoryEntries, founderFactoryInventory, founderTeesForCourse} from './founders-verified-scorecards.js';

// Pinehurst Resort publishes the visitor policy and date-specific maintenance windows.
const pinehurstBooking='https://www.pinehurst.com/golf/';
const closure2027={1:['07-30','08-08'],2:['05-31','06-09'],4:['07-30','08-09'],
 8:['05-31','06-09'],9:['08-02','08-08'],10:['07-05','07-14']};

export function tripCourseAccess(course,date){
 const match=/^pinehurst-no-(\d+)-nc$/.exec(course.id);
 if(!match)return {label:'Access unverified',booking:null,closed:false,dayGuest:false};
 const courseNumber=Number(match[1]),closure=closure2027[courseNumber];
 const closed=Boolean(date?.startsWith('2027-')&&closure&&date.slice(5)>=closure[0]&&date.slice(5)<=closure[1]);
 const dayGuest=[1,3,5].includes(courseNumber)&&(!date||+date.slice(5,7)>=4&&+date.slice(5,7)<=10);
 const label=closed?'Published maintenance closure':dayGuest?'Seasonal day-guest access · book one day ahead':'Member or resort guest access';
 return {label,booking:pinehurstBooking,closed,dayGuest};
}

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

export function planTrip(prompt,courses=tripCourses(),adjustments={}){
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
 const golfBudget=adjustments.golfBudget??amount(/\$([\d,]+)\s*(?:per person\s*)?for golf/i);
 const totalBudget=amount(/\$([\d,]+)\s*(?:total|for the whole trip)/i);
 const locations=courses.flatMap(course=>[course.region?.split(',')[0],course.region?.split(',').at(-1)?.trim(),course.name]).filter(value=>value?.length>2);
 const place=[...new Set(locations)].sort((a,b)=>b.length-a.length).find(value=>normalized.includes(value.toLowerCase()));
 if(!place)throw Error('Include a destination from the verified catalog, such as Pinehurst or Fayetteville.');
 const dayGuest=adjustments.dayGuest??/public only|day guests? only|without (?:a )?resort stay|no resort stay|no private clubs/i.test(prompt);
 const driveLimit=quantity(prompt,'\\s*(?:-hour| hours?)(?: of driving| drive| of | from | away)',null);
 const datesOfPlay=Array.from({length:rounds},(_,i)=>start?new Date(Date.parse(start)+86400000*i).toISOString().slice(0,10):'');
 const matching=courses.filter(course=>(course.name+' '+course.region).toLowerCase().includes(place.toLowerCase()));
 function schedule(order){
  const eligible=datesOfPlay.map(date=>order.filter(course=>{
   const access=tripCourseAccess(course,date);
   return !access.closed&&(!dayGuest||access.dayGuest);
  }));
  const assignments=Array(datesOfPlay.length);
  const scheduledDay=new Map();
  // Try to relocate an assigned course's round before giving up an eligible course.
  function assign(day,visited){
   for(const course of eligible[day]){
    if(visited.has(course.id))continue;
    visited.add(course.id);
    const occupied=scheduledDay.get(course.id);
    if(occupied!==undefined&&!assign(occupied,visited))continue;
    assignments[day]=course;
    scheduledDay.set(course.id,day);
    return true;
   }
   return false;
  }
  // Schedule backwards so earlier dates retain preference when the full trip fits.
  for(let day=datesOfPlay.length-1;day>=0;day--){
   if(!assign(day,new Set()))return null;
  }
  return assignments;
 }
 const byLength=(a,b)=>Math.max(...a.tees.map(t=>t.totalYards))-Math.max(...b.tees.map(t=>t.totalYards));
 const alphabetical=[...matching].sort((a,b)=>a.name.localeCompare(b.name,undefined,{numeric:true}));
 const varied=schedule(alphabetical);
 if(!varied)throw Error('Too few verified courses fit the dates and access requirements around '+place+'.');
 const options=[{name:'Varied course lineup',courses:varied,reason:'Verified courses in '+place}];
 const long=schedule([...matching].sort((a,b)=>byLength(b,a)));
 if(long){
  const finale=[...long].sort(byLength);
  const ordered=finale.every((course,i)=>{
   const access=tripCourseAccess(course,datesOfPlay[i]);
   return !access.closed&&(!dayGuest||access.dayGuest);
  })?finale:long;
  if(ordered.some((course,i)=>course.id!==varied[i].id))
   options.push({name:'Longer-course lineup',courses:ordered,reason:'Selected for published tee length'});
 }
 if(adjustments.longer??/challenging|difficult|finale/.test(normalized))options.reverse();
 return {prompt,adjustments,place,group,duration,rounds,start,end,golfBudget,totalBudget,dayGuest,driveLimit,datesOfPlay,options};
}

export function refineTrip(plan,request,courses=tripCourses()){
 const adjustments={...plan.adjustments};
 let recognized=false;
 const budget=request.match(/\$([\d,]+)(?:\.(\d{2}))?/);
 if(budget){
  const dollars=Number(budget[1].replaceAll(',',''))+Number(budget[2]??0)/100;
  if(!Number.isSafeInteger(Math.round(dollars*100))||dollars<=0)throw Error('Enter a positive golf budget per person.');
  adjustments.golfBudget=dollars;recognized=true;
 }
 if(/(?:avoid|without|no)\b.*(?:resort|private clubs?)|public only/i.test(request)){adjustments.dayGuest=true;recognized=true;}
 if(/(?:allow|include|okay with)\b.*resort/i.test(request)){adjustments.dayGuest=false;recognized=true;}
 if(/more challenging|longer|tougher|challenging finale/i.test(request)){adjustments.longer=true;recognized=true;}
 if(/easier|shorter/i.test(request)){adjustments.longer=false;recognized=true;}
 if(!recognized)
  throw Error('Try “$450 per person for golf”, “avoid resort stays” or “more challenging”.');
 return planTrip(plan.prompt,courses,adjustments);
}
