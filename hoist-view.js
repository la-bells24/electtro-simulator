// The weight, scale and handle all share the crane picture's coordinate system.
import {loadY,marks,parked,inCatchZone,turnBack} from './hoist.js?v=batteries-20270101';

export function hoistControl(index,zone){
  return `<div class="hoist-scale" aria-hidden="true">
    ${marks.map(mark=>`<i style="top:${loadY(mark)/2}%"></i>`).join('')}
    ${zone?`<span class="catch-line" style="top:${loadY(zone.high)/2}%;height:${(loadY(zone.low)-loadY(zone.high))/2}%"></span>`:''}
    <span class="hoist-goal"></span>
  </div>
  <button class="hoist" data-action="moveWeight" data-i="${index}" role="slider"
    aria-label="Crane ${index+1} target height" aria-orientation="vertical"
    ${zone?'aria-describedby="button-clue" aria-keyshortcuts="Enter Space"':''}
    aria-valuemin="0" aria-valuemax="100" title="Drag the weight up or down. Tap for the top or bottom.">
    <span class="hoist-reading" aria-hidden="true"><b></b></span>
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 8 6-6 6 6m0 8-6 6-6-6"/>
      ${zone?'<path class="again" d="M3 3v7h7 M3 10a9 9 0 1 1 1.3 7"/>':''}</svg>
  </button>`;
}

// The height scale above PUSH is large enough to use when the weight
// itself travels only a few pixels on a phone.
export function catchScale(zone){
  return `<span class="signal-track catch-scale" style="--start:${zone.low}%;--end:${zone.high}%">
    <span class="catch-track" aria-hidden="true"><span></span></span>
    <b role="status"></b></span>`;
}
export function showCatch(load,held,complete,zone){
  const scale=document.querySelector('.catch-scale');
  if(!scale)return;
  const height=load?Math.round(load.height):0;
  const inside=load&&inCatchZone(height,zone);
  const reverse=load&&turnBack(load,zone);
  const cue=!load?'Crane':complete&&inside?'Got it!':inside&&held?'Let go':reverse?'Turn':
    load.target<load.height?'Down':'Up';
  const label=scale.querySelector('b');
  if(label.textContent!==cue)label.textContent=cue;
  if(scale.style.getPropertyValue('--height')!==height+'%')scale.style.setProperty('--height',height+'%');
  scale.classList.toggle('in-zone',!!inside);
  const crane=document.querySelector('.device[data-part=lift]');
  crane?.classList.toggle('in-zone',!!inside);
  crane?.classList.toggle('turn-weight',!!(reverse||complete&&inside));
}

export function aimHoist(device,target){
  device.style.setProperty('--stop-y',loadY(target)/2+'%');
  device.querySelector('.hoist-goal').textContent=target+' cm';
}
// A partly wound rope can stop just short of the goal between fan spins.
// Only show the last centimetre when the limit switch actually opens.
function heightLabel({height,target}){
  const cm=Math.round(height);
  return (cm===target?cm+Math.sign(height-target):cm)+' cm';
}
export function positionHoist(device,load){
  const handle=device.querySelector('.hoist');
  const text=heightLabel(load);
  device.style.setProperty('--weight-y',loadY(load.height)/2+'%');
  device.querySelector('.crane-load').setAttribute('transform','translate(0 '+(loadY(load.height)-loadY(0))+')');
  const label=handle.querySelector('b');
  if(label.textContent!==text||handle.getAttribute('aria-valuenow')!==String(load.target)){
    label.textContent=text;
    handle.setAttribute('aria-valuenow',load.target);
    handle.setAttribute('aria-valuetext',load.target+' cm, now at '+text);
  }
}
export function showHoist(device,load,reading){
  device.classList.toggle('parked',parked(load));
  device.classList.toggle('stuck',!!reading.amps&&!reading.running);
  if(!device.classList.contains('aiming'))aimHoist(device,load.target);
  device.querySelector('.crane-weight').setAttribute('transform','translate(32 0) scale('+(1+(load.kg-1)*.17)+' 1) translate(-32 0)');
  positionHoist(device,load);
}
