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
