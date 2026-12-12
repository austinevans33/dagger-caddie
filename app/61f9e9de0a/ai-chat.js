import {readMemberHoleNote} from './member-hole-notes.js';
import {equipmentImage,findEquipmentClub,illustrateClubSelect,readEquipmentBag} from './equipment-collection.js';
import {parseLaunchMonitorCsv,launchMonitorBatch,mergeLaunchMonitorBatch,readMonitorExport,mapMonitorExport,reviseImportedMeasurement} from './launch-monitor-import.js';
import {readSoloCard} from './solo-scorecard.js?v=premium-paper-9';
import {buildCaddyTarget} from './caddy-target-policy.js';
import {getRoundEnvironment} from './round-environment.js';
import {yardageDraftHoleForRound} from './yardage-caddy-handoff.js';
import {readActiveRound,sameActiveRound} from './starters-desk-session.js';
import {createCaddyCourseBriefing} from './caddy-course-briefing.js?v=weather-cache-22';
import {buildCaddyCourseFacts} from './caddy-course-facts.js?v=weather-cache-22';
import {needsCaddyEnvironmentRefresh,safeCaddyEnvironment} from './caddy-environment-policy.js?v=weather-cache-22';
import {createShotRecordContext,recordedMissNotes} from './shot-record-context.js?v=friday-book-1';
import {normalizeShotMeasurement,measuredClubDispersion,describeMeasuredBag,measuredClubProfile,describeTypicalMeasuredShots} from './measured-shot-dispersion.js';
import {buildCaddyClubBaseline,formatCaddyClubBaseline} from './caddy-club-baseline.js';
import {describeCaddyConditions,mountCaddyConditions} from './caddy-conditions-ui.js?v=weather-cache-22';
import {firebaseConfig} from './firebase-config.js';
import {
  getFirestore,
  doc,
  getDoc,
  runTransaction,
  serverTimestamp
} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';
const $=id=>document.getElementById(id);
const caddies={keith:'Keith',reginald:'Reginald',vinny:'Vinny',kyle:'Kyle'};
/* Frontend-only Caddy layout. Injected here to preserve frozen R160 index.html. */
const daggerAdviceStyle = document.createElement('style');
daggerAdviceStyle.textContent = `
.dcc-advice-card{display:grid;gap:10px;min-width:0}
.dcc-advice-card section{min-width:0}
.dcc-advice-label{font-size:10px;font-weight:800;letter-spacing:.13em;opacity:.75;margin-bottom:5px}
.dcc-advice-copy{white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.45}
.dcc-advice-club{padding:17px 18px;border-radius:12px;background:#143a2f;color:#f7efd9;border:1px solid #b99a5d}
.dcc-advice-club .dcc-advice-label{color:#e1bf78;opacity:1}
.dcc-advice-club .dcc-advice-copy{font-size:clamp(23px,5vw,32px);font-weight:800;line-height:1.13;letter-spacing:-.025em}
.dcc-advice-detail{padding:0 2px}
.dcc-advice-hilarity{border-left:3px solid #b99a5d;padding:10px 12px;background:rgba(185,154,93,.12);border-radius:0 8px 8px 0}
.dcc-advice-hilarity .dcc-advice-copy{font-style:italic}
@media(max-width:480px){.dcc-advice-card{gap:9px}.dcc-advice-club{padding:14px 15px}}
`;
document.head.append(daggerAdviceStyle);

// New visits begin on Play. Keep room invitation deep links untouched.
if (!window.location.search && !window.location.hash) {
  document.getElementById('tab-play')?.click();
}

let conversation=[],working=false,authPromise=null;
let activeRoundEnvironment=null;
let roundEnvironmentFetchedAt=0;
let roundEnvironmentLoading=null;
let roundEnvironmentLoadingRound=null;
let conditionsUI=null;
let golferConfirmedTarget=false;
let yardageDraftContext=null;
try{yardageDraftContext=JSON.parse($('aiInput')?.dataset.yardageDraftContext||'null')}catch{}
let caddyTargetHole=readSoloCard(localStorage)?.hole??null;
function resetCaddyTarget(){
 golferConfirmedTarget=false;
 yardageDraftContext=null;
 const draftField=$('aiInput');
 if(draftField)delete draftField.dataset.yardageDraftContext;
 // These are all shot-specific distances. Never carry an approach yardage
 // into the next hole, a new course, or a new round.
 for(const id of ['yards','aiShotYards','riskYards']){
  const target=document.getElementById(id);
  if(target)target.value='';
 }
 renderCaddyConditions();
}
function savedClubProfile(){
 try{const profile=JSON.parse(localStorage.getItem('dagger_profile')||'[]');return Array.isArray(profile)?profile:[];}
 catch{return [];}
}
function currentClubBaseline(profile,target){
 let shots=[];
 try{shots=JSON.parse(localStorage.getItem('dagger_shot_log')||'[]');}catch{}
 return buildCaddyClubBaseline(profile,target,shots);
}
function renderCaddyConditions(loading=false){
 if(!conditionsUI)return;
 const active=readActiveRound(localStorage);
 const selectedHole=caddyDraftHole(active)??readSoloCard(localStorage)?.hole;
 const safe=safeCaddyEnvironment(active,activeRoundEnvironment,roundEnvironmentFetchedAt);
 const data=describeCaddyConditions(active?{...active,holeNumber:selectedHole||active.selection.holeNumber}:null,safe,{fetchedAt:roundEnvironmentFetchedAt,loading});
 const target=golferConfirmedTarget?document.getElementById('yards')?.value:null;
 data.clubBaseline=golferConfirmedTarget?formatCaddyClubBaseline(currentClubBaseline(savedClubProfile(),target)):
  'Enter your actual target yardage to compare your saved club carries.';
 conditionsUI.render(data);
 conditionsUI.setLoading(loading);
}
async function refreshCaddyRoundEnvironment(){
 const active=readActiveRound(localStorage);
 if(!active){activeRoundEnvironment=null;roundEnvironmentFetchedAt=0;renderCaddyConditions();return null;}
 // Share in-flight requests only for the same course and tee, never a previous round.
 if(roundEnvironmentLoading&&roundEnvironmentLoadingRound&&sameActiveRound(active,roundEnvironmentLoadingRound))return roundEnvironmentLoading;
 renderCaddyConditions(true);
 const pending=getRoundEnvironment({storage:localStorage}).then(result=>{
  const current=readActiveRound(localStorage);
  if(sameActiveRound(current,result)&&result.state!=='selection-changed'){
   activeRoundEnvironment=result;
   roundEnvironmentFetchedAt=Date.now();
   renderCaddyConditions();
   document.dispatchEvent(new CustomEvent('dcc:round-environment',{detail:result}));
   return result;
  }
  if(!current){activeRoundEnvironment=null;roundEnvironmentFetchedAt=0;}
  return null;
 }).catch(()=>{const current=readActiveRound(localStorage);if(sameActiveRound(current,active)){activeRoundEnvironment=null;roundEnvironmentFetchedAt=0;}return null;});
 roundEnvironmentLoading=pending;
 roundEnvironmentLoadingRound=active;
 try{return await pending;}
 finally{if(roundEnvironmentLoading===pending){roundEnvironmentLoading=null;roundEnvironmentLoadingRound=null;}renderCaddyConditions();}
}
document.addEventListener('dcc:yardage-caddy-context',event=>{
 resetCaddyTarget();
 yardageDraftContext=event.detail;
 renderCaddyConditions();
});
document.addEventListener('dcc:course-cleared',()=>{activeRoundEnvironment=null;roundEnvironmentFetchedAt=0;caddyTargetHole=null;resetCaddyTarget();});
document.addEventListener('dcc:course-selected',()=>{activeRoundEnvironment=null;roundEnvironmentFetchedAt=0;caddyTargetHole=readSoloCard(localStorage)?.hole??null;resetCaddyTarget();void refreshCaddyRoundEnvironment();});
document.addEventListener('dcc:round-environment',event=>{
 const incoming=event.detail,active=readActiveRound(localStorage);
 if(sameActiveRound(active,incoming)){activeRoundEnvironment=incoming;roundEnvironmentFetchedAt=Date.now();renderCaddyConditions();}
});
conditionsUI=mountCaddyConditions({onRefresh:refreshCaddyRoundEnvironment});
document.getElementById('yards')?.addEventListener('input',()=>{golferConfirmedTarget=true;renderCaddyConditions();});
document.addEventListener('dcc:solo-hole-change',event=>{
 const hole=Number(event.detail?.hole);
 if(Number.isInteger(hole)&&hole>=1&&hole<=18&&(hole!==caddyTargetHole||yardageDraftContext)){caddyTargetHole=hole;resetCaddyTarget();}
 else renderCaddyConditions();
});
renderCaddyConditions();
let latestMemoryCandidate = null;

let shotQuality = null;
let shotHorizontal = null;
let shotVertical = null;

const resolveBagClub=name=>findEquipmentClub(readEquipmentBag(),name);
const refreshShotClubArt=illustrateClubSelect($('aiShotClub'),resolveBagClub);
function refreshShotClubs() {
  const select = document.getElementById('aiShotClub');
  if (!select) return;

  const previous = select.value;
  let clubs = [];

  try {
    const saved = JSON.parse(
      localStorage.getItem('dagger_profile') || '[]'
    );

    if (Array.isArray(saved)) {
      clubs = saved
        .filter(club =>
          club &&
          typeof club.name === 'string' &&
          club.name.trim()
        )
        .map(club => club.name.trim());
    }
  } catch (error) {
    console.warn('Could not read saved golf bag:', error);
  }

  select.replaceChildren(
    new Option(
      clubs.length ? 'Select club' : 'No clubs in bag',
      ''
    )
  );

  [...new Set(clubs)].forEach(name => {
    select.add(new Option(name, name));
  });

  if (clubs.includes(previous)) {
    select.value = previous;
  }
  refreshShotClubArt();
}

refreshShotClubs();

// Refresh the list whenever the golfer opens the selector.
document.getElementById('aiShotClub')
  .addEventListener('focus', refreshShotClubs);

// Also refresh after returning to the app.
window.addEventListener('pageshow', refreshShotClubs);


const shotReport = {
  quality: document.querySelectorAll('#aiShotQuality [data-quality]'),
  miss: document.querySelectorAll('#aiShotMiss [data-miss]'),
  record: document.getElementById('aiRecordShot'),
  status: document.getElementById('aiShotStatus')
};

const measuredFields=document.createElement('details');
measuredFields.className='dcc-shot-measurements';
const measuredSummary=document.createElement('summary');
measuredSummary.textContent='Add launch-monitor measurements';
measuredFields.append(measuredSummary);
const numericField=(id,text,min,max)=>{
 const label=document.createElement('label'),input=document.createElement('input');
 label.htmlFor=id;
 label.textContent=text;
 input.id=id;
 input.type='number';
 input.inputMode='decimal';
 input.min=String(min);
 input.max=String(max);
 input.step='any';
 measuredFields.append(label,input);
 return input;
};
const measuredCarry=numericField('dccMeasuredCarry','Measured carry (yards)',1,700);
const measuredLateral=numericField('dccMeasuredLateral','Measured lateral (yards, left is negative)',-300,300);
const measuredSummaryOutput=document.createElement('p');
measuredSummaryOutput.id='dccMeasuredSummary';
measuredSummaryOutput.setAttribute('role','status');
measuredFields.append(measuredSummaryOutput);
const importPanel=document.createElement('details');
const importSummary=document.createElement('summary');
importSummary.textContent='Import launch-monitor CSV';
const importLabel=document.createElement('label');
importLabel.htmlFor='dccLaunchMonitorCsv';
importLabel.textContent='Paste club,carry_yards,lateral_yards. Match your bag names. Left is negative.';
const importCsv=document.createElement('textarea');
importCsv.id=importLabel.htmlFor;
importCsv.rows=4;
const importButton=document.createElement('button');
importButton.type='button';
importButton.textContent='Import measured shots';
const importResult=document.createElement('p');
importResult.id='dccLaunchMonitorImportStatus';
importResult.setAttribute('role','status');
importPanel.append(importSummary,importLabel,importCsv,importButton,importResult);
measuredFields.append(importPanel);
importButton.addEventListener('click',async()=>{
 importButton.disabled=true;
 try{
  const bag=savedClubProfile().map(club=>club.name).filter(name=>typeof name==='string');
  const batch=await launchMonitorBatch(parseLaunchMonitorCsv(importCsv.value,bag));
  const key='dagger_shot_log';
  const merged=mergeLaunchMonitorBatch(JSON.parse(localStorage.getItem(key)||'[]'),batch);
  if(merged.count)localStorage.setItem(key,JSON.stringify(merged.shots));
  importCsv.value='';
  importResult.textContent=merged.count?('Imported '+merged.count+' measured shots.'):'These measured shots were already imported.';
  showMeasuredShotHistory();
 }catch(error){importResult.textContent=error.message;}
 finally{importButton.disabled=false;}
});

$('aiShotYards').parentElement.parentElement.after(measuredFields);
const filePanel=document.createElement('details');
filePanel.innerHTML=`<summary>Choose a launch-monitor CSV</summary>
<label>Export file <input type="file" accept=".csv,text/csv"></label>
<label>Club column <select data-field="club"></select></label>
<label>Carry column <select data-field="carry"></select></label>
<label>Signed lateral column (left is negative) <select data-field="lateral"></select></label>
<label>Export units <select data-field="units"><option value="">Choose units</option><option value="yards">Yards</option><option value="meters">Meters</option></select></label>
<button type="button">Review measurements</button><p role="status"></p>`;
importPanel.after(filePanel);
const fileInput=filePanel.querySelector('input'),fileAction=filePanel.querySelector('button');
const fileStatus=filePanel.querySelector('p'),selects=[...filePanel.querySelectorAll('select')];
const fields=selects.filter(select=>select.dataset.field!=='units');
let fileVersion=0,exportTable=null,reviewed=null;
function resetReview(){reviewed=null;fileAction.textContent='Review measurements';fileStatus.textContent='';}
for(const select of selects)select.addEventListener('change',resetReview);
fileInput.addEventListener('change',async()=>{
 const version=++fileVersion,file=fileInput.files[0];
 exportTable=null;resetReview();
 for(const field of fields)field.replaceChildren();
 selects.at(-1).value='';
 if(!file)return;
 try{
  if(file.size>256_000)throw Error('Use a CSV of up to 256 KB.');
  const table=readMonitorExport(await file.text());
  if(version!==fileVersion)return;
  exportTable=table;
  for(const field of fields){
   field.add(new Option('Choose a column',''));
   table.headers.forEach((label,index)=>field.add(new Option(label,String(index))));
  }
 }catch(error){if(version===fileVersion)fileStatus.textContent=error.message;}
});
fileAction.addEventListener('click',async()=>{
 fileAction.disabled=true;
 try{
  if(!exportTable)throw Error('Choose an exported CSV file.');
  if(!reviewed){
   const bag=savedClubProfile().map(club=>club.name).filter(name=>typeof name==='string');
   const mapping=Object.fromEntries(selects.map(select=>[select.dataset.field,
     select.dataset.field==='units'?select.value:select.value===''?NaN:Number(select.value)]));
   reviewed=mapMonitorExport(exportTable,mapping,bag);
   const clubs=[...new Set(reviewed.map(row=>row.club))].join(', ');
   fileStatus.textContent=reviewed.length+' measured shots for '+clubs+'. Ready to save.';
   fileAction.textContent='Save reviewed shots';
   return;
  }
  const current=reviewed;
  const batch=await launchMonitorBatch(current);
  if(current!==reviewed)return;
  const key='dagger_shot_log';
  const merged=mergeLaunchMonitorBatch(JSON.parse(localStorage.getItem(key)||'[]'),batch);
  if(merged.count)localStorage.setItem(key,JSON.stringify(merged.shots));
  resetReview();
  fileStatus.textContent=merged.count?'Imported '+merged.count+' measured shots.':'These measured shots were already imported.';
  showMeasuredShotHistory();
 }catch(error){fileStatus.textContent=error.message;}
 finally{fileAction.disabled=false;}
});
const reviewPanel=document.createElement('details');
reviewPanel.innerHTML='<summary>Review imported shots</summary><p>Choose a club above to review its imports.</p>';
const shotPicker=document.createElement('select');
shotPicker.setAttribute('aria-label','Imported shot');
const reviewForm=document.createElement('form');
reviewForm.innerHTML='<label>Carry (yards) <input name="carry" type="number" min="1" max="700" step="any" required></label><label>Signed lateral (yards) <input name="lateral" type="number" min="-300" max="300" step="any" required></label><button type="submit">Save correction</button> <button type="button">Delete imported shot</button>';
const correctionStatus=document.createElement('p');
correctionStatus.setAttribute('role','status');
reviewPanel.append(shotPicker,reviewForm,correctionStatus);
filePanel.after(reviewPanel);
let importedClubShots=[];
function showSelectedImport(){
 const shot=importedClubShots[Number(shotPicker.value)];
 reviewForm.hidden=!shot;
 if(!shot)return;
 reviewForm.elements.carry.value=shot.measurement.carryYards;
 reviewForm.elements.lateral.value=shot.measurement.lateralYards;
}
function saveImportChange(measurement){
 try{
  const shot=importedClubShots[Number(shotPicker.value)];
  if(!shot)return;
  const key='dagger_shot_log';
  const saved=JSON.parse(localStorage.getItem(key)||'[]');
  const revised=reviseImportedMeasurement(saved,{batch:shot.launchMonitorBatch,row:shot.launchMonitorRow},measurement);
  localStorage.setItem(key,JSON.stringify(revised));
  showMeasuredShotHistory();
  correctionStatus.textContent=measurement?'Measurement corrected.':'Imported shot deleted.';
 }catch(error){correctionStatus.textContent=error.message;}
}
shotPicker.addEventListener('change',showSelectedImport);
reviewForm.addEventListener('submit',event=>{
 event.preventDefault();
 saveImportChange({carryYards:reviewForm.elements.carry.valueAsNumber,lateralYards:reviewForm.elements.lateral.valueAsNumber});
});
reviewForm.querySelector('button[type=button]').addEventListener('click',()=>{
 if(window.confirm('Delete this imported shot?'))saveImportChange(null);
});
reviewPanel.addEventListener('toggle',()=>{if(reviewPanel.open)showMeasuredShotHistory();});
function showMeasuredShotHistory(){
 renderCaddyConditions();
 try{
  const shots=JSON.parse(localStorage.getItem('dagger_shot_log')||'[]'),club=$('aiShotClub').value;
  importedClubShots=shots.filter(row=>row.club===club&&row.source==='launch-monitor-import'&&row.measurement);
  shotPicker.replaceChildren(...importedClubShots.map((row,index)=>new Option(
    (index+1)+'. '+row.measurement.carryYards+' yd carry, '+row.measurement.lateralYards+' yd lateral',index)));
  shotPicker.hidden=!importedClubShots.length;
  showSelectedImport();
  const result=measuredClubDispersion(shots,club),profile=measuredClubProfile(shots,club);
  const fmt=n=>String(Math.round(n*10)/10);
  measuredSummaryOutput.textContent=result
   ?result.count+' measured shots · Carry '+result.carry.map(fmt).join('–')+' yd · Lateral '+result.lateral.map(fmt).join(' to ')+' yd · Median carry '+fmt(profile.typicalCarry)+' yd · Median lateral '+fmt(profile.typicalLateral)+' yd · '+profile.sample
   :'Record three measured shots with this club to see its dispersion.';
 }catch{measuredSummaryOutput.textContent='Measured shot history is unavailable.';}
}
$('aiShotClub').addEventListener('change',showMeasuredShotHistory);
measuredFields.addEventListener('toggle',()=>{if(measuredFields.open)showMeasuredShotHistory();});

function mountCaddyTurnShotLog(){
 const heading=$('dccCaddyTurnHead'),report=$('aiShotReport');
 if(!heading||!report||$('dccTurnShotLog'))return;
 const shotContainer=()=>report.closest('.dcc-r75-tools')||report;
 const button=document.createElement('button');
 button.type='button';
 button.id='dccTurnShotLog';
 button.className='btn-secondary';
 button.textContent='Record a shot';
 button.style.gridColumn='1 / -1';
 button.setAttribute('aria-controls','aiShotReport');
 heading.querySelector('.dcc-caddy-turn-top').append(button);
 button.addEventListener('click',()=>{
  shotContainer().style.setProperty('display','block','important');
  report.open=true;
  report.scrollIntoView({block:'nearest'});
 });
 $('tab-play')?.addEventListener('click',()=>shotContainer().style.removeProperty('display'));
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mountCaddyTurnShotLog,{once:true});
else mountCaddyTurnShotLog();
window.addEventListener('load',mountCaddyTurnShotLog,{once:true});

function updateShotReport() {
  shotReport.quality.forEach(button => {
    const selected = button.dataset.quality === shotQuality;
    button.style.background = selected ? '#b79c62' : '';
    button.style.color = selected ? '#143126' : '';
    button.setAttribute('aria-pressed', String(selected));
  });

  shotReport.miss.forEach(button => {
    const selected =
      button.dataset.miss === shotHorizontal ||
      button.dataset.miss === shotVertical;

    button.style.background = selected ? '#b79c62' : '';
    button.style.color = selected ? '#143126' : '';
    button.setAttribute('aria-pressed', String(selected));
  });

  shotReport.record.disabled = !shotQuality;

  const details = [shotQuality, shotHorizontal, shotVertical].filter(Boolean);

  shotReport.status.textContent = shotQuality
    ? 'Selected: ' + details.join(' · ') + '. Ready to record.'
    : 'Select Good or Bad, then optionally select where it missed.';
}

shotReport.quality.forEach(button => {
  button.addEventListener('click', () => {
    shotQuality = button.dataset.quality;
    updateShotReport();
  });
});

shotReport.miss.forEach(button => {
  button.addEventListener('click', () => {
    const miss = button.dataset.miss;

    if (miss === 'Left' || miss === 'Right') {
      shotHorizontal = shotHorizontal === miss ? null : miss;
    } else {
      shotVertical = shotVertical === miss ? null : miss;
    }

    updateShotReport();
  });
});

updateShotReport();

shotReport.record.addEventListener('click', () => {
  if (!shotQuality) return;
  const hasMeasurement=!!(measuredCarry.value||measuredLateral.value);
  const measurement=hasMeasurement&&measuredCarry.value&&measuredLateral.value&&normalizeShotMeasurement({
    source:'launch-monitor',carryYards:measuredCarry.valueAsNumber,lateralYards:measuredLateral.valueAsNumber
  });
  if(hasMeasurement&&(!measurement||!$('aiShotClub').value)){
    shotReport.status.textContent='Select a club and enter both measured distances, or clear both fields.';
    return;
  }

  const activeShotRound=readActiveRound(localStorage);
  const shotHole=Number(caddyDraftHole(activeShotRound)??readSoloCard(localStorage)?.hole??activeShotRound?.selection?.holeNumber);
  const shotCourseContext=createShotRecordContext(activeShotRound,shotHole,activeRoundEnvironment,roundEnvironmentFetchedAt);
  const report = {
    result: [shotQuality, shotHorizontal, shotVertical]
      .filter(Boolean).join(' · '),
    quality: shotQuality,
    horizontal: shotHorizontal,
    vertical: shotVertical,
    lie: document.querySelector('#lieButtons .active')?.textContent.trim() || null,
    
club: document.getElementById('aiShotClub').value || 'Club not selected',
yards: Number(document.getElementById('aiShotYards').value) || null,
caddie: activeCaddie(),
source: 'ai-chat',
courseContext:shotCourseContext,
...(measurement?{measurement}:{}),
date: new Date().toISOString()

  };

  try {
    const key = 'dagger_shot_log';
    const existing = JSON.parse(localStorage.getItem(key) || '[]');

    if (!Array.isArray(existing)) {
      throw new Error('Shot history is invalid.');
    }

    existing.push(report);
    localStorage.setItem(key, JSON.stringify(existing));

    shotQuality = null;
shotHorizontal = null;
shotVertical = null;

document.getElementById('aiShotYards').value = '';
measuredCarry.value='';
measuredLateral.value='';
showMeasuredShotHistory();

updateShotReport();

    shotReport.status.textContent =
      'Shot recorded: ' + report.result +
      '. Saved to this device.';
  } catch (error) {
    shotReport.status.textContent =
      'Could not record shot: ' + error.message;
  }
});


const abuseSelect = document.getElementById('aiAbuseLevel');
const savedAbuse = localStorage.getItem('dagger_ai_abuse');
abuseSelect.value = ['1','2','3'].includes(savedAbuse) ? savedAbuse : '3';
abuseSelect.addEventListener('change', () => {
  localStorage.setItem('dagger_ai_abuse', abuseSelect.value);
});
let memoryDb = null;

async function getMemoryDb() {
  if (memoryDb) return memoryDb;

  const { initializeApp, getApps } = await import(
    'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js'
  );

  const app = getApps().length
    ? getApps()[0]
    : initializeApp(firebaseConfig);

  memoryDb = getFirestore(app);
  return memoryDb;
}
const URL=`https://us-central1-${firebaseConfig.projectId}.cloudfunctions.net/caddieChat`;
const ui={
  status:$('aiStatus'),
  history:$('aiHistory'),
  field:$('aiInput'),
  send:$('aiSend'),
  mic:$('aiMic'),
  speak:$('aiSpeak'),
  saveMemory:$('aiSaveMemory')
};

// DCC 5.2 — Autofill explicit target yardage from golfer messages.

function autofillShotYardage(message) {
  const text = String(message || '').trim();
  
  // Only recognize distances explicitly described as the target.
  const patterns = [
    /\b(?:i'm|im|we're|were)\s+(\d{1,3})\s*(?:yards?|yds?)?\s*out\b/i,
    /\b(\d{1,3})\s*(?:yards?|yds?)?\s*(?:out|to the (?:pin|flag|hole|green))\b/i,
    /\b(?:distance to (?:the )?(?:pin|flag|hole|green)|yards to target)\s*(?:is|:)?\s*(\d{1,3})\b/i
  ];

  const match = patterns
    .map(pattern => text.match(pattern))
    .find(Boolean);

  if (!match) return;

  const yards = Number(match[1]);
  if (yards < 1 || yards > 700) return;

  const shotYards = document.getElementById('aiShotYards');
  const riskYards = document.getElementById('riskYards');

  if (shotYards) shotYards.value = String(yards);
  if (riskYards) riskYards.value = String(yards);
  // The golfer explicitly supplied this remaining distance; do not use the
  // prefilled 168-yard UI placeholder as if it were a real measurement.
  const targetInput=document.getElementById('yards');
  if(targetInput){targetInput.value=String(yards);golferConfirmedTarget=true;renderCaddyConditions();}
}

// DCC 5.2 — Suggest a club from the golfer's explicit choice.
function autofillShotClub(message) {
  const text = String(message || '').toLowerCase();
  
const spokenNumbers = {
  one: '1',
  two: '2',
  three: '3',
  four: '4',
  five: '5',
  six: '6',
  seven: '7',
  eight: '8',
  nine: '9',
  ten: '10'
};

const normalized = text.replace(
  /\b(one|two|three|four|five|six|seven|eight|nine|ten)(?=[\s-]+(?:iron|hybrid|wood)\b)/g,
  word => spokenNumbers[word]
);

  const select = document.getElementById('aiShotClub');
  if (!select) return;

  // Only act when the golfer describes choosing or using a club.
  
const choice = normalized.match(
  /\b(?:hitting|playing|using|taking|hit|played|used|take)\s+(?:my|the|a|an)?\s*(\d{1,2})[\s-]*(iron|hybrid|wood)\b/i
);


  if (!choice) return;

  refreshShotClubs();

  const number = choice[1];
  const type = choice[2].toLowerCase();

  
const option = Array.from(select.options).find(opt => {
  const name = opt.value.toLowerCase().trim();

  const aliases = {
    iron: ['iron', 'i'],
    hybrid: ['hybrid', 'h'],
    wood: ['wood', 'w']
  };

  return aliases[type].some(alias => {
    const pattern = new RegExp(
      '(?:^|[^a-z0-9])' +
      number +
      '[\\s-]*' +
      alias +
      '(?![a-z0-9])',
      'i'
    );

    return pattern.test(name);
  });
});


  if (option) {
    select.value = option.value;
  }
}

function activeCaddie(){const el=document.querySelector('.staff-pick.active');return el?.dataset?.caddie||'keith';}
// Dagger advice card: visual-only parser. Preserve the full original reply when labels differ.
function renderDaggerAdvice(target, reply) {
  const original = String(reply ?? '');
  const normalized = original.replace(/\r\n/g, '\n');
  const label = /(?:^|\n)\s*(?:\*\*)?\s*(CLUB(?: SELECTION)?|SHOT(?: PLAN)?|WHY|HILARITY|THE CADDY SAYS)\s*(?:\*\*)?\s*[:—-]\s*/gim;
  const matches = [...normalized.matchAll(label)];
  const plain = () => { target.textContent = original; };
  if (!matches.length || !matches.some(m => /^CLUB/i.test(m[1]))) { plain(); return; }
  const sections = {};
  matches.forEach((m, i) => {
    const key = /^CLUB/i.test(m[1]) ? 'club' : /^SHOT/i.test(m[1]) ? 'shot' : /^WHY/i.test(m[1]) ? 'why' : 'hilarity';
    const start = m.index + m[0].length;
    const end = i+1 < matches.length ? matches[i+1].index : normalized.length;
    const value = normalized.slice(start,end).trim();
    if(value) sections[key] = sections[key] ? sections[key]+'\n'+value : value;
  });
  if (!sections.club) { plain(); return; }
  // Keep any introductory prose rather than silently discarding generated advice.
  const intro = normalized.slice(0,matches[0].index).trim();
  const card = document.createElement('div');
  card.className = 'dcc-advice-card';
  const section = (className,heading,value) => {
    if (!value) return;
    const el=document.createElement('section'); el.className=className;
    const h=document.createElement('div');h.className='dcc-advice-label';h.textContent=heading;
    const body=document.createElement('div');body.className='dcc-advice-copy';body.textContent=value;
    if(className==='dcc-advice-club'){
      const recommendation=value.split('\n')[0].trim().replace(/^\*\*|\*\*$/g,'');
      const club=readEquipmentBag().find(entry=>entry?.name?.trim().toLowerCase()===recommendation.toLowerCase());
      if(club)el.append(equipmentImage(document,club));
    }
    el.append(h,body);card.append(el);
  };
  if(intro) section('dcc-advice-intro','CADDY NOTE',intro);
  section('dcc-advice-club','CLUB SELECTION',sections.club);
  section('dcc-advice-detail','SHOT',sections.shot);
  section('dcc-advice-detail','WHY',sections.why);
  section('dcc-advice-hilarity','THE CADDY SAYS',sections.hilarity);
  target.replaceChildren(card);
}
function add(role,content){
  const p=document.createElement('div');
  p.className='ai-bubble '+role;
  const label=document.createElement('strong');
  label.textContent=role==='user'?'You':caddies[activeCaddie()]||'Caddie';
  const text=document.createElement('div');
  if(role==='assistant') renderDaggerAdvice(text,content);
  else text.textContent=content;
  p.append(label,text);
  ui.history.append(p);

  if(role==='assistant'){
    requestAnimationFrame(()=>{
      const top=p.getBoundingClientRect().top;
      const containerTop=ui.history.getBoundingClientRect().top;
      ui.history.scrollTop+=top-containerTop-8;
    });
  }else{
    ui.history.scrollTop=ui.history.scrollHeight;
  }
}
function caddyDraftHole(active){
 return yardageDraftHoleForRound(yardageDraftContext,active);
}
function context(){
 const profile=savedClubProfile().filter(club=>typeof club?.name==='string');
 let clubs=profile.map(x=>`${x.name}: ${x.manualCarry??x.carry??'?'} yd`).join(', ').slice(0,900);
 try{
  const shots=JSON.parse(localStorage.getItem('dagger_shot_log')||'[]');
  const clubNames=profile.map(club=>club.name);
  const observations=describeMeasuredBag(shots,clubNames);
  const typical=describeTypicalMeasuredShots(shots,clubNames);
  const misses=recordedMissNotes(Array.isArray(shots)?shots.filter(shot=>shot?.source!=='launch-monitor-import'):[],clubNames).join('; ');
  if(observations)clubs='Launch-monitor measurements (left is negative): '+typical+' | Sample ranges: '+observations+' | Saved carries: '+clubs;
  if(misses)clubs+=' | Recorded direction outcomes: '+misses;
 }catch{}
 const comparison=golferConfirmedTarget?currentClubBaseline(profile,$('yards')?.value):null;
 if(comparison?.source==='player-bag-comparison')clubs=formatCaddyClubBaseline(comparison)+' | '+clubs;
 clubs=clubs.slice(0,1200);
let money='';try{money=$('roomStandings')?.textContent?.slice(0,300)||'';}catch{}
const active=readActiveRound(localStorage);
const draftHole=caddyDraftHole(active);
const holeNumber=Number(draftHole ?? readSoloCard(localStorage)?.hole ?? document.getElementById('hole')?.value);
const safeEnvironment=safeCaddyEnvironment(active,activeRoundEnvironment,roundEnvironmentFetchedAt);
let note='';
try{note=readMemberHoleNote(localStorage,active?.selection?.course?.name,holeNumber);}
catch{}
const verifiedBriefing=createCaddyCourseBriefing(safeEnvironment,holeNumber);
const courseBriefing=[verifiedBriefing?.slice(0,600),note?'Golfer’s saved note (unverified): '+note:null].filter(Boolean).join(' · ');
const courseFacts=buildCaddyCourseFacts(safeEnvironment,holeNumber);
const aim=buildCaddyTarget({remainingYards:golferConfirmedTarget?$('yards')?.value:null,lie:document.querySelector('#lieButtons .active')?.textContent||''});
return {aimTarget:aim?.target||'center-green',remainingDistanceSource:aim?.distanceSource||'golfer-needed',courseBriefing:courseBriefing?.slice(0,900)||null,courseFacts,yardage:golferConfirmedTarget?$('yards')?.value:'',lie:document.querySelector('#lieButtons .active')?.textContent||'',wind:document.querySelector('#windButtons .active')?.textContent||'',pin:document.querySelector('#pinButtons .active')?.textContent||'',hazard:document.querySelector('#dangerButtons .active')?.textContent||'',clubs,money};}
async function getAuth() {
  if (!authPromise) {
    authPromise = (async () => {
      const [{initializeApp, getApps}, {getAuth}] =
        await Promise.all([
          import('https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js'),
          import('https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js')
        ]);

      const app = getApps().length
        ? getApps()[0]
        : initializeApp(firebaseConfig);

      return getAuth(app);
    })();
  }

  try {
    const auth = await authPromise;

    // Wait for Firebase to restore the saved account.
    await auth.authStateReady();

    // Always return the CURRENT identity, not a cached user.
    return auth.currentUser;
  } catch (error) {
    authPromise = null;
    throw error;
  }
}
function speak(txt){if(!('speechSynthesis'in window))return;window.speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(txt);u.rate=.95;u.lang='en-US';window.speechSynthesis.speak(u);}
async function send() {
  const text = ui.field.value.trim();
  if (!text || working) return;
  autofillShotYardage(text);
  autofillShotClub(text);

  working = true;
  ui.send.disabled = true;

  // A new question replaces the previous memory candidate.
  latestMemoryCandidate = null;
  ui.saveMemory.disabled = true;

  ui.status.textContent =
    'Your caddie is considering his words…';ui.field.value='';add('user',text);conversation.push({role:'user',content:text});conversation=conversation.slice(-12);
try {
  const user = await getAuth();

  if (!user) {
    throw new Error(
      'Please sign in under Club → Golfer Account.'
    );
  }

  // Restore course and conditions when returning to the app before asking a Caddy.
  const selectedRound=readActiveRound(localStorage);
  if(selectedRound&&needsCaddyEnvironmentRefresh(selectedRound,activeRoundEnvironment,roundEnvironmentFetchedAt)){
   await refreshCaddyRoundEnvironment();
  }
  const token = await user.getIdToken();const r=await fetch(URL,{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+token},body:JSON.stringify({caddie:activeCaddie(),messages:conversation.slice(-12).map(m=>({
  role:m.role,
  content:m.content.slice(0,950)
})),context:context(),abuseLevel:Number(abuseSelect.value)})});const j=await r.json();if(!r.ok)throw Error(j.error||'Could not connect');conversation.push({role:'assistant',content:j.reply});
add('assistant',j.reply);

latestMemoryCandidate = {
  golferStatement: text,
  caddieResponse: j.reply
};

ui.saveMemory.disabled = false;

ui.status.textContent =
  'Conversation active · Ask a follow-up';

if (ui.speak.checked) speak(j.reply);

} catch(e) {
  ui.status.textContent =
    'AI not connected: ' + e.message +
    ' · Manual caddie remains available.';

  conversation.pop();
} finally {
  working = false;
  ui.send.disabled = false;
}
}
ui.saveMemory.addEventListener('click', async () => {
  if (!latestMemoryCandidate || working) return;

  const candidate = latestMemoryCandidate;

  const edited = window.prompt(
    'What should your caddies remember?\n\n' +
    'Edit this into one useful, lasting golf fact:',
    candidate.golferStatement.slice(0, 300)
  );

  if (edited === null) return;

  const memory = edited.trim();

  if (!memory || memory.length > 300) {
    ui.status.textContent =
      'Memory must contain 1–300 characters.';
    return;
  }

  if (!window.confirm(
    'Save this to your permanent Golfer Memory?\n\n' +
    memory
  )) return;

  ui.saveMemory.disabled = true;

  try {
    const user = await getAuth();

    if (!user || user.isAnonymous) {
      throw new Error(
        'Sign in to your permanent golfer account first.'
      );
    }

    const db = await getMemoryDb();
const uid = user.uid;
const reference = doc(db, 'golfers', uid);

if ((await getAuth())?.uid !== uid) {
  throw new Error('Account changed. Memory save canceled.');
}

    await runTransaction(db, async transaction => {
      const snapshot = await transaction.get(reference);

      if (!snapshot.exists()) {
        throw new Error('Cloud golfer profile not found.');
      }

      const memories = snapshot.data().memories || [];

      if (!Array.isArray(memories)) {
        throw new Error('Saved memories are invalid.');
      }

      if (memories.length >= 50) {
        throw new Error(
          'Golfer Memory is full (50 memories).'
        );
      }

      if (memories.includes(memory)) {
        throw new Error('That memory is already saved.');
      }

      transaction.update(reference, {
        memories: [...memories, memory],
        updatedAt: serverTimestamp()
      });
    });

    ui.status.textContent =
      'Saved! All four caddies can now use this memory.';

    latestMemoryCandidate = null;

  } catch (error) {
    ui.status.textContent =
      'Memory not saved: ' + error.message;
  } finally {
    ui.saveMemory.disabled =
      latestMemoryCandidate === null;
  }
});
ui.send.addEventListener('click',send);ui.field.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();send();}});
$('aiReset').addEventListener('click', () => {
  conversation = [];
  latestMemoryCandidate = null;
  ui.saveMemory.disabled = true;
  ui.history.replaceChildren();
  ui.status.textContent = 'New conversation · Ready to listen';
  window.speechSynthesis?.cancel();
});
ui.mic.addEventListener('click',()=>{const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR){ui.status.textContent='Speech recognition unavailable in Safari. Type here or use your keyboard microphone.';ui.field.focus();return;}const r=new SR();r.lang='en-US';r.onstart=()=>{ui.status.textContent='● LIVE MICROPHONE — SPEAK NOW';ui.mic.classList.add('listening');};r.onresult=e=>{ui.field.value=e.results[0][0].transcript;ui.status.textContent='Heard you · Tap Send or edit';};r.onerror=e=>{ui.status.textContent='Microphone error: '+e.error+' · Use keyboard dictation';};r.onend=()=>ui.mic.classList.remove('listening');try{r.start()}catch{ui.status.textContent='Microphone unavailable · Type instead';}});
document.querySelectorAll('.staff-pick').forEach(b =>
  b.addEventListener('click', () => {
    $('aiHeading').textContent =
      'Talk to ' + caddies[activeCaddie()];

    conversation = [];
    latestMemoryCandidate = null;
    ui.saveMemory.disabled = true;
    ui.history.replaceChildren();
    ui.status.textContent =
      'New caddie selected · Start talking';
  })
);

// Reopening Dagger must restore the existing check-in without another selection.
if(readActiveRound(localStorage))refreshCaddyRoundEnvironment();

