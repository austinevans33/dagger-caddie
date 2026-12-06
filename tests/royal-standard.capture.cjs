const {chromium,webkit}=require('playwright');
const {execFileSync}=require('node:child_process');
const baseline=execFileSync('git',['show','origin/main:royal-standard.css']);
(async()=>{
for(const engine of [chromium,webkit]){
 const browser=await engine.launch({});
 for(const width of [375,430])for(const variant of ['before','after']){
  const page=await browser.newPage({viewport:{width,height:844}});
  await page.route('**/*',r=>{const url=new URL(r.request().url()); if(url.port==='8791'&&variant==='before'&&url.pathname.endsWith('royal-standard.css'))return r.fulfill({contentType:'text/css',body:baseline}); return url.hostname==='www.gstatic.com'||url.port==='8791'?r.continue():r.abort();});
  await page.addInitScript(()=>localStorage.setItem('dagger_setup_complete','true'));
  await page.goto('http://127.0.0.1:8791/dagger-caddie/');
  const capture=async(name,locator)=>{
   await locator.waitFor({state:'visible'});
   if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth))throw Error(name+' horizontal overflow');
   await page.screenshot({path:'royal-screens/'+engine.name()+'-'+width+'-'+variant+'-'+name+'.png'});
  };
  const desk=page.locator('#dcc-starter-dialog');
  await desk.waitFor({state:'visible'});
  await desk.locator('#dcc-starter-query').fill('Shining Rock');
  await desk.locator('#dcc-starter-search').click();
  await desk.locator('#dcc-starter-results button').filter({hasText:'The Rock'}).click();
  await desk.locator('#dcc-starter-tees').selectOption({label:'Gold · 6728 yards'});
  await capture('starters-desk',desk);
  await desk.locator('#dcc-starter-checkin').click();
  await page.locator('#tab-play').click();
  await capture('clubhouse',page.locator('.dcc-home-header'));
  await page.locator('#dccHomeScorecard').click();
  await capture('scorecard',page.locator('.dcc-paper-close'));
  await page.close();
 }
 await browser.close();
 console.log(engine.name()+' checked all three surfaces');
}
})().catch(e=>{console.error(e);process.exit(1)});
