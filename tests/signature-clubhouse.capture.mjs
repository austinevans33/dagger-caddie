import {chromium,webkit} from 'playwright';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const browser=await (process.argv[2]==='webkit'?webkit:chromium).launch();
const engine=browser.browserType().name();
const base=process.env.SIGNATURE_BASE_URL??'http://127.0.0.1:8794/';
try {
 for(const [width,height] of [[320,740],[390,844],[430,932],[768,1024]]){
  const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:2});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.route('**/*',route=>route.request().url().startsWith(base)?route.continue():route.abort());
  await page.addInitScript(()=>{localStorage.setItem('dagger_setup_complete','true');sessionStorage.setItem('dcc_starter_skipped_session_v1','1');});
  await page.goto(base);
  const dock=page.getByRole('navigation',{name:'Dagger Signature navigation'});
  await dock.waitFor();
  assert.equal(await dock.locator('a,button').count(),5);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.locator('#dccClubhouseHome').evaluate(async home=>{
   await document.fonts.ready;
   const surfaces=['.signature-hero','.signature-resume','.signature-trip .signature-art','.signature-rival .signature-art'];
   for(const selector of surfaces){
    const surface=home.querySelector(selector);
    const url=getComputedStyle(surface).backgroundImage.match(/url\("([^"]+)"\)/)?.[1];
    if(!url)throw Error(selector+' is missing approved artwork');
    const image=new Image();
    image.src=url;
    await image.decode();
   }
  });
  const check=async id=>assert.ok(await page.locator(id).evaluate(async i=>{await i.decode();return i.naturalWidth>0&&Math.abs(i.naturalWidth/i.naturalHeight-i.width/i.height)<.04;}));
  await check('.mast .dcc-r62-approved-logo');
  await check('.mast .signature-seal');
  if(width===390||width===430)await page.screenshot({path:engine+'-clubhouse-'+width+'-empty.png'});
  await page.getByRole('button',{name:'Play Golf'}).tap();
  const desk=page.locator('#dcc-starter-dialog');
  await desk.waitFor();
  await desk.locator('#dcc-starter-query').fill('Shining Rock');
  await desk.locator('#dcc-starter-search').click();
  await desk.locator('#dcc-starter-results button').filter({hasText:'The Rock'}).click();
  await desk.getByRole('group',{name:'Your tees'}).getByRole('button',{name:'Gold · 6728 yards',exact:true}).click();
  await desk.locator('#dcc-starter-checkin').click();
  await dock.getByRole('button',{name:'Play',exact:true}).tap();
  await page.getByRole('button',{name:'Outdoor Round',exact:true}).tap();
  const live=page.getByRole('dialog',{name:'Dagger Country Club scorecard'});
  await live.locator('.slr-hero').evaluate(async header=>{
   const image=new Image();
   image.src=getComputedStyle(header).backgroundImage.match(/url\("([^"]+)"\)/)[1];
   await image.decode();
   await Promise.all([...header.querySelectorAll('img')].map(el=>el.decode()));
  });
  assert.equal(await live.locator('#slr-distance-label').textContent(),'Verified tee yards');
  assert.equal(await live.locator('#slr-middle').textContent(),'—');
  assert.ok(await live.locator('#dcc-solo-scorecard').evaluate(el=>el.scrollWidth<=el.clientWidth));
  if(width===390||width===430){
   await page.evaluate(()=>{
    localStorage.setItem('dagger_profile',JSON.stringify([{name:'7 Iron',carry:172}]));
    localStorage.setItem('dagger_shot_log',JSON.stringify([167,170,172,174,178].map((carryYards,i)=>({
     club:'7 Iron',measurement:{source:'launch-monitor',carryYards,lateralYards:i*4-8}
    }))));
    const round=JSON.parse(localStorage.getItem('dcc_active_round_course_v1'));
    document.dispatchEvent(new CustomEvent('dcc:round-environment',{detail:{...round,holes:[],weatherState:'model-current',
     weather:{source:'open-meteo-model',observedAt:Date.now(),temperatureF:68,windMph:8,windDegrees:270}}}));
   });
   await live.getByRole('button',{name:'Targets',exact:true}).tap();
   await live.getByLabel('Actual remaining yards to your target').fill('172');
   await live.getByLabel('Target',{exact:true}).selectOption('middle');
   await live.getByRole('button',{name:'Set target',exact:true}).tap();
   assert.equal(await live.locator('#dccPerformanceYards').textContent(),'172');
   assert.equal(await live.locator('#slr-club').textContent(),'7 Iron');
   assert.equal(await live.locator('#slr-scatter circle').count(),5);
   assert.equal(await live.locator('#slr-wind').textContent(),'8 mph from W');
   await live.getByRole('button',{name:'Increase score'}).tap();
   assert.equal(await live.locator('#slr-draft').textContent(),'4');
   await live.locator('#dcc-solo-scorecard').evaluate(el=>el.scrollTo(0,0));
   await page.screenshot({path:engine+'-clubhouse-live-round-'+width+'.png'});
   const outdoor=live.getByRole('button',{name:'Outdoor high contrast'});
   await outdoor.tap();
   assert.equal(await outdoor.getAttribute('aria-pressed'),'true');
   await live.locator('#dcc-solo-scorecard').evaluate(el=>el.scrollTo(0,0));
   await page.screenshot({path:engine+'-clubhouse-live-round-'+width+'-outdoor.png'});
   await live.getByRole('button',{name:'Save & next ›'}).tap();
   assert.equal(await live.locator('#slr-distance-label').textContent(),'Verified tee yards');
  }else{
   await page.getByRole('button',{name:'Pencil 4 strokes for hole 1'}).tap();
  }
  await page.locator('#dcc-paper-dialog .dcc-paper-close').tap();
  await page.reload();
  await page.getByRole('button',{name:'Resume round'}).waitFor();
  assert.match(await page.locator('#dccHomeScoreStatus').textContent(),/Hole 2.*1\/18/);
  if(width===390||width===430) {
   await page.screenshot({path:engine+'-clubhouse-'+width+'.png'});
   await page.evaluate(()=>{
    localStorage.setItem('dcc_solo_round_archive_v1',JSON.stringify([
     {identity:'visual-test-round-a',card:{length:18,scores:Array(18).fill(4)}},
     {identity:'visual-test-round-b',card:{length:18,scores:[6,...Array(17).fill(4)]}}
    ]));
    let confirmed=document.getElementById('golferHandicap');
    if(!confirmed){
     confirmed=document.createElement('input');
     confirmed.id='golferHandicap';confirmed.hidden=true;
     document.body.append(confirmed);
    }
    confirmed.dataset.savedHandicap='9.1';
    document.dispatchEvent(new Event('dcc:handicap-updated'));
    document.getElementById('dccR60MemberHeader').textContent='MEMBER PROFILE · Sample Golfer';
    localStorage.setItem('dcc_trip_championship_v1',JSON.stringify({version:1,trips:[
     {id:'visual-test-trip',name:'Cup De Diesel Nips',rounds:[{date:'2099-04-10',course:'Pinehurst'}]}
    ]}));
    const played=JSON.stringify({selection:{course:{provider:'founders',providerCourseId:'shining-rock-northbridge-ma',name:'Shining Rock'}}});
    localStorage.setItem('dcc_house_ghost_archive_v1',JSON.stringify([
     {id:'visual-test-ghost',tier:'scratch',holesPlanned:9,course:played,holes:Array.from({length:5},()=>({player:4,ghost:5}))}
    ]));
    document.dispatchEvent(new CustomEvent('dcc:solo-hole-change'));
   });
   await page.locator('#signatureWelcome').filter({hasText:'Sample Golfer.'}).waitFor();
   assert.equal(await page.locator('#signatureRecent').textContent(),'73.0');
   assert.equal(await page.locator('#signatureBest').textContent(),'72');
   assert.equal(await page.locator('#dccPerformanceIndex strong').textContent(),'9.1');
   assert.equal(await page.locator('#dccHomeUpcoming').textContent(),'Cup De Diesel Nips');
   assert.equal(await page.locator('#signatureRecord').textContent(),'1W – 0L – 0H');
   assert.equal(await page.locator('#signatureOpponent').textContent(),'The Undertaker');
   assert.match(await page.locator('.signature-rival .signature-art').evaluate(art=>getComputedStyle(art).backgroundImage),/ghost-art\/professional\.webp/);
   await page.screenshot({path:engine+'-clubhouse-'+width+'-stats-fixture.png'});
   await page.evaluate(()=>{
    localStorage.removeItem('dcc_trip_championship_v1');
    localStorage.removeItem('dcc_house_ghost_archive_v1');
   });
  }
  assert.equal(await dock.getByRole('link',{name:'The Tour',exact:true}).getAttribute('href'),'./tour.html');
  await dock.getByRole('button',{name:'More',exact:true}).tap();
  await page.getByRole('dialog',{name:'Club Services'}).getByRole('button',{name:'The Invitational',exact:true}).tap();
  await page.getByRole('dialog',{name:'The Invitational'}).waitFor();
  await page.locator('#dcc-trip-close').tap();
  await dock.getByRole('button',{name:'More'}).tap();
  assert.ok(await page.getByRole('button',{name:'Ticket Window'}).isVisible());
  await page.getByRole('button',{name:'Close Club Services'}).tap();
  await dock.getByRole('link',{name:'Lab',exact:true}).tap();
  await page.getByRole('heading',{name:'The Lab'}).waitFor();
  if(width===390||width===430)await page.screenshot({path:engine+'-clubhouse-'+width+'-lab-entry.png'});
  await dock.getByRole('link',{name:'Clubhouse'}).tap();
  await page.getByRole('button',{name:'Resume round'}).waitFor();
  assert.deepEqual(errors,[]);
  console.log(engine,width,'passed branding, dock, tee check-in, scoring, resume, Invitational and Lab');
  await page.close();
 }
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 let saved={handicapIndex:9.1,clubs:[{name:'7 Iron',carry:172}],memories:['Preserve me']};
 let mode='offline';
 let confirmWrite;
 await page.exposeFunction('qaGolferCloud',async (operation,fields)=>{
  if(operation==='read')return saved;
  if(operation==='mode')return mode;
  if(operation==='write'){
   if(mode==='hold')await new Promise(resolve=>{confirmWrite=resolve;});
   saved={...saved,...fields};
  }
 });
 const sdk=`
  const auth={currentUser:{uid:'qa-golfer',isAnonymous:false}};
  const snapshot=async()=>{
   const data=await window.qaGolferCloud('read');
   return {metadata:{hasPendingWrites:false},exists:()=>!!data,data:()=>data};
  };
  export const getApps=()=>[];
  export const initializeApp=()=>({});
  export const getAuth=()=>auth;
  export const onAuthStateChanged=(_,observe)=>{
   window.qaSignOut=()=>{auth.currentUser=null;observe(null);};
   observe(auth.currentUser);
  };
  export const getFirestore=()=>({});
  export const doc=(_,collection,uid)=>{
   if(collection!=='golfers'||uid!=='qa-golfer')throw Error('Incorrect profile route');
   return uid;
  };
  export const getDoc=snapshot;
  export const serverTimestamp=()=>null;
  export async function runTransaction(_,run){
   const mode=await window.qaGolferCloud('mode');
   if(mode==='offline')throw Error('No connection to Firestore');
   const transaction={
    get:()=>mode==='timeout'?new Promise(()=>{}):snapshot(),
    update:(_,fields)=>{transaction.fields=fields;},
    set:(_,fields)=>{transaction.fields=fields;}
   };
   await run(transaction);
   await window.qaGolferCloud('write',transaction.fields);
  }
 `;
 const profile=readFileSync('app/61f9e9de0a/golfer-profile.js','utf8')
  .replace(/https:\/\/www\.gstatic\.com\/firebasejs\/11\.10\.0\/firebase-[a-z]+\.js/g,'./qa-golfer-sdk.js');
 await page.route('**/*',route=>{
  const url=route.request().url();
  if(!url.startsWith(base))return route.abort();
  if(url.endsWith('/qa-golfer-sdk.js'))return route.fulfill({contentType:'text/javascript',body:sdk});
  if(url.endsWith('/golfer-profile.js'))return route.fulfill({contentType:'text/javascript',body:profile});
  return route.continue();
 });
 await page.addInitScript(()=>{
  localStorage.setItem('dagger_setup_complete','true');
  sessionStorage.setItem('dcc_starter_skipped_session_v1','1');
 });
 await page.goto(base);
 const open=page.getByRole('button',{name:'Edit Handicap Index'});
 const index=open.locator('strong');
 const dialog=page.getByRole('dialog',{name:'Edit Handicap Index'});
 const save=dialog.getByRole('button',{name:'Save Handicap',exact:true});
 await index.filter({hasText:'9.1'}).waitFor();
 await open.tap();
 await dialog.getByLabel('Your index').fill('8.6');
 await save.tap();
 await dialog.getByRole('status').filter({hasText:'No connection to Firestore'}).waitFor();
 assert.equal(saved.handicapIndex,9.1);
 assert.ok(await save.isEnabled());
 mode='timeout';
 await save.tap();
 await dialog.getByRole('status').filter({hasText:'Saving to Golfer Memory'}).waitFor();
 await dialog.getByRole('status').filter({hasText:'Could not confirm the save'}).waitFor({timeout:20000});
 assert.equal(saved.handicapIndex,9.1);
 mode='hold';
 await save.tap();
 for(let i=0;!confirmWrite&&i<100;i++)await page.waitForTimeout(25);
 assert.equal(typeof confirmWrite,'function');
 assert.equal(await index.textContent(),'9.1');
 assert.equal(saved.handicapIndex,9.1);
 assert.ok(await save.isDisabled());
 confirmWrite();
 await dialog.waitFor({state:'hidden'});
 assert.equal(await index.textContent(),'8.6');
 assert.equal(saved.handicapIndex,8.6);
 assert.deepEqual(saved.clubs,[{name:'7 Iron',carry:172}]);
 assert.deepEqual(saved.memories,['Preserve me']);
 await page.reload();
 await index.filter({hasText:'8.6'}).waitFor();
 await page.evaluate(()=>window.qaSignOut());
 assert.equal(await index.textContent(),'—');
 await open.tap();
 await save.tap();
 await dialog.getByRole('status').filter({hasText:'Sign in to your permanent Golfer Account'}).waitFor();
 assert.equal(saved.handicapIndex,8.6);
 console.log(engine,'passed handicap confirmation, reload, offline and timeout retry, account change and field preservation');
 await page.close();
}finally{await browser.close();}
