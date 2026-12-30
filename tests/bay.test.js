import {test} from 'node:test';
import assert from 'node:assert/strict';
import {chapters} from '../bay/story.js';
import {models, trial, advance, isLab, nextLab, readBay} from '../bay/simulation.js';
import {readKit, startingKit} from '../bay/controls.js';
import {grips, snap, between} from '../bay/grips.js';
import {nearestSlope, spotAt, turnBetween} from '../bike-touch.js';

const kits = {
  solar: {panels:3, tilt:60, load:0, sky:1},
  radio: {aerial:1, filter:.4, gain:2, station:96},
  wind: {diameter:4, pitch:20, generator:1, wind:12},
  crane: {voltage:24, drum:5, ropes:2, lever:'lift'},
  boat: {motor:360, prop:1, tide:0, throttle:'full'},
  pump: {voltage:24, hose:36, outlet:.5, leak:0},
  magnet: {turns:500, core:1, gap:5, voltage:6},
  drone: {motor:60, battery:24, diameter:20, flight:'up'},
  lighthouse: {voltage:12, lens:3, aim:18}
};

test('Bring Pip Home has nine ordered, linked labs', () => {
  assert.equal(chapters.length, 9);
  assert.deepEqual(chapters.map(c=>c.id), Object.keys(models));
  assert.equal(chapters.map(c=>c.before).filter(Boolean).length, 9);
  assert.ok(chapters.every(c=>c.after && c.task && c.name));
  assert.equal(isLab('wind'), true);
  assert.equal(isLab('wind-challenge'), false);
  assert.equal(nextLab([]).id, 'solar');
  assert.equal(nextLab(chapters.map(c=>c.id)), undefined);
});

test('Every hint leads to a win, a full progress bar and a frozen final reading', () => {
  for (const [id,model] of Object.entries(models)) {
    const state = trial(model), kit = {...kits[id]};
    const play = seconds => advance(model,kit,state,seconds);
    if (id==='crane') {
      play(3);
      kit.lever='cross';
      play(3);
      kit.lever='lower';
    }
    if (id==='boat') {
      play(6);
      kit.throttle='slow';
    }
    if (id==='drone') {
      play(4.2);
      kit.flight='hover';
    }
    if (id==='lighthouse') {
      for (const flash of ['short','short','long']) model.signal(state,flash);
    }
    play(15);
    assert.equal(state.done,true,id);
    assert.equal(model.panel(state,kit,model.read(kit,state)).progress,1,id);
    const end=structuredClone(state);
    play(5);
    assert.deepEqual(state,end);
  }
});

test('Crane, pump, magnet and drone protect against impossible loads', () => {
  const crane = trial(models.crane);
  advance(models.crane,{voltage:12,drum:10,ropes:1,lever:'lift'},crane,10);
  assert.equal(crane.height,0);
  const pump = trial(models.pump);
  advance(models.pump,{voltage:12,hose:12,outlet:4,leak:5},pump,10);
  assert.equal(pump.water,60);
  const magnet = trial(models.magnet);
  advance(models.magnet,{turns:100,core:.1,gap:20,voltage:3},magnet,10);
  assert.equal(magnet.caught,false);
  const drone = trial(models.drone);
  advance(models.drone,{motor:30,battery:12,diameter:10,flight:'up'},drone,10);
  assert.equal(drone.height,0);
});

test('Boat catches a rushed arrival and recovers in slow mode', () => {
  const model = models.boat, kit = {motor:360,prop:1,tide:1.6,throttle:'full'}, state = trial(model);
  advance(model,kit,state,30);
  assert.match(state.halt,/bumper/);
  assert.equal(state.distance,18);
  assert.equal(state.speed,0);
  const paused = structuredClone(state);
  kit.throttle='slow';
  advance(model,kit,state,5);
  assert.deepEqual(state,paused);
  state.halt = '';
  advance(model,kit,state,30);
  assert.equal(state.done,true);
});

test('Lighthouse only accepts the visible two-short-one-long code', () => {
  const model = models.lighthouse, kit = kits.lighthouse, state = trial(model);
  for (const flash of ['long','short','short']) model.signal(state,flash);
  advance(model,kit,state,4);
  assert.equal(state.done,false);
  assert.match(state.error,/two short flashes/);
  model.signal(state,'clear');
  for (const flash of ['short','short','long']) model.signal(state,flash);
  advance(model,kit,state,4);
  assert.equal(state.done,true);
});

test('Restoring a game keeps only valid settings and resets movement commands', () => {
  const saved = {completed:['solar','solar','made-up'],settings:{
    crane:{voltage:24,drum:5,ropes:2,lever:'lower',extra:'bad'},
    solar:{panels:3,tilt:60,load:0,sky:1,extra:'bad'},
    lighthouse:{voltage:99,lens:99,aim:999}
  }};
  const restored = readBay(saved);
  assert.deepEqual(restored.completed,['solar']);
  assert.deepEqual(restored.settings.crane,{voltage:24,drum:5,ropes:2,lever:'lift'});
  assert.deepEqual(restored.settings.solar,{panels:3,tilt:60,load:0,sky:1});
  assert.deepEqual(restored.settings.lighthouse,{voltage:6,lens:12,aim:6});
  const kit = startingKit(models.drone,{motor:90,battery:24,diameter:20,flight:'down'});
  assert.deepEqual(kit,{motor:90,battery:24,diameter:20,flight:'up'});
  assert.deepEqual(readKit(models.radio,{station:96.25}),{aerial:.28,filter:2.5,gain:1,station:93});
});

const near = (a,b,tolerance=1e-6)=>assert.ok(Math.abs(a-b)<tolerance, a+' should be near '+b);

test('Every starting machine needs a player decision and has three live readings',()=>{
  for (const {id} of chapters) {
    const m=models[id], kit=readKit(m), s=trial(m);
    assert.deepEqual(readKit(m,kits[id]),kits[id]);
    advance(m,kit,s,90);
    assert.equal(s.done,false,id);
    const display=m.panel(s,kit,m.read(kit,s));
    assert.equal(display.stats.length,3,id);
    assert.ok(display.tip && display.label && display.value,id);
    assert.ok(display.progress>=0 && display.progress<1,id);
    assert.doesNotMatch(display.stats.join(' '),/undefined|NaN|Infinity/);
  }
});

test('Saved controls are typed, bounded and restored independently of stored trial state',()=>{
  assert.equal(isLab('__proto__'),false);
  assert.equal(isLab('toString'),false);
  assert.deepEqual(readBay({completed:'solar'}),{completed:[],settings:{}});
  const raw={completed:['drone','radio','radio','junk','solar'], settings:{
    drone:{flight:'hover',motor:60,diameter:NaN,battery:'24'},
    wind:{diameter:4,pitch:23,wind:13,generator:Infinity},
    radio:{station:96.5,gain:'4',lock:3,done:true}
  }};
  const restored=readBay(raw);
  raw.settings.radio.station=99;
  assert.deepEqual(restored.completed,['solar','radio','drone']);
  assert.equal(nextLab(restored.completed).id,'wind');
  assert.deepEqual(restored.settings.radio,{station:96.5,gain:1,aerial:0.28,filter:2.5});
  assert.deepEqual(restored.settings.drone,{motor:60,battery:12,diameter:10,flight:'up'});
  assert.deepEqual(restored.settings.wind,{diameter:4,pitch:45,wind:8,generator:0});
  assert.deepEqual(readBay(restored),restored);
  assert.deepEqual(startingKit(models.boat,{...kits.boat,throttle:'stop'}),kits.boat);
});

test('Solar charge integrates usable watts over time and can drain without going negative',()=>{
  const m=models.solar, k=kits.solar, s=trial(m);
  near(m.read(k).power,18);
  near(m.read({...k,tilt:0}).power,9);
  near(m.read({...k,panels:1,sky:0.25}).power,1.5);
  advance(m,k,s,1);
  near(s.charge,16.2);
  const drain={...k,panels:1,load:9};
  advance(m,drain,s,2);
  near(s.charge,10.2);
  advance(m,drain,s,10);
  assert.equal(s.charge,0);
  advance(m,k,s,4);
  assert.equal(s.charge,60);
  const end={...s};
  advance(m,drain,s,1);
  assert.deepEqual(s,end);
});

test('A radio lock needs three continuous seconds without interference or clipping',()=>{
  const m=models.radio, k=kits.radio, s=trial(m);
  assert.equal(m.read({...k,gain:4}).clipped,true);
  assert.equal(m.read({...k,filter:1}).clear,false);
  assert.equal(m.read({...k,aerial:0.28}).clear,false);
  assert.equal(m.read({...k,aerial:0.6}).clear,true);
  advance(m,k,s,2.9);
  assert.equal(s.done,false);
  advance(m,{...k,station:95.5},s,0.01);
  assert.equal(s.lock,0);
  advance(m,k,s,3);
  assert.equal(s.done,true);
  assert.equal(s.lock,3);
});

test('Wind power follows swept area and speed cubed, with a real load on the rotor',()=>{
  const m=models.wind, k=kits.wind, s=trial(m);
  near(m.read(k,s).available/m.read({...k,diameter:2},s).available,4);
  near(m.read({...k,wind:8},s).available/m.read({...k,wind:4},s).available,8);
  advance(m,{...k,generator:0},s,10);
  const free=s.omega;
  assert.ok(free>0);
  advance(m,k,s,0.3);
  assert.ok(s.omega<free && s.energy>0);
  const charge=s.energy;
  m.adjust(s,'diameter');
  assert.equal(s.omega,0);
  assert.equal(s.energy,charge);
  advance(m,k,s,4);
  assert.ok(s.done && s.energy===6000);
});

test('The crane cannot cross low or release the battery between the pier and boat',()=>{
  const m=models.crane, k=kits.crane, s=trial(m);
  const move=(lever,time)=>advance(m,{...k,lever},s,time);
  near(m.read(k,s).pull,864);
  near(m.read({...k,drum:10},s).pull,432);
  move('lift',1);
  assert.ok(s.height>0 && s.height<3);
  move('cross',3);
  assert.equal(s.across,0);
  move('lift',3);
  assert.equal(s.height,3);
  move('cross',1);
  near(s.across,0.5);
  move('lower',4);
  assert.equal(s.height,3);
  assert.equal(s.done,false);
  move('cross',2);
  move('lower',3);
  assert.equal(s.done,true);
  assert.equal(s.height,0);
  assert.equal(s.across,1);
});

test('The tug starts harder but the fast propeller reaches a higher speed',()=>{
  const m=models.boat, k=kits.boat;
  const tug={...k,prop:1.35}, fast={...k,prop:0.65};
  const a=trial(m), b=trial(m);
  assert.ok(m.read(tug,a).acceleration>m.read(fast,b).acceleration);
  advance(m,tug,a,6);
  advance(m,fast,b,6);
  assert.ok(a.speed<b.speed);
  advance(m,{...tug,throttle:'stop'},a,4);
  assert.equal(a.speed,0);
  near(a.energy,6000-6*k.motor);
});

test('All motor, propeller and tide combinations can slow by the yellow buoy and dock',()=>{
  const m=models.boat;
  for (const motor of [180,360,540]) for (const prop of [1.35,1,0.65]) for (const tide of [0,0.8,1.6]) {
    const k={motor,prop,tide,throttle:'full'}, s=trial(m);
    while (s.distance<16 && s.time<40 && !s.failed) advance(m,k,s,0.05);
    assert.equal(m.read(k,s).tide,0);
    advance(m,{...k,throttle:'slow'},s,14);
    assert.ok(s.done && s.distance===24 && s.speed<=1.2 && !s.bump && s.energy>0,JSON.stringify({k,s}));
  }
});

test('An empty pack freezes the boat until a fresh launch',()=>{
  const m=models.boat, s=trial(m);
  s.energy=9;
  advance(m,kits.boat,s,2);
  assert.equal(s.energy,0);
  assert.match(s.failed,/empty/);
  const stopped={...s};
  advance(m,kits.boat,s,2);
  assert.deepEqual(s,stopped);
  assert.equal(trial(m).energy,6000);
});

test('Pump output follows hose area and available pressure, with a leak that can refill the room',()=>{
  const m=models.pump, k=kits.pump, s=trial(m);
  near(m.read({...k,hose:24}).output/m.read({...k,hose:12}).output,4);
  assert.ok(m.read(k).output>m.read({...k,outlet:4}).output);
  advance(m,k,s,2);
  near(s.water,60-2*m.read(k).output);
  advance(m,{...k,leak:5,voltage:12,outlet:4},s,4);
  assert.equal(s.water,60);
  advance(m,k,s,8);
  assert.equal(s.water,0);
});

test('A coil overload cuts power, and dropping the key can be recovered without resetting',()=>{
  const m=models.magnet, k=kits.magnet, s=trial(m);
  const trip=m.read({...k,voltage:9,turns:100});
  assert.ok(trip.trip && !trip.amps && !trip.force);
  near(m.read(k).force/m.read({...k,gap:10}).force,4);
  advance(m,k,s,3);
  assert.ok(s.caught && s.key>0);
  advance(m,{...k,voltage:0},s,1);
  assert.ok(s.dropped && !s.caught && !s.key);
  advance(m,k,s,6);
  assert.ok(s.caught && s.done && s.key===1);
});

test('Flying through the target does not deliver the lamp, but returning and hovering does',()=>{
  const m=models.drone, k=kits.drone, s=trial(m);
  const move=(flight,time)=>advance(m,{...k,flight},s,time);
  move('up',8);
  assert.equal(s.height,8);
  move('hover',4);
  assert.equal(s.hold,0);
  move('down',2);
  move('hover',1.5);
  assert.ok(s.hold>0 && s.hold<2);
  move('down',0.02);
  assert.equal(s.hold,0);
  move('hover',3);
  assert.ok(s.done && s.height>=5 && s.height<=7);
  assert.equal(s.hold,2);
});

test('The beacon must stay visible for complete flashes, with a gap between them',()=>{
  const m=models.lighthouse, k=kits.lighthouse, s=trial(m);
  near(m.read(k).power/m.read({...k,voltage:6}).power,4);
  assert.equal(m.read({...k,lens:12}).visible,false);
  assert.equal(m.read({...k,aim:0}).visible,false);
  m.signal(s,'unknown');
  assert.deepEqual(s.queue,[]);
  for (const flash of ['short','short','long','long']) m.signal(s,flash);
  assert.deepEqual(s.queue,['short','short','long']);
  advance(m,k,s,0.5);
  assert.deepEqual(s.sent,['short']);
  assert.ok(s.gap>0);
  advance(m,{...k,aim:0},s,0.1);
  assert.deepEqual(s.sent,[]);
  assert.deepEqual(s.queue,[]);
  assert.match(s.error,/lost sight/);
  m.signal(s,'long');
  advance(m,k,s,0.6);
  assert.ok(s.remaining>0);
  m.signal(s,'clear');
  assert.deepEqual(s.queue,[]);
  assert.equal(s.remaining,0);
  assert.equal(s.done,false);
});

test('Long and short animation frames integrate the same states, and invalid times are ignored',()=>{
  for (const [id,m] of Object.entries(models)) {
    const k=kits[id], a=trial(m), b=trial(m);
    for (const dt of [NaN,Infinity,0,-1]) advance(m,k,a,dt);
    assert.deepEqual(a,b);
    advance(m,k,a,1);
    for (let i=0;i<60;i++) advance(m,k,b,1/60);
    for (const [key,value] of Object.entries(a)) {
      if (typeof value==='number') near(value,b[key]);
      else assert.deepEqual(value,b[key]);
    }
  }
});

test('Every picture has parts to grab and they settle on real settings', () => {
  assert.deepEqual(Object.keys(grips).sort(), Object.keys(models).sort());
  for (const [id,model] of Object.entries(models)) {
    assert.ok(grips[id].length >= 2, id);
    for (const control of model.controls) {
      const low = control.values ? control.values[0] : control.min;
      assert.equal(snap(control, low), low, id+' '+control.id);
      if (typeof low !== 'number') continue;
      const high = control.values ? control.values.at(-1) : control.max;
      for (let i = 0; i <= 20; i++) {
        const value = snap(control, low+(high-low)*i/20);
        if (control.values) assert.ok(control.values.includes(value), id+' '+control.id);
        else assert.ok(value >= Math.min(low,high) && value <= Math.max(low,high), id+' '+control.id);
      }
    }
  }
  assert.equal(between([0,10,30],[1,2,4],20), 3);
  assert.equal(between([30,10,0],[4,2,1],20), 3);
  assert.equal(between([0,10],[1,2],-5), 1);
});

test('A hand can guide the magnet and a held flash counts once', () => {
  const {magnet, lighthouse} = models;
  let state = trial(magnet), kit = {...kits.magnet};
  state.hand = 0;
  advance(magnet,kit,state,1);
  assert.equal(state.caught, true);
  assert.equal(state.height, 0, 'the key waits for the hand');
  state.hand = 1;
  advance(magnet,kit,state,0.5);
  assert.ok(state.height > 0.3 && state.height < 0.6);
  // Letting go hands the key over to the winch.
  state.hand = null;
  advance(magnet,kit,state,3);
  assert.equal(state.done, true);

  state = trial(lighthouse); kit = {...kits.lighthouse};
  for (const flash of ['short','short','long']) {
    lighthouse.flash(state,flash);
    advance(lighthouse,kit,state,0.1);
  }
  assert.equal(state.sent.length, 3-state.queue.length);
  advance(lighthouse,kit,state,2);
  assert.equal(state.done, true);
});

test('The bike finds the nearest part and slope for a finger', () => {
  assert.equal(spotAt(268,352),'motor');
  assert.equal(spotAt(411,319),'crank');
  assert.equal(spotAt(452,292),'battery');
  assert.equal(spotAt(535,201),'controller');
  assert.equal(spotAt(745,440),'hill');
  assert.equal(spotAt(100,100),null);
  assert.deepEqual([0,2,3,8,9,12].map(nearestSlope),[0,0,5,5,12,12]);
  assert.ok(Math.abs(turnBetween(3.1,-3.1)-0.0832) < 0.001, 'turning past the far side stays a small turn');
});
