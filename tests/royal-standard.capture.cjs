const {chromium,webkit}=require('playwright');
(async()=>{
for(const engine of [chromium,webkit]){
 const browser=await engine.launch({});
 for(const variant of ['before','after']){
  const page=await browser.newPage({viewport:{width:390,height:844}});
  await page.route('**/*',r=>r.request().url().startsWith('http://127.0.0.1:8791')&&(variant==='after'||!r.request().url().endsWith('royal-standard.css'))?r.continue():r.abort());
  await page.addInitScript(()=>localStorage.setItem('dagger_setup_complete','true'));
  await page.goto('http://127.0.0.1:8791/');
  const capture=async(name,locator)=>{
   await locator.waitFor({state:'visible'});
   if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth))throw Error(name+' horizontal overflow');
   await page.screenshot({path:'royal-screens/'+engine.name()+'-'+variant+'-'+name+'.png'});
  };
  await capture('clubhouse',page.locator('.dcc-home-header'));
  await page.locator('#dcc-starter-open').click();
  await capture('starters-desk',page.locator('#dcc-starter-dialog'));
  await page.keyboard.press('Escape');
  await page.locator('#dccHomeScorecard').click();
  await capture('scorecard',page.locator('.dcc-paper-close'));
  await page.close();
 }
 await browser.close();
 console.log(engine.name()+' checked all three surfaces');
}
})().catch(e=>{console.error(e);process.exit(1)});
