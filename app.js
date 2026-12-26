const components = {
  bulbSmall: {name:'Little bulb', short:'small bulb', emoji:'💡', color:'#ffd367', type:'bulb', resistance:24, max:12, unit:'12V', tagline:'glow softly'},
  bulbBig: {name:'Bright bulb', short:'big bulb', emoji:'🔆', color:'#ffb84d', type:'bulb', resistance:12, max:24, unit:'24V', tagline:'shine bright'},
  motorSmall: {name:'Tiny motor', short:'small motor', emoji:'⚙️', color:'#50e1ff', type:'motor', resistance:18, max:12, unit:'12V', tagline:'spin gently'},
  motorBig: {name:'Power motor', short:'big motor', emoji:'⚙️', color:'#a88aff', type:'motor', resistance:6, max:24, unit:'24V', tagline:'spin hard'},
  speaker: {name:'Speaker', short:'speaker', emoji:'🔊', color:'#ff846f', type:'speaker', resistance:30, max:12, unit:'12V', tagline:'make a tone'},
  fan: {name:'Desk fan', short:'fan', emoji:'🌀', color:'#8eeaff', type:'fan', resistance:15, max:24, unit:'24V', tagline:'move some air'},
  buzzer: {name:'Buzzer', short:'buzzer', emoji:'📣', color:'#b9f271', type:'speaker', resistance:42, max:12, unit:'12V', tagline:'beep beep'},
  led: {name:'LED', short:'LED', emoji:'🔴', color:'#ff6877', type:'bulb', resistance:120, max:3, unit:'3V', tagline:'tiny light'}
};
const paletteOrder = ['bulbSmall','bulbBig','motorSmall','motorBig','speaker','fan','buzzer','led'];
const lessons = [
  ['Every circuit needs a complete loop.','Electricity leaves the power supply, travels through a gadget, and comes back again. Your master switch opens and closes that loop.'],
  ['Voltage is the push.','A 12V supply gives each gadget more push than a 3V supply. Turn the dial slowly and watch what changes.'],
  ['Current is the flow.','A low-resistance gadget lets more current flow. That is why a big motor can use more power than a little LED.'],
  ['Parallel keeps gadgets independent.','In parallel, each branch sees the full voltage. Turn one gadget off and the others keep working.'],
  ['Energy can change shape.','A motor turns electricity into motion. A bulb makes light and heat. A speaker makes vibrations we hear as sound.']
];
const missions = [
  {id:'light',title:'Wake up the little bulb',hint:'Add a little bulb, choose 6V, then close the master switch.',reward:'+10 sparks',check:s=>s.power&&s.voltage===6&&s.loads.some(x=>x.kind==='bulbSmall'&&x.enabled)},
  {id:'parallel',title:'Build a two-gadget team',hint:'Use parallel wiring with any two gadgets switched on together.',reward:'+15 sparks',check:s=>s.power&&s.wiring==='parallel'&&s.loads.filter(x=>x.enabled).length>=2},
  {id:'sound',title:'Make electricity sing',hint:'Add a speaker and set the supply to 9V. Listen for its tiny tone.',reward:'+15 sparks',check:s=>s.power&&s.voltage===9&&s.loads.some(x=>(x.kind==='speaker'||x.kind==='buzzer')&&x.enabled)},
  {id:'bike',title:'Design a climbing bike',hint:'In Bike Boost, choose the Climb gear and test a ride.',reward:'+20 sparks',check:s=>s.bikeRidden&&s.bikeGear==='climb'}
];
let allowMissionChecks = false;
const state = {voltage:12,power:true,wiring:'parallel',loads:[],nextId:1,missions:{},xp:0,lesson:0,sound:true,bike:{battery:24,motor:250,gear:'balanced',ridden:false}};
let audioCtx = null;
let oscillator = null;
const $ = sel => document.querySelector(sel);
const $$ = sel => [...document.querySelectorAll(sel)];
function init(){
  renderPalette();
  state.loads.push({id:state.nextId++,kind:'bulbSmall',enabled:true},{id:state.nextId++,kind:'fan',enabled:true});
  bindEvents(); renderAll();
  allowMissionChecks = true;
}
function renderPalette(){
  $('#componentPalette').innerHTML = paletteOrder.map(key=>{const c=components[key];return `<button type="button" class="component-choice" data-component="${key}" style="--choice-color:${c.color}"><span class="choice-emoji">${c.emoji}</span><strong>${c.name}</strong><small>${c.tagline}</small><span class="add-mark">+</span></button>`}).join('');
}
function bindEvents(){
  $$('.nav-button,[data-view-target]').forEach(btn=>btn.addEventListener('click',()=>switchView(btn.dataset.viewTarget)));
  $('#voltageSlider').addEventListener('input',e=>setVoltage(+e.target.value));
  $$('.quick-volts button').forEach(btn=>btn.addEventListener('click',()=>setVoltage(+btn.dataset.voltage)));
  $('#powerSwitch').addEventListener('click',()=>{state.power=!state.power;updatePower();renderAll();});
  $('#wiringMode').addEventListener('change',e=>{state.wiring=e.target.value;renderAll();});
  $('#resetBench').addEventListener('click',()=>{state.power=false;state.voltage=12;state.wiring='parallel';state.loads=[];state.nextId=1;renderAll();showToast('Bench reset. Pick a new experiment!');});
  $('#componentPalette').addEventListener('click',e=>{const btn=e.target.closest('[data-component]');if(!btn)return;state.loads.push({id:state.nextId++,kind:btn.dataset.component,enabled:true});renderAll();showToast(`${components[btn.dataset.component].name} connected`);});
  $('#loadSlots').addEventListener('click',e=>{const remove=e.target.closest('[data-remove]');const toggle=e.target.closest('[data-toggle]');if(remove){state.loads=state.loads.filter(x=>x.id!==+remove.dataset.remove);renderAll();return}if(toggle){const load=state.loads.find(x=>x.id===+toggle.dataset.toggle);if(load){load.enabled=!load.enabled;renderAll();}}});
  $('#nextLesson').addEventListener('click',()=>{state.lesson=(state.lesson+1)%lessons.length;renderLesson();});
  $('#soundToggle').addEventListener('click',()=>{state.sound=!state.sound;$('#soundToggle').setAttribute('aria-pressed',state.sound);if(!state.sound)stopTone();renderAll();});
  $('#bikeBattery').addEventListener('input',e=>{state.bike.battery=+e.target.value;renderBike();});
  $('#bikeMotor').addEventListener('input',e=>{state.bike.motor=+e.target.value;renderBike();});
  $$('.gear-buttons button').forEach(btn=>btn.addEventListener('click',()=>{state.bike.gear=btn.dataset.gear;renderBike();}));
  $('#rideButton').addEventListener('click',()=>{state.bike.ridden=!state.bike.ridden;renderBike();if(state.bike.ridden){state.bikeRidden=true;checkMissions();showToast('Test ride complete — nice design!')} });
}
function switchView(id){$$('.view').forEach(v=>v.classList.toggle('active',v.id===id));$$('.nav-button').forEach(v=>v.classList.toggle('active',v.dataset.viewTarget===id));window.scrollTo({top:0,behavior:'smooth'});if(id==='challenges')renderChallenges();}
function setVoltage(v){state.voltage=v;$('#voltageSlider').value=v;renderAll();}
function updatePower(){const btn=$('#powerSwitch');btn.setAttribute('aria-checked',state.power);btn.querySelector('b').textContent=state.power?'ON':'OFF';}
function activeLoads(){return state.loads.filter(x=>x.enabled)}
function calc(){const active=activeLoads();const supply=state.power?state.voltage:0;let per=0,totalCurrent=0; if(active.length){per=state.wiring==='series'?supply/active.length:supply; totalCurrent=state.wiring==='series'?supply/active.reduce((a,x)=>a+components[x.kind].resistance,0):active.reduce((a,x)=>a+(per/components[x.kind].resistance),0)}return {supply,per,totalCurrent,power:supply*totalCurrent,active};}
function renderAll(){updatePower();$('#voltageValue').textContent=state.voltage;$('#sourceVoltage').textContent=`${state.voltage}V available`;$('#wiringMode').value=state.wiring;const pct=state.voltage/48*100;$('#voltageSlider').style.setProperty('--range-fill',`${pct}%`);$$('.quick-volts button').forEach(b=>b.classList.toggle('selected',+b.dataset.voltage===state.voltage));renderCircuit();renderMeters();renderSafety();renderLesson();renderChallenges();renderBike();checkMissions();}
function renderCircuit(){const data=calc();const slots=$('#loadSlots');$('#loadCount').textContent=`${state.loads.length} gadget${state.loads.length===1?'':'s'}`;$('#emptyCircuit').style.display=state.loads.length?'none':'block';slots.innerHTML=state.loads.map(load=>{const c=components[load.kind],v=data.supply?(state.wiring==='series'?data.per:data.supply):0;const over=v>c.max;const on=load.enabled&&state.power&&state.voltage>0;const intensity=Math.min(1,v/Math.max(c.max,1));return `<article class="load-card ${c.type} ${on?'is-on':''} ${over?'overloaded':''}" style="--load-color:${c.color}"><button class="load-remove" data-remove="${load.id}" title="Remove ${c.name}" aria-label="Remove ${c.name}">×</button><div class="load-face" style="--intensity:${intensity}">${c.emoji}<span class="wave"></span></div><div class="load-name">${c.name}</div><div class="load-meta">${v.toFixed(1)}V · ${over?'too much!':c.unit}</div><button class="load-switch ${load.enabled?'active':''}" data-toggle="${load.id}" type="button">${load.enabled?'connected':'bypassed'}</button></article>`}).join('');
  const status=$('#benchStatus');const caption=$('#boardCaption');if(state.power&&state.voltage>0&&data.active.length){status.classList.add('live');status.innerHTML='<span class="status-light"></span><span>circuit is alive</span>';caption.textContent=`Power on · ${state.wiring} circuit · ${data.active.length} path${data.active.length===1?'':'s'}`}else{status.classList.remove('live');status.innerHTML='<span class="status-light"></span><span>bench is waiting</span>';caption.textContent=state.voltage===0?'0V · no push yet':'Power off · ready to experiment'}
  $('#circuitTitle').textContent=state.loads.length?`${state.wiring==='parallel'?'Parallel':'Series'} playground`:'Your little power station';
  if(state.sound&&state.power&&data.active.some(x=>components[x.kind].type==='speaker'))startTone(data.per);else stopTone();
}
function renderMeters(){const d=calc();$('#meterVoltage').innerHTML=`${d.supply.toFixed(1)} <small>V</small>`;$('#meterCurrent').innerHTML=`${d.totalCurrent.toFixed(2)} <small>A</small>`;$('#meterPower').innerHTML=`${Math.round(d.power)} <small>W</small>`;$('#voltageBar').style.width=`${Math.min(100,d.supply/48*100)}%`;$('#currentBar').style.width=`${Math.min(100,d.totalCurrent/8*100)}%`;$('#powerBar').style.width=`${Math.min(100,d.power/120*100)}%`;}
function renderSafety(){const d=calc();const over=d.active.some(x=>d.per>components[x.kind].max);const box=$('#safetyBox');box.classList.toggle('warn',over);$('#safetyTitle').textContent=over?'Easy there — too much voltage':'Safe to explore';$('#safetyText').textContent=over?'One or more gadgets are above their rated voltage. Turn the dial down or try series wiring.':d.active.length?'Everything is inside its comfort zone.':'Add a gadget and flip the switch.';box.querySelector('.safety-icon').textContent=over?'!':'✓';}
function renderLesson(){const [title,text]=lessons[state.lesson];$('#lessonTitle').textContent=title;$('#lessonText').textContent=text;}
function challengeState(){return {power:state.power,voltage:state.voltage,wiring:state.wiring,loads:state.loads,bikeRidden:state.bikeRidden,bikeGear:state.bike.gear}}
function checkMissions(){if(!allowMissionChecks)return;let changed=false;missions.forEach(m=>{if(!state.missions[m.id]&&m.check(challengeState())){state.missions[m.id]=true;state.xp+=+m.reward.match(/\d+/)[0];changed=true;showToast(`Mission complete! ${m.reward}`)}});if(changed){$('#xpValue').textContent=state.xp;renderChallenges();}}
function renderChallenges(){const done=missions.filter(m=>state.missions[m.id]).length;$('#missionCount').textContent=`${done}/4`;$(`#missionProgress`).textContent=done;$('#challengeList').innerHTML=missions.map((m,i)=>{const complete=state.missions[m.id];return `<article class="challenge-card ${complete?'complete':''}"><div class="challenge-number">${complete?'✓':`0${i+1}`}</div><div><h3>${m.title}</h3><p>${m.hint}</p><span class="challenge-reward">${m.reward}</span></div><button class="challenge-action" data-mission="${m.id}" type="button">${complete?'completed':'show me'}</button></article>`}).join('');$$('[data-mission]').forEach(btn=>btn.addEventListener('click',()=>{const mission=missions.find(m=>m.id===btn.dataset.mission);if(!mission||state.missions[mission.id])return;prepareMission(mission.id);switchView('freeplay');showToast(`Mission clue: ${mission.hint}`);}));}
function prepareMission(id){if(id==='light'){state.loads=[{id:state.nextId++,kind:'bulbSmall',enabled:true}];state.voltage=6;state.power=false;state.wiring='parallel'}if(id==='sound'){state.loads=[{id:state.nextId++,kind:'speaker',enabled:true}];state.voltage=9;state.power=false;state.wiring='parallel'}if(id==='parallel'){state.loads=[{id:state.nextId++,kind:'bulbSmall',enabled:true},{id:state.nextId++,kind:'fan',enabled:true}];state.voltage=12;state.power=false;state.wiring='parallel'}renderAll();}
function renderBike(){const b=state.bike;const gearFactor={balanced:1,climb:.72,speed:1.22}[b.gear];const speed=Math.round(Math.min(48,b.motor/18*(b.battery/24)*gearFactor));const torque=Math.round(b.motor/Math.max(1,speed)*4);const range=Math.round(b.battery*b.motor/100*({balanced:1,climb:1.14,speed:.8}[b.gear]));const hill=Math.min(35,Math.round(b.motor/24*(b.battery/24)*({balanced:1,climb:1.4,speed:.7}[b.gear])));$('#bikeBatteryValue').textContent=`${b.battery}V`;$('#bikeMotorValue').textContent=`${b.motor}W`;$('#bikeGearValue').textContent={balanced:'Balanced',climb:'Climb',speed:'Speed'}[b.gear];$('#bikeBattery').value=b.battery;$('#bikeMotor').value=b.motor;$('#bikeBattery').style.setProperty('--bike-fill',`${(b.battery-6)/42*100}%`);$('#bikeMotor').style.setProperty('--bike-fill',`${(b.motor-100)/650*100}%`);$$('.gear-buttons button').forEach(x=>x.classList.toggle('selected',x.dataset.gear===b.gear));$('#speedValue').textContent=b.ridden?speed:0;$('#torqueValue').textContent=`${b.ridden?torque:0} Nm`;$('#rangeValue').textContent=`${b.ridden?range:0} km`;$('#hillValue').textContent=`${b.ridden?hill:0}%`;$('#rideMessage').textContent=b.ridden?`${b.gear==='climb'?'Climbing':'Cruising'} with ${b.motor}W of push`:'Ready when you are';$('#bikeScene').classList.toggle('riding',b.ridden);$('#rideButton').textContent=b.ridden?'■ Stop ride':'▶ Test ride';$('#hillLabel').textContent=b.gear==='climb'?'steep hill':b.gear==='speed'?'open road':'flat ground';$('#bikeStatusText').textContent=b.ridden?'bike is rolling':'design your drive';}
function startTone(voltage){if(!state.sound)return;try{if(!audioCtx)audioCtx=new (window.AudioContext||window.webkitAudioContext)();if(!oscillator){oscillator=audioCtx.createOscillator();const gain=audioCtx.createGain();oscillator.type='sine';oscillator.frequency.value=220+Math.min(440,voltage*20);gain.gain.value=.025;oscillator.connect(gain).connect(audioCtx.destination);oscillator.start();}}catch(e){/* audio is an optional extra */}}
function stopTone(){if(oscillator){try{oscillator.stop()}catch(e){}oscillator.disconnect();oscillator=null;}}
let toastTimer;function showToast(message){const t=$('#toast');t.textContent=message;t.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('show'),2600)}
init();
