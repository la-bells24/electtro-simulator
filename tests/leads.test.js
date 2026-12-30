import {test} from 'node:test';
import assert from 'node:assert/strict';
import {bench,solve,applyPower,readBench,removePart,safeVoltage,repairLimit,resistanceBetween} from '../circuit.js';
import {setLead,removeLead,moveEnd,swapParts,turnPart,leadPairs,POS_RAIL,NEG_RAIL,cableOhms} from '../leads.js';
import {lessons} from '../lessons.js';

const near=(value,expected)=>assert.ok(Math.abs(value-expected)<1e-6,`Expected ${expected}, got ${value}`);
const configure=(c,i,changes)=>{setLead(c,i,changes);return c};
const copper={length:50,area:.05,metal:'copper'};
const getLesson=id=>lessons.find(m=>m.id===id);

test('A loose branch wavers, loses contact and touches without disturbing the other branch',()=>{
  const c=configure(bench(),0,{contact:'loose'});
  const r=solve(c);
  near(r.leads[0].ohms,12);
  near(r.parts[0].volts,8);
  near(r.parts[0].amps,1/3);
  near(r.leads[0].volts,4);
  near(r.leads[0].watts,4/3);
  near(r.loss,4/3);
  near(r.power,7);
  near(r.leads[4].amps,1/3+.25);
  near(r.leads[5].amps,1/3+.25);
  const gap=solve(c,{step:2});
  assert.ok(gap.leads[0].open);
  near(gap.leads[0].volts,12);
  near(gap.leads[0].amps,0);
  near(gap.parts[0].watts,0);
  near(gap.current,.25);
  for(let step=0;step<24;step++){
    const reading=solve(c,{step});
    assert.equal(reading.parts[1].rpm,1200);
    near(reading.parts[1].volts,12);
    near(reading.parts[1].amps,.25);
    near(reading.flow[0],reading.parts[0].amps);
    near(reading.flow[1],reading.parts[0].amps);
  }
  near(solve(c,{step:4}).parts[0].volts,12);
  setLead(c,0,{contact:'tight'});
  for(let step=0;step<12;step++)near(solve(c,{step}).current,.75);
});

test('A loose supply or return wire affects all the parallel branches together',()=>{
  for(const index of [4,5]){
    const c=configure(bench(),index,{contact:'loose'});
    const values=new Set();
    for(let step=0;step<12;step++){
      const r=solve(c,{step});
      const w=r.leads[index];
      near(r.parts[0].volts,r.parts[1].volts);
      near(r.parts[0].volts+w.volts,12);
      near(w.amps,r.current);
      near(r.current,r.parts[0].amps+r.parts[1].amps);
      near(r.parts[0].amps,2*r.parts[1].amps);
      near(w.watts,r.loss);
      values.add(r.parts[0].volts);
    }
    assert.ok(values.has(0)&&values.has(12)&&values.size>4);
    setLead(c,index,{contact:'open'});
    near(solve(c).current,0);
    near(solve(c).leads[index].volts,12);
  }
});

test('A wiggle changes only the chosen loose clamp and never reconnects a broken wire',()=>{
  const c=configure(bench(),0,{contact:'loose'});
  const key=leadPairs(c)[0].key;
  const closed={step:2,wiggle:{key,open:false}},open={step:0,wiggle:{key,open:true}};
  near(solve(c,closed).current,.75);
  near(solve(c,open).current,.25);
  near(solve(c,{step:2}).current,.25);
  setLead(c,0,{broken:true});
  near(solve(c,closed).current,.25);
  setLead(c,0,{broken:false,contact:'tight'});
  near(solve(c,open).current,.75);
});

test('Dragging a loose end changes resistance smoothly until the contact opens',()=>{
  const c=bench();
  const key=leadPairs(c)[0].key;
  const sample=pull=>solve(c,{wiggle:{key,pull}}).leads[0];
  assert.equal(sample(.1).contact,'tight');
  near(sample(.1).amps,.5);
  let last=.5;
  for(const pull of [.2,.3,.4,.5,.6,.7,.8]){
    const w=sample(pull);
    assert.equal(w.contact,'loose');
    assert.ok(w.amps>0&&w.amps<last);
    near(w.watts,w.joint*w.amps**2);
    last=w.amps;
  }
  assert.ok(sample(1).open);
  near(sample(1).volts,12);
  setLead(c,0,{broken:true});
  assert.ok(sample(0).open);
});

test('One broken wire stops a whole series circuit and has the full supply voltage across its gap',()=>{
  for(const i of [0,1,2]){
    const c=configure(bench(['bulb','bulb'],12,'series'),i,{broken:true});
    const r=solve(c);
    assert.equal(r.trip,false);
    assert.equal(r.current,0);
    assert.ok(r.parts.every(p=>!p.running));
    near(r.leads[i].volts,12);
    for(const lead of r.leads)near(lead.amps,0);
    setLead(c,i,{contact:'tight'});
    near(solve(c).current,0);
    setLead(c,i,{broken:false});
    near(solve(c).current,.2);
  }
});

test('Cable length, cross section and metal change resistance, wire losses and speed',()=>{
  near(cableOhms(copper),17.5);
  near(cableOhms({...copper,area:1}),.875);
  near(cableOhms({...copper,length:10}),3.5);
  near(cableOhms({...copper,metal:'aluminum'}),28.2);
  const c=configure(bench(['engine'],24),0,copper);
  const r=solve(c);
  near(r.current,24/(17.5+8));
  near(r.loss,17.5*r.current**2);
  near(r.leads[0].volts+r.parts[0].volts,24);
  assert.equal(r.parts[0].rpm,364);
  setLead(c,0,{area:1});
  assert.equal(solve(c).parts[0].rpm,1594);
  setLead(c,0,{metal:'aluminum'});
  assert.ok(solve(c).parts[0].rpm<1500);
  setLead(c,0,{metal:'patch'});
  assert.deepEqual(c.leads,{});
  assert.equal(solve(c).parts[0].rpm,1800);
});

test('Power balances for mixed wire and contact resistance, switches, and manual branches',()=>{
  const c=bench(['toggle','resistor','lamp','lamp'],12,'wire');
  c.loads[0].on=true;
  c.wires=[[0,2],[3,4],[5,6],[6,8],[7,1],[1,9]];
  setLead(c,1,copper);
  setLead(c,2,{contact:'loose'});
  setLead(c,3,{...copper,area:1});
  setLead(c,5,{...copper,length:1});
  for(let step=0;step<12;step++){
    const r=solve(c,{step});
    const total=r.parts.reduce((sum,p)=>sum+p.watts,0);
    near(total+r.loss,12*r.current);
    near(r.current,r.flow[0]);near(r.current,r.flow[2]);
    near(r.current,r.parts[0].amps);
    near(r.current,r.parts[1].amps);
    near(r.current,r.flow[4]-r.flow[5]);
    near(r.flow[3],-r.flow[5]);
    for(const w of r.leads)near(w.watts,w.volts*Math.abs(w.amps));
  }
});

test('Lead settings are restored by terminal pair across saved builds, removals, and mode changes',()=>{
  const c=bench(['lamp','motor','fan'],6,'wire');
  c.wires=[[0,2],[1,3],[0,4],[1,5],[0,6],[1,7]];
  setLead(c,2,{broken:true});setLead(c,4,{...copper,contact:'loose'});
  c.wiring='parallel';
  setLead(c,4,{contact:'open'});setLead(c,6,copper);
  const saved=readBench(JSON.parse(JSON.stringify(c)));
  assert.deepEqual(saved,c);
  removePart(saved,1);
  assert.equal(solve(saved).leads[2].contact,'open');
  near(solve(saved).leads[4].ohms,17.5);
  saved.wiring='wire';
  assert.equal(solve(saved).leads[2].contact,'loose');
  near(solve(saved).leads[2].cable,17.5);
  assert.ok(!solve(saved).leads.some(w=>w.config.broken));
  removeLead(saved,2);
  saved.wires.push([4,0]);
  assert.deepEqual(solve(saved).leads[3].config,{});
  assert.deepEqual(readBench(saved),saved);
  saved.leads={'wire-0-4':{contact:'bad',area:-1,length:999,metal:'__proto__',broken:'yes'},'wire-1-400':{broken:true}};
  assert.deepEqual(readBench(saved).leads,{});
});

test('Continuity works with power off and measures the actual network across the probes',()=>{
  const c=bench();
  assert.equal(resistanceBetween(c,0,1),null);
  c.power=false;
  near(resistanceBetween(c,0,0),0);
  near(resistanceBetween(c,0,2),0);
  near(resistanceBetween(c,2,POS_RAIL),0);
  near(resistanceBetween(c,3,NEG_RAIL),0);
  near(resistanceBetween(c,0,1),16);
  near(resistanceBetween(c,2,3),16);
  setLead(c,0,{contact:'open'});
  near(resistanceBetween(c,0,2),72,'the meter can find an alternate path');
  near(resistanceBetween(c,2,3),24);
  setLead(c,4,{broken:true});
  assert.equal(resistanceBetween(c,0,2),Infinity);
  assert.equal(resistanceBetween(c,POS_RAIL,0),Infinity);
  const s=bench(['bulb','bulb'],12,'series',false);
  near(resistanceBetween(s,1,0),60);
  setLead(s,1,copper);
  near(resistanceBetween(s,0,1),77.5);
  near(resistanceBetween(s,3,4),17.5);
  setLead(s,1,{broken:true});
  assert.equal(resistanceBetween(s,4,3),Infinity);
  assert.equal(resistanceBetween(s,0,1),Infinity);
  for(const [a,b] of [[0,2],[1,5]])near(resistanceBetween(s,a,b),0);
  const sw=bench(['toggle'],12,'series',false);
  assert.equal(resistanceBetween(sw,0,1),Infinity);
  sw.loads[0].on=true;
  near(resistanceBetween(sw,0,1),0);
  const led=bench(['led'],3,'parallel',false);
  assert.equal(resistanceBetween(led,2,3),Infinity);
});

test('A disconnected LED cannot generate voltage or lift a probe above the supply',()=>{
  for(const wires of [[],[[0,2]],[[0,3]],[[1,3]]]){
    const c={...bench(['led'],12,'wire'),wires};
    const r=solve(c);
    near(r.parts[0].volts,0);
    near(r.pins[0]-r.pins[1],12);
    assert.equal(r.current,0);
  }
  for(const index of [0,1]){
    const c=configure(bench(['led','fan'],12),index,{contact:'open'});
    const r=solve(c);
    near(r.parts[0].volts,0);
    near(r.leads[index].volts,12);
    near(r.current,.25);
    assert.ok(!r.parts[0].over);
  }
  const reversed=bench(['horn','lift','led'],1,'wire');
  reversed.wires=[[2,1],[3,0],[7,0],[6,4]];
  setLead(reversed,3,{metal:'aluminum',length:100,area:.2});
  const r=solve(reversed);
  near(r.pins[0],1);
  near(r.current,0);
  for(const p of solve(bench(['led','beacon'],1,'series')).pins)assert.ok(p>=0&&p<=1);
});

test('Loose contacts can eventually burn a light and never justify raising the safe limit',()=>{
  const c=configure(bench(['bulb'],7),0,{contact:'loose'});
  assert.equal(safeVoltage(c),6);
  assert.deepEqual(applyPower(c,{step:2}).burnt,[]);
  assert.deepEqual(applyPower(c,{step:0}).burnt,[]);
  assert.deepEqual(applyPower(c,{step:4}).burnt,[0]);
  near(c.loads[0].burntAt,7);
  assert.equal(repairLimit(c,0),6);
  setLead(c,0,{contact:'tight'});
  assert.deepEqual(applyPower(c).burnt,[]);
  near(solve(c).current,0);
  c.power=false;
  assert.equal(resistanceBetween(c,2,3),Infinity);
});

test('A short through a cable remains protected and an open wire clears that fault',()=>{
  const c=bench(['fan'],12,'wire');
  c.wires=[[0,2],[3,1],[1,0]];
  setLead(c,2,copper);
  const short=solve(c);
  assert.ok(short.trip&&short.short);
  near(short.current,0);near(short.power,0);near(short.loss,0);
  setLead(c,2,{contact:'open'});
  assert.ok(!solve(c).short);
  near(solve(c).current,.25);
});

test('Swapping two parts keeps hand-made wires and wire settings with them',()=>{
  const c=bench(['lamp','fan','bulb'],12,'wire');
  c.wires=[[0,2],[3,1],[5,6]];
  setLead(c,0,copper);setLead(c,2,{contact:'open'});
  const before=solve(c);
  swapParts(c,0,2);
  assert.deepEqual(c.loads.map(p=>p.kind),['bulb','fan','lamp']);
  assert.deepEqual(c.wires,[[0,6],[7,1],[5,2]]);
  const after=solve(c);
  near(after.current,before.current);
  near(after.parts[2].volts,before.parts[0].volts);
  assert.deepEqual(after.leads.map(w=>w.contact),['tight','tight','open']);
  assert.equal(after.leads[0].config.length,50);
  // An empty place, or the same place twice, changes nothing.
  const copy=structuredClone(c);
  swapParts(c,0,0);swapParts(c,1,3);
  assert.deepEqual(c,copy);
});

test('A swapped branch takes its loose wire along in parallel',()=>{
  const c=configure(bench(),0,{contact:'open'});
  swapParts(c,0,1);
  assert.deepEqual(c.loads.map(p=>p.kind),['fan','lamp']);
  const r=solve(c);
  near(r.parts[0].amps,.25);
  near(r.parts[1].amps,0);
});

test('Turning a part leaves the wires where they are on the desk',()=>{
  const c=bench(['led','motor'],3,'wire');
  c.wires=[[0,2],[3,4],[5,1]];
  setLead(c,0,copper);setLead(c,1,{contact:'loose'});
  const before=structuredClone(c);
  turnPart(c,0);
  assert.deepEqual(c.wires,[[0,3],[2,4],[5,1]]);
  assert.deepEqual(solve(c).leads.map(w=>w.contact),['tight','loose','tight']);
  assert.equal(solve(c).leads[0].config.length,50);
  turnPart(c,0);
  assert.deepEqual(c,before);
  turnPart(c,3);
  assert.deepEqual(c,before);
  // A loose automatic wire stays loose, whichever way its part faces.
  for(const wiring of ['parallel','series']){
    const auto=configure(bench(['motor','lamp'],12,wiring),1,{contact:'open'});
    const contacts=solve(auto).leads.map(w=>w.contact);
    turnPart(auto,0);
    assert.deepEqual(solve(auto).leads.map(w=>w.contact),contacts);
  }
});

test('Back to front is won by turning the LED, not by anything else',()=>{
  const m=getLesson('turn-around'),c=m.start();
  assert.equal(m.won(c,solve(c)),false);
  turnPart(c,1);
  assert.equal(m.won(c,solve(c)),false);
  turnPart(c,0);
  assert.ok(m.won(c,solve(c)));
});

test('Troubleshooting missions require a real repair or the specified measurement',()=>{
  const m=getLesson('loose-wire'),c=m.start();
  for(let step=0;step<12;step++)assert.equal(m.won(c,solve(c,{step})),false);
  setLead(c,0,{contact:'tight'});
  assert.ok(m.won(c,solve(c)));
  const long=getLesson('long-cable'),motor=long.start();
  setLead(motor,0,{length:1});
  assert.equal(long.won(motor,solve(motor)),false);
  setLead(motor,0,{length:50,area:1});
  assert.ok(long.won(motor,solve(motor)));
  const meter=getLesson('voltmeter'),pair=meter.start();
  for(const [a,b] of [[2,3],[4,5]])assert.ok(meter.won(pair,solve(pair),{mode:'volts',pins:[a,b]}));
  for(const [a,b] of [[3,2],[0,1],[2,4]])assert.equal(meter.won(pair,solve(pair),{mode:'volts',pins:[a,b]}),false);
  const mystery=getLesson('detective');
  assert.equal(mystery.won(pair,solve(pair)),false);
  assert.ok(mystery.won(pair,solve(pair),null,true));
});

test('Moving one end of a wire keeps the cable and never doubles a connection',()=>{
  const c=bench(['lamp','fan'],12,'wire');
  c.wires=[[0,2],[3,1],[5,1]];
  setLead(c,0,{metal:'copper',length:50,area:.2});
  moveEnd(c,0,0,4);
  assert.deepEqual(c.wires,[[0,4],[3,1],[5,1]]);
  assert.equal(leadPairs(c).filter(p=>c.leads[p.key]).length,1);
  assert.equal(c.leads[leadPairs(c)[0].key].length,50);
  assert.ok(solve(c).parts[1].running);
  moveEnd(c,1,1,5);           // already joined
  moveEnd(c,1,1,1);           // onto itself
  moveEnd(c,1,0,4);           // not an end of this wire
  moveEnd(c,9,0,4);
  assert.deepEqual(c.wires,[[0,4],[3,1],[5,1]]);
  assert.ok(readBench(JSON.parse(JSON.stringify(c))));
});

test('Every challenge hint can point at its next step',()=>{
  for(const m of lessons){
    const start=m.start(),bike=m.bike?{motor:0,battery:0,controller:0,gear:'cruise',grade:0,...start}:null;
    assert.match(m.show(start,m.bike?null:solve(start),bike,false),/^[.#\[]/,m.id);
  }
});
