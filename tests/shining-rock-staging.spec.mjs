import {test,expect} from '@playwright/test';
import {readFileSync} from 'node:fs';

const project='dagger-country-club-staging';
const stagingConfig=readFileSync('playtest/firebase-config.js','utf8');
if(!stagingConfig.includes('projectId: "'+project+'"')) throw Error('Explicit staging project required');
const launch='http://127.0.0.1:8766/dagger-caddie/';

test.use({viewport:{width:390,height:844},serviceWorkers:'block',actionTimeout:10000,navigationTimeout:20000});
test('two staging sessions share Shining Rock scores, with a local ticket resolved and settled',async ({page,browser},testInfo)=>{
  test.setTimeout(240000);
  const capture=(locator,name)=>locator.screenshot({path:testInfo.outputPath(name+'.png'),animations:'disabled'});
  const guestContext=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
  const guest=await guestContext.newPage();
  async function prepare(client){
    client.on('dialog',dialog=>dialog.accept());
    await client.route('**/*',route=>{
      const url=new URL(route.request().url());
      if(url.origin==='http://127.0.0.1:8766'){
        if(url.pathname.endsWith('/firebase-config.js'))return route.fulfill({contentType:'text/javascript',body:stagingConfig});
        return route.continue();
      }
      const text=decodeURIComponent(route.request().url()+' '+(route.request().postData()||''));
      if(text.includes('dagger-caddie-money-room'))return route.abort();
      if(['www.gstatic.com','identitytoolkit.googleapis.com','securetoken.googleapis.com'].includes(url.hostname))return route.continue();
      if(url.hostname==='firestore.googleapis.com'&&text.includes(project))return route.continue();
      return route.abort();
    });
    await client.addInitScript(()=>localStorage.setItem('dagger_setup_complete','true'));
    await client.goto(launch);
    await client.locator('#dcc-starter-query').fill('Shining Rock');
    await client.locator('#dcc-starter-search').click();
    await client.locator('#dcc-starter-results button').filter({hasText:'The Rock'}).click();
    await client.getByRole('group',{name:'Your tees'}).getByRole('button',{name:'Gold · 6728 yards',exact:true}).click();
    await client.locator('#dcc-starter-checkin').click();
    await client.getByRole('navigation',{name:'Dagger Signature navigation'}).getByRole('button',{name:'More',exact:true}).click();
    await client.locator('[data-dcc-go="money"]').click();
    await expect(client.locator('#roomMe')).toBeVisible();
  }
  try{
    await prepare(page);
    await page.evaluate(async () => {
      const {naturalAllHeartGate}=await import('./app/61f9e9de0a/all-heart-journal.js');
      const key='dcc_active_round_course_v1',active=JSON.parse(localStorage.getItem(key));
      const prefix=active.selection.course.providerCourseId+'|'+active.selection.tee.providerTeeId+'|';
      for(let delta=1;delta<=1000;delta++){
        if(!naturalAllHeartGate(prefix+(active.selectedAt+delta),17))continue;
        active.selectedAt+=delta;
        localStorage.setItem(key,JSON.stringify(active));
        return;
      }
      throw Error('Could not qualify the staging test draw');
    });
    await page.locator('#roomMe').fill('QA Rock Host');
    await page.locator('#roomPlayers').fill('QA Rock Guest');
    await page.locator('#roomFormat').selectOption('hole');
    await page.locator('#roomStake').fill('1');
    await page.locator('#roomCreate').click();
    await expect(page.locator('#roomStatus')).toContainText(/LIVE|Could not/, {timeout:45000});
    await expect(page.locator('#roomStatus')).toContainText('LIVE');
    const code=await page.locator('#roomCode').inputValue();
    expect(code).toMatch(/^[a-f0-9]{32}:[a-f0-9]{16}$/);
    await expect(page.locator('#roomHostQrCanvas')).toBeVisible();
    await expect(page.locator('#roomHostQr input')).toHaveValue(code);
    await prepare(guest);
    await guest.getByRole('button',{name:'Join a match',exact:true}).click();
    await guest.locator('#roomMe').fill('QA Rock Guest');
    await guest.locator('#roomCode').fill(code);
    await guest.locator('#roomJoin').click();
    await expect(guest.locator('#roomStatus')).toContainText(/LIVE|failed|denied|Could not/i,{timeout:45000});
    await expect(guest.locator('#roomStatus')).toContainText('LIVE');
    await expect(guest.locator('#roomWho')).toContainText('Shining Rock');
    await expect(guest.locator('#roomEditor')).toBeHidden();
    await expect(guest.locator('.sr-roster')).toContainText('You · joined');
    await expect(guest.locator('#roomHostQr')).toHaveCount(0);
    await page.getByRole('button',{name:'Confirm QA Rock Guest has joined on their phone'}).click();
    await expect(page.locator('#roomHostQrCanvas')).toBeHidden();
    await expect(page.locator('.sr-roster')).toContainText('Host confirmed');
    await page.locator('.sr-wagers').getByRole('button',{name:'Open Ticket Window'}).click();
    await expect(page.locator('#dccPropMe')).toHaveValue('QA Rock Host');
    await expect(page.locator('#dccPropOther')).toHaveValue('QA Rock Guest');
    await expect(page.locator('#dccSimpleLedger .competition-links')).toBeHidden();
    await page.getByRole('button',{name:'Return to Money Room',exact:true}).click();
    await expect(page.locator('#roomScoreSection')).toBeVisible();
    await page.evaluate(async () => {
      const {startSoloCard,setSoloHole,saveSoloScore}=await import('./app/61f9e9de0a/solo-scorecard.js?v=premium-paper-9');
      startSoloCard(localStorage);
      setSoloHole(localStorage,1);
      saveSoloScore(localStorage,4);
      setSoloHole(localStorage,17);
    });
    await page.locator('body > .signature-dock').getByRole('button',{name:'Clubhouse',exact:true}).click();
    await page.locator('#dccHomeScorecard').click();
    const dare=page.getByRole('region',{name:'All Heart Moment',exact:true});
    await dare.getByRole('button',{name:'Open Ticket Window'}).click();
    await expect(page.locator('#dccPropFormWrap')).toBeVisible();
    await expect(page.locator('#dccPropHole')).toHaveValue('17');
    await expect(page.locator('#dccPropStake')).toHaveValue('');
    expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('dcc_side_bets_local_r66_v1')||'[]'))).toEqual([]);
    const proposition='QA Rock Guest wins the Shining Rock match';
    await page.locator('#dccPropText').fill(proposition);
    await page.locator('#dccPropMe').fill('QA Rock Host');
    await page.locator('#dccPropOther').fill('QA Rock Guest');
    await page.locator('#dccPropStake').fill('1');
    await page.locator('#dccPropSide').selectOption('yes');
    await expect(page.locator('#stw-profit')).toHaveText('$1.00');
    await page.locator('#dccPropForm button[type=submit]').click();
    const ticket=page.locator('#dccPropList article').filter({hasText:proposition});
    await expect(ticket).toContainText('OPEN');
    await capture(ticket,'01-open-local-ticket');
    expect(await guest.evaluate(()=>JSON.parse(localStorage.getItem('dcc_side_bets_local_r66_v1')||'[]'))).toEqual([]);
    await page.locator('#dccSimpleLedger [data-competition=room]').click();
    async function saveHole(hole,a,b){
      await page.locator('#roomHole').selectOption(String(hole));
      const inputs=page.locator('#roomScoreRows input');
      await inputs.nth(0).fill(String(a));await inputs.nth(1).fill(String(b));
      await page.locator('#roomSaveHole').click();
      await expect(page.locator('#roomLedgerBody tr').nth(hole-1).locator('td').nth(1)).toHaveText(String(a));
      await expect(page.locator('#roomLedgerBody tr').nth(hole-1).locator('td').nth(2)).toHaveText(String(b));
    }
    await page.locator('#roomHole').selectOption('1');
    await expect(page.locator('#roomScoreRows input').first()).toHaveValue('4');
    await saveHole(1,4,5);
    await expect(guest.locator('#roomStandings')).toContainText('QA Rock Host: +$1.00');
    await saveHole(1,6,5);
    await expect(guest.locator('#roomStandings')).toContainText('QA Rock Host: −$1.00');
    await capture(guest.locator('#roomStandings'),'02-live-room-standings');
    await page.context().setOffline(true);
    try{
      await expect(page.locator('#roomStatus')).toContainText(/offline|scoring is locked/i);
      await expect(page.locator('#roomSaveHole')).toBeDisabled();
      await expect(page.locator('.sr-settle')).toBeHidden();
      await capture(page.locator('#roomStatus'),'07-offline-room-lock');
      await expect(guest.locator('#roomStandings')).toContainText('QA Rock Host: −$1.00');
    }finally{await page.context().setOffline(false);}
    await expect(page.locator('#roomStatus')).toContainText('LIVE',{timeout:45000});
    await expect(page.locator('#roomSaveHole')).toBeEnabled();

    await page.reload();await guest.reload();
    // Successful recovery navigates to the room. Clicking either navigation
    // control here races that transition and can lose the element mid-click.
    for(const client of [page, guest]){
      const status=client.locator('#roomStatus');
      await expect(status).toContainText('LIVE',{timeout:45000});
      await expect(status).toBeVisible();
    }
    await expect(guest.locator('#roomStandings')).toContainText('QA Rock Host: −$1.00');
    for(let hole=2;hole<=18;hole++) await saveHole(hole,4,4);
    await expect(guest.locator('#roomStandings')).toContainText('18 holes scored',{timeout:30000});
    await page.locator('#roomFinish').click();
    await expect(page.locator('#roomFinalStatus')).toHaveText('OFFICIAL FINAL RESULT');
    await expect(guest.locator('#roomFinalStatus')).toHaveText('OFFICIAL FINAL RESULT');
    await expect(guest.locator('#roomFinalPayouts')).toContainText('QA Rock Host−$1.00');
    await expect(guest.locator('#roomFinalPayouts')).toContainText('QA Rock Guest+$1.00');
    await capture(guest.locator('#roomFinalPayouts'),'03-final-room-payouts');
    for(const client of [page,guest]){
      await client.reload();
      const localResults=()=>client.evaluate(id=>{
        const archives=JSON.parse(localStorage.getItem('dagger_room_archives')||'[]');
        return archives.filter(record=>record.roomId===id);
      },code.split(':')[0]);
      await expect.poll(async()=>(await localResults()).length,{timeout:30000}).toBe(1);
      const [record]=await localResults();
      expect(record.payouts).toEqual([-1,1]);
      expect(record.round.selection.course.providerCourseId).toBe('shining-rock-northbridge-ma');
      expect(record.roundIdentity).toBe(record.round.selection.course.providerCourseId+'|gold|'+record.round.selectedAt);
      expect(record).not.toHaveProperty('paid');
    }
    await page.getByRole('navigation',{name:'Dagger Signature navigation'}).getByRole('button',{name:'More',exact:true}).click();
    await page.locator('[data-dcc-go="ticket"]').click();
    await page.getByRole('button',{name:'My Tickets',exact:true}).click();
    await ticket.locator('[data-result=yes]').click();
    await expect(ticket).toContainText('QA Rock Guest owes QA Rock Host $1.00');
    await expect(ticket).toContainText('UNSETTLED');
    await capture(ticket,'04-resolved-local-ticket');
    await page.locator('#dccSimpleLedger [data-competition=ledger]').click();
    const payment=page.locator('#dccPropSettlementList article').filter({hasText:proposition});
    await payment.locator('[data-paid="1"]').click();
    await expect(payment).toContainText('marked paid');
    await capture(payment,'05-ledger-ticket-settlement');
    await page.locator('#dccSimpleLedger [data-competition=grounds]').click();
    await page.locator('#gamesMenu [data-game=bingo]').click();
    await page.locator('#gP1').fill('QA Rock Host');
    await page.locator('#gP2').fill('QA Rock Guest');
    await page.locator('#gStart').click();
    await page.locator('#gBingo').selectOption({label:'QA Rock Host'});
    await page.locator('#gSave').click();
    await expect(page.locator('#gHole')).toHaveText('2');
    await expect(page.locator('#bbbLiveStandings')).toContainText('QA Rock Host');
    await capture(page.locator('#bbbLiveStandings'),'06-games-bingo-standings');
    await page.reload();
    await expect.poll(()=>page.evaluate(text=>{
      const tickets=JSON.parse(localStorage.getItem('dcc_side_bets_local_r66_v1')||'[]');
      return tickets.find(ticket=>ticket.text===text)?.settled;
    },proposition)).toBe(true);
  }finally{await guestContext.close();}
});
