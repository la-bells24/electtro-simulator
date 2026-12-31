// An illustrative single-speed drive with interchangeable reductions,
// a 10 Ah pack, a 15 A controller and a 65 kg bicycle + rider.
import {clamp} from './circuit.js?v=visibility-20261231';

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
export function drive(k,ms=0,throttle=1){
  const electric=attached(k), gearing=gearRatio[k.gear];
  const mass=65+(k.motor?3:0)+(k.battery?4:0)+(k.controller?1:0);
  const speedLimit=electric?12*k.battery/36/gearing:6.5/gearing;
  const input=electric?Math.min(k.motor,15*k.battery)*k.controller/100:75;
  const eff=electric?.82:.95;
  // The lever sets the motor voltage. Above its free-running speed the
  // wheel rolls ahead of the motor. It doesn't brake or charge the pack.
  const power=electric?clamp(throttle,0,1):1;
  const launch=(electric?input*.29:42)*gearing;
  const available=launch*clamp(power-ms/speedLimit,0,1);
  const force=Math.min(available,input*power*eff/Math.max(ms,.1));
  const incline=Math.atan(k.grade/100);
  const resistance=mass*9.81*(.008*Math.cos(incline)+Math.sin(incline))+.29*ms*ms;
  const watts=electric?Math.min(input,5+force*ms/eff+input*.12*(force/launch)**2):0;
  return {electric,mass,force,resistance,watts,torque:force*.31,acceleration:(force-resistance)/mass};
}

export function estimate(k,throttle=1){
  const launch=drive(k,0,throttle);
  // At steady speed, the force at the tire equals the resistance.
  let lo=0,hi=30;
  for(let i=0;i<36;i++){
    const mid=(lo+hi)/2;
    if(drive(k,mid,throttle).acceleration>0)lo=mid;else hi=mid;
  }
  const speed=lo*3.6, watts=drive(k,lo,throttle).watts;
  const range=launch.electric?10*k.battery*speed/watts:null;
  return {speed,watts,range,stalled:launch.acceleration<=0,torque:launch.torque};
}

// Squeezing the brake (0 to 1) also rests the motor, as on a real e-bike.
const BRAKING=3.6; // meters per second, lost every second
// The same brake when a hand is turning the pedals and the bike coasts.
export const slowed=(speed,drag,dt,brake=0)=>Math.max(0,speed-(drag+BRAKING*brake)*dt);
// On a course, each leg needs one unbroken glide or spell at the marked
// speed. Only the current leg resets on a miss. Judge the speed as shown.
function scoreLeg(ride,course,h,throttle,brake){
  const leg=course[ride.stage];
  if(!leg)return;
  const kmh=Math.round(ride.speed*36)/10;
  const onTarget=leg.metres?throttle===0:kmh>=leg.low&&kmh<=leg.high;
  if(brake||!onTarget){ride.progress=0;return}
  ride.progress+=leg.metres?ride.speed*h:h;
  if(ride.progress>=(leg.metres||leg.seconds)-1e-9){
    ride.stage++;
    ride.progress=0;
  }
}
export function advance(state,kit,dt,brake=0,throttle=1,course) {
  // Semi-implicit Euler with small substeps for consistent motion on slow devices.
  const ride={...state};
  if(course){ride.stage??=0;ride.progress??=0}
  const count=Math.max(1,Math.ceil(dt/.016));
  for(let i=0;i<count;i++){
    const forces=drive(kit,ride.speed,brake?0:throttle);
    const h=dt/count;
    const change=brake?-forces.resistance/forces.mass-BRAKING*brake:forces.acceleration;
    ride.speed=Math.max(0,ride.speed+change*h);
    ride.distance+=ride.speed*h;
    ride.energy+=forces.watts*h/3600;
    if(course&&forces.electric)scoreLeg(ride,course,h,throttle,brake);
  }
  return ride;
}
