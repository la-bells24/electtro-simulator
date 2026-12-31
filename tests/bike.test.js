import test from 'node:test';
import assert from 'node:assert/strict';
import {drive,advance,bikeSettings,estimate} from '../bike-model.js';
import {lessons} from '../lessons.js';

const coast=lessons.find(m=>m.id==='coast'), pace=lessons.find(m=>m.id==='pace');
const kit=bikeSettings(coast.start()), start={speed:0,distance:0,energy:0};
const near=(a,b,tolerance=1e-6)=>assert.ok(Math.abs(a-b)<tolerance,`${a} vs ${b}`);

test('The lever controls electric push, leaves pedals alone and cannot reverse the motor',()=>{
  const pedals=bikeSettings(),full=drive(kit);
  assert.deepEqual(drive(pedals,4,0),drive(pedals,4));
  assert.deepEqual(drive(kit,0,1.1),full);
  near(drive(kit,0,.5).torque,full.torque/2);
  assert.equal(drive(kit,0,-.2).force,0);
  assert.equal(drive(kit,7,.5).force,0,'the wheel can outrun the motor');
  assert.ok(drive(kit,7).force>0);
  const half=advance(start,kit,30,0,.5),flatOut=advance(start,kit,30);
  near(half.speed*3.6,17.8,.2);
  near(flatOut.speed*3.6,33.9,.2);
  near(estimate(kit,.5).speed,half.speed*3.6,.1);
  near(estimate(kit,.5).range,77,.5);
  near(estimate(kit).range,33,.5);
  assert.equal(estimate(kit,0).range,0);
  assert.ok(half.distance<flatOut.distance&&half.energy<flatOut.energy);
  const hill={...kit,grade:12};
  assert.equal(advance(start,hill,1,0,.5).speed,0);
  assert.ok(advance(start,hill,1).speed>0);
});

test('Cutting power lets the bike coast. Braking overrides any lever position',()=>{
  const fast=advance(start,kit,4);
  const rolling=advance(fast,kit,1,0,0),braking=advance(fast,kit,1,1);
  assert.ok(rolling.distance>fast.distance&&rolling.speed<fast.speed);
  assert.ok(rolling.speed>braking.speed);
  near(rolling.energy-fast.energy,5/3600);
  assert.deepEqual(advance(fast,kit,1,1,0),braking);
  assert.ok(advance(rolling,kit,1).speed>rolling.speed);
  const stopped=advance(rolling,kit,90,0,0);
  assert.equal(stopped.speed,0);
  assert.equal(advance(stopped,kit,1,0,0).distance,stopped.distance);
});

test('Quiet wheels needs 12 continuous meters with the lever down and brake off',()=>{
  const roll=(state,dt,power=0,brake=0,k=kit)=>advance(state,k,dt,brake,power,coast.course);
  const fast=roll(start,4,1),glide=roll(fast,1.5);
  assert.equal(fast.progress,0);
  near(glide.progress,glide.distance-fast.distance);
  assert.ok(glide.progress>6&&glide.progress<12);
  assert.equal(coast.won({k:kit,ride:glide}),false);
  for(const interruption of [roll(glide,.01,.05),roll(glide,.01,0,.1)]){
    assert.equal(interruption.progress,0);
    assert.equal(coast.won({k:kit,ride:roll(interruption,1.5)}),false);
  }
  const finish=roll(glide,1.5);
  assert.ok(coast.won({k:kit,ride:finish}));
  assert.equal(coast.won({k:bikeSettings(),ride:finish}),false);
  assert.equal(roll(start,10,0,0,bikeSettings()).stage,0);
  assert.equal(roll(start,10).progress,0);
});

test('Steady rider counts consecutive seconds at each displayed speed, in order',()=>{
  const ride=(state,dt,power=0,brake=0)=>advance(state,kit,dt,brake,power,pace.course);
  const at=kmh=>({...start,speed:kmh/3.6});
  assert.equal(ride(at(24),1,.7).progress,0);
  assert.ok(ride(at(12.99),.01).progress>0,'13.0 on the speedometer counts');
  assert.equal(ride(at(12.9),.01).progress,0);
  const first=ride(at(15),1.9);
  near(first.progress,1.9);
  assert.equal(first.stage,0);
  assert.equal(ride(first,.05,.5,.1).progress,0);
  assert.equal(ride(first,1,1).progress,0,'overshooting loses the streak');
  const next=ride(first,.2);
  assert.equal(next.stage,1);
  const miss=ride({...next,speed:24/3.6},1);
  assert.ok(miss.progress>0);
  const slower=ride(miss,1,0,1);
  assert.equal(slower.stage,1,'keep the first completed target');
  assert.equal(slower.progress,0);
  assert.equal(pace.won({k:kit,ride:slower}),false);
  assert.equal(pace.won({k:kit,ride:ride(miss,1.2)}),true);
});

test('The suggested lever moves work across frame rates. One fixed setting cannot win both stages',()=>{
  for(let step=0;step<=20;step++){
    const ride=advance(start,kit,50,0,step/20,pace.course);
    assert.equal(pace.won({k:kit,ride}),false,'lever at '+step*5+'%');
  }
  for(const dt of [1/120,1/30,.08]){
    let ride=start;
    for(let t=0;t<25&&ride.stage!==2;t+=dt)ride=advance(ride,kit,dt,0,ride.stage?.75:.5,pace.course);
    assert.ok(pace.won({k:kit,ride}));
  }
});
