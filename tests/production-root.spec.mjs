import {test, expect} from '@playwright/test';

test.describe.configure({mode:'parallel'});

const launch = '/dagger-caddie/';
const runtime = './app/61f9e9de0a/';

test.use({baseURL:'http://127.0.0.1:8766', viewport:{width:390,height:844}, serviceWorkers:'block'});
test.use({actionTimeout:6000,navigationTimeout:12000});
test.beforeEach(async ({page})=>{
  await page.route('**/*', route=>{
    const url=new URL(route.request().url());
    return url.origin==='http://127.0.0.1:8766' || url.hostname==='www.gstatic.com'
      ? route.continue() : route.abort();
  });
});

test('Invitational deep link opens its Signature dialog before course check-in',async ({page})=>{
  await page.addInitScript(()=>localStorage.setItem('dagger_setup_complete','true'));
  await page.goto(launch+'?signature=trip');
  await expect(page.locator('#dcc-trip-championship')).toBeVisible();
  await expect(page.locator('#dcc-starter-dialog')).not.toHaveAttribute('open','');
  await expect(page.locator('link[href*="signature-invitational.css"]')).toBeAttached();
});

test('Club Record reads existing championship and completed scorecard history',async ({page})=>{
  await page.addInitScript(()=>{
    localStorage.setItem('dcc_trip_championship_v1',JSON.stringify({version:1,trips:[
      {name:'Recorded championship',archived:true,format:'gross',champions:['Fixture golfer'],rounds:[{date:'2026-12-01'}]}
    ]}));
    localStorage.setItem('dcc_solo_round_archive_v1',JSON.stringify([
      {identity:'completed',selection:{course:{name:'Fixture course'}},card:{identity:'completed',length:18,scores:Array(18).fill(4)}},
      {identity:'incomplete',selection:{course:{name:'Omit incomplete'}},card:{identity:'incomplete',length:18,scores:[4,...Array(17).fill(null)]}}
    ]));
  });
  await page.goto(launch+'club-record.html');
  await expect(page.locator('#record-metrics')).toContainText('72');
  for(const width of [320,390,430]){
    await page.setViewportSize({width,height:844});
    const fits=await page.locator('.record-tabs a').evaluateAll(tabs=>tabs.every(tab=>tab.scrollWidth<=tab.clientWidth));
    expect(fits).toBe(true);
  }
  await page.getByRole('link',{name:'Championships',exact:true}).click();
  await expect(page.locator('#record-editions')).toContainText('Fixture golfer');
  await page.getByRole('link',{name:'Stats',exact:true}).click();
  await expect(page.locator('#record-rounds')).toContainText('Fixture course');
  await expect(page.locator('#record-rounds')).not.toContainText('Omit incomplete');
  await page.reload();
  await expect(page.locator('#record-rounds')).toContainText('72 gross');
});

test('installed root and manifest entry use the same release and production Firebase',async ({page})=>{
  await page.addInitScript(()=>localStorage.setItem('dagger_setup_complete','true'));
  for(const url of [launch,launch+'index.html']){
    await page.goto(url);
    await expect(page.locator('#dccHomeYardage')).toBeAttached();
    await expect(page.locator('link[rel=manifest]')).toHaveAttribute('href','manifest.json');
    await expect(page.locator('link[rel=apple-touch-icon]')).toHaveAttribute('href','dcc-icon-192.png');
    await expect(page.locator('header img.dcc-r62-approved-logo')).toHaveAttribute('src','dcc-brand-transparent.png');
    const result=await page.evaluate(async prefix=>{
      const {firebaseConfig}=await import(prefix+'firebase-config.js');
      const {invitationFrom}=await import(prefix+'room-session.js');
      const {invitationMatrix}=await import(prefix+'invitation-qr.js');
      const {founderCatalogRecords}=await import(prefix+'founders-verified-scorecards.js');
      const link=new URL(location.href);
      link.searchParams.set('room','0123456789abcdef0123456789abcdef');
      link.searchParams.set('invite','0123456789abcdef');
      return {project:firebaseConfig.projectId,invite:invitationFrom(link.href),
        qr:invitationMatrix(link.href).size,ryder:founderCatalogRecords('Ryder').length};
    },runtime);
    expect(result).toMatchObject({project:'dagger-caddie-money-room',
      invite:{id:'0123456789abcdef0123456789abcdef',code:'0123456789abcdef'},ryder:0});
    expect(result.qr).toBeGreaterThan(20);
  }
});

test('same-origin upgrade and return preserve legacy scores, profile and game storage',async ({page})=>{
  // Seed with the legacy modules shipped at these existing URLs.
  const fixture=launch+'legacy-fixture.html';
  await page.route('**'+fixture, route=>route.fulfill({contentType:'text/html',body:'<!doctype html><title>Legacy fixture</title>'}));
  await page.goto(fixture);
  const preserved=await page.evaluate(async ()=>{
    const {saveActiveRound}=await import('./starters-desk-session.js');
    const {saveSoloScore}=await import('./solo-scorecard.js');
    const {rememberRoom}=await import('./room-recovery.js');
    const selection={course:{provider:'opengolfapi',providerCourseId:'fixture-legacy',name:'Legacy Fixture',region:'NC'},
      tee:{providerTeeId:'white',name:'White',totalYards:6100},holeNumber:1};
    saveActiveRound(localStorage,selection,123456);
    saveSoloScore(localStorage,4);
    rememberRoom(localStorage,{uid:'existing-uid',id:'0123456789abcdef0123456789abcdef',invite:'0123456789abcdef',name:'Member'});
    const entries={dagger_setup_complete:true,dagger_members_v48:[{id:'existing',name:'Member'}],
      dagger_member_active_v48:'existing',dagger_profile:[{name:'7 Iron',n:3,carry:155}],
      dagger_foursome_active:{players:['Member','Friend'],format:'skins',stake:5,holes:[[4,5]],started:123},
      dagger_bbb_history:[],dagger_room_archives:[],dagger_hole_notes:{'legacy fixture|1':'Play center'}};
    for(const [key,value] of Object.entries(entries))localStorage.setItem(key,key==='dagger_member_active_v48'?value:JSON.stringify(value));
    const keys=[...Object.keys(entries),'dcc_active_round_course_v1','dcc_solo_scorecard_v1','dagger_active_money_room'];
    return Object.fromEntries(keys.map(key=>[key,localStorage.getItem(key)]));
  });
  expect(JSON.parse(preserved.dcc_solo_scorecard_v1).scores[0]).toBe(4);
  await page.goto(launch);
  await expect(page.locator('#dccHomeYardage')).toBeAttached();
  const compatibility=await page.evaluate(async prefix=>{
    const {readActiveRound}=await import(prefix+'starters-desk-session.js');
    const {readSoloCard}=await import(prefix+'solo-scorecard.js');
    const {readRoomBookmark}=await import(prefix+'room-recovery.js');
    return {course:readActiveRound(localStorage)?.selection.course.name,
      score:readSoloCard(localStorage)?.scores[0],
      room:readRoomBookmark(localStorage,'existing-uid')?.name};
  },runtime);
  expect(compatibility).toEqual({course:'Legacy Fixture',score:4,room:'Member'});
  await page.goto(launch+'yardage-preview.html');
  await expect(page.locator('#name')).toContainText('Legacy Fixture');
  await page.locator('#return').click();
  await expect(page).toHaveURL('http://127.0.0.1:8766'+launch);
  await page.reload();
  expect(await page.evaluate(keys=>Object.fromEntries(keys.map(k=>[k,localStorage.getItem(k)])),Object.keys(preserved))).toEqual(preserved);
});

test('root course routes open shared art and carry verified facts to Caddy',async ({page})=>{
  await page.addInitScript(()=>localStorage.setItem('dagger_setup_complete','true'));
  await page.goto(launch);
  await page.evaluate(()=>{const desk=document.getElementById('dcc-starter-dialog');if(!desk.open)desk.showModal();});
  await page.locator('#dcc-starter-query').fill('Oak Island');
  await page.locator('#dcc-starter-search').click();
  await expect(page.locator('#dcc-starter-results')).toContainText('Caswell Beach');
  await page.locator('#dcc-starter-results button').first().click();
  await page.getByRole('group',{name:'Your tees'}).getByRole('button',{name:'Red · 4903 yards',exact:true}).click();
  await page.locator('#dcc-starter-checkin').click();
  await page.goto(launch+'yardage-preview.html?hole=14');
  await expect(page.locator('#yards')).toContainText('262');
  await expect(page.locator('#mapPar')).toContainText('Par 4');
  const route=page.locator('.field-sketch .route-mark');
  await expect(route).toHaveAttribute('d',/^M/);
  const geometry=await route.getAttribute('d');
  await page.locator('#watchGhost').click();
  await expect(page.locator('#ghostHoleSketch .route-mark')).toHaveAttribute('d',geometry);
  await page.locator('#next').click();
  await expect(page.locator('#traces .dcc-ghost-tracer')).toHaveCount(1);
  const back=page.locator('#ghostBack');
  await expect(back).toHaveAttribute('href','yardage-preview.html?hole=14');
  await back.click();
  await expect(page.locator('#hole')).toHaveValue('14');
  await expect(page.locator('#yards')).toContainText('262');
  await page.waitForFunction(()=>typeof document.getElementById('askHoleCaddy')?.onclick==='function');
  await page.locator('#askHoleCaddy').click();
  await page.waitForURL('http://127.0.0.1:8766'+launch,{waitUntil:'domcontentloaded'});
  await expect(page.locator('#aiInput')).toHaveValue(/Oak Island.*hole 14.*262 yards/i);
});

test('Shining Rock check-in, Red alternate par, save, correction and reload at phone width',async ({page})=>{
  await page.addInitScript(()=>localStorage.setItem('dagger_setup_complete','true'));
  page.on('dialog',dialog=>dialog.accept());
  await page.goto(launch);
  await expect(page.locator('#dcc-starter-dialog')).toBeVisible();
  await page.locator('#dcc-starter-query').fill('Shining Rock');
  await page.locator('#dcc-starter-search').click();
  await page.locator('#dcc-starter-results button').filter({hasText:'The Rock'}).click();
  await page.getByRole('group',{name:'Your tees'}).getByRole('button',{name:'Red (No. 4 par 3) · 5154 yards',exact:true}).click();
  await page.locator('#dcc-starter-checkin').click();
  await page.locator('#dccHomeScorecard').click();
  await page.getByRole('button',{name:'Pencil 4 strokes for hole 1'}).click();
  await page.getByText('Full scorecard',{exact:true}).click();
  await page.getByRole('button',{name:'Select hole 1, 4 strokes'}).click();
  await page.getByRole('button',{name:'Pencil 5 strokes for hole 1'}).click();
  await page.reload();
  await page.locator('#dccHomeScorecard').click();
  await page.getByText('Full scorecard',{exact:true}).click();
  await expect(page.getByRole('button',{name:'Select hole 1, 5 strokes'})).toBeVisible();
  await expect(page.locator('#dcc-paper-progress')).toContainText('HOLE 2');
  await page.goto(launch+'yardage-preview.html?hole=4');
  await expect(page.locator('#name')).toContainText('Shining Rock');
  await expect(page.locator('#yards')).toContainText('108');
  await expect(page.locator('#mapPar')).toContainText('Par 3');
  await expect(page.locator('.field-sketch .route-mark')).toHaveCount(1);
  await page.locator('#watchGhost').click();
  await expect(page.locator('#headline')).toContainText('Par 3');
});

async function checkInRock(page, teeLabel, startHole) {
  await page.addInitScript(()=>localStorage.setItem('dagger_setup_complete','true'));
  await page.goto(launch);
  await page.locator('#dcc-starter-query').fill('Shining Rock');
  await page.locator('#dcc-starter-search').click();
  await page.locator('#dcc-starter-results button').filter({hasText:'The Rock'}).click();
  await page.getByRole('group',{name:'Your tees'}).getByRole('button',{name:teeLabel,exact:true}).click();
  if(startHole){
    await page.getByText('Round settings',{exact:true}).click();
    await page.locator('#dcc-starter-start').selectOption(String(startHole));
  }
  await page.locator('#dcc-starter-checkin').click();
}

async function openOriginalGhost(page) {
  if(!await page.locator('.masterpiece-ghost-roster').isVisible()){
    await page.getByRole('navigation',{name:'Dagger Signature navigation'}).getByRole('button',{name:'More',exact:true}).click();
    await page.locator('.signature-services [data-dcc-go="ghost"]:visible').click();
  }
  await expect(page.getByRole('group',{name:'House Ghost opponents'})).toBeVisible();
}

const rockTeeYards={
  gold:[430,440,518,343,241,310,330,217,501,384,381,223,512,355,194,648,312,389],
  blue:[411,425,518,328,219,310,330,176,485,360,372,203,500,345,180,608,312,389],
  green:[411,384,504,282,219,300,290,148,485,360,372,188,478,345,180,563,312,375],
  white:[372,384,504,282,190,300,290,148,445,332,360,188,478,345,147,563,301,375],
  red:[304,285,457,275,123,240,263,140,420,320,330,166,448,292,140,478,275,365],
};
rockTeeYards['red-par-3']=rockTeeYards.red.map((yards,i)=>i===3?108:yards);

for(const [teeLabel,teeId,tier] of [
  ['Gold · 6728 yards','gold','scratch'],
  ['Blue · 6471 yards','blue','fiveTen'],
  ['Green · 6196 yards','green','tenFifteen'],
  ['White · 6004 yards','white','fifteenTwenty'],
  ['Red (No. 4 par 4) · 5321 yards','red','tenFifteen'],
  ['Red (No. 4 par 3) · 5154 yards','red-par-3','scratch'],
]) {
  test('original Ghost completes 18 Shining Rock holes on '+teeId,async ({page},testInfo)=>{
    test.setTimeout(180000);
    page.on('dialog',dialog=>dialog.accept());
    await checkInRock(page,teeLabel);
    const pars=[4,4,5,teeId==='red-par-3'?3:4,3,4,4,3,5,4,4,3,5,4,3,5,4,4];
    const book=await page.context().newPage();
    await book.goto(launch+'yardage-preview.html?hole=1');
    await expect(book.locator('#teeCaption')).toHaveText(teeLabel.split(' · ')[0]+' tees');
    for(let hole=1;hole<=18;hole++){
      await book.locator('#hole').selectOption(String(hole));
      await expect(book.locator('#mapPar')).toHaveText('Par '+pars[hole-1]);
      await expect(book.locator('#mapYards')).toHaveText(rockTeeYards[teeId][hole-1]+' yds');
    }
    await book.close();
    await openOriginalGhost(page);
    await page.locator('[data-ghost-tier="'+tier+'"]').click();
    const course=await page.evaluate(()=>localStorage.getItem('dcc_active_round_course_v1'));
    for(let hole=1;hole<=18;hole++){
      await expect(page.locator('#dccGhostAutoPar')).toContainText('HOLE '+hole+' · PAR '+pars[hole-1]);
      await page.locator('#dccGhostPlay').click();
      await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem('dcc_house_ghost_draft_v1'))?.pending?.hole)).toBe(hole);
      const pending=await page.evaluate(()=>JSON.parse(localStorage.getItem('dcc_house_ghost_draft_v1')).pending);
      expect(pending.par).toBe(pars[hole-1]);
      if(hole===4){
        await page.reload();
        await openOriginalGhost(page);
        expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('dcc_house_ghost_draft_v1')).pending)).toEqual(pending);
      }
      const frame=page.frameLocator('#dccGhostPlayback iframe');
      await expect(frame.locator('#headline')).toContainText('Par '+pars[hole-1]);
      await expect(frame.locator('.route-mark')).toHaveCount(1);
      // Record a halved hole to exercise all 18, regardless of random opponent form.
      await page.locator('#dccGhostPlayerScore').fill(String(pending.ghost));
      await page.locator('#dccGhostRecord').click();
      await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem('dcc_house_ghost_draft_v1'))?.holes.length)).toBe(hole);
      await expect(page.locator('#dccGhostTier')).toBeDisabled();
      await expect(page.locator('#dccGhostPosition')).toContainText(/ALL SQUARE|HALVED/i);
      if(hole===9 || hole===18){
        await page.reload();
        await openOriginalGhost(page);
      }
    }
    const draft=await page.evaluate(()=>JSON.parse(localStorage.getItem('dcc_house_ghost_draft_v1')));
    expect(draft.course).toBe(course);
    expect(draft.tier).toBe(tier);
    expect(draft.holes.map(h=>h.par)).toEqual(pars);
    expect(draft.holes.every(h=>h.player===h.ghost)).toBe(true);
    await expect(page.locator('#dccGhostProgress')).toContainText('MATCH COMPLETE · 18 OF 18');
    await expect(page.locator('#dccGhostRecord')).toBeDisabled();
    await page.screenshot({path:testInfo.outputPath('ghost-'+teeId+'.png'),fullPage:true});
    await page.locator('#dccGhostReset').click();
    const archived=await page.evaluate(()=>JSON.parse(localStorage.getItem('dcc_house_ghost_archive_v1')));
    expect(archived).toHaveLength(1);
    expect(archived[0].holes).toEqual(draft.holes);
    expect(archived[0].course).toBe(course);
    expect(archived[0].result).toMatchObject({lead:0,played:18});
    await page.reload();
    await openOriginalGhost(page);
    expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('dcc_house_ghost_archive_v1')))).toEqual(archived);
    expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('dcc_house_ghost_draft_v1')).holes)).toEqual([]);
  });
}

test('direct Ghost recording freezes Shining Rock context and rejects a double submit',async ({page})=>{
  await checkInRock(page,'Red (No. 4 par 3) · 5154 yards');
  await openOriginalGhost(page);
  const course=await page.evaluate(()=>localStorage.getItem('dcc_active_round_course_v1'));
  for(let hole=1;hole<=4;hole++){
    await expect(page.locator('#dccGhostAutoPar')).toContainText('HOLE '+hole);
    await page.locator('#dccGhostPlayerScore').fill('4');
    await page.evaluate(()=>{
      const button=document.getElementById('dccGhostRecord');
      button.click();button.click();
    });
    await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem('dcc_house_ghost_draft_v1'))?.holes.length)).toBe(hole);
  }
  const draft=await page.evaluate(()=>JSON.parse(localStorage.getItem('dcc_house_ghost_draft_v1')));
  expect(draft.course).toBe(course);
  expect(draft.holes[3].par).toBe(3);
  await page.reload();
  await openOriginalGhost(page);
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('dcc_house_ghost_draft_v1')))).toEqual(draft);
});

test('a nine-hole Ghost match can start on 18 and resume across the turn', async ({page}) => {
  await checkInRock(page, 'Gold · 6728 yards');
  await openOriginalGhost(page);
  await page.locator('#dccGhostLength').selectOption('9');
  const start = page.locator('#dccGhostStartHole');
  await start.selectOption('18');
  await expect(page.locator('#dccGhostAutoPar')).toContainText('HOLE 18 · PAR 4');
  await page.locator('#dccGhostPlay').click();
  await expect(start).toBeDisabled();

  const frame = page.frameLocator('#dccGhostPlayback iframe');
  await expect(frame.locator('#headline')).toContainText('Hole 18 · Par 4');
  await page.reload();
  await openOriginalGhost(page);
  await expect(start).toHaveValue('18');
  await expect(start).toBeDisabled();
  await expect(frame.locator('#headline')).toContainText('Hole 18 · Par 4');
  const draft = () => page.evaluate(() => JSON.parse(localStorage.getItem('dcc_house_ghost_draft_v1')));
  const {pending} = await draft();
  await page.locator('#dccGhostPlayerScore').fill(String(pending.ghost));
  await page.locator('#dccGhostRecord').click();
  await expect(page.locator('#dccGhostHistory')).toContainText('HOLE 18 · PAR 4');
  await expect(page.locator('#dccGhostAutoPar')).toContainText('HOLE 1 · PAR 4');
  expect((await draft()).holes[0].holeNumber).toBe(18);
  await page.locator('#dccGhostUndo').click();
  await expect(page.locator('#dccGhostAutoPar')).toContainText('HOLE 18 · PAR 4');
});


test('Ghost momentum follows recorded holes through the turn and survives playback',async({page})=>{
  await checkInRock(page,'Gold · 6728 yards',18);
  await page.evaluate(()=>{
    localStorage.setItem('dcc_house_ghost_draft_v1',JSON.stringify({
      version:1,tier:'fiveTen',course:localStorage.getItem('dcc_active_round_course_v1'),
      holesPlanned:9,courseHoles:18,startHole:18,
      holes:[{holeNumber:18,par:4,player:4,ghost:5},{holeNumber:1,par:4,player:4,ghost:4},{holeNumber:2,par:4,player:5,ghost:4}],
      pending:{hole:3,par:5,ghost:5}
    }));
  });
  await page.goto(launch+'ghost-preview.html?match=1');
  await expect(page.locator('#headline')).toContainText('Hole 3 · Par 5');
  await expect(page.locator('#momentumPosition')).toHaveText('All square');
  await expect(page.locator('#momentumChart [data-hole]')).toHaveCount(3);
  await expect(page.locator('#ghostPortrait')).toHaveAttribute('src',/gunslinger\.webp$/);
  await expect(page.locator('#ghostPortrait')).toHaveJSProperty('complete',true);
  expect(await page.locator('#momentumChart [data-hole]').evaluateAll(nodes=>
    nodes.map(node=>[node.dataset.hole,node.dataset.outcome])
  )).toEqual([['18','you'],['1','half'],['2','ghost']]);
  await expect(page.locator('#momentumChart')).toHaveAccessibleName('Hole 18: you won; Hole 1: halved; Hole 2: Ghost won');
  const draft=await page.evaluate(()=>localStorage.getItem('dcc_house_ghost_draft_v1'));
  const chart=await page.locator('#momentumChart').innerHTML();
  await page.locator('#watch').click();
  await expect(page.locator('#momentumChart')).toBeVisible();
  expect(await page.locator('#momentumChart').innerHTML()).toBe(chart);
  expect(await page.evaluate(()=>localStorage.getItem('dcc_house_ghost_draft_v1'))).toBe(draft);
  await page.reload();
  await expect(page.locator('#momentumChart [data-hole]')).toHaveCount(3);
  await expect(page.locator('#prevHoleLabel')).toHaveText('Hole 2');
  await expect(page.locator('#nextHoleLabel')).toHaveText('Hole 4');
  await expect(page.locator('.signature-hero-brand img[alt*=seal]')).toHaveJSProperty('naturalWidth',490);
});

test('existing local ticket resolves manually and requires explicit payment confirmation',async ({page,browser})=>{
  await checkInRock(page,'Gold · 6728 yards');
  let confirmPayment=false;
  page.on('dialog',dialog=>dialog.message().includes('actually been paid')&&!confirmPayment?dialog.dismiss():dialog.accept());
  await page.getByRole('navigation',{name:'Dagger Signature navigation'}).getByRole('button',{name:'More',exact:true}).click();
  await page.locator('[data-dcc-go="ticket"]').click();
  await page.getByRole('button',{name:'New Ticket',exact:true}).click();
  await expect(page.locator('.dcc-simple-tickets')).toBeHidden();
  await expect(page.locator('[data-competition-panel="ledger"]')).toBeHidden();
  await expect(page.locator('#moneyRoomSection')).toBeHidden();
  await page.locator('#dccPropText').fill('QA Shining Rock Ghost match');
  await page.locator('#dccPropMe').fill('QA Golfer');
  await page.locator('#dccPropOther').fill('QA Opponent');
  await page.locator('#dccPropStake').fill('5');
  await page.locator('#dccPropHole').fill('18');
  await page.locator('#dccPropOdds').fill('2');
  await expect(page.locator('#stw-profit')).toHaveText('$10.00');
  await expect(page.locator('#stw-return')).toHaveText('$15.00');
  await page.locator('#dccPropForm button[type=submit]').click();
  const ticket=page.locator('#dccPropList article').first();
  await expect(ticket).toContainText('Hole 18');
  await expect(ticket).toContainText('OPEN');
  await expect(page.locator('#dccSimpleNet')).toHaveText('$0.00');
  await page.getByRole('button',{name:'Resolved',exact:true}).click();
  await expect(ticket).toBeHidden();
  await expect(page.getByText('No resolved tickets yet.')).toBeVisible();
  await page.getByRole('button',{name:'My Tickets',exact:true}).click();
  // Independent phone storage proves the supported local ticket has no remote acceptance.
  const other=await browser.newContext({viewport:{width:390,height:844}});
  const otherPage=await other.newPage();
  await otherPage.route('**/*',route=>{
    const url=new URL(route.request().url());
    return url.origin==='http://127.0.0.1:8766'||url.hostname==='www.gstatic.com'?route.continue():route.abort();
  });
  await checkInRock(otherPage,'Gold · 6728 yards');
  expect(await otherPage.evaluate(()=>JSON.parse(localStorage.getItem('dcc_side_bets_local_r66_v1')||'[]'))).toEqual([]);
  await other.close();
  await ticket.locator('[data-result=yes]').click();
  await expect(ticket).toContainText('QA Opponent owes QA Golfer $10.00');
  await expect(page.locator('#dccSimpleNet')).toHaveText('+$10.00');
  await expect(ticket).toContainText('UNSETTLED');
  const resolved=await page.evaluate(()=>JSON.parse(localStorage.getItem('dcc_side_bets_local_r66_v1')));
  expect(resolved).toHaveLength(1);
  expect(resolved[0].settled).toBe(false);
  await page.locator('#dccSimpleLedger [data-competition="ledger"]').click();
  const payment=page.locator('#dccPropSettlementList article').first();
  await payment.locator('[data-paid="1"]').click();
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('dcc_side_bets_local_r66_v1')))).toEqual(resolved);
  confirmPayment=true;
  await payment.locator('[data-paid="1"]').click();
  await expect(payment).toContainText('marked paid');
  await expect(page.locator('#dccSimpleNet')).toHaveText('+$10.00');
  const paid=await page.evaluate(()=>JSON.parse(localStorage.getItem('dcc_side_bets_local_r66_v1')));
  expect(paid).toHaveLength(1);
  expect(paid[0].settled).toBe(true);
  expect(paid[0].settledAt).toBeTruthy();
  await page.reload();
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('dcc_side_bets_local_r66_v1')))).toEqual(paid);
});

test('standalone Ghost opens a local Ticket Window without requiring a course check-in',async ({page})=>{
  await page.addInitScript(()=>localStorage.setItem('dagger_setup_complete','true'));
  await page.goto(launch+'ghost-preview.html?hole=7');
  for(const [persona, name] of [['professional','The Professional'],['gunslinger','The Gunslinger'],['grinder','The Grinder'],['veteran','The Veteran']]){
    await page.getByRole('group',{name:'Practice opponents'}).getByRole('button',{name,exact:true}).click();
    await expect(page.locator('#ghostOpponent')).toHaveText(name);
    await expect(page.locator('#ghostPortrait')).toHaveAttribute('src',new RegExp('/'+persona+'\\.webp$'));
  }
  await page.locator('#ghostTicket').click();
  await expect(page.getByRole('heading',{name:'Ticket Window',exact:true,level:1})).toBeVisible({timeout:15000});
  await expect(page.locator('#dccPropHole')).toHaveValue('7');
  await page.locator('#dccPropStake').click();
  await page.locator('#dccPropStake').fill('10');
  await page.locator('#dccPropOdds').fill('1.5');
  await expect(page.locator('#stw-return')).toHaveText('$25.00');
});

test('a completed Ghost loss can be recorded through the existing manual ticket workflow',async ({page})=>{
  test.setTimeout(120000);
  await checkInRock(page,'Gold · 6728 yards');
  page.on('dialog',dialog=>dialog.accept());
  await page.getByRole('navigation',{name:'Dagger Signature navigation'}).getByRole('button',{name:'More',exact:true}).click();
  await page.locator('[data-dcc-go="ticket"]').click();
  await page.getByRole('button',{name:'New Ticket',exact:true}).click();
  await page.locator('#dccPropText').fill('QA Ghost wins this Shining Rock match');
  await page.locator('#dccPropMe').fill('QA Golfer');
  await page.locator('#dccPropOther').fill('QA Partner');
  await page.locator('#dccPropStake').fill('5');
  await page.locator('#dccPropOdds').fill('1');
  await page.locator('#dccPropForm button[type=submit]').click();
  await openOriginalGhost(page);
  await page.locator('[data-ghost-tier="scratch"]').click();
  for(let hole=1;hole<=10;hole++){
    await page.locator('#dccGhostPlay').click();
    await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem('dcc_house_ghost_draft_v1'))?.pending?.hole)).toBe(hole);
    const ghost=await page.evaluate(()=>JSON.parse(localStorage.getItem('dcc_house_ghost_draft_v1')).pending.ghost);
    const playback=page.frameLocator('#dccGhostPlayback iframe');
    await expect(playback.locator('#headline')).toContainText('Hole '+hole+' · Par');

    await page.locator('#dccGhostPlayerScore').fill(String(ghost+1));
    await expect(page.locator('#dccGhostPlayerScore')).toHaveValue(String(ghost+1));
    await expect(page.locator('#dccGhostRecord')).toBeEnabled();
    await page.locator('#dccGhostRecord').scrollIntoViewIfNeeded();
    await page.locator('#dccGhostRecord').click();
    await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem('dcc_house_ghost_draft_v1'))?.holes.length)).toBe(hole);
    await expect(page.locator('#dccGhostPosition')).toContainText(hole===10?'10&8':hole+' UP');
  }
  await expect(page.locator('#dccGhostRecord')).toBeDisabled();
  await page.getByRole('navigation',{name:'Dagger Signature navigation'}).getByRole('button',{name:'More',exact:true}).click();
  await page.locator('[data-dcc-go="ticket"]:visible').click();
  const ticket=page.locator('#dccPropList article').first();
  // Ghost play records no financial result until the existing result action is used.
  await expect(ticket).toContainText('OPEN');
  await expect(page.locator('#dccSimpleNet')).toHaveText('$0.00');
  await ticket.locator('[data-result=yes]').click();
  await expect(ticket).toContainText('QA Partner owes QA Golfer $5.00');
  await expect(ticket).toContainText('UNSETTLED');
  await expect(page.locator('#dccSimpleNet')).toHaveText('+$5.00');
  const ledger=await page.evaluate(()=>JSON.parse(localStorage.getItem('dcc_side_bets_local_r66_v1')));
  const match=await page.evaluate(()=>JSON.parse(localStorage.getItem('dcc_house_ghost_draft_v1')));
  expect(ledger).toHaveLength(1);
  expect(ledger[0].settled).toBe(false);
  await page.reload();
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('dcc_side_bets_local_r66_v1')))).toEqual(ledger);
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('dcc_house_ghost_draft_v1')))).toEqual(match);
});


test('Signature Yardage Book scores in play order and renders verified geometry, measured dispersion and the active Ghost',async({page},testInfo)=>{
  await checkInRock(page,'Gold · 6728 yards',18);
  await page.route('https://api.open-meteo.com/v1/forecast?**',route=>route.fulfill({json:{
    current_units:{temperature_2m:'°F',wind_speed_10m:'mph'},current:{
      time:new Date().toISOString().slice(0,16),temperature_2m:64,wind_speed_10m:9,wind_direction_10m:270
    }
  }}));
  await page.evaluate(()=>{
    localStorage.setItem('dagger_profile',JSON.stringify([{name:'7 Iron',carry:173},{name:'6 Iron',carry:186}]));
    localStorage.setItem('dagger_shot_log',JSON.stringify([169,171,172,174,179,199].map((carryYards,i)=>({
      club:'7 Iron',measurement:{source:'launch-monitor',carryYards,lateralYards:i*4-7},lab:{excluded:i===5}
    }))));
    localStorage.setItem('dcc_house_ghost_draft_v1',JSON.stringify({version:1,tier:'tenFifteen',
      course:localStorage.getItem('dcc_active_round_course_v1'),holesPlanned:18,holes:[],pending:{hole:18,par:4,ghost:4}}));
  });
  await page.goto(launch+'yardage-preview.html?hole=18');
  await expect(page.locator('#mapYards')).toHaveText('389 yds');
  await expect(page.locator('#wind')).toHaveText('9 mph from W');
  await expect(page.locator('.field-sketch .route-mark')).toHaveCount(1);
  await expect(page.locator('.signature-hero-brand img[alt*=seal]')).toHaveJSProperty('naturalWidth',490);
  expect(await page.locator('.signature-hero-brand img[alt*=seal]').evaluate(node=>getComputedStyle(node).clipPath)).toContain('circle(');
  await page.getByLabel('Safe target · remaining yards').fill('172');
  await page.getByRole('button',{name:'Set',exact:true}).click();
  await expect(page.locator('#caddy-club')).toHaveText('7 Iron');
  await expect(page.locator('#dispersion')).toBeVisible();
  await expect(page.locator('#dispersion circle')).toHaveCount(5);
  await page.getByRole('button',{name:'Aggressive',exact:true}).click();
  await page.getByLabel('Attack target · remaining yards').fill('186');
  await page.getByRole('button',{name:'Set',exact:true}).click();
  await expect(page.locator('#caddy-club')).toHaveText('6 Iron');
  await page.getByRole('button',{name:'Conservative',exact:true}).click();
  await expect(page.locator('#target-yards')).toHaveValue('172');
  const ghostDraft=await page.evaluate(()=>localStorage.getItem('dcc_house_ghost_draft_v1'));
  await page.getByRole('button',{name:'Next simulated shot'}).click();
  await expect(page.locator('.ghost-trace-dot')).toHaveCount(1);
  expect(await page.evaluate(()=>localStorage.getItem('dcc_house_ghost_draft_v1'))).toBe(ghostDraft);
  await page.evaluate(()=>window.scrollTo(0,0));
  const scoring=page.getByRole('region',{name:'Round scoring'});
  const dock=await scoring.boundingBox();
  expect(Math.abs(dock.y+dock.height-844)).toBeLessThan(1);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.screenshot({path:testInfo.outputPath('signature-yardage-scoring.png')});
  await page.getByRole('button',{name:'Full map'}).click();
  await expect(page.locator('#expandMap')).toHaveAttribute('aria-pressed','true');
  await expect(scoring).toBeVisible();
  await page.getByRole('button',{name:'Return to strategy'}).click();
  await page.getByRole('button',{name:'Increase score'}).click();
  await page.getByRole('button',{name:'Save & next'}).click();
  await expect(page.locator('#mapHole')).toHaveText('Hole 1');
  await page.reload();
  await expect(page.locator('#mapHole')).toHaveText('Hole 1');
  await page.getByRole('button',{name:'Previous hole'}).click();
  await expect(page.locator('#strokes')).toHaveText('4');
  await page.getByRole('button',{name:'Increase score'}).click();
  await page.getByRole('button',{name:'Save & next'}).click();
  const score=await page.evaluate(()=>JSON.parse(localStorage.getItem('dcc_solo_scorecard_v1')).scores[17]);
  expect(score).toBe(5);
  await page.locator('#return').click();
  await page.getByRole('button',{name:'Resume round',exact:true}).click();
  await expect(page.locator('#slr-tee')).toContainText('Hole 1');
  await expect(page.locator('#slr-thru')).toHaveText('1 scored');
});


test('a mapless provider hole updates when its verified scorecard arrives',async({page})=>{
  await page.addInitScript(()=>{
    localStorage.setItem('dcc_active_round_course_v1',JSON.stringify({version:1,selectedAt:Date.now(),selection:{
      course:{provider:'opengolfapi',providerCourseId:'book-test',name:'Mapless course fixture',region:'NC'},
      tee:{providerTeeId:'white',name:'White',totalYards:6200},holeNumber:1
    }}));
  });
  let releaseScorecard;
  const scorecardReady=new Promise(resolve=>{releaseScorecard=resolve;});
  await page.route('**/v1/courses/book-test/holes',async route=>{
    await scorecardReady;
    await route.fulfill({headers:{'Access-Control-Allow-Origin':'*'},json:{holes:[{number:1,par:4,yardages:{white:391}}]}});
  });
  try{
    await page.goto(launch+'yardage-preview.html?hole=1');
    await expect(page.locator('.geometry-label')).toHaveText('Hole 1 · Scorecard notes');
  } finally {releaseScorecard();}
  await expect(page.locator('#mapYards')).toHaveText('391 yds');
  await expect(page.locator('#mapPar')).toHaveText('Par 4');
  await expect(page.locator('.field-sketch')).toContainText('Mapped geometry is unavailable');
  await expect(page.locator('.field-sketch svg')).toHaveCount(0);
  await expect(page.locator('#expandMap')).toBeDisabled();
});

test('all Shining Rock book pages share reviewed geometry with original Ghost playback',async ({page},testInfo)=>{
  test.setTimeout(120000);
  await checkInRock(page,'Gold · 6728 yards');
  for(let hole=1;hole<=18;hole++){
    await page.goto(launch+'yardage-preview.html?hole='+hole);
    await expect(page.locator('#mapYards')).toHaveText(rockTeeYards.gold[hole-1]+' yds');
    const route=page.locator('.field-sketch .route-mark');
    await expect(route).toHaveAttribute('d',/^M/);
    const geometry=await route.getAttribute('d');
    await expect(page.locator('.geometry-foot')).toContainText('unassigned');
    if(hole===18){
      await expect(page.locator('.geometry-foot')).toContainText('496');
      await expect(page.locator('.geometry-foot')).toContainText('389');
      await page.screenshot({path:testInfo.outputPath('shining-rock-18-yardage-book.png'),fullPage:true});
    }
    await page.locator('#watchGhost').click();
    await expect(page.locator('#headline')).toContainText('Hole '+hole+' ·', {timeout:12000});
    await expect(page.locator('#ghostHoleSketch .route-mark')).toHaveAttribute('d',geometry,{timeout:12000});
    await page.locator('#next').click();
    await expect(page.locator('#traces .dcc-ghost-tracer')).toHaveCount(1);
    if(hole===1) await expect(page.locator('#shots li').first()).toContainText('Simulated landing in mapped fairway');
  }
});

test('a failed Shining Rock map download preserves scorecard and original Ghost fallback',async ({page})=>{
  await checkInRock(page,'Gold · 6728 yards');
  await page.route('**/course-art/shining-rock-northbridge-ma.json',route=>route.fulfill({status:404,body:'Unavailable'}));
  await page.goto(launch+'yardage-preview.html?hole=18');
  await expect(page.locator('#mapYards')).toHaveText('389 yds');
  await expect(page.locator('.field-sketch .route-mark')).toHaveCount(0);
  await page.locator('#watchGhost').click();
  await expect(page.locator('#headline')).toContainText('Par 4');
  await expect(page.locator('#ghostHoleSketch .route-mark')).toHaveCount(0);
  await page.locator('#next').click();
  await expect(page.locator('#progress')).toContainText('stroke');
});

test('Verdae uses the existing scorecard, Yardage Book, original Ghost and Ledger', async ({page})=>{
  test.setTimeout(120000);
  await page.addInitScript(()=>localStorage.setItem('dagger_setup_complete','true'));
  page.on('dialog',dialog=>dialog.accept());
  await page.goto(launch);
  await page.locator('#dcc-starter-query').fill('Verdae');
  await page.locator('#dcc-starter-search').click();
  await page.locator('#dcc-starter-results button').filter({hasText:'Greenville, SC'}).click();
  const tee = page.locator('#dcc-starter-tees');
  for(const label of ['Black · 7104 yards','Blue · 6754 yards','White · 6226 yards','Gold · 5494 yards','Red · 5022 yards']){
    await expect(tee.locator('option').filter({hasText:label})).toHaveCount(1);
  }
  await page.getByRole('group',{name:'Your tees'}).getByRole('button',{name:'Black · 7104 yards',exact:true}).click();
  await page.locator('#dcc-starter-checkin').click();
  await page.locator('#dccHomeScorecard').click();
  await page.getByRole('button',{name:'Pencil 4 strokes for hole 1'}).click();
  await page.reload();
  await page.locator('#dccHomeScorecard').click();
  await page.getByText('Full scorecard',{exact:true}).click();
  await expect(page.getByRole('button',{name:'Select hole 1, 4 strokes'})).toBeVisible();
  await page.locator('#dcc-paper-dialog .dcc-paper-close').click();

  const book = await page.context().newPage();
  await book.goto(launch+'yardage-preview.html?hole=1');
  const pars = [4,3,4,4,5,3,4,4,5,4,3,4,4,5,3,4,4,5];
  const yards = [360,167,458,437,536,229,453,474,540,468,215,369,435,541,175,340,392,515];
  await expect(book.locator('#teeCaption')).toHaveText('Black tees');
  for(let hole=1;hole<=18;hole++){
    await book.locator('#hole').selectOption(String(hole));
    await expect(book.locator('#mapPar')).toHaveText('Par '+pars[hole-1]);
    await expect(book.locator('#mapYards')).toHaveText(yards[hole-1]+' yds');
    await expect(book.locator('.geometry-label')).toHaveText('Hole '+hole+' · Scorecard notes');
  }
  await book.close();

  await openOriginalGhost(page);
  await page.locator('#dccGhostStartHole').selectOption('1');
  for(let hole=1;hole<=18;hole++){
    await expect(page.locator('#dccGhostAutoPar')).toContainText('HOLE '+hole+' · PAR '+pars[hole-1]);
    await page.locator('#dccGhostPlay').click();
    await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem('dcc_house_ghost_draft_v1'))?.pending?.hole)).toBe(hole);
    const pending = await page.evaluate(()=>JSON.parse(localStorage.getItem('dcc_house_ghost_draft_v1')).pending);
    if(hole===9){
      await page.reload();
      await openOriginalGhost(page);
      expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('dcc_house_ghost_draft_v1')).pending)).toEqual(pending);
    }
    const playback = page.frameLocator('#dccGhostPlayback iframe');
    await expect(playback.locator('#headline')).toContainText('Par '+pars[hole-1]);
    await expect(playback.locator('#ghostMapStatus')).toContainText('No mapped hole outlines available');
    await page.locator('#dccGhostPlayerScore').fill(String(pending.ghost));
    await page.locator('#dccGhostRecord').click();
    await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem('dcc_house_ghost_draft_v1'))?.holes.length)).toBe(hole);
  }
  await expect(page.locator('#dccGhostProgress')).toContainText('MATCH COMPLETE · 18 OF 18');
  await page.locator('#dccGhostReset').click();
  const archives = await page.evaluate(()=>JSON.parse(localStorage.getItem('dcc_house_ghost_archive_v1')));
  expect(archives).toHaveLength(1);
  expect(archives[0].course).toContain('the-preserve-at-verdae-greenville-sc');
  expect(archives[0].holes.map(hole=>hole.par)).toEqual(pars);

  await page.locator('body > .signature-dock').getByRole('button',{name:'Clubhouse',exact:true}).click();
  await page.getByRole('navigation',{name:'Dagger Signature navigation'}).getByRole('button',{name:'More',exact:true}).click();
  await page.locator('[data-dcc-go="ticket"]').click();
  await page.getByRole('button',{name:'New Ticket',exact:true}).click();
  await page.locator('#dccPropText').fill('QA Verdae round');
  await page.locator('#dccPropMe').fill('QA Golfer');
  await page.locator('#dccPropOther').fill('QA Opponent');
  await page.locator('#dccPropStake').fill('5');
  await page.locator('#dccPropOdds').fill('2');
  await page.locator('#dccPropForm button[type=submit]').click();
  const ticket = page.locator('#dccPropList article').first();
  await ticket.locator('[data-result=yes]').click();
  await expect(page.locator('#dccSimpleNet')).toHaveText('+$10.00');
  await page.locator('#dccSimpleLedger [data-competition="ledger"]').click();
  const payment=page.locator('#dccPropSettlementList article').first();
  await payment.locator('[data-paid="1"]').click();
  await expect(payment).toContainText('marked paid');
});

test('shotgun solo check-in drives mid-round Ghost and local wager scoring by physical hole',async ({page})=>{
  page.on('dialog',dialog=>dialog.accept());
  await page.addInitScript(()=>localStorage.setItem('dagger_setup_complete','true'));
  await page.goto(launch);
  await page.locator('#dcc-starter-query').fill('Shining Rock');
  await page.locator('#dcc-starter-search').click();
  await page.locator('#dcc-starter-results button').filter({hasText:'The Rock'}).click();
  await page.getByRole('group',{name:'Your tees'}).getByRole('button',{name:'Gold · 6728 yards',exact:true}).click();
  await page.getByText('Round settings',{exact:true}).click();
  await page.locator('#dcc-starter-start').selectOption('18');
  await page.locator('#dcc-starter-checkin').click();
  await page.locator('#dccHomeScorecard').click();
  await page.getByRole('button',{name:'Pencil 4 strokes for hole 18'}).click();
  await expect(page.locator('#dcc-paper-progress')).toContainText('HOLE 1');
  await page.locator('#dcc-paper-dialog .dcc-paper-close').click();
  await page.reload();
  await openOriginalGhost(page);
  await expect(page.locator('#dccGhostStartHole')).toHaveValue('1');
  await page.locator('#dccGhostStartHole').selectOption('18');
  await page.locator('#dccGhostPlay').click();
  await expect(page.frameLocator('#dccGhostPlayback iframe').locator('#headline')).toContainText('Hole 18 · Par 4');

  await page.locator('body > .signature-dock').getByRole('button',{name:'Clubhouse',exact:true}).click();
  await page.getByRole('navigation',{name:'Dagger Signature navigation'}).getByRole('button',{name:'More',exact:true}).click();
  await page.locator('[data-dcc-go="money"]').click();
  const wager=page.locator('#newWagers');
  if(!await wager.evaluate(node=>node.open))await wager.locator('summary').click();
  await expect(page.locator('#wStartHole')).toHaveValue('1');
  await page.locator('#wStartHole').selectOption('18');
  await page.locator('#wFormat').selectOption('nassau');
  await page.locator('#wStart').click();
  await expect(page.locator('#wHole')).toHaveText('18');
  await page.locator('#dccPaperGamePlayer').selectOption('0');
  await page.locator('#dccPaperGameUse').click();
  await expect(page.locator('#ws0')).toHaveValue('4');
  await page.locator('#ws1').fill('5');
  await page.locator('#wSaveHole').click();
  await expect(page.locator('#wHole')).toHaveText('1');
  await expect(page.locator('#wLead')).toContainText('3 matches pending');
  await page.locator('#wFinish').click();
  await expect(page.locator('#wStatus')).toContainText('3 unsettled matches');
  await page.locator('#wUndoHole').click();
  await expect(page.locator('#wHole')).toHaveText('18');
  await page.reload();
  await page.locator('body > .signature-dock').getByRole('button',{name:'Clubhouse',exact:true}).click();
  await page.getByRole('navigation',{name:'Dagger Signature navigation'}).getByRole('button',{name:'More',exact:true}).click();
  await page.locator('[data-dcc-go="money"]').click();
  if(!await wager.evaluate(node=>node.open))await wager.locator('summary').click();
  await expect(page.locator('#wHole')).toHaveText('18');
});

test('All Heart appears on the scorecard-only Verdae book and keeps the accepted challenge through reload',async ({page})=>{
  await page.addInitScript(()=>localStorage.setItem('dagger_setup_complete','true'));
  await page.goto(launch);
  await page.locator('#dcc-starter-query').fill('Verdae');
  await page.locator('#dcc-starter-search').click();
  await page.locator('#dcc-starter-results button').filter({hasText:'Greenville, SC'}).click();
  await page.getByRole('group',{name:'Your tees'}).getByRole('button',{name:'Black · 7104 yards',exact:true}).click();
  await page.getByText('Round settings',{exact:true}).click();
  await page.locator('#dcc-starter-start').selectOption('12');
  await page.locator('#dcc-starter-checkin').click();
  // Pick an eligible draw in this isolated QA browser. The shipped UI has no force switch.
  await page.evaluate(async ()=>{
    const {naturalAllHeartGate}=await import('./app/61f9e9de0a/all-heart-journal.js');
    const key='dcc_active_round_course_v1',active=JSON.parse(localStorage.getItem(key));
    const prefix=active.selection.course.providerCourseId+'|'+active.selection.tee.providerTeeId+'|';
    for(let delta=1;delta<=1000;delta++){
      if(!naturalAllHeartGate(prefix+(active.selectedAt+delta),12))continue;
      active.selectedAt+=delta;
      localStorage.setItem(key,JSON.stringify(active));
      return;
    }
    throw Error('Could not qualify a deterministic test draw');
  });
  await page.reload();
  await page.locator('#dccHomeScorecard').click();
  const moment=page.getByRole('region',{name:'All Heart Moment'});
  await expect(moment).toContainText('ALL HEART. NO EXCUSES.');
  await moment.getByRole('button',{name:'Take the challenge'}).click();
  await expect(page.getByRole('region',{name:'Accepted All Heart challenge'})).toContainText('Target 4 strokes');
  await page.reload();
  await page.locator('#dccHomeScorecard').click();
  await expect(page.getByRole('region',{name:'Accepted All Heart challenge'})).toContainText('Hole 12');
  await page.getByRole('button',{name:'Pencil 4 strokes for hole 12'}).click();
  await page.getByText('All Heart Club Record',{exact:true}).click();
  const earned=page.locator('#dccAllHeartRecord li');
  await expect(earned.locator('strong')).toHaveText('MATCHED THE CHALLENGE.');
  await expect(earned.locator('p')).toContainText('Hole 12 · 4 strokes');
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('dcc_side_bets_local_r66_v1')||'[]'))).toEqual([]);
});
test('previously reviewed NC courses expose real art or an honest scorecard fallback',async ({page})=>{
  await page.addInitScript(()=>localStorage.setItem('dagger_setup_complete','true'));
  await page.goto(launch);
  await page.locator('#dcc-starter-query').fill('The Woods Golf Club');
  await page.locator('#dcc-starter-search').click();
  await page.locator('#dcc-starter-results button').filter({hasText:'Whispering Pines, NC'}).click();
  await page.getByRole('group',{name:'Your tees'}).getByRole('button',{name:'Oak · 6070 yards',exact:true}).click();
  await page.locator('#dcc-starter-checkin').click();
  await page.locator('#dccHomeScorecard').click();
  await page.getByRole('button',{name:'Pencil 4 strokes for hole 1'}).click();
  await page.locator('#dcc-paper-dialog .dcc-paper-close').click();
  await page.goto(launch+'yardage-preview.html?hole=1');
  await expect(page.locator('#mapYards')).toHaveText('362 yds');
  const sketch=page.locator('.field-sketch .route-mark');
  await expect(sketch).toHaveCount(1);
  const route=await sketch.getAttribute('d');
  await page.locator('#watchGhost').click();
  await expect(page.locator('#ghostHoleSketch .route-mark')).toHaveAttribute('d',route);
  await page.locator('#next').click();
  await expect(page.locator('#traces .dcc-ghost-tracer')).toHaveCount(1);
});

test('Country Hills plays from the official tee card using the reviewed drawing', async ({page}) => {
  await page.addInitScript(() => localStorage.setItem('dagger_setup_complete', 'true'));
  await page.goto(launch);
  await page.locator('#dcc-starter-query').fill('Country Hills Golf Course');
  await page.locator('#dcc-starter-search').click();
  await page.locator('#dcc-starter-results button').filter({hasText:'Gibsonville, NC'}).click();
  await page.getByRole('group',{name:'Your tees'}).getByRole('button',{name:'Blue · 5873 yards',exact:true}).click();
  await page.locator('#dcc-starter-checkin').click();
  await page.locator('#dccHomeScorecard').click();
  await page.getByRole('button', {name:'Pencil 4 strokes for hole 1'}).click();
  await page.locator('#dcc-paper-dialog .dcc-paper-close').click();
  await page.goto(launch + 'yardage-preview.html?hole=1');
  await expect(page.locator('#mapYards')).toHaveText('385 yds');
  const sketch = page.locator('.field-sketch .route-mark');
  await expect(sketch).toHaveCount(1);
  const route = await sketch.getAttribute('d');
  await page.locator('#watchGhost').click();
  await expect(page.locator('#ghostHoleSketch .route-mark')).toHaveAttribute('d', route);
  await page.locator('#next').click();
  await expect(page.locator('#traces .dcc-ghost-tracer')).toHaveCount(1);
});
for (const course of [
  {query:'Pine Island Country Club', region:'Charlotte, NC', tee:'Blue · 6377 yards', hole:2, par:5, yards:493},
]) {
  test(course.query + ' uses its verified card and Ghost while geometry is withheld', async ({page}) => {
    await page.addInitScript(() => localStorage.setItem('dagger_setup_complete', 'true'));
    await page.goto(launch);
    await page.locator('#dcc-starter-query').fill(course.query);
    await page.locator('#dcc-starter-search').click();
    await page.locator('#dcc-starter-results button').filter({hasText:course.region}).click();
    await page.getByRole('group',{name:'Your tees'}).getByRole('button',{name:course.tee,exact:true}).click();
    await page.locator('#dcc-starter-checkin').click();
    await page.goto(launch + 'yardage-preview.html?hole=' + course.hole);
    await expect(page.locator('#mapYards')).toHaveText(course.yards + ' yds');
    await expect(page.locator('#mapPar')).toHaveText('Par ' + course.par);
    await expect(page.locator('.geometry-label')).toHaveText('Hole ' + course.hole + ' · Scorecard notes');
    await page.locator('#watchGhost').click();
    await expect(page.locator('#headline')).toContainText('Hole ' + course.hole + ' · Par ' + course.par);
    await expect(page.locator('#ghostMapStatus')).toContainText('No mapped hole outlines available');
    await page.locator('#next').click();
    await expect(page.locator('#traces .dcc-ghost-tracer')).toHaveCount(1);
  });
}
test('Sawgrass 17 shows the sourced exact-hole Legend and writes the Club Record', async ({page}) => {
  await page.addInitScript(() => localStorage.setItem('dagger_setup_complete', 'true'));
  await page.goto(launch);
  await page.locator('#dcc-starter-query').fill('TPC Sawgrass');
  await page.locator('#dcc-starter-search').click();
  await page.locator('#dcc-starter-results button').filter({hasText:'Ponte Vedra Beach, FL'}).click();
  await page.getByRole('group',{name:'Your tees'}).getByRole('button',{name:'The Players · 7245 yards',exact:true}).click();
  await page.getByText('Round settings',{exact:true}).click();
  await page.locator('#dcc-starter-start').selectOption('17');
  await page.locator('#dcc-starter-checkin').click();
  await page.evaluate(async () => {
    const {naturalAllHeartGate} = await import('./app/61f9e9de0a/all-heart-journal.js');
    const key = 'dcc_active_round_course_v1', active = JSON.parse(localStorage.getItem(key));
    const prefix = active.selection.course.providerCourseId + '|' + active.selection.tee.providerTeeId + '|';
    for (let delta = 1; delta <= 1000; delta++) {
      if (!naturalAllHeartGate(prefix + (active.selectedAt + delta),17)) continue;
      active.selectedAt += delta;
      localStorage.setItem(key, JSON.stringify(active));
      return;
    }
    throw Error('Could not qualify a deterministic test draw');
  });
  await page.reload();
  await page.locator('#dccHomeScorecard').click();
  const moment = page.getByRole('region',{name:'All Heart Moment'});
  await expect(moment).toContainText('Tiger Woods made 2 here');
  await moment.getByRole('button',{name:'Take the challenge'}).click();
  await expect(page.getByRole('region',{name:'Accepted All Heart challenge'})).toContainText('Target 2 strokes');
  await page.getByRole('button',{name:'Pencil 2 strokes for hole 17'}).click();
  await page.getByText('All Heart Club Record',{exact:true}).click();
  const earned=page.locator('#dccAllHeartRecord li');
  await expect(earned.locator('strong')).toHaveText('MATCHED THE CHALLENGE.');
  await expect(earned.locator('p')).toContainText('Hole 17 · 2 strokes');
});
test('Caddy shot logging keeps measured dispersion separate from target yardage',async({page})=>{
  await page.addInitScript(()=>localStorage.setItem('dagger_profile',JSON.stringify([{name:'7 Iron',n:3,carry:155}])));
  await checkInRock(page,'Gold · 6728 yards');
  await page.goto(launch+'yardage-preview.html?hole=1');
  await page.waitForFunction(()=>typeof document.getElementById('askHoleCaddy')?.onclick==='function');
  await page.locator('#askHoleCaddy').click();
  await expect(page.locator('#aiInput')).toBeVisible();
  await page.locator('#dccTurnShotLog').click();
  await page.getByText('Add launch-monitor measurements',{exact:true}).click();
  await page.locator('#aiShotClub').selectOption('7 Iron');
  for(const [carry,lateral] of [[155,-8],[159,0],[161,6]]){
    await page.locator('#aiShotYards').fill('175');
    await page.locator('#dccMeasuredCarry').fill(String(carry));
    await page.locator('#dccMeasuredLateral').fill(String(lateral));
    await page.locator('#aiShotQuality [data-quality="Good"]').click();
    await page.locator('#aiRecordShot').click();
  }
  await expect(page.locator('#dccMeasuredSummary')).toContainText('3 measured shots · Carry 155–161 yd · Lateral -8 to 6 yd · Median carry 159 yd');
  const records=await page.evaluate(()=>JSON.parse(localStorage.getItem('dagger_shot_log')));
  expect(records.map(row=>row.yards)).toEqual([175,175,175]);
  expect(records.map(row=>row.measurement.carryYards)).toEqual([155,159,161]);
  expect(records.every(row=>Number.isSafeInteger(row.courseContext?.roundSelectedAt))).toBe(true);
  await page.getByText('Import launch-monitor CSV',{exact:true}).click();
  const sample='club,carry_yards,lateral_yards\n7 Iron,149,-5\n7 Iron,151,0\n7 Iron,163,2';
  const importButton=page.getByRole('button',{name:'Import measured shots',exact:true});
  await page.locator('#dccLaunchMonitorCsv').fill(sample);
  await importButton.click();
  await expect(page.locator('#dccLaunchMonitorImportStatus')).toHaveText('Imported 3 measured shots.');
  await expect(page.locator('#dccMeasuredSummary')).toContainText('6 measured shots · Carry 149–163 yd');
  await page.locator('#dccLaunchMonitorCsv').fill(sample);
  await importButton.click();
  await expect(page.locator('#dccLaunchMonitorImportStatus')).toHaveText('These measured shots were already imported.');
  const imported=await page.evaluate(()=>JSON.parse(localStorage.getItem('dagger_shot_log')).slice(3));
  expect(imported).toHaveLength(3);
  expect(imported.every(row=>row.courseContext===undefined&&row.yards===undefined)).toBe(true);
  await page.getByText('Choose a launch-monitor CSV',{exact:true}).click();
  await page.getByLabel('Export file').setInputFiles({name:'session.csv',mimeType:'text/csv',
    buffer:Buffer.from('Club,Carry,Side,Total\n7i,156,-2,190')});
  await page.getByLabel('Club column').selectOption('0');
  await page.getByLabel('Carry column').selectOption('1');
  await page.getByLabel('Signed lateral column').selectOption('2');
  await page.getByLabel('Export units').selectOption('yards');
  await page.getByRole('button',{name:'Review measurements'}).click();
  await expect(page.getByText('1 measured shots for 7 Iron. Ready to save.')).toBeVisible();
  await page.getByRole('button',{name:'Save reviewed shots'}).click();
  await expect(page.getByText('Imported 1 measured shots.')).toBeVisible();
  await page.getByText('Review imported shots',{exact:true}).click();
  await page.getByLabel('Imported shot').selectOption('3');
  const review=page.getByText('Review imported shots',{exact:true}).locator('..');
  await review.getByLabel('Carry (yards)',{exact:true}).fill('165');
  await review.getByRole('button',{name:'Save correction'}).click();
  await expect(page.locator('#dccMeasuredSummary')).toContainText('Carry 149–165 yd');
  await page.getByLabel('Imported shot').selectOption('3');
  page.once('dialog',dialog=>dialog.accept());
  await review.getByRole('button',{name:'Delete imported shot'}).click();
  await expect(page.locator('#dccMeasuredSummary')).toContainText('6 measured shots · Carry 149–163 yd');

});

for (const round of [
  {course:'Shining Rock', region:'The Rock', tee:'Gold · 6728 yards', date:'2026-11-01T13:00:00Z',
    par:[4,4,5,4,3,4,4,3,5,4,4,3,5,4,3,5,4,4], offers:[7]},
  {course:'Verdae', region:'Greenville, SC', tee:'Black · 7104 yards', date:'2026-11-02T13:00:00Z',
    par:[4,3,4,4,5,3,4,4,5,4,3,4,4,5,3,4,4,5], offers:[1,11]},
]) {
  test(round.course + ' surfaces natural All Heart offers during a full round', async ({page}) => {
    test.setTimeout(90000);
    await page.clock.setFixedTime(new Date(round.date));
    await page.addInitScript(() => localStorage.setItem('dagger_setup_complete', 'true'));
    await page.goto(launch);
    await page.locator('#dcc-starter-query').fill(round.course);
    await page.locator('#dcc-starter-search').click();
    await page.locator('#dcc-starter-results button').filter({hasText:round.region}).click();
    await page.getByRole('group',{name:'Your tees'}).getByRole('button',{name:round.tee,exact:true}).click();
    await page.locator('#dcc-starter-checkin').click();
    await page.locator('#dccHomeScorecard').click();
    const offered = [];
    const moment = page.getByRole('region',{name:'All Heart Moment',exact:true});
    for (const [index,par] of round.par.entries()) {
      const hole = index + 1;
      const score = par + (hole % 3 === 1 ? 1 : 0);
      const pencil = page.getByRole('button',{name:'Pencil ' + score + ' strokes for hole ' + hole,exact:true});
      await expect(pencil).toBeVisible();
      if (await moment.count()) {
        offered.push(hole);
        if (offered.length === 1) {
          await moment.getByRole('button',{name:'Take the challenge'}).click();
          await page.reload();
          await page.locator('#dccHomeScorecard').click();
          await expect(page.getByRole('region',{name:'Accepted All Heart challenge'})).toContainText('Hole ' + hole);
        } else {
          await moment.getByRole('button',{name:'Not this hole'}).click();
          await expect(moment).toHaveCount(0);
        }
      }
      await pencil.click();
    }
    expect(offered).toEqual(round.offers);
    await page.getByText('All Heart Club Record',{exact:true}).click();
    await expect(page.locator('#dccAllHeartRecord li')).toHaveCount(1);
    await expect(page.locator('#dccAllHeartRecord li')).toContainText('Hole ' + round.offers[0] + ' ·');
    await expect(page.locator('#dcc-paper-launch')).toContainText('18/18 HOLES SCORED');
  });
}

test('Seven Lakes loads all 18 reference drawings and keeps Hole 16 Black yardage distinct', async ({page}) => {
  test.setTimeout(90000);
  await page.addInitScript(() => localStorage.setItem('dagger_setup_complete', 'true'));
  await page.goto(launch);
  await page.locator('#dcc-starter-query').fill('Seven Lakes Golf Club');
  await page.locator('#dcc-starter-search').click();
  await page.locator('#dcc-starter-results button').filter({hasText:'West End, NC'}).click();
  await page.getByRole('group',{name:'Your tees'}).getByRole('button',{name:'Black · 6856 yards',exact:true}).click();
  await page.locator('#dcc-starter-checkin').click();
  await page.goto(launch+'yardage-preview.html?hole=1');
  const yards = [520,387,424,374,184,390,199,583,417,146,531,409,379,355,531,188,402,437];
  for (const [index, distance] of yards.entries()) {
    await page.locator('#hole').selectOption(String(index+1));
    await expect(page.locator('#mapYards')).toHaveText(distance+' yds');
    await expect(page.locator('.field-sketch .route-mark')).toHaveAttribute('d',/^M/);
  }
  await page.locator('#hole').selectOption('16');
  await expect(page.locator('#mapYards')).toHaveText('188 yds');
  await expect(page.locator('.geometry-foot')).toContainText('mapped forward tee pad');
  const route = await page.locator('.field-sketch .route-mark').getAttribute('d');
  await page.locator('#watchGhost').click();
  await expect(page.locator('#ghostHoleSketch .route-mark')).toHaveAttribute('d',route);
  await expect(page.locator('#ghostMapStatus')).toContainText('does not start at the selected tee');
  await page.locator('#next').click();
  await expect(page.locator('#traces .dcc-ghost-tracer')).toHaveCount(1);
});

test('Cup De Diesel Nips trip follows ordinary score entry and survives reload',async({page})=>{
  await checkInRock(page,'Gold · 6728 yards');
  await page.locator('#dccHomeScorecard').click();
  await page.locator('.dcc-paper-close').click();
  await page.locator('body > .signature-dock').getByRole('button',{name:'Clubhouse',exact:true}).click();
  const trip=page.locator('#dcc-trip-championship');
  await page.locator('#dcc-trip-open').click();
  await trip.getByRole('button',{name:'My Trips',exact:true}).click();
  await trip.getByText('Plan a championship',{exact:true}).click();
  await trip.getByRole('textbox',{name:'Championship name'}).fill('Cup De Diesel Nips');
  await trip.locator('.trip-name').nth(0).fill('Austin');
  await trip.locator('.trip-name').nth(1).fill('Ben');
  await trip.locator('.trip-handicap').nth(0).fill('8');
  await trip.locator('.trip-handicap').nth(1).fill('3');
  await trip.getByRole('button',{name:'Add current course'}).click();
  await trip.locator('select[name="format"]').selectOption('net');
  await trip.getByRole('button',{name:'Create trip'}).click();
  await trip.getByRole('button',{name:'Link my scorecard'}).click();
  await expect(trip.getByRole('status')).toContainText('Linked');
  await trip.getByRole('button',{name:'Back to Clubhouse'}).click();
  await page.locator('#dccHomeScorecard').click();
  await page.getByRole('button',{name:'Pencil 4 strokes for hole 1',exact:true}).click();
  await page.locator('.dcc-paper-close').click();
  await page.locator('body > .signature-dock').getByRole('button',{name:'Clubhouse',exact:true}).click();
  await expect(page.locator('#dccHomeScorecard')).toContainText('Resume round');
  await expect(page.locator('#dccPerformanceProgress')).toHaveText('1/18');
  await expect(page.locator('#dccHomeUpcoming')).toContainText('Cup De Diesel Nips');
  await page.locator('#dcc-trip-open').click();
  await expect(trip.locator('#dcc-trip-ranks')).toContainText('Austin · 0/1 rounds · 1 holes posted');
  await page.reload();
  await page.locator('body > .signature-dock').getByRole('button',{name:'Clubhouse',exact:true}).click();
  await page.locator('#dcc-trip-open').click();
  await expect(trip.locator('#dcc-trip-select')).toHaveText('Cup De Diesel Nips');
  await expect(trip.locator('#dcc-trip-ranks')).toContainText('Austin · 0/1 rounds · 1 holes posted');
});

test('The Invitational compares live scorecard holes with a local match-play opponent',async({page})=>{
  await checkInRock(page,'Gold · 6728 yards');
  await page.locator('#dccHomeScorecard').click();
  await page.locator('.dcc-paper-close').click();
  await page.locator('body > .signature-dock').getByRole('button',{name:'Clubhouse',exact:true}).click();
  const trip=page.locator('#dcc-trip-championship');
  await page.getByRole('button',{name:'The Invitational',exact:true}).click();
  await trip.getByRole('button',{name:'My Trips',exact:true}).click();
  await trip.getByText('Plan a championship',{exact:true}).click();
  await trip.getByRole('textbox',{name:'Championship name'}).fill('The Weekend Cup');
  await trip.locator('.trip-name').nth(0).fill('Austin');
  await trip.locator('.trip-name').nth(1).fill('Ben');
  await trip.getByRole('button',{name:'Add current course'}).click();
  await trip.locator('select[name="format"]').selectOption('match');
  await trip.getByRole('button',{name:'Create trip'}).click();
  await trip.getByRole('button',{name:'Link my scorecard'}).click();
  await trip.locator('#dcc-trip-scoring select[name="player"]').selectOption('p1');
  await trip.getByLabel('Strokes',{exact:true}).fill('5');
  await trip.getByRole('button',{name:'Post score'}).click();
  await expect(trip.locator('#dcc-trip-ranks')).toContainText('0 holes posted');
  await expect(trip.locator('#dcc-trip-feature')).toBeHidden();
  await trip.getByText('Bounty Board',{exact:true}).click();
  const bounty=trip.locator('#dcc-trip-bounty-create');
  await bounty.getByRole('textbox',{name:'Challenge',exact:true}).fill('Opening birdie');
  await bounty.getByRole('spinbutton',{name:'Physical hole'}).fill('1');
  await bounty.getByRole('button',{name:'Add bounty'}).click();
  await expect(trip.locator('#dcc-trip-bounty-list')).toContainText('Waiting for a linked scorecard birdie');
  await trip.getByRole('button',{name:'Back to Clubhouse'}).click();
  await page.locator('#dccHomeScorecard').click();
  await page.getByRole('button',{name:'Pencil 3 strokes for hole 1',exact:true}).click();
  await page.locator('.dcc-paper-close').click();
  await page.locator('body > .signature-dock').getByRole('button',{name:'Clubhouse',exact:true}).click();
  await page.getByRole('button',{name:'The Invitational',exact:true}).click();
  await expect(trip.locator('#dcc-trip-ranks')).toContainText('1 holes posted');
  await expect(trip.locator('#dcc-trip-bounty-list')).toContainText('3 strokes on par 4');
  await expect(trip.locator('#dcc-trip-feature-title')).toHaveText('Austin vs. Ben');
  await expect(trip.locator('#dcc-trip-feature-state')).toHaveText('Austin 1 up · 17 to play');
  await expect(trip.locator('#dcc-trip-momentum circle')).toHaveCount(1);
  await trip.getByRole('button',{name:'View match',exact:true}).click();
  await expect(trip.locator('#dcc-trip-feature-holes')).toContainText('Hole 1 · Austin won');
  await trip.getByText('Club Treasury',{exact:true}).click();
  const treasury=trip.locator('#dcc-trip-treasury-form');
  await treasury.locator('select[name="kind"]').selectOption('bounty');
  await treasury.getByLabel('Dollars').fill('12.50');
  await treasury.getByLabel('Description').fill('Opening birdie award');
  await treasury.getByRole('button',{name:'Record entry'}).click();
  await expect(trip.locator('#dcc-trip-treasury-settlement')).toContainText('Club purse pays Austin $12.50');
  page.once('dialog',dialog=>dialog.accept('12.50'));
  await trip.getByRole('button',{name:'Record payment',exact:true}).click();
  await expect(trip.locator('#dcc-trip-treasury-balances')).toHaveText('All square');
  await page.reload();
  await page.locator('body > .signature-dock').getByRole('button',{name:'Clubhouse',exact:true}).click();
  await page.getByRole('button',{name:'The Invitational',exact:true}).click();
  await trip.getByText('Club Treasury',{exact:true}).click();
  await expect(trip.locator('#dcc-trip-treasury-balances')).toHaveText('All square');

});

test('The Invitational saves champions and reuses the roster for the next edition',async({page})=>{
  await checkInRock(page,'Gold · 6728 yards');
  await page.locator('body > .signature-dock').getByRole('button',{name:'Clubhouse',exact:true}).click();
  await page.getByRole('button',{name:'The Invitational',exact:true}).click();
  const trip=page.locator('#dcc-trip-championship');
  await trip.getByRole('button',{name:'My Trips',exact:true}).click();
  await trip.getByText('Plan a championship',{exact:true}).click();
  await trip.getByRole('textbox',{name:'Championship name'}).fill('Pine Valley Cup');
  await trip.locator('.trip-name').nth(0).fill('Austin');
  await trip.locator('.trip-name').nth(1).fill('Ben');
  await trip.getByRole('button',{name:'Add current course'}).click();
  await trip.getByRole('button',{name:'Create trip'}).click();
  const scoring=trip.locator('#dcc-trip-scoring');
  for(const [player,gross] of [['p0','73'],['p1','75']]){
    await scoring.locator('select[name="player"]').selectOption(player);
    await scoring.getByRole('spinbutton',{name:'Completed gross for another player'}).fill(gross);
    await scoring.getByRole('button',{name:'Post score'}).click();
  }
  page.once('dialog',dialog=>dialog.accept());
  await scoring.getByRole('button',{name:'Archive championship'}).click();
  await trip.getByText('Honors Board',{exact:true}).click();
  await expect(trip.getByRole('list',{name:'Past champions'})).toContainText('Pine Valley Cup · Austin');
  await expect(trip.getByRole('list',{name:'Lifetime standings'})).toContainText('Austin · Individual · 1 titles');
  await trip.getByRole('button',{name:'History',exact:true}).click();
  await trip.getByRole('button',{name:/Pine Valley Cup/}).click();
  await expect(trip.locator('#dcc-trip-title')).toHaveText('Pine Valley Cup');
  await trip.getByRole('button',{name:'Start next edition'}).click();
  await expect(trip.getByRole('textbox',{name:'Championship name'})).toHaveValue('Pine Valley Cup');
  await expect(trip.locator('.trip-name').nth(0)).toHaveValue('Austin');
  await expect(trip.locator('.trip-name').nth(1)).toHaveValue('Ben');
});

test('Furman checks in, scores and plays Ghost from its six-tee published scorecard',async({page})=>{
  await page.addInitScript(()=>localStorage.setItem('dagger_setup_complete','true'));
  await page.goto(launch);
  await page.locator('#dcc-starter-query').fill('Furman');
  await page.locator('#dcc-starter-search').click();
  await page.locator('#dcc-starter-results button').filter({hasText:'Furman University Golf Course'}).click();
  const tees=page.getByRole('group',{name:'Your tees'});
  await expect(tees).toContainText('Purple · 7162 yards');
  for(const label of ['Black · 6600 yards','White · 6039 yards','White/Gold · 5727 yards','Gold · 5230 yards','Lavender · 4837 yards']){
    await expect(tees).toContainText(label);
  }
  await tees.getByRole('button',{name:'White/Gold · 5727 yards',exact:true}).click();
  await page.locator('#dcc-starter-checkin').click();
  await page.locator('#dccHomeScorecard').click();
  await page.getByRole('button',{name:'Pencil 4 strokes for hole 1',exact:true}).click();
  const scores=await page.evaluate(()=>JSON.parse(localStorage.getItem('dcc_solo_scorecard_v1')).scores);
  expect(scores[0]).toBe(4);
  await page.goto(launch+'ghost-preview.html?hole=1');
  await expect(page.locator('#summary')).toContainText('Furman University Golf Course · White/Gold');
  await page.locator('#next').click();
  await expect(page.locator('#progress')).toContainText('1 stroke played');
});

test('Trip Architect turns a natural-language Pinehurst request into editable saved rounds',async({page},testInfo)=>{
 await checkInRock(page,'Gold · 6728 yards');
 await page.locator('body > .signature-dock').getByRole('button',{name:'Clubhouse',exact:true}).click();
 const capture=name=>page.screenshot({path:testInfo.outputPath(name+'.png')});
 await expect(page.getByRole('button',{name:'The Invitational',exact:true})).toBeVisible();
 await capture('01-clubhouse-entry');
 await page.getByRole('button',{name:'The Invitational',exact:true}).click();
 const trip=page.getByRole('dialog',{name:'The Invitational'});
 await capture('02-invitational');
 await expect(trip.getByRole('button',{name:/Trip Architect/})).toHaveAttribute('aria-pressed','true');
 await trip.getByLabel('Describe your golf trip').fill('A four-day Pinehurst trip starting 2027-04-12 for eight players, three rounds, $500 per person for golf.');
 await capture('03-trip-architect');
 await trip.getByRole('button',{name:'Find itinerary options'}).click();
 await expect(trip.getByRole('button',{name:'Use itinerary'})).toHaveCount(2);
 await expect(trip.locator('#dcc-trip-options')).toContainText('Green fees and availability are unverified');
 await capture('04-itinerary-options');
 await trip.getByLabel('Refine this itinerary').fill('$450 per person for golf');
 await trip.getByRole('button',{name:'Update options'}).click();
 await expect(trip.locator('#dcc-trip-options')).toContainText('Golf budget $450 per person');
 await trip.getByRole('button',{name:'Use itinerary'}).first().click();
 await expect(trip.locator('.trip-name')).toHaveCount(8);
 await trip.locator('.trip-name').first().fill('Austin');
 await trip.locator('.trip-name').first().scrollIntoViewIfNeeded();
 await capture('05-players');
 await expect(trip.locator('.trip-date').first()).toHaveValue('2027-04-12');
 await trip.locator('.trip-search').first().fill('Pinehurst No. 10');
 await trip.locator('.trip-course').first().selectOption('pinehurst-no-10-nc');
 await trip.locator('.trip-start').first().selectOption('10');
 await capture('06-round-configuration');
 await trip.getByRole('button',{name:'Create trip'}).click();
 await expect(trip.locator('#dcc-trip-itinerary')).toContainText('Pinehurst No. 10');
 await trip.getByRole('heading',{name:'Tournament HQ'}).scrollIntoViewIfNeeded();
 await capture('07-tournament-hq');
 await page.reload();
 await page.locator('body > .signature-dock').getByRole('button',{name:'Clubhouse',exact:true}).click();
 await page.getByRole('button',{name:'The Invitational',exact:true}).click();
 await expect(trip.locator('#dcc-trip-itinerary')).toContainText('Pinehurst No. 10');
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('dcc_trip_championship_v1')));
 expect(JSON.stringify(saved)).toContain('"golfBudget":450');
 expect(JSON.stringify(saved)).toContain('"courseId":"pinehurst-no-10-nc"');
});

test('Lab equipment edits the existing bag and retains previous clubs and shot records',async ({page})=>{
  await page.addInitScript(()=>{
    if(localStorage.getItem('equipment-test-seeded'))return;
    localStorage.setItem('equipment-test-seeded','1');
    localStorage.setItem('dagger_profile',JSON.stringify([{name:'7 Iron',n:4,carry:150,off:9}]));
    localStorage.setItem('dagger_shot_log',JSON.stringify([{club:'7 Iron',result:'Recorded shot'}]));
  });
  await page.goto(launch+'app/61f9e9de0a/performance-lab.html?view=equipment');
  const list=page.locator('#lab-current-equipment');
  await expect(list).toContainText('150 yd · Saved range average');
  await expect(list.locator('img')).toHaveAttribute('data-equipment-category','iron');
  const editor=page.getByRole('dialog');
  await page.getByRole('button',{name:'Add club',exact:true}).click();
  await editor.getByRole('textbox',{name:'Club name',exact:true}).fill('Mini driver');
  await editor.getByLabel('Saved carry estimate (yd)').fill('240');
  await editor.getByRole('button',{name:'Add club',exact:true}).click();
  await expect(list.locator('h3').first()).toHaveText('Mini driver');
  await expect(list.locator('article').first().locator('img')).toHaveAttribute('data-equipment-category','mini');
  await page.getByRole('button',{name:'Overview',exact:true}).click();
  await page.getByRole('combobox',{name:'Select club',exact:true}).selectOption('Mini driver');
  await expect(page.locator('#club + img')).toHaveAttribute('data-equipment-category','mini');
  await page.getByRole('button',{name:'Equipment',exact:true}).click();
  const iron=list.locator('article').filter({hasText:'7 Iron'});
  await iron.getByRole('button',{name:'Edit',exact:true}).click();
  await editor.getByLabel('Saved carry estimate (yd)').fill('157');
  await editor.getByRole('button',{name:'Edit club',exact:true}).click();
  await expect(iron).toContainText('157 yd · Saved carry estimate');
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('dagger_profile')));
  expect(saved.find(club=>club.name==='7 Iron')).toEqual({name:'7 Iron',n:4,carry:150,off:9,manualCarry:157});
  await iron.getByRole('button',{name:'Replace',exact:true}).click();
  await editor.getByRole('textbox',{name:'Club name',exact:true}).fill('8 Iron');
  await editor.getByLabel('Saved carry estimate (yd)').fill('145');
  await editor.getByRole('button',{name:'Replace club',exact:true}).click();
  await list.locator('article').filter({hasText:'Mini driver'}).getByRole('button',{name:'Retire',exact:true}).click();
  await editor.getByRole('button',{name:'Retire club',exact:true}).click();
  await page.reload();
  await expect(list.locator('h3')).toHaveText(['8 Iron']);
  await page.getByText('Former equipment',{exact:true}).click();
  await expect(page.locator('#lab-former-equipment')).toContainText('7 Iron');
  await expect(page.locator('#lab-former-equipment')).toContainText('Mini driver');
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('dagger_shot_log')))).toEqual([{club:'7 Iron',result:'Recorded shot'}]);
});


test('legacy bag tools open in the Lab and preserve tracked data through recovery',async ({page})=>{
  await page.addInitScript(()=>{
    if(localStorage.getItem('equipment-tools-fixture'))return;
    localStorage.setItem('equipment-tools-fixture','1');
    localStorage.setItem('dagger_selected_caddie','keith');
    localStorage.setItem('dagger_profile',JSON.stringify([{name:'7 Iron',carry:150,manualCarry:154,off:5,n:2}]));
    localStorage.setItem('dagger_wedges',JSON.stringify({50:48}));
    localStorage.setItem('dagger_shot_log',JSON.stringify([{club:'7 Iron',result:'Keep measured history'}]));
  });
  await page.goto(launch+'?signature=bag-tools');
  await expect(page).toHaveURL(/performance-lab\.html\?view=equipment/);
  await expect(page.getByText('Dagger Equipment Collection',{exact:true})).toHaveCount(0);
  await page.getByText('Wedge feels, range imports and backups',{exact:true}).click();
  await expect(page.getByLabel('50-yard feel')).toHaveValue('48');
  await page.getByLabel('75-yard feel').fill('72.5');
  await page.getByRole('button',{name:'Save wedge feels'}).click();
  await expect(page.locator('#lab-bag-tools-status')).toHaveText('Wedge feels saved.');
  const csv={name:'range.csv',mimeType:'text/csv',buffer:Buffer.from('Club Type,Carry Distance,Carry Deviation Distance\n7 Iron,160,-9')};
  await page.locator('#lab-import-range').setInputFiles(csv);
  await expect(page.locator('#lab-bag-tools-status')).toContainText('Imported 1 range shots');
  await page.locator('#lab-import-range').setInputFiles(csv);
  await expect(page.locator('#lab-bag-tools-status')).toContainText('already imported');
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('dagger_profile'))[0].manualCarry)).toBe(154);
  const backup={name:'old-dagger-backup.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({profile:[{name:'5 Wood',carry:211,n:3}]}))};
  page.once('dialog',dialog=>dialog.dismiss());
  await page.locator('#lab-restore-bag').setInputFiles(backup);
  await expect(page.locator('#lab-bag-tools-status')).toHaveText('Restore canceled.');
  await expect(page.locator('#lab-current-equipment h3')).toHaveText('7 Iron');
  page.once('dialog',dialog=>dialog.accept());
  await page.locator('#lab-restore-bag').setInputFiles(backup);
  await expect(page.locator('#lab-current-equipment h3')).toHaveText('5 Wood');
  const after=await page.evaluate(()=>({
   shots:JSON.parse(localStorage.getItem('dagger_shot_log')),
   wedges:JSON.parse(localStorage.getItem('dagger_wedges')),
   recovery:JSON.parse(localStorage.getItem('dagger_lab_before_restore_v1'))
  }));
  expect(after.shots[0].result).toBe('Keep measured history');
  expect(after.wedges).toEqual({50:48,75:72.5});
  expect(after.recovery.profile[0]).toMatchObject({name:'7 Iron',manualCarry:154,n:3});
  expect(after.recovery.selectedCaddie).toBe('keith');
});

test('Ticket Window returns to the same active scorecard hole',async ({page})=>{
  await checkInRock(page,'Gold · 6728 yards');
  await page.locator('#dccHomeScorecard').click();
  await page.getByRole('button',{name:'Pencil 4 strokes for hole 1',exact:true}).click();
  await expect(page.locator('#dcc-paper-progress')).toContainText('HOLE 2');
  await page.locator('[data-signature-ticket="round"]').click();
  await expect(page.locator('#dccPropHole')).toHaveValue('2');
  await page.getByRole('button',{name:'Return to round',exact:true}).click();
  await expect(page.locator('#dcc-paper-dialog')).toBeVisible();
  await expect(page.locator('#dcc-paper-progress')).toContainText('HOLE 2');
  await page.locator('#dcc-paper-dialog .dcc-paper-close').click();
  await expect(page.locator('[data-dcc-go=quick-games]')).toBeVisible();
});

test('The Grounds opens and records play in all seven game formats',async ({page})=>{
  page.on('dialog',dialog=>dialog.accept());
  await checkInRock(page,'Gold · 6728 yards');
  await page.getByRole('button',{name:'The Grounds',exact:true}).click();
  await page.locator('#dccPickMatch').click();
  await expect(page.locator('#dccSelectedGamePanel')).toBeHidden();
  await page.locator('#dccMpScore1').fill('4');
  await page.locator('#dccMpScore2').fill('5');
  await page.locator('#dccMpSave').click();
  await expect(page.locator('#dccMpProgress')).toContainText('Next hole: 2');

  async function openGame(format,heading){
    await page.locator(`#gamesMenu .game-pick[data-game="${format}"]`).click();
    await expect(page.locator('#dccMatchPlayPanel')).toBeHidden();
    await expect(page.locator('#dccSelectedGamePanel').getByRole('heading',{name:heading,exact:true})).toBeVisible();
  }
  await openGame('bingo','Bingo Bango Bongo');
  await page.locator('#gStart').click();
  await page.locator('#gBingo').selectOption({index:1});
  await page.locator('#gSave').click();
  await expect(page.locator('#gHole')).toHaveText('2');
  await expect(page.locator('#gTotal')).toHaveText('1');

  for(const format of ['vegas','wolf']){
    await openGame(format,format==='vegas'?'Vegas':'Wolf');
    await page.locator('#vwStart').click();
    for(const [index,score] of ['4','5','5','6'].entries()){
      await page.locator('#vwScores input').nth(index).fill(score);
    }
    if(format==='wolf')await page.locator('#vwPartner').selectOption({index:1});
    await page.locator('#vwSave').click();
    await expect(page.locator('#vwHole')).toHaveText('2');
    await page.locator('#vwDiscard').click();
  }
  await openGame('hammer','Hammer');
  await page.locator('#hmStart').click();
  await page.locator('#hmMult').fill('2');
  await page.locator('#hmSave').click();
  await expect(page.locator('#hmHole')).toHaveText('2');

  await openGame('robin','6-6-6 / Round Robin');
  await page.locator('#rrStart').click();
  for(const [index,score] of ['4','5','5','6'].entries()){
    await page.locator('#rrScores input').nth(index).fill(score);
  }
  await page.locator('#rrSave').click();
  await expect(page.locator('#rrHole')).toHaveText('2');

  await openGame('snake','Snake');
  await page.locator('#snStart').click();
  await page.locator('#snWho').selectOption({index:0});
  await page.locator('#snSave').click();
  await expect(page.locator('#snEvent')).toHaveText('2');
});

test('the shared masthead keeps competition and standalone navigation compact',async ({page})=>{
  await checkInRock(page,'Gold · 6728 yards');
  const mast=page.locator('header.mast.signature-masthead');
  const account=page.locator('#dccR62Account');
  await expect(account).toBeVisible();
  expect((await mast.boundingBox()).height).toBeLessThanOrEqual(60);
  await expect(page.locator('#dccR106Handicap')).toBeHidden();
  await page.locator('.signature-dock').getByRole('button',{name:'More',exact:true}).click();
  await page.locator('[data-dcc-go="ticket"]').click();
  await expect(mast).toBeHidden();
  const ticket = page.locator('.signature-destination-hero');
  await expect(ticket.getByRole('heading',{name:'Ticket Window',exact:true})).toBeVisible();
  await expect(ticket.getByRole('button',{name:'Account',exact:true})).toBeVisible();
  for(const [route,title] of [
    ['yardage-preview.html','Yardage Book'],['ghost-preview.html','House Ghost'],
    ['19th-hole.html','The 19th Hole'],['club-record.html','Club Record'],
    ['app/61f9e9de0a/performance-lab.html','The Lab']
  ]){
    await page.goto(launch+route);
    const header=page.locator('.signature-destination-hero');
    await expect(header.getByRole('heading',{name:title,exact:true})).toBeVisible();
    await expect(header.getByRole('link',{name:'Account',exact:true})).toBeVisible();
  }
  await page.getByRole('link',{name:'Account',exact:true}).click();
  await expect(page.locator('body')).toHaveAttribute('data-active-tab','settings');
});

test('Club Services opens in place and competition uses one destination menu',async ({page},testInfo)=>{
  await checkInRock(page,'Gold · 6728 yards');
  const dock=page.locator('body > .signature-dock');
  const services=page.getByRole('dialog',{name:'Club Services'});
  const menu=page.getByRole('navigation',{name:'Competition destinations'});
  await page.screenshot({path:testInfo.outputPath('clubhouse.png')});
  await dock.getByRole('button',{name:'More',exact:true}).click();
  await expect(services).toBeVisible();
  await page.screenshot({path:testInfo.outputPath('club-services.png')});
  await services.getByRole('button',{name:'Money Room',exact:true}).click();
  await expect(services).toBeHidden();
  await expect(menu).toHaveCount(1);
  await expect(menu.getByRole('button',{name:'Money Room'})).toHaveAttribute('aria-current','page');
  await expect(page.locator('#roomCreate')).toBeVisible();
  await page.locator('#roomFormat').selectOption('vegas');
  await expect(page.locator('#roomPlayers')).toHaveAttribute('placeholder','Three names, separated by commas');
  await expect(page.locator('#roomJoin')).toBeHidden();
  await page.screenshot({path:testInfo.outputPath('money-room-host.png')});
  await page.getByRole('button',{name:'Join a match',exact:true}).click();
  await expect(page.locator('#roomJoin')).toBeVisible();
  await expect(page.locator('#roomCreate')).toBeHidden();
  await page.screenshot({path:testInfo.outputPath('money-room-join.png')});
  await dock.getByRole('button',{name:'More',exact:true}).click();
  await services.getByRole('button',{name:'Close Club Services'}).click();
  await expect(page.locator('#roomJoin')).toBeVisible();
  for(const name of ['Ticket Window','Ledger','The Grounds']){
    await menu.getByRole('button',{name,exact:true}).click();
    await expect(menu).toHaveCount(1);
    await expect(menu.getByRole('button',{name,exact:true})).toHaveAttribute('aria-current','page');
    await page.screenshot({path:testInfo.outputPath(name.toLowerCase().replaceAll(' ','-')+'.png')});
  }
});

test('Competition Archive selects a record family and keeps backup controls available',async ({page},testInfo)=>{
  await checkInRock(page,'Gold · 6728 yards');
  await page.locator('[data-dcc-go="quick-games"]').click();
  const archive=page.locator('#dccSavedGamesPanel');
  await archive.locator(':scope > summary').click();
  const filter=archive.getByLabel('Competition history',{exact:true});
  await filter.selectOption({label:'House Ghost'});
  await expect(archive.locator('#dccGhostArchiveList')).toBeVisible();
  await expect(archive.locator('#roomMatchHistory')).toBeHidden();
  await filter.selectOption({label:'Money Room'});
  await expect(archive.locator('#roomMatchHistoryList')).toBeVisible();
  await expect(archive.locator('#dccGhostArchiveList')).toBeHidden();
  await archive.getByText('Backup and refresh',{exact:true}).click();
  await expect(archive.getByRole('button',{name:'Export Competition Backup'})).toBeVisible();
  await archive.scrollIntoViewIfNeeded();
  await page.screenshot({path:testInfo.outputPath('competition-archive.png')});
});

test('Signature startup covers the initial shell until the visual module mounts', async ({page}) => {
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  await page.route(/\/clubhouse-home\.js\?/, async route => {
    await gate;
    await route.continue();
  }, {times:1});
  const navigation = page.goto(launch);
  // Keep the navigation promise handled while the module response is deferred.
  void navigation.catch(() => {});
  try {
    await expect(page.getByRole('status').filter({hasText:'Opening the Clubhouse'})).toBeVisible();
    expect(await page.locator('.app-shell').evaluate(shell => getComputedStyle(shell).visibility)).toBe('hidden');
  } finally {
    release();
  }
  await navigation;
  await expect(page.locator('#signature-startup')).toBeHidden();
  await expect(page.locator('#dccClubhouseHome')).toBeVisible();
});

test('Opening Day confirms and corrects one Tour card that drives Club Record',async ({page})=>{
  await page.goto(launch+'tour.html');
  const fill=async fields=>{
    for(const [key,value] of Object.entries(fields)) await page.locator('#tour-'+key).fill(value);
  };
  await fill({season:'2026'});
  await page.getByRole('button',{name:'Enter Score',exact:true}).click();
  await fill({member:'Opening Day Golfer',date:'2026-12-06',course:'TPC Boston',tee:'Blue'});
  await page.locator('#tour-platform').selectOption('Full Swing Pro 2.0');
  await page.locator('#tour-advanced summary').click();
  await page.locator('#tour-putting').selectOption('auto');
  await page.locator('#tour-mulligans').selectOption('none');
  const scores=Array(18).fill(4);
  const csv='hole,strokes\n'+scores.map((score,i)=>[i+1,score].join(',')).join('\n');
  await page.locator('#tour-import').setInputFiles({name:'round.csv',mimeType:'text/csv',buffer:Buffer.from(csv)});
  const status=page.locator('#tour-status');
  const submit=page.getByRole('button',{name:'Sign Scorecard'});
  await expect(status).toContainText('Scorecard loaded');
  expect(await page.evaluate(()=>localStorage.getItem('dcc_solo_tour_v1'))).toBeNull();
  await submit.click();
  await expect(page.locator('#tour-signed-total')).toHaveText('72 strokes');
  await page.getByText('Return to Championship Central',{exact:true}).click();
  await page.getByRole('button',{name:'Enter Score',exact:true}).click();
  await fill({date:'2026-12-06',total:'72'});
  await submit.click();
  await expect(status).toContainText('already recorded');
  page.once('dialog', dialog=>dialog.accept());
  await page.getByText('Back to Championship',{exact:true}).click();
  await page.getByRole('button',{name:'Correct Saved Scorecard',exact:true}).click();
  await page.locator('#tour-advanced summary').click();
  scores[0]=3;
  await fill({scores:scores.join(' '),total:'71'});
  await submit.click();
  await expect(page.locator('#tour-signed-total')).toHaveText('71 strokes');
  await page.reload();
  await expect(page.locator('#tour-card')).toContainText('1 confirmed simulator rounds');
  const event=await page.evaluate(()=>JSON.parse(localStorage.getItem('dcc_solo_tour_v1')).events[0]);
  expect(event.cards).toHaveLength(1);
  expect(event.corrections[0].previous.total).toBe(72);
  await page.goto(launch+'club-record.html');
  await expect(page.getByText('Simulator Tour rounds',{exact:true}).locator('..')).toContainText('1');
  await expect(page.getByText('Simulator Tour best gross',{exact:true}).locator('..')).toContainText('71');
});

test('Opening Day Yardage Book keeps a saved hole note and opens the Caddy composer',async ({page})=>{
  await checkInRock(page,'Gold · 6728 yards');
  await page.goto(launch+'yardage-preview.html?hole=1');
  await page.getByText('My hole notes',{exact:true}).click();
  await page.getByLabel('Note for this hole').fill('Long is better than short on this approach.');
  await page.getByRole('button',{name:'Save note',exact:true}).click();
  await expect(page.locator('#member-hole-note-status')).toHaveText('Saved on this device.');
  await page.reload();
  await page.getByText('My hole notes',{exact:true}).click();
  await expect(page.getByLabel('Note for this hole')).toHaveValue('Long is better than short on this approach.');
  await page.locator('#askHoleCaddy').click();
  await expect(page.locator('#aiInput')).toBeVisible();
  await page.getByRole('button',{name:'Caddy settings'}).click();
  await expect(page.locator('#dccCaddySettings')).toBeVisible();
  await page.getByRole('button',{name:'Back to hole'}).click();
  await expect(page).toHaveURL(/yardage-preview.html\?hole=1/);
});

test('a saved Tour career resumes from Clubhouse and The Invitational remains in Club Services',async ({page})=>{
  await page.addInitScript(()=>{
    localStorage.setItem('dagger_setup_complete','true');
    if(location.pathname.endsWith('/'))localStorage.setItem('dcc_solo_tour_v1',JSON.stringify({version:1,events:[{
      eventId:'sandhills',season:2026,division:'outdoor',name:'Sandhills Classic',rounds:2,member:'Fixture golfer',
      cards:[{total:72,date:'2026-12-12',scores:Array(18).fill(4)}]
    }]}));
  });
  await page.goto(launch);
  const dock=page.locator('body > .signature-dock').first();
  await expect(dock.locator(':scope > *')).toHaveText(['Clubhouse','Play','The Tour','The Lab','More']);
  await expect(page.locator('#dcc-starter-dialog')).not.toBeVisible();
  await dock.getByRole('button',{name:'More',exact:true}).click();
  await page.locator('dialog.signature-services').getByRole('button',{name:'The Invitational',exact:true}).click();
  await expect(page.locator('#dcc-trip-championship')).toBeVisible();
  await page.keyboard.press('Escape');
  const feature=page.locator('.signature-tour-entry');
  await expect(feature).toContainText('Sandhills Classic');
  await expect(feature).toContainText('72 in round 1');
  await feature.click();
  await expect(page).toHaveURL(/event=sandhills&season=2026&division=outdoor#round/);
  await expect(page.locator('#tour-event-title')).toHaveText('Sandhills Classic');
  await expect(page.locator('.signature-dock [aria-current=page]')).toHaveText('The Tour');
});

test('Tour Headquarters opens dedicated destinations and the canonical directory on mobile',async ({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto(launch+'tour.html?season=2026');
  const navigation=page.getByRole('navigation',{name:'Tour Headquarters'});
  const buttons=navigation.getByRole('link');
  await expect(buttons).toHaveCount(6);
  const rows=await buttons.evaluateAll(links=>links.map(link=>Math.round(link.getBoundingClientRect().top)));
  expect([...new Set(rows)].map(top=>rows.filter(row=>row===top).length)).toEqual([3,3]);
  for(const destination of ['The Gazette','Calendar','Leaderboard','Standings','Champions','The Field']){
    await navigation.getByRole('link',{name:destination,exact:true}).click();
    await expect(page.locator('[data-tour-destination]:not([hidden])')).toHaveCount(1);
    await expect(page.locator('#tour-event-title')).toBeHidden();
    if(destination!=='The Field')await page.getByRole('link',{name:'Tour Headquarters'}).click();
  }
  await expect(page.locator('.tour-golfer')).toHaveCount(60);
  await page.getByRole('searchbox',{name:'Find a Golfer'}).fill('Montrose');
  await page.getByRole('link',{name:/Javier Montrose/}).click();
  await expect(page.locator('#tour-profile h3')).toHaveText('Javier Montrose');
  await page.locator('#tour-profile').getByRole('link',{name:'The Field'}).click();
  await expect(page.locator('.tour-golfer')).toHaveCount(1);
  await page.getByRole('link',{name:'Tour Headquarters'}).click();
  await expect(page.getByRole('button',{name:'Upload Scorecard'})).toBeVisible();
});

test('Play records an ordinary simulator round and displays it once in Club Record',async ({page})=>{
  await page.addInitScript(()=>localStorage.setItem('dagger_setup_complete','true'));
  await page.goto(launch);
  const starter=page.locator('#dcc-starter-dialog');
  if(await starter.isVisible())await starter.getByRole('button',{name:'Back to Clubhouse'}).click();
  await page.locator('body > .signature-dock').first().getByRole('button',{name:'Play',exact:true}).click();
  await page.getByRole('link',{name:'Simulator Round',exact:true}).click();
  await page.getByRole('button',{name:'Enter Score',exact:true}).click();
  await page.locator('#tour-course').fill('Pebble Beach');
  await page.locator('#tour-tee').fill('Blue');
  await page.locator('#tour-total').fill('72');
  await page.locator('#tour-platform').selectOption('Full Swing Pro 2.0');
  await page.locator('#tour-putting').selectOption('auto');
  await page.locator('#tour-mulligans').selectOption('none');
  await page.getByRole('button',{name:'Sign Scorecard',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Scorecard Signed'})).toBeVisible();
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('dcc_solo_tour_v1')));
  expect(saved.events).toEqual([]);
  expect(saved.practiceRounds).toHaveLength(1);
  expect(saved.practiceRounds[0].scores).toBeUndefined();
  await page.getByRole('link',{name:'Record Another Round'}).click();
  await page.getByRole('button',{name:'Enter Score',exact:true}).click();
  await expect(page.locator('#tour-platform')).toHaveValue('Full Swing Pro 2.0');
  await expect(page.locator('#tour-total')).toHaveValue('');
  await page.goto(launch+'club-record.html#stats');
  await expect(page.locator('#record-rounds').getByText('Pebble Beach',{exact:true})).toHaveCount(1);
  await expect(page.locator('#record-rounds')).toContainText('72 gross');
});

test('historical simulator cards use published and standard settings and produce a provisional index',async ({page})=>{
 await page.goto(launch+'tour.html?mode=simulator');
 for(const [index,course,gross] of [[0,'Pebble Beach','72'],[1,'Unlisted NC course','68'],[2,'Pebble Beach','69']]){
  if(index)await page.getByRole('link',{name:'Record Another Round'}).click();
  await page.getByRole('button',{name:'Enter Score',exact:true}).click();
  await page.locator('#tour-course').fill(course);
  await page.locator('#tour-tee').fill('Blue Tees');
  await page.locator('#tour-date').fill('2026-12-'+(10+index));
  await page.locator('#tour-total').fill(gross);
  if(!index){
   await page.locator('#tour-platform').selectOption('Full Swing Pro 2.0');
   await page.locator('#tour-putting').selectOption('auto');
   await page.locator('#tour-mulligans').selectOption('none');
   await page.locator('#tour-advanced summary').click();
   await expect(page.locator('#tour-difficulty-summary')).toContainText('74.9 / 144');
  }
  if(index===1)await page.locator('#tour-fallback-par').fill('72');
  await page.getByRole('button',{name:'Sign Scorecard',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Scorecard Signed'})).toBeVisible();
 }
 await expect(page.locator('#tour-signed-handicap')).toContainText('Provisional');
 await page.getByRole('link',{name:'View Club Record'}).click();
 await expect(page.locator('#record-simulator-index')).toContainText('Provisional');
 await page.getByText('Calculation and recent differentials').click();
 await expect(page.locator('#record-simulator-differentials')).toContainText('Standard Dagger Settings (72/113)');
 await expect(page.locator('#record-simulator-differentials')).toContainText('Published outdoor reference (74.9/144)');
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('dcc_solo_tour_v1')));
 expect(saved.practiceRounds).toHaveLength(3);
 expect(saved.events).toEqual([]);
});
