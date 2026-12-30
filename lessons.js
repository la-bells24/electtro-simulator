import {bench} from './circuit.js?v=spin-20261230';
import {attached} from './bike-model.js?v=spin-20261230';
import {setLead} from './leads.js?v=spin-20261230';

const count=(c,r,kind,target)=>c.loads.filter((p,i)=>p.kind===kind&&r.parts[i].running&&
  (target===undefined||Math.abs(r.parts[i].volts-target)<.01)).length;
const wired=(c,i,config)=>{setLead(c,i,config);return c};
const steady=r=>r.leads.every(w=>w.contact==='tight'&&!w.config.broken);
const starterFixed=(c,r)=>c.wiring==='parallel'&&c.voltage===12&&c.loads.length===2&&steady(r)&&
  count(c,r,'lamp',12)===1&&count(c,r,'fan',12)===1;
const pair=()=>bench(['bulb','bulb'],12,'series');
const pairFixed=(c,r)=>c.wiring==='series'&&c.voltage===12&&c.loads.length===2&&steady(r)&&count(c,r,'bulb',6)===2;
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
  {id:'lift',picture:'lift',title:'Heavy lifting',goal:'Lift the weight with the crane at its full 24 V.',
    show:c=>c.loads.some(p=>p.kind==='lift')?'#dial-display':'#parts-key',
    hint:'Tap + Parts and find the crane. Add it and set the display to 24 V.',
    learned:'A motor turns the drum. The rope pulls up the load. Gears help lift heavier objects.',
    start:()=>bench([],12),won:(c,r)=>count(c,r,'lift',24)>0},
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
    show:(c,r,k)=>{const next=['motor','battery','controller'].find(id=>!k[id]);return next?'.attach[data-part='+next+']':'[data-action=ride]'},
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
    won:(c,r)=>r.hand&&c.loads.some((p,i)=>p.kind==='lamp'&&r.parts[i].volts>=3&&r.parts[i].running)}
];
