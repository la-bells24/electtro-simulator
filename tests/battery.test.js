import test from 'node:test';
import assert from 'node:assert/strict';
import {CELLS,fitPack,packLabel,packName,packVolts,removePack,runningTime,saferPack} from '../battery.js';
import {bench,part,readBench,repairSafeAt,safeAt,solve} from '../circuit.js';

const powered=(kinds,kind,count,wiring)=>{
  const circuit=bench(kinds,12,wiring);
  fitPack(circuit,kind,count);
  return circuit;
};

test('one to three matching batteries add up their volts',()=>{
  const totals=Object.keys(CELLS).map(kind=>[1,2,3].map(count=>packVolts({kind,count})));
  assert.deepEqual(totals,[[1.5,3,4.5],[1.5,3,4.5],[3.7,7.4,11.1],[9,18,27],[12,24,36]]);
  assert.equal(packName({kind:'aa',count:3}),'3 × AA');
  assert.equal(packLabel({kind:'nine',count:1}),'1 9 V battery');
});

test('the solver runs a circuit from the battery total',()=>{
  const circuit=powered(['lamp'],'aa',2),result=solve(circuit);
  assert.equal(circuit.voltage,3);
  assert.ok(Math.abs(result.current-3/24)<1e-9);
  fitPack(circuit,'aa',0);
  assert.equal(solve(circuit).current,0);
  // Three AA batteries are too strong for a bare 3 V LED. Two are just right.
  const safe=n=>safeAt(powered(['led'],'aa',n),packVolts({kind:'aa',count:n}));
  assert.deepEqual([safe(1),safe(2),safe(3)],[true,true,false]);
});

test('the dial comes back where it was, unless the parts need less',()=>{
  const circuit=powered(['lamp'],'aa',1);
  fitPack(circuit,'nine',2);
  assert.equal(circuit.battery.dial,12);
  removePack(circuit,48);
  assert.equal(circuit.voltage,12);
  assert.equal(circuit.battery,undefined);
  fitPack(circuit,'aa',1);
  removePack(circuit,3);
  assert.equal(circuit.voltage,3);
});

test('a safer pack takes batteries out before it changes their type',()=>{
  const upTo=limit=>volts=>volts<=limit;
  assert.deepEqual(saferPack({kind:'nine',count:3},upTo(12)),{kind:'nine',count:1});
  assert.deepEqual(saferPack({kind:'nine',count:1},upTo(3)),{kind:'aa',count:2});
  assert.deepEqual(saferPack({kind:'aa',count:3},upTo(1)),{kind:'aa',count:0});
  const circuit=powered(['led'],'nine',1);
  circuit.loads[0]={...part('led'),burntAt:9};
  assert.deepEqual(saferPack(circuit.battery,v=>repairSafeAt(circuit,0,v)),{kind:'aa',count:2});
});

test('the running time falls with more current and uses friendly units',()=>{
  assert.equal(runningTime('aa',0),'');
  assert.equal(runningTime('aa',.125),'20 hours');
  assert.equal(runningTime('aa',2.5),'1 hour');
  assert.equal(runningTime('nine',1.1),'30 minutes');
  assert.equal(runningTime('aa',.01),'10 days');
  assert.ok(CELLS.aa.hours>CELLS.aaa.hours);
});

test('saved batteries come back, old builds still load and bad ones are refused',()=>{
  const save=c=>readBench(JSON.parse(JSON.stringify(c)));
  const circuit=powered(['lamp','fan'],'lithium',3,'series');
  assert.deepEqual(save(circuit),circuit);
  assert.equal(save({...circuit,voltage:48}).voltage,11.1);
  const old=bench(['lamp'],9);
  assert.deepEqual(save(old),old);
  assert.equal('battery' in save(old),false);
  for(const battery of [{kind:'aa',count:4},{kind:'aa',count:-1},{kind:'aa',count:1.5},{kind:'constructor',count:1},{},'aa',3])
    assert.equal(save({...circuit,battery}),null);
  assert.equal(save({...circuit,battery:{kind:'aa',count:1,dial:900}}).battery.dial,12);
  // Only batteries can give part of a volt.
  assert.equal(save({...old,voltage:4.5}),null);
});
