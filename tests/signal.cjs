// Run with a mouse, a real Chromium touch stream and a keyboard. The boat
// must never earn a star for its own signal or leave a switch held down.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const base=process.env.URL||'http://127.0.0.1:4173/';
const sizes=(process.env.SIZES||'1440x900,390x844,320x568').split(',');

async function check(browser,size){
  const [width,height]=size.split('x').map(Number), touch=width<1100;
  const page=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch});
  page.setDefaultTimeout(9000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.stack));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  const cdp=await page.context().newCDPSession(page);
  const el=s=>page.locator(s);
  const cap=el('.plunger'),boat=el('.pip-key');
  const tap=s=>touch?el(s).tap():el(s).click();
  const send=(type,touchPoints=[])=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
  const center=async node=>{
    const b=await node.boundingBox();
    return {x:b.x+b.width/2,y:b.y+b.height/2};
  };
  const down=async(stays=true)=>{
    await cap.scrollIntoViewIfNeeded();
    const {x,y}=await center(cap);
    if(touch)await send('touchStart',[{x,y}]);
    else{await page.mouse.move(x,y);await page.mouse.down()}
    if(stays)await el('.plunger[aria-pressed=true]').waitFor();
    return {x,y};
  };
  const up=()=>touch?send('touchEnd'):page.mouse.up();
  const rest=async()=>{
    await el('.plunger[aria-pressed=false]').waitFor();
    assert.equal(await el('.push-case.down').count(),0);
    assert.equal(await el('[data-part=lamp].working').count(),0);
  };
  const progress=async n=>{
    await rest();
    assert.equal(await el('.signal-track .seen').count(),n);
    if(n<3)assert.match(await el('#guide').innerText(),new RegExp(n+' / 3'));
  };
  const code=()=>el('.signal-track i').evaluateAll(nodes=>nodes.map(n=>n.classList.contains('long')?'l':'s').join(''));
  const pulse=async key=>{await cap.press(key);await rest()};
  const parts=()=>el('.device').evaluateAll(nodes=>nodes.map(n=>n.dataset.part));
  const score=async n=>assert.equal(await el('#score span').textContent(),String(n));

  try{
    await page.goto(base+'#pip-signal',{timeout:30000});
    await boat.waitFor();
    await page.evaluate(()=>document.fonts.ready);
    await progress(0);
    assert.deepEqual(await parts(),['lamp','push']);
    assert.equal(await code(),'ssl');
    assert.ok(await el('[data-action=undo]').isDisabled());
    assert.match(await boat.getAttribute('aria-label'),/Watch Pip/);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    // Observe complete flashes instead of sampling one frame of a short tap.
    await page.evaluate(()=>{
      window.blinks=[];
      const track=document.querySelector('.signal-track');
      new MutationObserver(()=>{
        const dots=[...track.querySelectorAll('i')];
        const i=dots.findIndex(dot=>dot.classList.contains('demo'));
        if(i!==-1&&document.querySelector('.pip-key.blinking'))window.blinks.push(i);
      }).observe(track,{attributes:true,attributeFilter:['class'],subtree:true});
    });
    await tap('.pip-key');
    await page.waitForFunction(()=>window.blinks.length>=3&&!document.querySelector('.pip-key.blinking'));
    assert.deepEqual(await page.evaluate(()=>window.blinks),[0,1,2]);
    await progress(0);
    assert.match(await el('#guide').innerText(),/Tap · Tap · Hold/);
    await tap('#sound');
    await tap('#power');await tap('.plunger');await progress(0);
    assert.match(await el('#guide').innerText(),/supply back on/);
    await tap('#power');
    await tap('[data-part=lamp] .item');await tap('.plunger');await progress(0);
    assert.match(await el('#guide').innerText(),/switch it on/);
    await tap('[data-part=lamp] .item');
    await tap('[data-mode=parallel]');
    // A finger has to stay down before it can set off a short.
    await down(false);await el('#supply.blown').waitFor();
    await up();
    await tap('#guide [data-action=fixSource]');
    await el('#supply.blown').waitFor({state:'detached'});
    assert.equal(await el('.signal-track .seen').count(),0);
    await tap('[data-mode=series]');
    // A lost touch, release outside the cap or focus change cannot stick.
    const start=await down();
    assert.equal(await el('[data-part=lamp] [data-quantity=watts]').innerText(),'6 W');
    assert.equal(await el('[data-part=push] [data-quantity=amps]').innerText(),'0.5 A');
    if(touch)await send('touchCancel');
    else{
      await page.mouse.move(start.x-12,start.y);
      await cap.evaluate(n=>n.releasePointerCapture(1));
      await page.mouse.move(start.x-30,start.y);
      await page.mouse.up();
    }
    await progress(0);
    await cap.focus();await page.keyboard.down('Space');await el('.push-case.down').waitFor();
    await page.keyboard.press('Tab');await page.keyboard.up('Space');await progress(0);
    await down();await page.evaluate(()=>window.dispatchEvent(new Event('blur')));await up();
    await progress(0);
    await pulse('l');await progress(0);
    assert.match(await el('#guide').innerText(),/long flash/);
    // Even when the whole tap fits in a single frame there is a visible
    // afterglow, with no extra current on the meter.
    await page.evaluate(()=>{
      document.addEventListener('pointerup',()=>{
        const glass=document.querySelector('.lit-glass');
        window.flashes=glass.getAnimations().filter(a=>a.id==='cool').map(a=>a.effect.getKeyframes()[0].opacity);
        window.afterWatts=document.querySelector('[data-part=lamp] [data-quantity=watts]').textContent;
      },{once:true});
    });
    await boat.press('Enter');await tap('.plunger');await progress(1);
    const flashData=await page.evaluate(()=>[window.flashes,window.afterWatts]);
    assert.ok(flashData[0].includes('1'));
    assert.equal(flashData[1],'0 W');
    assert.equal(await el('.pip-key.blinking,.signal-track .demo').count(),0);
    const before=await center(cap);
    await tap('.plunger');await progress(2);
    await tap('.plunger');await progress(2);
    assert.ok(Math.abs(before.y-(await center(cap)).y)<2,'the button should stay put between taps');
    const here=await down();
    await el('.signal-track b').getByText('Let go',{exact:true}).waitFor();
    await score(0);
    if(!touch)await page.mouse.move(here.x-200,here.y);
    await up();await el('#guide .task.success').waitFor();
    await score(1);await progress(3);
    assert.match(await boat.getAttribute('aria-label'),/new signal/);
    assert.equal(await el('#sound').getAttribute('aria-pressed'),'false');
    await el('.pip-key.blinking').waitFor();
    await page.emulateMedia({reducedMotion:'reduce'});
    await el('.pip-key.blinking').waitFor({state:'detached'});
    await tap('.pip-key');
    const again=await code();
    assert.notEqual(again,'ssl');
    await progress(0);
    assert.match(await el('#guide').innerText(),/Copy Pip/);
    assert.equal(await el('.pip-key.blinking,.signal-track .demo').count(),0);
    await tap('[data-action=hint]');
    const words=[...again].map(k=>k==='s'?'Tap':'Hold').join(' · ');
    assert.ok((await el('dialog').innerText()).includes(words));
    await tap('[data-show=step]');
    await tap('[data-part=push] .caption');
    await tap('dialog [data-value='+(again[0]==='s'?'short':'long')+']');
    await progress(1);
    await tap('.pip-key');await progress(1);
    assert.ok((await el('#guide').innerText()).includes(words),'replaying a cue keeps progress and shows all three words');
    for(const key of again.slice(1))await pulse(key);
    await el('#guide .task.success').waitFor();
    await score(1);await progress(3);
    assert.equal(await el('.pip-key.blinking,.prize').count(),0);

    // Returning from a challenge restores the original workbench and undo.
    await tap('nav [data-action=bench]');
    assert.deepEqual(await parts(),['lamp','fan']);
    await tap('#parts-key');await tap('#parts [data-kind=push]');
    assert.deepEqual(await parts(),['lamp','fan','push']);
    assert.equal(await el('[data-mode=series]').getAttribute('aria-pressed'),'true');
    assert.equal(await boat.count(),0);
    await cap.focus();await page.keyboard.down('Enter');
    assert.equal(await el('.device.working').count(),3);
    await page.keyboard.up('Enter');await rest();
    await tap('[data-action=undo]');assert.deepEqual(await parts(),['lamp','fan']);
    await tap('[data-action=redo]');await rest();
    await tap('#parts-key');await tap('#parts .pip-game');
    assert.equal(await code(),'ssl');
    await page.evaluate(()=>document.querySelector('.plunger').click());
    await progress(1);await score(1);
    await cap.press('s');await cap.press('l');
    await el('#guide .task.success').waitFor();await score(1);
    await tap('.pip-key');
    await cap.press('l');await cap.press('s');await tap('nav [data-action=bench]');
    await rest();assert.deepEqual(await parts(),['lamp','fan','push']);
    await page.reload({timeout:30000});await rest();await score(1);
    assert.deepEqual(await parts(),['lamp','fan','push']);
    console.log(size,'press, release, signal, replay and saved workbench passed');

    // Ride through the stripe, cancel there, miss it, then catch on the
    // way back. A mark, a scrolling finger or a lost focus cannot win.
    await page.goto(base+'#press-crane',{timeout:30000});
    await el('.catch-scale').waitFor();
    const heightNow=async()=>parseInt(await el('.hoist-reading').innerText());
    const reached=cm=>page.waitForFunction(cm=>parseInt(document.querySelector('.hoist-reading').innerText)>=cm,cm);
    const inStripe=()=>page.waitForFunction(()=>document.querySelector('.catch-scale b')?.textContent==='Let go');
    const stopped=async()=>{
      await rest();
      assert.equal(await el('[data-part=lift] [data-quantity=amps]').innerText(),'0 A');
    };
    assert.deepEqual(await parts(),['lift','push']);
    await tap('#power');await tap('.plunger');await stopped();
    assert.equal(await heightNow(),0);
    await tap('#power');await pulse('s');
    assert.ok(await heightNow()>0&&await heightNow()<10);
    await down();await inStripe();
    if(touch)await send('touchCancel');
    else{await page.evaluate(()=>window.dispatchEvent(new Event('blur')));await up()}
    await stopped();await score(1);
    assert.notEqual(await el('.catch-scale b').innerText(),'Let go');
    const heldAt=await heightNow();
    await page.waitForTimeout(240);
    assert.equal(await heightNow(),heldAt);
    await down();await reached(54);await up();await stopped();
    await score(1);
    assert.match(await el('#guide').innerText(),/Too high/);
    assert.equal(await el('.catch-scale b').innerText(),'Turn');
    await tap('.hoist');
    assert.equal(await el('.catch-scale b').innerText(),'Down');
    await down();await inStripe();await up();
    await el('#guide .task.success').waitFor();await stopped();await score(2);
    const caught=await heightNow();
    assert.ok(caught>=35&&caught<=45);
    assert.equal(await el('.catch-scale b').innerText(),'Got it!');
    assert.equal(await el('.prize').count(),0);
    if(touch)await tap('.hoist');
    else await el('.hoist').press('Enter');
    assert.equal(await heightNow(),caught);
    assert.equal(await el('.catch-scale b').innerText(),'Up');
    assert.match(await el('#guide').innerText(),/60–70|85–95/);
    assert.equal(await el('.catch-scale.in-zone,.task.success').count(),0);
    await cap.focus();await page.keyboard.down('Space');await inStripe();
    await page.keyboard.up('Space');await el('#guide .task.success').waitFor();
    await stopped();await score(2);
    await tap('nav [data-action=bench]');await rest();
    assert.deepEqual(await parts(),['lamp','fan','push']);
    // The metal base picks the part up. It must not light the bulb on the way.
    await cap.scrollIntoViewIfNeeded();
    const housing=await el('.push-case').boundingBox();
    const x=housing.x+housing.width/2,y=housing.y+housing.height*.72;
    const drop=await center(el('[data-part=lamp] .item'));
    if(touch){
      await send('touchStart',[{x,y}]);
      await send('touchMove',[{x:x-25,y}]);
      await send('touchMove',[drop]);
    }else{
      await page.mouse.move(x,y);await page.mouse.down();
      await page.mouse.move(drop.x,drop.y,{steps:5});
    }
    await el('.dragging .push-cap').waitFor();await rest();
    // Stop over the lamp before lifting the finger. Chromium treats a
    // high-speed release as a fling and consumes the next tap to stop it.
    if(touch)await page.waitForTimeout(100);
    await up();await rest();
    assert.deepEqual(await parts(),['push','fan','lamp']);
    await tap('[data-action=undo]');
    assert.deepEqual(await parts(),['lamp','fan','push']);
    await tap('[data-part=lamp] .remove');await tap('[data-part=fan] .remove');
    await tap('#parts-key');await tap('#parts [data-kind=lift]');
    await el('#guide [data-id=press-crane]').waitFor();
    await cap.focus();await page.keyboard.down('Enter');await reached(6);
    await page.keyboard.up('Enter');await stopped();
    const custom=await heightNow();
    await tap('#guide [data-id=press-crane]');
    assert.equal(await heightNow(),0);
    await tap('nav [data-action=bench]');
    assert.equal(await heightNow(),custom,'the challenge leaves the real crane where it was');
    await stopped();
    assert.deepEqual(errors,[]);
    console.log(size,'brake, cancelled hold, overshoot, reverse, replay and moving the button passed');
  }catch(error){
    if(process.env.QA)await page.screenshot({path:process.env.QA+'/signal-fail-'+size+'.png',fullPage:true});
    console.error(size,errors);throw error;
  }finally{await page.close()}
}
(async()=>{
  const browser=await chromium.launch();
  try{for(const size of sizes)await check(browser,size)}
  finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
