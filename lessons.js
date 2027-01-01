import {bench,solve} from './circuit.js?v=batteries-20270101';
import {attached} from './bike-model.js?v=batteries-20270101';
import {setLead,turnPart} from './leads.js?v=batteries-20270101';
import {pipCode} from './signal.js?v=batteries-20270101';
import {catchZone,inCatchZone,turnBack} from './hoist.js?v=batteries-20270101';

const count=(c,r,kind,target)=>c.loads.filter((p,i)=>p.kind===kind&&r.parts[i].running&&
  (target===undefined||Math.abs(r.parts[i].volts-target)<.01)).length;
const wired=(c,i,config)=>{setLead(c,i,config);return c};
const steady=r=>r.leads.every(w=>w.contact==='tight'&&!w.config.broken);
const starterFixed=(c,r)=>c.wiring==='parallel'&&c.voltage===12&&c.loads.length===2&&steady(r)&&
  count(c,r,'lamp',12)===1&&count(c,r,'fan',12)===1;
const pair=()=>bench(['bulb','bulb'],12,'series');
const pairFixed=(c,r)=>c.wiring==='series'&&c.voltage===12&&c.loads.length===2&&steady(r)&&count(c,r,'bulb',6)===2;
const electricBike=()=>({motor:500,battery:36,controller:100});
const bikeTarget=(k,ready)=>{
  const next=['motor','battery','controller'].find(id=>!k[id]);
  return next?'.attach[data-part='+next+']':ready;
};
const rideCourse=course=>({
  bike:true,course,start:electricBike,show:(c,r,k)=>bikeTarget(k,'#throttle'),
  won:({k,ride})=>attached(k)&&ride.stage===course.length
});
// Point at the next move, including how to get back below a missed stop.
function craneStep(kg,cm,hand=false){
  const step=(c,r)=>{
    const index=c.loads.findIndex(p=>p.kind==='lift'),load=c.loads[index];
    const fan=c.loads.find(p=>p.kind==='fan');
    if(!load)return ['#parts-key','Add a crane from + Parts.'];
    if(!load.on)return ['.device[data-part=lift] .item','Tap the crane tower to switch it back on.'];
    if(hand&&!fan)return ['#quick-parts [data-kind=fan]','Add a desk fan to make electricity.'];
    if(hand&&!fan.on)return ['.device[data-part=fan] .item','Tap the fan to switch it back on.'];
    if(hand&&c.power)return ['#power','Turn off the supply. Your hand will power the crane.'];
    if(!hand&&!c.power)return ['#power','Turn on the supply to run the crane.'];
    if(hand&&c.wiring==='series')return ['[data-mode=parallel]','Tap Parallel so the fan can power the crane.'];
    if(load.kg!==kg)return ['.device[data-part=lift] .tuner','Change the kg tag back to '+kg+' kg.'];
    if(load.height>=cm&&load.target>=cm)
      return ['.hoist','Lower the weight below '+cm+' cm first. Then lift it back up to the mark.'];
    if(load.target<cm&&load.height>=cm)return hand?
      ['.device[data-part=fan] .crank','Spin the fan to lower the weight. Then set '+cm+' cm again.']:
      ['.hoist','Let the weight drop below '+cm+' cm. Then drag it back up to the mark.'];
    if(load.target!==cm)return ['.hoist'];
    if(hand)return ['.device[data-part=fan] .crank',load.height>0?'Keep spinning to reach '+cm+' cm. The brake holds between turns.':null];
    if(r.parts[index].running)return ['.hoist','Watch the amps when the weight reaches '+cm+' cm.'];
    return ['#dial-display',cm+' cm is set. Try more volts to lift '+kg+' kg.'];
  };
  return {show:(c,r)=>step(c,r)[0],feedback:(c,r)=>step(c,r)[1]};
}
// A practice signal counts only a light the button actually turned on.
// A child may also build this path by hand in Wire it.
function signalStep(c,r){
  const index=c.loads.findIndex(p=>p.kind==='lamp'),lamp=c.loads[index];
  if(!lamp)return ['#quick-parts [data-kind=lamp]','Add a big bulb so Pip can see the flashes.'];
  if(lamp.burntAt)return ['.caption.repair','Replace the broken bulb.'];
  if(!lamp.on)return ['.device[data-part=lamp] .item','Tap the big bulb to switch it on.'];
  if(!c.loads.some(p=>p.kind==='push'))return ['#parts-key','Pick Button from + Parts.'];
  if(!c.power)return ['#power','Turn the supply back on.'];
  if(c.voltage!==12)return ['#dial-display','Set the supply to 12 V for the big bulb.'];
  if(!steady(r))return ['#wire-tools','Fix the wire so the light stays steady while you press.'];
  if(c.wiring==='parallel'||c.wiring==='wire'&&r.parts[index].running)
    return ['[data-mode=series]','Tap Series so the button controls the light.'];
  if(c.wiring==='wire'||c.loads.length>2){
    const key=c.loads.findIndex((p,press)=>{
      if(p.kind!=='push')return false;
      const test=solve(c,{press});
      return test.parts[press].running&&test.parts[index].running;
    });
    if(key>=0)return ['.plunger[data-i="'+key+'"]'];
    if(c.wiring==='wire')return ['[data-mode=series]','Finish the loop through the bulb and button, or tap Series.'];
    return ['[data-action=hint]','Try just one big bulb and one button. Hint can start you over.'];
  }
  return ['.plunger'];
}
// A real stop between marks needs the brake, not the automatic limit switch.
function catchStep(c,r,zone){
  const lift=c.loads.findIndex(p=>p.kind==='lift'),load=c.loads[lift];
  const key=c.loads.findIndex(p=>p.kind==='push');
  if(!load||key<0)return ['#parts-key','Add the missing '+(load?'button':'crane')+' from + Parts.'];
  if(!load.on)return ['.device[data-part=lift] .item','Tap the crane tower to turn it back on.'];
  if(!c.power)return ['#power','Turn the supply on, then hold PUSH.'];
  if(!steady(r))return ['#wire-tools','Fix the wire so PUSH can run the crane.'];
  if(c.wiring==='parallel'||r.parts[lift].running)
    return ['[data-mode=series]','Tap Series so letting go stops the crane.'];
  if(c.loads.length!==2)return ['[data-action=hint]','Keep just the button and crane. Hint can start you over.'];
  if(turnBack(load,zone))return ['.hoist',load.height>zone.high?
    'Too high! Tap the weight to go down, then press again.':
    'Tap the weight to go up, then hold PUSH.'];
  const motor=solve(c,{press:key}).parts[lift];
  if(!motor.running){
    if(c.voltage>24)return ['#dial-display','Turn the supply down to 12 V.'];
    if(c.wiring==='wire'&&!motor.volts)return ['[data-mode=series]','Finish the loop or tap Series.'];
    if(load.kg===3&&load.target>load.height)return ['.device[data-part=lift] .tuner','Try a lighter load, then set the supply to 12 V.'];
    if(r.leads.some(w=>w.cable)&&c.voltage>=12)return ['#wire-tools','Try a shorter cable to get more volts at the crane.'];
    return ['#dial-display','Try 12 V to get the weight moving.'];
  }
  if(inCatchZone(load.height,zone))return ['.plunger','Give PUSH a quick tap and let go inside the stripe.'];
  const range=zone.low+'–'+zone.high+' cm.';
  if(load.height>0)return ['.plunger',motor.cmPerSecond<0?
    'Tap PUSH to lower the weight to '+range:'Keep lifting. Let go at '+range];
  return ['.plunger'];
}
export function craneCatch(zone=catchZone){
  const range=zone.low+'–'+zone.high+' cm';
  return {id:'press-crane',picture:'lift',title:'Crane catch',goal:'Hold PUSH. Let go in the yellow stripe at '+range+'.',
    catchZone:zone,show:(c,r)=>catchStep(c,r,zone)[0],feedback:(c,r)=>catchStep(c,r,zone)[1],
    hint:'Hold the red button to move the weight. Let go at '+range+'. Short taps help you get closer. Too high? Tap the weight to reverse, then tap PUSH to lower it.',
    learned:'The brake held the weight between stops. Tap the weight to try a new stripe.',
    start:()=>{const c=bench(['lift','push'],12,'series');c.loads[0].kg=2;return c},
    won:(c,r)=>{
      const load=c.loads[r.braked];
      if(load?.kind!=='lift'||!inCatchZone(load.height,zone)||!c.power||
          c.loads.length!==2||!steady(r)||r.parts[r.braked].amps)return false;
      const press=c.loads.findIndex(p=>p.kind==='push');
      if(press<0)return false;
      const held=solve(c,{press});
      return held.parts[press].running&&held.parts[r.braked].running;
    }};
}
let previousBreak=-1;
function mysteryCircuit(){
  const c=pair();c.power=false;
  const choices=[0,1,2].filter(i=>i!==previousBreak);
  previousBreak=choices[Math.floor(Math.random()*choices.length)];
  return wired(c,previousBreak,{broken:true});
}
// `show` picks the control a hint should ring, given what is still to do.
export const lessons=[
  {id:'first',picture:'bulb',title:'First light',goal:'Switch on the supply to light the small bulb.',
    show:()=>'#power',
    hint:'Tap the power button next to the glowing number. It should say ON.',
    learned:'Closing the switch makes a full loop. Current can now flow through the bulb.',
    start:()=>bench(['bulb'],6,'parallel',false),won:(c,r)=>count(c,r,'bulb',6)>0},
  {id:'wind',picture:'fan',title:'Make a breeze',goal:'Get the desk fan spinning at its full 12 V.',
    show:()=>'#dial-display,.dial',
    hint:'Tap the voltage number and choose 12 V. You can also turn the black dial.',
    learned:'A stronger push makes this motor spin faster. Its blades move more air.',
    start:()=>bench(['fan'],3),won:(c,r)=>count(c,r,'fan',12)>0},
  {id:'high',picture:'speaker',title:'High notes',goal:'Make a working speaker vibrate at 660 Hz or higher.',
    show:()=>'.device[data-part=speaker] .tuner',
    hint:'Drag the Hz tag on the speaker upwards until it says 660 Hz or more. You can also tap the word Speaker for a slider.',
    learned:'Hertz (Hz) counts vibrations per second. More vibrations each second make a higher sound.',
    start:()=>bench(['speaker']),won:(c,r)=>c.loads.some((p,i)=>p.kind==='speaker'&&r.parts[i].running&&p.pitch>=660)},
  {id:'team',picture:'lamp',title:'Light and wind',goal:'Power a big bulb and a desk fan together in parallel at 12 V.',
    show:c=>c.loads.some(p=>p.kind==='fan')?'#dial-display':'#quick-parts [data-kind=fan]',
    hint:'Leave the big bulb on. Tap Fan to add the desk fan. Tap + Parts for all the parts.',
    learned:'In parallel, the light and fan each have their own path and both get the full 12 V.',
    start:()=>bench(['lamp']),won:(c,r)=>c.wiring==='parallel'&&count(c,r,'lamp',12)>0&&count(c,r,'fan',12)>0},
  {id:'split',picture:'bulb',title:'Share the volts',goal:'Give two small bulbs 6 V each from one 12 V supply.',
    show:c=>c.wiring==='series'?'#dial-display':'[data-mode=series]',
    hint:'Choose Series first. Then set the supply to 12 V. Tap the voltage meter to see how the bulbs share it.',
    learned:'Two identical bulbs in series share the voltage equally. Different parts can get different amounts.',
    start:()=>bench(['bulb','bulb'],6),won:(c,r)=>c.voltage===12&&c.wiring==='series'&&count(c,r,'bulb',6)===2},
  {id:'switch',picture:'toggle',title:'Close the gap',goal:'Use the switch to start the big motor.',
    show:()=>'.device[data-part=toggle] .item',
    hint:'Tap the red rocker switch to close it. Leave the two parts in series.',
    learned:'A switch in series can stop the current in the entire loop. One gap is all it takes.',
    start:()=>bench(['toggle','engine'],24,'series'),won:(c,r)=>c.wiring==='series'&&count(c,r,'engine')>0&&count(c,r,'toggle')>0},
  {id:'dim',picture:'resistor',title:'Night light',goal:'Keep the supply at 12 V. Change the resistor so the big bulb gets 6 V.',
    show:()=>'.device[data-part=resistor] .tuner',
    hint:'Drag the Ω tag on the resistor up to 24 Ω, or tap its name to choose. The bulb is 24 Ω too. Check the voltage meter.',
    learned:'The resistor and bulb each use half the voltage. With less current the bulb glows more softly.',
    start:()=>{const c=bench(['lamp','resistor'],12,'series');c.loads[1].ohms=6;return c},
    won:(c,r)=>c.voltage===12&&c.loads.length===2&&c.wiring==='series'&&count(c,r,'resistor',6)>0&&count(c,r,'lamp',6)>0},
  {id:'lift',picture:'lift',title:'Heavy lifting',goal:'Lift the weight to 100 cm with the crane at 24 V.',
    show:c=>!c.loads.some(p=>p.kind==='lift')?'#parts-key':c.voltage!==24?'#dial-display':'.hoist',
    hint:'Add the crane from + Parts. Let it lift all the way at 24 V. Tap the weight to send it down, then tap again to bring it back up.',
    learned:'The motor pulled the rope up. At the top a switch opened. The brake holds the weight without using electricity.',
    start:()=>bench([],12),won:(c,r)=>!!r.stops?.some(s=>s.height===100&&Math.abs(s.volts-24)<.01)},
  {id:'wire',picture:'led',title:'Wire an LED',goal:'Make a loop with two wires so the LED lights at 3 V.',
    show:c=>c.wires.length?'[data-pin="3"],[data-pin="1"]':'[data-pin="0"],[data-pin="2"]',
    hint:'In Wire it, tap the red + and the LED’s red dot. Then tap its black dot and the black −. The LED only works one way.',
    learned:'The LED needs a complete path and the right direction. It also needs a tiny resistor in its holder.',
    start:()=>bench(['led'],3,'wire'),won:(c,r)=>c.wiring==='wire'&&c.wires.length===2&&count(c,r,'led',3)>0},
  {id:'reverse',picture:'motor',title:'Spin backwards',goal:'Wire the mini motor so its gear spins backwards.',
    show:c=>c.wires.length?'[data-pin="2"],[data-pin="1"]':'[data-pin="0"],[data-pin="3"]',
    hint:'Connect + to the motor’s black dot. Join the motor’s red dot to −. Check its direction by tapping its name.',
    learned:'Reversing the current makes this DC motor turn the opposite way.',
    start:()=>bench(['motor'],6,'wire'),won:(c,r)=>c.wiring==='wire'&&c.loads.some((p,i)=>p.kind==='motor'&&r.parts[i].rpm<0)},
  {id:'boost',picture:'bike',title:'Go electric',goal:'Fit all three parts and ride your electric bike for 10 meters.',
    show:(c,r,k)=>bikeTarget(k,'[data-action=ride]'),
    hint:'Choose a motor, battery and controller. Stay on Flat and tap Electric ride. Watch the distance grow.',
    learned:'The controller feeds energy from the battery to the motor, which turns the back wheel.',
    bike:true, start:()=>({}),won:({k,ride})=>attached(k)&&ride.distance>=10&&ride.speed>0},
  {id:'climb',picture:'bike',title:'Hill hero',goal:'Use Climb gear to ride 5 meters up the steep hill with a 250 W motor.',
    show:(c,r,k)=>k.gear!=='climb'?'[data-action=gear][data-value=climb]':k.grade!==12?'[data-action=grade][data-value="12"]':k.motor!==250?'[data-part=motor][data-value="250"]':'[data-action=ride]',
    hint:'Choose 250 W, 36 V and 100%. Set the gear to Climb, the road to Steep and start an electric ride.',
    learned:'Climb gear trades top speed for more push at the wheel. That extra push can get you up a steep hill.',
    bike:true,start:()=>({motor:250,battery:36,controller:100,grade:12,gear:'fast'}),
    won:({k,ride})=>attached(k)&&k.gear==='climb'&&k.grade===12&&k.motor===250&&ride.goalDistance>=5&&ride.speed>0},
  {id:'bulb-rescue',picture:'bulb',title:'Bulb rescue',goal:'Turn on the power. Make both bulbs glow at 6 V in parallel.',
    show:c=>c.voltage>6?'#dial-display':c.loads.some(p=>p.burntAt)?'.caption.repair':'#power',
    hint:'The small bulb can take 6 V. At 12 V it pops! Set the supply to 6 V, then tap Replace on any burned-out bulbs.',
    learned:'Both get 6 V. The small bulb shines brighter than the big one!',
    start:()=>bench(['bulb','lamp'],12,'parallel',false),
    won:(c,r)=>c.wiring==='parallel'&&c.voltage===6&&count(c,r,'bulb',6)>0&&count(c,r,'lamp',6)>0},
  {id:'loose-wire',picture:'joint',title:'The flickering bulb',goal:'Wiggle the wire. Make the bulb shine steadily.',
    show:()=>'.wire-cutaway,.wire-flag',
    hint:'Watch the green line jump. Drag the wire to the right or tap Tighten to hold it in place. Keep the supply at 12 V.',
    learned:'A loose end can lose contact. The fan kept spinning because it has its own path.',
    inspect:0,start:()=>wired(bench(),0,{contact:'loose'}),won:starterFixed},
  {id:'broken-wire',picture:'fan',title:'Two parts go dark',goal:'The light and fan both stopped. Find and replace the wire they share.',
    show:()=>'[data-action=newLead],.wire-flag',
    hint:'Follow the black wire back to the supply. Tap its orange marker, then tap Replace under the broken wire.',
    learned:'All the current comes back through the same black wire. One break stopped both parts.',
    start:()=>wired(bench(),5,{broken:true}),won:starterFixed},
  {id:'long-cable',picture:'engine',title:'The slow motor',goal:'Reach 1,500 rpm with 50 m of wire at 24 V.',
    show:()=>'[data-action=cableOptions]',
    hint:'Tap Cable and try a thicker wire. Keep the length at 50 m. Copper lets more current through than aluminum of the same size.',
    learned:'A thicker cable has less resistance. More of the 24 V reaches the motor, so it spins faster.',
    inspect:0,start:()=>wired(bench(['engine'],24),0,{metal:'copper',length:50,area:.05}),
    won:(c,r)=>c.voltage===24&&c.loads.length===1&&c.loads[0].kind==='engine'&&r.leads[0]?.config.length===50&&
      steady(r)&&r.parts[0].rpm>=1500},
  {id:'voltmeter',picture:'meter',title:'Measure a bulb',goal:'Read +6 V with the probes across either small bulb.',
    show:()=>'[data-test-pin="2"],[data-test-pin="3"]',
    hint:'Leave the supply on at 12 V. In DC V, tap the red dot and then the black dot on the same bulb. If you get −6 V, tap Swap.',
    learned:'The probes measure the difference between two points. Each bulb gets half the 12 V.',
    meter:'volts',start:pair,won:(c,r,p)=>pairFixed(c,r)&&p?.mode==='volts'&&[2,4].includes(p.pins[0])&&p.pins[1]===p.pins[0]+1},
  {id:'detective',picture:'meter',title:'Wire detective',goal:'One wire is broken inside. Use the meter to find it, then light both bulbs.',
    show:(c,r,k,found)=>!found?'#stage .pin':r.leads.some(w=>w.config.broken)?'[data-action=newLead],#guide [data-action=inspectWire]':'#power',
    hint:'With power off, choose Ω and tap each wire to test it. A good wire reads 0 Ω. OL means a gap. Inspect that wire, replace it, then turn on the power.',
    learned:'A wire can look fine outside and still be broken inside. A continuity test finds the gap.',
    meter:'ohms',mystery:true,start:mysteryCircuit,won:(c,r,p,found)=>!!found&&pairFixed(c,r)},
  {id:'hand-power',picture:'fan',title:'Power from your hand',goal:'Keep the supply off. Spin the fan to push the big bulb to 3 V.',
    show:c=>c.power?'#power':'.device[data-part=fan] .crank',
    hint:'Put your finger on the ring around the fan. Go round and round! The faster you spin, the brighter the bulb.',
    learned:'A motor works both ways. Spin it and it makes electricity, just like a wind turbine.',
    hand:true,start:()=>bench(['lamp','fan'],12,'parallel',false),
    won:(c,r)=>r.hand&&c.loads.some((p,i)=>p.kind==='lamp'&&r.parts[i].volts>=3&&r.parts[i].running)},
  {id:'turn-around',picture:'led',title:'Back to front',goal:'The motor runs, but the LED stays dark. Turn the LED around to light it at 3 V.',
    show:()=>'.device[data-part=led] .turner',
    hint:'Drag the arrows on the LED sideways, or tap them. Its red dot needs to face the red wire. Then try turning the motor too!',
    learned:'An LED only lets current through one way. A motor works both ways, but it spins backwards.',
    start:()=>{const c=bench(['led','motor'],3);turnPart(c,0);return c},won:(c,r)=>count(c,r,'led',3)>0},
  {id:'hold-still',picture:'fan',title:'Hold that fan!',goal:'Keep the supply at 12 V. Hold the fan still to push the big bulb up to 7 V.',
    show:()=>'.device[data-part=fan] .holder',
    hint:'Press the middle of the spinning fan and keep holding, or hold the hand button beside it. Watch the bulb get brighter as the fan slows down.',
    learned:'A motor that can’t turn lets more current through. In series, the bulb gets more current too.',
    grip:true,start:()=>bench(['lamp','fan'],12,'series'),
    won:(c,r)=>!!r.grip&&c.voltage<=12&&c.loads.some((p,i)=>p.kind==='lamp'&&r.parts[i].volts>=7)},
  {id:'stop-line',picture:'bike',title:'Stop in the box',goal:'Start the ride. Hold the front wheel to brake and stop inside the yellow box, 40 meters away.',
    show:()=>'[data-action=ride]',
    hint:'Watch the countdown in the corner. A fast bike needs about 8 meters to stop, so brake early. Let go to roll on a little.',
    learned:'The faster you go, the more room you need to stop. Good riders look ahead and brake early.',
    bike:true,stop:{at:40,room:3},start:electricBike,
    won:({ride})=>ride.speed===0&&ride.distance>=40&&ride.distance<=43},
  {id:'halfway',picture:'lift',title:'Halfway up',goal:'Lift 3 kg and stop at 50 cm. Find enough volts to get moving.',
    ...craneStep(3,50),
    hint:'Keep the 3 kg weight. Drag it halfway up to set 50 cm, or tap Crane and pick 50 cm. Set the supply to 18 V. If the weight is already up, lower it first.',
    learned:'The heavier weight needed more pull. At 12 V the motor drew current but could not lift it. More volts got it moving.',
    start:()=>{const c=bench(['lift'],12);c.loads[0].kg=3;return c},
    won:(c,r)=>!!r.stops?.some(s=>s.kg===3&&s.height===50&&s.up)},
  {id:'hand-crane',picture:'fan',title:'Wind up the crane',goal:'Keep the supply off. Spin the fan to lift 1 kg to 25 cm.',
    ...craneStep(1,25,true),
    hint:'Turn the yellow ring on the desk fan or tap it a few times. The brake holds between spins. Keep the crane set to 1 kg and 25 cm.',
    learned:'Your hand turned a generator. Its electricity ran a motor that lifted the weight. The brake saved every bit of height.',
    hand:true,start:()=>{const c=bench(['fan','lift'],12,'parallel',false);c.loads[1].target=25;return c},
    won:(c,r)=>!c.power&&c.loads.some((load,i)=>load.kind==='fan'&&r.parts[i].making)&&
      !!r.stops?.some(s=>s.up&&s.kg===1&&s.height===25)},
  {id:'coast',picture:'bike',title:'Quiet wheels',goal:'Speed up, then pull the orange lever down to 0%. Coast 12 meters without braking.',
    ...rideCourse([{metres:12}]),
    hint:'Lift the orange lever all the way up. At 12 km/h, pull it to the bottom. Leave the brake alone and watch the meters add up.',
    learned:'The motor rested but the wheels kept rolling. Air and the road slowly took away your speed.'},
  {id:'pace',picture:'bike',title:'Steady rider',goal:'Use the orange lever to stay at 13–16 km/h, then 22–27 km/h. Hold each speed for 2 seconds.',
    ...rideCourse([{low:13,high:16,seconds:2},{low:22,high:27,seconds:2}]),
    hint:'On the flat road, lift the lever to 50%. Wait for the green bar to fill, then try 75%. If you miss, slow down and try that speed again.',
    learned:'The motor speeds you up until its push balances the drag from the air and the road. More power lets you ride faster.'},
  {id:'pip-signal',picture:'push',title:'Signal to Pip',goal:'Tap Pip to watch. Tap the red button twice, then hold.',
    show:(c,r)=>signalStep(c,r)[0], feedback:(c,r)=>signalStep(c,r)[1],
    hint:'Tap Pip to watch the signal again. Tap PUSH for a dot. For a dash, hold until you see “Let go”. Or tap the name Button and choose Short or Long.',
    learned:'Pip saw you! Letting go opens the loop. Tap Pip for a new signal.',
    signal:pipCode,start:()=>bench(['lamp','push'],12,'series'),
    won:(c,r)=>r.flashes===3&&!signalStep(c,r)[1]},
  craneCatch()
];
