// Terminal numbers 0 and 1 are the supply. Each device uses two more.
// The shared rail junctions are separate nodes. Loosening the supply lead
// affects every branch. Loosening the lead to one lamp affects just that lamp.
export const POS_RAIL=10, NEG_RAIL=11;
export const plus=index=>2*index+2;
export const minus=index=>2*index+3;
// A part that is turned around has its red dot on the right-hand side.
export const leftPin=(loads,i)=>loads[i].flip?minus(i):plus(i);
export const rightPin=(loads,i)=>loads[i].flip?plus(i):minus(i);
export const lengths=[1,10,50,100];
export const areas=[0.05,0.2,1];
export const metals={copper:0.0175,aluminum:0.0282}; // Ω·mm²/m near room temperature
export const contacts=['tight','loose','open'];
export const STEP_MS=660;
const bounce=[12,3,Infinity,24,0,6,Infinity,30,8,1,18,Infinity];
export const contactAt=pull=>pull<=.13?'tight':pull>=.87?'open':'loose';

// Preserve the original terminal pairs and their order for hand wiring,
// display and saved projects. The two bus links, if present, follow them.
export function connections({wiring,loads,wires}) {
  if(wiring==='wire')return wires;
  if(!loads.length)return [];
  if(wiring==='parallel')return loads.flatMap((_,i)=>[[0,leftPin(loads,i)],[rightPin(loads,i),1]]);
  return [[0,leftPin(loads,0)],...loads.slice(1).map((_,i)=>[rightPin(loads,i),leftPin(loads,i+1)]),[rightPin(loads,loads.length-1),1]];
}
const keyFor=(mode,a,b)=>mode+'-'+Math.min(a,b)+'-'+Math.max(a,b);
export function leadPairs(circuit) {
  const {wiring,loads}=circuit;
  const bus=wiring==='parallel'&&loads.length>1;
  const pairs=connections(circuit).map(([from,to])=>({
    key:keyFor(wiring,from,to),from,to,
    a:bus&&from===0?POS_RAIL:from,b:bus&&to===1?NEG_RAIL:to
  }));
  if(bus){
    pairs.push({key:keyFor(wiring,0,POS_RAIL),from:0,to:POS_RAIL,a:0,b:POS_RAIL},
      {key:keyFor(wiring,NEG_RAIL,1),from:NEG_RAIL,to:1,a:NEG_RAIL,b:1});
  }
  return pairs;
}

// Settings are attached to the two ends, never to a position in a list.
// Ordinary short lab leads have negligible resistance in the teaching model.
function settings(value) {
  const config={};
  if(value?.contact==='open'||value?.contact==='loose')config.contact=value.contact;
  if(Object.hasOwn(metals,value?.metal)&&typeof value.metal==='string'&&
     lengths.includes(value.length)&&areas.includes(value.area)){
    config.metal=value.metal;config.length=value.length;config.area=value.area;
  }
  if(value?.broken===true)config.broken=true;
  return config;
}
export function setLead(circuit,index,changes) {
  const pair=leadPairs(circuit)[index];
  if(!pair)return;
  const key=pair.key;
  const next=settings({...circuit.leads?.[key],...changes});
  if(Object.keys(next).length)(circuit.leads??={})[key]=next;
  else if(circuit.leads)delete circuit.leads[key];
}
export function readLeads(circuit,record){
  circuit.leads={};
  if(!record||typeof record!=='object')return;
  for(const wiring of ['parallel','series','wire']){
    for(const {key} of leadPairs({...circuit,wiring})){
      const saved=settings(record[key]);
      if(Object.keys(saved).length)circuit.leads[key]=saved;
    }
  }
}
export function removeLead(circuit,index){
  const pair=circuit.wires[index];
  if(!pair)return;
  if(circuit.leads)delete circuit.leads[keyFor('wire',...pair)];
  circuit.wires.splice(index,1);
}
export const hasWire=(circuit,one,two)=>circuit.wires.some(pair=>pair.includes(one)&&pair.includes(two));
// Unplug one end of a hand-made wire and push it into another terminal. The
// cable keeps its own length, metal and faults.
export function moveEnd(circuit,index,fixed,to){
  const pair=circuit.wires[index];
  if(!pair?.includes(fixed)||fixed===to||hasWire(circuit,fixed,to))return;
  const old=keyFor('wire',...pair),config=circuit.leads?.[old];
  if(config){
    delete circuit.leads[old];
    circuit.leads[keyFor('wire',fixed,to)]=config;
  }
  circuit.wires[index]=pair[0]===fixed?[fixed,to]:[to,fixed];
}
export function removePart(circuit,index){
  const first=plus(index),last=minus(index);
  const keep=n=>n!==first&&n!==last;
  const shift=n=>n>last&&n<POS_RAIL?n-2:n;
  circuit.loads.splice(index,1);
  circuit.wires=circuit.wires.filter(pair=>pair.every(keep)).map(pair=>pair.map(shift));
  const remapped={};
  for(const [key,data] of Object.entries(circuit.leads||{})){
    const [mode,a,b]=key.split('-');
    if(keep(+a)&&keep(+b))remapped[keyFor(mode,shift(+a),shift(+b))]=data;
  }
  readLeads(circuit,remapped);
}
// Swap two places on the desk. Hand-made wires stay clipped to their parts.
export function swapParts(circuit,one,two){
  const {loads}=circuit;
  if(one===two||!loads[one]||!loads[two])return;
  [loads[one],loads[two]]=[loads[two],loads[one]];
  const turn=n=>n===plus(one)?plus(two):n===minus(one)?minus(two):
    n===plus(two)?plus(one):n===minus(two)?minus(one):n;
  circuit.wires=circuit.wires.map(pair=>pair.map(turn));
  const remapped={};
  for(const [key,data] of Object.entries(circuit.leads||{})){
    const [mode,a,b]=key.split('-');
    remapped[keyFor(mode,turn(+a),turn(+b))]=data;
  }
  readLeads(circuit,remapped);
}
// Turn a part around where it stands. Its wires stay in their places on the
// desk, so each one now meets the part's other dot.
export function turnPart(circuit,index){
  const load=circuit.loads[index];
  if(!load)return;
  if(load.flip)delete load.flip;else load.flip=true;
  const turn=n=>n===plus(index)?minus(index):n===minus(index)?plus(index):n;
  circuit.wires=circuit.wires.map(pair=>pair.map(turn));
  const remapped={};
  for(const [key,data] of Object.entries(circuit.leads||{})){
    const [mode,a,b]=key.split('-');
    remapped[keyFor(mode,turn(+a),turn(+b))]=data;
  }
  readLeads(circuit,remapped);
}
export function cableOhms(config){
  return config.metal?metals[config.metal]*config.length/config.area:0;
}

// A loose clamp alternates between good contact, weak contact, and a gap.
// Time is supplied by the workbench so solving and testing stay deterministic.
// A "wiggle" temporarily presses the selected loose end in or pulls it away.
export function leadsAt(circuit,{step=0,wiggle=null}={}){
  return leadPairs(circuit).map((pair,index)=>{
    const config=circuit.leads?.[pair.key]||{};
    const held=wiggle?.key===pair.key&&Number.isFinite(wiggle.pull)&&!config.broken;
    const pull=held?Math.max(0,Math.min(1,wiggle.pull)):null;
    const contact=held?contactAt(pull):config.contact||'tight';
    let joint=0;
    if(contact==='loose'){
      joint=bounce[(step+index*3)%bounce.length];
      // In the cutaway, progressively lift the contact as it is pulled.
      // On release a partially seated wire goes back to intermittent contact.
      if(held)joint=Math.max(.1,Math.round(900*(pull-.13)**2)/10);
      else if(wiggle?.key===pair.key)joint=wiggle.open?Infinity:0;
    }
    if(contact==='open'||config.broken)joint=Infinity;
    const cable=cableOhms(config);
    return {...pair,index,config,contact,pull,joint,cable,ohms:joint+cable,open:!Number.isFinite(joint)};
  });
}
