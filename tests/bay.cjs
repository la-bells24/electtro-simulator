// Play through the story using only the buttons, sliders and live readings.
const assert = require('node:assert/strict');
const {chromium, webkit, firefox} = require('playwright');
const browserType = process.env.BROWSER || 'chromium';
const base = process.env.URL || 'http://127.0.0.1:4173/';
const sizes = (process.env.SIZES || '1440x900,390x844').split(',');
const order = ['solar','radio','wind','crane','boat','pump','magnet','drone','lighthouse'];

async function check(browser, size) {
  const [width,height] = size.split('x').map(Number), touch = width < 1100;
  const page = await browser.newPage({viewport:{width,height}, hasTouch:touch,
    isMobile:touch && browserType !== 'firefox', reducedMotion:touch?'reduce':'no-preference'});
  page.setDefaultTimeout(16000);
  const errors = [];
  page.on('pageerror', e=>errors.push(e.stack));
  page.on('console', m=>{if (m.type()==='error') errors.push(m.text())});
  page.on('response', r=>{if (!r.ok() && r.status()!==304) errors.push(r.status()+' '+r.url())});
  if (browserType==='chromium') await page.addInitScript(()=>{
    // Observe the real Web Audio sources, including their short fade-outs.
    const sources = new Set();
    for (const type of [AudioBufferSourceNode,OscillatorNode]) {
      const start = type.prototype.start;
      type.prototype.start = function(...args) {
        sources.add(this);
        this.addEventListener('ended',()=>sources.delete(this),{once:true});
        return start.apply(this,args);
      };
    }
    window.storySounds = ()=>[...sources].filter(s=>s.loop || s.frequency?.value===690).length;
  });
  async function hear(count) {
    if (browserType==='chromium') await page.waitForFunction(n=>window.storySounds()===n,count);
  }
  const el = s=>page.locator(s).filter({visible:true}).first();
  const text = s=>el(s).innerText();
  const click = async s=>{
    await (touch ? el(s).tap() : el(s).click());
    assert.deepEqual(errors, [], s+' produced errors: '+errors.join('\n'));
  };
  const act = action=>click('[data-action="'+action+'"]');
  const select = (field,value)=>click('#bay [data-field="'+field+'"][data-value="'+value+'"]');
  const pressed = field=>el('#bay [data-field="'+field+'"][aria-pressed=true]').getAttribute('data-value');
  const run = ()=>act('bayRun');
  const signal = type=>click('[data-signal="'+type+'"]');
  const status = name=>el('.bay-lab[data-status="'+name+'"]').waitFor();
  const progress = ()=>el('.bay-progress progress').evaluate(p=>p.value);
  const saved = ()=>page.evaluate(()=>JSON.parse(localStorage.getItem('spark-lab-v1')));
  const snap = async name=>{
    if (process.env.QA) await page.screenshot({path:process.env.QA+'/bay-'+name+'-'+size+'.png',fullPage:true});
  };
  const slide = async (id,target)=>{
    const input = el('#bay-'+id);
    const {value,step} = await input.evaluate(i=>({value:i.valueAsNumber,step:Number(i.step)}));
    await input.focus();
    for (let n=0;n<Math.abs(target-value)/step;n++) {
      await page.keyboard.press(target>value?'ArrowRight':'ArrowLeft');
    }
    assert.equal(await input.inputValue(),String(target));
  };
  async function fits() {
    const overflow = await page.evaluate(()=>{
      const issues = [];
      if (document.documentElement.scrollWidth > innerWidth) issues.push('page');
      for (const node of document.querySelectorAll('dialog[open],#bay button,nav button,.bay-meters strong,.bay-heading h2')) {
        if (node.clientWidth && node.scrollWidth > node.clientWidth + 2) issues.push(node.innerText);
      }
      return issues;
    });
    assert.deepEqual(overflow,[],size+' clipped controls: '+overflow);
    assert.deepEqual(errors,[]);
  }
  async function chapter(id) {
    await el('.bay-lab[data-lab="'+id+'"]').waitFor();
    assert.ok(page.url().endsWith('#story/'+id));
    await status('ready');
    assert.equal(await progress(),0);
    assert.equal(await page.locator('.bay-meters strong').count(),3);
    assert.ok(await el('.bay-window svg').isVisible());
    assert.ok(await el('.bay-story-line p,.bay-intro p').isVisible());
    assert.ok(await el('[data-action=bayHint]').isVisible());
    await fits();
  }
  async function finish(id) {
    await status('done');
    await el('.bay-guide .success').waitFor();
    const n=order.indexOf(id)+1;
    assert.equal(await progress(),1);
    assert.match(await text('.bay-count'),new RegExp(n+' / 9'));
    const profile = (await saved()).profiles[0];
    assert.deepEqual(profile.bay.completed,order.slice(0,n));
    assert.deepEqual(profile.stars,[]);
    await fits();
    await snap(id+'-solved');
    if (n<9) {
      await click('.bay-guide [data-action=bayLab]');
      await chapter(order[n]);
    }
  }
  try {
    await page.goto(base,{waitUntil:'domcontentloaded'});
    await page.evaluate(()=>document.fonts.ready);
    await click('nav [data-action=bay]');
    assert.equal(await page.locator('.bay-card').count(),9);
    assert.match(await text('.bay-hero'),/Bring Pip Home/);
    await fits();
    await click('.bay-links .primary');
    assert.match(await text('dialog'),/Lantern Night/);
    await fits();
    await click('dialog .primary');
    await chapter('solar');
    await act('bayHint');
    assert.match(await text('dialog'),/60°/);
    await click('dialog .primary');
    await act('bayLearn');
    assert.match(await text('dialog'),/screen/);
    await act('dismiss');
    await click('[data-action=bayFact][data-field=tilt]');
    assert.match(await text('dialog'),/degrees/);
    await page.keyboard.press('Escape');
    await select('sky',1);
    await select('panels',3);
    await select('load',0);
    await click('[data-field=tilt][data-dir="1"]');
    assert.equal(await el('#bay-tilt').inputValue(),'5');
    await slide('tilt',60);
    await run();
    await page.waitForFunction(()=>document.querySelector('#bay progress').value>0.08);
    await run();
    await status('paused');
    const frozen = await progress();
    await click('.bay-heading [data-action=bayRead]');
    assert.match(await text('dialog'),/The last patch of sun/);
    await click('dialog .primary');
    assert.equal(await progress(),frozen);
    await run();
    await finish('solar');

    await run();
    await hear(1);
    await act('sound');
    await hear(0);
    await act('sound');
    await hear(1);
    await select('aerial',1);
    await select('filter',0.4);
    await select('gain',2);
    await slide('station',96);
    await hear(2);
    await page.waitForFunction(()=>document.querySelector('#bay progress').value>0.06);
    await click('.bay-meters');
    await act('dismiss');
    await status('paused');
    await hear(0);
    await click('[data-field=station][data-dir="1"]');
    assert.equal(await progress(),0);
    await click('[data-field=station][data-dir="-1"]');
    await run();
    await finish('radio');

    await select('diameter',4);
    await select('wind',12);
    await slide('pitch',20);
    await run();
    await page.waitForFunction(()=>parseFloat(document.querySelector('.bay-meters strong').innerText)>1);
    assert.equal(await progress(),0);
    await select('generator',1);
    await finish('wind');
    console.log(size,'solar, radio, wind, live adjustments and pauses passed');

    await select('voltage',24);
    await select('drum',5);
    await select('ropes',2);
    await run();
    await page.waitForFunction(()=>document.querySelector('#bay-value').textContent==='Across');
    await select('lever','cross');
    await page.waitForFunction(()=>document.querySelector('#bay-value').textContent==='Lower');
    await select('lever','lower');
    await finish('crane');

    await select('motor',360);
    await select('tide',0);
    await run();
    await status('paused');
    assert.match(await text('.bay-feedback'),/bumper/);
    assert.equal(await progress(),0.75);
    await select('throttle','slow');
    await run();
    await finish('boat');

    await select('voltage',24);
    await select('hose',36);
    await select('outlet',0.5);
    await select('leak',0);
    await run();
    await finish('pump');
    console.log(size,'crane, boat, dock recovery and pump passed');

    await slide('voltage',9);
    assert.match(await text('.bay-feedback'),/safety switch/);
    await select('turns',500);
    await select('core',1);
    await select('gap',5);
    await slide('voltage',6);
    await run();
    await finish('magnet');

    await select('motor',60);
    await select('battery',24);
    await select('diameter',20);
    await run();
    await page.waitForFunction(()=>parseFloat(document.querySelector('#bay-value').innerText)>=5.1);
    await select('flight','hover');
    await finish('drone');

    assert.ok(await el('[data-signal=short]').isDisabled());
    await run();
    assert.ok(await el('[data-signal=long]').isDisabled());
    await select('voltage',12);
    await select('lens',3);
    await slide('aim',18);
    await signal('short');
    await hear(1);
    await signal('clear');
    assert.equal(await page.locator('#bay-pattern .blank').count(),3);
    for(const f of ['long','short','short']) await signal(f);
    await page.waitForFunction(()=>document.querySelector('.bay-feedback').innerText.includes('Nearly'));
    assert.equal(await progress(),0);
    for(const f of ['short','short','long']) await signal(f);
    await finish('lighthouse');
    await hear(0);
    await click('.bay-guide .primary');
    assert.match(await text('dialog'),/A letter for you/);
    await fits();
    await snap('ending');
    await click('dialog .primary');
    assert.match(await text('dialog'),/footprints/);
    assert.equal(await page.locator('dialog .bay-print').count(),9);
    await fits();
    await snap('letter');
    await click('dialog .primary');
    assert.equal(await page.locator('.bay-card.solved').count(),9);
    await snap('home');
    console.log(size,'magnet, drone, lighthouse signals and ending passed');

    await page.reload();
    await el('.bay-index').waitFor();
    await click('.bay-links .bay-read');
    for (let i=1;i<=9;i++) {
      await click('dialog .primary');
      assert.match(await text('.bay-page-label'),new RegExp('Chapter '+i));
      await fits();
    }
    await click('dialog .primary');
    assert.match(await text('#dialog-title'),/A letter for you/);
    await click('dialog .primary');
    await click('dialog .primary');
    await click('.bay-card[data-id=drone]');
    assert.equal(await pressed('flight'),'up');
    assert.equal(await pressed('battery'),'24');
    await run();
    await act('bayReset');
    await status('ready');
    assert.equal(await pressed('battery'),'12');
    await click('.bay-back');
    for (const index of [1,2,3,0]) {
      await click('#bay [data-action=profiles]');
      await click('[data-action=player][data-i="'+index+'"]');
      assert.equal(await page.locator('.bay-card.solved').count(),index?0:9);
      assert.equal((await saved()).player,index);
    }
    await click('.bay-card[data-id=solar]');
    assert.equal(await pressed('panels'),'3');
    await run();
    await status('done');
    await run();
    await status('running');
    await act('bayReset');
    assert.equal(await pressed('panels'),'1');
    assert.equal((await saved()).profiles[0].bay.completed.length,9);
    await page.goBack();
    await el('.bay-index').waitFor();
    await page.goForward();
    await chapter('solar');
    await page.goto(base+'#wind');
    await el('#guide .task').waitFor();
    assert.match(await text('#guide'),/Make a breeze/);
    await page.goto(base+'#story/wind');
    await chapter('wind');
    await run();
    await click('nav [data-action=bike]');
    await el('#bike-kit,#bike .bike-kit').waitFor();
    assert.equal(new URL(page.url()).hash,'');
    await click('nav [data-action=bench]');
    assert.equal(await page.locator('.device.working').count(),2);
    assert.equal(await text('#score span'),'0');
    assert.deepEqual(errors,[]);
    console.log(size,'storybook, profiles, persistence, replay, reset and direct links passed');
  } catch (error) {
    await snap('failed');
    console.error(size, page.url(), errors);
    throw error;
  } finally { await page.close(); }
}

(async()=>{
  const browser = await {chromium,webkit,firefox}[browserType].launch(browserType==='chromium'&&process.env.CHROME?{executablePath:process.env.CHROME}:{});
  try { for (const size of sizes) await check(browser,size); }
  finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1});
