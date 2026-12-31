// A fan or motor makes electricity when a hand turns it. Pretend gears inside
// the part let an easy circling finger reach the voltages used on the desk.
import {PARTS,clamp} from './circuit.js?v=visibility-20261231';
import {weights} from './hoist.js?v=visibility-20261231';

const VOLTS_PER_RATE=.9; // one turn a second gives about 5.7 V
export const FLICK=10;   // a tap spins it this fast, in radians a second
export const newSpin=index=>({index,rate:0,turned:0,held:false,angle:0});

// `turned` collects how far the finger went since the last frame. After it
// lets go the rotor runs on, and stops sooner when it has more work to do.
export function advanceSpin(spin,dt,watts=0){
  if(spin.held)spin.rate+=(clamp(spin.turned/Math.max(dt,.004),-30,30)-spin.rate)*(1-Math.exp(-8*dt));
  else spin.rate*=Math.exp(-dt*(.55+Math.min(watts,12)*.12));
  const step=spin.held?spin.turned:spin.rate*dt;
  spin.angle+=step;
  spin.turned=0;
  return step;
}
export const spinDone=spin=>!spin.held&&Math.abs(spin.rate)<.5;
export function handVolts(spin,kind){
  const most=Math.min(12,PARTS[kind].volts);
  return Math.round(clamp(spin.rate*VOLTS_PER_RATE,-most,most)*10)/10;
}

// The other way round: a finger holding back a part that is running. The
// squeeze builds up slowly, and even a quick tap lasts long enough to see.
export const newGrip=index=>({index,amount:0,held:true,age:0});
export function advanceGrip(grip,dt){
  grip.age+=dt;
  grip.amount=clamp(grip.amount+(grip.held||grip.age<.7?dt/1.1:-dt/.4),0,1);
}
export const gripDone=grip=>!grip.held&&!grip.amount;

// The tags on the speaker, crane and resistor step through these values. The
// speaker plays the white piano keys.
export const notes=[131,147,165,175,196,220,247,262,294,330,349,392,440,494,523,587,660,698,784,880];
export const ohmSteps=[6,12,24,48,96,192];
export const tunable={
  lift:{field:'kg',steps:weights,start:1,unit:'kg',name:'Weight',travel:24},
  speaker:{field:'pitch',steps:notes,start:440,unit:'Hz',name:'Pitch',travel:10},
  resistor:{field:'ohms',steps:ohmSteps,start:24,unit:'Ω',name:'Resistance',travel:24}
};
export const tuneValue=load=>load[tunable[load.kind].field]||tunable[load.kind].start;
// The slider can sit between two notes, so start from the closest one.
export function tuneStep(load,by,value=tuneValue(load)){
  const {steps}=tunable[load.kind];
  const near=steps.reduce((best,v,i)=>Math.abs(v-value)<Math.abs(steps[best]-value)?i:best,0);
  return steps[clamp(near+by,0,steps.length-1)];
}
