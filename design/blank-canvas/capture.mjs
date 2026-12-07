import {chromium,webkit} from 'playwright';
import assert from 'node:assert/strict';
let browser;
try {
for(const [engine,type] of Object.entries({chromium,webkit})) {
browser=await type.launch();
for(const width of [375,390,430]) {
 const page=await browser.newPage({viewport:{width,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 for(const concept of ['performance','luxury','wildcard']){
  await page.goto('http://127.0.0.1:8787/design/blank-canvas/?concept='+concept);
  await page.locator('[data-screen-name=home]').waitFor({timeout:4000});
  for(const screen of ['home','round','trip']){
   if(screen==='round') await page.getByRole('button',{name:'Resume round'}).tap();
   if(screen==='trip') await page.getByRole('navigation').getByRole('button',{name:'Invitational'}).tap();
   assert.equal(await page.locator('main').getAttribute('data-screen-name'),screen);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth===window.innerWidth));
   await page.locator("img").evaluateAll(images=>Promise.all(images.map(image=>image.decode())));
   assert.equal(await page.locator('img').evaluateAll(images=>images.filter(i=>i.complete&&i.naturalWidth>0).length),await page.locator('img').count());
   if(width===390) await page.screenshot({path:'blank-canvas-screens/'+engine+'-'+concept+'-'+screen+'.png',fullPage:true});
   if(screen==='round'){
    await page.getByRole('button',{name:'4',exact:true}).tap();
    assert.equal(await page.getByRole('button',{name:'4',exact:true}).getAttribute('aria-pressed'),'true');
    await page.getByRole('button',{name:'Next hole'}).tap();
    assert.ok(await page.getByText('Hole 2 / 18').isVisible());
    await page.getByRole('button',{name:'Previous hole'}).tap();
    assert.equal(await page.getByRole('button',{name:'4',exact:true}).getAttribute('aria-pressed'),'true');
   }
   if(screen==='trip'){
    const prior=await page.locator('.days').innerText();
    await page.getByRole('button',{name:'Longer tees'}).tap();
    assert.notEqual(await page.locator('.days').innerText(),prior);
   }
  }
 }
 assert.deepEqual(errors,[]);
 await page.close();
 console.log('Passed all three layouts at '+width+' CSS px');
}
await browser.close();
}
} finally {await browser?.close();}
