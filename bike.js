import {landscape,animatePosition,motorUnit,controllerUnit,batteryPack} from './bike-art.js?v=burnout-20261226';
import {bikeSettings,attached,estimate,advance,kitOptions} from './bike-model.js?v=burnout-20261226';
import {icon,buddy} from './icons.js?v=burnout-20261226';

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
  ride=zero();running=false;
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
  updateBike();
}

function advice(lastPart){
  if(actions.mission()){actions.guide();return}
  let tip='Try a pedal ride first. Then add the motor, battery and controller to power your bike.';
  const missing=Object.keys(kitOptions).filter(key=>!bike[key]);
  if(missing.length<3)tip=missing.length?'Next, fit the '+kitLabels[missing[0]].toLowerCase()+'. You need all three parts to go electric.':
    'Test your e-bike on different hills. Climb gear gives more push at the wheel.';
  if(lastPart&&attached(bike))tip=facts[lastPart];
  if(running&&attached(bike))tip='The battery sends energy through the controller. The motor turns the back wheel.';
  if(running&&!attached(bike))tip='Sparky is pedaling. Compare this speed with the motor on the same road.';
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
  drawRide();
}
function drawRide(){
  $('#speed').textContent=(ride.speed*3.6).toFixed(1);
  $('#distance').textContent=ride.distance<1000?Math.floor(ride.distance)+' m':(ride.distance/1000).toFixed(2)+' km';
  animatePosition(smallMotion.matches?0:ride.distance,bike.grade,attached(bike));
}
function step(t){
  if(!running)return;
  const dt=Math.max(0,Math.min(.08,(t-last)/1000));
  last=t;
  ride=advance(ride,bike,dt);
  if(!smallMotion.matches||t-clock>200){drawRide();clock=t}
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
  running=true;last=performance.now();ride=zero();goalDistance=0;
  updateRider();advice();
  frame=requestAnimationFrame(step);
}
export function stopBike(){
  if(!running)return;
  running=false;cancelAnimationFrame(frame);
  ride.speed=0;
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
      <li>${icon('tune')}<span><b>Controller</b> limits battery current to 15 A and scales the power. A small pack can limit a big motor.</span></li>
      </ul><p class="safety">These are pretend rides with estimated numbers. A real e-bike needs an adult mechanic, safe brakes and a helmet.</p><button class="primary wide" data-action="dismiss">Got it</button>`);return;
  }
  if(action==='gear')bike.gear=value;
  else if(action==='grade')bike.grade=Number(value);
  else if(action==='attach'||action==='fit'){
    if(running)stopBike();ride=zero();
    bike[part]=action==='attach'?(bike[part]?0:kitOptions[part][part==='controller'?2:1]):Number(value);
  }else if(action==='pedals'){
    stopBike();bike=bikeSettings();ride=zero();
  }else return;
  goalDistance=ride.distance;
  actions.save({...bike});
  updateBike(part);
}
