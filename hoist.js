// The workbench crane has a geared winch, a brake and a limit switch at the
// chosen mark. A new crane tries to lift its weight to the top when connected.
export const weights=[1,2,3];
export const marks=[0,25,50,75,100];
export const parked=load=>load.kind==='lift'&&load.height===load.target;

// The catch lies between two automatic stops. Judge what the height tag
// actually says, so a child who sees 35 cm can safely let go.
export const catchZone={low:35,high:45};
export function inCatchZone(height,zone=catchZone){
  const cm=Math.round(height);
  return cm>=zone.low&&cm<=zone.high;
}
export function turnBack({height,target},zone=catchZone){
  const cm=Math.round(height);
  return cm<zone.low&&target<zone.low||cm>zone.high&&target>zone.high;
}

// Tap the weight after a catch to try another stripe. Reverse direction
// whenever possible. All four stripes stay clear of the automatic stops.
const stripes=[{low:10,high:20},catchZone,{low:60,high:70},{low:85,high:95}];
export function nextCatch(load,zone){
  const others=stripes.filter(s=>s.low!==zone.low&&!inCatchZone(load.height,s));
  const reverse=others.filter(s=>load.target>load.height?s.high<load.height:s.low>load.height);
  const choices=reverse.length?reverse:others;
  return choices[Math.floor(Math.random()*choices.length)];
}

export function hoistSettings(saved){
  return {
    kg:weights.includes(saved?.kg)?saved.kg:1,
    height:Number.isFinite(saved?.height)?Math.max(0,Math.min(100,saved.height)):0,
    target:marks.includes(saved?.target)?saved.target:100
  };
}

// A simple torque-speed curve. The geared motor can support 1 kg per 4 V
// at rest. Lowering only needs enough power to release the brake safely.
export function liftSpeed(load,volts){
  if(parked(load))return 0;
  if(load.target<load.height)return -Math.min(65,Math.max(0,volts-3)*5);
  return Math.min(80,Math.max(0,volts-4*load.kg)*4);
}

// Move in centimetres. Exactly reaching a mark opens its switch, even when
// the next frame would have carried the load past it.
export function advanceHoist(load,speed,dt){
  if(!speed||!(dt>0)||parked(load))return false;
  const time=(load.target-load.height)/speed;
  if(time<=0)return false;
  load.height=dt>=time?load.target:load.height+speed*dt;
  return parked(load);
}

// The first limit switch can cut power to other cranes in the same loop.
// Move them only as far as that instant, then let the circuit solve again.
export function advanceCranes(loads,parts,dt){
  let elapsed=dt;
  parts.forEach(({cmPerSecond},i)=>{
    if(cmPerSecond)elapsed=Math.min(elapsed,(loads[i].target-loads[i].height)/cmPerSecond);
  });
  const stops=[];
  parts.forEach(({cmPerSecond,volts},i)=>{
    const load=loads[i];
    if(advanceHoist(load,cmPerSecond,elapsed)){
      stops.push({height:load.height,kg:load.kg,volts,up:cmPerSecond>0});
    }
  });
  return stops;
}

// The middle of the brass weight moves from y=129 to 74 in the 200-unit art.
export const loadY=cm=>129-.55*cm;
export function nearestMark(cm){
  return marks.reduce((best,mark)=>Math.abs(mark-cm)<Math.abs(best-cm)?mark:best);
}
