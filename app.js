import { PARTS, bench, solve, applyPower, isSwitch, canBurn, canSpin, canTurn, renew, MAX_PARTS, part, readBench, removePart, resistance, clamp, safeVoltage, repairLimit, safeAt, repairSafeAt } from './circuit.js?v=burnouts-20270102';
import {CELLS,MAX_CELLS,fitPack,removePack,saferPack,packVolts,packName,packLabel,runningTime,sourceName} from './battery.js?v=burnouts-20270102';
import {cellArt,setSlot} from './battery-view.js?v=burnouts-20270102';
import {flashType, flashMs, longPressMs, nextFlash, newSignal, signalWords} from './signal.js?v=burnouts-20270102';
import {pipBadge} from './bay/art.js?v=burnouts-20270102';
import { illustration, burstKind } from './art.js?v=burnouts-20270102';
import { icon, star, buddy } from './icons.js?v=burnouts-20270102';
import {meterIcon,newMeter,showProbes,drawProbes,readProbes} from './probes.js?v=burnouts-20270102';
import { setLead, removeLead, moveEnd, hasWire, swapParts, turnPart, contactAt, STEP_MS } from './leads.js?v=burnouts-20270102';
import { showInspector, updateInspector, wireListContent, updateList, cableContent, showCableDraft, sampleScope, wireTitle, terminalArt } from './wire-panel.js?v=burnouts-20270102';

import {newSpin,advanceSpin,spinDone,handVolts,FLICK,newGrip,advanceGrip,gripDone,tunable,tuneStep} from './hand-power.js?v=burnouts-20270102';
import {buildMeters,updateMeters} from './instruments.js?v=burnouts-20270102';
import {advanceCranes,loadY,marks,nearestMark,parked,weights,inCatchZone,turnBack,nextCatch} from './hoist.js?v=burnouts-20270102';
import {aimHoist,positionHoist,showCatch} from './hoist-view.js?v=burnouts-20270102';

const $=s=>document.querySelector(s);
const $$=s=>[...document.querySelectorAll(s)];
const storeKey='spark-lab-v1';
let circuit=bench(), result=solve(circuit), sound=true;
let history=[], future=[], scene='bench';
const decimal=(n,d=2)=>String(Number(n.toFixed(d)));
const voltage=v=>decimal(v,1)+' V';
// A tiny excess across a series part can round back to its rating on a meter.
const failureVolts=p=>voltage(p.burntAt)===voltage(PARTS[p.kind].volts)?
  'over '+voltage(PARTS[p.kind].volts):voltage(p.burntAt);

function partsBox(open){
  const box=$('#toolbox');
  if(!open&&box.hidden)return;
  if(open&&!$('#parts').children.length){
    $('#parts').innerHTML=Object.entries(PARTS).map(([key,p])=>{
      const rating=key==='push'?'Hold to run':p.type==='resistor'?p.ohms+' Ω':p.type==='switch'?'On / Off':voltage(p.volts);
      return `<button data-action="add" data-kind="${key}" class="part-tile" title="Add ${p.name}">
        ${illustration(key,'tile-'+key,true)}
        <strong>${p.name}</strong><small>${rating}</small>
      </button>`;
    }).join('')+`<button class="pip-game" data-action="mission" data-id="pip-signal" aria-label="Play Signal to Pip">
      ${pipBadge('tray-pip')}<strong>Signal to Pip</strong><small>Play</small></button>`;
  }
  const restoreFocus=!open&&box.contains(document.activeElement);
  $('#parts-key').setAttribute('aria-expanded',String(open));
  box.hidden=!open;
  if(open){
    box.scrollTop=0;
    box.querySelector('.part-tile').focus({preventScroll:true});
    box.scrollIntoView({block:'nearest'});
  }else if(restoreFocus)$('#parts-key').focus({preventScroll:true});
}

// Engraved component keys give quick access to common experiments.
function quickParts(){
  const bulb='<circle cx="20" cy="13" r="10"/><path d="m13 6 14 14M27 6 13 20M1 13h9m20 0h9"/>';
  return [
    ['bulb','6 V bulb',bulb],['lamp','12 V bulb',bulb],
    ['motor','Motor','<circle cx="20" cy="13" r="11"/><path d="M1 13h8m22 0h8M15 18V8l5 7 5-7v10"/>'],
    ['fan','Fan','<circle cx="20" cy="13" r="11"/><circle cx="20" cy="13" r="2"/>'+[0,120,240].map(a=>`<path transform="rotate(${a} 20 13)" fill="currentColor" d="M19 11Q14 5 20 5Q25 5 21 11Z"/>`).join('')]
  ].map(([key,label,drawing])=>`<button class="part-tile" data-action="add" data-kind="${key}" title="Add ${PARTS[key].name}" aria-label="Add ${PARTS[key].name}, ${PARTS[key].volts} volts">
    <svg viewBox="0 0 40 26" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${drawing}</svg>
    <span>${label}</span></button>`).join('');
}
function setup(){
  $$('[data-icon]').forEach(btn=>btn.insertAdjacentHTML('afterbegin',icon(btn.dataset.icon)));
  $('#quick-parts').innerHTML=quickParts();
  $('.open-meter').innerHTML=meterIcon+'<span>Probes</span>';
  $('#meters').innerHTML=buildMeters();
  $('#score').innerHTML=star+'<span>0</span>';
  $('#sound').innerHTML=icon('audio');
}
import { powerStation, updateSupply, drawDevices, updateDevices, showFanStep, showSignal, playPip, stopPip, partReadings, drawCircuit, updateWireReadings, pinName, previewWire, pullPreview, showBurst, showBlast, showReplacement, showLanding, glideHome, turnRotor, twist, settleTwist } from './bench-view.js?v=burnouts-20270102';

let selectedPin=null, selectedWire=null, cableDraft=null, probes=null;
let simulationStep=0, simulationTimer=null, scopeTimer=null, wiggleTimer=null, wireWiggle=null;
let hoistFrame=0,hoistTime=0,hoistPaint=0;
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
const unstable=w=>w.contact==='loose'&&!w.config.broken;
const fault=w=>w.contact!=='tight'||w.config.broken;
const findingBreak=()=>activeMission?.mystery&&!activeMission.found;

function scheduleSimulation(){
  const active=scene==='bench'&&!document.hidden;
  // Use the actual terminal readings. A hand generator can run a crane too.
  if(active&&result.parts.some(r=>r.cmPerSecond)){
    if(!hoistFrame){
      hoistTime=performance.now();
      hoistFrame=requestAnimationFrame(moveCranes);
    }
  }else if(hoistFrame){
    cancelAnimationFrame(hoistFrame);hoistFrame=0;
    persist();
  }
  if(active&&((circuit.power&&circuit.voltage)||probes?.mode==='ohms')&&result.leads.some(unstable)){
    simulationTimer??=setInterval(()=>{
      simulationStep++;
      render(false,true);
      audio();
    },STEP_MS);
  }else{
    clearInterval(simulationTimer);simulationTimer=null;
  }
  if(active&&selectedWire!==null){
    scopeTimer??=setInterval(()=>sampleScope(result.leads[selectedWire]),120);
  }else{
    clearInterval(scopeTimer);scopeTimer=null;
  }
}

function windCranes(now){
  const dt=clamp((now-hoistTime)/1000,0,.1);
  hoistTime=Math.max(hoistTime,now);
  return advanceCranes(circuit.loads,result.parts,dt);
}
function catchReading(){
  const {catchZone,complete}=activeMission;
  const load=circuit.loads.find(p=>p.kind==='lift');
  const held=!!result.parts[press?.lift]?.cmPerSecond;
  if(held){
    const inside=inCatchZone(load.height,catchZone);
    if(inside&&!press.inside&&sound){tickSound(.18);buzz(15)}
    press.inside=inside;
  }
  showCatch(load,held,complete,catchZone);
}
// At a mark the automatic switch opens, so solve the circuit again before
// the next frame. Between marks only the rope and height indicators move.
function moveCranes(now){
  hoistFrame=0;
  if(scene!=='bench'||document.hidden)return;
  const stops=windCranes(now);
  if(!stops.length){
    // Even with reduced motion, show the exact moment to let go. Otherwise
    // a fast descent can cross most of the stripe between two repaints.
    const crossing=press?.lift!=null&&inCatchZone(circuit.loads[press.lift].height,activeMission.catchZone)!==press.inside;
    if(crossing||!reducedMotion.matches||now-hoistPaint>=200){
      hoistPaint=now;
      result.parts.forEach((part,i)=>{
        if(part.cmPerSecond)positionHoist($('.device[data-index="'+i+'"]'),circuit.loads[i]);
      });
      if(activeMission?.catchZone)catchReading();
    }
    hoistFrame=requestAnimationFrame(moveCranes);return;
  }
  render(false,true);audio();guide();persist();
  if(!checkMission({stops}))feel(false);
}

function resetInspector(){
  clearTimeout(wiggleTimer);wireWiggle=null;
  selectedWire=null;probes=null;
}

// Turn a fan or motor by hand while the supply is off to make electricity.
let spinning=null,spinFrame=0,spinMood='';
function stopSpin(){
  cancelAnimationFrame(spinFrame);
  spinning=null;spinMood='';
}
function startSpin(index){
  const load=circuit.loads[index];
  if(circuit.power||!load?.on||!canSpin(load.kind))return null;
  if(spinning?.index===index)return spinning;
  stopSpin();
  spinning=newSpin(index);
  let last=performance.now(),shown=0;
  const frame=now=>{
    if(!spinning)return;
    const spin=spinning,step=advanceSpin(spin,clamp((now-last)/1000,0,.08),result.power);
    last=now;
    turnRotor(spin.index,step,spin.angle);
    if(spinDone(spin)){
      stopSpin();render(false,true);audio();guide();return;
    }
    // The readings settle a few times a second so children can read them.
    if(now-shown>90){
      shown=now;
      render(false,true);audio();
      const mood=spinStory().join();
      if(mood!==spinMood){spinMood=mood;guide()}
      if(activeMission)checkMission();
    }
    if(spinning)spinFrame=requestAnimationFrame(frame);
  };
  spinFrame=requestAnimationFrame(frame);
  return spinning;
}
function spinStory(){
  const others=circuit.loads.length>1,name=PARTS[circuit.loads[spinning.index].kind].name.toLowerCase();
  if(result.short)return ['Too hard to push!','A bare path joins both ends of the '+name+'. Give the current a part to work on.'];
  if(result.current>1e-6)return ['You’re making electricity!',spinning.rate<0?'Backwards works too, but the current flows the other way.':
    'Spin faster for more volts. The '+name+' is your power source now.'];
  if(!others)return ['Whoosh! Nothing to power yet','Add a bulb, then spin the '+name+' again.'];
  if(circuit.wiring==='series')return ['There’s a gap at the '+(circuit.battery?'battery box':'supply'),'With the power off, this loop is open. Tap Parallel and spin again.'];
  if(result.parts.some(p=>p.reversed))return ['Try the other way','That part only lets current through one way. Spin the '+name+' the other way, or turn that part around.'];
  return ['Keep spinning','Go faster, or check that a wire joins the '+name+' to another part.'];
}

// Hold a running fan or motor back with a finger. The longer the press, the
// harder the squeeze. Nothing is saved, and it speeds up again after.
let grip=null,gripFrame=0;
// Only the two ways of wiring the starter fan count towards this comparison.
const fanTrials=new Set();
function starterFan(){
  return !activeMission&&!circuit.battery&&circuit.power&&circuit.voltage===12&&circuit.wiring!=='wire'&&circuit.loads.length===2&&
    circuit.loads.some(p=>p.kind==='lamp')&&circuit.loads.some(p=>p.kind==='fan')&&
    result.parts.every(r=>r.running||r.grip)&&!result.leads.some(w=>w.cable||fault(w));
}
function stopGrip(){
  cancelAnimationFrame(gripFrame);
  if(grip)markHolder(grip.index,false);
  grip=null;
}
const markHolder=(index,on)=>$('.holder[data-i="'+index+'"]')?.setAttribute('aria-pressed',on);
function holdBack(index){
  if(grip?.index!==index){
    if(!circuit.power||!canSpin(circuit.loads[index]?.kind)||!result.parts[index].running)return false;
    stopGrip();
    grip=newGrip(index);
    if(starterFan())grip.trial=circuit.wiring;
    let last=performance.now(),shown=0,drawn=0;
    const frame=now=>{
      if(!grip)return;
      advanceGrip(grip,clamp((now-last)/1000,0,.08));
      last=now;
      if(gripDone(grip)||result.trip){
        const follow=grip.follow&&document.activeElement.matches('.holder');
        stopGrip();render(false,true);audio();guide();
        if(follow)$('.try-mode,.pip-key[data-action=mission]')?.focus();
        return;
      }
      if(now-shown>60&&grip.amount!==drawn){
        shown=now;drawn=grip.amount;
        render(false,true);audio();
        // Count the stop the child actually sees, after the readings settle.
        if(grip.held&&result.grip===1&&grip.trial===circuit.wiring&&starterFan()){
          fanTrials.add(grip.trial);
          guide();
        }
        if(activeMission)checkMission();
      }
      if(grip)gripFrame=requestAnimationFrame(frame);
    };
    gripFrame=requestAnimationFrame(frame);
    guide();
  }
  grip.held=true;grip.follow=false;
  markHolder(index,true);
  feel(true);
  return true;
}
function letSpin(keyboard=false){
  if(!grip)return;
  grip.follow=keyboard&&result.grip===1&&grip.trial===circuit.wiring;
  grip.held=false;
  markHolder(grip.index,false);
}
function nextFanStep(){
  const series=circuit.wiring==='series';
  if(grip?.held&&result.grip===1&&grip.trial===circuit.wiring)return series?
    ['release','The bulb got brighter!','Let go. The bulb went from 4 V to 8 V.']:
    ['release','The fan stopped!','Let go. The bulb stayed at 12 V on its own path.'];
  if(grip)return null;
  if(fanTrials.size===2)return ['pip','You tried both paths!','The bulb changed only in Series. Tap Pip to make it blink.'];
  if(fanTrials.has(circuit.wiring))return series?
    ['parallel','Try Parallel','Hold the fan again in Parallel. Does the bulb still get brighter?']:
    ['series','Try Series','Hold the fan again in Series. What happens to the bulb?'];
  return series?
    ['hold','One path in series','Hold the fan on screen. Watch the bulb get brighter as the fan slows.']:
    ['hold','Hold the fan on screen','Watch the fan’s amps rise. Does the bulb change?'];
}
function gripStory(){
  const name=PARTS[circuit.loads[grip.index].kind].name.toLowerCase();
  if(starterFan())return circuit.wiring==='series'?
    ['The bulb gets brighter!', 'Both parts share one path. More current goes through the bulb too.']:
    ['Watch the amps climb!', 'The bulb has its own path, so it stays just as bright. Only try this on screen!'];
  if(circuit.loads.length>1&&circuit.wiring==='series')
    return ['You’re holding the '+name+'!','More current flows all around this loop, so the other part gets more push. Let go and compare.'];
  return ['Watch the amps climb!','The '+name+' lets more current through when it can’t turn. Never stop a real fan with your hand!'];
}

// The cap closes a contact only for this press. A release, interruption or
// circuit edit always opens it again, without using the child's Undo stack.
let press=null,nextPulse=null;
// Use the same test tone as the radio without disturbing the other parts.
function pipTone(on){
  if(on&&sound)playSignal(null,true);
  else stopSignal();
}
function askPip(){
  const m=activeMission;
  if(!m?.signal)return;
  pushUp();
  if(m.complete){
    m.signal=newSignal(m.signal);
    m.count=0;
    m.complete=false;
  }
  m.goal=signalWords(m.signal)+'. Copy Pip with PUSH.';
  m.note=m.goal;
  guide();
  playPip(m.signal,pipTone);
}
function clearPress(){
  if(gesture?.type==='press')gesture.pending=null;
  clearTimeout(press?.cue);
  clearTimeout(press?.release);
  clearTimeout(nextPulse?.timer);
  press=null;nextPulse=null;
}
function pushDown(index,source,at=performance.now(),queue=[]){
  if(circuit.loads[index]?.kind!=='push'||scene!=='bench'||document.hidden)return;
  const timed=source==='short'||source==='long';
  // A child can type S S L faster than the lamp flashes. Keep up to one
  // pattern, with a visible dark gap between automatic presses.
  const previous=press||nextPulse;
  if(timed&&previous?.queue&&previous.index===index){
    if(previous.queue.length<2)previous.queue.push(source);
    return;
  }
  if(press)return;
  clearPress();
  stopPip();
  const m=activeMission;
  const p=press={index,source,at};
  if(m?.signal&&!m.complete&&!circuit.loads.some(p=>p.burntAt)&&!m.feedback(circuit,result)){
    // A lamp that was already on cannot send a flash.
    p.lamp=circuit.loads.findIndex((load,i)=>load.kind==='lamp'&&!result.parts[i].running);
  }
  const lift=m?.catchZone&&!m.complete&&circuit.loads.length===2?
    circuit.loads.findIndex((load,i)=>load.kind==='lift'&&!result.parts[i].amps):-1;
  render(false,true);audio();
  if(!press)return; // A burned-out lamp has already opened the circuit.
  feel(true);
  if(m&&!m.signal&&!m.catchZone)checkMission();
  if(result.parts[lift]?.cmPerSecond&&result.parts[index].running){
    p.lift=lift;
    p.from=circuit.loads[lift].height;
    catchReading();
  }
  if(p.lamp!=null&&result.parts[p.lamp]?.running&&result.parts[index].running){
    p.lit=true;
    showSignal(m,p);
    p.cue=setTimeout(()=>{
      p.long=true;
      showSignal(m,p);
      if(sound)buzz(12);
    },longPressMs);
  }
  if(timed){
    p.queue=queue;
    p.release=setTimeout(()=>{
      pushUp(source);
      if(!queue.length||m?.complete)return;
      nextPulse={index,queue,timer:setTimeout(()=>{
        nextPulse=null;
        pushDown(index,queue.shift(),performance.now(),queue);
      },180)};
    },flashMs(source));
  }
}
function pushUp(type){
  if(!press){clearPress();return}
  const p=press,m=activeMission;
  const lit=p.lit&&result.parts[p.lamp]?.running;
  // Include the last fraction of a frame, even for a very short tap.
  const stops=hoistFrame?windCranes(performance.now()):[];
  clearPress();
  render(false,true);audio();
  if(type)feel(false);
  if(stops.length){guide();checkMission({stops});persist()}
  if(m?.catchZone&&!m.complete){
    if(type&&p.lift!=null&&circuit.loads[p.lift].height!==p.from&&checkMission({braked:p.lift})){
      catchReading();
    }else guide();
  }
  if(type&&m?.signal&&!m.complete){
    if(lit&&!result.parts[p.lamp].running){
      Object.assign(m,nextFlash(m.signal,m.count,type));
      if(checkMission({flashes:m.count})){
        showSignal(m);
        playPip(m.signal,pipTone);
        return;
      }
    }else{
      m.note='Use the button in the same loop as the bulb.';
    }
    guide();
  }
}

function render(full=true,tick=false){
  const before=result;
  const hand=spinning&&{index:spinning.index,volts:handVolts(spinning,circuit.loads[spinning.index].kind)};
  const instant={step:simulationStep,wiggle:wireWiggle,hand,grip,press:press?.index};
  const applied=applyPower(circuit,instant);
  if(press&&(applied.burnt.length||applied.blown)){
    // Replacing a burned-out drawing also removes the captured button.
    // Nothing can be sent through a dead supply either.
    clearPress();instant.press=undefined;
    const released=applyPower(circuit,instant);
    applied.burnt.push(...released.burnt);
    applied.result=released.result;
    applied.blown||=released.blown;
  }
  result=applied.result;
  const damaged=applied.burnt.length>0||applied.blown;
  if(selectedWire!==null&&!result.leads[selectedWire])resetInspector();
  if(!tick&&(activeMission?.signal||activeMission?.catchZone))moveChallengeGuide();
  if(full||applied.burnt.length)drawDevices(circuit,activeMission);
  if(damaged){
    // Older snapshots must not restore a broken part or a burst battery.
    history=[];future=[];
    closeDialog();
    persist();
  }
  updateDevices(circuit,result,press?.index);
  if(activeMission?.signal)showSignal(activeMission,press);
  if(activeMission?.catchZone)catchReading();
  updateSupply(circuit,result,!!activeMission);
  const redraw=!tick||damaged;
  if(redraw){
    showInspector(circuit,result.leads[selectedWire]);
    showProbes(circuit,probes);
    $$('.modes button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.mode===circuit.wiring));
    $('[data-action=undo]').disabled=!history.length;
    $('[data-action=redo]').disabled=!future.length;
    $('[data-action=clear]').disabled=!circuit.loads.length;
    $('#wire-tools').classList.toggle('has-fault',!findingBreak()&&result.leads.some(fault));
  }else{
    // Keep focus, wire dragging, traces and the dial intact as contact changes.
    updateWireReadings(result,selectedWire,findingBreak());
    updateInspector(result.leads[selectedWire]);
  }
  if(probes){
    probes.reading=readProbes(circuit,result,probes,instant,()=>{if(sound)continuityBeep()});
  }
  updateMeters($('#meters'),result,supplyReadings());
  if(redraw||before.trip!==result.trip||before.short!==result.short)guide();
  // The meter and tip take space below the desk. Size the wires after both
  // have their text so the first tap lands on the wire the child can see.
  if(redraw)redrawCircuit();
  if(dialog.open){
    updateList(result);
    if($('#meter-data'))updateMeterTable();
    if($('#live-part'))updatePartDetails();
  }
  if(applied.burnt.length){
    for(const index of applied.burnt)showBurst(index);
    if(sound){
      if(applied.burnt.some(i=>burstKind(circuit.loads[i].kind)==='pop'))popSound();
      if(applied.burnt.some(i=>burstKind(circuit.loads[i].kind)==='fizz'))fizzSound();
      buzz(45);
    }
  }
  if(applied.blown){
    showBlast(circuit.battery);
    if(sound){boomSound();buzz(140)}
  }
  scheduleSimulation();
}
import {enableAudio,playCircuit,playSignal,stopSignal,rideSound,silence,clickSound,tickSound,winSound,popSound,fizzSound,boomSound,continuityBeep} from './audio.js?v=burnouts-20270102';
import {buzz,flyPrize,pointAt,watchPicture,protectSliders} from './feel.js?v=burnouts-20270102';
const dialog=$('dialog');
// A click you can hear, and feel on phones that vibrate.
function feel(on){
  if(!sound)return;
  clickSound(on);buzz(on?10:6);
}
const clone=value=>JSON.parse(JSON.stringify(value));
let tipIndex=0, timer, activeMission=null;

const hints=[
  'Pull a wire, turn the dial or swap two parts. Or try to fix a loose connection!',
  'Tap a part to switch it off. Tap its name to see how it works.',
  'Pull a wire away from its plug. Watch what stops! Pull it again to fix it.',
  'Drag a part onto another to swap them. Carry it off the desk to put it away.',
  'Find the voltage on each part in the parts box. Too much will burn it out!',
  'What happens when a wire joins + straight to −? Find out here, never with a real battery.',
  'Drag the arrows on a motor or an LED to turn it around. What changes?',
  'Try two bulbs in series. They share the push from the supply.',
  'Choose Parallel to give every part the full voltage.',
  'Tap the green power button to stop everything at once.',
  'Tap the voltage display to jump straight to a number.',
  'Drag a battery from the top of the power supply into the box. Can two AA batteries light an LED?',
  'Try Wire it to build a loop yourself. Drag from one metal dot to another.',
  'In Wire it, pull the end of a wire and drop it on a different dot.',
  'Try a speaker. Drag its Hz tag up and down to play a tune.',
  'Try a crane. Drag the weight to a new height. Pull its kg tag up to make it heavier.',
  'Turn the power off, then spin a fan or motor with your finger. It makes electricity!',
  'Press a spinning fan or motor and keep holding. What happens to the amps?',
  'Open My builds to keep a favorite circuit. It stays in this browser.'
];
function guide(){
  let title='Sparky’s tip', copy=hints[tipIndex], tone='',action='tip', label='',game;
  const {loads,voltage:volts,wiring}=circuit;
  const off=loads.findIndex(p=>!p.on&&p.kind!=='push');
  const wire=result.leads[selectedWire];
  const problem=result.leads.find(fault);
  const broken=loads.findIndex(p=>p.burntAt);
  const backward=result.parts.findIndex(p=>p.reversed);
  const crane=loads.findIndex((p,i)=>p.kind==='lift'&&p.on&&(parked(p)||result.parts[i].amps));
  const trial=!probes&&selectedWire===null&&starterFan()?nextFanStep():null;
  showFanStep(trial?.[0]);
  if(circuit.blown&&selectedPin===null){
    [title,copy,action,label]=blownStory();
    tone='warning burn-note';
  }else if(probes&&broken<0){
    if(probes.mode==='ohms'){
      title='Continuity test';
      copy=circuit.power?'Turn off the power first. The meter has its own tiny test battery.':
        'Test both ends of a wire. A beep means the path has 2 Ω or less.';
      action=circuit.power?'power':'closeProbes';label=circuit.power?'Power off':'Done';
    }else{
      title='Measure the voltage';copy='Drag the red and black probes onto metal dots, or tap a wire. The meter shows red minus black.';
      action='closeProbes';label='Done';
    }
  }else if(broken>=0&&selectedPin===null){
    const load=loads[broken],spec=PARTS[load.kind];
    const safer=saferPower(broken);
    const plural=loads.filter(p=>p.burntAt).length;
    title=plural>1?plural+' parts burned out!':spec.name+' burned out!';
    copy='It got '+failureVolts(load)+'. Its limit is '+voltage(spec.volts)+'.';
    if(plural>1)copy='Tap Replace on each broken part.';
    tone='warning burn-note';
    action=safer?'repairVoltage':'replace';
    label=safer?safer.label:'Replace';
  }else if(selectedPin!==null){
    title='Pick the other end';
    copy=pinName(circuit,selectedPin)+' is ready. Tap another metal dot to connect it.';
    action='cancelWire';label='Cancel';
  }else if(!loads.length){
    title='Make a new circuit';
    copy='Tap a part or drag it onto the board to get started.';
    action='starter'; label='Try a build';
  }else if(spinning){
    [title,copy]=spinStory();
  }else if(trial){
    [,title,copy]=trial;
    if(!grip){
      if(wiring==='series'){action='meter';label='See volts'}
      else{action='looseDemo';label='Fix a wire'}
    }
  }else if(grip){
    [title,copy]=gripStory();
  }else if(!circuit.power&&result.short){
    title='Look before you switch on!';
    copy='+ and − are joined with no part in between. Power on will make the '+sourceThing()+' go bang.';
    tone='warning';action='fixShort';label=shortFix();
  }else if(!circuit.power){
    const rotor=loads.find(p=>p.on&&canSpin(p.kind));
    title='Power is off';copy=rotor?'Spin the '+PARTS[rotor.kind].name.toLowerCase()+' with your finger to make your own electricity!':
      'The switch has opened the loop. Turn the power on to let current flow.';
    action='power';label='Power on';
  }else if(!volts&&circuit.battery){
    title='The battery box is empty';copy='Drag a battery into the box. Its push gets the current moving.';
    action='raise';label='Add '+CELLS[circuit.battery.kind].name;
  }else if(!volts){
    title='No push at zero volts';copy='Turn the dial up to get current moving.';
    action='raise';label='+1 V';
  }else if(wire){
    if(wire.config.broken){
      title='The wire is broken';copy='There’s a gap inside. Tap Replace to fit a new wire.';
      tone='warning';action='newLead';label='Replace';
    }else if(wire.contact==='loose'){
      title='A loose connection';copy='Drag the wire in the picture. Let go and watch the current jump. Tap Tighten to fix it.';
      tone='warning';action='clamp';label='Wiggle';
    }else if(wire.contact==='open'){
      title='This wire is unplugged';copy='A gap stops current in this path. Plug it back in to close the gap.';
      action='clamp';label='Plug in';
    }else if(wire.cable){
      title='Resistance in the wire';copy='Some energy turns into heat. Try a shorter or thicker wire.';
      action='cableOptions';label='Cable';
    }else{
      title='Check the connection';copy='Drag the wire left in the picture to loosen it. Watch the green line change.';
      action='meter';label='Readings';
    }
  }else if(problem){
    title=problem.config.broken?'Broken wire':problem.contact==='open'?'Wire unplugged':'A loose connection';
    copy=problem.config.broken?'Tap the marked wire to replace it.':problem.contact==='open'?'One path has a gap. Tap the marker to reconnect it.':'Current can cut in and out. Tap the orange marker to check the wire.';
    action='wireTools';label='Inspect';tone='warning';
  }else if(backward>=0){
    title='The '+PARTS[loads[backward].kind].name.replace(/^(?!LED)./,c=>c.toLowerCase())+' is back to front';
    copy='Current can only pass through it one way. '+(tunable[loads[backward].kind]?'Turn it around.':'Drag its arrows to turn it around.');
    action='turn';label='Turn it';
  }else if(crane>=0&&tipIndex===0){
    const load=loads[crane],r=result.parts[crane];
    if(parked(load)){
      title='Parked at '+load.height+' cm';
      copy='The crane’s switch opened. The brake holds the weight. Drag it to a new mark or tap it to move again.';
    }else if(!r.running){
      title='The brake is holding!';
      copy=load.target>load.height?'This load needs more than '+4*load.kg+' V at the crane. Try a lighter weight or raise the voltage.':
        'The crane needs more than 3 V to lower the weight.';
    }else{
      title=(r.cmPerSecond>0?'Lifting':'Lowering')+' to '+load.target+' cm';
      copy='Drag the weight to choose a height. Change the kg tag to see how much the motor can lift.';
    }
  }else if(wiring!=='wire'&&(off<0&&loads.some(p=>p.kind==='push')||loads.every(p=>isSwitch(p.kind)))){
    if(loads.every(p=>isSwitch(p.kind))){
      title='Give the '+(off<0?'button':'switch')+' a job';
      copy='Add a bulb or a buzzer in series before you '+(off<0?'press':'close it')+'.';
      action='parts';label='+ Parts';
    }else if(wiring==='parallel'){
      title='The button needs a job';
      copy='Put the button in series so current goes through the other parts.';
      action='seriesFix';label='Use series';
    }else if(loads.filter(p=>p.kind==='push').length>1){
      title='Two buttons, two gaps';
      copy='Use one button in Series. Or give each button its own path in Wire it.';
    }else{
      title='Hold the red button';
      copy='Press to close the loop. Let go to open it.';
      game=lessons.find(m=>m.id===(loads.some(p=>p.kind==='lift')?'press-crane':'pip-signal'));
      action='mission';label=game.title;
    }
  }else if(wiring==='wire'&&result.current<1e-6){
    title='Build a loop';
    copy='Tap + and a red dot. Then join the black dot to −. Tap a wire to inspect it.';
    if(circuit.wires.length){action='wireList';label='Wires'}
    else{action='wireHelp';label='Show me'}
  }else if(wiring==='series'&&off>=0){
    title='An open loop';
    copy='One gap stops every part in series. Try closing the '+PARTS[loads[off].kind].name.toLowerCase()+'.';action='closeLoop';label='Close gap';
  }else if(!sound&&result.parts.some((r,i)=>r.running&&PARTS[loads[i].kind].type==='sound')){
    title='The sound is muted';copy='Your circuit is working. Turn sound on to hear it.';action='sound';label='Sound on';
  }else if(circuit.battery&&tipIndex===0&&result.current>1e-6){
    const {kind,count}=circuit.battery,{name,volts:each}=CELLS[kind];
    title=count===1?'One '+name+' battery':count+' batteries in a row';
    copy=count===1?'It gives '+voltage(each)+'. Drag in another '+name+' to add its push.':
      Array(count).fill(each).join(' + ')+' = '+voltage(volts)+'. '+
      (count<MAX_CELLS?'Add one more, or pull one out. What changes?':'Pull one out of the box. What changes?');
    action='voltage';label='Batteries';
  }else if(wiring==='wire'){
    title='You made a circuit!';copy='White dots show the direction of current. Tap a wire to check its connection.';action='wireList';label='Wires';
  }else if(wiring==='series'&&loads.length>1){
    title='One path in series';
    copy=result.loss>0?'The amps match everywhere. Some of the voltage drops across the wires.':
      'The same current flows through every part. They share '+voltage(volts)+' between them.';
    action='meter';label='See volts';
  }else if(result.current<1e-6){
    title='No current is flowing';copy=off>=0?'Tap a part to turn it back on.':(circuit.battery?'Try adding a battery.':'Try raising the voltage.')+' An LED needs enough push to light up.';
    if(off>=0){action='closeLoop';label='Switch on'}
  }else if(tipIndex===0&&loads.some(p=>p.kind==='lamp')&&loads.some(p=>p.kind==='fan')){
    action='looseDemo';label='Fix a wire';
  }else if(tipIndex===0){
    copy='Tap any part to switch it off and on. Tap its name for more controls.';
  }
  if(activeMission&&selectedPin===null&&(!activeMission.complete||!tone||broken>=0||circuit.blown)){
    renderMissionGuide();return;
  }
  $('#guide').innerHTML=buddy(tone?'sad':'happy')+`<div class="bubble ${tone}"><div><strong>${title}</strong><p>${copy}</p></div>${label?
    `<button class="secondary" data-action="${action}"${game?' data-id="'+game.id+'"':action==='turn'?' data-i="'+backward+'"':broken>=0?' data-i="'+broken+'"':''}>${label}</button>`:
    '<button class="tip-next" data-action="tip" aria-label="Another tip">'+icon('next')+'</button>'}</div>`;
}
const sourceThing=()=>circuit.battery?circuit.battery.count===1?'battery':'batteries':'supply';
// The quickest way to open the path that joins + straight to −.
function shortFix(){
  return circuit.wiring==='wire'?'Undo wire':circuit.loads.every(p=>isSwitch(p.kind))?'Open switch':'Use series';
}
function blownStory(){
  const {battery}=circuit,thing=sourceThing();
  const title=battery?'BANG! The '+thing+' burst!':'BOOM! The supply blew up!';
  if(result.short)return [title,(circuit.wiring==='wire'?'The wires join + straight to −.':'An empty path joins + straight to −.')+
    ' Fix that first. Never try it with a real battery!','fixShort',shortFix()];
  return [title,'Too much current rushed from + to −. Put a part in every loop. Never try it with a real battery!',
    'fixSource',battery?'New '+thing:'New supply'];
}
function notify(message){
  const t=$('#toast');
  t.textContent=message;t.classList.add('show');
  clearTimeout(timer);
  timer=setTimeout(()=>t.classList.remove('show'),2400);
}

let profiles, player=0, local=true;
const ids=['Sky','Mint','Sunny','Berry'];
function restore(){
  let saved;
  try{saved=JSON.parse(localStorage.getItem(storeKey)||'{}')||{}}catch{saved={};local=false}
  player=ids[saved.player]&&Number.isInteger(saved.player)?saved.player:0;
  sound=saved.sound!==false;
  profiles=ids.map((id,i)=>{
    const r=saved.profiles?.[i];
    return {id,build:readBench(r?.build)||bench(),
      saved:Array.isArray(r?.saved)?r.saved.map(readBench).filter(Boolean).slice(0,8):[],
      stars:Array.isArray(r?.stars)?lessons.map(m=>m.id).filter(s=>r.stars.includes(s)):[],
      bike:bikeSettings(r?.bike),bay:readBay(r?.bay)};
  });
  circuit=clone(profiles[player].build);
}
function persist(){
  if(!activeMission)profiles[player].build=clone(circuit);
  try{localStorage.setItem(storeKey,JSON.stringify({player,profiles,sound}));local=true}catch{local=false}
}
function status(){
  $('#sound').innerHTML=icon(sound?'audio':'mute');
  $('#sound').setAttribute('aria-pressed',String(sound));
  $('#sound').title=sound?'Mute sounds':'Turn on sounds';
  const stars=profiles[player].stars.length;
  $('#score').innerHTML=star+'<span>'+stars+'</span>';
  $('#score').setAttribute('aria-label',stars+' challenge stars');
}
function audio(){playCircuit(circuit,result,sound&&scene==='bench'&&!document.hidden)}
function dialogBox(title,content,cls=''){
  stopPip();pushUp();
  if(scene==='bay')stopBay();
  if(scene==='bike')pauseBike('reading');
  dialog.className=cls;
  dialog.innerHTML=`<div class="modal-top"><h2 id="dialog-title">${title}</h2><button data-action="dismiss" aria-label="Close" class="round">${icon('close')}</button></div>`+content;
  if(!dialog.open)dialog.showModal();
  else dialog.querySelector('button').focus();
  dialog.scrollTop=0;
}
const closeDialog=()=>{if(dialog.open)dialog.close()};
function checkpoint(){
  history.push(clone(circuit));if(history.length>50)history.shift();future=[];
}
function changed(full=true){
  stopPip();clearPress();
  if(activeMission?.signal&&!activeMission.complete)Object.assign(activeMission,{count:0,note:''});
  selectedPin=null;
  if(full||circuit.power||!circuit.loads[spinning?.index]?.on)stopSpin();
  if(full||!circuit.power||!circuit.loads[grip?.index]?.on)stopGrip();
  if(full)resetInspector();
  render(full);persist();audio();
  if(!activeMission&&!starterFan())fanTrials.clear();
  if(activeMission)checkMission();
}
function edit(change,full=true){
  checkpoint();change();changed(full);
}
function undo(redo=false){
  const stack=redo?future:history;
  if(!stack.length)return;
  (redo?history:future).push(clone(circuit));
  circuit=stack.pop();changed();
}
function setVoltage(v,snapshot=true){
  v=clamp(Math.round(v),0,48);
  if(circuit.battery||circuit.voltage===v)return;
  if(snapshot)checkpoint();
  circuit.voltage=v;changed(false);
  if(sound){tickSound();buzz(4)}
  if(dialog.open&&$('#set-volts'))updateVoltagePanel();
}
// The same two buttons turn the dial or move one battery.
function stepPower(by,snapshot=true){
  if(circuit.blown){fixSource();return}
  const {battery}=circuit;
  if(battery)usePack(battery.kind,battery.count+by,snapshot);
  else setVoltage(circuit.voltage+by,snapshot);
}
function usePack(kind,count,snapshot=true){
  count=clamp(count,0,MAX_CELLS);
  if(circuit.battery?.kind===kind&&circuit.battery.count===count)return false;
  if(snapshot)checkpoint();
  const added=!circuit.battery||circuit.battery.kind!==kind||count>circuit.battery.count;
  fitPack(circuit,kind,count);
  changed(false);
  feel(added);
  if(dialog.open&&$('#set-volts'))updateBatteryPanel();
  return true;
}
function addCell(kind,slot){
  if(circuit.blown){fixSource();return}
  const old=circuit.battery,{name}=CELLS[kind];
  if(old?.kind===kind){
    if(slot!=null)setSlot(slot,true);
    if(!usePack(kind,old.count+1))notify('The box holds three batteries.');
    return;
  }
  usePack(kind,1);
  if(old?.count)notify('One '+name+' battery in. Batteries in a row must match.');
}
function takeCell(slot){
  setSlot(slot,false);
  usePack(circuit.battery.kind,circuit.battery.count-1);
}
// The dial returns to its old mark, or lower if a new part needs that.
function useSupply(){
  if(!circuit.battery)return;
  const safe=safeVoltage(circuit);
  edit(()=>removePack(circuit,safe||48),false);
  feel(true);
  notify('DC supply set to '+voltage(circuit.voltage)+'.');
}
// What would stop this circuit from tripping or popping the light at `index`?
// Returns nothing when the present volts are fine.
function saferPower(index){
  const ok=v=>index==null?safeAt(circuit,v):repairSafeAt(circuit,index,v);
  if(ok(circuit.voltage))return null;
  const {battery}=circuit;
  if(!battery){
    const volts=index==null?safeVoltage(circuit):repairLimit(circuit,index);
    return {label:'Use '+voltage(volts),apply:()=>setVoltage(volts)};
  }
  const pack=saferPack(battery,ok);
  return {label:pack.kind===battery.kind?'Take out '+(battery.count-pack.count):'Use '+packName(pack),
    apply:()=>usePack(pack.kind,pack.count)};
}
// Drag a part's tag to change its pitch, weight or resistance. Every step is heard
// and felt, and the whole drag is one step for Undo.
function tuneTo(index,value,snapshot=true){
  const load=circuit.loads[index],{field}=tunable[load.kind];
  if(value===load[field])return false;
  if(snapshot)checkpoint();
  load[field]=value;changed(false);
  if(sound){if(!result.parts[index].running||load.kind!=='speaker')tickSound();buzz(6)}
  return true;
}
function setHoist(index,target){
  const load=circuit.loads[index];
  if(load?.kind!=='lift'||load.target===target)return;
  edit(()=>{load.target=target},false);
  feel(target>load.height);
}
// One tap picks the kind and the number. Each row shows how the volts add up.
function chooseBatteries(){
  dialogBox('Choose batteries',`<div class="voltage-panel battery-panel">
    <output id="set-volts"></output>
    ${Object.entries(CELLS).map(([kind,{name,volts}])=>`<div class="battery-row" role="group" aria-label="${name} batteries">
      <span>${cellArt(kind)}</span><strong>${name}<small>${/V$/.test(name)?'':volts+' V '}each</small></strong>
      <div class="choices">${[1,2,3].map(count=>`<button data-action="pack" data-cell="${kind}" data-count="${count}" aria-label="${packLabel({kind,count})}, ${packVolts({kind,count})} V">${count}<small>${packVolts({kind,count})} V</small></button>`).join('')}</div></div>`).join('')}
    <p id="voltage-status"></p>
    <div class="button-row"><button class="secondary" data-action="dcSupply">DC supply</button><button class="primary" data-action="dismiss">Done ${icon('check')}</button></div>
    </div>`);
  updateBatteryPanel();
}
function updateBatteryPanel(){
  const {battery}=circuit;
  $('#set-volts').textContent=voltage(circuit.voltage);
  $$('[data-count][data-cell]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.cell===battery?.kind&&Number(b.dataset.count)===battery.count));
  const safer=circuit.loads.length&&!result.short?saferPower():null;
  const time=battery&&runningTime(battery.kind,result.current);
  $('#voltage-status').textContent=result.short?'There is a short circuit. Change the wires.':
    !battery?'Pick a battery to use instead of the DC supply.':
    circuit.loads.some(p=>p.burntAt)?'A part burned out. Close this box and tap Replace.':
    safer?'That is too much push for this circuit. Try fewer volts.':
    time?'New batteries could run this circuit for about '+time+'.':
    'AA and AAA have the same volts. An AA is bigger and lasts longer.';
  $('#voltage-status').classList.toggle('alert',!!safer);
}
function chooseVoltage(){
  if(circuit.blown){fixSource();return}
  if(circuit.battery){chooseBatteries();return}
  dialogBox('Set the voltage',`<div class="voltage-panel">
    <output id="set-volts" for="voltage-range"></output>
    <input class="range" aria-label="Set voltage" type="range" id="voltage-range" min="0" max="48" step="1" value="${circuit.voltage}">
    <div class="limits"><span>0 V</span><span>24 V</span><span>48 V</span></div>
    <div class="choices volts">${[0,3,6,9,12,18,24,36,48].map(v=>`<button data-action="preset" data-v="${v}">${v} V</button>`).join('')}</div>
    <p id="voltage-status"></p>${activeMission?'':'<button class="secondary wide" data-action="batteries">Use batteries instead</button>'}
    <button class="primary wide" data-action="dismiss">Done ${icon('check')}</button>
    </div>`);
  updateVoltagePanel();
}
function updateVoltagePanel(){
  $('#set-volts').textContent=voltage(circuit.voltage);
  $('#voltage-range').value=circuit.voltage;
  $$('[data-v]').forEach(b=>b.setAttribute('aria-pressed',Number(b.dataset.v)===circuit.voltage));
  const broken=circuit.loads.findIndex(p=>p.burntAt);
  const safe=broken<0?safeVoltage(circuit):repairLimit(circuit,broken);
  $('#voltage-status').textContent=result.short?'There is a short circuit. Change the wires.':
    !safe&&circuit.loads.some(p=>p.kind==='push')?'Pressing the button would cause a short. Put a part in series with it.':
    broken>=0?'Set the supply to '+voltage(safe)+' or less, then tap Replace on the broken part.':
    !circuit.power?'Turn on the supply to use this setting.':
    !circuit.loads.length?'Pick a part to start a circuit.':
    safe<48?'This circuit can take up to '+voltage(safe)+'.':'You can try the whole range.';
  $('#voltage-status').classList.toggle('alert',circuit.voltage>safe);
}
function repairVoltage(i){
  if(!circuit.loads[i]?.burntAt)return;
  saferPower(i)?.apply();
  if(dialog.open)repairPrompt(i);
}
function repairPrompt(i){
  const p=circuit.loads[i],spec=PARTS[p.kind];
  const high=saferPower(i),{battery}=circuit;
  const name=p.kind==='led'?'LED':['bulb','lamp'].includes(p.kind)?'bulb':spec.name.toLowerCase();
  const why=p.kind==='led'?'The LED got too hot and stopped working.':
    name==='bulb'?'The tiny wire inside got too hot and broke.':
    canSpin(p.kind)||p.kind==='lift'?'The thin wire wound inside its motor got too hot and melted.':
    'The thin wires inside got too hot and melted.';
  dialogBox(high?(battery?'Use fewer volts':'Turn down the voltage'):'Fit a new '+name,`
    <div class="repair-parts">${illustration(p.kind,'old',true,true,true)}
      ${icon('next',32)}${illustration(p.kind,'new',true)}</div>
    <p>This <b>${voltage(spec.volts)} ${name}</b> got <b>${failureVolts(p)}</b>.
    ${why} The gap stops current, so it now uses 0 W.</p>
    <p>${high?'Lower the '+(battery?'volts':'supply')+' to protect the new '+name+'.':(battery?'The batteries give ':'The supply is set to ')+voltage(circuit.voltage)+'. Your wires can stay in place.'}</p>
    <button class="primary wide" data-action="${high?'repairVoltage':'replace'}" data-i="${i}">
      ${icon(high?'bolt':'reset',20)} ${high?(battery?high.label:high.label.replace('Use','Set to')):'Replace '+name}
    </button>`);
}
function replacePart(i){
  const p=circuit.loads[i];
  if(!p?.burntAt)return;
  if(saferPower(i)){repairPrompt(i);return}
  closeDialog();
  // Replacement is a fresh physical part. Do not keep a pre-replacement
  // snapshot that could bring the burnt one back with Undo.
  circuit.loads[i]=renew(p);
  history=[];future=[];
  changed();
  showReplacement(i);
  feel(true);
}
// Cut the path that joins + straight to −.
function fixShort(){
  closeDialog();
  if(circuit.wiring==='wire'){
    resetInspector();edit(()=>removeLead(circuit,circuit.wires.length-1),false);
  }else if(circuit.loads.every(p=>isSwitch(p.kind)))openSwitch();
  else changeMode('series');
}
// A new source would go the same way, so the short has to go first.
function fixSource(){
  if(!circuit.blown)return;
  const {battery}=circuit,thing=sourceThing();
  if(result.short){
    dialogBox(battery?'Why did the '+thing+' burst?':'Why did the supply blow up?',`
      <p>+ and − are joined with no part in between. That is a <b>short circuit</b>. A huge current rushed through and everything got far too hot.</p>
      <p>Open that path first. Then you can fit ${battery?'new batteries':'a new supply'}.</p>
      <p class="safety">Real batteries can burn you or catch fire. Never join their two ends.</p>
      <button class="primary wide" data-action="fixShort">${icon('wire',20)} ${shortFix()}</button>`);
    return;
  }
  closeDialog();
  delete circuit.blown;
  circuit.power=true;
  // Undo must not bring the burst one back.
  history=[];future=[];
  changed(false);
  feel(true);
  notify(battery?'Fresh '+thing+' in. Power on!':'New supply fitted. Power on!');
}
// A switch on its own is a bare wire between + and −. Leave it open, so that
// closing it is the child's own choice.
function openLoneSwitches(){
  if(circuit.wiring!=='wire'&&circuit.loads.length&&circuit.loads.every(p=>isSwitch(p.kind)))
    circuit.loads.forEach(p=>{p.on=false});
}
function insert(kind,slot){
  const broken=slot??circuit.loads.findIndex(p=>p.kind===kind&&p.burntAt);
  if(circuit.loads[broken]?.burntAt&&circuit.loads[broken].kind===kind){
    replacePart(broken);return;
  }
  if(slot==null&&circuit.loads.length>=MAX_PARTS){
    dialogBox('Which part should we swap?',`<p>There’s room for four parts. Choose one to replace with the ${PARTS[kind].name.toLowerCase()}.</p>
      <div class="swap">${circuit.loads.map((p,i)=>`<button class="secondary" data-action="swap" data-i="${i}" data-kind="${kind}">${illustration(p.kind,'swap-'+i,true,p.on,!!p.burntAt)}${i+1}. ${PARTS[p.kind].name}</button>`).join('')}</div>`);
    return;
  }
  edit(()=>{
    if(slot==null)circuit.loads.push(part(kind));
    else circuit.loads[slot]=part(kind);
    if(isSwitch(kind)&&circuit.wiring==='parallel'){
      circuit.wiring='series';
      notify('The '+PARTS[kind].name.toLowerCase()+' goes in series to control the loop.');
    }
    openLoneSwitches();
    // Lights get the voltage the child chose, even when dropped onto a live board.
    // Nobody can turn a battery down, so those keep their volts too.
    if(['bulb','lamp','led'].includes(kind)||circuit.wiring==='wire'||circuit.battery)return;
    if(circuit.loads.length===1&&circuit.voltage>0&&!isSwitch(kind)&&kind!=='resistor'){
      circuit.voltage=PARTS[kind].volts;
    }else if(solve({...circuit,power:true}).overload>=0){
      circuit.voltage=safeVoltage(circuit);
      notify('Set to '+voltage(circuit.voltage)+' to protect the parts.');
    }
  });
  showLanding(slot??circuit.loads.length-1);
  feel(true);
}
function changeMode(mode){
  if(mode===circuit.wiring)return;
  resetInspector();edit(()=>{circuit.wiring=mode},false);
  if(mode==='wire'&&!circuit.wires.length)notify('Connect two dots to make a wire.');
}
function togglePart(i){
  const p=circuit.loads[i];
  if(p.kind==='push')return;
  if(p.burntAt){replacePart(i);return}
  edit(()=>{p.on=!p.on},false);
  feel(p.on);
}
// Turn a part around where it stands. The wires do not move.
function flipPart(i,snapshot=true){
  if(!canTurn(circuit.loads[i]?.kind))return;
  if(snapshot)checkpoint();
  clearTimeout(wiggleTimer);wireWiggle=null;
  turnPart(circuit,i);
  changed(false);
  feel(!!circuit.loads[i].flip);
}
function connect(pin){
  if(selectedPin==null||selectedPin===pin){
    selectedPin=selectedPin===pin?null:pin;
    guide();redrawCircuit();return;
  }
  const start=selectedPin;
  if(hasWire(circuit,start,pin)){notify('That wire is already connected.');selectedPin=null;render(false);return}
  if(circuit.wires.length>=16){notify('Take a wire off first.');return}
  edit(()=>{circuit.wires.push([start,pin])},false);
  feel(true);
}
function focusPin(i){$('[data-pin="'+i+'"]')?.focus({preventScroll:true})}

function supplyReadings(){
  return partReadings({volts:result.voltage,amps:result.current,watts:result.power});
}
function details(i){
  const p=circuit.loads[i], spec=PARTS[p.kind];
  const speaker=p.kind==='speaker'?`<div class="adjust"><label for="pitch">Pitch <output id="hz">${p.pitch||440} Hz</output></label>
    <input type="range" id="pitch" class="range" min="110" max="880" step="5" data-i="${i}" value="${p.pitch||440}">
    <div class="choices">${['sine','triangle','square'].map((wave,j)=>`<button data-action="wave" data-i="${i}" data-wave="${wave}" aria-pressed="${(p.wave||'sine')===wave}">${['Soft','Bright','Buzz'][j]}</button>`).join('')}</div></div>`:'';
  const ohms=p.kind==='resistor'?`<div class="adjust">Resistance<div class="choices">${[6,12,24,48,96,192].map(v=>`<button data-action="ohms" data-i="${i}" data-r="${v}" aria-pressed="${resistance(p)===v}">${v} Ω</button>`).join('')}</div></div>`:'';
  const crane=p.kind==='lift'?`<div class="adjust">Weight<div class="choices">${weights.map(kg=>
    `<button data-action="weight" data-i="${i}" data-kg="${kg}" aria-pressed="${kg===p.kg}">${kg} kg</button>`).join('')}</div></div>
    <div class="adjust">Send the weight to<div class="choices">${marks.map(height=>
    `<button data-action="height" data-i="${i}" data-height="${height}" aria-pressed="${height===p.target}">${height} cm</button>`).join('')}</div></div>`:'';
  dialogBox(spec.name,`
    <div class="explain">
      ${illustration(p.kind,'about',true,p.on)}
      <div><b class="tag">${spec.type==='switch'?'Switch':voltage(spec.volts)+' rating'}</b><p>${spec.fact}</p></div>
    </div>
    <div id="live-part" data-index="${i}"></div>
    ${speaker}${ohms}${crane}
    ${p.kind==='push'?`<div class="adjust">Send one press
      <div class="choices pulse-length">${['Short','Long'].map(word=>`<button data-action="pulse" data-i="${i}" data-value="${word.toLowerCase()}">${word}</button>`).join('')}</div></div>
      <p class="small">Or focus the red button and use S or L. Drag the metal base to move it.</p>`:''}
    ${canTurn(p.kind)?`<button class="secondary wide" data-action="turn" data-i="${i}">${icon('turn',19)} Turn it around</button>`:''}
    <div class="button-row">
      <button class="danger" data-action="remove" data-i="${i}">${icon('trash',18)} Remove</button>
      ${p.kind==='push'?'<button class="primary" data-action="dismiss">Done</button>':`<button class="primary" data-action="toggle" data-i="${i}">${icon('power',19)} ${p.on?'Turn off':'Turn on'}</button>`}
    </div>`);
  updatePartDetails();
}
function updatePartDetails(){
  const live=$('#live-part');
  const i=Number(live.dataset.index),p=circuit.loads[i],r=result.parts[i],spec=PARTS[p.kind];
  const rotor=spec.rpm?`<div class="reading">${icon('reset')} ${r.rpm?Math.abs(r.rpm)+' rpm · '+(r.rpm<0?'Reverse':'Forward'):'Stopped'}</div>`:'';
  const note=r.over?'Too much voltage. The '+(circuit.battery?'battery box':'supply')+' cut the power.':r.reversed?'Turn it around. This part only works one way.':
    parked(p)?'Brake on at '+p.height+' cm. The switch is open.':
    r.cmPerSecond?'Moving to '+p.target+' cm':
    !p.on?'The open switch stops current.':r.running?'Working':r.amps?'Needs more voltage to start.':'No current';
  const [volts,amps,watts]=partReadings(r);
  live.innerHTML=`<div class="part-readings"><span>Voltage<b>${volts}</b></span><span>Current<b>${amps}</b></span><span>Power<b>${watts}</b></span></div>
    <div class="reading-row"><span>${note}</span>${rotor}</div>`;
}
function meterInfo(i=0){
  const info=[
    ['Voltage','Volts (V) tell us how hard the supply or batteries push charge. A poor connection can use up some of the voltage before it reaches a part.'],
    ['Current','Amps (A) tell us how much charge flows each second. Try a loose connection. When the two ends lose contact, the current through that wire falls to zero.'],
    ['Power','Watts (W) tell us how fast a part uses energy. Multiply its volts by its amps to find watts. A loose wire can turn some power into heat.']
  ];
  dialogBox(info[i][0],`<p>${info[i][1]}</p><table>
    <thead><tr><th>Part</th><th>Volts</th><th>Amps</th><th>Watts</th></tr></thead>
    <tbody id="meter-data" data-meter="${i}"></tbody></table>
    <p class="small">Readings are rounded. A gap can have voltage across it even when no current flows.</p>
    <button class="secondary wide" data-action="probes">${icon('energy')} Use test probes</button>
    <button class="primary wide" data-action="dismiss">Back to my circuit</button>`);
  updateMeterTable();
}
function updateMeterTable(){
  const table=$('#meter-data');
  const i=Number(table.dataset.meter);
  const rows=circuit.loads.map((p,j)=>[PARTS[p.kind].name,...partReadings(result.parts[j])]);
  for(const w of result.leads)if(w.cable||fault(w)&&!findingBreak())rows.push(['Wire '+(w.index+1)+' · '+wireTitle(circuit,w),...partReadings(w)]);
  rows.push([sourceName(circuit),...supplyReadings()]);
  table.innerHTML=rows.map(row=>'<tr>'+row.map((x,j)=>`<td class="${i+1===j?'highlight':''}">${x}</td>`).join('')+'</tr>').join('');
}

let drawnWidth,drawnHeight;
function redrawCircuit(resize=false){
  const stage=$('#stage'),width=stage.clientWidth,height=stage.clientHeight;
  // A resize notification can arrive after we've just drawn this size.
  // Keep the original tap targets, including any focused terminal.
  if(!width||resize&&width===drawnWidth&&height===drawnHeight)return;
  drawnWidth=width;drawnHeight=height;
  drawCircuit(circuit,result,selectedPin,selectedWire,findingBreak());
  drawProbes(probes);
}
function useProbes(){
  closeDialog();resetInspector();
  selectedPin=null;
  probes=newMeter(activeMission?.meter);
  render(false);
  keepExperimentVisible();
}
function probeAction(pin){
  if(!probes)return;
  probes.pins[probes.next]=pin;probes.next=1-probes.next;
  render(false);
  if(activeMission)checkMission();
}
function testWire(index){
  const wire=result.leads[index];
  if(!wire)return;
  if(!probes)useProbes();
  probes.pins=[wire.a,wire.b];probes.next=0;
  render(false);
  if(activeMission)checkMission();
}
function inspectWire(index){
  if(!result.leads[index]){
    if(!circuit.loads.length)notify('Pick a part to start your circuit.');
    else wireHelp();
    return;
  }
  closeDialog();
  probes=null;selectedPin=null;selectedWire=index;
  render(false);
  keepExperimentVisible();
}
// On short screens, put the button game's existing clue directly above
// the parts. Keep the same live region and buttons through rotations.
const shortScreen=matchMedia('(max-width:920px) and (max-height:620px)');
function moveChallengeGuide(){
  const raised=shortScreen.matches&&!probes&&selectedWire===null&&(activeMission?.signal||activeMission?.catchZone);
  const guide=$('#guide'),parent=$(raised?'.desk':'.bench-controls');
  if(guide.parentElement===parent)return;
  parent.insertBefore(guide,raised?$('#stage'):null);
}
function keepExperimentVisible(){
  const raised=$('.desk>#guide');
  const stage=$('#stage').getBoundingClientRect();
  if(raised){
    const clue=raised.getBoundingClientRect();
    if(stage.bottom>innerHeight-6||clue.top<0)
      window.scrollBy({top:Math.min(clue.top,stage.bottom-innerHeight+6),behavior:'instant'});
    return;
  }
  const panel=$(activeMission?'#guide':probes?'#probe-panel':'#wire-panel').getBoundingClientRect();
  if(panel.bottom>innerHeight-6||stage.top<0)
    window.scrollBy({top:Math.min(panel.bottom-innerHeight+6,stage.top+(activeMission?20:8)),behavior:'instant'});
}
function changeLead(changes){
  const w=result.leads[selectedWire];
  if(!w)return;
  clearTimeout(wiggleTimer);wireWiggle=null;
  edit(()=>setLead(circuit,selectedWire,changes),false);
  feel(changes.contact!=='open');
}
function wiggle(){
  const w=result.leads[selectedWire];
  if(!w)return;
  if(w.config.broken){changeLead({broken:false,contact:'tight'});return}
  if(w.contact!=='loose'){
    changeLead({contact:w.contact==='open'?'tight':'loose'});return;
  }
  clearTimeout(wiggleTimer);
  wireWiggle={key:w.key,open:!w.open};
  render(false,true);audio();
  feel(!wireWiggle.open);
  wiggleTimer=setTimeout(()=>{
    wireWiggle=null;
    if(scene==='bench'){render(false,true);audio()}
  },820);
}
function cableOptions(){
  const w=result.leads[selectedWire];
  if(!w)return;
  cableDraft={metal:'patch',area:.2,length:10,...w.config};
  dialogBox('Choose a cable',cableContent(circuit,w));
  showCableDraft(cableDraft);
}
function wireList(){
  dialogBox('My wires',wireListContent(circuit,result));
}
function wireHelp(){
  dialogBox('Make a loop',`<div class="explain">${illustration('lamp','how',true)}<p>Start with a big bulb. The two wires give the current a way out and a way back.</p></div>
    <ol><li>Tap the supply’s red +, then the bulb’s red dot.</li>
    <li>Tap the bulb’s black dot, then the supply’s black −.</li>
    <li>Turn on the power at 12 V. Watch it glow!</li></ol>
    <p class="small">You can also drag between two dots. Tap a wire to inspect it.</p>
    <button class="primary wide" data-action="wireStart">Try with one bulb</button>`);
}

function myBuilds(){
  const saved=profiles[player].saved;
  dialogBox('My builds',`<p>${local?'Keep up to eight circuits in this browser.':'Saving is blocked in this browser. Builds will last until this tab closes.'}</p>
    <button class="primary wide" data-action="saveNew" ${saved.length>=8||!circuit.loads.length?'disabled':''}>${icon('save')} Save this circuit</button>
    <div class="list builds">${saved.map((build,i)=>`<div>
      <button data-action="load" data-i="${i}"><span class="mini-parts">${build.loads.map((p,j)=>illustration(p.kind,'saved-'+i+'-'+j,true,p.on,!!p.burntAt)).join('')}</span>
      <span>Build ${i+1}<small>${build.battery?packName(build.battery)+' · ':''}${voltage(build.voltage)} · ${build.wiring==='wire'?'Hand wired':build.wiring}</small></span>${icon('next',17)}</button>
      <button data-action="askDelete" data-i="${i}" aria-label="Remove build ${i+1}">${icon('trash',18)}</button></div>`).join('')}</div>
    <button class="secondary wide" data-action="starter">${icon('reset')} Load the starter circuit</button>`);
}
function help(){
  dialogBox('How to play',`<div class="explain">${buddy()}<p>Hi, I’m Sparky! You can start with a circuit or build your own.</p></div>
    <ul class="steps">
    <li>${icon('plus')}<span><b>Pick a part.</b> Tap + Parts to see all ${Object.keys(PARTS).length} parts. Tap a part to add it or drag it onto the desk. You can use four at once.</span></li>
    <li>${icon('bolt')}<span><b>Change the voltage.</b> Turn the dial, tap + and −, or tap the big number for the slider.</span></li>
    <li>${icon('energy')}<span><b>Use batteries.</b> Drag one from the top of the supply into the box. Fit up to three of a kind and their volts add up. Pull one out to take it away. Tap <b>DC dial</b> to go back.</span></li>
    <li>${icon('reset')}<span><b>POP! FZZT!</b> Lights, motors, speakers and cranes burn out above their limit. Turn down the voltage and tap <b>Replace</b> to fit a new one.</span></li>
    <li>${icon('bolt')}<span><b>BANG!</b> Join + straight to − and the batteries burst or the supply blows up. Take that wire away, then tap <b>New cells</b> or <b>New supply</b>.</span></li>
    <li>${icon('power')}<span><b>Tap a part</b> to turn it on or off. Tap its name to change a setting, or drag the tag on a speaker or resistor. Drag it onto another part to swap them, or off the desk to put it away.</span></li>
    <li>${icon('hand')}<span><b>Hold a button.</b> Put Button in series with a bulb. Press its red cap to light the bulb. Let go to switch it off. Tap its name for a short or long press.</span></li>
    <li>${icon('turn')}<span><b>Turn a part around.</b> Drag its round arrows sideways, or tap them. A motor spins the other way. An LED only works one way.</span></li>
    <li>${icon('reset')}<span><b>Make your own power.</b> Turn the supply off. Put a finger on the ring around a fan or motor and go round and round.</span></li>
    <li>${icon('hand')}<span><b>Hold it still.</b> Press a spinning fan or motor and keep holding, or hold its hand button. It slows down and the amps go up.</span></li>
    <li>${icon('tune')}<span><b>Drive a crane.</b> Drag the weight up or down to pick a stop. Tap it for the top or bottom. Drag the kg tag to change the load. Tap Crane for all five stops.</span></li>
    <li>${icon('energy')}<span><b>Read the numbers</b> under each part. V means volts, A means amps and W means watts. Multiply volts by amps to find watts.</span></li>
    <li>${icon('parallel')}<span><b>Parallel</b> gives each part its own path. With good wires, the volts match. <b>Series</b> makes a single loop. The amps match all the way around.</span></li>
    <li>${icon('wire')}<span><b>Wire it</b> lets you join two dots. Pull the end of a wire onto another dot to move it, or away to take it off.</span></li>
    <li>${icon('tune')}<span><b>Check wires.</b> Pull a wire to unplug it. Pull it again to plug it in. Tap a wire to look closer. In the picture, pull it left to loosen it or push it right to tighten. Try Cable to change the length and thickness.</span></li>
    <li>${icon('energy')}<span><b>Test probes.</b> Tap Probes. Drag the red and black tips onto two dots, or tap a wire. Read volts with the power on. Switch it off before checking resistance.</span></li>
    <li>${icon('bike')}<span><b>Bike Lab</b> lets you turn the pedals by hand. Drag the motor kit onto the bike. Lift the orange lever to speed up or lower it to coast. Pull the road up to make a hill. Hold the front wheel to brake.</span></li>
    <li>${icon('book')}<span><b>Story Labs</b> has nine machines. Help Sparky bring Pip home and light a lantern for each lab. Grab the marked parts in each picture, or use the buttons. You can change them while a machine runs.</span></li>
    </ul><p class="safety">Play on the screen. Never connect real wires to a wall socket or a battery by yourself. Ask a grown-up for help.</p>
    <div class="button-row"><button class="secondary" data-action="profiles">Players</button><button class="primary" data-action="dismiss">Got it!</button></div>`);
}
function players(){
  dialogBox('Choose a player',`<p>Each player keeps a workbench, bike, story and stars on this device.</p><div class="profiles">${profiles.map((profile,i)=>`<button data-action="player" data-i="${i}" aria-pressed="${player===i}">${buddy()}<strong>${profile.id}</strong><span>${star} ${profile.stars.length}</span></button>`).join('')}</div>`);
}

function switchScene(next,labId){
  stopPip();cancelPress();clearPress();
  stopSpin();stopGrip();
  $('#toast').classList.remove('show');
  partsBox(false);
  if(activeMission)exitMission();
  if(scene==='bike')bikeStop();
  if(scene==='bay')stopBay();
  const hash=location.hash.slice(1);
  if(next==='bay'){
    const target=isLab(labId)?'story/'+labId:'story';
    if(hash!==target){
      if(hash.startsWith('story/')&&!isLab(hash.slice(6)))window.history.replaceState(null,'','#'+target);
      else window.history.pushState(null,'','#'+target);
    }
  }else if(hash==='story'||hash.startsWith('story/')||(hash==='bike'||hash==='challenges')&&hash!==next){
    window.history.replaceState(null,'',location.pathname+location.search);
  }
  resetInspector();scene=next;scheduleSimulation();
  for(const id of ['bench','bike','challenges','bay'])$('#'+id).hidden=scene!==id;
  for(const nav of $$('nav button')){
    if(nav.dataset.action===next)nav.setAttribute('aria-current','page');
    else nav.removeAttribute('aria-current');
  }
  closeDialog();
  if(scene==='bench')render();
  if(scene==='bike')bikeLab();
  if(scene==='challenges')challenges();
  if(scene==='bay')bayLab(labId);
  status();audio();
  window.scrollTo({top:0,behavior:'instant'});
}

function dispatch(btn,event){
  const {action,kind,mode,id}=btn.dataset;
  const i=Number(btn.dataset.i);
  const profile=profiles[player];
  if(action==='bayLab'){switchScene('bay',id);return}
  if(action==='bench'||action==='challenges'||action==='bike'||action==='bay'){
    event.preventDefault();switchScene(action);return;
  }
  switch(action){
    case 'profiles':players();break;
    case 'player':
      if(scene==='bike')bikeStop();
      if(activeMission)exitMission();
      player=i;persistPlayer();break;
    case 'mode':{
      const follow=event.detail===0&&btn.classList.contains('try-mode');
      changeMode(mode);
      if(follow)$('#stage.try-hold .holder')?.focus();
      break;
    }
    case 'parts':partsBox($('#toolbox').hidden);break;
    case 'closeParts':partsBox(false);break;
    case 'add':partsBox(false);insert(kind);break;
    case 'pip':askPip();break;
    case 'replace':
      replacePart(i);
      if(event.detail===0&&!dialog.open)$('.item[data-i="'+i+'"]')?.focus({preventScroll:true});
      break;
    case 'repairVoltage':repairVoltage(i);break;
    case 'fixShort':
      fixShort();
      if(event.detail===0)$('.fix-source')?.focus({preventScroll:true});
      break;
    case 'fixSource':
      fixSource();
      if(event.detail===0&&!dialog.open)$('#power').focus({preventScroll:true});
      break;
    case 'swap':closeDialog();insert(kind,i);break;
    case 'remove':
      closeDialog();edit(()=>{removePart(circuit,i);openLoneSwitches()});break;
    case 'pulse':
      closeDialog();
      $('.plunger[data-i="'+i+'"]')?.focus();
      pushDown(i,btn.dataset.value);break;
    case 'press':
      // A click from assistive technology has no pointerdown or keydown.
      if(event.detail===0)pushDown(i,'short');
      break;
    case 'toggle':
      closeDialog();togglePart(i);
      if(event.detail===0)$('.item[data-i="'+i+'"]')?.focus();
      break;
    case 'power':
      if(circuit.blown){fixSource();break}
      edit(()=>{circuit.power=!circuit.power},false);
      feel(circuit.power);
      break;
    case 'spin':{
      const spin=startSpin(i);
      if(spin){spin.rate=FLICK;feel(true)}
      break;
    }
    // Reached without a finger or a key, such as from a screen reader.
    case 'holdStill':
      if(grip?.held)letSpin(event.detail===0);else holdBack(i);
      break;
    case 'turn':
      closeDialog();
      flipPart(i);
      settleTwist(i,180);
      break;
    case 'moveWeight':{
      const lift=circuit.loads[i],zone=activeMission?.catchZone;
      if(zone&&activeMission.complete&&!result.parts[i].amps){
        const next=nextCatch(lift,zone);
        activeMission=craneCatch(next);
        edit(()=>{lift.target=next.low>lift.height?100:0});
        if(event.detail===0)$('.hoist[data-i="'+i+'"]')?.focus({preventScroll:true});
      }else{
        const down=zone&&turnBack(lift,zone)?lift.height>zone.high:lift.target===100;
        setHoist(i,down?0:100);
      }
      break;
    }
    case 'height':
      closeDialog();
      setHoist(i,Number(btn.dataset.height));
      break;
    case 'weight':
      tuneTo(i,Number(btn.dataset.kg));
      $$('dialog [data-kg]').forEach(b=>b.setAttribute('aria-pressed',b===btn));
      break;
    case 'sound':
      sound=!sound;status();audio();persist();
      feel(true);
      if(scene==='bench')guide();
      break;
    case 'clear':
      edit(()=>{circuit.loads=[];circuit.wires=[];circuit.leads={}});break;
    case 'undo':case 'redo':undo(action==='redo');break;
    case 'starter':closeDialog();edit(()=>{circuit=bench()});break;
    case 'wireStart':closeDialog();edit(()=>{circuit=bench(['lamp'],12,'wire')});break;
    case 'details':
      if(circuit.loads[i].burntAt)repairPrompt(i);
      else details(i);
      break;
    case 'wave':
      edit(()=>{circuit.loads[i].wave=btn.dataset.wave},false);
      $$('[data-wave]').forEach(b=>b.setAttribute('aria-pressed',b===btn));break;
    case 'ohms':
      edit(()=>{circuit.loads[i].ohms=Number(btn.dataset.r)},false);
      if(dialog.open)details(i);break;
    case 'lower':case 'raise':stepPower(action==='raise'?1:-1);break;
    case 'addCell':addCell(btn.dataset.cell,btn.dataset.slot);break;
    case 'takeCell':takeCell(Number(btn.dataset.slot));break;
    case 'pack':if(circuit.blown)fixSource();else usePack(btn.dataset.cell,Number(btn.dataset.count));break;
    case 'batteries':chooseBatteries();break;
    case 'dcSupply':
      closeDialog();useSupply();
      if(event.detail===0)$('#dial').focus({preventScroll:true});
      break;
    case 'voltage':chooseVoltage();break;
    case 'preset':setVoltage(Number(btn.dataset.v));break;
    case 'pin':{
      const pin=Number(btn.dataset.pin);
      connect(pin);
      if(event.detail===0)focusPin(pin);break;
    }
    case 'cancelWire':selectedPin=null;render(false);break;
    case 'probes':useProbes();break;
    case 'testPin':
      probeAction(Number(btn.dataset.testPin));
      if(event.detail===0)$('[data-test-pin="'+btn.dataset.testPin+'"]')?.focus({preventScroll:true});
      break;
    case 'probeTip':probes.next=i;showProbes(circuit,probes);break;
    case 'swapProbes':probes.pins.reverse();render(false);if(activeMission)checkMission();break;
    case 'testMode':
      probes.mode=btn.dataset.value;render(false);
      if(activeMission)checkMission();break;
    case 'closeProbes':resetInspector();render(false);$('.open-meter').focus({preventScroll:true});break;
    case 'wireTools':
      if(findingBreak()){useProbes();notify('Tap each wire to test it with the meter.')}
      else if(selectedWire!==null){resetInspector();render(false)}
      else inspectWire(result.leads.find(fault)?.index??0);
      break;
    case 'looseDemo':startMission('loose-wire');break;
    case 'inspectWire':
      if((probes||findingBreak())&&btn.classList.contains('wire-hit'))testWire(Number(btn.dataset.wire));
      else if(findingBreak())useProbes();
      else inspectWire(Number(btn.dataset.wire));
      break;
    case 'closeWire':
      resetInspector();render(false);$('#wire-tools').focus({preventScroll:true});break;
    case 'prevWire':case 'nextWire':{
      const n=result.leads.length;
      inspectWire((selectedWire+n+(action==='nextWire'?1:-1))%n);break;
    }
    case 'contact':
      if(result.leads[selectedWire]?.contact!==btn.dataset.contact)changeLead({contact:btn.dataset.contact});
      break;
    case 'clamp':wiggle();break;
    case 'newLead':changeLead({broken:false,contact:'tight'});break;
    case 'cableOptions':cableOptions();break;
    case 'cableChoice':{
      const {field,value}=btn.dataset;
      cableDraft[field]=field==='metal'?value:Number(value);
      showCableDraft(cableDraft);break;
    }
    case 'applyCable':
      closeDialog();changeLead({...cableDraft,broken:false,contact:'tight'});break;
    case 'cutCable':
      closeDialog();changeLead({broken:true,contact:'tight'});break;
    case 'unwire':
      resetInspector();edit(()=>removeLead(circuit,Number(btn.dataset.wire)),false);
      if(dialog.open){
        if(circuit.wires.length)wireList();else closeDialog();
      }
      break;
    case 'clearWires':closeDialog();resetInspector();edit(()=>{while(circuit.wires.length)removeLead(circuit,0)},false);break;
    case 'seriesFix':
      if(circuit.loads.every(p=>isSwitch(p.kind)))openSwitch();
      else changeMode('series');break;
    case 'closeLoop':togglePart(circuit.loads.findIndex(p=>!p.on&&p.kind!=='push'));break;
    case 'meter':meterInfo(i||0);break;
    case 'tip':tipIndex=(tipIndex+1)%hints.length;guide();break;
    case 'help':help();break;
    case 'wireList':wireList();break;
    case 'wireHelp':wireHelp();break;
    case 'dismiss':
      closeDialog();
      if(btn.dataset.show==='step'&&activeMission){
        const target=!activeMission.bike&&circuit.blown?'.fix-source':
          !activeMission.bike&&circuit.loads.some(p=>p.burntAt)?'.caption.repair':
          activeMission.show?.(circuit,result,activeMission.kit,activeMission.found);
        pointAt(target);
        if(event.detail===0&&target&&(activeMission.signal||activeMission.catchZone))$(target)?.focus({preventScroll:true});
      }
      if(btn.dataset.show==='grips'){
        const grips=$('.bay-grips');
        grips?.classList.remove('show');void grips?.offsetWidth;grips?.classList.add('show');
      }
      break;
    case 'save':myBuilds();break;
    case 'saveNew':
      if(profile.saved.length<8&&circuit.loads.length){
        profile.saved.push(clone(circuit));persist();closeDialog();
        notify(local?'Circuit saved to My builds.':'Saved for this tab only.');
      }break;
    case 'load':closeDialog();edit(()=>{circuit=clone(profile.saved[i])});break;
    case 'askDelete':
      dialogBox('Remove build '+(i+1)+'?',`<p>You’ll have ${profile.saved.length-1} saved builds left. Your workbench will stay the same.</p>
        <div class="button-row"><button class="secondary" data-action="save">Keep it</button><button data-action="delete" data-i="${i}" class="danger">Remove</button></div>`);break;
    case 'delete':profile.saved.splice(i,1);persist();myBuilds();break;
    case 'mission':startMission(id,event.detail===0);break;
    case 'leaveMission':exitMission();switchScene('challenges');break;
    case 'hint':missionHint();break;
    case 'nextMission':{
      const next=lessons[lessons.findIndex(m=>m.id===activeMission.id)+1];
      if(next)startMission(next.id,event.detail===0);else switchScene('challenges');break;
    }
    default:if(scene==='bike')bikeAction(btn);else if(scene==='bay')bayAction(btn);
  }
}
function handleClick(e){
  if(!e.target.closest("#toolbox,#parts-key"))partsBox(false);
  let btn=e.target.closest('[data-action]');
  const grip=e.target.closest('.probe-grip');
  if(grip&&probes){
    // A terminal behind the handle still takes the tap.
    btn=document.elementsFromPoint(e.clientX,e.clientY).map(el=>el.closest('[data-test-pin]')).find(Boolean);
    if(!btn&&performance.now()>=ignoreClickUntil){probes.next=Number(grip.dataset.probe);showProbes(circuit,probes);return}
  }
  if(!btn||btn.disabled)return;
  if(performance.now()<ignoreClickUntil&&e.detail>0){ignoreClickUntil=0;return}
  if(sound||btn.dataset.action==='sound')enableAudio();
  dispatch(btn,e);
}
function openSwitch(){
  const i=circuit.loads.findIndex(p=>p.kind==='toggle'&&p.on);
  if(i>=0)togglePart(i);
}
function persistPlayer(){
  circuit=clone(profiles[player].build);history=[];future=[];selectedPin=null;tipIndex=0;fanTrials.clear();
  persist();switchScene(scene);notify('Welcome, '+profiles[player].id+'!');
}
let gesture=null,ignoreClickUntil=0, holdTimer;
function pointerDown(e){
  if(e.button!==0||!e.isPrimary)return;
  if(sound)enableAudio();
  if(press||nextPulse)pushUp();
  if(scene==='bench')audio();
  ignoreClickUntil=0;
  const target=e.target.closest('#dial,.plunger,.crank,.holder,.hoist,.tuner,.turner,.probe-grip,[data-pin],[data-kind].part-tile,.nudge,.spare,.cell,.wire-cutaway,.device .item,.wire-hit');
  if(!target)return;
  const box=target.getBoundingClientRect();
  const {pin,kind,action}=target.dataset;
  const g={target,x:e.clientX,y:e.clientY,id:e.pointerId,changed:false,moved:false};
  gesture=g;
  if(target.classList.contains('wire-cutaway')){
    const w=result.leads[selectedWire];
    if(!w||w.config.broken){gesture=null;return}
    const start=w.contact==='tight'?0:w.contact==='open'?1:.5;
    Object.assign(g,{type:'contact',key:w.key,start,width:box.width});
    target.setPointerCapture(e.pointerId);
  }else if(target.id==='dial'){
    Object.assign(g,{type:'dial',cx:box.left+box.width/2,cy:box.top+box.height/2,value:circuit.voltage,turn:0});
    g.angle=Math.atan2(g.x-g.cx,g.cy-g.y);
    target.setPointerCapture(e.pointerId);
  }else if(target.matches('.crank')){
    Object.assign(g,{type:'spin',index:Number(target.dataset.i),cx:box.left+box.width/2,cy:box.top+box.height/2});
    g.angle=Math.atan2(g.y-g.cy,g.x-g.cx);
    target.setPointerCapture(e.pointerId);
  }else if(target.matches('.plunger')){
    g.type='press';
    target.setPointerCapture(e.pointerId);
    const index=Number(target.dataset.i);
    // A scroll also begins with a finger down. Normal circuits respond at
    // once. For a burnout or a short, wait for a tap or a deliberate hold.
    const test=e.pointerType==='touch'&&circuit.power&&solve(circuit,{press:index,step:simulationStep});
    const risky=test&&(test.trip||test.failures.length);
    if(risky){
      g.pending=()=>{
        g.pending=null;
        if(!g.moved&&target.isConnected&&!dialog.open)pushDown(index,'pointer',e.timeStamp);
      };
      holdTimer=setTimeout(()=>{if(gesture===g)g.pending?.()},260);
    }else pushDown(index,'pointer',e.timeStamp);
  }else if(target.matches('.holder')){
    g.type='grip';
    holdBack(Number(target.dataset.i));
    target.setPointerCapture(e.pointerId);
  }else if(target.matches('.hoist')){
    const index=Number(target.dataset.i),device=target.closest('.device'),load=circuit.loads[index];
    const travel=device.clientHeight*(loadY(0)-loadY(100))/200;
    Object.assign(g,{type:'hoist',index,device,load,from:load.height,mark:load.target,travel});
    target.setPointerCapture(e.pointerId);
  }else if(target.matches('.tuner')){
    const index=Number(target.dataset.tune);
    Object.assign(g,{type:'tune',index,step:0,value:tuneStep(circuit.loads[index],0)});
    target.setPointerCapture(e.pointerId);
  }else if(target.matches('.turner')){
    const index=Number(target.dataset.i);
    Object.assign(g,{type:'turn',index,angle:0,over:false,width:Math.max(84,target.closest('.device').clientWidth*.8)});
    target.setPointerCapture(e.pointerId);
  }else if(target.matches('.probe-grip')){
    if(!probes){gesture=null;return}
    const which=Number(target.dataset.probe);
    const dot=$('[data-test-pin="'+probes.pins[which]+'"]').getBoundingClientRect();
    // Keep the tip as far from the finger as it was when it was picked up.
    Object.assign(g,{type:'probe',which,meter:probes,snap:probes.pins[which],
      dx:dot.x+dot.width/2-g.x,dy:dot.y+dot.height/2-g.y});
  }else if(pin!=null){
    g.type='wire';g.pin=Number(pin);
    target.setPointerCapture(e.pointerId);
  }else if(kind){
    // A finger must still be able to scroll through a tall parts box.
    if(e.pointerType==='touch'&&target.closest('#toolbox.scrollable')){
      gesture=null;return;
    }
    g.type='part';g.kind=kind;
    target.setPointerCapture(e.pointerId);
  }else if(target.matches('.spare,.cell')){
    if(action!=='addCell'&&action!=='takeCell'||target.matches('.cell:not(.full)')){gesture=null;return}
    Object.assign(g,{type:'battery',cell:target.dataset.cell,slot:target.dataset.slot});
  }else if(target.matches('.item')){
    if(probes||findingBreak()){gesture=null;return}
    g.type='move';g.index=Number(target.dataset.i);
    // A long press on something that spins is a finger holding it back.
    holdTimer=setTimeout(()=>{
      if(gesture===g&&!g.moved&&holdBack(g.index))g.type='grip';
    },260);
  }else if(target.matches('.wire-hit')){
    const lead=result.leads[target.dataset.wire];
    if(probes||findingBreak()||!lead||lead.config.broken){gesture=null;return}
    Object.assign(g,{type:'pull',key:lead.key,index:lead.index,open:lead.contact==='open',anchor:fixedEnd(target,e)});
  }else{
    g.type='hold';
    target.setPointerCapture(e.pointerId);
    function step(){
      if(gesture!==g)return;
      const before=circuit.voltage;
      stepPower(action==='lower'?-1:1,!g.changed);
      if(circuit.voltage!==before)g.changed=true;
      holdTimer=setTimeout(step,120);
    }
    holdTimer=setTimeout(step,410);
  }
}
// Pick a part up off the desk. Drop it on another part to swap their places,
// or carry it off the desk to put it away.
function movePlaced(g,e){
  const load=circuit.loads[g.index];
  if(!load)return;
  if(!g.ghost){
    $('#stage').setPointerCapture(e.pointerId);
    const device=$('.device[data-index="'+g.index+'"]');
    g.ghost=document.createElement('div');g.ghost.className='dragging placed'+(load.flip?' flipped':'');
    g.ghost.style.width=clamp(device.clientWidth*.8,96,230)+'px';
    g.ghost.innerHTML=illustration(load.kind,'drag',true,load.on,!!load.burntAt)+`<span>${icon('close',18)} Put away</span>`;
    document.body.appendChild(g.ghost);
    device.classList.add('lifted');
    feel(true);
  }
  g.ghost.style.left=e.clientX+'px';g.ghost.style.top=e.clientY+'px';
  g.away=!document.elementFromPoint(e.clientX,e.clientY)?.closest('.desk');
  g.ghost.classList.toggle('away',g.away);
  // Accept the whole column, so a finger does not have to cover the part.
  g.swap=null;
  for(const other of $$('.device')){
    const box=other.getBoundingClientRect(),index=Number(other.dataset.index);
    const near=!g.away&&index!==g.index&&e.clientX>=box.left&&e.clientX<=box.right&&
      e.clientY>box.top-50&&e.clientY<box.bottom+90;
    if(near)g.swap=index;
    other.classList.toggle('swap-here',near);
  }
}
// Carry a battery by hand. Pulling one out of the box takes its volts away at
// once. A spare one joins the circuit when it is dropped into the box.
function moveBattery(g,e){
  if(!g.ghost){
    $('#stage').setPointerCapture(e.pointerId);g.held=true;
    g.ghost=document.createElement('div');g.ghost.className='dragging loose-cell';
    g.ghost.style.height=clamp($('#supply').clientHeight*.3,62,130)+'px';
    g.ghost.innerHTML=cellArt(g.cell);
    document.body.appendChild(g.ghost);
    g.target.classList.add('lifted');
    feel(true);
  }
  g.ghost.style.left=e.clientX+'px';g.ghost.style.top=e.clientY+'px';
  const box=$('#supply').getBoundingClientRect();
  // The spares stand on the lid. Only the front of the box takes a battery.
  const inside=e.clientX>box.left&&e.clientX<box.right&&e.clientY>box.top+box.height*.24&&e.clientY<box.bottom;
  if(inside===g.inside)return;
  g.inside=inside;
  $('#supply').classList.toggle('fit-here',inside);
  if(g.slot!=null)holdCell(g,!inside);
}
function holdCell(g,out){
  if(out===!!g.out||circuit.battery?.kind!==g.cell)return;
  g.out=out;
  if(out){takeCell(Number(g.slot));return}
  history.pop();
  setSlot(g.slot,true);
  usePack(g.cell,circuit.battery.count+1,false);
}
function dropBattery(g,cancelled){
  g.target.classList.remove('lifted');
  $('#supply').classList.remove('fit-here');
  if(!g.moved)return;
  ignoreClickUntil=performance.now()+300;
  if(g.slot!=null){
    if(cancelled)holdCell(g,false);
    else if(g.out)notify('Battery out. '+voltage(circuit.voltage)+' left in the box.');
  }else if(g.inside&&!cancelled)addCell(g.cell);
}
// The end nearest the finger comes loose. The other end stays plugged in.
function fixedEnd(path,e){
  const box=$('#stage').getBoundingClientRect();
  const away=p=>Math.hypot(p.x-e.clientX+box.left,p.y-e.clientY+box.top);
  const first=path.getPointAtLength(0),last=path.getPointAtLength(path.getTotalLength());
  return away(first)>away(last)?first:last;
}
function pullWire(g,e){
  if(result.leads[g.index]?.key!==g.key)return;
  if(!g.held){$('#stage').setPointerCapture(e.pointerId);g.held=true}
  let end={x:e.clientX,y:e.clientY};
  if(circuit.wiring==='wire'&&!g.open){
    g.fixed??=endAt(g.index,g.anchor);
    end=snapToDot(g,e,g.fixed);
  }
  // Holding the end over its own dot counts as still plugged in.
  const own=g.snap!=null&&circuit.wires[g.index].includes(g.snap);
  const free=Math.hypot(e.clientX-g.x,e.clientY-g.y)>38&&!own;
  if(free!==!!g.free){
    // The circuit feels the end leave its socket while the wire is in hand.
    g.free=free;
    clearTimeout(wiggleTimer);
    wireWiggle={key:g.key,pull:free!==g.open?1:0};
    render(false,true);audio();
    feel(free===g.open);
  }
  pullPreview(g.index,g.anchor,end.x,end.y,!!g.free!==g.open);
}
// Which terminal of a hand-made wire sits at this point of the desk?
function endAt(index,point){
  const stage=$('#stage').getBoundingClientRect();
  const away=pin=>{
    const box=$('[data-pin="'+pin+'"]').getBoundingClientRect();
    return Math.hypot(box.x+box.width/2-stage.x-point.x,box.y+box.height/2-stage.y-point.y);
  };
  const [a,b]=circuit.wires[index];
  return away(a)<away(b)?a:b;
}
function letGo(g,cancelled){
  for(const node of $$('.lifted,.swap-here,.pulled'))node.classList.remove('lifted','swap-here','pulled');
  if(!g.moved)return;
  ignoreClickUntil=performance.now()+300;
  if(g.type==='pull'){
    clearTimeout(wiggleTimer);wireWiggle=null;
    if(cancelled||!g.free||result.leads[g.index]?.key!==g.key){render(false);audio();return}
    if(circuit.wiring==='wire'&&!g.open){
      if(g.snap!=null){
        if(hasWire(circuit,g.fixed,g.snap)){notify('Those two dots are already joined.');render(false);audio();return}
        edit(()=>moveEnd(circuit,g.index,g.fixed,g.snap),false);
        feel(true);
        return;
      }
      edit(()=>removeLead(circuit,g.index));
      notify('Wire taken off. Undo puts it back.');
      return;
    }
    edit(()=>setLead(circuit,g.index,{contact:g.open?'tight':'open'}),false);
    notify(g.open?'Plugged back in!':'Unplugged! Pull the wire again to plug it in.');
    return;
  }
  const load=circuit.loads[g.index];
  if(cancelled||!load)return;
  if(g.away){
    edit(()=>{removePart(circuit,g.index);openLoneSwitches()});
    notify(PARTS[load.kind].name+' put away. Undo brings it back.');
    feel(false);
  }else if(g.swap!=null){
    edit(()=>swapParts(circuit,g.index,g.swap));
    showLanding(g.swap);
    feel(true);
  }
}
// Turning is relative to where the finger landed, so the voltage never jumps.
// A tap still sets the dial to the mark under it.
function moveDial(g,e){
  let v;
  const x=e.clientX-g.cx,y=e.clientY-g.cy;
  if(Math.hypot(g.x-g.cx,g.y-g.cy)<13&&g.moved)v=g.value+(e.clientX-g.x-e.clientY+g.y)/4;
  else {
    if(Math.hypot(x,y)<7)return;
    const angle=Math.atan2(x,-y);
    if(!g.moved)v=(angle*180/Math.PI+132)/5.5;
    else{
      g.turn+=Math.atan2(Math.sin(angle-g.angle),Math.cos(angle-g.angle))*180/Math.PI/5.5;
      g.angle=angle;
      // Stop at the ends, so turning back responds straight away.
      g.turn=clamp(g.turn,-g.value,48-g.value);
      v=g.value+g.turn;
    }
  }
  const before=circuit.voltage;
  setVoltage(v,!g.changed);
  if(before!==circuit.voltage)g.changed=true;
}
// A loose wire end jumps to the nearest metal dot, so nobody has to hit it
// exactly. Next to the dot it came from, it stays put.
function snapToDot(g,e,from){
  // Leave room between the dots on a small screen to drop a wire on the desk.
  let best=null,closest=clamp($('#stage').clientWidth*.1,30,46);
  for(const dot of $$('#pins [data-pin]')){
    const box=dot.getBoundingClientRect(),x=box.x+box.width/2,y=box.y+box.height/2;
    const away=Math.hypot(x-e.clientX,y-e.clientY);
    if(away<closest){closest=away;best={pin:Number(dot.dataset.pin),x,y}}
  }
  if(best?.pin===from)best=null;
  if((best?.pin??null)!==(g.snap??null)){
    g.snap=best?.pin??null;
    for(const dot of $$('#pins [data-pin]'))dot.classList.toggle('snap',Number(dot.dataset.pin)===g.snap);
    if(best&&sound){tickSound(.2);buzz(6)}
  }
  return best||{x:e.clientX,y:e.clientY};
}
// Carry a probe by its handle. The tip jumps to the nearest dot and the meter
// reads straight away. In the air it reads nothing.
function moveProbe(g,e){
  if(probes!==g.meter)return;
  if(!g.held){$('#stage').setPointerCapture(e.pointerId);g.held=true;g.home=probes.pins[g.which]}
  const stage=$('#stage').getBoundingClientRect();
  const x=e.clientX+g.dx,y=e.clientY+g.dy;
  let snap=null,closest=clamp(stage.width*.05,26,46);
  for(const dot of $$('#pins [data-test-pin]')){
    const box=dot.getBoundingClientRect(),away=Math.hypot(box.x+box.width/2-x,box.y+box.height/2-y);
    if(away<closest){closest=away;snap=Number(dot.dataset.testPin)}
  }
  probes.held=snap===null?{i:g.which,x:clamp(x-stage.x,6,stage.width-6),y:clamp(y-stage.y,6,stage.height-20)}:null;
  if(snap===g.snap){if(snap===null)drawProbes(probes);return}
  g.snap=snap;
  if(snap!==null)probes.pins[g.which]=snap;
  render(false);
  if(snap!==null){
    $('[data-test-pin="'+snap+'"]').classList.add('snap');
    if(sound){tickSound(.2);buzz(6)}
  }
}
function dropProbe(g,cancelled){
  if(!g.held||probes!==g.meter)return;
  probes.held=null;
  if(g.snap===null||cancelled)probes.pins[g.which]=g.home;
  else probes.next=1-g.which;
  render(false);
  if(g.snap!==null&&!cancelled){feel(true);if(activeMission)checkMission()}
}
// The part swings with the finger. Past the halfway point it faces the other
// way and the circuit feels it at once.
function turnWith(g,e){
  if(!circuit.loads[g.index])return;
  g.angle=clamp((e.clientX-g.x)/g.width*180,-180,180);
  const over=Math.abs(g.angle)>90;
  if(over!==g.over){
    g.over=over;
    flipPart(g.index,!g.changed);
    g.changed=true;
  }
  g.rest=over?g.angle-Math.sign(g.angle)*180:g.angle;
  twist(g.index,g.rest);
}
function spinWith(g,e){
  const spin=startSpin(g.index);
  if(!spin)return;
  spin.held=true;
  const x=e.clientX-g.cx,y=e.clientY-g.cy;
  const angle=Math.atan2(y,x);
  // The direction means nothing right on top of the axle.
  if(Math.hypot(x,y)>7)spin.turned+=Math.atan2(Math.sin(angle-g.angle),Math.cos(angle-g.angle));
  g.angle=angle;
}
function tuneWith(g,e){
  const load=circuit.loads[g.index];
  if(!load||!tunable[load.kind])return;
  const step=Math.round((g.y-e.clientY)/tunable[load.kind].travel);
  if(step===g.step)return;
  g.step=step;
  if(tuneTo(g.index,tuneStep(load,step,g.value),!g.changed))g.changed=true;
}
function pointerMove(e){
  const g=gesture;if(!g||g.id!==e.pointerId)return;
  if(!g.moved){
    // The whole rope can be under 20 pixels on a crowded phone.
    if(g.type==='hoist'?Math.abs(g.y-e.clientY)<Math.min(5,g.travel/6):Math.hypot(g.x-e.clientX,g.y-e.clientY)<5)return;
  }
  g.moved=true;
  // Pulling away from a long press picks the part up after all.
  if(g.type==='grip'&&g.index!=null&&Math.hypot(g.x-e.clientX,g.y-e.clientY)>26){
    stopGrip();render(false);audio();
    g.type='move';
  }
  if(g.type==='dial')moveDial(g,e);
  if(g.type==='spin')spinWith(g,e);
  if(g.type==='tune')tuneWith(g,e);
  if(g.type==='probe')moveProbe(g,e);
  if(g.type==='turn')turnWith(g,e);
  if(g.type==='hoist'){
    // Show the destination under the finger. Only a real drop can start a
    // lift, and a cancelled touch leaves the original destination intact.
    const mark=nearestMark(g.from+100*(g.y-e.clientY)/g.travel);
    g.device.classList.add('aiming');
    if(mark!==g.mark&&sound){tickSound();buzz(5)}
    g.mark=mark;
    aimHoist(g.device,mark);
  }
  if(g.type==='contact'&&result.leads[selectedWire]?.key===g.key){
    clearTimeout(wiggleTimer);
    const pull=clamp(g.start+(g.x-e.clientX)/(.4*g.width),0,1);
    wireWiggle={key:g.key,pull};
    render(false,true);audio();
  }
  if(g.type==='wire'){
    const end=snapToDot(g,e,g.pin);
    previewWire(g.pin,end.x,end.y);
  }
  if(g.type==='move')movePlaced(g,e);
  if(g.type==='pull')pullWire(g,e);
  if(g.type==='battery')moveBattery(g,e);
  if(g.type==='part'){
    if(!g.ghost){
      if(g.target.closest('#toolbox'))$('#toolbox').classList.add('drag-out');
      g.ghost=document.createElement('div');g.ghost.className='dragging';
      g.ghost.innerHTML=illustration(g.kind,'drag',true);
      document.body.appendChild(g.ghost);
    }
    g.ghost.style.left=e.clientX+'px';g.ghost.style.top=e.clientY+'px';
    const over=document.elementFromPoint(e.clientX,e.clientY),device=over?.closest('.device');
    $('.board').classList.toggle('drop',!!over?.closest('.desk'));
    for(const other of $$('.device'))other.classList.toggle('swap-here',other===device);
  }
}
function pointerUp(e){
  const g=gesture;if(!g||g.id!==e.pointerId)return;
  gesture=null;clearTimeout(holdTimer);$('.board').classList.remove('drop');
  const homeward=g.type==='move'&&g.ghost&&!g.away&&g.swap==null&&e.type!=='pointercancel';
  if(!homeward)g.ghost?.remove();
  $('#loose-wire')?.remove();
  for(const node of $$('.snap,.swap-here'))node.classList.remove('snap','swap-here');
  if(g.type==='move'||g.type==='pull'){letGo(g,e.type==='pointercancel');if(homeward)glideHome(g.ghost,g.index);return}
  if(g.type==='battery'){dropBattery(g,e.type==='pointercancel');return}
  if(g.type==='probe'||g.type==='turn'){
    if(!g.moved)return;
    ignoreClickUntil=performance.now()+300;
    if(g.type==='probe'){dropProbe(g,e.type==='pointercancel');return}
    // A lost touch puts it back the way it was.
    if(e.type==='pointercancel'&&g.over){flipPart(g.index,false);g.over=false;g.rest=g.angle}
    settleTwist(g.index,g.rest);
    // Turned and turned back again, so there is nothing to undo.
    if(g.changed&&!g.over){history.pop();render(false)}
    return;
  }
  if(g.type==='press'){
    if(e.type==='pointerup')g.pending?.();
    if(press?.source==='pointer')pushUp(e.type==='pointerup'?flashType(e.timeStamp-press.at):null);
    return;
  }
  if(g.type==='grip'){
    letSpin();
    ignoreClickUntil=performance.now()+300;
    return;
  }
  if(g.type==='hoist'){
    if(!g.moved)return;
    ignoreClickUntil=performance.now()+300;
    g.device.classList.remove('aiming');
    if(e.type==='pointerup'&&circuit.loads[g.index]===g.load)setHoist(g.index,g.mark);
    aimHoist(g.device,g.load.target);
    return;
  }
  if(g.type==='spin'){
    if(spinning)spinning.held=false;
    if(g.moved)ignoreClickUntil=performance.now()+300;
    return;
  }
  if(g.type==='tune'){
    // A tap goes up one step, and starts again from the bottom after the top.
    const load=circuit.loads[g.index];
    if(!g.moved&&e.type!=='pointercancel'&&load){
      const next=tuneStep(load,1);
      tuneTo(g.index,next===load[tunable[load.kind].field]?tunable[load.kind].steps[0]:next);
    }
    return;
  }
  // Find the actual drop target before revealing the drawer above the desk.
  const over=g.moved&&e.type!=='pointercancel'?document.elementFromPoint(e.clientX,e.clientY):null;
  if(g.type==='part')$('#toolbox').classList.remove('drag-out');
  if(g.type==='contact'&&g.moved&&result.leads[selectedWire]?.key===g.key){
    const pull=wireWiggle?.pull;
    wireWiggle=null;
    ignoreClickUntil=performance.now()+300;
    if(e.type==='pointercancel'||!Number.isFinite(pull)) {render(false);audio()}
    else changeLead({contact:contactAt(pull)});
    return;
  }
  if(e.type==='pointercancel')return;
  if(g.type==='dial'){
    if(!g.moved)moveDial(g,e);
    return;
  }
  // A wobbly tap that never left its dot is still a tap.
  if(g.type==='wire'&&g.moved&&g.snap==null&&Math.hypot(e.clientX-g.x,e.clientY-g.y)<14){
    ignoreClickUntil=performance.now()+300;
    connect(g.pin);
    return;
  }
  if(g.moved&&g.type!=='hold'){
    ignoreClickUntil=performance.now()+300;
    if(g.type==='wire'){
      if(g.snap!=null){selectedPin=g.pin;connect(g.snap)}
    }
    if(g.type==='part'&&over?.closest('.desk')){
      partsBox(false);
      const slot=over.closest('.device')?.dataset.index;
      insert(g.kind,slot==null?null:Number(slot));
    }
  }else if(g.type==='hold'&&g.changed)ignoreClickUntil=performance.now()+250;
}
function keyDown(e){
  if(sound)enableAudio();
  if(e.key==='Escape'&&(press||nextPulse)){pushUp();return}
  if(e.target.matches?.('.plunger')&&!e.ctrlKey&&!e.metaKey&&!e.altKey){
    const key=e.key.toLowerCase();
    if([' ','enter','s','l'].includes(key)){
      e.preventDefault();
      if(!e.repeat)pushDown(Number(e.target.dataset.i),key==='s'?'short':key==='l'?'long':key,e.timeStamp);
    }
  }
  if(e.target.id==='dial'){
    const v=circuit.voltage;
    const keys={ArrowLeft:v-1,ArrowRight:v+1,ArrowUp:v+1,ArrowDown:v-1,Home:0,End:48,PageUp:v+6,PageDown:v-6};
    if(Object.hasOwn(keys,e.key)){e.preventDefault();setVoltage(keys[e.key])}
    if(e.key==='Enter')chooseVoltage();
  }
  if(e.target.matches?.('.holder')&&(e.key===' '||e.key==='Enter')){
    e.preventDefault();
    if(!e.repeat)holdBack(Number(e.target.dataset.i));
  }
  if(e.target.matches?.('.tuner')){
    const i=Number(e.target.dataset.tune),load=circuit.loads[i];
    const by={ArrowUp:1,ArrowRight:1,ArrowDown:-1,ArrowLeft:-1,Home:-99,End:99,PageUp:3,PageDown:-3}[e.key];
    if(by){e.preventDefault();tuneTo(i,tuneStep(load,by))}
  }
  if(e.target.matches?.('.hoist')){
    const i=Number(e.target.dataset.i),target=circuit.loads[i].target;
    const keys={ArrowUp:target+25,ArrowRight:target+25,ArrowDown:target-25,ArrowLeft:target-25,Home:0,End:100};
    if(Object.hasOwn(keys,e.key)){e.preventDefault();setHoist(i,nearestMark(keys[e.key]))}
  }
  if(dialog.open||scene!=='bench')return;
  if(e.key==='Escape'&&!$('#toolbox').hidden){partsBox(false);return}
  if(e.key==='Escape'&&selectedPin!=null){
    selectedPin=null;render(false);
  }
  else if(e.key==='Escape'&&probes){resetInspector();render(false);$('.open-meter').focus({preventScroll:true})}
  else if(e.key==='Escape'&&selectedWire!==null){resetInspector();render(false);$('#wire-tools').focus({preventScroll:true})}
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){
    e.preventDefault();undo(e.shiftKey);
  }
}
function keyUp(e){
  if(press&&press.source===e.key.toLowerCase()){
    e.preventDefault();pushUp(flashType(e.timeStamp-press.at));return;
  }
  if(!e.target.matches?.('.holder')||e.key!==' '&&e.key!=='Enter')return;
  e.preventDefault();letSpin(true);
}
let activeInput=null;
function adjust(e){
  const input=e.target, v=Number(input.value),first=activeInput!==input;
  activeInput=input;
  if(input.id==='voltage-range')setVoltage(v,first);
  if(input.id==='pitch'){
    const load=circuit.loads[Number(input.dataset.i)];
    if(first)checkpoint();
    load.pitch=v;changed(false);
    if(dialog.open&&$('#hz'))$('#hz').textContent=v+' Hz';
  }
}
function cancelPress(){
  if(!gesture)return;
  pointerUp({pointerId:gesture.id,type:'pointercancel'});
  // A release after switching back can still generate a click. Only a
  // fresh pointerdown should allow a click through. Keys still work.
  ignoreClickUntil=Infinity;
}
function releaseBench(){
  stopPip();cancelPress();pushUp();
  if(scene==='bench'&&(spinning||grip)){
    stopSpin();stopGrip();
    render(false,true);guide();
  }
}
function leavePage(){
  releaseBench();
  if(scene==='bike')pauseBike();
  if(scene==='bay')stopBay();
  silence();
}
function attach(){
  // CSS artwork pauses when the desk leaves the viewport. The console stays
  // live so readings do not become stale while a child scrolls to them.
  watchPicture($('#stage'),visible=>{if(!visible){stopPip();pushUp()}});
  reducedMotion.addEventListener('change',stopPip);
  shortScreen.addEventListener('change',()=>{
    if(!activeMission?.signal&&!activeMission?.catchZone)return;
    moveChallengeGuide();
    keepExperimentVisible();
  });
  protectSliders();
  document.addEventListener('pointerdown',pointerDown);
  document.addEventListener('pointerup',pointerUp);
  document.addEventListener('pointercancel',pointerUp);
  document.addEventListener('lostpointercapture',e=>{
    // Moving a part transfers capture to the stage. Only cancel when
    // the control still responsible for the gesture loses it.
    if(gesture?.id!==e.pointerId)return;
    const carried=gesture.held||(gesture.type==='move'&&gesture.ghost);
    const owner=carried?$('#stage'):gesture.target;
    if(e.target===owner)cancelPress();
  });
  window.addEventListener('blur',releaseBench);
  document.addEventListener('pointermove',pointerMove);
  document.addEventListener('keydown',keyDown);
  document.addEventListener('keyup',keyUp);
  document.addEventListener('focusout',e=>{
    if(e.target.matches?.('.holder')&&gesture?.type!=='grip')letSpin();
    if(e.target.matches?.('.plunger')&&press?.source!=='pointer')pushUp();
  });
  document.addEventListener('input',adjust);
  document.addEventListener('change',()=>{activeInput=null});
  // A direct listener lets touch browsers recognize the wire as a tap target
  // instead of redirecting a precise tap to a nearby part or caption.
  $('#wires').addEventListener('click',e=>{
    e.stopPropagation();
    handleClick(e);
  });
  // Browsers ignore touch-action on a curved line, so stop the page from
  // scrolling away with a wire that is being pulled.
  for(const id of ['#wires','#test-leads'])$(id).addEventListener('touchmove',e=>{if(['pull','probe'].includes(gesture?.type)&&e.cancelable)e.preventDefault()},{passive:false});
  document.addEventListener('click',handleClick);
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)leavePage();
    else audio();
    scheduleSimulation();
  });
  window.addEventListener('pagehide',leavePage);
  dialog.addEventListener('close',()=>{if(scene==='bike'&&!dialog.open)resumeBike('reading')});
  dialog.addEventListener('click',e=>{
    if(e.target!==dialog)return;
    const b=dialog.getBoundingClientRect();
    if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)closeDialog();
  });
  new ResizeObserver(()=>redrawCircuit(true)).observe($('#stage'));
  const box=$('#toolbox');
  const fitBox=new ResizeObserver(()=>box.classList.toggle('scrollable',box.scrollHeight>box.clientHeight));
  fitBox.observe(box);
  fitBox.observe($('#parts'));
}
function followLessonLink(){
  const id=location.hash.slice(1);
  if(lessons.some(m=>m.id===id))startMission(id);
  else if(id==='bike'||id==='challenges')switchScene(id);
  else if(id==='story'||id.startsWith('story/'))switchScene('bay',id.slice(6));
  else if(activeMission||scene==='bay')switchScene('bench');
}
function init(){
  restore();setup();powerStation();status();render();attach();
  window.addEventListener('hashchange',followLessonLink);
  followLessonLink();
}


import {buildBike,handleBike as bikeAction,stopBike as bikeStop,pauseBike,resumeBike} from './bike.js?v=burnouts-20270102';
import {buildBay,handleBay as bayAction,stopBay} from './bay.js?v=burnouts-20270102';
import {isLab,readBay} from './bay/simulation.js?v=burnouts-20270102';
function bikeLab(){
  buildBike(activeMission?activeMission.kit:profiles[player].bike,{
    save:settings=>{
      if(activeMission)activeMission.kit=settings;
      else profiles[player].bike=settings;
      persist();
    },modal:dialogBox,notify,click:feel,quiet:silence,
    hum:speed=>{if(sound)rideSound(speed)},tick:()=>{if(sound)tickSound(.07)},
    mission:()=>activeMission,guide:renderMissionGuide,
    check:(k,ride)=>checkMission({k,ride})
  });
}
function bayLab(labId){
  buildBay(profiles[player].bay,{
    player:profiles[player].id,
    save:persist,modal:dialogBox,
    silence,signal:(level,on)=>{if(sound)playSignal(level,on)},
    effect:kind=>{if(kind!=='won')feel(true);else if(sound){winSound();buzz(40)}}
  },labId);
}

import {lessons,craneCatch} from './lessons.js?v=burnouts-20270102';
import {bikeSettings} from './bike-model.js?v=burnouts-20270102';

let workBeforeMission=null;
function challenges(){
  const profile=profiles[player];
  $('#challenges').innerHTML=`
    <div class="mission-intro">
      <div><h2>Challenges</h2><p>Pick any experiment. Earn a star for each one.</p></div>
      <div class="mission-info"><span>${star} ${profile.stars.length} / ${lessons.length}</span><button class="secondary" data-action="profiles">${profile.id} ${icon('down',18)}</button></div>
    </div>
    <div class="challenge-list">${lessons.map((m,i)=>{
      const done=profile.stars.includes(m.id);
      const picture=m.bike?`<div class="bike-pic">${icon('bike',60)}</div>`:
        m.picture==='meter'?meterIcon:m.picture==='joint'?terminalArt('card'):illustration(m.picture,'challenge-'+i,true,true,m.id==='bulb-rescue');
      return `<button class="challenge ${done?'won':''}" data-action="mission" data-id="${m.id}">
        <span class="mission-art">${picture}</span>
        <span class="mission-text"><strong>${i+1}. ${m.title}</strong><span>${m.goal}</span></span>
        <span class="mission-mark">${done?star+'<span class="sr">Completed</span>':icon('next',18)}</span></button>`;
    }).join('')}</div>`;
}
function renderMissionGuide(){
  const m=activeMission;
  if(!m)return;
  const parent=m.bike?'#bike-guide':'#guide';
  const broken=!m.bike&&circuit.loads.find(p=>p.burntAt),blown=!m.bike&&circuit.blown;
  const clue=m.signal||m.catchZone?' id="button-clue"':'';
  if(m.complete&&!broken&&!blown){
    const last=lessons.at(-1).id===m.id;
    $(parent).innerHTML=buddy('win')+`<div class="bubble task success" role="status">
      <div${clue}><strong>${star} ${m.title} complete!</strong><p>${m.learned}</p></div>
      <div class="task-controls">
        <button class="primary" data-action="nextMission">${last?'Stars':'Next'} ${icon('next',16)}</button>
        <button class="round" data-action="leaveMission" aria-label="Back to challenges">${icon('close',18)}</button>
      </div></div>`;
    return;
  }
  const over=blown||broken;
  let title=m.title;
  const feedback=!over&&m.feedback?.(circuit,result);
  let copy=feedback||m.goal;
  let tool='';
  if(m.signal&&!over){
    showSignal(m,press);
    title=m.title+' · '+m.count+' / 3';
    const next=m.signal[m.count]==='short'?'Tap for a short flash.':'Hold until you see “Let go”.';
    copy=feedback||m.note||(m.count?next:m.goal);
  }
  if(!over&&m.id==='long-cable'&&circuit.loads[0]?.kind==='engine'){
    title='Motor · '+Math.abs(result.parts[0].rpm)+' rpm';
  }
  if(!over&&m.mystery){
    const brokenWire=result.leads.find(w=>w.config.broken);
    if(!m.found){
      if(!brokenWire){
        copy='Start over to get a new mystery wire.';
        tool='<button class="secondary" data-action="mission" data-id="detective">Restart</button>';
      }else if(circuit.power){
        copy='Turn the supply off to test the wires with the meter.';
        tool='<button class="secondary" data-action="power">Power off</button>';
      }else{
        copy='Choose Ω and tap each wire. The broken one reads OL.';
      }
    }else if(brokenWire){
      title='You found the break!';
      copy=selectedWire===brokenWire.index?'Tap Replace to fit a new wire.':'Inspect the broken wire and replace it.';
      if(selectedWire!==brokenWire.index)tool='<button class="secondary" data-action="inspectWire" data-wire="'+brokenWire.index+'">Inspect</button>';
    }else if(!circuit.power){
      title='Wire replaced!';copy='Switch the supply on. Both bulbs should light up.';
      tool='<button class="secondary" data-action="power">Power on</button>';
    }
  }
  if(!over&&m.meter&&!probes&&!m.found&&!tool)tool='<button class="secondary" data-action="probes">Meter</button>';
  if(blown){
    let action,label;
    [title,copy,action,label]=blownStory();
    tool=`<button class="secondary" data-action="${action}">${label}</button>`;
  }else if(broken){
    const limit=repairLimit(circuit,circuit.loads.indexOf(broken));
    title=PARTS[broken.kind].name+' burned out!';
    copy=circuit.voltage>limit?'Tap Replace to lower the voltage and fit a new one.':'Tap Replace to fit a new one.';
  }
  $(parent).innerHTML=buddy(over?'sad':'happy')+`
    <div class="bubble task ${clue?'signal-task ':''}${over?'warning':''}"><div${clue}><strong>${title}</strong><p>${copy}</p></div>
    <div class="task-controls">
      ${tool||'<button class="secondary" data-action="hint">Hint</button>'}
      <button class="round" data-action="leaveMission" aria-label="Exit challenge">${icon('close',18)}</button>
    </div></div>`;
}
function startMission(id,keyboard=false){
  const m=lessons.find(l=>l.id===id);
  if(!m)return;
  switchScene(m.bike?'bike':'bench');
  workBeforeMission={circuit,history,future,simulationStep};
  activeMission={...m,count:0,kit:m.bike?bikeSettings(m.start()):null};
  if(m.bike){bikeLab();return}
  history=[];future=[];
  circuit=m.start();selectedPin=null;simulationStep=0;
  selectedWire=m.inspect??null;
  if(m.meter)probes=newMeter(m.meter);
  if(m.mystery)probes.pins=[2,3];
  render();audio();
  if(m.inspect!=null||m.meter||m.signal||m.catchZone||m.id==='broken-wire')keepExperimentVisible();
  if(keyboard&&(m.signal||m.catchZone))$('.plunger').focus({preventScroll:true});
}
function exitMission(){
  if(!activeMission)return;
  stopPip();clearPress();
  // A fan may still be spinning on the challenge circuit. Its part index
  // has no meaning on the player's own desk, which can even be empty.
  stopSpin();stopGrip();
  if(location.hash==='#'+activeMission.id)window.history.replaceState(null,'',location.pathname+location.search);
  if(activeMission.bike)bikeStop();
  resetInspector();
  ({circuit,history,future,simulationStep}=workBeforeMission);
  workBeforeMission=null;activeMission=null;selectedPin=null;
  moveChallengeGuide();
  render();audio();
}
function missionHint(){
  dialogBox(activeMission.title,`
    <div class="explain">${buddy()}<div>${activeMission.signal?'<strong>'+signalWords(activeMission.signal)+'</strong>':''}<p>${activeMission.hint}</p></div></div>
    <div class="button-row">
      <button class="secondary" data-action="mission" data-id="${activeMission.id}">Start over</button>
      <button class="primary" data-action="dismiss" data-show="step">Try it</button></div>`);
}

// The lesson has a temporary circuit or bike. Only its star belongs to the
// child's main project. Let children continue experimenting after a win.
function checkMission(event){
  if(!activeMission||activeMission.complete)return false;
  const m=activeMission;
  // Only accept hand power and holding when the challenge asks for them.
  if(!m.bike&&(result.hand&&!m.hand||result.grip&&!m.grip))return false;
  if(findingBreak()&&probes?.mode==='ohms'&&probes.reading===Infinity){
    const gap=result.leads.find(w=>w.config.broken&&probes.pins.includes(w.a)&&probes.pins.includes(w.b));
    if(gap){
      m.found=true;
      render(false);
    }
  }
  const achieved=m.bike?event&&m.won(event):!result.trip&&!circuit.loads.some(p=>p.burntAt)&&
    m.won(circuit,event?{...result,...event}:result,probes,m.found);
  if(!achieved)return false;
  m.complete=true;
  const stars=profiles[player].stars;
  if(!stars.includes(m.id))stars.push(m.id);
  persist();status();renderMissionGuide();
  $('#toast').classList.remove('show'); // an old message would cover the win
  if(sound){winSound();buzz(40)}
  flyPrize(star,$(m.bike?'.bike-track':'#stage'),$('#score'));
  return true;
}

init();
