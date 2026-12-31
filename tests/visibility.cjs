// A short phone lets us scroll completely past the pictures and back.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const base = process.env.URL || 'http://127.0.0.1:4173/';

async function check(browser) {
  const page = await browser.newPage({viewport:{width:568,height:320},isMobile:true,hasTouch:true});
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on('pageerror',e=>errors.push(e.stack));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  const cdp = await page.context().newCDPSession(page);
  const el = s=>page.locator(s);
  const button = name=>page.getByRole('button',{name,exact:true});
  const open = async (hash,selector)=>{
    await page.goto(base+'#'+hash);
    await el(selector).waitFor();
    await page.evaluate(()=>document.fonts.ready);
  };
  const past = async selector=>{
    await page.evaluate(()=>scrollTo(0,document.documentElement.scrollHeight));
    await el(selector+'.out-of-view').waitFor();
  };
  const back = async selector=>{
    await el(selector).evaluate(p=>p.scrollIntoView({block:'center'}));
    await el(selector+':not(.out-of-view)').waitFor();
  };
  const still = async read=>{
    const value = await read();
    await page.waitForTimeout(450);
    assert.deepEqual(await read(),value,'readings must freeze while paused');
    return value;
  };
  const ride = ()=>page.evaluate(()=>['#distance','#speed','#throttle-readout','#target','#watts']
    .map(s=>document.querySelector(s).textContent).concat(document.querySelector('#course progress').value));
  const charge = ()=>el('#bay progress').evaluate(p=>p.value);
  const hide = ()=>page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pagehide')));
  const hear = n=>page.waitForFunction(n=>window.liveSources()===n,n);
  await page.addInitScript(()=>{
    // Count the actual motor hum and looped noise, allowing for fade-outs.
    const voices = new Set();
    const tones = new Set();
    for (const type of [AudioBufferSourceNode,OscillatorNode]) {
      const start = type.prototype.start;
      type.prototype.start = function(...args) {
        if(this.type==='sine'){
          tones.add(this);
          this.addEventListener('ended',()=>tones.delete(this),{once:true});
        }
        if(this.loop || this.type==='sawtooth') {
          voices.add(this);
          this.addEventListener('ended',()=>voices.delete(this),{once:true});
        }
        return start.apply(this,args);
      };
    }
    window.liveSources = ()=>voices.size;
    window.pipTones = ()=>[...tones].filter(t=>t.frequency.value===690).length;
  });

  // A real page swipe, beginning on a control and with some sideways drift.
  async function swipe(selector,container='html') {
    await el(selector).evaluate(n=>n.scrollIntoView({block:'center'}));
    const box = await el(selector).boundingBox(), x=box.x+box.width/2, y=box.y+box.height/2;
    const [start,space] = await el(container).evaluate(n=>[n.scrollTop,n.scrollHeight-n.clientHeight-n.scrollTop]);
    const dy = space>80 ? -10 : 10;
    const send = (type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
    await send('touchStart',[{x,y}]);
    for(let i=1;i<=9;i++)await send('touchMove',[{x:x+i/2,y:y+dy*i}]);
    await send('touchEnd',[]);
    await page.waitForFunction(([s,top])=>Math.abs(document.querySelector(s).scrollTop-top)>35,[container,start]);
  }

  try {
    await open('','#stage.try-hold');
    // Some browsers deliver the release after a tab switch. Both the
    // auto-repeat and the trailing click must leave the bulb intact.
    const raise = button('Increase voltage');
    await raise.evaluate(n=>n.scrollIntoView({block:'center'}));
    const plus = await raise.boundingBox();
    await page.mouse.move(plus.x+plus.width/2,plus.y+plus.height/2);
    await page.mouse.down();
    await hide();
    assert.equal(await still(()=>el('#volts').textContent()),'12.0');
    await page.mouse.up();
    assert.equal(await el('#volts').textContent(),'12.0');
    assert.equal(await el('.burnt').count(),0);
    await button('Decrease voltage').tap();
    assert.equal(await el('#volts').textContent(),'11.0');
    await raise.tap();
    assert.equal(await el('#volts').textContent(),'12.0');
    await button('Hold Desk fan 2 still').focus();
    await page.keyboard.down('Enter');
    await page.waitForFunction(()=>document.querySelector('[data-part=fan] [data-quantity=amps]').textContent!=='0.25 A');
    await hide();
    await page.keyboard.up('Enter');
    assert.equal(await el('[data-part=fan] [data-quantity=amps]').textContent(),'0.25 A');
    assert.equal(await el('.holder').getAttribute('aria-pressed'),'false');
    assert.equal(await el('.release-fan,.try-mode,.pip-key').count(),0,'an interrupted squeeze does not finish a trial');
    console.log('Interrupted voltage hold, late release and fan grip passed');
    const squeeze=async (amps,volts)=>{
      if(!await el('.try-hold .holder:focus').count())await el('.try-hold .holder').focus();
      await page.keyboard.down('Space');
      await el('#stage.release-fan').waitFor();
      assert.equal(await el('[data-part=fan]').evaluate(n=>getComputedStyle(n,'::after').content),'"Let go"');
      assert.match(await el('#guide').innerText(),volts==='12 V'?/Let go.*stayed at 12 V/:/Let go.*4 V to 8 V/);
      assert.equal(await el('[data-part=fan] [data-quantity=amps]').innerText(),amps);
      assert.equal(await el('[data-part=lamp] [data-quantity=volts]').innerText(),volts);
      if(volts==='12 V')assert.equal(await el('[data-part=lamp] [data-quantity=watts]').innerText(),'6 W');
      await page.keyboard.up('Space');
      await el('.gripped').waitFor({state:'detached'});
      assert.equal(await el('.release-fan').count(),0);
    };
    await squeeze('1 A','12 V');
    await page.waitForFunction(()=>document.querySelector('#guide strong').textContent==='Try Series');
    assert.equal(await el('.modes .try-mode').getAttribute('data-mode'),'series');
    await el('.modes .try-mode').tap();
    assert.equal(await el('.pip-key').count(),0,'changing the wiring alone cannot finish the comparison');
    await squeeze('0.333 A','8 V');
    const invite=button('Play Signal to Pip');
    assert.match(await el('#guide').innerText(),/Tap Pip/);
    await invite.tap();
    await el('.plunger').waitFor();
    assert.match(await el('#guide').innerText(),/Signal to Pip/);
    await el('nav [data-action=bench]').tap();
    assert.equal(await el('[data-mode=series]').getAttribute('aria-pressed'),'true');
    await el('[data-action=undo]').tap();
    assert.equal(await el('[data-mode=parallel]').getAttribute('aria-pressed'),'true');
    assert.equal(await el('#score span').innerText(),'0');
    // Changing the build clears the comparison. Try the other order,
    // then follow the boat and the hint with just the keyboard.
    await el('#power').tap();
    assert.equal(await el('.pip-key').count(),0);
    await el('#power').tap();
    await el('[data-mode=series]').tap();
    await squeeze('0.333 A','8 V');
    assert.equal(await el('.modes .try-mode').getAttribute('data-mode'),'parallel');
    await el('.modes .try-mode:focus').waitFor();
    await page.keyboard.press('Enter');
    await el('.try-hold .holder:focus').waitFor();
    await squeeze('1 A','12 V');
    await el('.pip-key:focus').waitFor();
    await page.keyboard.press('Enter');
    await el('.plunger:focus').waitFor();
    await el('#guide [data-action=hint]').press('Enter');
    await el('dialog [data-show=step]').press('Enter');
    await el('.plunger:focus').waitFor();
    await page.keyboard.press('s');
    await el('.signal-track .seen').waitFor();
    await el('nav [data-action=bench]').tap();
    console.log('Both wiring orders, the boat shortcut, keyboard focus and undo passed');
    await el('#dial-display').tap();
    await swipe('#voltage-range','dialog');
    assert.equal(await el('#voltage-range').inputValue(),'12','scrolling must not pop a bulb');
    assert.equal(await el('.burnt').count(),0);
    await page.keyboard.press('Escape');
    await button('Fix a wire').tap();
    await past('#stage');
    assert.equal(await el('#stage .rotor').evaluate(n=>getComputedStyle(n).animationPlayState),'paused');
    const reading = await el('#wire-amps').innerText();
    await page.waitForFunction(v=>document.querySelector('#wire-amps').textContent!==v,reading);
    console.log('Starter fan, safe voltage scrolling and live wire meter below the desk passed');

    await open('pip-signal','.plunger');
    const bothVisible=()=>page.waitForFunction(()=>['#guide','.pip-key','.plunger','.signal-track'].every(selector=>{
      const r=document.querySelector(selector).getBoundingClientRect();
      return r.top>=-1&&r.bottom<=innerHeight+1;
    }));
    await bothVisible();
    await el('.plunger').tap();
    await page.setViewportSize({width:390,height:844});
    await el('.bench-controls #guide').waitFor();await bothVisible();
    await page.setViewportSize({width:568,height:320});
    await el('.desk #guide').waitFor();await bothVisible();
    assert.equal(await el('.signal-track .seen').count(),1,'rotating the phone keeps the first tap');
    await el('[data-action=hint]').tap();
    await el('dialog [data-action=mission]').tap();
    assert.equal(await el('.signal-track .seen').count(),0);
    await el('#wire-tools').tap();
    await el('.pip-key').tap();
    await page.waitForFunction(()=>window.pipTones()===1);
    await past('#stage');
    await page.waitForFunction(()=>window.pipTones()===0);
    assert.equal(await still(()=>el('.pip-key.blinking,.signal-track .demo').count()),0);
    await back('#stage');
    await el('[data-action=closeWire]').tap();
    await swipe('.plunger');
    assert.equal(await el('.signal-track .seen,.push-case.down').count(),0);
    await el('#dial-display').tap();
    await el('[data-v="18"]').tap();
    await el('.voltage-panel [data-action=dismiss]').tap();
    await swipe('.plunger');
    assert.equal(await el('.burnt').count(),0,'a swipe across the button must not pop the lamp');
    await el('.plunger').tap();
    await el('.burnt').waitFor();
    await el('.caption.repair').tap();
    await el('dialog [data-action=repairVoltage]').tap();
    await el('dialog [data-action=replace]').tap();
    assert.equal(await el('#volts').textContent(),'12.0');
    await el('.plunger').tap();
    assert.equal(await el('.signal-track .seen').count(),1);
    console.log('Scrolling over a live push button, deliberate burnout and repair passed');

    await open('coast','#throttle');
    const lever = page.getByRole('slider',{name:'Motor power'});
    await lever.press('End');
    await page.waitForFunction(()=>Number(document.querySelector('#speed').textContent)>8);
    await hear(1);
    await past('.bike-picture');
    const [distance] = await still(ride);
    await hear(0);
    await back('.bike-picture');
    await hear(1);
    await page.waitForFunction(d=>document.querySelector('#distance').textContent!==d,distance);
    // Reading a hint never overrides a deliberate pause.
    await button('Pause ride').tap();
    assert.equal(await el('.brake-key').isDisabled(),true);
    assert.equal(await el('#drive-label').innerText(),'Paused');
    const paused = await ride();
    await el('#bike-guide [data-action=hint]').tap();
    await page.keyboard.press('Escape');
    await past('.bike-picture');
    await back('.bike-picture');
    assert.deepEqual(await still(ride),paused);
    await hear(0);
    await button('Resume ride').press('Enter');
    await hear(1);
    assert.equal(await lever.inputValue(),'100');
    await page.waitForFunction(()=>Number(document.querySelector('#speed').textContent)>=12);
    await lever.press('Home');
    await page.waitForFunction(()=>document.querySelector('#course progress').value>0);
    await hide();
    await button('Resume ride').waitFor();
    const saved = await still(ride);
    assert.ok(saved.at(-1)>0 && saved.at(-1)<1);
    await button('Resume ride').tap();
    await el('#bike-guide .success').waitFor();
    assert.equal(await el('#score span').innerText(),'1');
    await lever.press('End');
    await button('Pause ride').press('Space');
    await button('Stop ride').tap();
    assert.equal(await lever.inputValue(),'0');
    assert.ok(await el('.pause-key').isHidden());
    await button('Electric ride').tap();
    await hear(1);
    await el('nav [data-action=challenges]').tap();
    await hear(0);
    console.log('Bike scrolling, hint, pause, resume, page exit, sound, star and restart passed');

    await page.emulateMedia({reducedMotion:'reduce'});
    await open('story/solar','[data-grip=sky]');
    await swipe('[data-grip=sky]');
    assert.equal(await el('.bay-lab').getAttribute('data-status'),'ready');
    assert.equal(await el('[data-field=sky][aria-pressed=true]').getAttribute('data-value'),'0.6');
    await swipe('#bay-tilt');
    assert.equal(await el('#bay-tilt').inputValue(),'0');
    await el('#bay-tilt').tap();
    assert.equal(await el('#bay-tilt').inputValue(),'45','a tap still sets the slider');
    await el('[data-field=load][data-value="0"]').tap();
    await el('[data-action=bayRun]').tap();
    await page.waitForFunction(()=>document.querySelector('#bay progress').value>0);
    await past('.bay-window');
    const frozen = await still(charge);
    await back('.bay-window');
    await page.waitForFunction(v=>document.querySelector('#bay progress').value>v,frozen);
    await el('[data-action=bayRun]').tap();
    const stopped = await charge();
    await past('.bay-window');
    await back('.bay-window');
    assert.equal(await still(charge),stopped,'manual pause survives scrolling');
    await open('story/radio','[data-grip=needle]');
    await el('[data-action=bayRun]').tap();
    await hear(1);
    await past('.bay-window');
    await hear(0);
    await back('.bay-window');
    await hear(1);
    await el('nav [data-action=challenges]').tap();
    await hear(0);
    assert.equal(await el('#score span').innerText(),'1');
    assert.deepEqual(errors,[]);
    console.log('Scrolling over pictures and sliders, reduced motion, solar progress and radio audio passed');
  } finally {
    await page.close();
  }
}

(async()=>{
  const browser = await chromium.launch();
  try { await check(browser); } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1});
