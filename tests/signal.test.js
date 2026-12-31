import test from 'node:test';
import assert from 'node:assert/strict';
import {flashMs, flashType, longPressMs, newSignal, nextFlash, pipCode, signalWords} from '../signal.js';
import {bench,solve,applyPower,readBench,repairLimit,resistanceBetween,safeVoltage,renew} from '../circuit.js';
import {setLead} from '../leads.js';
import {lessons} from '../lessons.js';

const lesson=lessons.find(m=>m.id==='pip-signal');

test('the Pip greeting accepts two taps and a hold, with the same threshold as the lighthouse',()=>{
  assert.equal(flashType(longPressMs-1),'short');
  assert.equal(flashType(longPressMs),'long');
  for(const type of ['short','long'])assert.equal(flashType(flashMs(type)),type);
  assert.equal(signalWords(pipCode),'Tap · Tap · Hold');
  assert.deepEqual(lesson.signal,pipCode);
  const c=lesson.start(),r=solve(c);
  assert.equal(lesson.won(c,r),false);
  assert.equal(lesson.won(c,{...r,flashes:2}),false);
  assert.equal(lesson.won(c,{...r,flashes:3}),true);
});

test('every pattern keeps the longest matching start after a mistake',()=>{
  for(const wanted of ['ssl','sls','lss','lls','lsl','sll']){
    const code=[...wanted].map(x=>x==='s'?'short':'long');
    for(let i=0;i<3;i++){
      for(const type of ['short','long']){
        const sent=wanted.slice(0,i)+type[0];
        const n=[3,2,1,0].find(len=>sent.endsWith(wanted.slice(0,len)));
        const reply=nextFlash(code,i,type);
        assert.equal(reply.count,n,wanted+' after '+sent);
        assert.equal(!!reply.note,type!==code[i]);
      }
    }
    const next=newSignal(code);
    assert.equal(next.length,3);
    assert.ok(next.includes('short')&&next.includes('long'));
    assert.notDeepEqual(next,code);
  }
});

test('the button closes a real contact only while pressed and cannot latch in a saved build',()=>{
  const c=lesson.start(),snapshot=structuredClone(c);
  assert.equal(solve(c).current,0);
  assert.equal(solve(c).parts[1].volts,12);
  const r=applyPower(c,{press:1}).result;
  assert.deepEqual(r.flow,[.5,.5,.5]);
  assert.deepEqual(r.parts.map(p=>[p.volts,p.amps,p.watts]),[[12,.5,6],[0,.5,0]]);
  assert.deepEqual(c,snapshot);
  assert.equal(solve(c).current,0);
  assert.equal(solve(c,{press:0}).current,0);
  c.loads[1].on=true;
  assert.deepEqual(readBench(c),snapshot);
});

test('the continuity tester sees the temporary contact and any load along the way',()=>{
  const c=lesson.start();
  assert.equal(resistanceBetween(c,4,5,{press:1}),null);
  c.power=false;
  assert.equal(resistanceBetween(c,4,5),Infinity);
  assert.equal(resistanceBetween(c,4,5,{press:1}),0);
  assert.ok(Math.abs(resistanceBetween(c,0,1,{press:1})-24)<1e-6);
  assert.equal(resistanceBetween(c,0,1),Infinity);
  assert.equal(solve(c,{press:1}).power,0);
});

test('two hand-wired branches work independently and only the bulb branch can signal',()=>{
  const c=bench(['lamp','push','fan','push'],12,'wire');
  c.wires=[[0,2],[3,4],[5,1],[0,6],[7,8],[9,1]];
  assert.equal(solve(c).current,0);
  assert.equal(lesson.show(c,solve(c)),'.plunger[data-i="1"]');
  assert.deepEqual(solve(c,{press:1}).parts.map(p=>p.amps),[.5,.5,0,0]);
  assert.deepEqual(solve(c,{press:3}).parts.map(p=>p.amps),[0,0,.25,.25]);
  setLead(c,1,{contact:'open'});
  assert.equal(solve(c,{press:1}).current,0);
  assert.equal(solve(c,{press:3}).current,.25);
  assert.equal(lesson.show(c,solve(c)),'#wire-tools');
});

test('the voltage limit includes pressing the button, and a short trips only while held',()=>{
  const c=bench(['push','bulb'],12,'series');
  assert.equal(safeVoltage(c),6);
  assert.deepEqual(applyPower(c).burnt,[]);
  assert.deepEqual(applyPower(c,{press:0}).burnt,[1]);
  assert.equal(repairLimit(c,1),6);
  c.voltage=6;
  assert.equal(solve(c,{press:0}).current,0);
  c.loads[1]=renew(c.loads[1]);
  assert.ok(Math.abs(solve(c,{press:0}).current-.2)<1e-6);
  c.wiring='parallel';
  const short=solve(c,{press:0});
  assert.ok(short.short&&short.trip);
  assert.equal(short.current,0);
  assert.ok(Math.abs(solve(c).current-.2)<1e-6);
  assert.equal(safeVoltage(c),0);
});

test('Pip gives a repair clue for a missing button, unlit lamp or incomplete path',()=>{
  for(const [edit,selector] of [
    [c=>c.power=false,'#power'],[c=>c.voltage=6,'#dial-display'],
    [c=>c.loads.pop(),'#parts-key'],[c=>c.loads.shift(),'#quick-parts [data-kind=lamp]'],
    [c=>c.loads[0].on=false,'.device[data-part=lamp] .item'],
    [c=>c.wiring='parallel','[data-mode=series]'],
    [c=>{c.wiring='wire';c.wires=[[0,2],[3,4]]},'[data-mode=series]'],
    [c=>setLead(c,0,{broken:true}),'#wire-tools']
  ]){
    const c=lesson.start();
    edit(c);
    const r=solve(c);
    assert.equal(lesson.show(c,r),selector);
    assert.ok(lesson.feedback(c,r));
    assert.equal(lesson.won(c,{...r,flashes:3}),false);
  }
});
