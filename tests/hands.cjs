// Pick up the workbench parts and wires, and build and ride the bike by hand.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const base = process.env.URL || 'http://127.0.0.1:4173/';
const sizes = (process.env.SIZES || '1440x900,390x844').split(',');
// The two halves play side by side. PART=bench or PART=bike picks one.
const halves = (process.env.PART || 'bench,bike').split(',');

async function check(browser, size, half) {
  const [width,height] = size.split('x').map(Number), touch = width < 1100;
  const context = await browser.newContext({viewport:{width,height}, hasTouch:touch, isMobile:touch});
  const page = await context.newPage(), cdp = await context.newCDPSession(page);
  page.setDefaultTimeout(6000);
  const errors = [];
  page.on('pageerror', e=>errors.push(e.stack));
  page.on('console', m=>{if (m.type()==='error') errors.push(m.text())});
  const send = (type,points) => cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points});
  const down = async (x,y) => touch ? send('touchStart',[{x,y}]) : (await page.mouse.move(x,y), page.mouse.down());
  const move = async (x,y) => touch ? send('touchMove',[{x,y}]) : page.mouse.move(x,y);
  const up = async () => touch ? send('touchEnd',[]) : page.mouse.up();
  const cancel = async () => touch && send('touchCancel',[]);
  const glide = async (a,b,steps = 8) => {
    await down(...a);
    for (let n=1;n<=steps;n++) await move(a[0]+(b[0]-a[0])*n/steps,a[1]+(b[1]-a[1])*n/steps);
  };
  const drag = async (a,b) => { await glide(a,b); await up(); };
  const tap = async point => { await down(...point); await up(); };
  const snap = async name => {
    if (process.env.QA) await page.screenshot({path:process.env.QA+'/hands-'+name+'-'+size+'.png'});
  };
  const middle = async selector => {
    const b = await page.locator(selector).first().boundingBox();
    return [b.x+b.width/2,b.y+b.height/2];
  };
  const parts = () => page.locator('.device').evaluateAll(all=>all.map(d=>d.dataset.part));
  const watts = kind => page.locator('.device[data-part='+kind+'] [data-quantity=watts]').innerText().then(parseFloat);
  // A visible point on a wire, away from the parts and other wires.
  const wire = i => page.evaluate(index=>{
    const path = document.querySelector('.wire-hit[data-wire="'+index+'"]');
    const box = document.querySelector('#stage').getBoundingClientRect(), length = path.getTotalLength();
    for (const f of [.6,.5,.7,.4,.8,.3,.85]) {
      const p = path.getPointAtLength(length*f), at = [p.x+box.x,p.y+box.y];
      if (document.elementFromPoint(...at) === path) return at;
    }
    throw Error('Wire '+index+' is covered');
  },i);
  const picture = (x,y) => page.evaluate(([a,b])=>{
    const p = new DOMPoint(a,b).matrixTransform(document.querySelector('#bike-tilt').getScreenCTM());
    return [p.x,p.y];
  },[x,y]);
  const seen = id => page.locator('#installed-'+id).getAttribute('visibility').then(v=>v==='visible');
  const pressed = (part,value) => page.locator('#bike [data-part='+part+'][data-value="'+value+'"]').getAttribute('aria-pressed');
  const saved = () => page.evaluate(()=>{const s=JSON.parse(localStorage.getItem('spark-lab-v1'));return s.profiles[s.player]});
  try {
    await page.goto(base,{waitUntil:'domcontentloaded'});
    await page.evaluate(()=>document.fonts.ready);
    await page.locator('.device').first().waitFor();

    if (half === 'bench') {
      // Tapping still works as a switch.
      assert.deepEqual(await parts(),['lamp','fan']);
      await tap(await middle('.device[data-part=lamp] .item'));
      await page.locator('.device[data-part=lamp] .item[aria-pressed=false]').waitFor();
      await tap(await middle('.device[data-part=lamp] .item'));
      await page.locator('.device[data-part=lamp] .item[aria-pressed=true]').waitFor();

      // Drop one part on another to swap them.
      const [lamp,fan] = [await middle('.device[data-part=lamp] .item'),await middle('.device[data-part=fan] .item')];
      await glide(lamp,fan);
      assert.equal(await page.locator('.dragging.placed').count(),1);
      assert.equal(await page.locator('.swap-here').count(),1);
      await snap('swap');
      await up();
      assert.deepEqual(await parts(),['fan','lamp']);
      assert.equal(await page.locator('.dragging').count(),0);
      assert.equal(await page.locator('.device .item[aria-pressed=false]').count(),0,'a drag is not a tap');
      // A small move back onto its own place changes nothing.
      await drag(fan,[fan[0]+14,fan[1]+8]);
      assert.deepEqual(await parts(),['fan','lamp']);

      // Pull a wire: its part stops while the wire is still in hand.
      assert.equal(await watts('fan'),3);
      const spot = await wire(0);
      await glide(spot,[spot[0]+(width<640?50:40),spot[1]+60]);
      assert.equal(await watts('fan'),0);
      assert.equal(await watts('lamp'),6);
      assert.equal(await page.locator('#loose-wire').count(),1);
      await snap('pull');
      await up();
      assert.equal(await page.locator('#loose-wire').count(),0);
      assert.equal(await watts('fan'),0);
      await page.locator('.wire-flag.cut').waitFor();
      // Pull it again to plug it back in.
      await drag(spot,[spot[0]+50,spot[1]+60]);
      assert.equal(await watts('fan'),3);
      // Changing your mind, or losing the touch, leaves it as it was.
      await glide(spot,[spot[0]+50,spot[1]+60]);
      if (touch) await cancel(); else { await page.mouse.move(...spot); await up(); }
      assert.equal(await watts('fan'),3);
      assert.equal(await page.locator('.pulled').count(),0);
      // A tap still opens the wire's close-up view.
      await page.waitForTimeout(320);
      await tap(spot);
      await page.locator('#wire-panel').waitFor({state:'visible'});
      await page.evaluate(()=>document.querySelector('[data-action=closeWire]').click());

      // Opening the close-up can scroll a short phone.
      await page.evaluate(()=>scrollTo(0,0));
      // Carry a part off the desk, then bring it back with Undo.
      const from = await middle('.device[data-part=lamp] .item');
      await glide(from,[width/2,8]);
      assert.equal(await page.locator('.dragging.away').count(),1);
      await snap('away');
      await up();
      assert.deepEqual(await parts(),['fan']);
      await page.evaluate(()=>document.querySelector('[data-action=undo]').click());
      assert.deepEqual(await parts(),['fan','lamp']);

      // The dial turns with the finger from where it was. It never jumps.
      const volts = async () => (await saved()).build.voltage;
      const knob = await page.locator('#dial').boundingBox(), [kx,ky] = await middle('#dial'), kr = knob.width*.36;
      const around = d => [kx+kr*Math.sin(d*Math.PI/180),ky-kr*Math.cos(d*Math.PI/180)];
      const sweep = async (from,to) => {
        await down(...around(from));
        for (let n=1;n<=12;n++) await move(...around(from+(to-from)*n/12));
      };
      await sweep(90,57); // six volts back, from the far side of the dial
      assert.ok(Math.abs(await volts()-6) <= 1,'turned to '+await volts());
      await up();
      await sweep(-90,-400); // past the end stop, and straight back up
      assert.equal(await volts(),0);
      for (let n=1;n<=12;n++) await move(...around(-400+66*n/12));
      assert.ok(Math.abs(await volts()-12) <= 1,'turned back to '+await volts());
      await up();
      await page.evaluate(()=>document.querySelector('#dial').focus());
      for (let n=await volts();n!==12;n=await volts()) await page.keyboard.press(n<12?'ArrowUp':'ArrowDown');

      // With the supply off, a finger turning the fan lights the bulb.
      const bulbVolts = () => page.locator('.device[data-part=lamp] [data-quantity=volts]').innerText().then(parseFloat);
      const press = selector => page.evaluate(s=>document.querySelector(s).click(),selector);
      assert.equal(await page.locator('.crank:visible').count(),0);
      await press('#power');
      const ring = await page.locator('.device[data-part=fan] .crank').boundingBox();
      const [ax,ay] = [ring.x+ring.width/2,ring.y+ring.height/2], reachOut = ring.width*.36;
      // Watch every frame, because the volts fall as soon as the finger rests.
      await page.evaluate(()=>{
        window.spun = {peak:0,said:''};
        const look = () => {
          spun.peak = Math.max(spun.peak,parseFloat(document.querySelector('.device[data-part=lamp] [data-quantity=volts]').textContent)||0);
          spun.said += document.querySelector('#guide').innerText;
          spun.frame = requestAnimationFrame(look);
        };
        look();
      });
      const twirl = async turns => {
        await page.evaluate(()=>{spun.peak = 0; spun.said = ''});
        await down(ax,ay-reachOut);
        for (let n=1;n<=Math.abs(turns)*16;n++) {
          const a = Math.sign(turns)*n/16*2*Math.PI;
          await move(ax+reachOut*Math.sin(a),ay-reachOut*Math.cos(a));
          await page.waitForTimeout(16);
        }
      };
      await twirl(3);
      const first = await page.evaluate(()=>spun);
      assert.ok(first.peak > 1.5,'spinning made '+first.peak+' V');
      assert.match(first.said,/making electricity/);
      const held = await page.locator('.device[data-part=fan] .crank').boundingBox();
      assert.ok(Math.abs(held.x-ring.x) < 1 && Math.abs(held.y-ring.y) < 1,'the ring stays on the fan');
      await snap('spin');
      await up();
      assert.equal(await page.locator('.device .item[aria-pressed=false]').count(),0,'spinning is not a tap');
      await twirl(3); await up(); // let go at full speed
      await page.waitForTimeout(250);
      assert.ok(await bulbVolts() > 1,'it runs on after letting go');
      await page.waitForFunction(()=>document.querySelector('.device[data-part=lamp] [data-quantity=volts]').textContent==='0 V',null,{timeout:9000});
      await twirl(-2);
      await up();
      assert.match(await page.evaluate(()=>spun.said),/Backwards/);
      await page.evaluate(()=>cancelAnimationFrame(spun.frame));
      await press('#power');
      assert.equal(await watts('lamp'),6);

      // Drag the tags to change a part. One drag is one Undo.
      for (const kind of ['speaker','resistor']) {
        await press('#parts-key');
        await press('#parts [data-kind='+kind+']');
      }
      await page.waitForFunction(()=>!document.querySelector('.device').getAnimations({subtree:false}).length);
      await page.waitForTimeout(500);
      const covered = await page.evaluate(()=>[...document.querySelectorAll('.tuner,.device .remove')].filter(b=>{
        const r = b.getBoundingClientRect();
        return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('.tuner,.remove') !== b;
      }).map(b=>b.outerHTML.slice(0,60)));
      assert.deepEqual(covered,[],'every tag and close button can be touched');
      const tag = kind => page.locator('.device[data-part='+kind+'] .tuner');
      const [hx,hy] = await middle('.device[data-part=speaker] .tuner');
      await drag([hx,hy],[hx,hy-40]);
      assert.match(await tag('speaker').innerText(),/^660\s+Hz$/);
      await press('[data-action=undo]');
      assert.match(await tag('speaker').innerText(),/^440\s+Hz$/);
      await tap(await middle('.device[data-part=resistor] .tuner'));
      assert.match(await tag('resistor').innerText(),/^48\s+Ω$/);
      await snap('tags');
      // Put both away again. A message never follows you to another page.
      for (let n=0;n<2;n++) await press('.device[data-index="2"] .remove');
      assert.deepEqual(await parts(),['fan','lamp']);
      await press('[data-action=undo]'); await press('.device[data-index="2"] .remove');
      await page.evaluate(()=>{document.querySelector('nav [data-action=bike]').click();document.querySelector('nav [data-action=bench]').click()});
      assert.equal(await page.locator('#toast.show').count(),0);

      // Hand-made wires follow a swapped part, and a pulled one comes off.
      await page.evaluate(()=>document.querySelector('[data-mode=wire]').click());
      await page.evaluate(()=>{for (const pin of [0,4,5,1]) document.querySelector('[data-pin="'+pin+'"]').click()});
      assert.equal(await watts('lamp'),6);
      await drag(await middle('.device[data-part=lamp] .item'),await middle('.device[data-part=fan] .item'));
      assert.deepEqual(await parts(),['lamp','fan']);
      assert.equal(await watts('lamp'),6);
      assert.deepEqual((await saved()).build.wires,[[0,2],[3,1]]);
      // Move one end to another dot. A near miss still counts.
      const dot = pin => middle('[data-pin="'+pin+'"]');
      const near = async pin => { const [x,y] = await dot(pin); return [x+(width<640?-9:16),y+14]; };
      const wires = async () => (await saved()).build.wires;
      const loose = await wire(0), lampEnd = await dot(2), supply = await dot(0);
      const gap = (a,b) => Math.hypot(a[0]-b[0],a[1]-b[1]);
      const fixed = gap(loose,lampEnd) < gap(loose,supply) ? 0 : 2;
      await glide(loose,await near(4));
      assert.equal(await page.locator('.pin.snap').getAttribute('data-pin'),'4');
      await snap('rewire');
      await up();
      assert.deepEqual((await wires())[0],fixed===0?[0,4]:[4,2]);
      assert.equal(await page.locator('.pin.snap').count(),0);
      await page.evaluate(()=>document.querySelector('[data-action=undo]').click());
      assert.deepEqual((await wires())[0],[0,2]);
      // A new wire snaps in too, and a shaky tap picks the dot it started on.
      await drag(await dot(4),await near(1));
      assert.deepEqual((await wires())[2],[4,1]);
      await page.evaluate(()=>document.querySelector('[data-action=undo]').click());
      const shaky = await dot(4);
      await drag(shaky,[shaky[0]+5,shaky[1]+5]);
      assert.equal((await wires()).length,2);
      await page.locator('[data-pin="4"].selected').waitFor();
      await page.evaluate(()=>document.querySelector('[data-action=cancelWire]').click());
      const made = await wire(0);
      // Drop it on bare desk, away from every dot.
      const bare = await page.evaluate(from=>{
        const box = document.querySelector('#stage').getBoundingClientRect();
        const dots = [...document.querySelectorAll('.pin')].map(d=>d.getBoundingClientRect());
        let best, far = 0;
        for (let x=box.x+20;x<box.right-20;x+=15) for (let y=box.y+20;y<Math.min(box.bottom,innerHeight)-20;y+=15) {
          const d = Math.min(...dots.map(b=>Math.hypot(b.x+b.width/2-x,b.y+b.height/2-y)));
          if (d > far && Math.hypot(from[0]-x,from[1]-y) > 60) { far = d; best = [x,y]; }
        }
        return [...best,far];
      },made);
      assert.ok(bare[2] > 46,'room to drop a wire: '+bare[2]);
      await drag(made,bare.slice(0,2));
      assert.equal((await saved()).build.wires.length,1);
      assert.equal(await watts('lamp'),0);
      await snap('wired');

      // Solve a challenge from its hint. The hint rings the button to press.
      await page.evaluate(()=>{
        document.querySelector('nav [data-action=challenges]').click();
        document.querySelector('[data-action=mission][data-id=first]').click();
        document.querySelector('[data-action=hint]').click();
        document.querySelector('dialog [data-show=step]').click();
      });
      assert.equal(await page.locator('#power.look-here').count(),1);
      await snap('pointer');
      await page.evaluate(()=>scrollTo(0,0));
      await tap(await middle('#power'));
      await page.locator('.prize').waitFor();
      await page.waitForTimeout(350);
      await snap('prize');
      await page.locator('.prize').waitFor({state:'detached'});
      assert.equal(await page.locator('#score').innerText(),'1');
      assert.deepEqual(errors,[]);
      console.log(size,'swapping, pulling wires, hand power, tags and putting parts away passed');
      return;
    }

    // The bike.
    await page.evaluate(()=>document.querySelector('nav [data-action=bike]').click());
    await page.locator('.track-drawing').waitFor();
    await page.locator('.bike-track').scrollIntoViewIfNeeded();
    await snap('bike');
    const turn = async (times,r = 46) => {
      await down(...await picture(411,352-r));
      for (let n=1;n<=times*16;n++) {
        const a = n/16*2*Math.PI;
        await move(...await picture(411+r*Math.sin(a),352-r*Math.cos(a)));
      }
    };
    await turn(4);
    await snap('pedal');
    const metres = () => page.locator('#distance').innerText().then(parseFloat);
    assert.ok(parseFloat(await page.locator('#speed').innerText()) > 1,'turning the pedals moves the bike');
    assert.equal(await page.locator('#rider').getAttribute('visibility'),'visible');
    await up();
    const rolled = await metres();
    assert.ok(rolled >= 1);
    await page.waitForTimeout(500);
    assert.ok(await metres() >= rolled,'it coasts');
    await page.locator('.bike-track:not(.riding)').waitFor({timeout:30000});
    // The empty battery place is next to the pedals. A drag there still pedals.
    const reach = await picture(440,305);
    await down(...reach);
    for (let n=1;n<=24;n++) {
      const a = .55+n/16*2*Math.PI;
      await move(...await picture(411+55*Math.sin(a),352-55*Math.cos(a)));
    }
    await page.locator('.bike-track.riding').waitFor();
    await up();
    assert.equal(await seen('battery'),false);
    await page.locator('.bike-track:not(.riding)').waitFor({timeout:30000});

    // Raise the road, and see that it settles on a real slope.
    const road = await picture(745,438);
    await drag(road,[road[0],road[1]-(await picture(0,30))[1]+(await picture(0,0))[1]]);
    await page.locator('.terrain [data-value="5"][aria-pressed=true]').waitFor();
    await tap(await picture(745,438));
    await page.locator('.terrain [data-value="12"][aria-pressed=true]').waitFor();
    await page.waitForTimeout(300);
    await turn(1); await up();
    assert.match(await page.locator('#toast').innerText(),/Too steep/);
    await page.waitForTimeout(300);
    const steep = await picture(745,438);
    await drag(steep,[steep[0],steep[1]+90]);
    await page.locator('.terrain [data-value="0"][aria-pressed=true]').waitFor();
    await page.waitForTimeout(300);

    // Fit the kit: tap a socket, or drag a part over from the list.
    await tap(await picture(268,352));
    assert.ok(await seen('motor'));
    if (await page.locator('.kit-row[data-id=battery] .kit-icon').isVisible()) {
      await page.locator('.kit-row[data-id=battery] .kit-icon').scrollIntoViewIfNeeded();
      await glide(await middle('.kit-row[data-id=battery] .kit-icon'),await picture(452,292));
      await snap('fit');
      await up();
    } else await tap(await picture(452,292));
    assert.ok(await seen('battery'));
    await tap(await picture(535,201));
    assert.ok(await seen('controller'));
    assert.equal(await page.locator('#drive-label').innerText(),'Electric');
    // Tap a fitted part for the next size.
    assert.equal(await pressed('motor',500),'true');
    await tap(await picture(268,352));
    assert.equal(await pressed('motor',750),'true');
    await turn(1); await up();
    await page.locator('.bike-track.riding').waitFor();
    await page.waitForFunction(()=>parseFloat(document.querySelector('#speed').textContent)>3);
    await snap('electric');
    // Pull a part off to remove it.
    await drag(await picture(535,201),await picture(690,130));
    assert.equal(await seen('controller'),false);
    assert.equal((await saved()).bike.controller,0);
    const {scroll,wide} = await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,wide:innerWidth}));
    assert.ok(scroll <= wide,'the page scrolls sideways');
    assert.deepEqual(errors,[]);
    console.log(size,'pedalling, hills and building the bike by hand passed');
  } catch (error) {
    await snap('failed-'+half);
    throw error;
  } finally { await context.close(); }
}

(async()=>{
  const browser = await chromium.launch(process.env.CHROME ? {executablePath:process.env.CHROME} : {});
  try { for (const size of sizes) await Promise.all(halves.map(half=>check(browser,size,half))); }
  finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exit(1)});
