// The speakers have built-in signal generators. These are continuous physical
// sound effects. Start on a user gesture and ramp gains to avoid clicks.
import {PARTS} from './circuit.js?v=wires-20261226';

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
  v.gain.gain.setTargetAtTime(0,t,.011);
  v.nodes.forEach(o=>o.stop(t+.08));
  v.wave.onended=()=>v.gain.disconnect();
  active.delete(id);
}
export function silence(){
  if(!context)return;
  for(const key of active.keys())stop(context.currentTime,key);
}
export function playCircuit(circuit,result,audible){
  if(!context)return;
  if(!audible||document.hidden){silence();return}
  const time=context.currentTime;
  const ids=new Set();
  circuit.loads.forEach((load,i)=>{
    const {kind}=load,spec=PARTS[kind],r=result.parts[i];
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

// One short, quiet pressure pop. A filtered noise tail softens the thump.
export function popSound(){
  if(!context||document.hidden)return;
  const now=context.currentTime;
  const duration=.23;
  const noise=context.createBuffer(1,Math.ceil(context.sampleRate*duration),context.sampleRate);
  const channel=noise.getChannelData(0);
  for(let j=0;j<channel.length;j++)channel[j]=Math.random()*2-1;
  const source=context.createBufferSource(),filter=context.createBiquadFilter();
  source.buffer=noise;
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
  tone.start(now);tone.stop(now+.18);source.start(now);
  tone.onended=()=>hit.disconnect();
  source.onended=()=>shush.disconnect();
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
