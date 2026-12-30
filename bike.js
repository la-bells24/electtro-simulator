import {landscape,animatePosition,placeStopBox,motorUnit,controllerUnit,batteryPack} from './bike-art.js?v=hoist-20261230';
import {bikeSettings,attached,estimate,advance,slowed,kitOptions} from './bike-model.js?v=hoist-20261230';
import {bikeTouch,nearestSlope} from './bike-touch.js?v=hoist-20261230';
import {icon,buddy} from './icons.js?v=hoist-20261230';

const $=s=>document.querySelector(s);
const kitLabels={motor:'Motor',battery:'Battery',controller:'Controller'};
const units={motor:' W',battery:' V',controller:'%'};
const art={motor:motorUnit,battery:batteryPack,controller:controllerUnit};
const facts={
  motor:'A motor turns the back wheel. Watts tell us its power rating.',
  battery:'The battery stores energy. Here, all three packs hold 10 amp-hours.',
  controller:'The controller adjusts the power going to the motor. Choose a percentage.'
};
const gears={climb:'Climb',cruise:'Cruise',fast:'Fast'};
const terrain={0:'Flat',5:'Hill',12:'Steep'};
const smallMotion=matchMedia('(prefers-reduced-motion: reduce)');
const zero=()=>({speed:0,distance:0,energy:0});
let goalDistance=0, bike,ride=zero(),running=false,frame=0,last=0,clock=0,estimateNow,actions;
// Hands on the pedals: how far they have turned since the last frame.
// Each gear covers a different distance with one turn.
let hand=null,crank=.65,tilt=null,tiltFrame=0,noted=false,freewheel=0;
// A finger on the front wheel brakes. `from` is where the squeeze began.
let brake={held:false,amount:0,from:null},stopNote='';
const metresPerRadian={climb:.3,cruise:.46,fast:.7};

function kitRow(id){
  const choices=kitOptions[id];
  return `<div class="kit-row" data-id="${id}">
    <div class="kit-title">
      <svg class="kit-icon" aria-hidden="true" viewBox="-42 -35 84 70" stroke="#19355a" stroke-linecap="round" stroke-linejoin="round">${art[id]}</svg>
      <button class="kit-name" data-action="aboutKit" data-part="${id}">${kitLabels[id]} ${icon('info',16)}</button>
      <button class="attach" data-action="attach" data-part="${id}"></button>
    </div>
    <div class="choices" role="group" aria-label="${kitLabels[id]} setting">${choices.map(value=>
      `<button data-action="fit" data-part="${id}" data-value="${value}">${value}${units[id]}</button>`).join('')}
    </div>
  </div>`;
}
function optionButtons(options,type){
  return Object.entries(options).map(([v,name])=>
    `<button data-action="${type}" data-value="${v}">${name}${type==='grade'?' · '+v+'%':''}</button>`).join('');
}

export function buildBike(saved,callbacks){
  bike=bikeSettings(saved);actions=callbacks;
  ride=zero();running=false;hand=null;crank=.65;tilt=null;stopNote='';
  brake={held:false,amount:0,from:null};
  cancelAnimationFrame(tiltFrame);
  $('#bike').innerHTML=`
  <section class="panel bike-kit">
    <div class="kit-heading"><h2>${icon('tune',25)} Motor kit</h2><span id="kit-count"></span></div>
    <p>Fit all three parts to go electric.</p>
    ${Object.keys(kitLabels).map(kitRow).join('')}
    <div class="gears"><h3>Gears</h3><div class="choices">${optionButtons(gears,'gear')}</div></div>
    <button class="secondary wide" data-action="pedals">${icon('reset',18)} Back to pedals</button>
  </section>
  <div class="bike-main">
    <div class="bike-track panel">
      <div class="track-top"><div class="track-speed"><span id="speed">0.0</span><b>km/h</b></div>
        <div class="trip"><strong id="distance">0 m</strong><span id="drive-label"></span></div>
      </div>
      ${landscape()}
      <div class="track-buttons">
        <div class="choices terrain" aria-label="Road" role="group">${optionButtons(terrain,'grade')}</div>
        <button class="brake-key" aria-pressed="false" title="Press and hold to brake" hidden>${icon('hand',19)}Brake</button>
        <button class="primary" data-action="ride"></button>
      </div>
    </div>
    <section class="panel bike-stats" aria-label="Estimates">
      <button data-action="bikeStats"><i>${icon('energy',28)}</i><span>Top speed <strong id="predicted"></strong></span></button>
      <button data-action="bikeStats"><i>${icon('reset',28)}</i><span>Start torque <strong id="torque"></strong></span></button>
      <button data-action="bikeStats"><i>${icon('bolt',28)}</i><span>Battery range <strong id="range"></strong></span></button>
    </section>
    <div id="bike-guide"></div>
  </div>`;
  bikeTouch($('#bike'),{
    art,get:()=>bike,
    fit:part=>fitPart(part,bike[part]||startingKit(part)),
    remove:part=>{fitPart(part,0);actions.notify(kitLabels[part]+' taken off.')},
    next:part=>fitPart(part,kitOptions[part][(kitOptions[part].indexOf(bike[part])+1)%3]),
    crank:{grab:grabPedals,turn:turnPedals,release:releasePedals},
    road:{tilt:tiltRoad,settle:settleRoad},
    brake:{ready:()=>running,squeeze,release:letRoll}
  });
  brakeKey($('.brake-key'));
  updateBike();
}
const startingKit=part=>kitOptions[part][part==='controller'?2:1];
function fitPart(part,value){
  if(running)stopBike();
  ride=zero();bike[part]=value;
  saveBike(part);
  actions.click(!!value);
  if(!value)return;
  actions.notify(kitLabels[part]+': '+value+units[part]);
  const fitted=$('#installed-'+part);
  fitted.classList.add('popped');
  setTimeout(()=>fitted.classList.remove('popped'),420);
}
function saveBike(part){
  stopNote='';
  goalDistance=ride.distance;
  actions.save({...bike});
  updateBike(part);
}

// Turning the pedals moves the bike straight away. Let go and it coasts.
function grabPedals(){
  noted=false;
  if(hand)hand.held=true;
}
function turnPedals(angle){
  if(attached(bike)){
    if(!noted&&!running){startBike();actions.notify('The motor turns the wheel for you!')}
    noted=true;return;
  }
  if(estimateNow.stalled){
    if(!noted)actions.notify('Too steep to pedal! Try a gentler road or fit the motor kit.');
    noted=true;return;
  }
  if(!hand){
    hand={turned:0,rate:0,held:true};
    if(!running){running=true;last=performance.now();frame=requestAnimationFrame(step)}
    updateRider();advice();
  }
  crank+=angle;
  // Pedaling backwards spins freely, just like a real bike.
  hand.turned+=Math.max(0,angle);
}
function releasePedals(moved){
  if(hand)hand.held=false;
  if(!moved&&!running)actions.notify('Hold the pedals and turn them round and round!');
}
function coast(dt){
  hand.rate+=(hand.turned/Math.max(dt,.004)-hand.rate)*(1-Math.exp(-9*dt));
  hand.turned=0;
  const push=hand.rate*metresPerRadian[bike.gear];
  const drag=.45+9.8*bike.grade/100+.02*ride.speed**2;
  ride.speed=brake.held?slowed(ride.speed,drag,dt,brake.amount):push>ride.speed?ride.speed+(push-ride.speed)*Math.min(1,dt*6):Math.max(push,ride.speed-drag*dt,0);
  ride.distance+=ride.speed*dt;
  // The hub clicks whenever the wheel runs ahead of the pedals.
  if(ride.speed>push+.05&&(freewheel+=ride.speed*dt)>.3){freewheel=0;actions.tick()}
}

// Hold the brake and the bike slows down. Let go and the ride carries on.
function squeeze(){
  if(!running||brake.held)return;
  brake={held:true,amount:0,from:ride.speed>.5?{...ride}:null};
  stopNote='';
  actions.click(true);showBrake();advice();
}
function letRoll(){
  if(!brake.held)return;
  brake.held=false;brake.amount=0;
  actions.click(false);showBrake();
}
function showBrake(){
  $('.bike-track').classList.toggle('braking',brake.held);
  $('.brake-key').setAttribute('aria-pressed',brake.held);
}
// Stopping from a higher speed takes much more room. Say how much.
function noteStop(){
  const metres=ride.distance-brake.from.distance,kmh=brake.from.speed*3.6;
  stopNote=`You stopped in ${metres.toFixed(1)} m from ${kmh.toFixed(0)} km/h. Go faster and see how much more room you need!`;
  brake.from=null;
  const goal=actions.mission()?.stop,off=goal&&ride.distance-goal.at;
  if(goal&&off<0)actions.notify(`${(-off).toFixed(1)} m too soon. Let go to roll on.`);
  else if(goal&&off>goal.room)actions.notify(`${(off-goal.room).toFixed(1)} m too far! Stop the ride and try again.`);
  advice();
}
function brakeKey(key){
  key.addEventListener('pointerdown',e=>{if(e.button===0){key.setPointerCapture(e.pointerId);squeeze()}});
  for(const type of ['pointerup','pointercancel','blur'])key.addEventListener(type,letRoll);
  const press=e=>e.key===' '||e.key==='Enter';
  key.addEventListener('keydown',e=>{if(press(e)){e.preventDefault();if(!e.repeat)squeeze()}});
  key.addEventListener('keyup',e=>{if(press(e)){e.preventDefault();letRoll()}});
  // A screen reader presses without a finger or a key, so it switches instead.
  key.addEventListener('click',e=>{if(!e.detail){if(brake.held)letRoll();else squeeze()}});
}

// The road follows the finger, then settles on the nearest of three slopes.
function tiltRoad(grade){
  cancelAnimationFrame(tiltFrame);
  tilt=grade;
  const nearest=nearestSlope(grade);
  if(nearest!==bike.grade){bike.grade=nearest;saveBike();actions.click(true)}
  drawRide();
}
function settleRoad(target){
  const from=tilt??bike.grade;
  if(target!=null&&target!==bike.grade){bike.grade=target;saveBike();actions.click(true)}
  const start=performance.now();
  cancelAnimationFrame(tiltFrame);
  function ease(now){
    const left=smallMotion.matches?0:Math.max(0,1-(now-start)/240);
    tilt=left?bike.grade+(from-bike.grade)*left**2:null;
    drawRide();
    if(left)tiltFrame=requestAnimationFrame(ease);
  }
  ease(start);
}

function advice(lastPart){
  if(actions.mission()){actions.guide();return}
  let tip='Grab the pedals and turn them to ride. Then drag the motor, battery and controller onto your bike.';
  const missing=Object.keys(kitOptions).filter(key=>!bike[key]);
  if(missing.length<3)tip=missing.length?'Next, fit the '+kitLabels[missing[0]].toLowerCase()+'. You need all three parts to go electric.':
    'Test your e-bike on different hills. Climb gear gives more push at the wheel.';
  if(lastPart&&attached(bike))tip=facts[lastPart];
  if(running&&attached(bike))tip='The battery sends energy through the controller. The motor turns the back wheel.';
  if(running&&hand)tip='You’re pedaling! One turn takes you further in Fast gear. Let go to coast.';
  else if(running&&!attached(bike))tip='Sparky is pedaling. Compare this speed with the motor on the same road.';
  if(running&&brake.held)tip=attached(bike)?'The brake slows the wheel and the motor takes a rest. Let go to speed up again.':'The brake rubs on the wheel and slows it down.';
  if(stopNote)tip=stopNote;
  if(estimateNow.stalled)tip='This hill needs more push. Try Climb gear, a stronger motor or a gentler road.';
  $('#bike-guide').innerHTML=buddy(estimateNow.stalled?'sad':'happy')+
    `<div class="bubble ${estimateNow.stalled?'warning':''}"><div><strong>${estimateNow.stalled?'Too steep!':'Sparky’s tip'}</strong><p>${tip}</p></div><button class="tip-next" aria-label="About the bike" data-action="bikeStats">${icon('info')}</button></div>`;
}
function updateBike(lastPart){
  estimateNow=estimate(bike);
  const active=attached(bike);
  let count=0;
  for(const [key,name] of Object.entries(kitLabels)){
    const fitted=!!bike[key];
    if(fitted)count++;
    $('[data-socket='+key+']').setAttribute('visibility',fitted?'hidden':'visible');
    $('#installed-'+key).setAttribute('visibility',fitted?'visible':'hidden');
    const button=$('.attach[data-part="'+key+'"]');
    button.setAttribute('aria-pressed',String(fitted));
    button.setAttribute('aria-label',(fitted?'Remove ':'Fit ')+name);
    button.innerHTML=icon(fitted?'check':'plus',16)+(fitted?'Fitted':'Fit');
  }
  $('#kit-count').textContent=count+' / 3';
  $('#drive-wires').setAttribute('visibility',active?'visible':'hidden');
  for(const b of document.querySelectorAll('#bike [data-value]')){
    const field=b.dataset.part||b.dataset.action;
    b.setAttribute('aria-pressed',String(String(bike[field])===b.dataset.value));
  }
  $('#predicted').textContent=estimateNow.speed.toFixed(1)+' km/h';
  $('#torque').textContent=estimateNow.torque.toFixed(1)+' Nm';
  $('#range').textContent=active?Math.round(estimateNow.range)+' km':'No pack';
  if(!active&&bike.battery)$('#range').textContent='Pedals';
  $('#drive-label').textContent=active?'Electric':'Pedals';
  $('[data-action=pedals]').disabled=!count;
  $('.bike-track').classList.toggle('powered',active);
  updateRider();
  advice(lastPart);
}
function updateRider(){
  const hasRider=running||ride.distance>0;
  $('#rider').setAttribute('visibility',hasRider?'visible':'hidden');
  $('#rider-behind').setAttribute('visibility',hasRider?'visible':'hidden');
  const btn=$('[data-action=ride]');
  btn.innerHTML=icon(running?'stop':'play',19)+(running?'Stop ride':attached(bike)?'Electric ride':'Pedal ride');
  $('.bike-track').classList.toggle('riding',running);
  btn.classList.toggle('stop',running);
  const key=$('.brake-key');
  if(!running&&key===document.activeElement)btn.focus({preventScroll:true});
  key.hidden=!running;
  drawRide();
}
function drawRide(){
  $('#speed').textContent=(ride.speed*3.6).toFixed(1);
  $('#distance').textContent=ride.distance<1000?Math.floor(ride.distance)+' m':(ride.distance/1000).toFixed(2)+' km';
  animatePosition(smallMotion.matches?0:ride.distance,tilt??bike.grade,attached(bike),crank);
  const goal=actions.mission()?.stop,away=goal?goal.at-ride.distance:null;
  if(goal)$('#drive-label').textContent=away>0?'Stop in '+Math.ceil(away)+' m':-away<=goal.room?'Stop now!':'Too far!';
  // The scenery stands still for reduced motion, so the countdown leads.
  placeStopBox(smallMotion.matches?null:away);
}
function step(t){
  if(!running)return;
  const dt=Math.max(0,Math.min(.08,(t-last)/1000));
  last=t;
  if(brake.held)brake.amount=Math.min(1,brake.amount+dt/.15);
  if(hand)coast(dt);
  else{
    const before=ride.distance;
    ride=advance(ride,bike,dt,brake.amount);
    if(!smallMotion.matches)crank+=(ride.distance-before)*1.1;
    if(attached(bike))actions.hum(ride.speed);
  }
  if(brake.held&&brake.from&&!ride.speed)noteStop();
  if(hand||!smallMotion.matches||t-clock>200){drawRide();clock=t}
  if(hand){
    if(!hand.held&&ride.speed<.05){stopBike();return}
    frame=requestAnimationFrame(step);return;
  }
  if(ride.energy>=bike.battery*10&&attached(bike)){stopBike();actions.notify('Battery empty. Start another ride to recharge.');return}
  if(actions.mission()&&actions.check(bike,{...ride,goalDistance:ride.distance-goalDistance})){
    stopBike();return;
  }
  if(estimateNow.stalled&&ride.speed<=0){stopBike();actions.notify('This gear can’t climb that hill.');return}
  frame=requestAnimationFrame(step);
}
function startBike(){
  if(running){stopBike();return}
  if(estimateNow.stalled){actions.notify('Try a lower gear or a gentler hill.');return}
  running=true;last=performance.now();ride=zero();goalDistance=0;stopNote='';
  updateRider();advice();
  frame=requestAnimationFrame(step);
}
export function stopBike(){
  if(!running)return;
  running=false;hand=null;cancelAnimationFrame(frame);
  letRoll();
  ride.speed=0;
  actions.quiet();
  updateRider();advice();
}
export function handleBike(button){
  const {action,part,value}=button.dataset;
  if(action==='ride'){startBike();return}
  if(action==='aboutKit'){
    actions.modal(kitLabels[part],`<p>${facts[part]}</p><p class="small">Tap Fit to install it, or pick a setting to fit it and change it in one go.</p><button class="primary wide" data-action="dismiss">Got it</button>`);return;
  }
  if(action==='bikeStats'){
    actions.modal('How the bike works',`<ul class="steps">
      <li>${icon('energy')}<span><b>Top speed</b> is where the push from your pedals or motor balances air, hills and rolling resistance.</span></li>
      <li>${icon('reset')}<span><b>Start torque</b> is the turning force at the wheel when the bike sets off. Try Climb gear for more push.</span></li>
      <li>${icon('bolt')}<span><b>Battery range</b> is how far a full 10 Ah pack might go at that speed. Each test starts full.</span></li>
      <li>${icon('hand')}<span><b>Brake</b> by holding the front wheel or the Brake button. The motor rests while you brake. Doubling your speed takes about four times the room to stop.</span></li>
      <li>${icon('tune')}<span><b>Controller</b> limits battery current to 15 A and scales the power. A small pack can limit a big motor.</span></li>
      </ul><p class="safety">These are pretend rides with estimated numbers. A real e-bike needs an adult mechanic, safe brakes and a helmet.</p><button class="primary wide" data-action="dismiss">Got it</button>`);return;
  }
  if(action==='gear')bike.gear=value;
  else if(action==='grade'){
    const from=tilt??bike.grade;
    bike.grade=Number(value);tilt=from;
  }
  else if(action==='attach'||action==='fit'){
    if(running)stopBike();ride=zero();
    bike[part]=action==='attach'?(bike[part]?0:startingKit(part)):Number(value);
  }else if(action==='pedals'){
    stopBike();bike=bikeSettings();ride=zero();
  }else return;
  saveBike(part);
  if(action==='grade')settleRoad();
}
