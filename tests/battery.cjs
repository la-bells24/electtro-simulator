// Swap the DC supply for batteries by dragging, tapping and using the keyboard.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const base = process.env.URL || 'http://127.0.0.1:4173/';
const sizes = (process.env.SIZES || '1440x900,1024x768,390x844,320x568').split(',');

async function check(browser, size) {
  const [width,height] = size.split('x').map(Number), touch = width < 1100;
  const context = await browser.newContext({viewport:{width,height}, hasTouch:touch, isMobile:touch,
    reducedMotion:width===1024?'reduce':'no-preference'});
  const page = await context.newPage(), cdp = await context.newCDPSession(page);
  page.setDefaultTimeout(6000);
  const errors = [];
  page.on('pageerror', e=>errors.push(e.stack));
  page.on('console', m=>{if (m.type()==='error') errors.push(m.text())});
  const send = (type,points) => cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points});
  const down = async ([x,y]) => touch ? send('touchStart',[{x,y}]) : (await page.mouse.move(x,y), page.mouse.down());
  const move = async ([x,y]) => touch ? send('touchMove',[{x,y}]) : page.mouse.move(x,y);
  const up = async () => touch ? send('touchEnd',[]) : page.mouse.up();
  const glide = async (a,b,steps = 8) => {
    for (let n=1;n<=steps;n++) await move([a[0]+(b[0]-a[0])*n/steps,a[1]+(b[1]-a[1])*n/steps]);
  };
  const middle = async selector => {
    const b = await page.locator(selector).first().boundingBox();
    return [b.x+b.width/2,b.y+b.height/2];
  };
  const volts = async expected => {
    await page.waitForFunction(v=>document.querySelector('#volts').textContent.startsWith(v),expected);
  };
  const full = () => page.locator('.cell').evaluateAll(all=>all.map(c=>+c.classList.contains('full')).join(''));
  const snap = async name => {
    if (process.env.QA) await page.screenshot({path:process.env.QA+'/battery-'+name+'-'+size+'.png'});
  };
  const spare = kind => '.spare[data-cell='+kind+']';
  const press = selector => page.locator(selector).click();
  try {
    await page.goto(base);
    await page.waitForSelector('.device');
    assert.equal(await page.locator('.spare').count(),5);
    assert.equal(await page.locator('.cells').isVisible(),false);
    // Every spare is easy to tell apart and can really be hit.
    const reach = await page.locator('.spare').evaluateAll(all=>all.map(b=>{
      const r=b.getBoundingClientRect();
      return [r.width,r.height,b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height*.7))];
    }));
    for (const [w,h,hit] of reach) assert.ok(w>=28&&h>=34&&hit,'spare '+w+'x'+h+' '+hit);

    // Drag one battery in. Missing the box changes nothing.
    const tray = [await middle('#dial-display'),null];
    let from = await middle(spare('aa'));
    await down(from); await glide(from,[from[0],from[1]-40]); await up();
    await volts('12.0');
    await down(from); await glide(from,tray[0]);
    assert.equal(await page.locator('.loose-cell').count(),1);
    await snap('carry');
    await up();
    await volts('1.5');
    assert.equal(await page.locator('.loose-cell').count(),0);
    assert.equal(await page.locator('.cells').isVisible(),true);
    assert.equal(await page.locator('.dial').isVisible(),false);
    assert.equal(await full(),'100');
    await page.waitForTimeout(350);

    // Tap in two more. The box then says it is full.
    await press(spare('aa')); await volts('3.0');
    await press('.cell[data-slot="2"]'); await volts('4.5');
    assert.equal(await full(),'111');
    await snap('three');
    await press(spare('aa'));
    await page.getByText('The box holds three batteries.').waitFor();
    await volts('4.5');
    assert.equal(await page.locator('.nudge[data-action=raise]').isDisabled(),true);

    // Pull the middle one out. The volts fall while it is still in the hand.
    from = await middle('.cell[data-slot="1"]');
    const away = [from[0],Math.max(5,(await page.locator('#supply').boundingBox()).y-60)];
    await down(from); await glide(from,away);
    await volts('3.0');
    await glide(away,from); await volts('4.5');
    assert.equal(await full(),'111');
    await glide(from,away); await up();
    await volts('3.0');
    assert.equal(await full(),'101');
    await page.waitForTimeout(350);
    await press('[data-action=undo]'); await volts('4.5');
    await press('[data-action=redo]'); await volts('3.0');

    // A lost touch puts the battery back.
    if (touch) {
      from = await middle('.cell.full');
      await down(from); await glide(from,away); await volts('1.5');
      await send('touchCancel',[]); await volts('3.0');
      await page.waitForTimeout(350);
    }

    // The round buttons move one battery at a time.
    await press('.nudge[data-action=lower]'); await volts('1.5');
    await press('.nudge[data-action=raise]'); await volts('3.0');

    // A different type replaces the ones in the box.
    await press(spare('lithium')); await volts('3.7');
    assert.equal(await full(),'100');

    // The picker sets the type and the number in one tap.
    await press('#dial-display');
    await press('[data-cell=nine][data-count="1"]');
    assert.equal(await page.locator('#set-volts').innerText(),'9 V');
    assert.equal(await page.locator('[data-cell=nine][data-count="1"]').getAttribute('aria-pressed'),'true');
    assert.match(await page.locator('#voltage-status').innerText(),/^New batteries could run this circuit for about \d+ minutes\.$/);
    await snap('picker');
    const box = await page.locator('dialog').boundingBox();
    assert.ok(box.x>=0&&box.x+box.width<=width,'picker fits');
    assert.equal(await page.locator('dialog').evaluate(d=>d.scrollWidth<=d.clientWidth),true);
    assert.deepEqual(await page.locator('.battery-row button').evaluateAll(all=>all.filter(b=>b.scrollWidth>b.clientWidth+1).length),0);
    // Too much push burns out the 12 V bulb and fan, and closes the picker, like the slider does.
    await press('[data-cell=nine][data-count="2"]');
    await volts('18.0');
    assert.equal(await page.locator('.device.burnt').count(),2);
    assert.equal(await page.locator('dialog[open]').count(),0);
    await snap('burnt');

    // The guide offers fewer batteries, and the lamp works again.
    const broken = page.locator('[data-action=repairVoltage]');
    await broken.first().click();
    await volts('9.0');
    await page.locator('#guide [data-action=replace]').click();
    await page.waitForFunction(()=>document.querySelectorAll('.device.burnt').length===1);
    await page.locator('#guide [data-action=replace]').click();
    await page.waitForFunction(()=>!document.querySelector('.device.burnt'));

    // A switch alone in its own path shorts the pack, and it bursts.
    await page.evaluate(()=>document.querySelector('[data-mode=parallel]').scrollIntoView({block:'center'}));
    await page.locator('#parts-key').click();
    await page.locator('#parts [data-kind=toggle]').click();
    await page.locator('.device[data-part=toggle] .item').click();
    await page.locator('[data-mode=parallel]').click();
    await page.locator('#supply.blown.battery').waitFor();
    assert.equal(await page.locator('.cell [data-burst]').count(),1);
    await page.waitForTimeout(260);
    await snap('bang');
    await page.waitForTimeout(1800);
    await snap('burst');
    await page.locator('#guide [data-action=fixShort]').click();
    await page.locator('.cell.full').click();
    await page.locator('#supply.blown').waitFor({state:'detached'});
    assert.equal(await page.locator('.cell [data-burst]').count(),0);
    await volts('9.0');
    await page.locator('.device[data-part=toggle] .caption').first().click();
    await page.locator('dialog [data-action=remove]').click();

    // Batteries stay after a reload.
    await page.reload(); await page.waitForSelector('.device'); await volts('9.0');
    assert.equal(await full(),'100');
    assert.equal(await page.locator('.cell.fresh').count(),0);

    // Challenges bring their own supply and leave the workbench alone.
    await page.goto(base+'#pip-signal');
    await page.waitForSelector('[data-action=leaveMission]');
    assert.equal(await page.locator('.spares').isVisible(),false);
    assert.equal(await page.locator('.cells').isVisible(),false);
    await press('[data-action=leaveMission]');
    await page.getByRole('button',{name:'Workbench'}).click();
    await volts('9.0');

    // Keyboard: take one out, add one, then return to the dial.
    await page.locator('.cell.full').focus(); await page.keyboard.press('Enter'); await volts('0.0');
    await page.getByText('The battery box is empty').first().waitFor();
    assert.equal(await page.evaluate(()=>document.activeElement.dataset.slot),'0');
    await page.keyboard.press('Enter'); await volts('9.0');
    await page.locator('.to-supply').focus(); await page.keyboard.press('Enter');
    await volts('12.0');
    assert.equal(await page.evaluate(()=>document.activeElement.id),'dial');
    await page.keyboard.press('ArrowUp'); await volts('13.0');
    assert.equal(await page.locator('.cells').isVisible(),false);
    // The voltage panel leads to the batteries as well.
    await press('#dial-display'); await press('[data-action=batteries]');
    await press('[data-cell=aaa][data-count="3"]');
    await press('dialog [data-action=dcSupply]');
    assert.equal(await page.locator('dialog[open]').count(),0);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    assert.deepEqual(errors,[]);
    console.log('battery',size,'ok');
  } catch (error) {
    await page.screenshot({path:'/tmp/battery-failed-'+size+'.png'});
    console.error(size,errors);
    throw error;
  } finally { await context.close(); }
}
(async()=>{
  const browser = await chromium.launch();
  try { await Promise.all(sizes.map(size=>check(browser,size))); }
  finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exit(1)});
