const {chromium,webkit}=require('playwright');
const {execFileSync}=require('node:child_process');
const baseline=new Map(['index.html','royal-standard.css','app/61f9e9de0a/clubhouse-home.js','app/61f9e9de0a/signature-system.js','app/61f9e9de0a/signature-system.css','app/61f9e9de0a/signature-clubhouse.css','app/61f9e9de0a/trip-championship-ui.js','app/61f9e9de0a/solo-scorecard-ui.js','app/61f9e9de0a/signature-live-round.js','app/61f9e9de0a/signature-live-round.css'].map(path=>[
 '/dagger-caddie/'+path,execFileSync('git',['show','origin/main:'+path])]));
(async()=>{
for(const engine of [chromium,webkit]){
 const browser=await engine.launch({});
 for(const width of [375,430])for(const variant of ['before','after']){
  const page=await browser.newPage({viewport:{width,height:844}});
  await page.route('**/*',r=>{
   const url=new URL(r.request().url());
   const path=url.pathname==='/dagger-caddie/'?'/dagger-caddie/index.html':url.pathname;
   if(url.port==='8791'&&variant==='before'&&baseline.has(path)){
    const contentType=path.endsWith('.html')?'text/html':path.endsWith('.css')?'text/css':'text/javascript';
    return r.fulfill({contentType,body:baseline.get(path)});
   }
   return url.hostname==='www.gstatic.com'||url.port==='8791'?r.continue():r.abort();
  });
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
  await desk.getByRole('group',{name:'Your tees'}).getByRole('button',{name:'Gold · 6728 yards',exact:true}).click();
  await capture('starters-desk',desk);
  await desk.locator('#dcc-starter-checkin').click();
  await page.reload();
  await capture('clubhouse',page.locator('#dccClubhouseHome .dcc-home-header, #dccClubhouseHome .signature-hero'));
  await page.locator('#dccHomeScorecard').click();
  await capture('scorecard',page.locator('.dcc-paper-close'));
  await page.close();
 }
 await browser.close();
 console.log(engine.name()+' checked all three surfaces');
}
})().catch(e=>{console.error(e);process.exit(1)});
