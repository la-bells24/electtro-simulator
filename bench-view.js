import {icon} from './icons.js?v=burnouts-20270102';
import {illustration,burstArt,burstKind,wisps,terminals,hub} from './art.js?v=burnouts-20270102';
import {setDisplay} from './instruments.js?v=burnouts-20270102';
import {connections, PARTS, plus, minus, clamp, canSpin, canTurn} from './circuit.js?v=burnouts-20270102';
import {POS_RAIL,NEG_RAIL,leftPin,rightPin} from './leads.js?v=burnouts-20270102';
import {tunable,tuneValue} from './hand-power.js?v=burnouts-20270102';
import {hoistControl,showHoist,catchScale} from './hoist-view.js?v=burnouts-20270102';
import {pipBadge} from './bay/art.js?v=burnouts-20270102';
import {flashMs,longPressMs} from './signal.js?v=burnouts-20270102';
import {MAX_CELLS,sourceName} from './battery.js?v=burnouts-20270102';
import {batteryBox,updateBatteryBox} from './battery-view.js?v=burnouts-20270102';
const $=s=>document.querySelector(s);

// The power station is made from native controls with a physical dial.
function dialTicks(){
  return Array.from({length:25},(_,i)=>{
    const angle=-132+i*11;
    return `<path d="M50 3v${i%3===0?7:4}" transform="rotate(${angle} 50 50)" stroke="#231b15" stroke-width="${i%3===0?3:1.8}" stroke-linecap="round"/>`;
  }).join('');
}
export function powerStation(){
  $('#supply').innerHTML=`
    <div class="case">
      <b class="case-top">DC POWER SUPPLY</b>
      <button data-action="power" role="switch" aria-label="DC power" id="power"><span aria-hidden="true">I</span><b>ON</b></button>
      <button id="dial-display" class="readout" data-action="voltage" aria-label="Choose a voltage"><span class="sr" id="volts"></span><small aria-hidden="true">V</small></button>
      <div class="dial">
        <svg viewBox="0 0 100 100" aria-hidden="true">${dialTicks()}</svg>
        <div class="knob"><i></i></div>
        <div id="dial" tabindex="0" role="slider" aria-label="Voltage dial" aria-valuemin="0" aria-valuemax="48"></div>
      </div>
      <div class="case-bottom">0 – 48 V DC</div>
      <button class="nudge" data-action="lower" aria-label="Decrease voltage">${icon('minus')}</button>
      <button class="nudge" data-action="raise" aria-label="Increase voltage">${icon('plus')}</button>
      ${batteryBox()}
      <svg class="soot" viewBox="0 0 200 185" aria-hidden="true">
        <defs><radialGradient id="supply-soot"><stop stop-color="#050302" stop-opacity=".96"/><stop offset=".5" stop-color="#0c0806" stop-opacity=".7"/><stop offset="1" stop-color="#1a100a" stop-opacity="0"/></radialGradient></defs>
        <ellipse cx="96" cy="94" rx="104" ry="62" fill="url(#supply-soot)"/>
        <path d="m112 42-9 17 13 8-16 13 9 9M92 126l-8 11 9 8-7 12M58 74l-17 5-7-8-13 7" fill="none" stroke="#060302" stroke-width="5"/>
        <path d="m112 42-9 17 13 8-16 13 9 9M92 126l-8 11 9 8-7 12M58 74l-17 5-7-8-13 7" fill="none" stroke="#ff7b24" stroke-width="1.700"/>
        ${wisps(100,38)}
      </svg>
    </div>
    <button class="fix-source" data-action="fixSource" hidden>${icon('reset',17)}<b></b></button>`;
}
export function updateSupply(circuit,result,fixed=false){
  const {voltage,power,battery,blown}=circuit;
  updateBatteryBox(circuit,fixed);
  $('#power').setAttribute('aria-label',(battery?'Battery power ':'DC power ')+(blown?'broken. Fit a new one':power?'ON':'OFF'));
  setDisplay($('#volts'),voltage.toFixed(1));
  $('#dial-display').setAttribute('aria-label',voltage.toFixed(1)+'V, choose '+(battery?'batteries':'a voltage'));
  $('#dial').setAttribute('aria-valuenow',voltage);
  $('#dial').setAttribute('aria-valuetext',voltage+' volts');
  $('.knob').style.setProperty('--angle',-132+voltage*5.5+'deg');
  $('#power').setAttribute('aria-checked',String(power));
  $('#power b').textContent=power?'ON':'OFF';
  $('#power span').textContent=power?'I':'O';
  $('#supply').classList.toggle('blown',!!blown);
  const fix=$('.fix-source');
  fix.hidden=!blown;
  fix.querySelector('b').textContent=battery?'New cells':'New supply';
  fix.setAttribute('aria-label',battery?'Fit new batteries':'Fit a new power supply');
  for(const [action,end,turn,swap] of [['lower',battery?battery.count===0:voltage===0,'Decrease voltage','Take a battery out'],
    ['raise',battery?battery.count===MAX_CELLS:voltage===48,'Increase voltage','Put a battery in']]){
    const button=$('.nudge[data-action='+action+']');
    button.disabled=end;
    button.setAttribute('aria-label',battery?swap:turn);
  }
}
// Turn this ring with a finger while the supply is off.
function crank({kind,burntAt},i){
  if(!canSpin(kind)||burntAt)return '';
  const [x,y]=hub(kind);
  return `<button class="crank" data-action="spin" data-i="${i}" style="--hub:${x*100}%;top:${y*100}%"
    aria-label="Spin ${PARTS[kind].name} ${i+1} by hand" title="Spin it round and round">
    <svg viewBox="-50 -50 100 100" aria-hidden="true"><path class="ring" d="M-30-27A40 40 0 0 1 30-27M30 27A40 40 0 0 1-30 27"/>
    <path class="tips" d="m36-20 1-17-16 9ZM-36 20l-1 17 16-9Z"/><circle class="knob-end" cy="-40" r="9"/></svg></button>`;
}
// While it runs, press and hold this tag, or the part itself, to slow it down.
function holder({kind,burntAt},i){
  if(!canSpin(kind)||burntAt)return '';
  const [x,y]=hub(kind),name=PARTS[kind].name;
  return `<svg class="squeeze" viewBox="-50 -50 100 100" style="--hub:${x*100}%;top:${y*100}%" aria-hidden="true"><circle r="42"/><circle class="how-hard" r="42" pathLength="100" transform="rotate(-90)"/></svg>
    <button class="holder" data-action="holdStill" data-i="${i}" aria-pressed="false" title="Press and hold to slow it down" aria-label="Hold ${name} ${i+1} still">${icon('hand',17)}</button>`;
}
// Drag this tag sideways to turn a part around when its direction matters.
function turner(load,i){
  const name=PARTS[load.kind].name;
  // The speaker's pitch tag has this corner. It turns from its own panel.
  if(!canTurn(load.kind)||tunable[load.kind]||load.burntAt)return '';
  return `<button class="turner" data-action="turn" data-i="${i}" title="Drag sideways to turn it around" aria-label="Turn ${name} ${i+1} around">${icon('turn',17)}</button>`;
}
// Swing the picture around its middle. At 90 degrees it is edge on, and the
// mirrored picture takes over from there.
const swing=(angle,flip)=>`perspective(1400px) rotateY(${angle}deg)${flip?' scaleX(-1)':''}`;
export function twist(index,angle){
  const device=$('.device[data-index="'+index+'"]'),drawing=device?.querySelector('.drawing');
  if(drawing)drawing.style.transform=swing(angle,device.classList.contains('flipped'));
}
export function settleTwist(index,angle){
  const device=$('.device[data-index="'+index+'"]'),drawing=device?.querySelector('.drawing');
  if(!drawing)return;
  drawing.style.transform='';
  if(!angle||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const flip=device.classList.contains('flipped');
  drawing.animate([{transform:swing(angle,flip)},{transform:swing(0,flip)}],{duration:120+Math.abs(angle)*1.9,easing:'ease-out'});
}
// Drag this tag up or down to change a part without opening its panel.
function tuner(load,i){
  const tune=tunable[load.kind];
  if(!tune||load.burntAt)return '';
  return `<div class="tuner" tabindex="0" role="slider" data-tune="${i}" aria-orientation="vertical" title="Drag up or down"
    aria-label="${tune.name} of ${PARTS[load.kind].name} ${i+1}" aria-valuemin="${tune.steps[0]}" aria-valuemax="${tune.steps.at(-1)}">
    <svg viewBox="0 0 12 20" aria-hidden="true"><path d="m2 7 4-5 4 5M2 13l4 5 4-5"/></svg><b></b></div>`;
}
// Follow the finger exactly, instead of playing the usual spinning loop.
export function turnRotor(index,radians,angle){
  const device=$('.device[data-index="'+index+'"]');
  device?.querySelector('.crank')?.style.setProperty('--turn',angle+'rad');
  const spin=device?.querySelector('.rotor')?.getAnimations?.().find(a=>a.animationName==='rotate');
  if(!spin)return;
  if(device.classList.contains('flipped'))radians=-radians;
  if(getComputedStyle(device).getPropertyValue('--dir').trim()==='reverse')radians=-radians;
  spin.playbackRate=0;
  spin.currentTime=((Number(spin.currentTime)||0)+radians/2/Math.PI*1000+1e6)%1e6;
}
// After the fan experiment, the same boat takes the child straight from
// the starter bulb to sending a signal. The existing circuit stays intact.
function boatKey(invite=false){
  const action=invite?'data-action="mission" data-id="pip-signal" aria-label="Play Signal to Pip"':'data-action="pip"';
  return `<button class="pip-key" ${action}>${pipBadge('desk-pip')}<b>Pip</b></button>`;
}
export function showFanStep(step){
  $('#stage').classList.toggle('try-hold',step==='hold');
  $('#stage').classList.toggle('release-fan',step==='release');
  for(const button of document.querySelectorAll('.modes button')){
    button.classList.toggle('try-mode',button.dataset.mode===step);
  }
  const invite=$('.pip-key[data-action="mission"]');
  if(step!=='pip')invite?.remove();
  else if(!invite)$('#loads [data-part=lamp]').insertAdjacentHTML('afterbegin',boatKey(true));
}

// The red cap is a real button. The metal case below it stays draggable.
function pushControl(i,signal,zone){
  // Give the base its own tap target. Phones otherwise redirect a touch
  // on the metal collar to the closest clickable part, the live red cap.
  return `<button class="item push-case" data-action="details" data-i="${i}" tabindex="-1"
      aria-label="Button ${i+1} settings" title="Drag the base to move it, or tap for settings.">
    ${illustration('push','device-'+i)}
  </button>
  ${signal?`<span class="signal-track" style="--hold-time:${longPressMs}ms">
    <i></i><i></i><i></i><b role="status"></b>
  </span>`:zone?catchScale(zone):''}
  <button class="plunger" data-action="press" data-i="${i}" aria-pressed="false"
      aria-label="Push button ${i+1}" aria-describedby="${signal||zone?'button-clue ':''}part-values-${i}"
      aria-keyshortcuts="S L" title="Hold to close the circuit. S for short, L for long."></button>`;
}
export function showSignal({signal,count,complete},press){
  const boat=$('.pip-key');
  if(boat){
    const action=complete?'Again! Ask Pip for a new signal':'Watch Pip’s signal';
    if(boat.getAttribute('aria-label')!==action){
      boat.setAttribute('aria-label',action);
      boat.querySelector('b').textContent=complete?'Again':'Pip';
    }
  }
  for(const track of document.querySelectorAll('.signal-track')){
    const wantHold=signal[count]==='long';
    const text=complete?'Sent!':press?.long?(wantHold?'Let go':'Long'):wantHold?'Hold':press?.lit?'Lift':'Tap';
    const label=track.querySelector('b');
    if(label.textContent!==text)label.textContent=text;
    track.classList.toggle('holding',!!press?.lit);
    track.querySelectorAll('i').forEach((light,i)=>{
      light.classList.toggle('long',signal[i]==='long');
      light.classList.toggle('seen',i<count);
      light.classList.toggle('next',i===count);
    });
  }
}

// Pip demonstrates the pattern with his own bow light. This never drives
// the circuit, touches the child's score, or blocks a reply mid-signal.
let pipTimer,pipSound;
export function stopPip(){
  if(pipTimer==null)return;
  clearTimeout(pipTimer);
  pipTimer=null;
  pipSound?.(false);
  pipSound=null;
  $('.pip-key')?.classList.remove('blinking');
  for(const track of document.querySelectorAll('.signal-track[data-cue]')){
    delete track.dataset.cue;
    track.querySelector('.demo')?.classList.remove('demo');
  }
}
export function playPip(code,sound){
  stopPip();
  const boat=$('.pip-key'),tracks=document.querySelectorAll('.signal-track');
  if(!boat||document.hidden||$('#stage').classList.contains('out-of-view'))return;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  function blink(index){
    if(!reduce){
      boat.classList.add('blinking');
      for(const track of tracks){
        track.dataset.cue=code[index]==='short'?'Tap':'Hold';
        track.querySelectorAll('i')[index].classList.add('demo');
      }
    }
    pipSound=sound;
    pipSound?.(true);
    pipTimer=setTimeout(()=>{
      stopPip();
      if(index+1<code.length)pipTimer=setTimeout(()=>blink(index+1),290);
    },flashMs(code[index]));
  }
  blink(0);
}

export function drawDevices(circuit,mission){
  const {signal,catchZone}=mission||{};
  const pipAt=signal?circuit.loads.findIndex(p=>p.kind==='lamp'):-1;
  $('#loads').innerHTML=circuit.loads.map((load,i)=>{
    const {kind,on,burntAt}=load;
    const name=PARTS[kind].name;
    const label=burntAt?'Replace '+name+' '+(i+1):name+' '+(i+1)+' settings and readings';
    const valuesId='part-values-'+i;
    const item=kind==='push'?pushControl(i,signal,catchZone):burntAt?
      `<button class="item" data-action="details" data-i="${i}" aria-label="Inspect burned-out ${name} ${i+1}" aria-describedby="${valuesId}" title="See why it burned out">
         ${illustration(kind,'device-'+i,false,on,true)}
       </button>`:`
      <button class="item" data-action="toggle" data-i="${i}" aria-label="Switch ${name} ${i+1}" aria-describedby="${valuesId}" aria-pressed="${on}" title="Turn ${name} ${on?'off':'on'}">
        ${illustration(kind,'device-'+i,false,on)}
        <span class="off-marker">${icon('power',15)} Off</span>
      </button>`;
    return `<div class="device${burntAt?' burnt':''}" data-index="${i}" data-part="${kind}">
      ${i===pipAt?boatKey():''}
      ${item}${crank(load,i)}${holder(load,i)}${tuner(load,i)}${turner(load,i)}
      ${kind==='lift'?hoistControl(i,catchZone):''}
      <button class="caption${burntAt?' repair':''}" data-action="${burntAt?'replace':'details'}" data-i="${i}"
        title="${label}">
        <span class="caption-name">${burntAt?icon('reset',16)+'<strong>Replace</strong>':'<strong>'+name+'</strong>'+icon('down',15)}</span>
        <span class="part-values" id="${valuesId}">
          <span data-quantity="volts"></span>
          <span data-quantity="amps"></span>
          <span data-quantity="watts"></span>
        </span>
      </button>
      <button class="remove" data-action="remove" data-i="${i}" title="Remove ${name}" aria-label="Remove ${name} ${i+1}">${icon('close',17)}</button>
    </div>`;
  }).join('');
  $('#empty').hidden=!!circuit.loads.length;
  $('#empty').innerHTML=`<div>${icon('plus',34)}</div><strong>Add a part</strong><span>Tap + Parts to choose one.</span>`;
}

// Keep the same units on every part so children can compare columns directly.
// Show a small positive value separately from a genuinely open circuit.
function measured(value,unit,places=3){
  const n=Math.abs(value);
  const digits=Math.min(places,n>=100?1:n>=10?2:3);
  const rounded=Number(n.toFixed(digits));
  return (n>1e-7&&!rounded?'<0.001':rounded)+' '+unit;
}
export function partReadings({volts,amps,watts}){
  return [measured(volts,'V',volts<1?3:2),measured(amps,'A'),measured(watts,'W')];
}
// Adjust speed on the existing rotation. Restarting a CSS animation on every
// contact change would snap the fan back to its initial angle.
const rotors=new WeakMap();
function updateRotor(device,rpm){
  // A mirrored picture would also mirror the way it seems to spin.
  if(rpm)device.style.setProperty('--dir',rpm>0!==device.classList.contains('flipped')?'normal':'reverse');
  // The blades also have a blur transition, which can appear first.
  const spin=device.querySelector('.rotor')?.getAnimations?.().find(a=>a.animationName==='rotate');
  if(!spin?.updatePlaybackRate)return;
  const target=rpm?Math.max(.125,Math.abs(rpm)/1380):0;
  const state=rotors.get(spin);
  if(!state){
    spin.playbackRate=target;
    rotors.set(spin,{target,speed:target});
    return;
  }
  if(state.target===target)return;
  cancelAnimationFrame(state.frame);
  state.target=target;
  device.classList.toggle('coasting',!target);
  const start=performance.now(),from=state.speed,duration=target>from?230:430;
  function coast(now){
    if(!device.isConnected||spin.playState==='idle')return;
    const remaining=clamp(1-(now-start)/duration,0,1);
    state.speed=target+(from-target)*remaining**2;
    spin.updatePlaybackRate(state.speed);
    if(remaining)state.frame=requestAnimationFrame(coast);
    else device.classList.remove('coasting');
  }
  state.frame=requestAnimationFrame(coast);
}
export function updateDevices(circuit,result,press){
  $('#stage').classList.toggle('unpowered',!circuit.power);
  const released=press==null&&$('.push-case.down')&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
  result.parts.forEach((reading,i)=>{
    const dev=$('.device[data-index="'+i+'"]'), load=circuit.loads[i],spec=PARTS[load.kind];
    const {running,strength,rpm,over}=reading;
    // A fast tap can begin and end before the next paint. Let the filament
    // cool from its actual brightness even then. The circuit opens at once.
    if(load.kind==='lamp'||load.kind==='bulb'){
      const glass=dev.querySelector('.lit-glass');
      if(glass&&running&&!dev.classList.contains('working')){
        for(const fade of glass.getAnimations())if(fade.id==='cool')fade.cancel();
      }
      if(glass&&released&&!running&&dev.classList.contains('working')){
        const opacity=Number(dev.style.getPropertyValue('--glow'));
        glass.animate([{opacity},{opacity:0}],{id:'cool',duration:190,easing:'ease-out'});
      }
    }
    dev.classList.toggle('flipped',!!load.flip);
    dev.classList.toggle('working',running);
    dev.classList.toggle('too-high',over);
    dev.style.setProperty('--moving',running?1:0);
    dev.style.setProperty('--glow',Math.pow(strength,1.42));
    if(spec.rpm&&!reading.making)updateRotor(dev,rpm);
    dev.classList.toggle('making',!!reading.making);
    dev.classList.toggle('gripped',!!reading.grip);
    if(reading.grip)dev.style.setProperty('--grip',reading.grip);
    if(load.kind==='lift')showHoist(dev,load,reading);
    const name=spec.name;
    const button=dev.querySelector('.item');
    const cap=dev.querySelector('.caption');
    const values=partReadings(reading);
    cap.querySelectorAll('[data-quantity]').forEach((field,j)=>{
      if(field.textContent!==values[j])field.textContent=values[j];
    });
    const tag=dev.querySelector('.tuner');
    if(tag){
      const value=tuneValue(load),text=value+' '+tunable[load.kind].unit;
      tag.querySelector('b').textContent=text;
      tag.setAttribute('aria-valuenow',value);
      tag.setAttribute('aria-valuetext',text);
    }
    if(load.burntAt)return;
    if(load.kind==='push'){
      button.classList.toggle('down',press===i);
      dev.querySelector('.plunger').setAttribute('aria-pressed',press===i);
      return;
    }
    // Keep the meter probes and other moving parts in place while flipping
    // a switch. Only the rocker needs a new drawing.
    if(load.kind==='toggle'&&button.getAttribute('aria-pressed')!==String(load.on)){
      button.querySelector('.drawing').outerHTML=illustration(load.kind,'device-'+i,false,load.on);
    }
    button.setAttribute('aria-pressed',load.on);
    button.setAttribute('title','Turn '+name+(load.on?' off':' on'));
  });
}

// Fit the same electrical network to horizontal desks and upright phones.
// In portrait the supply sits under the parts so all touch targets stay large.
function place(el,x,y,w,h){
  Object.assign(el.style,{left:x+'px',top:y+'px',width:w+'px',height:h+'px'});
}
function layout(circuit){
  const stage=$('#stage'),W=stage.clientWidth,H=stage.clientHeight,n=circuit.loads.length;
  const upright=W<640;
  const panelWidth=clamp(Math.min(H*.87,W*(n>2 ? .26 : .303)),171,550);
  const s=upright?Math.min(W*.57,H*(n>2 ? .425 : .46),280):panelWidth;
  const sh=s*.925;
  const sx=upright?(W-s)/2:W*.053;
  const left=upright?12:sx+s+W*.043, right=upright?W-12:W*.968;
  const slot=(right-left)/Math.max(1,n);
  const labelWidth=Math.min(upright?192:259,slot-(upright?12:19));
  // Two large parts still have room for one horizontal reading strip on a
  // 320px phone. Stack narrower strips to leave room for decimal readings.
  const stacked=labelWidth<135;
  const labelHeight=stacked?84:labelWidth<160?52:59, labelGap=upright?2:6;
  stage.classList.toggle('stack-values',stacked);
  stage.classList.toggle('vertical',upright);
  stage.style.setProperty('--caption-width',labelWidth+'px');
  stage.style.setProperty('--caption-height',labelHeight+'px');
  stage.style.setProperty('--caption-gap',labelGap+'px');
  const top=upright?(n>2?34:24):Math.max(30,H*.085);
  const bottom=upright?sh+31:Math.max(36,H*.09);
  const room=H-top-labelGap-labelHeight-bottom;
  const d=Math.min(slot*(upright ? .9 : .89),room,upright?260:490);
  const y=top+(room-d)*(upright ? .5 : .55);
  // Keep the turning tag clear of the red wire beside a big part.
  const reach=Math.min(slot*.5-3,Math.max(labelWidth*.5+8,d*.44));
  stage.style.setProperty('--tag-left',Math.max(0,d*.5-reach+12)+'px');
  const sy=upright?H-sh-9:Math.max(0,(H-sh)*.32);
  place($('#supply'),sx,sy,s,sh);
  // The left and right sockets exchange polarity on a phone so the leads
  // can travel around the supply without crossing the adjustment dial.
  const socket=positive=>[sx+s*(positive===upright ? .386 : .608),sy+sh*.816];
  const pins=[socket(true),socket(false)];
  for(let i=0;i<n;i++){
    const x=left+slot*(i+.5)-d*.5;
    const box=$('.device[data-index="'+i+'"]');
    place(box,x,y,d,d);
    const [a,b]=terminals(circuit.loads[i].kind);
    const ends=[[x+a*d,y+b*d],[x+(1-a)*d,y+b*d]];
    pins.push(...(circuit.loads[i].flip?ends.reverse():ends));
  }
  if(!n){
    if(upright)place($('#empty'),0,0,W,sy);
    else place($('#empty'),left,0,right-left,H);
  }
  return {W,H,n,d,s,sx,sy,sh,y,upright,pins,slot,labelWidth,labelBottom:y+d+labelHeight+labelGap};
}
const colors={
  red:['#630e08','#d82315','#ff9f8d'],black:['#0c0808','#28242a','#aaa4a4'],
  green:['#09392b','#16805a','#ade9bb'],gold:['#6b3b06','#d88a19','#ffe0a1']
};
function cable(d,color,width,index=null,branches=[],reverse=false){
  const [dark,body,shine]=colors[color];
  const stroke=(c,w,extra='')=>`<path d="${d}" stroke="${c}" stroke-width="${w}" ${extra}/>`;
  const route=index==null?'':`data-lead="${index}" data-branches="${branches.join(',')}" data-sign="${reverse?-1:1}"`;
  return `<g class="cable" ${route}>
   ${stroke('#16080050',width+3,'transform="translate(-1 4)"')}
   ${index==null?'':stroke('#ffe3a0',width+10,'class="wire-halo"')}
   ${stroke(dark,width+2)}${stroke(body,width-1.3,'transform="translate(0 -.45)"')}
   ${stroke(shine,width*.22,'transform="translate(-.7 -1.6)" opacity=".65"')}
   ${index==null?'':stroke('#fff8e6',width*.29,'class="flow"')}
   ${index==null?'':stroke('transparent',Math.max(20,width+13),`class="wire-hit" data-action="inspectWire" data-wire="${index}"`)}
   </g>`;
}

export function updateWireReadings(result,selectedWire=null,conceal=false){
  document.querySelectorAll('#wires .cable[data-lead]').forEach(el=>{
    const i=Number(el.dataset.lead),lead=result.leads[i];
    const branches=el.dataset.branches;
    const amps=branches?branches.split(',').reduce((a,j)=>a+result.parts[j].across,0):lead.amps;
    const flow=el.querySelector('.flow');
    flow.style.visibility=Math.abs(amps)>1e-6?'visible':'hidden';
    flow.classList.toggle('reverse',amps*Number(el.dataset.sign)<0);
    const pace=clamp(Math.sqrt(Math.abs(amps)/.45),.3,2.5);
    if(flow.getAnimations)for(const animation of flow.getAnimations()){
      if(animation.playbackRate!==pace)animation.updatePlaybackRate(pace);
    }
    el.classList.toggle('inspected',selectedWire===i);
    const joint=!branches||lead.a===0||lead.b===1;
    el.classList.toggle('fault',!conceal&&joint&&(lead.config.broken||lead.contact!=='tight'));
    el.classList.toggle('gap',!conceal&&joint&&lead.open);
  });
  document.querySelectorAll('#pins [data-lead]').forEach(el=>{
    const lead=result.leads[el.dataset.lead];
    if(!lead)return;
    el.classList.toggle('gap',!conceal&&lead.open);
    el.classList.toggle('touching',!conceal&&lead.contact==='loose'&&!lead.open);
    el.classList.toggle('inspected',lead.index===selectedWire);
  });
}

// Supply leads start at the visible sockets. Leave the control face clear
// by bowing the leads down before they meet the front or rear of the mat.
function feed(geo,positive,end,through=false){
  const {pins,s,sx,sy,sh,H,W,upright}=geo;
  const [x,y]=pins[positive?0:1],[X,Y]=end;
  const lower=Math.min(H-6,sy+sh*1.062);
  if(upright){
    const lane=positive?11:W-11;
    const radius=Math.min(32,Math.abs(X-lane),Math.abs(y-Y)/2);
    return `M${x} ${y} C${x} ${lower} ${lane} ${lower} ${lane} ${y}
      V${Y+radius} Q${lane} ${Y} ${lane+Math.sign(X-lane)*radius} ${Y} H${X}`;
  }
  if(!positive)return `M${x} ${y} C${x} ${H*.98} ${sx+s*.61} ${Y} ${sx+s*.91} ${Y} S${X-(X-sx-s)*.32} ${Y-3} ${X} ${Y}`;
  const elbow=sx+s+Math.max(10,W*.014);
  if(!through)return `M${x} ${y} C${x+s*.11} ${lower+s*.11} ${X-(X-x)*.33} ${Y-s*.12} ${X} ${Y}`;
  return `M${x} ${y} C${x} ${lower+s*.04} ${elbow} ${lower} ${elbow} ${y-s*.04}
    C${elbow} ${y*.45} ${elbow-W*.015} ${Y} ${X} ${Y}`;
}
// The path from a junction to a terminal stays outside the part's own
// reading plate. This matters for a tall plate in a narrow four-part build.
function laneX(geo,i,positive){
  const center=(geo.pins[plus(i)][0]+geo.pins[minus(i)][0])/2;
  const gap=Math.min(geo.slot*.5-(positive?3:1),Math.max(geo.labelWidth*.5+8,geo.d*.44));
  return clamp(center+(positive?-gap:gap),12,geo.W-12);
}
function railY(geo,positive){
  return positive?Math.max(10,geo.y*.44):geo.upright?geo.sy-8:Math.min(geo.H-14,Math.max(geo.H*.921,geo.labelBottom+20));
}
function tail(geo,i,positive,from,terminal){
  const [x,y]=from,[X,Y]=terminal;
  const lane=laneX(geo,i,positive);
  const h=Y-y,w=X-lane,reach=Math.min(Math.abs(h)*.4,geo.slot*.23);
  if(Math.abs(x-lane)<1){
    return ` C${x} ${y+h*.37} ${lane-w*.18} ${Y} ${X} ${Y}`;
  }
  return ` C${x+(lane-x)*.4} ${y} ${lane} ${y-Math.sign(h)*3} ${lane} ${y+Math.sign(h)*reach}
    S${lane-w*.26} ${Y} ${X} ${Y}`;
}
function automatic(geo,circuit,width){
  const {pins,n,upright,d,slot}=geo,{loads}=circuit;
  if(!n)return '';
  const series=circuit.wiring==='series';
  let output='',junctions='';
  const order=Array.from({length:n},(_,i)=>i);
  function rail(positive){
    const color=positive?'red':'black';
    const seq=series?[positive?0:n-1]:!positive&&upright?[...order].reverse():order;
    const routeY=railY(geo,positive);
    let last;
    for(const [k,i] of seq.entries()){
      const end=pins[positive?leftPin(loads,i):rightPin(loads,i)];
      const index=series?(positive?0:n):2*i+(positive?0:1);
      if(seq.length===1&&(upright||positive)){
        output+=cable(feed(geo,positive,end),color,width,index,[],!positive);
        continue;
      }
      // One real, tappable junction per branch, plus an unbroken curve
      // to the last part. Each shared section carries the remaining current.
      const lane=laneX(geo,i,positive);
      const offset=k===seq.length-1?Math.min(slot*.22,Math.abs(routeY-end[1])*.58):0;
      const node=[lane+(!positive&&upright?offset:-offset),routeY];
      const run=k===0?feed(geo,positive,node,true):
        `M${last} C${last[0]+(node[0]-last[0])*.38} ${routeY-5} ${node[0]-(node[0]-last[0])*.31} ${routeY+4} ${node}`;
      const branch=tail(geo,i,positive,node,end);
      if(k===seq.length-1)output+=cable(run+branch,color,width,index,[],!positive);
      else{
        output+=cable(run,color,width,2*n+(positive?0:1),seq.slice(k),!positive);
        output+=cable('M'+node+branch,color,width,index,[],!positive);
        if(!k)geo.rails.push({pin:positive?POS_RAIL:NEG_RAIL,point:node});
        junctions+=`<g transform="translate(${node})"><circle r="${width*.83}" fill="${colors[color][1]}" stroke="${colors[color][0]}" stroke-width="2"/><circle r="${width*.39}" fill="#cda677" stroke="#604327" stroke-width="1"/><path d="M-2 1 2-1" stroke="#352619" stroke-width="1.5"/></g>`;
      }
      last=node;
    }
  }
  rail(true);
  if(series)for(let i=0;i<n-1;i++){
    const a=pins[rightPin(loads,i)],b=pins[leftPin(loads,i+1)],gap=(b[0]-a[0])*.33;
    output+=cable(`M${a} C${a[0]+gap} ${a[1]+d*.08} ${b[0]-gap} ${b[1]-d*.12} ${b}`,'green',width,i+1);
  }
  rail(false);
  return output+junctions;
}
function manual(geo,circuit,width){
  const {pins,d,s}=geo;
  return circuit.wires.map(([a,b],i)=>{
    const [x1,y1]=pins[a],[x2,y2]=pins[b];
    const color=a===0||b===0?'red':a===1||b===1?'black':i%2?'green':'gold';
    let path,reverse=false;
    if(a<2&&b<2){
      path=`M${x1} ${y1}c0 ${s*.192} ${x2-x1} ${s*.192} ${x2-x1} 0`;
    }else if(a<2||b<2){
      const source=a<2?a:b,to=a<2?b:a,positive=source===0;
      const index=Math.floor(to/2)-1;
      const side=to===leftPin(circuit.loads,index);
      const Y=railY(geo,positive);
      const node=[laneX(geo,index,side),Y];
      const outer=positive?to===leftPin(circuit.loads,0):to===rightPin(circuit.loads,geo.n-1);
      path=geo.upright&&outer?feed(geo,positive,pins[to]):
        feed(geo,positive,node,true)+tail(geo,index,side,node,pins[to]);
      reverse=b<2;
    }else{
      const dip=Math.min(d*.15,Math.abs(x1-x2)*.3);
      path=`M${x1} ${y1} C${x1} ${y1+dip} ${x2} ${y2+dip} ${x2} ${y2}`;
    }
    return cable(path,color,width,i,[],reverse);
  }).join('');
}
export const pinName=(circuit,i)=>(i<=1?sourceName(circuit):PARTS[circuit.loads[Math.floor(i/2)-1].kind].name+' '+Math.floor(i/2))+(i%2?' negative':' positive');
export function drawCircuit(circuit,result,selected=null,selectedWire=null,conceal=false){
  if(!$('#stage').clientWidth)return;
  const geo=layout(circuit);
  const {pins,W,d,s,n}=geo;
  const width=clamp(W/121,5,15);
  const hand=circuit.wiring==='wire';
  const probing=$('#stage').classList.contains('probing');
  $('#stage').classList.toggle('manual',hand);
  $('#stage').dataset.count=n;
  geo.rails=[];
  $('#wires').innerHTML=hand?manual(geo,circuit,width):automatic(geo,circuit,width);
  const links=connections(circuit).flat();
  const flags=[];
  $('#pins').innerHTML=pins.map(([x,y],i)=>{
    const source=i<=1, size=source?clamp(s*.121,22,58):clamp(d*.097,hand?18:14,38);
    const hit=source?Math.min(s*.174,Math.max(47,size)):Math.min(48,d*.43);
    const lead=result.leads.find(w=>w.a===i||w.b===i);
    const clickable=probing||hand||lead;
    const action=probing?'testPin':hand?'pin':'inspectWire';
    const attr=probing?`data-test-pin="${i}"`:hand?`data-pin="${i}" aria-pressed="${selected===i}"`:lead?`data-lead="${lead.index}" data-wire="${lead.index}"`:'';
    const label=(probing?'Test ':hand?'':'Inspect wire at ')+pinName(circuit,i);
    return `<${clickable?'button':'span'} class="pin ${i%2?'neg':'pos'} ${source?'source':''} ${links.includes(i)?'connected':''} ${selected===i?'selected':''}"
      style="left:${x}px;top:${y}px;width:${hit}px;height:${hit}px;--diameter:${size}px"
      ${clickable?`data-action="${action}" ${attr} aria-label="${label}" title="${label}"`:'aria-hidden="true"'}><b>${source?icon(i%2?'minus':'plus',20):''}</b></${clickable?'button':'span'}>`;
  }).join('');
  if(probing){
    for(const {pin,point:[x,y]} of geo.rails){
      const positive=pin===POS_RAIL;
      const label='Test shared '+(positive?'positive':'negative')+' rail';
      $('#pins').insertAdjacentHTML('beforeend',`<button class="pin rail ${positive?'pos':'neg'}"
        style="left:${x}px;top:${y}px;width:28px;height:28px;--diameter:${Math.max(12,width*1.5)}px"
        data-action="testPin" data-test-pin="${pin}" aria-label="${label}" title="${label}"><b></b></button>`);
    }
  }
  for(const w of result.leads){
    if(conceal||w.contact==='tight'&&!w.config.broken)continue;
    const end=w.b>=pins.length||(w.b<2&&w.a<pins.length)?w.a:w.b;
    const [x,y]=pins[end];
    const lift=end<2?Math.max(28,s*.14):clamp(d*.15,19,36);
    const issue=w.config.broken?'Broken wire':w.contact==='open'?'Unplugged wire':'Loose wire';
    const count=flags.filter(f=>f.end===end).length;
    const fx=clamp(x+(count%2?1:-1)*Math.ceil(count/2)*25,13,W-13);
    flags.push({end,html:`<button class="wire-flag ${w.contact==='loose'&&!w.config.broken?'wobbly':'cut'}" style="left:${fx}px;top:${y-lift}px"
      data-action="inspectWire" data-lead="${w.index}" data-wire="${w.index}" aria-label="${issue} ${w.index+1}" title="${issue}">${w.contact==='loose'&&!w.config.broken?'<span>!</span>':icon('close',15)}</button>`});
  }
  $('#pins').insertAdjacentHTML('beforeend',flags.map(f=>f.html).join(''));
  updateWireReadings(result,selectedWire,conceal);
}
export function previewWire(from,x,y){
  const rect=$('#stage').getBoundingClientRect(),pin=$('[data-pin="'+from+'"]').getBoundingClientRect();
  const x1=pin.x+pin.width/2-rect.left,y1=pin.y+pin.height/2-rect.top;
  const path=`M${x1} ${y1} Q${(x1+x-rect.left)/2} ${Math.max(y1,y-rect.top)+25} ${x-rect.left} ${y-rect.top}`;
  $('#loose-wire')?.remove();
  $('#wires').insertAdjacentHTML('beforeend','<g id="loose-wire">'+cable(path,from%2?'black':'red',6)+'</g>');
}

// Bend a pulled wire from the end that is still plugged in to the finger.
export function pullPreview(index,end,x,y,loose){
  $('#loose-wire')?.remove();
  const held=$('#wires .cable[data-lead="'+index+'"]');
  held?.classList.toggle('pulled',loose);
  if(!loose)return;
  const rect=$('#stage').getBoundingClientRect(),X=x-rect.left,Y=y-rect.top;
  const body=held?.querySelectorAll('path')[3]?.getAttribute('stroke');
  const color=Object.keys(colors).find(name=>colors[name][1]===body)||'red';
  const path=`M${end.x} ${end.y} Q${(end.x+X)/2} ${Math.max(end.y,Y)+25} ${X} ${Y}`;
  $('#wires').insertAdjacentHTML('beforeend','<g id="loose-wire">'+cable(path,color,clamp($('#stage').clientWidth/121,5,15))+
    `<circle cx="${X}" cy="${Y}" r="9" fill="#cda677" stroke="#604327" stroke-width="3"/></g>`);
}
// A part dropped on nothing glides back to its own place.
export function glideHome(ghost,index){
  const device=$('.device[data-index="'+index+'"]');
  if(!device||matchMedia('(prefers-reduced-motion: reduce)').matches){ghost.remove();return}
  const box=device.getBoundingClientRect();
  device.classList.add('lifted');
  ghost.animate({left:box.x+box.width/2+'px',top:box.y+box.height*.56+'px'},{duration:190,easing:'ease-out',fill:'forwards'}).onfinish=()=>{
    ghost.remove();device.classList.remove('lifted');showLanding(index);
  };
}
export function showLanding(index){
  const device=$('.device[data-index="'+index+'"]');
  device?.classList.add('landed');
  setTimeout(()=>device?.classList.remove('landed'),420);
}

export function showBurst(index) {
  const device=$('.device[data-index="'+index+'"]');
  // A tap in the parts box can happen while the circuit is above the viewport.
  const box=device.getBoundingClientRect();
  if(box.top<12||box.bottom>innerHeight-12)
    device.scrollIntoView({block:'center',behavior:'instant'});
  device.insertAdjacentHTML('beforeend',burstArt(burstKind(device.dataset.part)));
  const burst=device.querySelector('.burn-burst');
  setTimeout(()=>burst.remove(),1550);
}

// The source goes off over the whole desk, above the wires and the parts.
export function showBlast(battery) {
  const stage=$('#stage'),supply=$('#supply'),box=supply.getBoundingClientRect();
  if(box.top<12||box.bottom>innerHeight-12)
    supply.scrollIntoView({block:'center',behavior:'instant'});
  const layer=document.createElement('div'),{style}=supply;
  layer.className='blast';
  Object.assign(layer.style,{left:style.left,top:style.top,width:style.width,height:style.height});
  layer.innerHTML=burstArt(battery?'bang':'boom');
  stage.append(layer);
  stage.classList.remove('quake');void stage.offsetWidth;stage.classList.add('quake');
  setTimeout(()=>{layer.remove();stage.classList.remove('quake')},1850);
}

export function showReplacement(index) {
  const device=$('.device[data-index="'+index+'"]');
  device.classList.add('fitted');
  setTimeout(()=>device.classList.remove('fitted'),650);
}
