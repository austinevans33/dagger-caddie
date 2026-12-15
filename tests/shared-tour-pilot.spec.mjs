import {test, expect} from '@playwright/test';

const pilot = '/dagger-caddie/shared-tour.html';
const events = [{id:'a'.repeat(64), name:'Founders Championship', state:'open'}];

test.use({baseURL:'http://127.0.0.1:8766', viewport:{width:390,height:844}, serviceWorkers:'block'});

async function authFixture(page, mode) {
 const modules = {
  'firebase-app.js': 'export const getApps = () => []; export const initializeApp = config => config;',
  'firebase-auth.js': `export const getAuth = () => ({});
    export const onAuthStateChanged = (_, listener) => listener(${mode === 'signed-out' ? 'null' : '{uid:"test",isAnonymous:false}'});`,
  'firebase-functions.js': `export const getFunctions = app => app;
    export const httpsCallable = (app, name) => async ({action}) => {
     if (app.projectId !== "dagger-caddie-money-room" || name !== "sharedTourPilot" || action !== "list")
      throw new Error("Unexpected Firebase target");
     if (${mode === 'closed'}) throw Object.assign(new Error("This Dagger account is outside the Shared Tour pilot."), {code:"functions/permission-denied"});
     return {data:{events:${JSON.stringify(events)}}};
    };`
 };
 await page.route('https://www.gstatic.com/firebasejs/11.10.0/*', route => {
  const name = new URL(route.request().url()).pathname.split('/').at(-1);
  return route.fulfill({
   contentType:'application/javascript', headers:{'access-control-allow-origin':'*'},
   body:modules[name] ?? 'export {};'
  });
 });
}

test('closed pilot hides entry and invitations at an iPhone viewport', async ({page}) => {
 await authFixture(page, 'closed');
 await page.goto(pilot + '#event=' + events[0].id + '&invite=' + 'a'.repeat(32));
 await expect(page.getByRole('status').first()).toContainText('outside the Shared Tour pilot');
 await expect(page.getByRole('button',{name:'Join Championship'})).toBeHidden();
 await expect(page.getByText('Start a Championship')).toBeHidden();
});

test('authorized member has a usable direct invitation at narrow widths', async ({page}) => {
 await authFixture(page, 'approved');
 await page.goto(pilot + '#event=' + events[0].id + '&invite=' + 'a'.repeat(32));
 const join = page.getByRole('button',{name:'Join Championship'});
 await expect(join).toBeVisible();
 await expect(page.getByRole('link',{name:events[0].name})).toBeVisible();
 for (const width of [320,390,430]) {
  await page.setViewportSize({width,height:844});
  expect(await join.evaluate(button => button.getBoundingClientRect().height)).toBeGreaterThanOrEqual(44);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
 }
});

test('signed-out member can open the existing Member Account', async ({page}) => {
 await authFixture(page, 'signed-out');
 await page.goto(pilot);
 await expect(page.getByRole('link',{name:'Open Member Account'})).toHaveAttribute('href','./index.html?signature=account');
 await expect(page.getByText('Start a Championship')).toBeHidden();
});

test.describe('expeditionary capture',()=>{
 test.use({serviceWorkers:'allow'});
 async function waitForTourCache(page){
  await page.evaluate(async()=>{
   await navigator.serviceWorker.ready;
   if(!navigator.serviceWorker.controller)await new Promise(resolve=>
    navigator.serviceWorker.addEventListener('controllerchange',resolve,{once:true}));
  });
 }

 test('sign a manual Garmin simulator round offline after loading Tour online',async({page,context})=>{
  await page.goto('/dagger-caddie/tour.html?mode=simulator');
  await waitForTourCache(page);
  await context.setOffline(true);
  await page.reload();
  await page.getByRole('button',{name:'Enter Score'}).click();
  await page.locator('#tour-course').fill('Deployment Course');
  await page.locator('#tour-tee').fill('Blue');
  await page.locator('#tour-total').fill('76');
  await page.locator('#tour-putting').selectOption('auto');
  await page.locator('#tour-mulligans').selectOption('none');
  await page.locator('#tour-platform').selectOption('Home Tee Hero');
  await page.locator('#tour-device').selectOption('garmin-r10');
  await page.locator('#tour-fallback-par').fill('72');
  await page.locator('#tour-form button[type=submit]').click();
  await expect(page.locator('#tour-signed')).toBeVisible();
  await expect(page.locator('#tour-signed-total')).toContainText('76 strokes');
  await page.reload();
  await page.getByText('Saved Simulator Rounds',{exact:true}).click();
  await expect(page.getByRole('button',{name:/Deployment Course · 76/})).toBeVisible();
 });

 test('signed shared offline card survives reload and retains the original sync payload',async({page,context,browserName})=>{
  const id='a'.repeat(64);
  const snapshot={id,name:'Expedition Championship',course:'Fixture Course',tees:'Blue',platform:'E6 Connect',
   compatibleSoftware:true,putting:'auto',mulligans:'none',state:'open',memberId:'owner',revision:0,cards:[],
   membership:[{memberId:'owner',status:'Not Yet Played',rounds:0,name:'Golfer'}],standings:[{rows:[]}],seasonStandings:[],
   windows:[{opensAt:1},{opensAt:1}],serverNow:2};
  const modules={
   'firebase-app.js':'export const getApps=()=>[]; export const initializeApp=app=>app;',
   'firebase-auth.js':'export const getAuth=()=>({}); export const onAuthStateChanged=(_,callback)=>callback({uid:"owner"});',
   'firebase-functions.js':`export const getFunctions=app=>app;
    export const httpsCallable=()=>async body=>{
     const event=${JSON.stringify(snapshot)};
     if(body.action==="submit"){
      if(body.device!=="garmin-r10"||body.platform!=="Awesome Golf"||body.gross!==74||!body.mutationId)throw new Error("Wrong retry payload");
      event.cards=[{round:1,gross:74,date:body.date,platform:body.platform,device:body.device}];
      event.revision=1;
     }
     return {data:event};
    };`
  };
  let blocked=false;
  await page.route('https://www.gstatic.com/firebasejs/11.10.0/*',route=>blocked?route.abort():route.fulfill({
   contentType:'application/javascript',headers:{'access-control-allow-origin':'*'},
   body:modules[new URL(route.request().url()).pathname.split('/').at(-1)]??'export {};'
  }));
  await page.goto(pilot+'?event='+id);
  await expect(page.getByRole('heading',{name:snapshot.name})).toBeVisible();
  await waitForTourCache(page);
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('#shared-status')).toContainText('Offline');
  const scorecard=page.locator('#shared-card');
  await scorecard.getByLabel('Simulator Software').selectOption('Awesome Golf');
  await scorecard.getByLabel('Launch Monitor').selectOption('garmin-r10');
  await scorecard.getByLabel('Gross Score').fill('74');
  await scorecard.getByRole('checkbox').check();
  await scorecard.getByRole('button',{name:'Sign Scorecard'}).click();
  await expect(page.locator('#shared-pending')).toContainText('74 strokes saved on this device');
  await page.reload();
  await expect(page.locator('#shared-pending')).toContainText('74 strokes saved on this device');
  // WebKit uses the real Firebase SDK after a service-worker navigation
  // instead of the routed test SDK. Both engines verify offline persistence.
  if(browserName==='webkit')return;
  blocked=true;
  const reconnect=page.waitForEvent('load');
  await context.setOffline(false);
  await reconnect;
  await expect(page.locator('#shared-status')).toContainText('Offline');
  blocked=false;
  await page.getByRole('button',{name:'Sync Saved Scorecard'}).click();
  await expect(page.locator('#shared-status')).toContainText('Scorecard Signed');
  await expect(page.locator('#shared-pending')).toBeHidden();
 });
});
