// Steady-state DC equivalents. Each part's resistance is chosen to match its
// nameplate current. See README for the model's limits.
export const PARTS = {
  bulb: { name: 'Small bulb', type: 'light', volts: 6, ohms: 30,
    fact: 'A thin wire inside the glass gets hot enough to glow. Try making it dimmer.' },
  lamp: { name: 'Big bulb', type: 'light', volts: 12, ohms: 24,
    fact: 'This bulb uses 6 watts at full brightness. A lot of that energy becomes heat.' },
  motor: { name: 'Mini motor', type: 'motor', volts: 6, ohms: 15, rpm: 3600,
    fact: 'Magnets turn the shaft. Swap the wires in Wire mode and it spins the other way.' },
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
    fact: 'The motor winds a rope around a drum. Gears slow the drum so it can lift a heavy block.' },
  beacon: { name: 'Beacon', type: 'beacon', volts: 12, ohms: 120, polar: true,
    fact: 'A timer switches this light on and off. More voltage makes it brighter.' },
  resistor: { name: 'Resistor', type: 'resistor', volts: 48, ohms: 24,
    fact: 'A resistor limits current. Put it in series with a lamp, then change its resistance to dim the lamp.' },
  toggle: { name: 'Switch', type: 'switch', volts: 48,
    fact: 'Closing a switch joins its two ends. In series this can turn the whole loop on or off.' }
};
export const MAX_PARTS = 4;
export const MODES = ['parallel', 'series', 'wire'];
export const clamp = (n,lo,hi) => Math.max(lo,Math.min(n,hi));
export const part = kind => ({ kind, on: kind !== 'toggle' });
export const canBurn = kind => ['bulb','lamp','led'].includes(kind);
const conducts = p => p.on && !p.burntAt;
export function bench(kinds = ['lamp','fan'], voltage = 12, wiring = 'parallel', power = true) {
  return {voltage, power, wiring, loads:kinds.map(part), wires:[]};
}
export const resistance = load => load.ohms || PARTS[load.kind].ohms;

// Terminal 0 is supply positive, 1 is the return, then two for each load.
export const plus = index => 2*index+2;
export const minus = index => 2*index+3;
export function connections({wiring,loads,wires}) {
  if (wiring === 'wire') return wires;
  if (!loads.length) return [];
  if (wiring === 'parallel') return loads.flatMap((_,i) => [[0,plus(i)],[minus(i),1]]);
  return [[0,2], ...loads.slice(1).map((_,i)=>[minus(i),plus(i+1)]), [minus(loads.length-1),1]];
}
export function removePart(circuit, index) {
  circuit.loads.splice(index,1);
  circuit.wires = circuit.wires.filter(pair=>pair.every(n=>n!==plus(index)&&n!==minus(index)))
    .map(pair=>pair.map(n=>n>minus(index)?n-2:n));
}

// Collapse ideal wires and closed switches into equipotential nodes.
function network(circuit) {
  const nodes = Array.from({length:2+circuit.loads.length*2},(_,i)=>i);
  const join = (a,b) => {
    const left = nodes[a], right = nodes[b];
    for(let i=0;i<nodes.length;i++) if(nodes[i]===right) nodes[i]=left;
  };
  for(const pair of connections(circuit)) join(...pair);
  circuit.loads.forEach((p,i)=>{if(p.kind==='toggle'&&p.on)join(plus(i),minus(i))});
  return nodes;
}

// Solve Kirchhoff's current law at each unknown node by elimination.
// With four parts these systems have at most eight unknowns.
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
function potentials(circuit,nodes,voltage) {
  const fixed = new Map([[nodes[0],voltage],[nodes[1],0]]);
  const unknown = [...new Set(nodes)].filter(n=>!fixed.has(n));
  const size = unknown.length;
  const diode = [];
  circuit.loads.forEach((p,i)=>{if(conducts(p)&&PARTS[p.kind].polar) diode.push(i)});
  // Enumerate the conducting and blocking states of each protected part.
  // A tiny leakage sets a reference on otherwise floating nodes.
  for(let mask=(1<<diode.length)-1;mask>=0;mask--){
    const matrix = unknown.map((_,i)=>Array.from({length:size+1},(_,j)=>i===j?1e-13:0));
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
      if (!conducts(p) || a===b || p.kind==='toggle') return;
      const g = active(i)?1/resistance(p):1e-10;
      const drop = active(i)?PARTS[p.kind].drop||0:0;
      row(a,b,g,drop);
      row(b,a,g,-drop);
    });
    const answer = linear(matrix);
    const v = nodes.map(n=>fixed.get(n)??answer[unknown.indexOf(n)]);
    if(diode.every(i=>{
      const delta=v[plus(i)]-v[minus(i)]-(PARTS[circuit.loads[i].kind].drop||0);
      return active(i)?delta>=-EPS:delta<=EPS;
    })) return v;
  }
  return nodes.map(()=>0);
}

// Currents in individual jumpers follow from charge conservation. Parallel
// ideal wires have no unique split, so use one spanning tree per node.
function wireFlow(circuit, readings, current){
  const links = connections(circuit).slice();
  const wireCount=links.length;
  const injected = [current,-current];
  readings.forEach(({amps},i)=>{
    injected.push(-amps,amps);
    if(circuit.loads[i].kind==='toggle'&&circuit.loads[i].on)links.push([plus(i),minus(i)]);
  });
  const visited=new Set(), flow=links.map(()=>0);
  function visit(pin){
    visited.add(pin);
    let sum=injected[pin];
    links.forEach(([a,b],i)=>{
      if(a!==pin && b!==pin)return;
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
  return flow.slice(0,wireCount);
}
function describe(load, delta) {
  const spec=PARTS[load.kind];
  const volts=Math.abs(delta)<EPS?0:Math.abs(delta);
  const reversed=spec.polar && delta<-EPS;
  const drop=spec.drop||0;
  const amps=!conducts(load)||reversed||spec.type==='switch'||volts<=drop+EPS?0:(delta-drop)/resistance(load);
  const strength=amps ? clamp((volts-drop)/(spec.volts-drop),0,1):0;
  const speed=spec.rpm?clamp((strength-.14)/.86,0,1):0;
  const running=spec.rpm?speed>0:spec.type==='sound'?strength>=.15:strength>0;
  return {volts,amps,watts:volts*Math.abs(amps),strength,speed,running,
    reversed:!!reversed,over:conducts(load)&&!reversed&&volts>spec.volts+EPS,
    rpm:Math.round(speed*spec.rpm||0)*Math.sign(amps)};
}

export function solve(circuit) {
  const nodes=network(circuit);
  const short=nodes[0]===nodes[1];
  let voltage=circuit.power&&!short?circuit.voltage:0;
  const pins=voltage?potentials(circuit,nodes,voltage):nodes.map(()=>0);
  const parts=circuit.loads.map((load,i)=>describe(load,pins[plus(i)]-pins[minus(i)]));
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
  const power=parts.reduce((total,p)=>total+p.watts,0);
  const current=voltage?power/voltage:0;
  const flow=wireFlow(circuit,parts,current);
  return {voltage,current,power,parts,flow,short,overload,trip,failures,pins:trip?pins.map(()=>0):pins};
}

// Only an actual change on the workbench can damage a part. Previews, the
// voltage picker and safety checks use the pure solver above. A burnt lamp
// is an open circuit. Re-solve because the remaining paths may share power
// differently. Every pass opens at least one previously intact branch.
export function applyPower(circuit) {
  const burnt = [];
  let result = solve(circuit);
  while (result.failures.length) {
    for (const {index,volts} of result.failures) {
      circuit.loads[index].burntAt = volts;
      burnt.push(index);
    }
    result = solve(circuit);
  }
  return {result,burnt};
}

// Check the voltage with the filament intact. In series this can be higher
// than the rating of one bulb because the supply voltage is shared.
export function repairLimit(circuit,index) {
  const loads=circuit.loads.map((load,i)=>i===index?part(load.kind):load);
  const limit=safeVoltage({...circuit,loads});
  if(!loads.some(p=>p.burntAt))return limit;
  const all=loads.map(p=>p.burntAt?part(p.kind):p);
  return Math.min(limit,safeVoltage({...circuit,loads:all}));
}

export function safeVoltage(circuit) {
  for(let voltage=48;voltage>0;voltage--){
    if(!solve({...circuit,power:true,voltage}).trip)return voltage;
  }
  return 0;
}

// Only recognized, bounded fields can come back from a saved project.
export function readBench(record) {
  if(!record||!MODES.includes(record.wiring)||!Number.isInteger(record.voltage)||
    record.voltage<0||record.voltage>48||!Array.isArray(record.loads)||
    record.loads.length>MAX_PARTS||!Array.isArray(record.wires))return null;
  const circuit=bench([],record.voltage,record.wiring,!!record.power);
  for(const load of record.loads) {
    if(!load||typeof load.kind!=='string'||!Object.hasOwn(PARTS,load.kind))return null;
    const p={kind:load.kind,on:!!load.on};
    if(canBurn(p.kind)&&Number.isFinite(load.burntAt)&&load.burntAt>PARTS[p.kind].volts&&load.burntAt<=48+EPS)
      p.burntAt=load.burntAt;
    if(p.kind==='resistor'&&[6,12,24,48,96,192].includes(load.ohms))p.ohms=load.ohms;
    if(p.kind==='speaker'&&Number.isInteger(load.pitch))p.pitch=clamp(load.pitch,110,880);
    if(load.kind==='speaker'&&['sine','triangle','square'].includes(load.wave))p.wave=load.wave;
    circuit.loads.push(p);
  }
  for(const pair of record.wires.slice(0,16)){
    if(Array.isArray(pair)&&pair.length===2&&pair[0]!==pair[1]&&
      pair.every(p=>Number.isInteger(p)&&p>=0&&p<2+circuit.loads.length*2))circuit.wires.push([...pair]);
  }
  return circuit;
}
