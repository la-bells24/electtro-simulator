import {plus,minus,connections,leadsAt,readLeads} from './leads.js?v=burnouts-20270102';
import {hoistSettings,liftSpeed,parked} from './hoist.js?v=burnouts-20270102';
import {readBattery,packVolts} from './battery.js?v=burnouts-20270102';
export {plus,minus,connections,removePart} from './leads.js?v=burnouts-20270102';

// Steady-state DC equivalents. Each part's resistance is chosen to match its
// nameplate current. See README for the model's limits.
export const PARTS = {
  bulb: { name: 'Small bulb', type: 'light', volts: 6, ohms: 30,
    fact: 'A thin wire inside the glass gets hot enough to glow. Try making it dimmer.' },
  lamp: { name: 'Big bulb', type: 'light', volts: 12, ohms: 24,
    fact: 'This bulb uses 6 watts at full brightness. A lot of that energy becomes heat.' },
  motor: { name: 'Mini motor', type: 'motor', volts: 6, ohms: 15, rpm: 3600,
    fact: 'Magnets turn the shaft. Turn the motor around and it spins the other way.' },
  engine: { name: 'Big motor', type: 'motor', volts: 24, ohms: 8, rpm: 1800,
    fact: 'A bigger motor can pull harder without spinning faster. Compare its speed with the mini motor.' },
  fan: { name: 'Desk fan', type: 'fan', volts: 12, ohms: 48, rpm: 1200,
    fact: 'A motor spins the curved blades. Faster blades push more air.' },
  speaker: { name: 'Speaker', type: 'sound', volts: 12, ohms: 60, hz: 440, polar: true,
    fact: 'A tiny tone maker inside this box moves the speaker cone back and forth. Faster vibrations make a higher sound.' },
  led: { name: 'LED', type: 'led', volts: 3, ohms: 60, drop: 1.8, polar: true,
    fact: 'This light lets current pass only one way. A tiny resistor inside the holder protects it.' },
  buzzer: { name: 'Buzzer', type: 'sound', volts: 6, ohms: 150, hz: 630, polar: true,
    fact: 'A tiny disc inside the buzzer shakes the air. It makes short, sharp beeps.' },
  turbo: { name: 'Turbo fan', type: 'fan', volts: 24, ohms: 24, rpm: 2400,
    fact: 'A big blade can move lots of air. How slowly can you make this fan turn?' },
  flood: { name: 'Floodlight', type: 'light', volts: 48, ohms: 48,
    fact: 'This wide lamp can use the full 48 volts. Try two of them in series and watch what happens.' },
  horn: { name: 'Bike horn', type: 'sound', volts: 12, ohms: 24, hz: 260, polar: true,
    fact: 'The flared end of a horn helps send sound waves out into the air.' },
  siren: { name: 'Siren', type: 'sound', volts: 12, ohms: 60, hz: 490, polar: true,
    fact: 'A circuit inside the siren changes the pitch up and down, like a rescue truck.' },
  lift: { name: 'Crane', type: 'motor', volts: 24, ohms: 12, rpm: 60,
    fact: 'Drag the weight to a mark. The motor winds the rope until a switch cuts the current. The brake holds the weight there. Try a heavier load!' },
  beacon: { name: 'Beacon', type: 'beacon', volts: 12, ohms: 120, polar: true,
    fact: 'A timer switches this light on and off. More voltage makes it brighter.' },
  resistor: { name: 'Resistor', type: 'resistor', volts: 48, ohms: 24,
    fact: 'A resistor limits current. Put it in series with a lamp, then change its resistance to dim the lamp.' },
  toggle: { name: 'Switch', type: 'switch', volts: 48,
    fact: 'Closing a switch joins its two ends. In series this can turn the whole loop on or off.' },
  push: { name: 'Button', type: 'switch', volts: 48,
    fact: 'Press the red cap to join the two metal contacts. Let go and the spring opens the gap again. Try it in series with a bulb or a buzzer.' }
};
export const MAX_PARTS = 4;
export const MODES = ['parallel', 'series', 'wire'];
export const clamp = (n,lo,hi) => Math.max(lo,Math.min(n,hi));
export const isSwitch = kind => PARTS[kind]?.type==='switch';
export const part = kind => ({ kind, on: !isSwitch(kind), ...(kind==='lift'&&hoistSettings()) });
// The supply stops at 48 V, so a part rated for 48 V can never get too much.
export const canBurn = kind => PARTS[kind].volts<48;
// Fans and motors can also be turned by hand to make electricity, or held back.
export const canSpin = kind => ['fan','turbo','motor','engine'].includes(kind);
// Which way round these parts sit makes a difference.
export const canTurn = kind => !!PARTS[kind].polar || canSpin(kind);
// A new part of the same kind, facing the same way and with the same settings.
export const renew = ({burntAt,...settings}) => ({...settings,on:part(settings.kind).on});
const conducts = p => p.on && !p.burntAt && !parked(p);
export function bench(kinds = ['lamp','fan'], voltage = 12, wiring = 'parallel', power = true) {
  return {voltage, power, wiring, loads:kinds.map(part), wires:[], leads:{}};
}
export const resistance = load => load.ohms || PARTS[load.kind].ohms;

// A finger is part of the experiment, never part of the saved circuit.
// Both the supply and the continuity tester see the same temporary contact.
function pressedBoard(board, press){
  if(board.loads[press]?.kind!=='push')return board;
  return {...board,loads:board.loads.map((p,i)=>i===press?{...p,on:true}:p)};
}

// Collapse ideal wires and closed switches into equipotential nodes. For
// connectivity checks, also trace all intact cables or the entire circuit.
function network(circuit,leads,mode='ideal') {
  const nodes = Array.from({length:Math.max(2+circuit.loads.length*2,...leads.map(w=>Math.max(w.a,w.b)+1))},(_,i)=>i);
  const join = (a,b) => {
    const left = nodes[a], right = nodes[b];
    for(let i=0;i<nodes.length;i++) if(nodes[i]===right) nodes[i]=left;
  };
  for(const {a,b,ohms,open} of leads)if(!open&&(mode!=='ideal'||!ohms))join(a,b);
  circuit.loads.forEach((p,i)=>{
    if(conducts(p)&&(mode==='all'||isSwitch(p.kind)))join(plus(i),minus(i));
  });
  return nodes;
}

// Solve Kirchhoff's current law at each unknown node by elimination.
// The two extra nodes represent common rails in a parallel circuit.
function linear(a) {
  const n=a.length;
  for(let k=0;k<n;k++) {
    let pivot=k;
    for(let i=k+1;i<n;i++) if(Math.abs(a[i][k])>Math.abs(a[pivot][k])) pivot=i;
    [a[k],a[pivot]]=[a[pivot],a[k]];
    const divisor=a[k][k];
    for(let j=k;j<=n;j++) a[k][j]/=divisor;
    for(let i=0;i<n;i++) if(i!==k) {
      const factor=a[i][k];
      for(let j=k;j<=n;j++) a[i][j]-=factor*a[k][j];
    }
  }
  return a.map(row=>row[n]);
}

const EPS = 1e-7;
function potentials(circuit,nodes,voltage,leads,positive=0,negative=1) {
  const fixed = new Map([[nodes[positive],voltage],[nodes[negative],0]]);
  // A disconnected island has no source. Use zero as its reference. An
  // island touching only one probe sits at that probe's potential. This
  // avoids inventing a voltage across the legs of an unplugged LED.
  const islands=network(circuit,leads,'all');
  if(islands[positive]!==islands[negative])
    return islands.map(n=>n===islands[positive]?voltage:0);
  nodes.forEach((n,i)=>{if(islands[i]!==islands[positive])fixed.set(n,0)});
  const unknown = [...new Set(nodes)].filter(n=>!fixed.has(n));
  const size = unknown.length;
  const diode = [];
  circuit.loads.forEach((p,i)=>{if(conducts(p)&&PARTS[p.kind].polar) diode.push(i)});
  // Resolve the one-way, zero-drop devices before trying a lit LED.
  diode.sort((a,b)=>(PARTS[circuit.loads[a].kind].drop||0)-(PARTS[circuit.loads[b].kind].drop||0));
  // Try blocking states first. The forward drop only applies where a
  // diode actually conducts. Tiny reverse leakage stabilizes diode chains.
  for(let mask=0;mask<(1<<diode.length);mask++){
    const matrix = unknown.map(()=>Array(size+1).fill(0));
    const active = i => !diode.includes(i) || !!(mask & (1<<diode.indexOf(i)));
    const row = (a,b,g,drop) => {
      const k = unknown.indexOf(a);
      if (k===-1) return;
      const r = matrix[k];
      r[k] += g;
      if(fixed.has(b)) r[size]+=fixed.get(b)*g;
      else r[unknown.indexOf(b)]-=g;
      r[size] += g*drop;
    };
    circuit.loads.forEach((p,i)=>{
      const a=nodes[plus(i)], b=nodes[minus(i)];
      if (!conducts(p) || a===b || isSwitch(p.kind)) return;
      const g = active(i)?1/resistance(p):1e-10;
      const drop = active(i)?PARTS[p.kind].drop||0:0;
      row(a,b,g,drop);
      row(b,a,g,-drop);
    });
    for(const {a,b,ohms,open} of leads){
      if(!ohms||open||nodes[a]===nodes[b])continue;
      row(nodes[a],nodes[b],1/ohms,0);
      row(nodes[b],nodes[a],1/ohms,0);
    }
    const answer = linear(matrix);
    // A passive network cannot raise a pin above the source or below the
    // return. Round small numerical errors on nearly isolated nodes back
    // to the rails before testing the proposed diode states.
    if(answer.some(pin=>!Number.isFinite(pin)||pin < -.001||pin > voltage+.001))continue;
    const v = nodes.map(n=>fixed.get(n)??clamp(answer[unknown.indexOf(n)],0,voltage));
    if(diode.every(i=>{
      const delta=v[plus(i)]-v[minus(i)]-(PARTS[circuit.loads[i].kind].drop||0);
      return active(i)?delta>=-EPS:delta<=EPS;
    })) return v;
  }
  return nodes.map(()=>0);
}

// A resistance test disconnects the DC supply, then applies a tiny test
// voltage between the two selected probes. Return null for a powered circuit.
// The meter sees all parallel paths, including resistors and closed switches.
export function resistanceBetween(circuit,positive,negative,instant){
  if(circuit.power)return null;
  circuit=pressedBoard(circuit,instant?.press);
  const leads=leadsAt(circuit,instant);
  const nodes=network(circuit,leads);
  if(nodes[positive]===nodes[negative])return 0;
  const test=.2;
  const v=potentials(circuit,nodes,test,leads,positive,negative);
  let watts=0;
  for(const {a,b,ohms,open} of leads){
    if(ohms&&!open)watts+=(v[a]-v[b])**2/ohms;
  }
  circuit.loads.forEach((p,i)=>{
    watts+=describe(p,v[plus(i)]-v[minus(i)]).watts;
  });
  return watts<1e-10?Infinity:test*test/watts;
}

// Currents in individual jumpers follow from charge conservation. Parallel
// ideal wires have no unique split, so use one spanning tree per node.
function wireFlow(circuit, readings, current, leads, pins){
  const links=leads.map(({a,b})=>[a,b]);
  const wireCount=links.length;
  const injected=pins.map(()=>0);
  injected[0]=current;injected[1]=-current;
  for(const lead of leads){
    // A resistive wire has a known current. Account for it before solving
    // conservation of charge in each group of ideal jumpers and switches.
    injected[lead.a]-=lead.amps;
    injected[lead.b]+=lead.amps;
  }
  readings.forEach(({amps},i)=>{
    injected[plus(i)]-=amps;
    injected[minus(i)]+=amps;
    if(isSwitch(circuit.loads[i].kind)&&circuit.loads[i].on)links.push([plus(i),minus(i)]);
  });
  const visited=new Set(), flow=links.map(()=>0);
  function visit(pin){
    visited.add(pin);
    let sum=injected[pin];
    links.forEach(([a,b],i)=>{
      if(leads[i]?.ohms || (a!==pin && b!==pin))return;
      const other=a===pin?b:a;
      if(visited.has(other))return;
      const branch=visit(other);
      flow[i]=branch*(a===pin?-1:1);
      sum+=branch;
    });
    return sum;
  }
  injected.forEach((_,pin)=>{if(!visited.has(pin))visit(pin)});
  flow.slice(wireCount).forEach((amps,i)=>{
    const index=(links[i+wireCount][0]-2)/2;
    readings[index].amps=amps;
    readings[index].running=Math.abs(amps)>EPS;
  });
  return leads.map((lead,i)=>{
    if(!lead.ohms)lead.amps=Math.abs(flow[i])<EPS?0:flow[i];
    return lead.amps;
  });
}
function describe(load, delta) {
  const spec=PARTS[load.kind];
  const volts=Math.abs(delta)<EPS?0:Math.abs(delta);
  const reversed=spec.polar && delta<-EPS;
  const drop=spec.drop||0;
  const amps=!conducts(load)||reversed||spec.type==='switch'||volts<=drop+EPS?0:(delta-drop)/resistance(load);
  const strength=amps ? clamp((volts-drop)/(spec.volts-drop),0,1):0;
  if(load.kind==='lift'){
    // The winch control selects the direction internally. A stalled motor
    // still draws current, but an open limit switch draws none.
    const cmPerSecond=amps?liftSpeed(load,volts):0;
    const speed=Math.abs(cmPerSecond)/80;
    return {volts,amps,watts:volts*Math.abs(amps),strength,speed,running:!!cmPerSecond,
      reversed:false,over:conducts(load)&&volts>spec.volts+EPS,
      rpm:Math.round(speed*spec.rpm)*Math.sign(cmPerSecond),cmPerSecond};
  }
  const speed=spec.rpm?clamp((strength-.14)/.86,0,1):0;
  const running=spec.rpm?speed>0:spec.type==='sound'?strength>=.15:strength>0;
  return {volts,amps,watts:volts*Math.abs(amps),strength,speed,running,
    reversed:!!reversed,over:conducts(load)&&!reversed&&volts>spec.volts+EPS,
    rpm:Math.round(speed*spec.rpm||0)*Math.sign(amps)};
}

// A finger can slow a running fan or motor (`instant.grip`, from 0 to 1). A
// motor that is held back lets more current through. Like a turning hand, the
// finger eases off before it pushes any other part over its limit.
const HELD_OHMS=.25;
export function solve(board,instant) {
  board=pressedBoard(board,instant?.press);
  const {index,amount}=instant?.grip||{}, load=board.loads[index];
  const free=solveFree(board,instant);
  if(!(amount>0)||!canSpin(load?.kind)||!board.power||free.trip||!free.parts[index].running)return free;
  for(let grip=amount;grip>.02;grip*=.85){
    const ohms=resistance(load)*(1-(1-HELD_OHMS)*grip);
    const r=solveFree({...board,loads:board.loads.map(p=>p===load?{...p,ohms}:p)},instant);
    if(r.trip||r.failures.length)continue;
    const part=r.parts[index],speed=part.speed*(1-grip);
    Object.assign(part,{speed,running:speed>0,rpm:Math.round(part.rpm*(1-grip)),grip});
    return {...r,grip};
  }
  return free;
}

// With the supply off, a part turned by hand (`instant.hand`) takes over as
// the source. Its volts are negative when it turns backwards.
function solveFree(board,instant) {
  const spun=board.loads[instant?.hand?.index];
  const hand=!board.power&&spun?.on&&!spun.burntAt&&canSpin(spun.kind)&&instant.hand.volts?instant.hand:null;
  // The turning part pushes current instead of using it.
  const circuit=hand?{...board,loads:board.loads.map(p=>p===spun?{...p,on:false}:p)}:board;
  let source=[0,1];
  if(hand){
    source=[plus(hand.index),minus(hand.index)];
    if(hand.volts<0)source.reverse();
  }
  const [from,to]=source;
  const leads=leadsAt(circuit,instant);
  const nodes=network(circuit,leads);
  // The supply also protects a direct connection through non-ideal wires.
  const paths=leads.some(w=>w.ohms&&!w.open)?network(circuit,leads,'cables'):nodes;
  const short=paths[from]===paths[to];
  let voltage=short?0:hand?Math.abs(hand.volts):circuit.power?circuit.voltage:0;
  let pins,parts;
  const measure=()=>{
    pins=voltage?potentials(circuit,nodes,voltage,leads,from,to):nodes.map(()=>0);
    parts=circuit.loads.map((load,i)=>describe(load,pins[plus(i)]-pins[minus(i)]));
  };
  measure();
  // A hand cannot push hard enough to break anything. Ease off to the limit
  // of the most delicate part.
  for(let tries=0;hand&&tries<20&&parts.some(p=>p.over);tries++){
    voltage*=.995*Math.min(...parts.map((p,i)=>p.over?PARTS[circuit.loads[i].kind].volts/p.volts:1));
    measure();
  }
  // Capture terminal voltages before the protective cutoff changes the readings.
  const failures=parts.flatMap((p,index)=>p.over&&canBurn(circuit.loads[index].kind)
    ? [{index,volts:p.volts}] : []);
  const overload=parts.findIndex(p=>p.over);
  const trip=circuit.power&&circuit.voltage>0&&(short||overload>=0);
  if(trip) {
    // The supply disconnects every output. Keep the predicted fault visible.
    voltage=0;
    parts.forEach((p,i)=>Object.assign(p,describe(circuit.loads[i],0),{over:p.over}));
  }
  const outputPins=trip?pins.map(()=>0):pins;
  let loss=0;
  for(const w of leads){
    const drop=outputPins[w.a]-outputPins[w.b];
    const amps=w.ohms&&!w.open?drop/w.ohms:0;
    w.volts=Math.abs(drop)<EPS?0:Math.abs(drop);
    w.amps=Math.abs(amps)<EPS?0:amps;
    w.watts=w.open?0:w.amps*w.amps*w.ohms;
    loss+=w.watts;
  }
  const power=parts.reduce((total,p)=>total+p.watts,loss);
  const current=voltage?power/voltage:0;
  if(hand){
    const way=Math.sign(hand.volts),{volts,rpm}=PARTS[spun.kind];
    const speed=clamp(Math.abs(hand.volts)/volts,0,1);
    Object.assign(parts[hand.index],{volts:voltage,amps:-way*current,watts:power,
      running:true,making:true,speed,rpm:Math.round(way*speed*rpm)});
  }
  const currents=wireFlow(circuit,parts,hand?0:current,leads,outputPins);
  // The current as seen on the desk, from the left-hand dot to the right.
  parts.forEach((p,i)=>{p.across=board.loads[i].flip?-p.amps:p.amps});
  const flow=currents.slice(0,connections(circuit).length);
  return {hand:!!hand,voltage,current,power,parts,flow,leads,loss,short,overload,trip,failures,pins:outputPins};
}

// Only an actual change on the workbench can damage a part. Previews, the
// voltage picker and safety checks use the pure solver above. A burnt part
// is an open circuit. Re-solve because the remaining paths may share power
// differently. Every pass opens at least one previously intact branch.
export function applyPower(circuit,instant) {
  const burnt = [];
  let result = solve(circuit,instant);
  while (result.failures.length) {
    for (const {index,volts} of result.failures) {
      circuit.loads[index].burntAt = volts;
      burnt.push(index);
    }
    result = solve(circuit,instant);
  }
  // A short circuit destroys the source itself. It stays dead, with its power
  // off, until somebody fits a new one.
  const blown=result.trip&&result.short;
  if (blown) {
    circuit.blown = true;
    circuit.power = false;
    result = solve(circuit,instant);
  }
  return {result,burnt,blown};
}
const pushes = circuit => circuit.loads.flatMap((p,i)=>p.kind==='push'?[pressedBoard(circuit,i)]:[]);

// Check the voltage with the filament intact. In series this can be higher
// than the rating of one bulb because the supply voltage is shared.
export function repairLimit(circuit,index) {
  return Math.min(...repairBoards(circuit,index).map(safeVoltage));
}
function repairBoards(circuit,index){
  const loads=circuit.loads.map((load,i)=>i===index?renew(load):load);
  const boards=[{...circuit,loads}];
  if(loads.some(p=>p.burntAt))boards.push({...circuit,loads:loads.map(p=>p.burntAt?renew(p):p)});
  return boards;
}
// Batteries have fixed volts that fall between the marks on the dial.
export const repairSafeAt=(circuit,index,voltage)=>repairBoards(circuit,index).every(board=>safeAt(board,voltage));
export const safeAt=(circuit,voltage)=>touches(circuit).every(board=>!solve({...board,power:true,voltage}).trip);

function touches(circuit) {
  // A loose connection may touch fully on the next tick. Never recommend
  // raising the dial to compensate for a bad contact.
  // Include what happens when a child next pushes a button. The open
  // circuit alone would recommend 48 V even for a single 6 V bulb.
  const boards=[circuit,...pushes(circuit)];
  // A parked crane draws nothing, but it will the next time its weight moves.
  if(circuit.loads.some(parked)){
    const moving=p=>parked(p)?{...p,height:p.target?0:100}:p;
    boards.push(...boards.map(board=>({...board,loads:board.loads.map(moving)})));
  }
  if(Object.keys(circuit.leads||{}).length)boards.push(...boards.map(board=>({...board,leads:{}})));
  return boards;
}
export function safeVoltage(circuit) {
  const boards=touches(circuit);
  for(let voltage=48;voltage>0;voltage--){
    if(boards.every(board=>!solve({...board,power:true,voltage}).trip))return voltage;
  }
  return 0;
}

// Only recognized, bounded fields can come back from a saved project.
export function readBench(record) {
  const battery=record?.battery==null?null:readBattery(record.battery);
  // The batteries decide their own total. Ignore any other saved number.
  const voltage=battery?packVolts(battery):record?.voltage;
  if(!record||!MODES.includes(record.wiring)||(record.battery!=null&&!battery)||
    (!battery&&!Number.isInteger(voltage))||voltage<0||voltage>48||!Array.isArray(record.loads)||
    record.loads.length>MAX_PARTS||!Array.isArray(record.wires))return null;
  const circuit=bench([],voltage,record.wiring,!!record.power);
  if(battery)circuit.battery=battery;
  if(record.blown===true)Object.assign(circuit,{blown:true,power:false});
  for(const load of record.loads) {
    if(!load||typeof load.kind!=='string'||!Object.hasOwn(PARTS,load.kind))return null;
    const p={kind:load.kind,on:load.kind!=='push'&&!!load.on};
    if(p.kind==='lift')Object.assign(p,hoistSettings(load));
    if(canBurn(p.kind)&&Number.isFinite(load.burntAt)&&load.burntAt>PARTS[p.kind].volts&&load.burntAt<=48+EPS)
      p.burntAt=load.burntAt;
    if(p.kind==='resistor'&&[6,12,24,48,96,192].includes(load.ohms))p.ohms=load.ohms;
    if(p.kind==='speaker'&&Number.isInteger(load.pitch))p.pitch=clamp(load.pitch,110,880);
    if(load.kind==='speaker'&&['sine','triangle','square'].includes(load.wave))p.wave=load.wave;
    if(load.flip===true&&canTurn(p.kind))p.flip=true;
    circuit.loads.push(p);
  }
  for(const pair of record.wires.slice(0,16)){
    if(Array.isArray(pair)&&pair.length===2&&pair[0]!==pair[1]&&
      pair.every(p=>Number.isInteger(p)&&p>=0&&p<2+circuit.loads.length*2))circuit.wires.push([...pair]);
  }
  readLeads(circuit,record.leads);
  return circuit;
}
