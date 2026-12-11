import {ghostRivalries} from './ghost-partial-archive.js';
import {GHOST_TIER_NAMES,ghostEngraving} from './dagger-engravings.js';

function organizeArchive(doc){
 const archive=doc.getElementById('dccSavedGamesPanel');
 const content=archive?.querySelector('.dcc-saved-games-inner');
 if(!content||content.querySelector('#signature-archive-format'))return;
 const choices=[
  ['dccSavedGamesList','Match Play'],
  ['roomMatchHistory','Money Room'],
  ['dccGhostArchivePanel','House Ghost'],
  ['bbbArchivePanel','Bingo Bango Bongo'],
  ['vwArchivePanel','Vegas and Wolf'],
  ['hmArchivePanel','Hammer'],
  ['rrArchivePanel','Round Robin'],
  ['snArchivePanel','Snake']
 ].map(([id,label])=>[doc.getElementById(id),label]).filter(([section])=>section);
 content.classList.add('signature-archive','signature-secondary');
 const label=doc.createElement('label');
 label.htmlFor='signature-archive-format';
 label.textContent='Competition history';
 const filter=doc.createElement('select');
 filter.id=label.htmlFor;
 for(const [section,name] of choices){
  filter.append(new Option(name,section.id));
  section.classList.add('signature-archive-results');
 }
 function select(){
  for(const [section] of choices){
   section.hidden=section.id!==filter.value;
   if(section.tagName==='DETAILS')section.open=!section.hidden;
  }
 }
 filter.addEventListener('change',select);
 const tools=doc.createElement('details');
 tools.className='signature-archive-tools';
 const summary=doc.createElement('summary');
 summary.textContent='Backup and refresh';
 tools.append(summary,...['dccSavedGamesRefresh','dccExportMatchLibrary','dccMatchExportStatus']
  .map(id=>doc.getElementById(id)).filter(Boolean));
 content.querySelector(':scope > p.note')?.remove();
 content.prepend(label,filter);
 content.append(tools);
 select();
}

function mount(){
 organizeArchive(document);
 const get=id=>document.getElementById(id);
 const panel=get('dccR91SoloPanel'), grounds=get('gamesMenu'), tier=get('dccGhostTier');
 if(!panel||!grounds||!tier)return;
 const card=get('dccGhostCard');
 const hero=card.querySelector('.dcc-ghost-hero');
 const back=document.createElement('button');
 back.type='button';
 back.className='btn-secondary';
 back.textContent='Back to The Grounds';
 const practice=document.createElement('a');
 practice.href='./ghost-preview.html';
 practice.textContent='Practice opponents';
 hero.prepend(back,practice);

 const feature=document.createElement('button');
 feature.type='button';
 feature.className='masterpiece-ghost-feature';
 feature.innerHTML='<img alt=""><span><small>Solo competition</small><strong>House Ghost</strong><span>Choose your opponent</span></span>';
 feature.querySelector('img').src=ghostEngraving({tier:'scratch'});
 grounds.querySelector('.game-pick')?.parentElement?.before(feature);
 grounds.style.setProperty('background','#102d21','important');
 const heading=grounds.querySelector('.games-desk-heading h2');
 if(heading)heading.textContent='The Grounds';

 const roster=document.createElement('div');
 roster.className='masterpiece-ghost-roster';
 roster.setAttribute('role','group');
 roster.setAttribute('aria-label','House Ghost opponents');
 const choices=[...tier.options].map(option=>{
  const button=document.createElement('button');
  const portrait=document.createElement('img');
  const name=document.createElement('strong');
  const rank=document.createElement('small');
  button.type='button';
  button.dataset.ghostTier=option.value;
  portrait.src=ghostEngraving({tier:option.value});
  portrait.alt='';
  name.textContent=GHOST_TIER_NAMES[option.value];
  rank.textContent=option.textContent.trim().split('·').at(-1).trim();
  button.append(portrait,name,rank);
  button.addEventListener('click',()=>{
   if(tier.disabled)return;
   tier.value=option.value;
   tier.dispatchEvent(new Event('change',{bubbles:true}));
  });
  roster.append(button);
  return [option.value,button];
 });
 const history=document.createElement('p');
 history.className='masterpiece-rivalry';
 history.setAttribute('aria-live','polite');
 get('dccGhostIdentity').after(history);
 tier.before(roster);
 tier.classList.add('masterpiece-engine-control');
 card.querySelector('label[for="dccGhostTier"]').classList.add('masterpiece-engine-control');
 const sync=()=>{
  for(const [value,button] of choices){
   button.setAttribute('aria-pressed',String(tier.value===value));
   button.disabled=tier.disabled;
  }
  let archive;
  try{archive=JSON.parse(localStorage.getItem('dcc_house_ghost_archive_v1')||'[]');}
  catch{archive=null;}
  const record=ghostRivalries(archive).find(row=>row.tier===tier.value);
  history.textContent=record?`Your completed rivalry · ${record.wins} won · ${record.losses} lost · ${record.halves} halved`:
   Array.isArray(archive)?'No completed matches against this opponent.':'Rivalry history is unavailable.';
 };
 tier.addEventListener('change',sync);
 new MutationObserver(sync).observe(tier,{attributes:true,attributeFilter:['disabled']});
 new MutationObserver(sync).observe(get('dccGhostHistory'),{childList:true});
 sync();

 function open(){
  get('tab-games')?.click();
  document.body.classList.add('masterpiece-ghost-open');
  panel.open=true;
  sync();
  window.scrollTo(0,0);
  back.focus({preventScroll:true});
 }
 function close(){
  document.body.classList.remove('masterpiece-ghost-open');
  get('tab-games')?.click();
  feature.focus();
 }
 feature.addEventListener('click',open);
 back.addEventListener('click',close);
 document.addEventListener('dcc:ghost-destination',open);
 new MutationObserver(()=>{
  if(document.body.dataset.activeTab!=='games')document.body.classList.remove('masterpiece-ghost-open');
 }).observe(document.body,{attributes:true,attributeFilter:['data-active-tab']});
 if(new URLSearchParams(location.search).get('signature')==='ghost')window.addEventListener('load',open,{once:true});
}
if(document.readyState!=='complete')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
