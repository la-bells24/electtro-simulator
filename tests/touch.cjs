// Play by hand: grab, turn, push and tap the pictures themselves.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const base = process.env.URL || 'http://127.0.0.1:4173/';
const sizes = (process.env.SIZES || '1440x900,390x844').split(',');
// LABS=boat,drone plays only those pictures.
const wanted = process.env.LABS?.split(',');

async function check(browser, size) {
  const [width,height] = size.split('x').map(Number), touch = width < 1100;
  const context = await browser.newContext({viewport:{width,height}, hasTouch:touch, isMobile:touch});
  const page = await context.newPage(), cdp = await context.newCDPSession(page);
  page.setDefaultTimeout(9000);
  const errors = [];
  page.on('pageerror', e=>errors.push(e.stack));
  page.on('console', m=>{if (m.type()==='error') errors.push(m.text())});
  // Real touches, so a gesture stolen by page scrolling fails here.
  const finger = {
    async down(x,y) {
      if (!touch) { await page.mouse.move(x,y); await page.mouse.down(); return; }
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
    },
    async move(x,y) {
      if (!touch) { await page.mouse.move(x,y); return; }
      await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y}]});
    },
    async up() {
      if (!touch) { await page.mouse.up(); return; }
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    }
  };
  // Positions in the pictures use the 900 × 420 drawing.
  const map = async (x,y) => {
    const b = await page.locator('.bay-grips').boundingBox();
    return [b.x+x/900*b.width,b.y+y/420*b.height];
  };
  const glide = async (points, steps = 9) => {
    const spots = [];
    for (const [x,y] of points) spots.push(await map(x,y));
    await finger.down(...spots[0]);
    for (let i=1;i<spots.length;i++) for (let n=1;n<=steps;n++) {
      const [a,b] = [spots[i-1],spots[i]];
      await finger.move(a[0]+(b[0]-a[0])*n/steps,a[1]+(b[1]-a[1])*n/steps);
    }
  };
  const drag = async (points, steps) => { await glide(points,steps); await finger.up(); };
  const tap = async (x,y) => { await finger.down(...await map(x,y)); await finger.up(); };
  const arc = ([cx,cy], r, from, to) => Array.from({length:13},(_,i)=>{
    const a = (from+(to-from)*i/12)*Math.PI/180;
    return [cx+r*Math.cos(a),cy+r*Math.sin(a)];
  });
  const kit = field => page.evaluate(id=>{
    const pick = document.querySelector('#bay .choices [data-field="'+id+'"][aria-pressed=true]');
    return Number(pick ? pick.dataset.value : document.querySelector('#bay-'+id).value);
  },field);
  const word = field => page.locator('#bay .choices [data-field="'+field+'"][aria-pressed=true]').getAttribute('data-value');
  const status = name => page.locator('.bay-lab[data-status='+name+']').waitFor();
  const reading = i => page.locator('.bay-meters strong').nth(i).innerText().then(parseFloat);
  const open = async id => {
    await page.goto(base+'#story/'+id);
    await page.locator('.bay-lab[data-lab='+id+']').waitFor();
    await page.locator('.bay-window').scrollIntoViewIfNeeded();
    await status('ready');
    const {scroll,wide} = await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,wide:innerWidth}));
    assert.ok(scroll <= wide,id+' scrolls sideways');
  };
  const snap = async name => {
    if (process.env.QA) await page.screenshot({path:process.env.QA+'/touch-'+name+'-'+size+'.png'});
  };
  try {
    await page.goto(base,{waitUntil:'domcontentloaded'});
    await page.evaluate(()=>document.fonts.ready);

    if (!wanted || wanted.includes('solar')) {
      await open('solar');
      await snap('solar-ready');
      await drag([[650,110],[840,112]]);
      assert.equal(await kit('sky'),1,'clouds pushed away');
      await status('running');
      await drag(arc([320,215],100,0,58));
      assert.equal(await kit('tilt'),60,'panel turned to the sun');
      await tap(320,215); await tap(320,215);
      assert.equal(await kit('panels'),3);
      await tap(660,290); await tap(660,290);
      assert.equal(await kit('load'),0);
      await snap('solar');
      await status('done');
      // Buttons and the picture show the same settings.
      assert.equal(await page.locator('.bay-grips').isVisible(),false);
    }

    if (!wanted || wanted.includes('radio')) {
      await open('radio');
      await snap('radio-ready');
      await drag([[671,82],[706,21]]);
      assert.equal(await kit('aerial'),1);
      await drag(arc([604,307],26,-150,-84));
      assert.equal(await kit('station'),96,'dial');
      await drag([[543,240],[591,240]]);
      assert.equal(await kit('station'),99,'needle');
      await tap(324,248);
      assert.equal(await kit('gain'),2);
      await status('running');
      await snap('radio');
    }

    if (!wanted || wanted.includes('wind')) {
      await open('wind');
      await snap('wind-ready');
      await drag([[60,190],[140,190]]);
      assert.equal(await kit('wind'),12);
      await tap(345,178); await tap(345,178);
      assert.equal(await kit('diameter'),4);
      const before = await reading(0);
      // A busy computer moves the finger slowly, which is a weaker push.
      for (let i=0;i<3 && await reading(0) <= before+10;i++) await drag(arc([345,178],70,-80,120),2);
      assert.ok(await reading(0) > before+10,'a push spins the blades');
      await tap(344,345);
      assert.equal(await kit('generator'),0.35);
    }

    if (!wanted || wanted.includes('crane')) {
      await open('crane');
      await snap('crane-ready');
      await tap(133,200);
      assert.equal(await kit('voltage'),18);
      await tap(133,200);
      await tap(325,80);
      assert.equal(await kit('drum'),5);
      await status('ready');
      await page.locator('.choices [data-field=ropes][data-value="2"]').click();
      await page.locator('.bay-window').scrollIntoViewIfNeeded();
      // One drag to the boat. The crane works out lift, across and lower.
      await glide([[325,290],[440,200],[606,300]]);
      await page.waitForFunction(()=>document.querySelector('#bay-value').textContent==='Across');
      await snap('crane');
      await status('done');
      await finger.up();
    }

    if (!wanted || wanted.includes('boat')) {
      await open('boat');
      await snap('boat-ready');
      await drag([[600,350],[780,350]]);
      assert.equal(await kit('tide'),0);
      await tap(184,212);
      assert.equal(await kit('motor'),360);
      await tap(575,212);
      await status('running');
      await page.waitForFunction(()=>parseFloat(document.querySelector('#bay-value').innerText)>14);
      await drag([[575,212],[505,212]]);
      assert.equal(await word('throttle'),'slow');
      await snap('boat');
      await status('done');
    }

    if (!wanted || wanted.includes('pump')) {
      await open('pump');
      await snap('pump-ready');
      await drag([[500,87],[500,140]]);
      assert.equal(await kit('outlet'),0.5);
      await drag(arc([145,45],30,0,-60));
      assert.equal(await kit('leak'),0);
      await tap(227,243); await tap(227,243);
      assert.equal(await kit('voltage'),24);
      await tap(806,171);
      assert.equal(await kit('hose'),36);
      await status('done');
    }

    if (!wanted || wanted.includes('magnet')) {
      await open('magnet');
      await snap('magnet-ready');
      await tap(445,138); await tap(445,138);
      assert.equal(await kit('turns'),500);
      await drag([[145,330],[145,285]]);
      assert.equal(await kit('voltage'),6);
      await page.locator('.choices [data-field=core][data-value="1"]').click();
      await page.locator('.choices [data-field=gap][data-value="5"]').click();
      await page.locator('.bay-window').scrollIntoViewIfNeeded();
      // Fish it out by hand: down to the key and back up again.
      await glide([[445,138],[445,262]]);
      await page.waitForFunction(()=>/sticking/.test(document.querySelector('.bay-feedback').textContent));
      await snap('magnet');
      assert.equal(await page.locator('.bay-progress progress').evaluate(p=>p.value)<0.1,true);
      for (const y of [220,180,130,90]) await finger.move(...await map(445,y));
      await status('done');
      await finger.up();
    }

    if (!wanted || wanted.includes('drone')) {
      await open('drone');
      await snap('drone-ready');
      await page.locator('.choices [data-field=battery][data-value="24"]').click();
      await page.locator('.choices [data-field=motor][data-value="60"]').click();
      await page.locator('.bay-window').scrollIntoViewIfNeeded();
      await tap(484,288); await tap(484,288);
      assert.equal(await kit('diameter'),20);
      await glide([[330,330],[330,152]]);
      await page.waitForFunction(()=>parseFloat(document.querySelector('#bay-value').innerText)>2);
      await snap('drone');
      await status('done');
      await finger.up();
    }

    if (!wanted || wanted.includes('lighthouse')) {
      await open('lighthouse');
      await snap('lighthouse-ready');
      await tap(164,240); await tap(164,240);
      assert.equal(await kit('voltage'),12);
      const spot = a => [164+350*Math.cos(a*Math.PI/180),104+350*Math.sin(a*Math.PI/180)];
      await drag([spot(6),spot(12),spot(18)]);
      assert.equal(await kit('aim'),18);
      await tap(...spot(18)); await tap(...spot(18));
      assert.equal(await kit('lens'),3);
      const flash = async ms => {
        await finger.down(...await map(164,92));
        await page.waitForTimeout(ms);
        await finger.up();
        await page.waitForTimeout(330);
      };
      await flash(80); await flash(80);
      await snap('lighthouse');
      await flash(700);
      await status('done');
    }
    assert.deepEqual(errors,[]);
    console.log(size,wanted || 'nine pictures','played by hand');
  } catch (error) {
    await snap('failed-'+(wanted||''));
    console.error(size,page.url(),errors);
    throw error;
  } finally { await context.close(); }
}

(async()=>{
  const browser = await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{});
  try { for (const size of sizes) await check(browser,size); }
  finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1});
