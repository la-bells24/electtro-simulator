// Run against the local server or the published site in clean browser profiles.
const assert = require('node:assert/strict');
const {chromium,webkit,firefox} = require('playwright');
const browserType=process.env.BROWSER||'chromium';
const base = process.env.URL || 'http://127.0.0.1:4173/';
const sizes=(process.env.SIZES||'1440x900,390x844,1024x768').split(',');
// The two halves play side by side. PART=bench or PART=challenges picks one.
const halves=(process.env.PART||'bench,challenges').split(',');

async function check(browser,size,half){
  const [width,height]=size.split('x').map(Number);
  const touch=width<=1100;
  const page=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch&&browserType!=='firefox',reducedMotion:'reduce'});
  const errors=[];
  page.setDefaultTimeout(12000);
  page.on('pageerror',e=>{errors.push(e.stack);console.error(e)});
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  page.on('response',r=>{if(!r.ok() && r.status()!==304)errors.push(r.status()+' '+r.url())});
  const el=s=>page.locator(s).filter({visible:true}).first();
  const text=s=>el(s).innerText();
  const click=async s=>{
    await (touch?el(s).tap():el(s).click());
    assert.deepEqual(errors,[],s+' produced an error '+errors.join('\n'));
  };
  const act=(action,selector='')=>click('[data-action="'+action+'"]'+selector);
  const go=name=>click('nav [data-action="'+name+'"]');
  const mode=name=>click('[data-mode="'+name+'"]');
  const count=async n=>assert.equal(await page.locator('.device').count(),n);
  const starCount=async n=>assert.equal(await text('#score span'),String(n));
  const voltage=async v=>{
    await click('#dial-display');await click('[data-v="'+v+'"]');
    if(await el('dialog').isVisible())await click('.voltage-panel [data-action=dismiss]');
    assert.equal(await text('#volts'),v.toFixed(1));
  };
  const part=async key=>{
    await click('#parts-key');
    assert.equal(await page.locator('#parts .part-tile').count(),17);
    await click('#parts [data-kind="'+key+'"]');
    assert.equal(await el('#parts-key').getAttribute('aria-expanded'),'false');
  };
  const connect=async (a,b)=>{
    await click('[data-pin="'+a+'"]');await click('[data-pin="'+b+'"]');
  };
  const partReadings=i=>page.locator('.device[data-index="'+i+'"] .part-values [data-quantity]').allTextContents();
  const meters=()=>page.locator('#meters .meter').evaluateAll(buttons=>buttons.map(button=>[
    button.querySelector('strong').textContent,
    Number(button.querySelector('.scale text:last-child').textContent),
    parseFloat(button.querySelector('.needle').style.transform.slice(7))
  ]));
  const unpowered=['0 V','0 A','0 W'];
  const starter=async()=>{
    await count(2);assert.equal(await text('#volts'),'12.0');
    assert.deepEqual(await partReadings(0),['12 V','0.5 A','6 W']);
    assert.deepEqual(await partReadings(1),['12 V','0.25 A','3 W']);
    assert.equal(await text('#meters .meter:nth-child(2) strong'),'0.75 A');
    assert.equal(await text('#meters .meter:nth-child(3) strong'),'9 W');
    assert.equal(await page.locator('.device.working').count(),2);
    assert.equal(await el('#power').getAttribute('aria-checked'),'true');
  };
  try{
    await page.goto(base,{waitUntil:'domcontentloaded',timeout:30000});
    await page.evaluate(()=>document.fonts.ready);
    if(half==='bench'){
      await starter();await starCount(0);
      assert.deepEqual(await meters(),[['12 V',15,30],['0.75 A',1,25],['9 W',10,40]]);
      assert.equal(await page.locator('#meters .digits').count(),3);
      await el('#parts-key').focus();
      await page.keyboard.press('Enter');
      assert.equal(await el('#parts .part-tile').evaluate(b=>b===document.activeElement),true);
      await page.keyboard.press('Escape');
      assert.equal(await el('#parts-key').evaluate(b=>b===document.activeElement),true);
      await page.keyboard.press('Enter');
      await page.keyboard.press('Escape');
      assert.equal(await el('#parts-key').getAttribute('aria-expanded'),'false');
      await click('#quick-parts [data-kind=fan]');await count(3);
      assert.deepEqual(await meters(),[['12 V',15,30],['1 A',1,50],['12 W',20,10]]);
      await act('undo');await starter();
      if(!touch){
        async function dragPart(from,to){
          const start=await el(from).boundingBox(),end=await el(to).boundingBox();
          await page.mouse.move(start.x+start.width/2,start.y+start.height/2);
          await page.mouse.down();
          await page.mouse.move(end.x+end.width/2,end.y+end.height/2,{steps:10});
          await page.mouse.up();
        }
        // Drop where the open drawer would otherwise cover the empty mat.
        await act('clear');
        await click('#parts-key');
        await dragPart('#parts [data-kind=lamp]','#empty');
        await count(1);
        assert.equal(await el('#parts-key').getAttribute('aria-expanded'),'false');
        await dragPart('#quick-parts [data-kind=fan]','.device .item');
        await count(1);
        assert.equal(await el('.device').getAttribute('data-part'),'fan');
        await act('save');await act('starter');await starter();
      }
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
      await mode('series');
      assert.equal(await text('#meters .meter:nth-child(2) strong'),'0.167 A');
      assert.deepEqual(await partReadings(0),['4 V','0.167 A','0.667 W']);
      assert.deepEqual(await partReadings(1),['8 V','0.167 A','1.333 W']);
      await click('.meter');assert.match(await text('table'),/4 V[\s\S]*8 V/);await act('dismiss');
      await act('toggle','[data-i="0"]');assert.equal(await page.locator('.working').count(),0);
      assert.deepEqual(await partReadings(0),['12 V','0 A','0 W']);
      assert.deepEqual(await partReadings(1),unpowered);
      await act('closeLoop');
      await mode('parallel');await starter();
      await voltage(48);assert.equal(await page.locator('.device.burnt').count(),2);
      assert.deepEqual(await partReadings(0),['48 V','0 A','0 W']);
      assert.deepEqual(await partReadings(1),['48 V','0 A','0 W']);
      assert.equal(await page.locator('.burnt .burn-burst.pop').count(),1);
      assert.equal(await page.locator('.burnt .burn-burst.fizz').count(),1);
      assert.equal(await page.locator('.burnt .crank,.burnt .holder').count(),0);
      assert.ok(await el('[data-action=undo]').isDisabled());
      await click('#guide [data-action=repairVoltage]');
      assert.equal(await text('#volts'),'12.0');
      assert.equal(await page.locator('.working').count(),0);
      assert.deepEqual(await partReadings(0),['12 V','0 A','0 W']);
      assert.deepEqual(await partReadings(1),['12 V','0 A','0 W']);
      await click('.repair');
      assert.equal(await page.locator('.working').count(),1);
      await click('.repair');await starter();
      await voltage(0);assert.equal(await text('.meter strong'),'0 V');await click('#dial');await voltage(12);
      await click('#power');assert.equal(await el('#power').getAttribute('aria-checked'),'false');
      assert.deepEqual(await meters(),[['0 V',15,-50],['0 A',1,-50],['0 W',10,-50]]);
      assert.deepEqual(await partReadings(0),unpowered);
      assert.deepEqual(await partReadings(1),unpowered);
      await click('#power');
      await act('lower');assert.equal(await text('#volts'),'11.0');await act('raise');await starter();
      await act('clear');await count(0);await act('undo');await starter();await act('redo');await count(0);
      await part('lamp');await mode('wire');
      await connect(0,2);assert.equal(await page.locator('.working').count(),0);
      assert.deepEqual(await partReadings(0),unpowered);
      await connect(3,1);assert.equal(await page.locator('.working').count(),1);
      assert.deepEqual(await partReadings(0),['12 V','0.5 A','6 W']);
      await connect(0,1);assert.match(await text('#guide'),/BOOM! The supply blew up/);
      assert.ok(await el('.blast .burn-burst.boom').count());
      assert.ok(await el('[data-action=undo]').isDisabled());
      // It stays broken after a reload, and a new one waits for the short to go.
      await page.reload();await el('#supply.blown').waitFor();
      await click('#power');assert.match(await text('dialog'),/short circuit/);
      await click('dialog [data-action=fixShort]');
      assert.equal(await page.locator('#supply.blown').count(),1);
      assert.equal(await page.locator('.working').count(),0);
      await click('.fix-source');
      assert.equal(await page.locator('#supply.blown').count(),0);
      assert.equal(await page.locator('.working').count(),1);
      await act('wireList');await click('dialog [data-action=unwire]');await act('dismiss');
      assert.equal(await page.locator('.working').count(),0);
      await act('undo');await act('save');await act('saveNew');await act('clear');await count(0);
      await act('save');await act('load');await count(1);
      assert.equal(await page.locator('.working').count(),1);
      await page.reload();await count(1);assert.equal(await page.locator('.working').count(),1);
      await act('save');await act('starter');await starter();
      await part('bulb');await count(3);
      assert.match(await text('#guide'),/Small bulb burned out![\s\S]*12 V[\s\S]*6 V/);
      assert.equal(await page.locator('.working').count(),2);
      await click('#power');await click('#power');await voltage(6);
      assert.equal(await page.locator('.burnt').count(),1);
      await act('save');await act('saveNew');
      await page.reload();await count(3);
      assert.equal(await page.locator('.burnt').count(),1);
      assert.equal(await page.locator('.burn-burst').count(),0);
      await part('bulb');await count(3);
      assert.equal(await page.locator('.working').count(),3);
      await act('save');await act('load','[data-i="1"]');
      assert.equal(await page.locator('.burnt').count(),1);
      await click('.repair');await part('motor');await count(4);
      assert.deepEqual(await partReadings(2),['6 V','0.2 A','1.2 W']);
      assert.deepEqual(await partReadings(3),['6 V','0.4 A','2.4 W']);
      await part('turbo');await act('swap','[data-i="2"]');await count(4);
      await act('remove','[data-i="1"]');await count(3);
      await act('save');await act('starter');await starter();
      console.log(size,'burnout, cutoff, persistence and replacement passed');
      await act('sound');assert.equal(await el('#sound').getAttribute('aria-pressed'),'false');
      await act('help');await act('profiles');await act('player','[data-i="1"]');await starter();
      await click('#power');await act('help');await act('profiles');await act('player','[data-i="0"]');await starter();
      await go('bike');await act('ride');
      await page.waitForFunction(()=>Number(document.querySelector('#speed').textContent)>0);
      await act('ride');await act('grade','[data-value="12"]');await act('ride');
      assert.equal(await text('#speed'),'0.0');await act('grade','[data-value="0"]');
      for(const id of ['motor','battery','controller'])await act('attach','[data-part="'+id+'"]');
      assert.equal(await text('#drive-label'),'Electric');
      await act('ride');await page.waitForFunction(()=>Number(document.querySelector('#speed').textContent)>0);
      await go('bench');await starter();
      console.log(size,'supply, circuit, manual wiring, saves, profiles and bike passed');
      return;
    }
    // Challenges must leave this electric bike alone.
    await go('bike');
    for(const id of ['motor','battery','controller'])await act('attach','[data-part="'+id+'"]');
    await go('challenges');assert.equal(await page.locator('.challenge').count(),28);
    await act('mission','[data-id=first]');await act('hint');await act('dismiss');
    await act('leaveMission');await go('bench');await starter();await starCount(0);
    await go('challenges');await act('mission','[data-id=first]');
    const next=async n=>{
      await el('.task.success').waitFor({timeout:12000});
      await starCount(n);
      await act('nextMission');
    };
    await click('#power');await next(1);
    await voltage(12);await next(2);
    await act('details');await el('#pitch').focus();await page.keyboard.press('End');await act('dismiss');await next(3);
    await part('fan');await next(4);
    await mode('series');await voltage(12);await next(5);
    await act('toggle','[data-i="0"]');await next(6);
    await act('details','[data-i="1"]');await act('ohms','[data-r="24"]');await act('dismiss');await next(7);
    await part('lift');await next(8);
    await connect(0,2);await connect(1,3);await next(9);
    await connect(0,3);await connect(1,2);await next(10);
    for(const id of ['motor','battery','controller'])await act('attach','[data-part="'+id+'"]');
    await act('ride');await next(11);
    await act('gear','[data-value="climb"]');await act('ride');await next(12);
    await click('#power');
    assert.equal(await page.locator('.burnt').count(),1);
    assert.equal(await page.locator('.working').count(),1);
    await act('hint');await act('dismiss');
    await click('.repair');await click('dialog [data-action=repairVoltage]');
    await starCount(12);
    assert.equal(await page.locator('.burnt').count(),1);
    await click('dialog [data-action=replace]');
    await page.waitForFunction(()=>document.querySelectorAll('.device.working').length===2&&
      document.querySelector('.device .item').getBoundingClientRect().width>=80);
    await next(13);
    assert.equal(await el('#wire-panel').getAttribute('data-state'),'loose');
    await click('.wire-cutaway');await starCount(13);
    await click('[data-contact="tight"]');await next(14);
    assert.equal(await page.locator('.device.working').count(),0);
    await click('.wire-flag.cut');await click('.wire-cutaway');await next(15);
    assert.match(await text('#guide'),/364 rpm/);
    await act('cableOptions');await click('[data-field="area"][data-value="1"]');await act('applyCable');await next(16);
    assert.equal(await text('#test-value'),'12.00 V');
    for(const n of [2,3])await click('[data-test-pin="'+n+'"]');
    assert.equal(await text('#test-value'),'6.00 V');await next(17);
    assert.equal(await text('#test-value'),'30.00 Ω');
    assert.equal(await page.locator('.wire-flag,.cable.fault').count(),0);
    for(const [a,b] of [[0,2],[3,4],[5,1]]){
      for(const n of [a,b])await click('[data-test-pin="'+n+'"]');
      if(await text('#test-value')==='OL')break;
      assert.equal(await text('#test-value'),'0.00 Ω');
    }
    assert.match(await text('#guide'),/found the break/);
    await click('#guide [data-action=inspectWire]');
    assert.equal(await text('#wire-state'),'Broken wire');
    await click('.wire-cutaway');await starCount(17);
    await click('#power');await next(18);
    // Each press gives the fan a flick. The bulb needs a few volts.
    await el('.device[data-part=fan] .crank').focus();await page.keyboard.press('Enter');
    await next(19);
    // The LED is in backwards. Turning it around lights it.
    assert.match(await text('#guide'),/back to front/i);
    await act('turn','[data-i="0"]');await next(20);
    // Hold the fan until the bulb is bright enough. A key works like a finger.
    await el('.device[data-part=fan] .holder').focus();await page.keyboard.down('Enter');
    await el('.task.success').waitFor();await page.keyboard.up('Enter');await next(21);
    // Brake early, then roll on in short steps until the wheel is in the box.
    await act('ride');
    await page.waitForFunction(()=>parseFloat(document.querySelector('#distance').textContent)>=33);
    await el('.brake-key').focus();
    for(let n=0;n<8&&!await page.locator('#bike-guide .task.success').count();n++){
      await page.keyboard.down('Enter');
      await page.waitForFunction(()=>document.querySelector('#bike-guide .task.success')||parseFloat(document.querySelector('#speed').textContent)===0);
      await page.keyboard.up('Enter');
      if(!await page.locator('#bike-guide .task.success').count()){await page.waitForTimeout(250)}
    }
    await next(22);
    // At 12 V the 3 kg load is too heavy. Picking a stop alone earns nothing.
    await act('details');await click('dialog [data-height="50"]');
    await starCount(22);assert.equal(await text('.hoist-reading'),'0 cm');
    await voltage(18);await next(23);
    // Each flick stores a little more height, even in reduced motion.
    await el('.device[data-part=fan] .crank').focus();
    for(let i=0;i<20&&!await page.locator('#guide .task.success').count();i++){
      await page.keyboard.press('Enter');await page.waitForTimeout(240);
    }
    await next(24);
    // Build up speed and cut power. No animated scenery is needed to play.
    await act('hint');await act('dismiss','[data-show=step]');
    await el('#throttle.look-here').waitFor();
    const lever=el('#throttle');
    assert.equal(await lever.inputValue(),'0');
    await lever.press('End');
    await page.waitForFunction(()=>document.querySelector('#drive-label').textContent==='Pull to 0%');
    await lever.press('Home');
    await page.waitForFunction(()=>document.querySelector('#course progress').value>0);
    assert.equal(await text('#watts'),'5 W');
    assert.equal(await el('#pavement').getAttribute('transform'),'translate(0 0)');
    const finish=page.locator('#coast-finish');
    assert.equal(await finish.getAttribute('visibility'),'hidden');
    await starCount(24);
    await el('#bike-guide .task.success').waitFor();
    assert.equal(await finish.getAttribute('transform'),'translate(565 0)');
    assert.equal(await text('#target'),'12 / 12 m');
    await next(25);
    // Tap the middle mark, then move up one quarter after the first hold.
    assert.equal(await lever.inputValue(),'0');
    assert.match(await text('#target'),/13–16/);
    await click('#throttle');
    await page.waitForFunction(()=>document.querySelector('#throttle').value==='50');
    await page.waitForFunction(()=>document.querySelector('#target').textContent.includes('22–27'),null,{timeout:25000});
    await starCount(25);
    await act('hint');
    const pausedAt=await text('#distance');
    await page.waitForTimeout(450);
    assert.equal(await text('#distance'),pausedAt);
    await page.keyboard.press('Escape');
    await page.locator('dialog').waitFor({state:'hidden'});
    assert.match(await text('#target'),/22–27/);
    assert.equal(await lever.inputValue(),'50');
    for(let i=0;i<5;i++)await lever.press('ArrowUp');
    assert.equal(await lever.inputValue(),'75');
    await el('#bike-guide .task.success').waitFor({timeout:25000});
    assert.equal(await lever.inputValue(),'0');
    await next(26);
    await click('.plunger');await click('.plunger');await el('.plunger').press('l');await next(27);
    await el('.plunger').focus();await page.keyboard.down('Enter');
    await page.waitForFunction(()=>document.querySelector('.catch-scale.in-zone'));
    await page.keyboard.up('Enter');await next(28);
    await go('bench');await starter();await starCount(28);
    await page.reload();await starter();await starCount(28);
    await go('challenges');assert.equal(await page.locator('.challenge.won').count(),28);
    await act('mission','[data-id=first]');await click('#power');await starCount(28);await act('leaveMission');
    await go('bike');assert.equal(await text('#drive-label'),'Electric');
    assert.equal(await lever.inputValue(),'0');
    assert.equal(await page.locator('#course').isVisible(),false);
    await go('bench');await starter();
    // Leaving mid-spin must not try to turn a part on an empty desk.
    await act('clear');await go('challenges');await act('mission','[data-id=hand-crane]');
    await click('.crank');await el('.device.making').waitFor();
    await act('leaveMission');await go('bench');await count(0);
    await act('undo');await starter();await starCount(28);
    assert.deepEqual(errors,[]);
    console.log(size,'all 28 challenges and saved progress passed');
  }catch(e){
    if(process.env.QA)await page.screenshot({path:process.env.QA+'/fail-'+half+'-'+size+'.png',fullPage:true});
    console.error(size,errors);throw e;
  }finally{await page.close()}
}

(async()=>{
  const engine={chromium,webkit,firefox}[browserType];
  const browser=await engine.launch(browserType==='chromium'&&process.env.CHROME?{executablePath:process.env.CHROME}:{});
  try{
    for(const size of sizes)await Promise.all(halves.map(half=>check(browser,size,half)));
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
