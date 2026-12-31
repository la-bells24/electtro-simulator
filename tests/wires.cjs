// Exercise the on-screen tools with real clicks, drags, and browser audio.
const assert=require('node:assert/strict');
const {chromium,webkit,firefox}=require('playwright');
const browserType=process.env.BROWSER||'chromium';
const base=process.env.URL||'http://127.0.0.1:4173/';
const sizes=(process.env.SIZES||'1440x900,390x844,320x568,1024x768').split(',');

async function run(browser,size){
  const [width,height]=size.split('x').map(Number),touch=width<1100;
  const page=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch&&browserType!=='firefox'});
  page.setDefaultTimeout(10000);
  const errors=[];
  page.on('pageerror',e=>{errors.push(e.stack);console.error(e)});
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text())});
  page.on('response',r=>{if(!r.ok()&&r.status()!==304)errors.push(r.status()+' '+r.url())});
  const cdp=touch&&browserType==='chromium'?await page.context().newCDPSession(page):null;
  await page.addInitScript(()=>{
    window.chirps=0;
    if(window.OscillatorNode){
      const start=OscillatorNode.prototype.start;
      OscillatorNode.prototype.start=function(...args){
        if(this.frequency.value===1120)window.chirps++;
        return start.apply(this,args);
      };
    }
    const pending=new Set();
    const install=window.setInterval,remove=window.clearInterval;
    window.setInterval=(fn,delay,...args)=>{
      const id=install(fn,delay,...args);
      if(delay===660||delay===120)pending.add(id);
      return id;
    };
    window.clearInterval=id=>{pending.delete(id);return remove(id)};
    window.liveTimers=()=>pending.size;
  });
  const el=s=>page.locator(s).filter({visible:true}).first();
  const click=async s=>{
    await (touch?el(s).tap():el(s).click());
    assert.deepEqual(errors,[],s);
  };
  const text=s=>el(s).innerText();
  const action=a=>click('[data-action="'+a+'"]');
  const check=(s,expected)=>text(s).then(t=>assert.equal(t,expected,s));
  const partValues=i=>page.locator('.device[data-index="'+i+'"] .part-values span').allTextContents();
  const timers=async count=>assert.equal(await page.evaluate(()=>liveTimers()),count,'active wire timers');
  const testPin=n=>click('[data-test-pin="'+n+'"]');
  const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('spark-lab-v1')).profiles[0].build);
  const direct=async id=>{
    await page.goto(base+'#'+id,{waitUntil:'domcontentloaded'});
    await page.evaluate(()=>document.fonts.ready);
    await el('#guide .task').waitFor();
  };
  const out=async()=>{await click('nav [data-action=bench]');await timers(0)};
  // Choose a visible point actually on the curved wire, away from pin buttons.
  async function tapWire(index){
    const point=await page.evaluate(index=>{
      let best=[];
      for(const path of document.querySelectorAll('.wire-hit[data-wire="'+index+'"]')){
        let run=[];
        for(let k=1;k<100;k++){
          const pos=path.getPointAtLength(path.getTotalLength()*k/100).matrixTransform(path.getScreenCTM());
          const x=Math.round(pos.x),y=Math.round(pos.y);
          if(document.elementFromPoint(x,y)===path)run.push({x,y});
          else run=[];
          if(run.length>best.length)best=run;
        }
      }
      return best[Math.floor(best.length/2)];
    },index);
    assert.ok(point,'wire '+index+' should have a visible hit target');
    await (touch?page.touchscreen.tap(point.x,point.y):page.mouse.click(point.x,point.y));
    assert.deepEqual(errors,[]);
  }
  async function drag(from,to,during){
    const target=el('.wire-cutaway');
    await target.scrollIntoViewIfNeeded();
    const box=await target.boundingBox();
    const y=Math.round(box.y+box.height*.4);
    const x=t=>Math.round(box.x+box.width*t);
    const send=(type,position)=>cdp.send('Input.dispatchTouchEvent',{
      type,touchPoints:type==='touchEnd'?[]:[{x:x(position),y}]
    });
    if(cdp)await send('touchStart',from);
    else {await page.mouse.move(x(from),y);await page.mouse.down()}
    for(let step=1;step<=6;step++){
      const position=from+(to-from)*step/6;
      if(cdp)await send('touchMove',position);
      else await page.mouse.move(x(position),y);
    }
    await el('#wire-panel.pulling').waitFor();
    await during?.();
    if(cdp)await send('touchEnd');else await page.mouse.up();
    if(cdp)await page.waitForTimeout(160); // Allow Chromium to end the swipe before tapping again.
    await page.locator('#wire-panel.pulling').waitFor({state:'detached'});
    assert.deepEqual(errors,[]);
  }
  try{
    await page.goto(base,{waitUntil:'domcontentloaded'});
    await page.evaluate(()=>document.fonts.ready);
    await timers(0);
    await click('#wire-tools');
    await check('#wire-amps','0.5 A');await check('#wire-heat','0 W');await timers(1);
    await drag(.72,.5,async()=>{
      await check('#wire-state','Weak contact');
      // Touch events can keep arriving during the drag. Compare both
      // displays in one browser frame so they describe the same contact.
      const [wire,volts,amps,watts]=await page.evaluate(()=>[
        document.querySelector('#wire-amps').textContent,
        ...Array.from(document.querySelectorAll('.device[data-index="0"] .part-values span'),el=>el.textContent)
      ]);
      assert.equal(amps,wire);
      assert.ok(parseFloat(amps)>0&&parseFloat(amps)<.5);
      assert.ok(parseFloat(volts)>0&&parseFloat(volts)<12);
      assert.ok(parseFloat(watts)>0&&parseFloat(watts)<6);
      assert.deepEqual(await partValues(1),['12 V','0.25 A','3 W']);
      assert.ok(parseFloat(await text('#wire-heat'))>0);
    });
    await timers(2);
    assert.equal((await saved()).leads['parallel-0-2'].contact,'loose');
    await page.waitForFunction(()=>document.querySelector('#wire-amps').textContent==='0 A');
    await check('#wire-drop','12 V');
    assert.equal(await page.locator('.device.working').count(),1);
    await click('.wire-cutaway');await check('#wire-amps','0.5 A');
    await page.waitForFunction(()=>document.querySelector('#wire-amps').textContent!=='0.5 A');
    assert.match(await el('#scope-trace').getAttribute('d'),/ V/);
    await click('.wire-scope');
    assert.match(await text('#meter-data'),/Wire 1/);
    const readings=await text('#meter-data');
    await page.waitForFunction(s=>document.querySelector('#meter-data').innerText!==s,readings);
    await action('dismiss');
    await click('.device[data-index="0"] .caption');
    const initial=await text('#live-part');
    await page.waitForFunction(s=>document.querySelector('#live-part').innerText!==s,initial);
    await action('dismiss');
    await drag(.62,.17);await timers(1);await check('#wire-state','Unplugged');
    await check('#wire-drop','12 V');await check('#wire-amps','0 A');
    assert.deepEqual(await partValues(0),['0 V','0 A','0 W']);
    assert.deepEqual(await partValues(1),['12 V','0.25 A','3 W']);
    await drag(.2,.76);await check('#wire-state','Tight connection');await check('#wire-amps','0.5 A');
    assert.deepEqual(await partValues(0),['12 V','0.5 A','6 W']);
    await click('[data-contact="loose"]');await action('save');await action('saveNew');
    await page.reload();await timers(1);
    await click('.wire-flag');await check('.wire-cutaway strong','Wiggle!');
    await click('[data-contact="tight"]');await timers(1);
    await action('undo');await timers(1);await el('.wire-flag').waitFor();
    await action('redo');await timers(0);
    await action('save');await action('load');await timers(1);
    await click('nav [data-action=challenges]');await timers(0);
    await click('nav [data-action=bench]');await timers(1);
    await click('#wire-tools');await click('[data-contact="tight"]');
    await action('cableOptions');await action('cutCable');
    await check('#wire-state','Broken wire');
    assert.ok(await el('[data-contact="tight"]').isDisabled());
    await click('.wire-cutaway');await check('#wire-state','Tight connection');
    await action('cableOptions');
    await click('[data-field="metal"][data-value="aluminum"]');
    await click('[data-field="length"][data-value="100"]');
    await click('[data-field="area"][data-value="0.05"]');
    await check('#cable-ohms','56.4 Ω');await action('applyCable');
    await check('#wire-ohms','56.4 Ω');
    assert.deepEqual(await partValues(0),['3.58 V','0.149 A','0.535 W']);
    await action('closeWire');await timers(0);
    await click('.open-meter');await check('#test-value','12.00 V');
    await testPin(2);await testPin(3);await check('#test-value','3.58 V');
    await action('swapProbes');await check('#test-value','-3.58 V');
    await tapWire(0);await check('#test-value','8.42 V');
    await click('[data-action=testMode][data-value=ohms]');
    assert.match(await text('#probe-hint'),/Switch off/);
    await click('#power');await check('#test-value','31.63 Ω');
    await testPin(0);await testPin(10);await check('#test-value','0.00 Ω');
    if(browserType==='chromium')assert.equal(await page.evaluate(()=>window.chirps),1);
    await click('#sound');
    await testPin(2);await testPin(3);await testPin(0);await testPin(10);
    if(browserType==='chromium')assert.equal(await page.evaluate(()=>window.chirps),1);
    await action('closeProbes');await el('#meters').waitFor();
    await action('save');await action('starter');
    await click('#guide [data-action=looseDemo]');
    await check('.wire-cutaway strong','Wiggle!');
    await click('[data-contact="tight"]');await el('.task.success').waitFor();
    await out();
    await direct('loose-wire');await timers(2);
    await click('.wire-name');await click('dialog [data-wire="4"]');await click('[data-contact="open"]');
    assert.equal(await page.locator('.device.working').count(),0);
    await check('#wire-drop','12 V');
    await out();
    await click('nav [data-action=challenges]');
    // The meter takes a different amount of space than the three dials.
    // The first layout must leave the wire and a focused terminal in place.
    const stable=await page.evaluate(async()=>{
      document.querySelector('.challenge[data-id=detective]').click();
      const wire=document.querySelector('.wire-hit'),pin=document.querySelector('[data-test-pin="2"]');
      pin.focus({preventScroll:true});
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      return wire.isConnected&&document.activeElement===pin;
    });
    assert.ok(stable,'opening the meter must keep the first wire and terminal targets');
    let broken=null;
    for(let round=0;round<2;round++){
      const results=[];
      for(let i=0;i<3;i++){
        await tapWire(i);results.push(await text('#test-value'));
      }
      assert.deepEqual(results.slice().sort(),['0.00 Ω','0.00 Ω','OL']);
      const found=results.indexOf('OL');
      assert.notEqual(found,broken);broken=found;
      await click('#guide [data-action=inspectWire]');
      await check('#wire-state','Broken wire');
      await click('.wire-cutaway');await click('#power');await el('.task.success').waitFor();
      await out();
      if(!round)await direct('detective');
    }
    await direct('broken-wire');
    await click('.wire-flag');await click('.wire-cutaway');
    await page.waitForFunction(()=>document.querySelector('.device .rotor').getAnimations().find(a=>a.animationName==='rotate')?.playbackRate>.8);
    await click('[data-contact="open"]');
    await page.waitForFunction(()=>document.querySelector('.device .rotor').getAnimations().find(a=>a.animationName==='rotate')?.playbackRate===0);
    await out();
    await direct('switch');
    await click('#power');await click('.open-meter');
    await click('[data-action=testMode][data-value=ohms]');
    await testPin(2);await testPin(3);await check('#test-value','OL');
    await click('.device[data-index="0"] .item');await check('#test-value','0.00 Ω');
    await click('.device[data-index="0"] .item');await check('#test-value','OL');
    await out();
    await click('#power');await action('clear');await click('[data-kind="bulb"]');
    await click('#wire-tools');await click('[data-contact="open"]');await click('#power');
    assert.equal(await page.locator('.burnt').count(),0);
    await click('[data-contact="loose"]');
    await el('.burnt').waitFor();
    assert.equal((await saved()).loads[0].burntAt>6,true);
    await click('[data-contact="tight"]');
    assert.ok(await el('.repair').isVisible());
    await action('closeWire');await timers(0);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
    assert.deepEqual(errors,[]);
    console.log(size,cdp?'touch':'mouse','drags, intermittent contacts, wire loss, tests, hidden breaks, fans, timers, saves and burnout passed');
  }catch(e){
    if(process.env.QA)await page.screenshot({path:process.env.QA+'/wires-fail-'+size+'.png',fullPage:true});
    console.error(size,errors);throw e;
  }finally{await page.close()}
}
(async()=>{
  const engine={chromium,webkit,firefox}[browserType];
  const browser=await engine.launch(browserType==='chromium'&&process.env.CHROME?{executablePath:process.env.CHROME}:{});
  try{for(const size of sizes)await run(browser,size)}
  finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
