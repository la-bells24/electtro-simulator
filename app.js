import { PARTS, bench, solve, applyPower, canBurn, MAX_PARTS, part, readBench, removePart, resistance, clamp, safeVoltage, repairLimit } from './circuit.js?v=burnout-20261226';
import { illustration } from './art.js?v=burnout-20261226';
import { icon, star, boxIcon, buddy } from './icons.js?v=burnout-20261226';

const $=s=>document.querySelector(s);
const $$=s=>[...document.querySelectorAll(s)];
const storeKey='spark-lab-v1';
let circuit=bench(), result=solve(circuit), page=0, sound=true;
const pocket=matchMedia('(max-width:730px)');
function partPages(){
  const size=pocket.matches?4:8;
  return Array.from({length:Math.ceil(Object.keys(PARTS).length/size)},(_,i)=>Object.keys(PARTS).slice(i*size,(i+1)*size));
}
pocket.addEventListener('change',()=>{page=0;partsBox()});
let history=[], future=[], scene='bench';
const decimal=(n,d=2)=>String(Number(n.toFixed(d)));
const voltage=v=>decimal(v,1)+' V';
// A tiny excess across a series part can round back to its rating on a meter.
const failureVolts=p=>voltage(p.burntAt)===voltage(PARTS[p.kind].volts)?
  'over '+voltage(PARTS[p.kind].volts):voltage(p.burntAt);

function partsBox() {
  const pages=partPages();
  $('#page-number').textContent=(page+1)+' / '+pages.length;
  $('#parts').innerHTML=pages[page].map(key=>{
    const p=PARTS[key];
    return `<button data-action="add" data-kind="${key}" class="part-tile" title="Add ${p.name}">
      <span class="plus">${icon('plus',15)}</span>
      ${illustration(key,'tile-'+key,true)}
      <strong>${p.name}</strong><small>${p.type==='resistor'?p.ohms+' Ω':p.type==='switch'?'On / Off':voltage(p.volts)}</small>
    </button>`;
  }).join('');
}
function setup(){
  $$('[data-icon]').forEach(btn=>btn.insertAdjacentHTML('afterbegin',icon(btn.dataset.icon)));
  $('#box-title').insertAdjacentHTML('afterbegin',boxIcon);
  $('#score').innerHTML=star+'<span>0</span>';
  $('#sound').innerHTML=icon('audio');
  partsBox();
}
import { powerStation, updateSupply, drawDevices, updateDevices, drawCircuit, pinName, previewWire, showBurst, showReplacement } from './bench-view.js?v=burnout-20261226';

let selectedPin=null;
function render(full=true){
  const applied=applyPower(circuit);
  result=applied.result;
  if(full||applied.burnt.length)drawDevices(circuit);
  if(applied.burnt.length){
    // Older snapshots must not restore a broken filament.
    history=[];future=[];
    closeDialog();
    persist();
  }
  updateDevices(circuit,result);
  updateSupply(circuit,result);
  drawCircuit(circuit,result,selectedPin);
  $$('.modes button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.mode===circuit.wiring));
  $('[data-action=undo]').disabled=!history.length;
  $('[data-action=redo]').disabled=!future.length;
  $('[data-action=clear]').disabled=!circuit.loads.length;
  $('#meters').innerHTML=[
    ['bolt','Voltage',voltage(result.voltage)],
    ['current','Current',decimal(result.current,3)+' A'],
    ['energy','Power',decimal(result.power,2)+' W']
  ].map(([ic,name,value],i)=>`<button class="meter" data-action="meter" data-i="${i}"><i>${icon(ic,32)}</i><span>${name}<strong>${value}</strong></span></button>`).join('');
  guide();
  if(applied.burnt.length){
    for(const index of applied.burnt)showBurst(index);
    if(sound)popSound();
  }
}
import {enableAudio,playCircuit,silence,clickSound,popSound} from './audio.js?v=burnout-20261226';
const dialog=$('dialog');
const clone=value=>JSON.parse(JSON.stringify(value));
let tipIndex=0, timer, activeMission=null;

const hints=[
  'Turn the orange dial to change the voltage. Watch the bulb and fan!',
  'Tap a part to switch it off. Tap its name to see how it works.',
  'Find the voltage on each bulb in the parts box. Too much will burn it out!',
  'Try two bulbs in series. They share the push from the supply.',
  'Choose Parallel to give every part the full voltage.',
  'Tap the green power button to stop everything at once.',
  'Tap the voltage display to jump straight to a number.',
  'Try Wire it to build a loop yourself. Join two metal dots to add a wire.',
  'Try a speaker. Tap its name to change the pitch and sound.',
  'Open My builds to keep a favorite circuit. It stays in this browser.'
];
function guide(){
  let title='Sparky’s tip', copy=hints[tipIndex], tone='',action='tip', label='';
  const {loads,voltage:volts,wiring}=circuit;
  const off=loads.findIndex(p=>!p.on);
  const broken=loads.findIndex(p=>p.burntAt);
  if(broken>=0&&!result.short&&selectedPin===null){
    const load=loads[broken],spec=PARTS[load.kind];
    const limit=repairLimit(circuit,broken);
    const high=volts>limit;
    const plural=loads.filter(p=>p.burntAt).length;
    title=plural>1?plural+' lights burned out!':spec.name+' burned out!';
    copy='It got '+failureVolts(load)+'. Its limit is '+voltage(spec.volts)+'.';
    if(plural>1)copy='Tap Replace on each broken light.';
    if(result.trip)copy+=' Power paused.';
    tone='warning burn-note';
    action=high?'repairVoltage':'replace';
    label=high?'Use '+voltage(limit):'Replace';
  }else if(result.trip){
    tone='warning';
    if(result.short){
      title='Short circuit! Power paused.';
      copy=wiring==='wire'?'The wires join + to − without a load. Tap a wire to take it out.':'An empty path joins + to −. Put a part in series with the switch.';
      action=wiring==='wire'?'removeLast':'seriesFix';
      label=wiring==='wire'?'Undo wire':loads.every(p=>p.kind==='toggle')?'Open switch':'Use series';
    }else{
      const spec=PARTS[loads[result.overload].kind];
      title='Too much voltage! Power paused.';
      copy='The '+spec.name.toLowerCase()+' can take up to '+voltage(spec.volts)+'. Turn the dial down.';
      action='safe'; label='Use '+voltage(safeVoltage(circuit));
    }
  }else if(selectedPin!==null){
    title='Pick the other end';
    copy=pinName(circuit,selectedPin)+' is ready. Tap another metal dot to connect it.';
    action='cancelWire';label='Cancel';
  }else if(!loads.length){
    title='Make a new circuit';
    copy='Tap a part or drag it onto the board to get started.';
    action='starter'; label='Try a build';
  }else if(!circuit.power){
    title='Power is off';copy='The switch has opened the loop. Turn the power on to let current flow.';
    action='power';label='Power on';
  }else if(!volts){
    title='No push at zero volts';copy='Turn the dial up to get current moving.';
    action='raise';label='+1 V';
  }else if(wiring==='wire'&&result.current<1e-6){
    title='Build a loop';
    copy='Tap + and a red dot. Then join the blue dot to −. Tap a wire to remove it.';
    if(result.parts.some(p=>p.reversed))copy='This part only works one way. Swap the wires on its red and blue dots.';
    if(circuit.wires.length){action='wireList';label='Wires'}
    else{action='wireHelp';label='Show me'}
  }else if(wiring==='series'&&off>=0){
    title='An open loop';
    copy='One gap stops every part in series. Try closing the '+PARTS[loads[off].kind].name.toLowerCase()+'.';action='closeLoop';label='Close gap';
  }else if(!sound&&result.parts.some((r,i)=>r.running&&PARTS[loads[i].kind].type==='sound')){
    title='The sound is muted';copy='Your circuit is working. Turn sound on to hear it.';action='sound';label='Sound on';
  }else if(wiring==='wire'){
    title='You made a circuit!';copy='White dots show the direction of current. Tap a wire to unplug it.';action='wireList';label='Wires';
  }else if(wiring==='series'&&loads.length>1){
    title='One path in series';
    copy='The same current flows through every part. They share '+voltage(volts)+' between them.';
    action='meter';label='See volts';
  }else if(result.current<1e-6){
    title='No current is flowing';copy=off>=0?'Tap a part to turn it back on.':'Try raising the voltage. An LED needs enough push to light up.';
    if(off>=0){action='closeLoop';label='Switch on'}
  }else if(tipIndex===0&&!(loads.some(p=>p.kind==='lamp')&&loads.some(p=>p.kind==='fan'))){
    copy='Tap any part to switch it off and on. Tap its name for more controls.';
  }
  if(activeMission&&selectedPin===null&&(!activeMission.complete||!tone||broken>=0)){
    renderMissionGuide();return;
  }
  $('#guide').innerHTML=buddy(tone?'sad':'happy')+`<div class="bubble ${tone}"><div><strong>${title}</strong><p>${copy}</p></div>${label?
    `<button class="secondary" data-action="${action}"${broken>=0?' data-i="'+broken+'"':''}>${label}</button>`:
    '<button class="tip-next" data-action="tip" aria-label="Another tip">'+icon('next')+'</button>'}</div>`;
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
      bike:bikeSettings(r?.bike)};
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
  selectedPin=null;
  render(full);persist();audio();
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
  if(circuit.voltage===v)return;
  if(snapshot)checkpoint();
  circuit.voltage=v;changed(false);
  if(dialog.open&&$('#set-volts'))updateVoltagePanel();
}
function chooseVoltage(){
  dialogBox('Set the voltage',`<div class="voltage-panel">
    <output id="set-volts" for="voltage-range"></output>
    <input class="range" aria-label="Set voltage" type="range" id="voltage-range" min="0" max="48" step="1" value="${circuit.voltage}">
    <div class="limits"><span>0 V</span><span>24 V</span><span>48 V</span></div>
    <div class="choices volts">${[0,3,6,9,12,18,24,36,48].map(v=>`<button data-action="preset" data-v="${v}">${v} V</button>`).join('')}</div>
    <p id="voltage-status"></p><button class="primary wide" data-action="dismiss">Done ${icon('check')}</button>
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
    broken>=0?'Set the supply to '+voltage(safe)+' or less, then tap Replace on the broken light.':
    result.trip?'Power paused. Use '+voltage(safe)+' or less for this circuit.':
    !circuit.power?'Turn on the supply to use this setting.':
    !circuit.loads.length?'Pick a part to start a circuit.':
    safe<48?'This circuit can take up to '+voltage(safe)+'.':'You can try the whole range.';
  $('#voltage-status').classList.toggle('alert',result.trip||circuit.voltage>safe);
}
function repairVoltage(i){
  if(!circuit.loads[i]?.burntAt)return;
  const limit=repairLimit(circuit,i);
  if(circuit.voltage>limit)setVoltage(limit);
  if(dialog.open)repairPrompt(i);
}
function repairPrompt(i){
  const p=circuit.loads[i],spec=PARTS[p.kind];
  const limit=repairLimit(circuit,i);
  const high=circuit.voltage>limit;
  const name=p.kind==='led'?'LED':'bulb';
  dialogBox(high?'Turn down the voltage':'Fit a new '+name,`
    <div class="repair-parts">${illustration(p.kind,'old',true,true,true)}
      ${icon('next',32)}${illustration(p.kind,'new',true)}</div>
    <p>This <b>${voltage(spec.volts)} ${name}</b> got <b>${failureVolts(p)}</b>.
    ${p.kind==='led'?'The LED got too hot and stopped working.':'The tiny wire inside got too hot and broke.'}</p>
    <p>${high?'Lower the supply to protect the new '+name+'.':'The supply is set to '+voltage(circuit.voltage)+'. Your wires can stay in place.'}</p>
    <button class="primary wide" data-action="${high?'repairVoltage':'replace'}" data-i="${i}">
      ${icon(high?'bolt':'reset',20)} ${high?'Set to '+voltage(limit):'Replace '+name}
    </button>`);
}
function replaceLight(i){
  const p=circuit.loads[i];
  if(!p?.burntAt)return;
  if(circuit.voltage>repairLimit(circuit,i)){repairPrompt(i);return}
  closeDialog();
  // Replacement is a fresh physical part. Do not keep a pre-replacement
  // snapshot that could bring the burnt filament back with Undo.
  circuit.loads[i]=part(p.kind);
  history=[];future=[];
  changed();
  showReplacement(i);
  if(sound)clickSound(true);
}
function insert(kind,slot){
  const broken=slot??circuit.loads.findIndex(p=>p.kind===kind&&p.burntAt);
  if(circuit.loads[broken]?.burntAt&&circuit.loads[broken].kind===kind){
    replaceLight(broken);return;
  }
  if(slot==null&&circuit.loads.length>=MAX_PARTS){
    dialogBox('Which part should we swap?',`<p>There’s room for four parts. Choose one to replace with the ${PARTS[kind].name.toLowerCase()}.</p>
      <div class="swap">${circuit.loads.map((p,i)=>`<button class="secondary" data-action="swap" data-i="${i}" data-kind="${kind}">${illustration(p.kind,'swap-'+i,true,p.on,!!p.burntAt)}${i+1}. ${PARTS[p.kind].name}</button>`).join('')}</div>`);
    return;
  }
  edit(()=>{
    if(slot==null)circuit.loads.push(part(kind));
    else circuit.loads[slot]=part(kind);
    if(kind==='toggle'&&circuit.wiring==='parallel'){
      circuit.wiring='series';
      notify('The switch goes in series to control the loop.');
    }
    // Bulbs get the voltage the child chose, even when dropped onto a live board.
    if(canBurn(kind)||circuit.wiring==='wire')return;
    if(circuit.loads.length===1&&circuit.voltage>0&&kind!=='toggle'&&kind!=='resistor'){
      circuit.voltage=PARTS[kind].volts;
    }else if(solve({...circuit,power:true}).overload>=0){
      circuit.voltage=safeVoltage(circuit);
      notify('Set to '+voltage(circuit.voltage)+' to protect the parts.');
    }
  });
  if(sound)clickSound(true);
}
function changeMode(mode){
  if(mode===circuit.wiring)return;
  edit(()=>{circuit.wiring=mode},false);
  if(mode==='wire'&&!circuit.wires.length)notify('Connect two dots to make a wire.');
}
function togglePart(i){
  const p=circuit.loads[i];
  if(p.burntAt){replaceLight(i);return}
  edit(()=>{p.on=!p.on},p.kind==='toggle');
  if(sound)clickSound(p.on);
}
function connect(pin){
  if(selectedPin==null||selectedPin===pin){
    selectedPin=selectedPin===pin?null:pin;
    drawCircuit(circuit,result,selectedPin);
    guide();return;
  }
  const start=selectedPin;
  const old=circuit.wires.findIndex(pair=>pair.includes(start)&&pair.includes(pin));
  if(old>=0){notify('That wire is already connected.');selectedPin=null;render(false);return}
  if(circuit.wires.length>=16){notify('Take a wire off first.');return}
  edit(()=>{circuit.wires.push([start,pin])},false);
  if(sound)clickSound(true);
}
function focusPin(i){$('[data-pin="'+i+'"]')?.focus({preventScroll:true})}

const numberAmps=n=>Math.abs(n)<1e-7?'0 A':Math.abs(n)<.1?decimal(Math.abs(n)*1000,1)+' mA':decimal(Math.abs(n),3)+' A';
function details(i){
  const p=circuit.loads[i], spec=PARTS[p.kind], r=result.parts[i];
  const rotor=spec.rpm?`<div class="reading">${icon('reset')} ${r.rpm?Math.abs(r.rpm)+' rpm · '+(r.rpm<0?'Reverse':'Forward'):'Stopped'}</div>`:'';
  const speaker=p.kind==='speaker'?`<div class="adjust"><label for="pitch">Pitch <output id="hz">${p.pitch||440} Hz</output></label>
    <input type="range" id="pitch" class="range" min="110" max="880" step="5" data-i="${i}" value="${p.pitch||440}">
    <div class="choices">${['sine','triangle','square'].map((wave,j)=>`<button data-action="wave" data-i="${i}" data-wave="${wave}" aria-pressed="${(p.wave||'sine')===wave}">${['Soft','Bright','Buzz'][j]}</button>`).join('')}</div></div>`:'';
  const ohms=p.kind==='resistor'?`<div class="adjust">Resistance<div class="choices">${[6,12,24,48,96,192].map(v=>`<button data-action="ohms" data-i="${i}" data-r="${v}" aria-pressed="${resistance(p)===v}">${v} Ω</button>`).join('')}</div></div>`:'';
  const note=r.over?'Too much voltage. The supply cut the power.':r.reversed?'Swap the wires. This part only works one way.':
    !p.on?'This switch is open.':r.running?'Working':r.amps?'Needs more voltage to start.':'No current';
  dialogBox(spec.name,`
    <div class="explain">
      ${illustration(p.kind,'about',true,p.on)}
      <div><b class="tag">${spec.type==='switch'?'Switch':voltage(spec.volts)+' rating'}</b><p>${spec.fact}</p></div>
    </div>
    <div class="part-readings"><span>Voltage<b>${voltage(r.volts)}</b></span><span>Current<b>${numberAmps(r.amps)}</b></span><span>Power<b>${decimal(r.watts,3)} W</b></span></div>
    <div class="reading-row"><span>${note}</span>${rotor}</div>
    ${speaker}${ohms}
    <div class="button-row">
      <button class="danger" data-action="remove" data-i="${i}">${icon('trash',18)} Remove</button>
      <button class="primary" data-action="toggle" data-i="${i}">${icon('power',19)} ${p.on?'Turn off':'Turn on'}</button>
    </div>`);
}
function meterInfo(i=0){
  const info=[
    ['Voltage','Volts (V) tell us how hard the supply pushes charge. In parallel, every connected branch gets the same voltage. In series, parts share it.'],
    ['Current','Amps (A) tell us how much charge flows each second. All parts in a series loop have the same current. Parallel branch currents add up.'],
    ['Power','Watts (W) tell us how fast a part uses energy. Multiply volts by amps to get watts. Each part turns some energy into heat.']
  ];
  const values=p=>[voltage(p.volts),numberAmps(p.amps),decimal(p.watts,3)+' W'];
  const rows=circuit.loads.map((p,j)=>[PARTS[p.kind].name, ...values(result.parts[j])]);
  rows.push(['Supply',...values({volts:result.voltage,amps:result.current,watts:result.power})]);
  dialogBox(info[i][0],`<p>${info[i][1]}</p><table>
    <thead><tr><th>Part</th><th>Volts</th><th>Amps</th><th>Watts</th></tr></thead>
    <tbody>${rows.map(row=>'<tr>'+row.map((x,j)=>`<td class="${i+1===j?'highlight':''}">${x}</td>`).join('')+'</tr>').join('')}</tbody></table>
    <p class="small">Readings are rounded. Parts here use a simple model, so a real motor or lamp can behave differently.</p>
    <button class="primary wide" data-action="dismiss">Back to my circuit</button>`);
}

function wireList(){
  dialogBox('My wires',`<p>Tap a wire to unplug it.</p>
  <div class="list">${circuit.wires.map(([a,b],i)=>`<button data-action="unwire" data-wire="${i}">${icon('wire')}<span>${pinName(circuit,a)}<br>${pinName(circuit,b)}</span>${icon('trash',18)}</button>`).join('')}</div>
  <button class="danger wide" data-action="clearWires">Unplug all wires</button>`);
}
function wireHelp(){
  dialogBox('Make a loop',`<div class="explain">${illustration('lamp','how',true)}<p>Start with a big bulb. The two wires give the current a way out and a way back.</p></div>
    <ol><li>Tap the supply’s red +, then the bulb’s red dot.</li>
    <li>Tap the bulb’s blue dot, then the supply’s blue −.</li>
    <li>Turn on the power at 12 V. Watch it glow!</li></ol>
    <p class="small">You can also drag between two dots. Tap a wire to remove it.</p>
    <button class="primary wide" data-action="wireStart">Try with one bulb</button>`);
}

function myBuilds(){
  const saved=profiles[player].saved;
  dialogBox('My builds',`<p>${local?'Keep up to eight circuits in this browser.':'Saving is blocked in this browser. Builds will last until this tab closes.'}</p>
    <button class="primary wide" data-action="saveNew" ${saved.length>=8||!circuit.loads.length?'disabled':''}>${icon('save')} Save this circuit</button>
    <div class="list builds">${saved.map((build,i)=>`<div>
      <button data-action="load" data-i="${i}"><span class="mini-parts">${build.loads.map((p,j)=>illustration(p.kind,'saved-'+i+'-'+j,true,p.on,!!p.burntAt)).join('')}</span>
      <span>Build ${i+1}<small>${voltage(build.voltage)} · ${build.wiring==='wire'?'Hand wired':build.wiring}</small></span>${icon('next',17)}</button>
      <button data-action="askDelete" data-i="${i}" aria-label="Remove build ${i+1}">${icon('trash',18)}</button></div>`).join('')}</div>
    <button class="secondary wide" data-action="starter">${icon('reset')} Load the starter circuit</button>`);
}
function help(){
  dialogBox('How to play',`<div class="explain">${buddy()}<p>Hi, I’m Sparky! You can start with a circuit or build your own.</p></div>
    <ul class="steps">
    <li>${icon('plus')}<span><b>Pick a part.</b> Tap or drag up to four parts from the box. Use the arrows to find more.</span></li>
    <li>${icon('bolt')}<span><b>Change the voltage.</b> Turn the dial, tap + and −, or tap the big number for the slider.</span></li>
    <li>${icon('reset')}<span><b>POP!</b> A bulb or LED burns out above its limit. Turn down the voltage and tap <b>Replace</b> to fit a new one.</span></li>
    <li>${icon('power')}<span><b>Tap a part</b> to turn it on or off. Tap its name to see readings or change a setting.</span></li>
    <li>${icon('parallel')}<span><b>Parallel</b> gives each part its own path. <b>Series</b> makes a single loop.</span></li>
    <li>${icon('wire')}<span><b>Wire it</b> lets you tap pairs of metal dots to connect them. Tap a wire to remove it.</span></li>
    <li>${icon('bike')}<span><b>Bike Lab</b> lets you fit a motor kit and test your ride. Try <b>Challenges</b> to win stars.</span></li>
    </ul><p class="safety">Play on the screen. Never connect real wires to a wall socket or a battery by yourself. Ask a grown-up for help.</p>
    <div class="button-row"><button class="secondary" data-action="profiles">Players</button><button class="primary" data-action="dismiss">Got it!</button></div>`);
}
function players(){
  dialogBox('Choose a player',`<p>Each player has a workbench, bike and stars on this device.</p><div class="profiles">${profiles.map((profile,i)=>`<button data-action="player" data-i="${i}" aria-pressed="${player===i}">${buddy()}<strong>${profile.id}</strong><span>${star} ${profile.stars.length}</span></button>`).join('')}</div>`);
}

function switchScene(next){
  if(activeMission)exitMission();
  if(scene==='bike')bikeStop();
  scene=next;
  for(const id of ['bench','bike','challenges'])$('#'+id).hidden=scene!==id;
  for(const nav of $$('nav button')){
    if(nav.dataset.action===next)nav.setAttribute('aria-current','page');
    else nav.removeAttribute('aria-current');
  }
  closeDialog();
  if(scene==='bench')render();
  if(scene==='bike')bikeLab();
  if(scene==='challenges')challenges();
  status();audio();
  window.scrollTo({top:0,behavior:'instant'});
}

function dispatch(btn,event){
  const {action,kind,mode,id}=btn.dataset;
  const i=Number(btn.dataset.i);
  const profile=profiles[player];
  if(action==='bench'||action==='challenges'||action==='bike'){
    event.preventDefault();switchScene(action);return;
  }
  switch(action){
    case 'profiles':players();break;
    case 'player':
      if(scene==='bike')bikeStop();
      if(activeMission)exitMission();
      player=i;persistPlayer();break;
    case 'mode':changeMode(mode);break;
    case 'prevParts':case 'nextParts':{
      const count=partPages().length;
      page=(page+(action==='nextParts'?1:-1)+count)%count;
      partsBox();break;
    }
    case 'add':insert(kind);break;
    case 'replace':
      replaceLight(i);
      if(event.detail===0&&!dialog.open)$('.item[data-i="'+i+'"]')?.focus({preventScroll:true});
      break;
    case 'repairVoltage':repairVoltage(i);break;
    case 'swap':closeDialog();insert(kind,i);break;
    case 'remove':
      closeDialog();edit(()=>removePart(circuit,i));break;
    case 'toggle':
      closeDialog();togglePart(i);
      if(event.detail===0)$('.item[data-i="'+i+'"]')?.focus();
      break;
    case 'power':
      edit(()=>{circuit.power=!circuit.power},false);
      if(sound)clickSound(circuit.power);
      break;
    case 'sound':
      sound=!sound;status();audio();persist();
      if(sound)clickSound(true);
      if(scene==='bench')guide();
      break;
    case 'clear':
      edit(()=>{circuit.loads=[];circuit.wires=[]});break;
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
    case 'lower':case 'raise':setVoltage(circuit.voltage+(action==='raise'?1:-1));break;
    case 'voltage':chooseVoltage();break;
    case 'preset':setVoltage(Number(btn.dataset.v));break;
    case 'pin':{
      const pin=Number(btn.dataset.pin);
      connect(pin);
      if(event.detail===0)focusPin(pin);break;
    }
    case 'cancelWire':selectedPin=null;render(false);break;
    case 'unwire':
      edit(()=>{circuit.wires.splice(Number(btn.dataset.wire),1)},false);
      if(dialog.open){
        if(circuit.wires.length)wireList();else closeDialog();
      }
      break;
    case 'removeLast':
      if(circuit.wires.length)edit(()=>{circuit.wires.pop()},false);
      else openSwitch();
      break;
    case 'clearWires':closeDialog();edit(()=>{circuit.wires=[]},false);break;
    case 'seriesFix':
      if(circuit.loads.every(p=>p.kind==='toggle'))openSwitch();
      else changeMode('series');break;
    case 'closeLoop':togglePart(circuit.loads.findIndex(p=>!p.on));break;
    case 'safe':setVoltage(safeVoltage(circuit));break;
    case 'meter':meterInfo(i||0);break;
    case 'tip':tipIndex=(tipIndex+1)%hints.length;guide();break;
    case 'help':help();break;
    case 'wireList':wireList();break;
    case 'wireHelp':wireHelp();break;
    case 'dismiss':closeDialog();break;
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
    case 'mission':startMission(id);break;
    case 'leaveMission':exitMission();switchScene('challenges');break;
    case 'hint':missionHint();break;
    case 'nextMission':{
      const next=lessons[lessons.findIndex(m=>m.id===activeMission.id)+1];
      if(next)startMission(next.id);else switchScene('challenges');break;
    }
    default:if(scene==='bike')bikeAction(btn);
  }
}
function openSwitch(){
  const i=circuit.loads.findIndex(p=>p.kind==='toggle'&&p.on);
  if(i>=0)togglePart(i);
}
function persistPlayer(){
  circuit=clone(profiles[player].build);history=[];future=[];page=0;selectedPin=null;tipIndex=0;
  persist();partsBox();switchScene(scene);notify('Welcome, '+profiles[player].id+'!');
}
let gesture=null,ignoreClickUntil=0, holdTimer;
function pointerDown(e){
  if(e.button!==0||!e.isPrimary)return;
  if(sound)enableAudio();
  audio();
  ignoreClickUntil=0;
  const target=e.target.closest('#dial,[data-pin],[data-kind].part-tile,.nudge');
  if(!target)return;
  const box=target.getBoundingClientRect();
  const {pin,kind,action}=target.dataset;
  const g={target,x:e.clientX,y:e.clientY,id:e.pointerId,changed:false,moved:false};
  gesture=g;
  if(target.id==='dial'){
    Object.assign(g,{type:'dial',cx:box.left+box.width/2,cy:box.top+box.height/2,value:circuit.voltage});
    target.setPointerCapture(e.pointerId);
  }else if(pin!=null){
    g.type='wire';g.pin=Number(pin);
    target.setPointerCapture(e.pointerId);
  }else if(kind){
    if(pocket.matches&&e.pointerType==='touch'){gesture=null;return}
    g.type='part';g.kind=kind;
    target.setPointerCapture(e.pointerId);
  }else{
    g.type='hold';
    function step(){
      if(gesture!==g)return;
      const before=circuit.voltage;
      setVoltage(before+(action==='lower'?-1:1),!g.changed);
      if(circuit.voltage!==before)g.changed=true;
      holdTimer=setTimeout(step,120);
    }
    holdTimer=setTimeout(step,410);
  }
}
function moveDial(g,e){
  let v;
  const x=e.clientX-g.cx,y=e.clientY-g.cy;
  if(Math.hypot(g.x-g.cx,g.y-g.cy)<13&&g.moved)v=g.value+(e.clientX-g.x-e.clientY+g.y)/4;
  else {
    if(Math.hypot(x,y)<7)return;
    const angle=Math.atan2(x,-y)*180/Math.PI;
    if(Math.abs(angle)>142&&g.moved)v=circuit.voltage>24?48:0;
    else v=(angle+132)/5.5;
  }
  const before=circuit.voltage;
  setVoltage(v,!g.changed);
  if(before!==circuit.voltage)g.changed=true;
}
function pointerMove(e){
  const g=gesture;if(!g||g.id!==e.pointerId)return;
  if(!g.moved&&Math.hypot(g.x-e.clientX,g.y-e.clientY)<5)return;
  g.moved=true;
  if(g.type==='dial')moveDial(g,e);
  if(g.type==='wire')previewWire(g.pin,e.clientX,e.clientY);
  if(g.type==='part'){
    if(!g.ghost){
      g.ghost=document.createElement('div');g.ghost.className='dragging';
      g.ghost.innerHTML=illustration(g.kind,'drag',true);
      document.body.appendChild(g.ghost);
    }
    g.ghost.style.left=e.clientX+'px';g.ghost.style.top=e.clientY+'px';
    const over=document.elementFromPoint(e.clientX,e.clientY);
    $('.board').classList.toggle('drop',!!over?.closest('.board'));
  }
}
function pointerUp(e){
  const g=gesture;if(!g||g.id!==e.pointerId)return;
  gesture=null;clearTimeout(holdTimer);g.ghost?.remove();$('.board').classList.remove('drop');
  $('#loose-wire')?.remove();
  if(e.type==='pointercancel')return;
  if(g.type==='dial'){
    if(!g.moved)moveDial(g,e);
    return;
  }
  if(g.moved&&g.type!=='hold'){
    ignoreClickUntil=performance.now()+300;
    const over=document.elementFromPoint(e.clientX,e.clientY);
    if(g.type==='wire'){
      const end=over?.closest('[data-pin]');
      if(end&&Number(end.dataset.pin)!==g.pin){selectedPin=g.pin;connect(Number(end.dataset.pin))}
    }
    if(g.type==='part'&&over?.closest('.board')){
      const slot=over.closest('.device')?.dataset.index;
      insert(g.kind,slot==null?null:Number(slot));
    }
  }else if(g.type==='hold'&&g.changed)ignoreClickUntil=performance.now()+250;
}
function keyDown(e){
  if(sound)enableAudio();
  if(e.target.id==='dial'){
    const v=circuit.voltage;
    const keys={ArrowLeft:v-1,ArrowRight:v+1,ArrowUp:v+1,ArrowDown:v-1,Home:0,End:48,PageUp:v+6,PageDown:v-6};
    if(Object.hasOwn(keys,e.key)){e.preventDefault();setVoltage(keys[e.key])}
    if(e.key==='Enter')chooseVoltage();
  }
  if(dialog.open||scene!=='bench')return;
  if(e.key==='Escape'&&selectedPin!=null){
    selectedPin=null;render(false);
  }
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){
    e.preventDefault();undo(e.shiftKey);
  }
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
function attach(){
  document.addEventListener('pointerdown',pointerDown);
  document.addEventListener('pointerup',pointerUp);
  document.addEventListener('pointercancel',pointerUp);
  document.addEventListener('pointermove',pointerMove);
  document.addEventListener('keydown',keyDown);
  document.addEventListener('input',adjust);
  document.addEventListener('change',()=>{activeInput=null});
  document.addEventListener('click',e=>{
    const btn=e.target.closest('[data-action]');
    if(!btn||btn.disabled)return;
    if(performance.now()<ignoreClickUntil&&e.detail>0){ignoreClickUntil=0;return}
    if(sound||btn.dataset.action==='sound')enableAudio();
    dispatch(btn,e);
  });
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){silence();if(scene==='bike')bikeStop()}
    else audio();
  });
  window.addEventListener('pagehide',()=>{silence();if(scene==='bike')bikeStop()});
  dialog.addEventListener('click',e=>{
    if(e.target!==dialog)return;
    const b=dialog.getBoundingClientRect();
    if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)closeDialog();
  });
  new ResizeObserver(()=>drawCircuit(circuit,result,selectedPin)).observe($('#stage'));
}
function init(){
  restore();setup();powerStation();status();render();attach();
  if(location.hash==='#bulb-rescue')startMission('bulb-rescue');
}


import {buildBike,handleBike as bikeAction,stopBike as bikeStop} from './bike.js?v=burnout-20261226';
function bikeLab(){
  buildBike(activeMission?activeMission.kit:profiles[player].bike,{
    save:settings=>{
      if(activeMission)activeMission.kit=settings;
      else profiles[player].bike=settings;
      persist();
    },modal:dialogBox,notify,
    mission:()=>activeMission,guide:renderMissionGuide,
    check:(k,ride)=>checkMission({k,ride})
  });
}

import {lessons} from './lessons.js?v=burnout-20261226b';
import {bikeSettings} from './bike-model.js?v=burnout-20261226';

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
      const picture=m.bike?`<div class="bike-pic">${icon('bike',60)}</div>`:illustration(m.picture,'challenge-'+i,true,true,m.id==='bulb-rescue');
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
  const broken=!m.bike&&circuit.loads.find(p=>p.burntAt);
  if(m.complete&&!broken){
    const last=lessons.at(-1).id===m.id;
    $(parent).innerHTML=buddy('win')+`<div class="bubble task success" role="status">
      <div><strong>${star} ${m.title} complete!</strong><p>${m.learned}</p></div>
      <div class="task-controls">
        <button class="primary" data-action="nextMission">${last?'Stars':'Next'} ${icon('next',16)}</button>
        <button class="round" data-action="leaveMission" aria-label="Back to challenges">${icon('close',18)}</button>
      </div></div>`;
    return;
  }
  const over=!m.bike&&(result.trip||broken);
  let title=over?(result.short?'Short circuit!':'Turn the voltage down!'):m.title;
  let copy=over?(result.short?'Use Undo to remove the last wire or switch.':'A part got too much voltage. Power is paused.'):m.goal;
  if(broken&&!result.short){
    const limit=repairLimit(circuit,circuit.loads.indexOf(broken));
    title=PARTS[broken.kind].name+' burned out!';
    copy=circuit.voltage>limit?'Tap Replace to lower the voltage and fit a new light.':'Tap Replace to fit a new light.';
  }
  $(parent).innerHTML=buddy(over?'sad':'happy')+`
    <div class="bubble task ${over?'warning':''}"><div><strong>${title}</strong><p>${copy}</p></div>
    <div class="task-controls">
      <button class="secondary" data-action="hint">Hint</button>
      <button class="round" data-action="leaveMission" aria-label="Exit challenge">${icon('close',18)}</button>
    </div></div>`;
}
function startMission(id){
  const m=lessons.find(l=>l.id===id);
  if(!m)return;
  switchScene(m.bike?'bike':'bench');
  workBeforeMission={circuit,history,future,page};
  activeMission={...m,kit:m.bike?bikeSettings(m.start()):null};
  if(m.bike){bikeLab();return}
  history=[];future=[];page=0;partsBox();
  circuit=m.start();selectedPin=null;render();audio();
}
function exitMission(){
  if(!activeMission)return;
  if(location.hash==='#bulb-rescue')window.history.replaceState(null,'',location.pathname+location.search);
  if(activeMission.bike)bikeStop();
  ({circuit,history,future,page}=workBeforeMission);
  page=Math.min(page,partPages().length-1);partsBox();
  workBeforeMission=null;activeMission=null;selectedPin=null;
  render();audio();
}
function missionHint(){
  if(activeMission.bike)bikeStop();
  dialogBox(activeMission.title,`
    <div class="explain">${buddy()}<div><p>${activeMission.hint}</p></div></div>
    <div class="button-row">
      <button class="secondary" data-action="mission" data-id="${activeMission.id}">Start over</button>
      <button class="primary" data-action="dismiss">Try it</button></div>`);
}

// The lesson has a temporary circuit or bike. Only its star belongs to the
// child's main project. Let children continue experimenting after a win.
function checkMission(rideState){
  if(!activeMission||activeMission.complete)return false;
  const m=activeMission;
  const achieved=m.bike?rideState&&m.won(rideState):!result.trip&&!circuit.loads.some(p=>p.burntAt)&&m.won(circuit,result);
  if(!achieved)return false;
  m.complete=true;
  const stars=profiles[player].stars;
  if(!stars.includes(m.id))stars.push(m.id);
  persist();status();renderMissionGuide();
  if(sound)clickSound(true);
  return true;
}

init();
