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
  // The browser answers before the page has heard about a lost touch, so wait for the page.
  const cancel = async () => {
    if (!touch) return;
    await page.evaluate(()=>{window.lostTouch=false;document.addEventListener('pointercancel',()=>setTimeout(()=>window.lostTouch=true),{once:true})});
    await send('touchCancel',[]);
    await page.waitForFunction(()=>window.lostTouch);
  };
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
      const steadyDial = async () => {
        const [x,y] = await middle('#dial');
        assert.ok(Math.hypot(x-kx,y-ky)<1,'the dial stays under the finger as the voltage changes');
      };
      const around = d => [kx+kr*Math.sin(d*Math.PI/180),ky-kr*Math.cos(d*Math.PI/180)];
      const sweep = async (from,to) => {
        await down(...around(from));
        for (let n=1;n<=12;n++) await move(...around(from+(to-from)*n/12));
      };
      await sweep(90,57); // six volts back, from the far side of the dial
      assert.ok(Math.abs(await volts()-6) <= 1,'turned to '+await volts());
      await up();
      await steadyDial();
      await sweep(-90,-400); // past the end stop, and straight back up
      assert.equal(await volts(),0);
      await steadyDial();
      for (let n=1;n<=12;n++) await move(...around(-400+66*n/12));
      assert.ok(Math.abs(await volts()-12) <= 1,'turned back to '+await volts());
      await up();
      await page.evaluate(()=>document.querySelector('#dial').focus());
      for (let n=await volts();n!==12;n=await volts()) await page.keyboard.press(n<12?'ArrowUp':'ArrowDown');

      // With the supply off, a finger turning the fan lights the bulb.
      const press = selector => page.evaluate(s=>document.querySelector(s).click(),selector);
      assert.equal(await page.locator('.crank:visible').count(),0);
      await press('#power');
      const ring = await page.locator('.device[data-part=fan] .crank').boundingBox();
      const [ax,ay] = [ring.x+ring.width/2,ring.y+ring.height/2], reachOut = ring.width*.36;
      // Watch every frame, because the volts fall as soon as the finger rests.
      await page.evaluate(()=>{
        window.spun = {peak:0,said:''};
        const look = () => {
          const volts = parseFloat(document.querySelector('.device[data-part=lamp] [data-quantity=volts]').textContent)||0;
          spun.peak = Math.max(spun.peak,volts);
          if (spun.free && volts) spun.ran = performance.now()-spun.free;
          spun.said += document.querySelector('#guide').innerText;
          spun.frame = requestAnimationFrame(look);
        };
        look();
        document.addEventListener('pointerup',()=>{spun.free = performance.now(); spun.ran = 0},true);
        document.addEventListener('pointerdown',()=>{spun.free = 0},true);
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
      await page.waitForFunction(()=>document.querySelector('.device[data-part=lamp] [data-quantity=volts]').textContent==='0 V',null,{timeout:9000});
      const ran = await page.evaluate(()=>spun.ran);
      assert.ok(ran > 250,'it runs on after letting go, not '+ran+' ms');
      await twirl(-2);
      await up();
      assert.match(await page.evaluate(()=>spun.said),/Backwards/);
      await page.evaluate(()=>cancelAnimationFrame(spun.frame));
      await press('#power');
      assert.equal(await watts('lamp'),6);

      // Press the spinning fan and keep holding: it slows and the amps climb.
      const fanItem = '.device[data-part=fan] .item', amps = async () => parseFloat(await page.locator('.device[data-part=fan] [data-quantity=amps]').textContent());
      const says = (part,value) => page.waitForFunction(([k,v])=>document.querySelector('.device[data-part='+k+'] [data-quantity=amps]').textContent===v,[part,value],{timeout:4000});
      await page.waitForTimeout(320);
      const fanStart = await middle(fanItem);
      // Chromium rounds the pressed button's scaled box to fractions of a pixel.
      const steadyFan = async () => (await middle(fanItem)).every((v,i)=>Math.abs(v-fanStart[i])<1);
      await down(...fanStart);
      await says('fan','1 A');
      assert.equal(await page.locator('.device.gripped[data-part=fan]').count(),1);
      assert.match(await page.locator('#guide').innerText(),/Let go.*stayed at 12 V/);
      assert.ok(await steadyFan(),'the fan stays under the finger when the tip changes');
      await snap('hold');
      await up();
      await says('fan','0.25 A');
      await page.locator('[data-mode=series].try-mode').waitFor();
      assert.ok(await steadyFan(),'the next step keeps the fan in place');
      assert.equal(await page.locator('.device .item[aria-pressed=false]').count(),0,'holding is not a tap');
      // Its hand tag does the same with a finger or a key.
      await page.waitForTimeout(320);
      await down(...await middle('.device[data-part=fan] .holder'));
      await says('fan','1 A');
      await up();
      await says('fan','0.25 A');
      await page.locator('.device[data-part=fan] .holder').focus();
      await page.keyboard.down('Space');
      await says('fan','1 A');
      await page.locator('.device[data-part=fan] .holder[aria-pressed=true]').waitFor();
      await page.keyboard.up('Space');
      await says('fan','0.25 A');
      // A slow drag still picks the part up. Losing the touch lets go.
      const place = await middle(fanItem);
      await down(...place);
      await page.locator('.device.gripped').waitFor();
      await move(place[0]+40,place[1]+20);
      await page.locator('.dragging.placed').waitFor();
      assert.equal(await page.locator('.device.gripped').count(),0);
      await move(...place); await up();
      assert.deepEqual(await parts(),['fan','lamp']);
      if (touch) { await page.waitForTimeout(320); await down(...place); await page.locator('.device.gripped').waitFor(); await cancel(); await says('fan','0.25 A'); }
      assert.equal(await amps(),.25);

      // Drag the tags to change a part. One drag is one Undo.
      for (const kind of ['speaker','resistor']) {
        await press('#parts-key');
        await press('#parts [data-kind='+kind+']');
      }
      await page.waitForFunction(()=>!document.querySelector('.device').getAnimations({subtree:false}).length);
      await page.waitForTimeout(500);
      const covered = await page.evaluate(()=>[...document.querySelectorAll('.tuner,.turner,.holder,.device .remove')].filter(b=>{
        if (!b.offsetWidth) return false;
        const r = b.getBoundingClientRect();
        return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('.tuner,.turner,.holder,.remove') !== b;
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

      // Drag the arrows sideways to turn a part around. Halfway is not enough.
      const arrows = '.device[data-part=fan] .turner', facing = async () => !!(await saved()).build.loads[0].flip;
      const still = () => page.waitForFunction(()=>!document.querySelector('.device .drawing').getAnimations().length);
      const wide = Math.max(84,await page.locator('.device[data-part=fan]').evaluate(d=>d.clientWidth)*.8);
      const [tx,ty] = await middle(arrows), sideways = f => [tx+wide*f,ty+6];
      const steps = await page.evaluate(()=>document.querySelector('[data-action=undo]').disabled);
      await drag([tx,ty],sideways(.4)); await still();
      assert.equal(await facing(),false);
      await glide([tx,ty],sideways(.8));
      assert.equal(await page.locator('.device.flipped').count(),1);
      await snap('turning');
      for (let n=1;n<=6;n++) await move(...sideways(.8-n*.1));
      await up(); await still();
      assert.equal(await facing(),false,'turned back again');
      assert.equal(await page.evaluate(()=>document.querySelector('[data-action=undo]').disabled),steps);
      if (touch) { await glide([tx,ty],sideways(.8)); await cancel(); await still(); assert.equal(await facing(),false); }
      await drag([tx,ty],sideways(.8)); await still();
      assert.equal(await facing(),true);
      assert.equal(await watts('fan'),3,'a fan runs either way');
      assert.equal(await page.locator('.device .item[aria-pressed=false]').count(),0,'turning is not a tap');
      await press('[data-action=undo]');
      assert.equal(await facing(),false);
      // A tap or the Enter key turns it too.
      await page.waitForTimeout(320);
      await tap(await middle(arrows)); await still();
      assert.equal(await facing(),true);
      await page.locator(arrows).focus(); await page.keyboard.press('Enter'); await still();
      assert.equal(await facing(),false);
      await press(arrows); await still();
      await snap('turned');

      // Carry the red probe to a dot. The meter reads as soon as it touches.
      await press('[data-action=probes]');
      await page.locator('#test-value').waitFor();
      // Opening the meter resizes the desk, which moves the dots once.
      await page.evaluate(()=>new Promise(done=>{
        scrollTo(0,0);
        let last = '', same = 0;
        const look = () => {
          const b = document.querySelector('[data-test-pin="2"]').getBoundingClientRect(), now = b.x+','+b.y;
          same = now === last ? same+1 : 0; last = now;
          if (same > 5) done(); else requestAnimationFrame(look);
        };
        look();
      }));
      // The screen follows one frame behind a finger.
      const reads = value => page.waitForFunction(v=>document.querySelector('#test-value').textContent===v,value,{timeout:2000});
      // Releasing a probe can resize the meter and replace all the dots.
      // Find and measure the current dot in one frame.
      const spotOf = pin => page.evaluate(n=>{
        const b=document.querySelector('[data-test-pin="'+n+'"]').getBoundingClientRect();
        return [b.x+b.width/2,b.y+b.height/2];
      },pin);
      await reads('12.00 V');
      const grip = await page.evaluate(()=>{
        const b = document.querySelector('.probe-grip[data-probe="0"]').getBoundingClientRect();
        for (const f of [.5,.65,.8,.35]) for (const g of [.5,.7,.3]) {
          const at = [b.x+b.width*g,b.y+b.height*f];
          if (document.elementFromPoint(...at)?.dataset.probe === '0') return at;
        }
        throw Error('The red probe is covered');
      });
      const [rx,ry] = await spotOf(0), carry = ([x,y]) => [grip[0]+x-rx+4,grip[1]+y-ry+4];
      await glide(grip,carry(await spotOf(2)));
      // The fan is turned around, so its red dot is on the black wire.
      await reads('0.00 V');
      await snap('probe');
      const air = await page.evaluate(()=>{
        const stage = document.querySelector('#stage').getBoundingClientRect();
        const dots = [...document.querySelectorAll('[data-test-pin]')].map(d=>d.getBoundingClientRect());
        let best, far = 0;
        for (let x=stage.x+20;x<stage.right-20;x+=15) for (let y=stage.y+20;y<Math.min(stage.bottom,innerHeight)-30;y+=15) {
          const d = Math.min(...dots.map(b=>Math.hypot(b.x+b.width/2-x,b.y+b.height/2-y)));
          if (d > far) { far = d; best = [x,y]; }
        }
        return best;
      });
      await move(...carry(air));
      await reads('- - -');
      await page.locator('#probe-panel',{hasText:'In your hand'}).waitFor();
      await up();
      await reads('12.00 V');
      await glide(grip,carry(await spotOf(3)));
      // Settle the probe on the dot before lifting the finger. Releasing
      // at full speed can turn the next tap into a stop-fling gesture.
      if (touch) await page.waitForTimeout(100);
      await up();
      await reads('12.00 V');
      await page.locator('#probe-panel',{hasText:'Desk fan 1 −'}).waitFor();
      // Tapping dots still works, and moves the other probe next.
      await page.locator('[data-action=probeTip][data-i="1"][aria-pressed=true]').waitFor();
      await tap(await spotOf(0));
      await reads('0.00 V');
      await press('[data-action=closeProbes]');
      await press('.device[data-part=fan] .turner'); await still();
      assert.equal(await facing(),false);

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

      // A crowded desk: the black terminal sits just below the weight.
      // Both it and the arrows on the weight must still take a finger.
      await press('[data-mode=parallel]');
      await press('#power');
      for (const kind of ['lift','resistor']) {
        await press('#parts-key');
        await press('#parts [data-kind='+kind+']');
      }
      await page.evaluate(()=>scrollTo(0,0));
      const crane = '.device[data-part=lift]';
      const weight = page.locator('.hoist');
      const target = async cm => weight.evaluate((w,v)=>w.getAttribute('aria-valuenow')===String(v),cm);
      const rope = await page.locator(crane).evaluate(d=>d.clientHeight*.275);
      const [wx,wy] = await middle('.hoist svg');
      await glide([wx,wy],[wx,wy-rope/2]);
      await page.locator('.aiming .hoist-goal',{hasText:'50 cm'}).waitFor();
      assert.ok(await target(100),'dragging only previews the stop');
      await snap('crane');
      if (touch) {
        await cancel();
        assert.ok(await target(100),'a lost touch leaves the original stop');
        assert.equal(await page.locator('.aiming').count(),0);
        const [x,y]=await middle('.hoist-reading');
        await drag([x,y],[x,y-rope/2]);
      } else await up();
      await page.locator('.hoist[aria-valuenow="50"]').waitFor();
      const [gx,gy] = await middle(crane+' .tuner');
      await drag([gx,gy],[gx,gy-48]);
      await page.locator(crane+' .tuner[aria-valuenow="3"]').waitFor();
      await press('[data-action=undo]');
      assert.equal((await saved()).build.loads[2].kg,1);
      assert.ok(await target(50));
      await tap(await middle('#pins .pin[data-wire="5"]'));
      await page.locator('#wire-panel').waitFor({state:'visible'});
      await press('[data-action=closeWire]');
      await press('#power');
      await page.locator(crane+'.parked').waitFor();
      assert.equal(await watts('lift'),0);
      assert.equal(await page.locator('.hoist-reading').innerText(),'50 cm');
      await page.reload();
      await page.locator(crane+'.parked').waitFor();
      assert.equal((await saved()).build.loads[2].height,50);
      await weight.press('ArrowDown');
      assert.ok(await target(25));
      await page.locator(crane+'.parked').waitFor();
      await tap(await middle('.hoist'));
      await page.locator('.hoist[aria-valuenow="100"]').waitFor();
      await page.waitForFunction(()=>parseInt(document.querySelector('.hoist-reading').innerText)>30);
      await press('#power');
      const heldAt=(await saved()).build.loads[2].height;
      assert.ok(heldAt>25&&heldAt<100);
      await page.reload();
      await page.locator('.hoist').waitFor();
      assert.equal(await page.locator('.hoist-reading').innerText(),Math.round(heldAt)+' cm');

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
      console.log(size,'swapping, pulling wires, hand power, holding, tags, turning parts, probes, crane and putting parts away passed');
      return;
    }

    // The bike.
    await page.evaluate(()=>document.querySelector('nav [data-action=bike]').click());
    await page.locator('.track-drawing').waitFor();
    await page.locator('.bike-track').scrollIntoViewIfNeeded();
    const lever=page.getByRole('slider',{name:'Motor power'});
    assert.equal(await lever.isVisible(),false);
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
    assert.equal(await lever.inputValue(),'0');
    await page.locator('.bike-track').scrollIntoViewIfNeeded();
    const b=await lever.boundingBox(),x=b.x+b.width/2;
    const top=[x,b.y+1],middleMark=[x,b.y+b.height/2],bottom=[x,b.y+b.height-1];
    assert.ok(b.width>=44&&b.height>=70,'room to slide the lever');
    await drag([x,bottom[1]-10],top);
    await page.locator('.bike-track.driving').waitFor();
    assert.equal(await lever.inputValue(),'100');
    assert.ok(await page.locator('#watts').isVisible());
    assert.ok(parseInt(await page.locator('#watts').innerText())>5);
    await page.waitForFunction(()=>Number(document.querySelector('#speed').textContent)>10);
    await drag([x,top[1]+10],middleMark);
    assert.equal(await lever.inputValue(),'50');
    assert.equal(await page.locator('#predicted').innerText(),'17.8 km/h');
    assert.equal(await page.locator('#range').innerText(),'77 km');
    await snap('lever');
    await drag(middleMark,bottom);
    await page.locator('.bike-track.riding:not(.driving)').waitFor();
    assert.equal(await lever.inputValue(),'0');
    assert.equal(await page.locator('#watts').innerText(),'5 W');
    assert.equal(await page.locator('#drive-label').innerText(),'Coasting');
    assert.equal(await page.locator('#range').innerText(),'—');
    const coastFrom=await metres();
    await page.waitForFunction(d=>parseFloat(document.querySelector('#distance').textContent)>d,coastFrom);
    await lever.press('End');
    await lever.press('ArrowDown');
    assert.equal(await lever.inputValue(),'95');
    await page.locator('.bike-track.driving').waitFor();
    await down(...await picture(565,330));
    await page.locator('.bike-track.braking:not(.driving)').waitFor();
    assert.equal(await page.locator('#watts').innerText(),'5 W');
    await up();
    await page.locator('.bike-track.driving').waitFor();
    assert.equal(await lever.inputValue(),'95','the brake leaves the lever where you put it');
    assert.equal((await saved()).bike.throttle,undefined);
    // Tap a fitted part for the next size.
    assert.equal(await pressed('motor',500),'true');
    await tap(await picture(268,352));
    assert.equal(await pressed('motor',750),'true');
    assert.equal(await lever.inputValue(),'0');
    assert.ok(await page.locator('#torque').isVisible());
    await turn(1); await up();
    await page.locator('.bike-track.riding').waitFor();
    assert.equal(await lever.inputValue(),'100');
    await page.waitForFunction(()=>parseFloat(document.querySelector('#speed').textContent)>3);
    await snap('electric');
    // Hold the front wheel to brake. Let go and the motor pulls again.
    const pace = f => page.waitForFunction(f,null,{timeout:12000});
    await pace(()=>parseFloat(document.querySelector('#speed').textContent)>12);
    await down(...await picture(565,330));
    await page.locator('.bike-track.braking').waitFor();
    await snap('brake');
    await pace(()=>parseFloat(document.querySelector('#speed').textContent)===0);
    await page.waitForFunction(()=>/You stopped/.test(document.querySelector('#bike-guide').innerText));
    assert.match(await page.locator('#bike-guide').innerText(),/You stopped in \d+\.\d m from \d+ km/);
    const parked = await metres();
    await page.waitForTimeout(300);
    assert.equal(await metres(),parked,'it stays put while you hold');
    await up();
    await pace(()=>parseFloat(document.querySelector('#speed').textContent)>6);
    assert.equal(await page.locator('.braking').count(),0);
    // The Brake button does the same with a finger or a key.
    await page.locator('.brake-key').scrollIntoViewIfNeeded();
    await down(...await middle('.brake-key'));
    await pace(()=>parseFloat(document.querySelector('#speed').textContent)===0);
    await up();
    await pace(()=>parseFloat(document.querySelector('#speed').textContent)>6);
    await page.locator('.brake-key').focus();
    await page.keyboard.down('Enter');
    await pace(()=>parseFloat(document.querySelector('#speed').textContent)===0);
    await page.keyboard.up('Enter');
    await pace(()=>parseFloat(document.querySelector('#speed').textContent)>3);
    await page.locator('.bike-track').scrollIntoViewIfNeeded();
    // Pull a part off to remove it.
    await drag(await picture(535,201),await picture(690,130));
    assert.equal(await seen('controller'),false);
    assert.equal(await lever.isVisible(),false);
    assert.equal((await saved()).bike.controller,0);
    const {scroll,wide} = await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,wide:innerWidth}));
    assert.ok(scroll <= wide,'the page scrolls sideways');
    assert.deepEqual(errors,[]);
    console.log(size,'pedalling, hills, motor power, coasting, braking and building the bike by hand passed');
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
