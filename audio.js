// The speakers have built-in signal generators. These are continuous physical
// sound effects. Start on a user gesture and ramp gains to avoid clicks.
import {PARTS} from './circuit.js?v=burnouts-20270102';

let context=null, master=null;
const active=new Map();
export function enableAudio(){
  if(!window.AudioContext&&!window.webkitAudioContext)return;
  try{
    if(!context){
      context=new (window.AudioContext||window.webkitAudioContext)();
      master=context.createGain();
      master.gain.value=.12;
      master.connect(context.destination);
    }
    if(context.state==='suspended'||context.state==='interrupted')context.resume().catch(()=>{});
  }catch{context=null}
}
function voice(kind,tone){
  const wave=context.createOscillator(), gain=context.createGain(), nodes=[wave];
  gain.gain.value=0;
  wave.type=tone;
  wave.connect(gain);
  gain.connect(master);
  if(kind==='horn'){
    const echo=context.createOscillator();
    echo.frequency.value=335;
    echo.type='triangle';
    echo.connect(gain);nodes.push(echo);
  }
  if(kind==='siren'||kind==='buzzer'){
    const modulation=context.createOscillator(),depth=context.createGain();
    const siren=kind==='siren';
    modulation.type=siren?'sine':'square';
    modulation.frequency.value=siren?.86:2.4;
    depth.gain.value=siren?133:315;
    modulation.connect(depth);depth.connect(wave.frequency);
    nodes.push(modulation);
  }
  nodes.forEach(o=>o.start());
  return {kind,tone,nodes,wave,gain};
}
function stop(t,id){
  const v=active.get(id);
  v.gain.gain.cancelScheduledValues(t);
  // A motor takes a moment to run down. A tone just stops.
  const fade=v.fade||.011;
  v.gain.gain.setTargetAtTime(0,t,fade);
  v.nodes.forEach(o=>o.stop(t+fade*7));
  v.wave.onended=()=>v.gain.disconnect();
  active.delete(id);
}
export function silence(){
  if(!context)return;
  for(const key of active.keys())stop(context.currentTime,key);
}

// Filtered static and a single test tone let children hear Pip's signal
// emerge from the interference. Both use the workbench's mute/stop path.
let noise=null;
function noiseSource(){
  if(!noise){
    noise=context.createBuffer(1,context.sampleRate,context.sampleRate);
    const samples=noise.getChannelData(0);
    for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
  }
  const source=context.createBufferSource();
  source.buffer=noise;
  source.loop=true;
  return source;
}
function radioHiss(){
  const source=noiseSource(), filter=context.createBiquadFilter();
  const gain=context.createGain();
  filter.type='lowpass';
  filter.frequency.value=3100;
  gain.gain.value=0;
  source.connect(filter).connect(gain).connect(master);
  source.start();
  return {wave:source,nodes:[source],gain};
}
export function playSignal(level,flashing){
  if(!context||document.hidden)return;
  const t=context.currentTime;
  if(level!=null){
    if(!active.has('hiss'))active.set('hiss',radioHiss());
    const hiss=active.get('hiss');
    if(hiss.level!==level){
      hiss.level=level;
      hiss.gain.gain.setTargetAtTime(level*.29,t,.025);
    }
  }
  if(!active.has('signal')){
    if(!flashing)return;
    const tone=voice('signal','sine');
    tone.wave.frequency.value=690;
    active.set('signal',tone);
  }
  const tone=active.get('signal');
  if(tone.on!==flashing){
    tone.on=flashing;
    tone.gain.gain.setTargetAtTime(flashing ? .17 : 0,t,.009);
  }
}
export function stopSignal(){
  if(active.has('signal'))stop(context.currentTime,'signal');
}

// Fans whoosh and motors hum, higher as they speed up. The sound is clear
// when the speed changes, then settles so a running desk stays quiet.
function spinVoice(airy){
  const source=airy?noiseSource():context.createOscillator();
  const filter=context.createBiquadFilter(),gain=context.createGain();
  if(!airy)source.type='sawtooth';
  filter.type='lowpass';
  filter.frequency.value=airy?300:850; // phone speakers need the higher notes
  gain.gain.value=0;
  source.connect(filter).connect(gain).connect(master);
  source.start();
  return {wave:source,nodes:[source],gain,filter,airy,fade:.13};
}
function spin(key,airy,pace,hz){
  let v=active.get(key);
  if(v&&v.airy!==airy){stop(context.currentTime,key);v=null}
  if(!v){v=spinVoice(airy);active.set(key,v)}
  if(Math.abs((v.pace??-1)-pace)<.012)return;
  v.pace=pace;
  const t=context.currentTime,level=(airy?.34:.17)*Math.min(1,.35+pace*.65);
  if(airy)v.filter.frequency.setTargetAtTime(220+pace*900,t,.12);
  else v.wave.frequency.setTargetAtTime(hz,t,.09);
  v.gain.gain.cancelScheduledValues(t);
  v.gain.gain.setTargetAtTime(level,t,.05);
  v.gain.gain.setTargetAtTime(level*.4,t+.7,.7);
}
// A freewheeling bike can still be moving fast with the motor off.
export function rideSound(speed){
  if(!context||document.hidden)return;
  if(speed>.1)spin('ride',false,speed/12,58+speed*19);
  else if(active.has('ride'))stop(context.currentTime,'ride');
}

export function playCircuit(circuit,result,audible){
  if(!context)return;
  if(!audible||document.hidden){silence();return}
  const time=context.currentTime;
  const ids=new Set();
  circuit.loads.forEach((load,i)=>{
    const {kind}=load,spec=PARTS[kind],r=result.parts[i];
    if(spec.rpm&&r.running&&r.rpm){
      const pace=Math.abs(r.rpm)/spec.rpm,key='spin'+i;
      ids.add(key);
      spin(key,spec.type==='fan',pace,(load.kind==='engine'?46:load.kind==='lift'?38:72)*(1+pace*1.6));
    }
    if(!r.running||spec.type!=='sound')return;
    ids.add(i);
    const tone=load.wave||({buzzer:'square',horn:'triangle',siren:'sine',speaker:'sine'})[kind];
    let v=active.get(i);
    if(v&&(v.kind!==kind||v.tone!==tone)){stop(time,i);v=null}
    if(!v){v=voice(kind,tone);active.set(i,v)}
    const hz=kind==='buzzer'?315:(load.pitch||spec.hz);
    v.wave.frequency.setTargetAtTime(hz,time,.02);
    const level=kind==='buzzer'?.072:kind==='horn'?.15:tone==='square'?.1:.24;
    v.gain.gain.setTargetAtTime(r.strength*level,time,.018);
  });
  for(const i of active.keys())if(!ids.has(i))stop(time,i);
}
export function clickSound(on){
  if(!context||document.hidden)return;
  const t=context.currentTime, tone=context.createOscillator(),gain=context.createGain();
  tone.type='triangle';
  tone.frequency.setValueAtTime(on?760:410,t);
  tone.frequency.exponentialRampToValueAtTime(94,t+.055);
  gain.gain.setValueAtTime(.28,t);
  gain.gain.exponentialRampToValueAtTime(.0001,t+.055);
  tone.connect(gain).connect(master);
  tone.start(t);tone.stop(t+.06);
  tone.onended=()=>gain.disconnect();
}

// A tiny detent for each volt on the dial, and for a freewheeling bike.
let ticked=0;
export function tickSound(level=.1){
  if(!context||document.hidden)return;
  const t=context.currentTime;
  if(t-ticked<.03)return;
  ticked=t;
  const tone=context.createOscillator(),gain=context.createGain();
  tone.type='square';
  tone.frequency.setValueAtTime(1900,t);
  tone.frequency.exponentialRampToValueAtTime(700,t+.012);
  gain.gain.setValueAtTime(level,t);
  gain.gain.exponentialRampToValueAtTime(.0001,t+.016);
  tone.connect(gain).connect(master);
  tone.start(t);tone.stop(t+.02);
  tone.onended=()=>gain.disconnect();
}
// Four rising notes for a new star or lantern.
export function winSound(){
  if(!context||document.hidden)return;
  [523,659,784,1047].forEach((hz,n)=>{
    const t=context.currentTime+n*.1,tone=context.createOscillator(),gain=context.createGain();
    tone.type='triangle';
    tone.frequency.value=hz;
    gain.gain.setValueAtTime(0,t);
    gain.gain.linearRampToValueAtTime(.4,t+.012);
    gain.gain.exponentialRampToValueAtTime(.0001,t+(n===3?.55:.2));
    tone.connect(gain).connect(master);
    tone.start(t);tone.stop(t+.6);
    tone.onended=()=>gain.disconnect();
  });
}

// One short, quiet pressure pop. A filtered noise tail softens the thump.
export function popSound(){
  if(!context||document.hidden)return;
  const now=context.currentTime;
  const duration=.23;
  const source=noiseSource(),filter=context.createBiquadFilter();
  filter.type='lowpass';
  filter.frequency.setValueAtTime(5100,now);
  filter.frequency.exponentialRampToValueAtTime(250,now+duration);
  const shush=context.createGain();
  shush.gain.setValueAtTime(.58,now);
  shush.gain.exponentialRampToValueAtTime(.001,now+duration);
  source.connect(filter).connect(shush).connect(master);
  const tone=context.createOscillator(),hit=context.createGain();
  tone.frequency.setValueAtTime(245,now);
  tone.frequency.exponentialRampToValueAtTime(52,now+.14);
  hit.gain.setValueAtTime(.7,now);
  hit.gain.exponentialRampToValueAtTime(.001,now+.17);
  tone.connect(hit).connect(master);
  tone.start(now);tone.stop(now+.18);source.start(now,Math.random()*.5);source.stop(now+duration);
  tone.onended=()=>hit.disconnect();
  source.onended=()=>shush.disconnect();
}

// A crackle that dies away, for a motor or a small circuit that burns out.
export function fizzSound(){
  if(!context||document.hidden)return;
  const now=context.currentTime,length=.62;
  const source=noiseSource(),filter=context.createBiquadFilter(),gain=context.createGain();
  filter.type='bandpass';filter.Q.value=1.1;
  filter.frequency.setValueAtTime(3600,now);
  filter.frequency.exponentialRampToValueAtTime(700,now+length);
  gain.gain.setValueAtTime(0,now);
  for(let t=0;t<length-.05;t+=.022+Math.random()*.035)
    gain.gain.setValueAtTime((Math.random()>.35?.75:.08)*(1-t/length),now+t);
  gain.gain.linearRampToValueAtTime(0,now+length);
  source.connect(filter).connect(gain).connect(master);
  const tone=context.createOscillator(),hum=context.createGain();
  tone.type='sawtooth';
  tone.frequency.setValueAtTime(190,now);
  tone.frequency.exponentialRampToValueAtTime(38,now+.5);
  hum.gain.setValueAtTime(.24,now);
  hum.gain.exponentialRampToValueAtTime(.001,now+.5);
  tone.connect(hum).connect(master);
  tone.start(now);tone.stop(now+.52);
  source.start(now,Math.random()*.5);source.stop(now+length);
  tone.onended=()=>hum.disconnect();
  source.onended=()=>gain.disconnect();
}
// A deep thump with a long rumble, for a supply or a battery that blows up.
export function boomSound(){
  if(!context||document.hidden)return;
  const now=context.currentTime,length=1.15;
  const source=noiseSource(),filter=context.createBiquadFilter(),gain=context.createGain();
  filter.type='lowpass';
  filter.frequency.setValueAtTime(4200,now);
  filter.frequency.exponentialRampToValueAtTime(90,now+length);
  gain.gain.setValueAtTime(.8,now);
  gain.gain.exponentialRampToValueAtTime(.001,now+length);
  source.connect(filter).connect(gain).connect(master);
  const tone=context.createOscillator(),hit=context.createGain();
  tone.frequency.setValueAtTime(150,now);
  tone.frequency.exponentialRampToValueAtTime(30,now+.5);
  hit.gain.setValueAtTime(.9,now);
  hit.gain.exponentialRampToValueAtTime(.001,now+.62);
  tone.connect(hit).connect(master);
  tone.start(now);tone.stop(now+.64);
  source.start(now,Math.random()*.5);source.stop(now+length);
  tone.onended=()=>hit.disconnect();
  source.onended=()=>gain.disconnect();
}

// A short tester chirp only when a low-resistance path is first detected.
export function continuityBeep(){
  if(!context||document.hidden)return;
  const t=context.currentTime,tone=context.createOscillator(),gain=context.createGain();
  tone.frequency.value=1120;
  gain.gain.setValueAtTime(0,t);
  gain.gain.linearRampToValueAtTime(.26,t+.009);
  gain.gain.setValueAtTime(.26,t+.105);
  gain.gain.linearRampToValueAtTime(0,t+.13);
  tone.connect(gain).connect(master);
  tone.start(t);tone.stop(t+.14);
  tone.onended=()=>gain.disconnect();
}
