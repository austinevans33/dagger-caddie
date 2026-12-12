import {chromium,webkit} from 'playwright';
import assert from 'node:assert/strict';
const base=process.env.VANGUARD_BASE_URL??'http://127.0.0.1:8792/';
const browser=await (process.argv[2]==='webkit'?webkit:chromium).launch();
const engine=browser.browserType().name();
try {
 for(const [width,height] of [[320,740],[390,844],[430,932],[768,1024]]){
  const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:2});
  await page.route('**/*',route=>route.request().url().startsWith(base)?route.continue():route.abort());
  await page.addInitScript(()=>{
   if(!localStorage.getItem('dagger_profile'))localStorage.setItem('dagger_profile',JSON.stringify(['5 iron','6 iron','7 iron','8 iron','9 iron'].map(name=>({name}))));
   localStorage.setItem('dagger_setup_complete','true');sessionStorage.setItem('dcc_starter_skipped_session_v1','1');
  });
  await page.goto(base);
  await page.getByRole('link',{name:'Performance Lab'}).tap();
  assert.equal(await page.locator('#count').textContent(),'0');
  const brand = page.locator('.signature-hero-brand img');
  await brand.first().waitFor();
  assert.equal(await brand.count(),2);
  await brand.evaluateAll(images=>Promise.all(images.map(image=>image.decode())));
  if((width===390||width===430)&&process.env.VANGUARD_CAPTURE)await page.screenshot({path:engine+'-lab-'+width+'-empty.png'});
  await page.getByRole('button',{name:'Record shots'}).tap();
  const manual=page.locator('#manual');
  await manual.locator('[name=club]').selectOption('7 iron');
  await manual.locator('[name=carry]').fill('164');
  await manual.locator('[name=lateral]').fill('-3');
  await manual.locator('[name=spin]').fill('6800');
  await manual.locator('[name=launch]').fill('16.4');
  await manual.locator('[name=date]').fill('2026-11-01');
  await manual.locator('[name=equipment]').fill('Test set A');
  await manual.getByRole('button',{name:'Save measurement'}).tap();
  assert.equal(await page.locator('#median').textContent(),'164 yd');
  await page.getByRole('button',{name:'Record shots'}).tap();
  await page.getByText('Import measured CSV',{exact:true}).tap();
  const csv=page.locator('#import');
  const samples=['club,carry_yards,lateral_yards'];
  for(const [name,mid] of [['5 iron',188],['6 iron',176],['7 iron',165],['8 iron',155],['9 iron',145]]){
   for(const [index,diff] of [-9,-6,-4,-2,-1,0,1,2,3,5,7,9].entries())samples.push(name+','+(mid+diff)+','+([9,4,-11,1,3,-2,6,-5,-8,4,-3,8][index]));
  }
  await csv.locator('[name=csv]').fill(samples.join('\n'));
  await csv.locator('[name=kind]').selectOption('simulator');
  await csv.locator('[name=date]').fill('2026-11-02');
  await csv.locator('[name=session]').fill('Simulator fixture');
  await csv.locator('[name=equipment]').fill('Test set B');
  await csv.getByRole('button',{name:'Import measurements'}).tap();
  await page.getByText('Imported 60 measured shots.').waitFor();
  await csv.locator('[name=csv]').fill(samples.join('\n'));
  await csv.getByRole('button',{name:'Import measurements'}).tap();
  await page.getByText('These shots are already in your history.').waitFor();
  await page.locator('#recording').getByRole('button',{name:'Close'}).tap();
  assert.equal(await page.locator('#count').textContent(),'13');
  assert.match(await page.locator('#launch-mean').textContent(),/16.4/);
  if((width===390||width===430)&&process.env.VANGUARD_CAPTURE){
   await page.evaluate(()=>window.scrollTo(0,0));
   await page.screenshot({path:engine+'-lab-'+width+'.png',fullPage:true});
  }
  await page.getByRole('button',{name:'Equipment',exact:true}).tap();
  await page.getByText('Compare equipment',{exact:true}).tap();
  await page.locator('#compare-a').selectOption('Test set A');
  await page.locator('#compare-b').selectOption('Test set B');
  assert.match(await page.locator('#compare-results').innerText(),/Test set A · 164 yd median · 1 shots/);
  assert.match(await page.locator('#compare-results').innerText(),/Test set B · 165.5 yd median · 12 shots/);
  await page.getByRole('button',{name:'Overview',exact:true}).tap();
  await page.getByText('Session and equipment filters',{exact:true}).tap();
  await page.locator('#from').fill('2026-11-02');
  await page.locator('#to').fill('2026-11-02');
  assert.equal(await page.locator('#count').textContent(),'12');
  await page.locator('#from').fill('');
  await page.locator('#to').fill('');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.getByRole('button',{name:'Sessions',exact:true}).tap();
  await page.getByText('Shot history',{exact:true}).tap();
  const row=page.getByRole('button',{name:/164 yd carry.*6800 rpm/});
  await row.tap();
  const editing=page.locator('#edit');
  await editing.locator('[name=carry]').fill('166');
  await editing.locator('[name=marked]').check();
  await editing.locator('[name=excluded]').check();
  await editing.getByRole('button',{name:'Save changes'}).tap();
  const profileCount=()=>page.evaluate(async()=>{
   const {measuredClubProfile}=await import('./measured-shot-dispersion.js');
   return measuredClubProfile(JSON.parse(localStorage.getItem('dagger_shot_log')),'7 iron').count;
  });
  assert.equal(await profileCount(),12);
  await page.getByRole('button',{name:/166 yd carry.*Excluded/}).tap();
  await editing.locator('[name=excluded]').uncheck();
  await editing.getByRole('button',{name:'Save changes'}).tap();
  await page.reload();
  await page.locator('#club').selectOption('7 iron');
  await page.getByText('Session and equipment filters',{exact:true}).tap();
  await page.locator('#sample').selectOption('marked');
  assert.equal(await page.locator('#count').textContent(),'1');
  assert.equal(await page.locator('#median').textContent(),'166 yd');
  const caddy=await page.evaluate(async()=>{
   const {measuredClubProfile}=await import('./measured-shot-dispersion.js');
   return measuredClubProfile(JSON.parse(localStorage.getItem('dagger_shot_log')),'7 iron');
  });
  assert.equal(caddy.count,13);
  await page.getByRole('button',{name:'Sessions',exact:true}).tap();
  await page.getByText('Shot history',{exact:true}).tap();
  await page.getByRole('button',{name:/166 yd carry.*6800 rpm/}).tap();
  page.once('dialog',dialog=>dialog.accept());
  await page.getByRole('button',{name:'Delete shot'}).tap();
  assert.equal(await page.locator('#count').textContent(),'0');
  const restoredBrand = page.locator('.signature-hero-brand img');
  await restoredBrand.first().waitFor();
  assert.equal(await restoredBrand.count(),2);
  await restoredBrand.evaluateAll(images=>Promise.all(images.map(image=>image.decode())));
  if((width===390||width===430)&&process.env.VANGUARD_CAPTURE)await page.screenshot({path:engine+'-lab-'+width+'-empty.png'});
  await page.getByRole('button',{name:'Record shots'}).tap();
  await page.getByText('Import measured CSV',{exact:true}).tap();
  await page.locator('#lab-csv-file').setInputFiles({name:'monitor.csv',mimeType:'text/csv',
   buffer:Buffer.from('Club,Carry Meters,Side Meters,Backspin RPM,Launch Angle Degrees\n7i,150,-3,6350,18.2')});
  await page.getByText('File loaded. Map columns for nonstandard exports.').waitFor();
  await page.getByRole('button',{name:'Map export columns'}).tap();
  for(const [name,value] of [['mapClub','0'],['mapCarry','1'],['mapLateral','2'],['mapSpin','3'],['mapLaunch','4'],['mapUnits','meters']]){
   await page.locator('[name='+name+']').selectOption(value);
  }
  await page.getByRole('button',{name:'Import measurements'}).tap();
  await page.getByText('Imported 1 measured shots.').waitFor();
  await page.locator('#recording').getByRole('button',{name:'Close'}).tap();
  await page.getByRole('button',{name:'Overview',exact:true}).tap();
  await page.locator('#sample').selectOption('all');
  assert.match(await page.locator('#spin').textContent(),/6350 rpm median backspin/);
  assert.match(await page.locator('#launch-mean').textContent(),/18.2/);
  await page.getByRole('button',{name:'Trends',exact:true}).tap();
  await page.getByText(/18.2° mean launch/).waitFor();
  assert.equal(await page.locator('#count').textContent(),'13');
  console.log(engine,width,'passed Clubhouse, manual entry, CSV deduplication, marked filtering, edit persistence, Caddy data and delete');
  await page.close();
 }
} finally {await browser.close();}
