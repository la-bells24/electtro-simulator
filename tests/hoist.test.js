import test from 'node:test';
import assert from 'node:assert/strict';
import {bench,solve,readBench,resistanceBetween} from '../circuit.js';
import {setLead,swapParts} from '../leads.js';
import {tuneStep} from '../hand-power.js';
import {advanceCranes,advanceHoist,hoistSettings,liftSpeed,loadY,marks,nearestMark,parked} from '../hoist.js';
import {lessons} from '../lessons.js';

test('Five stops line up with the rope and snap to the nearest mark',()=>{
  assert.deepEqual(marks.map(loadY),[129,115.25,101.5,87.75,74]);
  assert.deepEqual([-100,10,21,58,72,200].map(nearestMark),[0,0,25,50,75,100]);
  for(const mark of marks)assert.equal(nearestMark(mark),mark);
});

test('A heavier load needs more voltage and a stalled winch still draws current',()=>{
  const c=bench(['lift']),load=c.loads[0];
  const light=solve(c).parts[0];
  assert.equal(light.cmPerSecond,32);
  load.kg=tuneStep(load,1);
  assert.equal(load.kg,2);
  assert.equal(solve(c).parts[0].cmPerSecond,16);
  load.kg=tuneStep(load,1);
  const stalled=solve(c).parts[0];
  assert.equal(stalled.running,false);
  assert.equal(stalled.amps,1);
  assert.equal(stalled.watts,12);
  assert.equal(stalled.cmPerSecond,0);
  c.voltage=18;
  assert.equal(solve(c).parts[0].cmPerSecond,24);
  c.voltage=25;
  const trip=solve(c);
  assert.ok(trip.trip);
  assert.equal(trip.parts[0].cmPerSecond,0);
  assert.equal(trip.power,0);
});

test('The brake keeps its height through a power cut, an open wire and a saved game',()=>{
  const c=bench(['lift','fan'],12),load=c.loads[0];
  load.target=50;
  assert.equal(advanceHoist(load,solve(c).parts[0].cmPerSecond,.5),false);
  assert.equal(load.height,16);
  c.power=false;
  advanceHoist(load,solve(c).parts[0].cmPerSecond,10);
  assert.equal(load.height,16);
  c.power=true;
  setLead(c,0,{contact:'open'});
  advanceHoist(load,solve(c).parts[0].cmPerSecond,10);
  assert.equal(load.height,16);
  const saved=readBench(JSON.parse(JSON.stringify(c)));
  assert.deepEqual(saved,c);
  setLead(saved,0,{contact:'tight'});
  swapParts(saved,0,1);
  const moved=saved.loads[1];
  assert.equal(advanceHoist(moved,solve(saved).parts[1].cmPerSecond,100),true);
  assert.equal(moved.height,50);
  assert.ok(parked(moved));
  const r=solve(saved);
  assert.equal(r.current,.25);
  assert.equal(r.parts[1].amps,0);
  assert.equal(r.parts[1].volts,12);
  assert.ok(r.parts[0].running);
  assert.equal(advanceHoist(moved,80,.5),false);
});

test('A parked crane opens the whole series path until given another destination',()=>{
  const c=bench(['lift','resistor'],24,'series');
  const load=c.loads[0];
  const r=solve(c);
  assert.equal(r.parts[0].volts,8);
  assert.equal(r.parts[0].cmPerSecond,16);
  assert.equal(advanceHoist(load,r.parts[0].cmPerSecond,9),true);
  assert.equal(load.height,100);
  assert.equal(solve(c).current,0);
  c.power=false;
  assert.equal(resistanceBetween(c,2,3),Infinity);
  load.target=25;
  assert.ok(Math.abs(resistanceBetween(c,2,3)-12)<1e-9);
  c.power=true;
  const down=solve(c);
  assert.ok(down.parts[0].rpm<0);
  assert.ok(down.parts[1].running);
  assert.equal(advanceHoist(load,down.parts[0].cmPerSecond,9),true);
  assert.equal(load.height,25);
});

test('A hand generator can lift a weight between spins, including in reverse',()=>{
  const c=bench(['fan','lift'],12,'parallel',false);
  const load=c.loads[1];load.target=25;
  for(const volts of [9,-9]){
    const r=solve(c,{hand:{index:0,volts}});
    assert.ok(r.hand);
    assert.equal(r.parts[1].cmPerSecond,20);
    advanceHoist(load,r.parts[1].cmPerSecond,.5);
    advanceHoist(load,solve(c).parts[1].cmPerSecond,3);
  }
  assert.equal(load.height,20);
  assert.equal(liftSpeed(load,3),0);
  assert.equal(advanceHoist(load,liftSpeed(load,12),1),true);
  assert.equal(solve(c,{hand:{index:0,volts:9}}).current,0);
});

test('Two cranes stop together when the first limit switch opens',()=>{
  const c=bench(['lift','lift'],24,'series');
  const {loads}=c;
  loads[0].target=25;
  loads[1].kg=2;
  const stops=advanceCranes(loads,solve(c).parts,5);
  assert.deepEqual(stops,[{height:25,kg:1,volts:12,up:true}]);
  assert.equal(loads[0].height,25);
  assert.equal(loads[1].height,12.5);
  assert.equal(solve(c).current,0);
  assert.deepEqual(advanceCranes(loads,solve(c).parts,5),[]);
  assert.equal(loads[1].height,12.5);
  c.wiring='parallel';
  assert.equal(advanceCranes(loads,solve(c).parts,5).length,1);
  assert.equal(loads[1].height,100);
});

test('Old builds get a working crane and invalid weights and heights stay bounded',()=>{
  const c=bench(['lift','fan']);
  c.loads=[{kind:'lift',on:true},{kind:'fan',on:true,target:25,kg:2,height:30}];
  assert.deepEqual(readBench(c),bench(['lift','fan']));
  assert.deepEqual(hoistSettings({height:-3,target:12,kg:0}),{height:0,target:100,kg:1});
  assert.deepEqual(hoistSettings({height:120,target:75,kg:3}),{height:100,target:75,kg:3});
  assert.deepEqual(hoistSettings({height:'25',target:'75',kg:NaN}),hoistSettings());
});

test('Crane hints follow the next move and help recover from a missed stop',()=>{
  const half=lessons.find(m=>m.id==='halfway'),c=half.start();
  assert.equal(half.show(c,solve(c)),'.hoist');
  c.loads[0].target=50;
  assert.equal(half.show(c,solve(c)),'#dial-display');
  c.loads[0].height=50;
  assert.match(half.feedback(c,solve(c)),/below 50 cm/);
  const hand=lessons.find(m=>m.id==='hand-crane'),h=hand.start();
  h.power=true;
  assert.equal(hand.show(h,solve(h)),'#power');
  h.power=false;
  const load=h.loads[1];
  load.height=25;
  assert.equal(hand.show(h,solve(h)),'.hoist');
  load.target=0;
  assert.match(hand.show(h,solve(h)),/crank/);
  load.height=0;
  assert.equal(hand.show(h,solve(h)),'.hoist');
  load.target=25;
  assert.match(hand.show(h,solve(h)),/crank/);
});

test('Stars require an actual arrival with the right weight, direction and power source',()=>{
  const get=id=>lessons.find(m=>m.id===id);
  const heavy=get('lift'),half=get('halfway'),hand=get('hand-crane');
  const c=half.start(),h=hand.start();
  const arrival=(cm,kg,up=true,volts=18)=>({stops:[{height:cm,kg,up,volts}]});
  assert.equal(heavy.won(c,arrival(100,1)),false);
  assert.equal(heavy.won(c,arrival(100,1,true,24)),true);
  assert.equal(half.won(c,arrival(50,3,false)),false);
  assert.equal(half.won(c,arrival(50,1)),false);
  assert.equal(half.won(c,arrival(75,3)),false);
  assert.equal(half.won(c,arrival(50,3)),true);
  const spun=solve(h,{hand:{index:0,volts:9}});
  assert.equal(hand.won(h,spun),false);
  assert.equal(hand.won(h,{...solve(h),...arrival(25,1)}),false);
  assert.equal(hand.won(h,{...spun,...arrival(25,1)}),true);
  h.power=true;
  assert.equal(hand.won(h,{...spun,...arrival(25,1)}),false);
});
