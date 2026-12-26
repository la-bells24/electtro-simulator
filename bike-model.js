// An illustrative single-speed drive with interchangeable reductions,
// a 10 Ah pack, a 15 A controller and a 65 kg bicycle + rider.
import {clamp} from './circuit.js?v=burnout-20261226';

export const gearRatio={climb:1.55,cruise:1,fast:.72};
export const kitOptions={motor:[250,500,750],battery:[24,36,48],controller:[50,75,100]};
export function bikeSettings(saved){
  const k={};
  for(const [id,choices] of Object.entries(kitOptions))k[id]=choices.includes(saved?.[id])?saved[id]:0;
  k.gear=Object.hasOwn(gearRatio,saved?.gear)?saved.gear:'cruise';
  k.grade=[0,5,12].includes(saved?.grade)?saved.grade:0;
  return k;
}
export const attached=k=>Boolean(k.motor&&k.battery&&k.controller);
export function drive(k,ms=0){
  const electric=attached(k), gearing=gearRatio[k.gear];
  const mass=65+(k.motor?3:0)+(k.battery?4:0)+(k.controller?1:0);
  const speedLimit=electric?12*k.battery/36/gearing:6.5/gearing;
  const input=electric?Math.min(k.motor,15*k.battery)*k.controller/100:75;
  const eff=electric?.82:.95;
  // Constant maximum torque at launch, then a power- and speed-limited region.
  const launch=(electric?input*.29:42)*gearing;
  const available=launch*clamp(1-ms/speedLimit,0,1);
  const force=Math.min(available,input*eff/Math.max(ms,.1));
  const incline=Math.atan(k.grade/100);
  const resistance=mass*9.81*(.008*Math.cos(incline)+Math.sin(incline))+.29*ms*ms;
  const watts=electric?Math.min(input,5+force*ms/eff+input*.12*(force/launch)**2):0;
  return {electric,force,resistance,watts,torque:force*.31,acceleration:(force-resistance)/mass};
}

export function estimate(k){
  const launch=drive(k);
  // At steady speed, the force at the tire equals the resistance.
  let lo=0,hi=30;
  for(let i=0;i<36;i++){
    const mid=(lo+hi)/2;
    if(drive(k,mid).acceleration>0)lo=mid;else hi=mid;
  }
  const speed=lo*3.6, watts=drive(k,lo).watts;
  const range=launch.electric?10*k.battery*speed/watts:null;
  return {speed,watts,range,stalled:launch.acceleration<=0,torque:launch.torque};
}

export function advance(state,kit,dt) {
  // Semi-implicit Euler with small substeps for consistent motion on slow devices.
  let {speed,distance,energy}=state;
  const count=Math.max(1,Math.ceil(dt/.016));
  for(let i=0;i<count;i++){
    const forces=drive(kit,speed);
    const h=dt/count;
    speed=Math.max(0,speed+forces.acceleration*h);
    distance+=speed*h;
    energy+=forces.watts*h/3600;
  }
  return {speed,distance,energy};
}
