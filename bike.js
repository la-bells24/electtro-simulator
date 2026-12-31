import {landscape,bikePainter,placeStopBox,placeFinish,motorUnit,controllerUnit,batteryPack} from './bike-art.js?v=visibility-20261231';
import {bikeSettings,attached,drive,estimate,advance,slowed,kitOptions} from './bike-model.js?v=visibility-20261231';
import {bikeTouch,nearestSlope} from './bike-touch.js?v=visibility-20261231';
import {icon,buddy} from './icons.js?v=visibility-20261231';
import {watchPicture} from './feel.js?v=visibility-20261231';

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
let animatePosition,viewObserver,inView=true;
let goalDistance=0,bike,ride=zero(),running=false,paused=false,frame=0,last=0,clock=0,estimateNow,actions,throttle=0;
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
  viewObserver?.disconnect();
  bike=bikeSettings(saved);actions=callbacks;
  ride=zero();running=false;paused=false;inView=true;hand=null;crank=.65;tilt=null;stopNote='';throttle=0;
  brake={held:false,amount:0,from:null};
  cancelAnimationFrame(tiltFrame);
  $('#bike').innerHTML=`
  <section class="panel bike-kit">
    <div class="kit-heading"><h2>${icon('tune',25)} Motor kit</h2><span id="kit-count"></span></div>
    <p>Fit all three parts to go electric.</p>
    ${Object.keys(kitLabels).map(kitRow).join('')}
    <div class="gears"><h3>Gears</h3><div class="choices" role="group" aria-label="Gears">${optionButtons(gears,'gear')}</div></div>
    <button class="secondary wide" data-action="pedals">${icon('reset',18)} Back to pedals</button>
  </section>
  <div class="bike-main">
    <div class="bike-track panel">
      <div class="track-top">
        <div class="track-speed">
          <div><span id="speed">0.0</span> <b>km/h</b></div>
          <div id="course" hidden><span id="target"></span><progress aria-labelledby="target" max="1" value="0"></progress></div>
        </div>
        <div class="trip"><strong id="distance">0 m</strong>
          <span id="drive-label"></span>
          ${actions.mission()?.stop?'<span class="sr" id="stop-cue" role="status"></span>':''}
        </div>
      </div>
      <div class="bike-picture">
        ${landscape(actions.mission()?.course?.[0]?.metres)}
        <div class="throttle-control" hidden>
          <span aria-hidden="true">${icon('bolt',16)}<b id="throttle-readout">0%</b></span>
          <div class="lever">
            <input id="throttle" type="range" min="0" max="100" step="5" value="0" aria-label="Motor power" aria-orientation="vertical" aria-describedby="lever-help">
            <span id="lever-help" class="sr">Raise to ride. Use the up and down arrows to change power. Home coasts and End gives full power.</span>
          </div>
        </div>
      </div>
      <div class="track-buttons">
        <div class="choices terrain" aria-label="Road" role="group">${optionButtons(terrain,'grade')}</div>
        <button class="brake-key" aria-pressed="false" title="Press and hold to brake" hidden>${icon('hand',19)}Brake</button>
        <button class="secondary pause-key" data-action="pauseRide" hidden></button>
        <button class="primary" data-action="ride"></button>
      </div>
    </div>
    <section class="panel bike-stats" aria-label="Bike readings">
      <button data-action="bikeStats"><i>${icon('energy',28)}</i><span><span id="speed-label">Top speed</span> <strong id="predicted"></strong></span></button>
      <button data-action="bikeStats"><i id="drive-icon"></i><span id="launch">Start torque <strong id="torque"></strong></span><span id="draw" hidden>Battery use <strong id="watts"></strong></span></button>
      <button data-action="bikeStats"><i>${icon('bolt',28)}</i><span>Battery range <strong id="range"></strong></span></button>
    </section>
    <div id="bike-guide"></div>
  </div>`;
  animatePosition=bikePainter($('.track-drawing'));
  if(!actions.mission()?.stop)$('#drive-label').setAttribute('role','status');
  bikeTouch($('#bike'),{
    art,get:()=>bike,
    fit:part=>fitPart(part,bike[part]||startingKit(part)),
    remove:part=>{fitPart(part,0);actions.notify(kitLabels[part]+' taken off.')},
    next:part=>fitPart(part,kitOptions[part][(kitOptions[part].indexOf(bike[part])+1)%3]),
    crank:{grab:grabPedals,turn:turnPedals,release:releasePedals},
    road:{tilt:tiltRoad,settle:settleRoad},
    brake:{ready:()=>running&&!paused,squeeze,release:letRoll}
  });
  brakeKey($('.brake-key'));
  $('#throttle').addEventListener('input',moveLever);
  viewObserver=watchPicture($('.bike-picture'),visible=>{
    inView=visible;
    if(!running||paused)return;
    if(visible)continueRide();
    else suspendRide();
  });
  updateBike();
}

// The lever belongs to this ride. Moving it starts the bike directly.
function moveLever(e){
  const power=e.target.valueAsNumber/100;
  if(!running){
    if(power>0)startBike(power);
    return;
  }
  const changedMode=(power===0)!==(throttle===0);
  if(Math.floor(power*4)!==Math.floor(throttle*4))actions.tick();
  throttle=power;
  if(power&&actions.mission()?.course?.[ride.stage]?.metres)ride.progress=0;
  if(changedMode||stopNote){stopNote='';advice()}
  showLever();
  drawRide();
}
function showLever(){
  const value=Math.round(throttle*100);
  const lever=$('#throttle');
  if(lever.valueAsNumber!==value)lever.value=value;
  lever.setAttribute('aria-valuetext',value?value+'% power':'0%, coast');
  $('#throttle-readout').textContent=value+'%';
  $('.lever').style.setProperty('--power',value+'%');
  // At rest, compare kits at full power. Riding, compare the speeds and
  // distances a full pack could sustain at the selected lever position.
  const live=running&&attached(bike);
  const predicted=live?estimate(bike,throttle):estimateNow;
  const off=live&&!throttle;
  $('#speed-label').textContent=live?'Cruise speed':'Top speed';
  $('#predicted').textContent=off?'—':predicted.speed.toFixed(1)+' km/h';
  $('#range').textContent=off?'—':attached(bike)?Math.round(predicted.range)+' km':bike.battery?'Pedals':'No pack';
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
  if(paused)return;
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
    if(!running){running=true;continueRide()}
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
  if(!running||paused||brake.held)return;
  brake={held:true,amount:0,from:ride.speed>.5?{...ride}:null};
  if(ride.progress)ride.progress=0;
  stopNote='';
  actions.click(true);showBrake();advice();
}
function letRoll(){
  if(!brake.held)return;
  brake.held=false;brake.amount=0;
  actions.click(false);showBrake();
  if(running)advice();
}
function showBrake(){
  $('.bike-track').classList.toggle('braking',brake.held);
  $('.brake-key').setAttribute('aria-pressed',brake.held);
  if(running)drawRide();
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
  for(const type of ['pointerup','pointercancel','lostpointercapture','blur'])key.addEventListener(type,letRoll);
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
    'Lift the orange lever to ride. Pull it down to coast, or hold the front wheel to brake.';
  if(lastPart&&attached(bike))tip=facts[lastPart]+' Lift the orange lever to ride!';
  if(running&&attached(bike))tip=throttle?
    'Try half power, then full power. Watch the speed and the watts drawn from the battery.':
    'At 0% the wheels can roll with the motor off. Just 5 watts keep the controller awake. Lift the lever to speed up.';
  if(running&&hand)tip='You’re pedaling! One turn takes you further in Fast gear. Let go to coast.';
  else if(running&&!attached(bike))tip='Sparky is pedaling. Compare this speed with the motor on the same road.';
  if(running&&brake.held)tip=attached(bike)?'The brake slows the wheel and the motor takes a rest. Let go to use the lever again.':'The brake rubs on the wheel and slows it down.';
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
  $('#torque').textContent=estimateNow.torque.toFixed(1)+' Nm';
  $('.throttle-control').hidden=!active;
  $('#course').hidden=!actions.mission()?.course;
  $('[data-action=pedals]').disabled=!count;
  $('.bike-track').classList.toggle('powered',active);
  updateRider();
  advice(lastPart);
}
function showPause(){
  const button=$('.pause-key');
  button.hidden=!running;
  const text=paused?'Resume':'Pause';
  button.innerHTML=icon(paused?'play':'pause',17)+text;
  button.setAttribute('aria-label',text+' ride');
  $('.brake-key').disabled=!!paused;
  $('.bike-track').classList.toggle('paused',!!paused);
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
  if(!running&&document.activeElement.matches('.brake-key,.pause-key'))btn.focus({preventScroll:true});
  key.hidden=!running;
  showPause();
  const live=running&&attached(bike);
  $('#drive-icon').innerHTML=icon(live?'current':'reset',28);
  $('#launch').hidden=live;
  $('#draw').hidden=!live;
  showLever();
  drawRide();
}
function showText(selector,text){
  const node=$(selector);
  if(node.textContent!==text)node.textContent=text;
}
// Give the next move only when it changes. The bar can fill continuously
// without asking a screen reader to announce a new number every frame.
function courseCue(course,kmh){
  const stage=ride.stage??0,leg=course[stage],progress=ride.progress||0;
  const meter=$('#course progress');
  const fraction=leg?progress/(leg.metres||leg.seconds):1;
  if(meter.value!==fraction)meter.value=fraction;
  $('.track-speed').classList.toggle('on-target',meter.value>0);
  const glide=course[0].metres;
  if(glide){
    const remaining=progress&&!smallMotion.matches?glide-progress:null;
    placeFinish(leg?remaining:0);
  }
  if(!leg){showText('#target',glide?glide+' / '+glide+' m':'Both speeds!');return 'Well done!'}
  showText('#target',leg.metres?Math.floor(progress)+' / '+leg.metres+' m':
    (stage+1)+'/'+course.length+' · '+leg.low+'–'+leg.high+' km/h');
  if(!attached(bike))return 'Fit the kit';
  if(brake.held)return 'Release brake';
  if(estimateNow.stalled)return 'Try Flat';
  if(!running||(!throttle&&!ride.speed))return 'Lift the lever';
  if(leg.metres){
    if(!throttle)return 'Coasting';
    if(bike.grade)return 'Try Flat';
    return kmh>=12?'Pull to 0%':'Speed up';
  }
  if(kmh>leg.high)return 'Slow down';
  if(kmh<leg.low&&estimateNow.speed<leg.low)return bike.grade?'Try Flat':'Try a faster kit';
  if(kmh<leg.low)return 'Speed up';
  return 'Hold for '+leg.seconds+' s';
}
function drawRide(){
  const electric=attached(bike),kmh=(ride.speed*3.6).toFixed(1);
  showText('#speed',kmh);
  showText('#distance',ride.distance<1000?Math.floor(ride.distance)+' m':(ride.distance/1000).toFixed(2)+' km');
  animatePosition(smallMotion.matches?0:ride.distance,tilt??bike.grade,electric,crank);
  const motor=running&&electric?drive(bike,ride.speed,brake.held?0:throttle):null;
  $('.bike-track').classList.toggle('driving',inView&&!paused&&!!motor?.force);
  let label=electric?'Electric':'Pedals';
  if(motor){
    showText('#watts',Math.round(motor.watts)+' W');
    if(inView&&!paused)actions.hum(motor.force?ride.speed:0);
    if(!ride.speed&&motor.acceleration<=0)label=throttle?'More power':'Lift the lever';
    else if(!motor.force)label='Coasting';
  }
  if(brake.held)label='Braking';
  const mission=actions.mission(),goal=mission?.stop,away=goal?goal.at-ride.distance:null;
  if(goal)label=away>0?'Stop in '+Math.ceil(away)+' m':-away<=goal.room?'Stop now!':'Too far!';
  if(mission?.course)label=courseCue(mission.course,Number(kmh));
  if(paused==='manual')label='Paused';
  showText('#drive-label',label);
  // The scenery stands still for reduced motion, so the countdown leads.
  if(goal){
    placeStopBox(smallMotion.matches?null:away);
    // Announce distance at ten-meter intervals, then the box itself.
    showText('#stop-cue',away>0&&!paused?Math.ceil(away/10)*10+' meters to go':label);
  }
}
function step(t){
  if(!running||paused||!inView)return;
  const dt=Math.max(0,Math.min(.08,(t-last)/1000));
  last=t;
  if(brake.held)brake.amount=Math.min(1,brake.amount+dt/.15);
  if(hand)coast(dt);
  else{
    const before=ride.distance,stage=ride.stage??0,course=actions.mission()?.course;
    ride=advance(ride,bike,dt,brake.amount,throttle,course);
    if(course&&ride.stage>stage&&ride.stage<course.length)actions.click(true);
    if(!smallMotion.matches)crank+=(ride.distance-before)*1.1;
  }
  if(brake.held&&brake.from&&!ride.speed)noteStop();
  if(hand||!smallMotion.matches||t-clock>200){drawRide();clock=t}
  if(hand){
    if(!hand.held&&ride.speed<.05){stopBike();return}
    frame=requestAnimationFrame(step);return;
  }
  if(ride.energy>=bike.battery*10&&attached(bike)){stopBike();actions.notify('Battery empty. Start another ride to recharge.');return}
  const mission=actions.mission();
  // Replaying a finished course still stops on the line, with only one star.
  if(mission&&(actions.check(bike,{...ride,goalDistance:ride.distance-goalDistance})||
     mission.course&&ride.stage===mission.course.length)){
    stopBike();return;
  }
  if(estimateNow.stalled&&ride.speed<=0){stopBike();actions.notify('This gear can’t climb that hill.');return}
  frame=requestAnimationFrame(step);
}
function startBike(power=1){
  if(running){stopBike();return}
  if(estimateNow.stalled){showLever();actions.notify('Try a lower gear or a gentler hill.');return}
  throttle=attached(bike)?power:0;
  running=true;ride=zero();goalDistance=0;stopNote='';
  updateRider();advice();
  continueRide();
}
function suspendRide(){
  cancelAnimationFrame(frame);
  if(hand)hand.held=false;
  letRoll();
  actions.quiet();
  $('.bike-track').classList.remove('driving');
}
function continueRide(){
  if(!inView)return;
  last=performance.now();
  frame=requestAnimationFrame(step);
}
// Closing a hint can resume its own pause. It must never undo a deliberate
// pause or restart the motor just because the player returned to this tab.
export function pauseBike(reason='manual'){
  if(!running||paused==='manual'||paused===reason)return;
  paused=reason;
  suspendRide();
  showPause();
  drawRide();
}
export function resumeBike(reason='manual'){
  if(paused!==reason||document.hidden)return;
  paused=false;
  showPause();
  drawRide();
  continueRide();
}
export function stopBike(){
  if(!running)return;
  running=false;paused=false;hand=null;cancelAnimationFrame(frame);
  letRoll();
  ride.speed=0;throttle=0;
  const course=actions.mission()?.course;
  if(course&&ride.stage!==course.length){ride.stage=0;ride.progress=0}
  actions.quiet();
  updateRider();advice();
}
export function handleBike(button){
  const {action,part,value}=button.dataset;
  if(action==='pauseRide'){
    if(paused)resumeBike();else pauseBike();
    return;
  }
  if(action==='ride'){startBike();return}
  if(action==='aboutKit'){
    actions.modal(kitLabels[part],`<p>${facts[part]}</p><p class="small">Tap Fit to install it, or pick a setting to fit it and change it in one go.</p><button class="primary wide" data-action="dismiss">Got it</button>`);return;
  }
  if(action==='bikeStats'){
    actions.modal('How the bike works',`<ul class="steps">
      <li>${icon('tune')}<span><b>Lift the orange lever</b> to ride. Use the arrow keys or tap any mark. At 0% the motor rests and you coast. Electric ride starts at 100%.</span></li>
      <li>${icon('energy')}<span><b>Top speed</b> is how fast you can go at full power. While riding, <b>cruise speed</b> shows where your speed will settle if you leave the lever alone.</span></li>
      <li>${icon('reset')}<span><b>Start torque</b> is the turning force at the wheel when the bike sets off. Try Climb gear for more push.</span></li>
      <li>${icon('current')}<span><b>Battery use</b> shows watts drawn right now. When you coast or brake, just 5 W keep the controller awake.</span></li>
      <li>${icon('bolt')}<span><b>Battery range</b> is how far a full 10 Ah pack might go at that steady speed. Try half power and see how far you could ride.</span></li>
      <li>${icon('hand')}<span><b>Brake</b> by holding the front wheel or the Brake button. The motor rests while you brake. Doubling your speed takes about four times the room to stop.</span></li>
      <li>${icon('pause')}<span><b>Pause</b> keeps your speed, distance and challenge progress. Tap <b>Resume</b> to continue, or <b>Stop ride</b> to end the ride.</span></li>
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
