// Batteries can take the place of the DC supply. The box joins up to three
// matching batteries end to end, so their volts add up. `hours` is the charge
// in amp hours. It only feeds the running-time estimate in the picker.
export const CELLS={
  aaa:{name:'AAA',volts:1.5,hours:1.1},
  aa:{name:'AA',volts:1.5,hours:2.5},
  lithium:{name:'3.7 V',volts:3.7,hours:2.6},
  nine:{name:'9 V',volts:9,hours:.55},
  twelve:{name:'12 V',volts:12,hours:1.3}
};
export const MAX_CELLS=3;
export const packVolts=({kind,count})=>Number((CELLS[kind].volts*count).toFixed(1));
export const packName=({kind,count})=>count+' × '+CELLS[kind].name;
export const packLabel=({kind,count})=>count+' '+CELLS[kind].name+(count===1?' battery':' batteries');
export const sourceName=circuit=>circuit.battery?'Battery':'Supply';

// The circuit always carries its total in `voltage`, so the solver does not
// need to know where the push comes from. Remember the dial for later.
export function fitPack(circuit,kind,count){
  circuit.battery={kind,count,dial:circuit.battery?.dial??circuit.voltage};
  circuit.voltage=packVolts(circuit.battery);
}
export function removePack(circuit,limit){
  circuit.voltage=Math.min(circuit.battery.dial,limit);
  delete circuit.battery;
}

// Nobody can turn a battery down. Take some out first. If one is still too
// strong, try AA batteries instead.
export function saferPack({kind,count},safe){
  for(let n=count;n>0;n--)if(safe(packVolts({kind,count:n})))return {kind,count:n};
  for(let n=MAX_CELLS;n>0;n--)if(safe(packVolts({kind:'aa',count:n})))return {kind:'aa',count:n};
  return {kind,count:0};
}

// Batteries in a row all pass the same current, so the charge does not add up.
export function runningTime(kind,amps){
  if(!(amps>0))return '';
  const hours=CELLS[kind].hours/amps;
  if(hours<1){
    const minutes=Math.max(1,Math.round(hours*60));
    return minutes+(minutes===1?' minute':' minutes');
  }
  const days=hours>=48,n=Math.round(days?hours/24:hours);
  return n+(days?' days':n===1?' hour':' hours');
}

export function readBattery(record){
  if(!record||typeof record.kind!=='string'||!Object.hasOwn(CELLS,record.kind)||
    !Number.isInteger(record.count)||record.count<0||record.count>MAX_CELLS)return null;
  const {kind,count,dial}=record;
  return {kind,count,dial:Number.isInteger(dial)&&dial>=0&&dial<=48?dial:12};
}
