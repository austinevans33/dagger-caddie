import {chromium,webkit} from 'playwright';
import assert from 'node:assert/strict';
const base=process.env.VANGUARD_BASE_URL??'http://127.0.0.1:8792/';
const browser=await (process.argv[2]==='webkit'?webkit:chromium).launch();
const engine=browser.browserType().name();
try {
 for(const width of [375,390,430]){
  const page=await browser.newPage({viewport:{width,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});
  await page.route('**/*',route=>route.request().url().startsWith(base)?route.continue():route.abort());
  await page.addInitScript(()=>{
   if(!localStorage.getItem('dagger_profile'))localStorage.setItem('dagger_profile',JSON.stringify(['5 iron','6 iron','7 iron','8 iron','9 iron'].map(name=>({name}))));
   localStorage.setItem('dagger_setup_complete','true');sessionStorage.setItem('dcc_starter_skipped_session_v1','1');
  });
  await page.goto(base);
  await page.getByRole('link',{name:'Performance Lab'}).tap();
  assert.equal(await page.locator('#count').textContent(),'0');
  await page.getByRole('button',{name:'Record shots'}).tap();
  const manual=page.locator('#manual');
  await manual.locator('[name=club]').selectOption('7 iron');
  await manual.locator('[name=carry]').fill('164');
  await manual.locator('[name=lateral]').fill('-3');
  await manual.locator('[name=spin]').fill('6800');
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
  if(width===390&&process.env.VANGUARD_CAPTURE)await page.screenshot({path:engine+'-lab.png'});
  await page.getByText('Compare equipment',{exact:true}).tap();
  await page.locator('#compare-a').selectOption('Test set A');
  await page.locator('#compare-b').selectOption('Test set B');
  assert.match(await page.locator('#compare-results').innerText(),/Test set A · 164 yd median · 1 shots/);
  assert.match(await page.locator('#compare-results').innerText(),/Test set B · 165.5 yd median · 12 shots/);
  await page.getByText('Session and equipment filters',{exact:true}).tap();
  await page.locator('#from').fill('2026-11-02');
  await page.locator('#to').fill('2026-11-02');
  assert.equal(await page.locator('#count').textContent(),'12');
  await page.locator('#from').fill('');
  await page.locator('#to').fill('');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.getByText('Shot history',{exact:true}).tap();
  const row=page.getByRole('button',{name:/164 yd carry.*6800 rpm/});
  await row.tap();
  const editing=page.locator('#edit');
  await editing.locator('[name=carry]').fill('166');
  await editing.locator('[name=marked]').check();
  await editing.getByRole('button',{name:'Save changes'}).tap();
  await page.reload();
  await page.locator('#club').selectOption('7 iron');
  await page.locator('#sample').selectOption('marked');
  assert.equal(await page.locator('#count').textContent(),'1');
  assert.equal(await page.locator('#median').textContent(),'166 yd');
  const caddy=await page.evaluate(async()=>{
   const {measuredClubProfile}=await import('./measured-shot-dispersion.js');
   return measuredClubProfile(JSON.parse(localStorage.getItem('dagger_shot_log')),'7 iron');
  });
  assert.equal(caddy.count,13);
  await page.getByText('Shot history',{exact:true}).tap();
  await page.getByRole('button',{name:/166 yd carry.*6800 rpm/}).tap();
  page.once('dialog',dialog=>dialog.accept());
  await page.getByRole('button',{name:'Delete shot'}).tap();
  assert.equal(await page.locator('#count').textContent(),'0');
  await page.getByRole('button',{name:'Record shots'}).tap();
  await page.getByText('Import measured CSV',{exact:true}).tap();
  await page.locator('#lab-csv-file').setInputFiles({name:'monitor.csv',mimeType:'text/csv',
   buffer:Buffer.from('Club,Carry Meters,Side Meters,Backspin RPM\n7i,150,-3,6350')});
  await page.getByText('File loaded. Map columns for nonstandard exports.').waitFor();
  await page.getByRole('button',{name:'Map export columns'}).tap();
  for(const [name,value] of [['mapClub','0'],['mapCarry','1'],['mapLateral','2'],['mapSpin','3'],['mapUnits','meters']]){
   await page.locator('[name='+name+']').selectOption(value);
  }
  await page.getByRole('button',{name:'Import measurements'}).tap();
  await page.getByText('Imported 1 measured shots.').waitFor();
  await page.locator('#recording').getByRole('button',{name:'Close'}).tap();
  await page.locator('#sample').selectOption('all');
  assert.match(await page.locator('#spin').textContent(),/6350 rpm median backspin/);
  assert.equal(await page.locator('#count').textContent(),'13');
  if(width===390){
   await page.evaluate(()=>{
    const legacyShot=(carry,batch,row)=>({
     club:'7 iron',date:'2026-11-03T12:00:00Z',source:'launch-monitor-import',
     launchMonitorBatch:batch,launchMonitorRow:row,
     measurement:{source:'launch-monitor',carryYards:carry,lateralYards:-2}
    });
    const shots=[legacyShot(165,'1234567890abcdef',0),legacyShot(167,'1234567890abcdef',1),
     legacyShot(150,'abcdef1234567890',0)];
    localStorage.setItem('dagger_shot_log',JSON.stringify(shots));
   });
   await page.reload();
   await page.getByText('Session and equipment filters',{exact:true}).tap();
   const importSession='2026-11-03 · Import 12345678';
   await page.locator('#session').selectOption({label:importSession});
   assert.equal(await page.locator('#count').textContent(),'2');
   await page.getByText('Shot history',{exact:true}).tap();
   await page.getByRole('button',{name:/165 yd carry/}).tap();
   await editing.locator('[name=carry]').fill('166');
   await editing.locator('[name=marked]').check();
   await editing.getByRole('button',{name:'Save changes'}).tap();
   assert.equal(await page.locator('#count').textContent(),'2');
   await page.reload();
   await page.getByText('Session and equipment filters',{exact:true}).tap();
   await page.locator('#session').selectOption({label:importSession});
   await page.locator('#sample').selectOption('marked');
   assert.equal(await page.locator('#count').textContent(),'1');
   assert.equal(await page.locator('#median').textContent(),'166 yd');
  }
  console.log(engine,width,'passed Clubhouse, manual entry, CSV deduplication, marked filtering, edit persistence, Caddy data and delete');
  await page.close();
 }
} finally {await browser.close();}
