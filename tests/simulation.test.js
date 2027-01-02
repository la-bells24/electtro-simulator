import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PARTS, isSwitch, canBurn, bench, part, solve, applyPower, safeVoltage, repairLimit, readBench, removePart, renew} from '../circuit.js';
import {turnPart} from '../leads.js';
import {partReadings} from '../bench-view.js';
import {advance, attached, bikeSettings, estimate, slowed} from '../bike-model.js';
import {lessons} from '../lessons.js';
import {newSpin, advanceSpin, spinDone, handVolts, newGrip, advanceGrip, gripDone, tuneStep, notes, ohmSteps} from '../hand-power.js';

function near(actual,expected,tolerance=1e-6) {
  assert.ok(Math.abs(actual-expected)<tolerance,`Expected ${expected}, got ${actual}`);
}
const hand=(keys,pairs,v=12)=>({...bench(keys,v,'wire'),wires:pairs});

test('Readings distinguish a tiny current from a gap and use magnitudes for reversed wires',()=>{
  const c=bench(['led','resistor','resistor','resistor'],2,'series');
  for(const p of c.loads.slice(1))p.ohms=192;
  assert.deepEqual(partReadings(solve(c).parts[1]),['0.06 V','<0.001 A','<0.001 W']);
  c.loads[1].on=false;
  assert.deepEqual(partReadings(solve(c).parts[1]),['2 V','0 A','0 W']);
  const reversed=hand(['motor'],[[0,3],[1,2]],6);
  assert.deepEqual(partReadings(solve(reversed).parts[0]),['6 V','0.4 A','2.4 W']);
});

test('Two matching bulbs share the voltage in series and split the supply current in parallel',()=>{
  const c=bench(['bulb','bulb'],6,'series');
  const series=solve(c);
  for(const p of series.parts)assert.deepEqual(partReadings(p),['3 V','0.1 A','0.3 W']);
  c.wiring='parallel';
  const parallel=solve(c);
  for(const p of parallel.parts)assert.deepEqual(partReadings(p),['6 V','0.2 A','1.2 W']);
  near(parallel.current,.4);
  near(parallel.power,2.4);
});

test('Starter circuit matches the workbench illustration',()=>{
  const r=solve(bench());
  assert.equal(r.voltage,12);
  assert.equal(r.current,.75);
  assert.equal(r.power,9);
  assert.deepEqual(r.parts.map(p=>p.running),[true,true]);
  assert.deepEqual(r.parts.map(p=>p.watts),[6,3]);
  assert.deepEqual(r.flow,[.5,.5,.25,.25]);
});

test('Series voltage follows the resistance of each part',()=>{
  const c=bench(['lamp','fan'],12,'series');
  const r=solve(c);
  near(r.current,1/6);
  near(r.parts[0].volts,4);near(r.parts[1].volts,8);
  for(const a of r.flow)near(a,r.current);
  c.loads[1].on=false;
  near(solve(c).current,0);
  c.wiring='parallel';
  near(solve(c).current,.5);
});

test('A break in the return path stops the motor and shows no power',()=>{
  const c=hand(['engine'],[[0,2],[3,1]],24);
  assert.equal(solve(c).parts[0].rpm,1800);
  c.wires.pop();
  const r=solve(c);near(r.power,0);near(r.current,0);near(r.parts[0].rpm,0);
});

test('Reversing the wires reverses the motor but blocks a protected LED',()=>{
  const reverse=[[0,3],[1,2]];
  assert.equal(solve(hand(['motor'],reverse,6)).parts[0].rpm,-3600);
  const r=solve(hand(['led'],reverse,3));
  assert.equal(r.parts[0].reversed,true);
  assert.equal(r.current,0);
  near(solve(bench(['led'],3)).current,.02);
  near(solve(bench(['led'],1)).current,0);
});

test('A closed series switch conducts, a parallel switch shorts the supply',()=>{
  const c=bench(['toggle','lamp'],12,'series');
  near(solve(c).current,0);
  c.loads[0].on=true;
  const r=solve(c);near(r.current,.5);near(r.parts[0].amps,.5);near(r.parts[0].volts,0);
  c.wiring='parallel';
  const fault=solve(c);
  assert.equal(fault.short,true);assert.equal(fault.trip,true);
  near(fault.power,0);assert.equal(safeVoltage(c),0);
});

test('A manually wired series-parallel circuit conserves power',()=>{
  const c=hand(['resistor','lamp','lamp'],[[0,2],[3,4],[4,6],[5,1],[7,1]],18);
  const r=solve(c);
  near(r.current,.5);near(r.parts[0].volts,12);near(r.parts[1].volts,6);near(r.parts[2].volts,6);
  near(r.power,9);near(r.flow[2],.25);
});

test('Every part works at its rating, with no output at 0 V or power off',()=>{
  assert.equal(Object.keys(PARTS).length,17);
  for(const [kind,spec] of Object.entries(PARTS)){
    const c=bench([kind],spec.volts);
    const r=solve(c);
    assert.equal(r.trip,false,kind);
    if(spec.type!=='switch')assert.ok(r.parts[0].running,kind);
    for(const zero of [{...c,voltage:0},{...c,power:false}]){
      const reading=solve(zero);
      assert.equal(reading.power,0,kind);assert.equal(reading.parts[0].running,false,kind);
    }
    if(spec.type!=='switch'&&spec.volts<48){
      const overloaded=solve({...c,voltage:spec.volts+1});
      assert.equal(overloaded.trip,true,kind);assert.equal(overloaded.power,0,kind);
      assert.equal(safeVoltage(c),spec.volts,kind);
    }
  }
});

test('Removing a part keeps links to the correct remaining parts',()=>{
  const c=hand(['fan','bulb','lamp'],[[0,2],[1,3],[0,4],[1,5],[0,6],[1,7]]);
  removePart(c,1);
  assert.deepEqual(c.wires,[[0,2],[1,3],[0,4],[1,5]]);
  near(solve(c).power,9);
  assert.deepEqual(readBench(c),c);
});

test('Unexpected saved values cannot create an invalid circuit',()=>{
  assert.equal(readBench({...bench(),voltage:99}),null);
  assert.equal(readBench(bench(['missing'])),null);
  assert.equal(readBench(bench(['__proto__'])),null);
  const c=hand(['lamp'],[[0,0],[-1,1],[0,8],[0,2]]);
  assert.deepEqual(readBench(c).wires,[[0,2]]);
  assert.deepEqual(bikeSettings({gear:'purple',motor:999}),bikeSettings());
});

test('The bike needs all three parts and a low gear helps it climb',()=>{
  const k=bikeSettings({motor:250,battery:36,controller:100,grade:12,gear:'fast'});
  assert.equal(attached(k),true);
  for(const key of ['battery','controller','motor'])assert.equal(attached({...k,[key]:0}),false);
  assert.equal(estimate(k).stalled,true);
  const low=estimate({...k,gear:'climb'});
  assert.equal(low.stalled,false);
  assert.ok(low.torque>estimate(k).torque);
  const flat=estimate({...k,grade:0});
  assert.ok(flat.speed>low.speed);assert.ok(flat.range>low.range);
});

test('The simulated ride approaches its predicted speed and uses energy',()=>{
  const k=bikeSettings({motor:500,battery:36,controller:100});
  let r={speed:0,distance:0,energy:0};
  for(let i=0;i<900;i++)r=advance(r,k,1/30);
  near(r.speed*3.6,estimate(k).speed,.1);
  assert.ok(r.distance>150&&r.energy>0);
});

test('Every challenge begins unsolved and has its own star',()=>{
  assert.equal(lessons.length,28);
  assert.equal(new Set(lessons.map(l=>l.id)).size,lessons.length);
  for(const lesson of lessons){
    const c=lesson.start();
    const solved=lesson.bike?lesson.won({k:bikeSettings(c),ride:{speed:0,distance:0,goalDistance:0}}):lesson.won(c,solve(c));
    assert.equal(solved,false,lesson.id);
  }
});

test('A bulb or LED survives its rating and burns only once above it',()=>{
  for(const kind of ['bulb','lamp','led']){
    const v=PARTS[kind].volts;
    const c=bench([kind],v);
    assert.deepEqual(applyPower(c).burnt,[]);
    c.voltage=v+1;
    assert.deepEqual(solve(c).failures,[{index:0,volts:v+1}]);
    assert.equal(safeVoltage(c),v);
    assert.equal(c.loads[0].burntAt,undefined,'a preview must not damage the bulb');
    const {result,burnt}=applyPower(c);
    assert.deepEqual(burnt,[0]);
    assert.equal(c.loads[0].burntAt,v+1);
    assert.equal(result.trip,false);
    assert.equal(result.parts[0].running,false);
    assert.equal(result.current,0);
    assert.equal(result.power,0);
    assert.deepEqual(applyPower(c).burnt,[]);
    assert.equal(repairLimit(c,0),v);
    c.voltage=v;c.power=false;
    applyPower(c);c.power=true;
    const saved=readBench(JSON.parse(JSON.stringify(c)));
    assert.deepEqual(saved,c);
    assert.equal(applyPower(saved).result.current,0);
    saved.loads[0]=part(kind);
    assert.ok(applyPower(saved).result.parts[0].running);
  }
});

test('The healthy parallel branch keeps running after a bulb fails',()=>{
  const c=bench(['bulb','lamp','fan'],12);
  const {result,burnt}=applyPower(c);
  assert.deepEqual(burnt,[0]);
  assert.deepEqual(result.parts.map(p=>p.running),[false,true,true]);
  near(result.current,.75);near(result.power,9);
  assert.deepEqual(result.flow,[0,0,.5,.5,.25,.25]);
  assert.equal(repairLimit(c,0),6);
  c.voltage=48;
  const fault=applyPower(c);
  assert.deepEqual(fault.burnt,[1,2]);
  assert.equal(fault.result.trip,false,'every overloaded path is now open');
  assert.equal(c.loads[2].burntAt,48);
  assert.equal(repairLimit(c,1),6);
});

test('Series bulbs share the actual voltage, and an open filament stops the loop',()=>{
  const c=bench(['bulb','bulb'],12,'series');
  const ok=applyPower(c);
  assert.deepEqual(ok.burnt,[]);
  for(const r of ok.result.parts)near(r.volts,6);
  c.voltage=13;
  const failed=applyPower(c);
  assert.deepEqual(failed.burnt,[0,1]);
  c.loads.forEach(p=>near(p.burntAt,6.5));
  assert.equal(repairLimit(c,0),12);
  c.voltage=12;
  c.loads[0]=part('bulb');
  near(applyPower(c).result.power,0);
  c.loads[1]=part('bulb');
  near(applyPower(c).result.current,.2);

  const mixed=bench(['bulb','lamp'],12,'series');
  const partial=applyPower(mixed);
  assert.deepEqual(partial.burnt,[0]);
  near(mixed.loads[0].burntAt,12*30/54);
  near(partial.result.current,0);
  assert.equal(repairLimit(mixed,0),10);
  assert.equal(mixed.loads[1].burntAt,undefined);
});

test('Power off, an open switch, a short, or an unconnected lamp cannot cause a burnout',()=>{
  const c=bench(['bulb','toggle'],24,'series',false);
  c.loads[1].on=true;
  assert.deepEqual(applyPower(c).burnt,[]);
  c.power=true;c.loads[1].on=false;
  assert.deepEqual(applyPower(c).burnt,[]);
  c.wiring='parallel';c.loads[1].on=true;
  assert.equal(applyPower(c).result.short,true);
  assert.equal(c.loads[0].burntAt,undefined);
  delete c.blown;c.power=true;
  c.wiring='wire';c.wires=[[0,2]];
  assert.deepEqual(applyPower(c).burnt,[]);
  c.wires.push([3,1]);
  assert.deepEqual(applyPower(c).burnt,[0]);
  c.wiring='series';c.voltage=6;
  assert.equal(applyPower(c).result.current,0);
});

test('Reverse polarity protects an LED, but a filament can burn either way',()=>{
  const wires=[[0,3],[1,2]];
  const led=hand(['led'],wires,24);
  assert.deepEqual(applyPower(led).burnt,[]);
  assert.ok(solve(led).parts[0].reversed);
  const lamp=hand(['bulb'],wires,24);
  assert.deepEqual(applyPower(lamp).burnt,[0]);
  assert.equal(lamp.loads[0].burntAt,24);
  assert.equal(repairLimit(lamp,0),6);
  lamp.voltage=6;lamp.loads[0]=part('bulb');
  near(applyPower(lamp).result.parts[0].amps,-.2);
  assert.deepEqual(lamp.wires,wires);
});

test('Saved damage is bounded and applies only to parts that can burn',()=>{
  const c=bench(['bulb','lamp','flood','led']);
  [6,49,19,'12'].forEach((v,i)=>c.loads[i].burntAt=v);
  assert.deepEqual(readBench(c).loads,c.loads.map(p=>part(p.kind)));
  const fan=bench(['fan'],19);applyPower(fan);
  assert.equal(readBench(JSON.parse(JSON.stringify(fan))).loads[0].burntAt,19);
});

test('Every part rated below 48 V burns out just above its rating and not at it',()=>{
  for(const [kind,{volts}] of Object.entries(PARTS)){
    const c=bench([kind],volts);
    if(kind==='lift')c.loads[0].target=100;
    if(isSwitch(kind)){assert.equal(canBurn(kind),false);continue}
    assert.deepEqual(applyPower(c).burnt,[],kind+' survives its rating');
    if(volts===48){assert.equal(canBurn(kind),false);continue}
    c.voltage=volts+1;
    solve(c);assert.equal(c.loads[0].burntAt,undefined,'a preview is harmless');
    const {result,burnt}=applyPower(c);
    assert.deepEqual(burnt,[0],kind);
    assert.equal(result.trip,false);near(result.current,0);
    assert.equal(result.parts[0].running,false);
    c.voltage=volts;
    near(applyPower(c).result.current,0);
    c.loads[0]=renew(c.loads[0]);
    assert.ok(applyPower(c).result.current>0,kind+' works again');
  }
});

test('A new part keeps the settings of the one that burned out',()=>{
  const speaker={...part('speaker'),pitch:660,wave:'square',burntAt:24};
  assert.deepEqual(renew(speaker),{...part('speaker'),pitch:660,wave:'square'});
  assert.equal(speaker.burntAt,24);
  const crane={...part('lift'),kg:3,height:40,target:80,burntAt:36};
  assert.deepEqual(renew(crane),{...part('lift'),kg:3,height:40,target:80});
});

test('A parked crane still limits the voltage, because it will move again',()=>{
  const c=bench(['lift'],12);
  Object.assign(c.loads[0],{height:60,target:60});
  assert.equal(safeVoltage(c),PARTS.lift.volts);
});

test('A burned-out motor cannot make power by hand',()=>{
  const c=bench(['lamp','fan'],12,'parallel',false);c.loads[1].burntAt=20;
  const r=solve(c,{hand:{index:1,volts:6}});
  assert.equal(r.hand,false);near(r.current,0);
});

test('A short destroys the supply until somebody fits a new one',()=>{
  const c=bench(['lamp','toggle'],12);c.loads[1].on=true;
  assert.ok(solve(c).trip);assert.equal(c.blown,undefined,'a preview is harmless');
  const {result,blown,burnt}=applyPower(c);
  assert.equal(blown,true);assert.deepEqual(burnt,[]);
  assert.deepEqual([c.blown,c.power,result.current],[true,false,0]);
  assert.equal(applyPower(c).blown,false,'it goes off once');
  const saved=readBench(JSON.parse(JSON.stringify({...c,power:true})));
  assert.deepEqual([saved.blown,saved.power],[true,false]);
  assert.equal(readBench({...c,blown:'yes'}).blown,undefined);
  c.wiring='series';delete c.blown;c.power=true;
  assert.ok(applyPower(c).result.parts[0].running);
});

test('Turning a fan by hand into a short does not hurt the supply',()=>{
  const c=bench(['fan','toggle'],12,'parallel',false);c.loads[1].on=true;
  assert.equal(applyPower(c,{hand:{index:0,volts:12}}).blown,false);
  assert.equal(c.blown,undefined);
});

test('A fan turned by hand powers the other parts while the supply is off',()=>{
  const c=bench(['lamp','fan'],12,'parallel',false);
  const r=solve(c,{hand:{index:1,volts:6}});
  assert.equal(r.hand,true);
  near(r.voltage,6);near(r.current,.25);near(r.power,1.5);
  near(r.parts[0].volts,6);assert.equal(r.parts[0].running,true);
  assert.equal(r.parts[1].making,true);
  near(r.parts[1].amps,-.25);
  const back=solve(c,{hand:{index:1,volts:-6}});
  assert.equal(back.parts[0].running,true);
  near(back.parts[1].amps,.25);
  assert.ok(back.parts[1].rpm<0&&r.parts[1].rpm>0);
  // The supply takes over again, and a part that is off or cannot turn does nothing.
  assert.equal(solve({...c,power:true},{hand:{index:1,volts:6}}).hand,false);
  assert.equal(solve(c,{hand:{index:0,volts:6}}).hand,false);
  c.loads[1].on=false;
  assert.equal(solve(c,{hand:{index:1,volts:6}}).power,0);
  // In automatic series wiring the switched-off supply leaves a gap.
  assert.equal(solve(bench(['lamp','fan'],12,'series',false),{hand:{index:1,volts:6}}).current,0);
});

test('Hand power never burns a part, and an LED only lights one way round',()=>{
  const c=bench(['led','fan'],12,'parallel',false);
  const {result,burnt}=applyPower(c,{hand:{index:1,volts:12}});
  assert.deepEqual(burnt,[]);
  assert.equal(result.trip,false);
  assert.ok(result.parts[0].running&&result.parts[0].volts<=PARTS.led.volts);
  assert.equal(solve(c,{hand:{index:1,volts:-12}}).parts[0].running,false);
  const short={...hand(['fan'],[[2,3]]),power:false};
  assert.equal(solve(short,{hand:{index:0,volts:6}}).current,0);
});

test('A part turned around takes the current backwards in parallel and in series',()=>{
  const c=bench(['led','motor'],3);
  turnPart(c,0);turnPart(c,1);
  const r=solve(c);
  assert.equal(r.trip,false);
  assert.equal(r.parts[0].running,false);near(r.parts[0].amps,0);
  assert.ok(r.parts[1].running&&r.parts[1].rpm<0);
  assert.ok(r.parts[1].across>0,'on the desk the current still runs left to right');
  turnPart(c,0);
  assert.equal(solve(c).parts[0].running,true);
  const line=bench(['motor','lamp'],12,'series');
  const forward=solve(line);
  turnPart(line,0);
  near(solve(line).parts[0].rpm,-forward.parts[0].rpm);
  near(solve(line).current,forward.current);
  // An LED turned around stops everything else in its loop.
  const loop=bench(['led','motor'],3,'series');
  turnPart(loop,0);
  near(solve(loop).current,0);
});

test('Only parts with a front and back keep their turn when saved, and a new bulb keeps it',()=>{
  const c=bench(['led','lamp','fan','speaker'],3);
  for(const load of c.loads)load.flip=true;
  assert.deepEqual(readBench(c).loads.map(p=>p.flip),[true,undefined,true,true]);
  c.loads[2].flip='yes';
  assert.equal(readBench(c).loads[2].flip,undefined);
  assert.deepEqual(renew({kind:'led',on:false,burntAt:9,flip:true}),{kind:'led',on:true,flip:true});
  assert.deepEqual(renew({kind:'led',on:true,burntAt:9}),part('led'));
});

test('A fan turned around makes power the other way',()=>{
  const c=bench(['led','fan'],12,'parallel',false);
  turnPart(c,1);
  assert.equal(solve(c,{hand:{index:1,volts:6}}).parts[0].running,false);
  assert.equal(solve(c,{hand:{index:1,volts:-6}}).parts[0].running,true);
});

test('A spinning rotor follows the hand, runs on and slows down sooner under load',()=>{
  const wind=(turns,watts)=>{
    const s=newSpin(0);s.held=true;
    for(let i=0;i<60;i++){s.turned+=turns/60*2*Math.PI;advanceSpin(s,1/60,watts)}
    const top=s.rate;s.held=false;
    let time=0;
    while(!spinDone(s)&&time<60){advanceSpin(s,1/60,watts);time+=1/60}
    return {top,time};
  };
  const free=wind(1,0),loaded=wind(1,6),back=wind(-1,0);
  near(free.top,2*Math.PI,.1);near(back.top,-free.top);
  assert.ok(free.time>2&&free.time<6&&loaded.time<free.time);
  assert.equal(handVolts({rate:2*Math.PI},'fan'),5.7);
  assert.equal(handVolts({rate:-99},'fan'),-12);
  assert.equal(handVolts({rate:99},'motor'),Math.min(12,PARTS.motor.volts));
});

test('Holding a fan slows it, draws more current and brightens a bulb in series',()=>{
  const loop=bench(['lamp','fan'],12,'series'),grip=amount=>({grip:{index:1,amount}});
  const free=solve(loop),half=solve(loop,grip(.5)),still=solve(loop,grip(1));
  assert.ok(free.parts[1].rpm>half.parts[1].rpm&&half.parts[1].rpm>0);
  assert.equal(still.parts[1].rpm,0);assert.equal(still.parts[1].running,false);
  assert.ok(free.current<half.current&&half.current<still.current);
  near(still.parts[0].volts,8);near(still.parts[0].volts+still.parts[1].volts,12);
  // On its own path only the held part changes, and the supply gives more.
  const side=bench(['lamp','fan'],12);
  near(solve(side,grip(1)).parts[0].volts,12);near(solve(side,grip(1)).parts[1].amps,1);
  // Nothing is kept, and a finger does nothing to a bulb or a stopped fan.
  assert.deepEqual(solve(loop),free);
  assert.equal(loop.loads[1].ohms,undefined);
  assert.equal(solve(loop,{grip:{index:0,amount:1}}).grip,undefined);
  assert.equal(solve({...loop,power:false},grip(1)).grip,undefined);
});

test('A hand eases off before holding a fan would burn a small bulb',()=>{
  const c=bench(['bulb','fan'],12,'series');
  const {result,burnt}=applyPower(c,{grip:{index:1,amount:1}});
  assert.deepEqual(burnt,[]);
  assert.equal(result.trip,false);
  assert.ok(result.parts[0].volts>4.7&&result.parts[0].volts<=6);
});

test('A squeeze builds up, a quick tap still shows and letting go ends it',()=>{
  const g=newGrip(0);
  for(let i=0;i<90;i++)advanceGrip(g,1/60);
  assert.equal(g.amount,1);
  g.held=false;
  for(let i=0;i<60;i++)advanceGrip(g,1/60);
  assert.ok(gripDone(g));
  const tap=newGrip(0);tap.held=false;
  for(let i=0;i<30;i++)advanceGrip(tap,1/60);
  assert.ok(tap.amount>.3&&!gripDone(tap));
});

test('Braking rests the motor, and a faster bike needs far more room',()=>{
  const k=bikeSettings({motor:500,battery:36,controller:100});
  const stop=speed=>{
    let r={speed,distance:0,energy:0},time=0;
    while(r.speed&&time<30){r=advance(r,k,1/60,1);time+=1/60}
    return r;
  };
  const slow=stop(4),fast=stop(8);
  assert.equal(fast.speed,0);
  assert.ok(fast.distance>3.5*slow.distance&&fast.distance<4.2*slow.distance);
  assert.ok(advance({speed:5,distance:0,energy:0},k,1,1).energy<advance({speed:5,distance:0,energy:0},k,1).energy/10);
  // It holds on a hill too, and rolls on once the brake is off.
  const hill=advance({speed:0,distance:0,energy:0},{...k,grade:5},1,1);
  assert.equal(hill.distance,0);
  assert.ok(advance(hill,{...k,grade:5},1).speed>0);
  assert.ok(slowed(5,.5,.5,1)<slowed(5,.5,.5));
  assert.equal(slowed(.1,.5,1,1),0);
});

test('Two challenges need a real hold and a stop inside the box',()=>{
  const m=lessons.find(l=>l.id==='hold-still'),c=m.start();
  assert.equal(m.won(c,solve(c,{grip:{index:1,amount:.5}})),false);
  assert.equal(m.won(c,solve(c,{grip:{index:1,amount:1}})),true);
  assert.equal(m.won({...c,voltage:24},solve({...c,voltage:24})),false);
  const box=lessons.find(l=>l.id==='stop-line'),at=(speed,distance)=>box.won({ride:{speed,distance}});
  assert.deepEqual([at(0,39.9),at(3,41),at(0,41),at(0,43.1)],[false,false,true,false]);
});

test('The part tags step through notes and resistances and stop at both ends',()=>{
  assert.ok(notes.every((v,i)=>!i||v>notes[i-1]));
  assert.equal(tuneStep({kind:'speaker',pitch:440},1),494);
  assert.equal(tuneStep({kind:'speaker',pitch:450},0),440);
  assert.equal(tuneStep({kind:'resistor',ohms:24},-99),ohmSteps[0]);
  assert.equal(tuneStep({kind:'resistor',ohms:24},99),ohmSteps.at(-1));
});
