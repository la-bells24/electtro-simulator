import {gripMarks} from './bike-touch.js?v=visibility-20261231';
// The wheel centers, crank, pedals and the road are all in one coordinate
// system. The rider's two knees follow the crank using two rigid links.
const many=(n,draw)=>Array.from({length:n},(_,i)=>draw(i)).join('');
const spoke=n=>`<path transform="rotate(${30*n})" d="M0-8 2-73"/>`;
function wheel(cx){
  return `<g transform="translate(${cx} 352)">
  <circle r="79" fill="none" stroke="#152d4a" stroke-width="14"/>
  <circle r="79" fill="none" stroke="#375273" stroke-width="8"/>
  <circle r="72" fill="none" stroke="#f5fdff" stroke-width="4"/>
  <circle r="69" fill="none" stroke="#2d4a69" stroke-width="2"/>
  <g class="wheel-spokes">
    <circle r="81" stroke="#182d48" stroke-width="5" stroke-dasharray="4 9" fill="none"/>
    <g stroke="#425a76" stroke-width="1.9" fill="none">${many(12,spoke)}</g>
    <path d="M-1-81a81 81 0 0 1 46 14" fill="none" stroke="#718398" stroke-width="3"/>
    <rect x="-6" y="43" width="12" height="21" fill="#ffb21c" rx="4" stroke-width="2.2"/>
  </g>
  <circle r="11" fill="#b0d4ec" stroke-width="4"/>
  </g>`;
}
function leg(id){
  return `<g id="leg-${id}">
    <path class="leg-edge" fill="none" stroke-width="25"/>
    <path class="leg-inner" fill="none" stroke="${id==='front'?'#ebf8ff':'#8eb6db'}" stroke-width="15"/>
    <circle class="joint" r="11" fill="#398aea" stroke-width="4"/>
    <g class="foot">
      <path d="M-12 0v-8q3-6 11-4l18 5q8 2 6 11h-31Z" stroke-width="4" fill="#ffa324"/>
      <path d="M-11 5h36" stroke-width="6"/>
    </g>
  </g>`;
}
export const batteryPack=`<g stroke-width="4">
  <rect x="-43" y="-14" width="88" height="31" rx="8" fill="#1e4779"/>
  <rect x="-43" y="-18" width="88" height="30" rx="8" fill="#2487f3"/>
  <path d="M-34-12h58" stroke="#80dbff" stroke-width="3"/>
  <rect x="29" y="-18" width="16" height="31" rx="4" fill="#193653"/>
  <path d="M-34-4h18m-18 6h18" stroke="#72ff99" stroke-width="3"/>
  <path fill="#ffdf2c" stroke-width="1.8" d="M4-14h12L7-5h9L1 10l4-10h-9Z"/>
</g>`;
export const motorUnit=`<g stroke-width="4"><circle r="30" fill="#899fbf"/><circle r="26" stroke-width="2" fill="#dfefff"/>
  <path d="M-20-6q5-13 19-14" stroke="#fff" fill="none"/>
  <circle r="15" fill="#ffb722"/><circle r="6" fill="#fff" stroke-width="3"/>
  ${many(6,i=>`<circle transform="rotate(${i*60})" cy="21" r="2.2" fill="#142c4a" stroke="none"/>`)}</g>`;
export const controllerUnit=`<g stroke-width="4">
  <rect x="-23" y="-16" height="32" width="46" rx="7" fill="#586b88"/>
  <rect x="-23" y="-21" height="30" width="46" rx="7" fill="#1b405c"/>
  <rect x="-17" y="-16" height="14" width="34" rx="3" fill="#75ffbf" stroke="none"/>
  <path d="M-11-9h3m5 0h3m5 0h6" stroke-width="4"/>
  <circle cx="12" cy="4" r="2.7" fill="#ff983e" stroke="none"/>
</g>`;
const body=`<g stroke-width="5">
  <path fill="#6cbaff" d="M356 214q-9-49 28-70l50 8q-20 34-25 65-12 24-41 19Z"/>
  <rect x="352" y="163" width="24" height="48" rx="10" fill="#f79519" transform="rotate(22 363 187)"/>
  <path d="M373 194q13-47 35-43t22 17l-19 45-41-6Z" fill="#f5fcff"/>
  <path d="M372 195l39 8 4 17-50-6Z" fill="#1f7cea"/>
  <path d="M400 176l46 43 60-3" stroke-width="24" fill="none"/>
  <path d="M400 176l46 43 60-3" stroke="#fff" stroke-width="15" fill="none"/>
  <circle cx="446" cy="219" r="10" fill="#ffbd2c" stroke-width="4"/>
  <circle cx="508" cy="215" r="14" fill="#2e89f6"/>
  <g transform="rotate(7 414 105)">
    <rect x="353" y="69" width="124" height="96" rx="40" fill="#bce1ff"/>
    <rect x="353" y="66" width="124" height="87" rx="38" fill="#fafdff"/>
    <rect x="380" y="85" width="89" height="59" rx="24" fill="#203354"/>
    <path d="M387 111q3-21 22-21h35q14 1 18 10-41-9-75 11Z" fill="#3c5880" stroke="none"/>
    <g stroke="#66ffff" stroke-width="9"><path d="M407 107v10m38-10v10" /></g>
    <path d="M419 120q7 10 14 0" stroke="#92faff" fill="none" stroke-width="4"/>
    <path d="M394 123h5m53 0h5" stroke="#fe8084"/>
    <rect x="341" y="92" width="27" height="39" rx="11" fill="#2a89ff"/>
    <path d="m358 98 19 50q9 11 30 11" stroke="#183456" stroke-width="8" fill="none"/>
    <path d="M342 97q-5-68 62-68 57-2 72 37l20 5q8 5-1 10-70-13-153 16Z" fill="#ffad19"/>
    <path d="M350 84q6-52 59-51 39 1 57 29-70-6-116 22Z" fill="#ffda36" stroke="none"/>
    <path d="M359 60q14-21 52-22" fill="none" stroke="#fff6a8" stroke-width="7"/>
    <path d="M378 69l11-15m7 12 10-15m9 12 9-13" stroke-width="7"/>
  </g>
</g>`;

export function bikeDrawing(){
  return `<g id="bike-tilt" transform="rotate(0 420 438)" stroke="#153252" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">
  <ellipse cx="420" cy="438" rx="272" ry="10" fill="#193f6055" stroke="none"/>
  ${wheel(268)}${wheel(565)}
  <g id="rider-behind" visibility="hidden">${leg('back')}</g>
  <path fill="#9bc6e4" d="M371 215 396 220 418 350h-14Z"/>
  <path d="M501 213h28m-21 3 24 47" stroke-width="14"/>
  <path d="M510 220l16 46" stroke="#b1d5ea" stroke-width="6"/>
  <path d="M369 218h45q6 0 8 6t-34 8h-22q-10-1-10-10t13-4Z" fill="#273a56"/>
  <path d="M365 221h24" stroke="#627999" stroke-width="3"/>
  <path d="M268 352 385 248l26 104H268Zm117-104 137-2-111 106m118-110q1 55 36 110" fill="none" stroke-width="19"/>
  <path d="M268 352 385 248l26 104H268Zm117-104 137-2-111 106m118-110q1 55 36 110" fill="none" stroke="#f7572e" stroke-width="11"/>
  <path d="M280 339 382 248l25 101m-16-104 127-2-107 103m116-101q1 49 33 102" fill="none" stroke="#ffac57" stroke-width="4"/>
  <path d="M437 249h26m-32 0h-5" stroke="white" stroke-width="6"/>
  <path d="M263 340l148-12a24 24 0 0 1 0 48l-148-13q-16-14 0-23Z" fill="none" stroke="#344865" stroke-width="6"/>
  <path d="M263 340l148-12a24 24 0 0 1 0 48l-148-13q-16-14 0-23Z" fill="none" stroke="#ccdff2" stroke-dasharray="4 6" stroke-width="2.5"/>
  <circle cx="411" cy="352" r="22" fill="#7c91af"/>
  <circle cx="411" cy="352" r="15" fill="#cce9ff"/>
  <circle cx="268" cy="352" r="9" fill="#fbfcff"/>
  <circle cx="565" cy="352" r="7" fill="#fbfcff"/>
  <path d="M544 248h8v13h-9Z" fill="#ffe15c"/>
  <path d="M496 215h16" fill="none" stroke-width="11"/>
  <g id="drive-wires" visibility="hidden"><path d="M268 352q15-27 67-27l59-10 74-25q65-41 63-80" fill="none" stroke="#172d4d" stroke-width="7"/>
  <path d="M268 352q15-27 67-27l59-10 74-25q65-41 63-80" fill="none" stroke="#32f7ff" stroke-width="3" stroke-dasharray="2 10" class="battery-flow"/></g>
  <g id="installed-motor" transform="translate(268 352)">${motorUnit}</g>
  <g id="installed-battery" transform="translate(452 292) rotate(-42)">${batteryPack}</g>
  <g id="installed-controller" transform="translate(535 201) rotate(14)">${controllerUnit}</g>
  <path id="pedal-crank" d="M411 319v66" stroke-width="9"/>
  <circle cx="411" cy="352" r="7" fill="#e1eeff"/>
  <path id="pedal-foot" d="M399 319h24m-24 66h24" stroke-width="8"/>
  <g id="rider" visibility="hidden">${body}${leg('front')}</g>
  ${gripMarks}
  </g>`;
}
function cloud(x,y,s){
  return `<path transform="translate(${x} ${y}) scale(${s})" d="M0 0q-13-24 14-27Q18-53 51-44q24-39 57-5 9 10 9 23 28-9 40 12 19-2 22 14Z" fill="#ffffffca"/>`;
}
function fir(x,y,s,color){
  return `<g transform="translate(${x} ${y}) scale(${s})">
    <rect x="-6" y="-35" width="12" height="35" rx="3" fill="#9b6753"/>
    <path d="M-34-23Q-20-40-15-57l-10 1 13-29-6 1 18-42 18 42-6-1 14 29-10-1Q20-40 34-23Z" fill="${color}"/>
    <path d="m0-121-6 36 5-2-10 29 8-2-12 27-17 9h33Z" fill="#fff" opacity=".22"/>
  </g>`;
}
function sceneryLayer(id,draw){
  return `<g id="${id}"><g id="${id}-repeat">${draw}</g><use x="-840" href="#${id}-repeat"/><use x="840" href="#${id}-repeat"/><use x="1680" href="#${id}-repeat"/></g>`;
}
// The yellow box in the stopping challenge. It starts under the front wheel
// and is three meters long. Two signs count down to it.
const metre=48;
const post=(x,text)=>`<g transform="translate(${x} 408)" stroke="#153252" stroke-width="4" stroke-linejoin="round">
  <path d="M0 0v-62" stroke-width="7"/><rect x="-35" y="-94" width="70" height="38" rx="8" fill="#ffd23e"/>
  <text y="-67" text-anchor="middle" font-size="22" font-weight="700" fill="#153252" stroke="none">${text}</text></g>`;
const stopBox=`<g id="stop-box" visibility="hidden">
  <rect x="567" y="414" width="${3*metre-4}" height="54" rx="6" fill="#ffd23e" fill-opacity=".72" stroke="#fff7d0" stroke-width="5"/>
  ${many(5,i=>`<path d="M${578+i*27} 464l18-46" stroke="#fff7d0" stroke-width="7"/>`)}
  ${post(565+3*metre,'STOP')}${post(565-10*metre,'10 m')}${post(565-20*metre,'20 m')}
</g>`;
function moveMarker(id,x){
  const marker=document.getElementById(id);
  const visibility=x==null?'hidden':'visible';
  if(marker.getAttribute('visibility')!==visibility)marker.setAttribute('visibility',visibility);
  if(x==null)return;
  const transform=`translate(${x} 0)`;
  if(marker.getAttribute('transform')!==transform)marker.setAttribute('transform',transform);
}
export function placeStopBox(away){
  moveMarker('stop-box',away!=null&&Math.abs(away)<34?away*metre:null);
}
// Start a fresh stretch of road when the lever drops to zero. Each mark
// passes under the front wheel one meter before the next one.
function coastFinish(metres){
  return `<g id="coast-finish" visibility="hidden">
    <g fill="none" stroke-linejoin="round">
      ${many(metres,i=>`<g transform="translate(${-(i+1)*metre} 438)">
        <path d="m-5-11 11 11-11 11" stroke="#175269" stroke-width="9"/>
        <path d="m-5-11 11 11-11 11" stroke="#75ffd3" stroke-width="4"/>
      </g>`)}
    </g>
    <g fill="#fff" stroke="#153252" stroke-width="4" stroke-linejoin="round">
      <rect x="-17" y="412" width="34" height="57" rx="3"/>
      <path fill="#153252" stroke="none" d="M-15 414H0v13h-15Zm15 13h15v13H0Zm-15 13H0v13h-15Zm15 13h15v14H0Z"/>
      <g transform="translate(21 167)">
        <path d="M0 240V0" stroke-width="8"/>
        <path fill="#ffbd24" d="M0 7h83v60H0Z"/>
        <path d="M5 12h72v50H5Z"/>
        <path fill="#153252" stroke="none" d="M5 12h18v17H5Zm36 0h18v17H41Zm-18 17h18v16H23Zm36 0h18v16H59ZM5 45h18v17H5Zm36 0h18v17H41Z"/>
        <circle r="8" fill="#ffc634"/>
      </g>
    </g>
  </g>`;
}
export function placeFinish(away){
  moveMarker('coast-finish',away==null?null:565+away*metre);
}
export function landscape(coastMetres){
  const mountains=`<path fill="#9ccdef" d="M-1 248 122 128l47 49 72-44 57 59 79-44 105 102 147-111 35 34 82-82 95 157v170H-1Z"/>
    <path fill="#eafdff" d="m68 181 54-53 48 51-32-10-16 17-11-20-19 22Zm625-37 53-53 48 79-36-23-6 9-18-18-18 12-5-12Z"/>
    <path fill="#6eb9d5" d="M0 230q106-96 288-16t341 10q88-46 211 6v155H0Z"/>
    <path fill="#9fd99c" d="M-1 267q151-54 244 6t296-3q168-66 302-3v160H-1Z"/>
    <path fill="#61bc8a" d="M-1 300q87 32 238-12t300 11q157 50 304 1v120H-1Z"/>`;
  const trees=many(20,i=>fir(i*42,362+(i*23)%32,.44+((i*37)%80)/100,['#389f82','#67c492','#278578','#42a899'][i%4]));
  const near=fir(49,393,1.76,'#258c70')+fir(110,381,1.1,'#35ab79')+fir(711,389,1.15,'#269875')+fir(770,394,1.61,'#2fae7f')+
    many(24,i=>`<circle cx="${i*35}" cy="${385+i%7*4}" r="${25+i%3*8}" fill="${['#83cd5c','#b2e369','#7acc64'][i%3]}"/>`);
  const road=many(7,i=>`<rect x="${i*120+10}" y="457" width="74" height="6" rx="3" fill="#fffde6" opacity=".95"/>`)+
    many(17,i=>`<path d="M${i*49} 410l-5-10 8 6 7-12-2 15Z" fill="#67b847"/>`)+
    many(6,i=>`<circle cx="${i*140+30}" cy="400" r="4" fill="#ffffa4"/>`);
  return `<svg class="track-drawing" aria-hidden="true" viewBox="0 0 840 492" preserveAspectRatio="xMidYMax meet">
    <defs>
      <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#75ceff"/><stop offset="1" stop-color="#f4feff"/></linearGradient>
    </defs>
    <rect x="-1000" y="-250" width="3000" height="690" fill="url(#sky)"/>
    <circle cx="627" cy="95" r="52" fill="#ffef82" stroke="#fff4a3" stroke-width="9"/>
    ${sceneryLayer('clouds',cloud(86,143,.86)+cloud(249,74,.5)+cloud(563,163,.6)+cloud(716,89,.7))}
    ${sceneryLayer('mountains',mountains)}
    <g id="incline">
    <rect x="-960" y="335" width="2700" height="210" fill="#84ce58"/>
    ${sceneryLayer('trees',trees)}
    ${sceneryLayer('near',near)}
    <rect x="-960" y="382" width="2720" height="50" fill="#a6df62"/>
    <rect x="-960" y="411" width="2720" height="175" fill="#93a8ba"/>
    <path d="M-960 411h2720" stroke="#efffee" stroke-width="6"/>
    <rect x="-960" y="470" width="2720" height="120" fill="#83c653"/>
    <rect x="-960" y="471" width="2720" height="8" fill="#b5e870"/>
    ${sceneryLayer('pavement',road)}
    ${stopBox}
    ${coastMetres?coastFinish(coastMetres):''}
    </g>
    ${bikeDrawing()}
  </svg>`;
}

// The legs stay still on electric rides. Cache changes per picture so even
// on a fast display the bike only repaints what actually moved.
export function bikePainter(svg){
  const wheels=svg.querySelectorAll('.wheel-spokes');
  const planes=svg.querySelectorAll('#bike-tilt,#incline');
  const layers=[['clouds',.65],['mountains',2.6],['trees',12],['near',23],['pavement',metre]]
    .map(([id,ratio])=>[svg.querySelector('#'+id),ratio]);
  let lastDistance,lastGrade,lastAngle;
  return (distance,grade,motorized,crank)=>{
    if(distance!==lastDistance){
      lastDistance=distance;
      const spin=distance*180/(.31*Math.PI);
      for(const wheel of wheels)wheel.setAttribute('transform','rotate('+spin%360+')');
      for(const [layer,ratio] of layers)layer.setAttribute('transform',`translate(${-(distance*ratio)%840} 0)`);
    }
    if(grade!==lastGrade){
      lastGrade=grade;
      const hill=-Math.atan(grade/100)*180/Math.PI;
      for(const plane of planes)plane.setAttribute('transform',`rotate(${hill} 420 438)`);
    }
    const angle=motorized?.65:crank;
    if(angle!==lastAngle){
      lastAngle=angle;
      poseRider(angle);
    }
  };
}
function poseRider(angle){
  const dx=Math.cos(angle)*34,dy=Math.sin(angle)*34;
  const footpath=[];
  for(const side of ['back','front']){
    const sign=side==='front'?1:-1;
    const x=411+sign*dx,y=352+sign*dy;
    const hx=386,hy=219;
    const ex=x-hx,ey=y-hy;
    const length=Math.hypot(ex,ey);
    const perpendicular=Math.sqrt(Math.max(0,89**2-(length/2)**2));
    const kx=hx+ex/2+ey/length*perpendicular,ky=hy+ey/2-ex/length*perpendicular;
    const leg=document.getElementById('leg-'+side);
    const d=`M${hx} ${hy}L${kx} ${ky} ${x} ${y-6}`;
    leg.querySelectorAll('path[class^=leg]').forEach(el=>el.setAttribute('d',d));
    leg.querySelector('.joint').setAttribute('cx',kx);leg.querySelector('.joint').setAttribute('cy',ky);
    leg.querySelector('.foot').setAttribute('transform',`translate(${x} ${y-5})`);
    footpath.push(`M${x-13} ${y}h27`);
  }
  document.getElementById('pedal-crank').setAttribute('d',`M${411-dx} ${352-dy}l${2*dx} ${2*dy}`);
  document.getElementById('pedal-foot').setAttribute('d',footpath.join(' '));
}
