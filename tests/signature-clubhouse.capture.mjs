import {chromium,webkit} from 'playwright';
import assert from 'node:assert/strict';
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
  await desk.locator('#dcc-starter-tees').selectOption({label:'Gold · 6728 yards'});
  await desk.locator('#dcc-starter-checkin').click();
  await dock.getByRole('button',{name:'Play',exact:true}).tap();
  await page.getByRole('button',{name:'Pencil 4 strokes for hole 1'}).tap();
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
    document.getElementById('dccR106Handicap').textContent='HCP 9.1';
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
   await page.screenshot({path:engine+'-clubhouse-'+width+'-stats-fixture.png'});
   await page.evaluate(()=>{
    localStorage.removeItem('dcc_trip_championship_v1');
    localStorage.removeItem('dcc_house_ghost_archive_v1');
   });
  }
  await dock.getByRole('button',{name:'Invitational'}).tap();
  await page.getByRole('dialog',{name:'The Invitational'}).waitFor();
  await page.locator('#dcc-trip-close').tap();
  await dock.getByRole('button',{name:'More'}).tap();
  assert.ok(await page.getByRole('button',{name:'Ticket Window'}).isVisible());
  await dock.getByRole('link',{name:'Lab',exact:true}).tap();
  await page.getByRole('heading',{name:'Performance Lab'}).waitFor();
  if(width===390||width===430)await page.screenshot({path:engine+'-clubhouse-'+width+'-lab-entry.png'});
  await dock.getByRole('link',{name:'Clubhouse'}).tap();
  await page.getByRole('button',{name:'Resume round'}).waitFor();
  assert.deepEqual(errors,[]);
  console.log(engine,width,'passed branding, dock, tee check-in, scoring, resume, Invitational and Lab');
  await page.close();
 }
}finally{await browser.close();}
