import {at, bolt, duck, edge, gleam, line, many, pip, rocks, screw, sky, sparky, tower} from './scenery.js?v=visibility-20261231';
import {ironKey, workshop} from './harbor-art.js?v=visibility-20261231';
import {degrees} from './controls.js?v=visibility-20261231';

function magnetScene() {
  const loops = n => many(n, i=>`<path d="M-60 ${-26+60/n*i}q59-18 119-1" fill="none" stroke="#ff9d48" stroke-width="${48/n}"/>`);
  return `${workshop()}
    <g ${line(5)}>
      <rect x="218" y="58" width="454" height="330" rx="28" fill="#385b83"/>
      <rect x="232" y="71" width="426" height="304" rx="16" fill="#163758"/>
      <path d="M263 108h364v240H263Z" fill="#224969"/>
      ${many(6,i=>`<path d="M270 ${123+i*42}h345" stroke="#33577a" stroke-width="8"/>`)}
      <path d="M240 358h411" stroke-width="13"/>
      <path d="M247 352h397" stroke="#91b5c9" stroke-width="12" stroke-dasharray="4 14"/>
      <path d="M262 375h366" stroke="#6187aa" stroke-width="6"/>
      ${many(4,i=>at(243+399*(i%2),88+282*Math.floor(i/2),1.2,screw))}
      <path d="M159 290V75q0-41 41-41h205" stroke-width="16" fill="none"/>
      <path d="M159 290V75q0-41 41-41h205" stroke="#ee604f" stroke-width="8" fill="none"/>
      <path d="M133 290V66q0-52 51-52h331v40" stroke-width="14" fill="none"/>
      <path d="M133 290V66q0-52 51-52h331v40" stroke="#68c1f9" stroke-width="6" fill="none"/>
      <rect x="76" y="235" width="137" height="133" rx="19" fill="url(#amber)"/>
      <rect x="88" y="247" width="113" height="48" rx="9" fill="#193650" stroke-width="3"/>
      <text data-bit="amps" x="144" y="281" text-anchor="middle" font-family="Fredoka,sans-serif" font-size="26" font-weight="600" fill="#7bffda" stroke="none"></text>
      <circle data-bit="trip" cx="112" cy="331" r="13" fill="#60ffb8"/>
      ${at(165,330,1.3,bolt)}
      <path data-bit="cable" stroke-width="11" stroke-dasharray="6 4" fill="none"/>
      <rect x="374" y="27" width="141" height="55" rx="11" fill="url(#aluminum)"/>
      <rect x="385" y="34" width="118" height="41" rx="7" fill="#35597e" stroke-width="3"/>
      ${many(9,i=>`<path d="M${398+i*11} 39l-6 31" stroke="#8fabc1" stroke-width="4"/>`)}
      <g data-bit="magnet">
        <g data-bit="field" fill="none" stroke="#74f4ff" stroke-width="3.5" stroke-dasharray="8 9">
          ${many(3,i=>`<ellipse cx="-48" ry="${62+i*15}" rx="${53+i*16}"/><ellipse cx="48" ry="${62+i*15}" rx="${53+i*16}"/>`)}
        </g>
        <rect x="-43" y="-55" width="86" height="112" rx="8" data-bit="core" fill="url(#aluminum)"/>
        <rect x="-65" y="-43" width="130" height="90" rx="14" fill="#913d41"/>
        <path d="M-63-37v76m126-76v76" stroke="#d85b34" stroke-width="10"/>
        <g data-bit="smallCoil">${loops(4)}</g><g data-bit="midCoil">${loops(7)}</g><g data-bit="bigCoil">${loops(11)}</g>
        <rect x="-71" y="-53" width="142" height="16" rx="6" fill="url(#blueBox)"/>
        <rect x="-71" y="36" width="142" height="16" rx="6" fill="url(#scarlet)"/>
        <path d="M-44-45h39m-39 88h39" stroke="#fff" opacity=".58" stroke-width="4"/>
      </g>
      <g data-bit="key">${at(0,0,1.46,ironKey)}${at(66,-20,1.1,gleam)}</g>
    </g>
    ${sparky(760,312,1.06)}
    <g ${edge}><rect x="676" y="289" width="167" height="95" rx="13" fill="url(#blueBox)"/>
      <path d="M676 323h165v-30H676Z" fill="#75c1ff"/>
      <rect x="746" y="311" width="27" height="23" rx="5" fill="url(#amber)"/>
      <path d="M694 343v22h32m95-22v22h-32" fill="none" stroke="#0c5dba"/>
    </g>`;
}
function drawMagnet(a,k,s,r,t) {
  const closest = 249 - k.gap*2.1;
  const y = closest - (closest-138)*s.height;
  a('magnet','transform',`translate(445 ${y})`);
  a('cable','d',`M427 74V${y-54}M463 74V${y-54}`);
  a('key','transform',`translate(445 ${s.caught?y+82:320-103*s.key})`);
  a('field','opacity',Math.min(0.95,Math.sqrt(r.force)));
  a('field','stroke-dashoffset',-t*32);
  a('core','fill',k.core===1?'#dbf5ff':k.core===0.7?'#8a9bbe':'#da9372');
  a('smallCoil','opacity',k.turns===100?1:0);
  a('midCoil','opacity',k.turns===250?1:0);
  a('bigCoil','opacity',k.turns===500?1:0);
  a('trip','fill',r.trip?'#ff5c45':!r.amps?'#455576':'#64ffb5');
  a('amps','textContent',r.trip?'OFF':r.amps.toFixed(1)+' A');
}

const lamp = `<g ${edge}><path d="M-22 3q-23-47 22-49 46 2 22 49l-8 12h-28Z" fill="#ffe36d"/>
  <path d="M-18-24q1-10 13-12" stroke="white" stroke-width="7"/>
  <path d="M-5 12V0l-7-15 11 6 12-6L5-1v13" stroke="#ac591b" stroke-width="3" fill="none"/>
  <rect x="-17" y="10" width="34" height="21" rx="5" fill="url(#aluminum)"/><path d="M-15 18h30"/>
  <rect x="-30" y="0" width="60" height="14" rx="7" fill="#ff8f35"/>
  <path d="M18 10q13 11 35 2l-7-6 5-8Q26 5 24 0Z" fill="#ff8f35"/>
</g>`;
function prop(x, y, size) {
  return at(x,y,size,`<g ${edge}>
    <rect x="-16" y="-9" width="32" height="34" rx="8" fill="url(#blueBox)"/>
    <path d="M-10 1h20" stroke="#aeffff" stroke-width="3"/>
    <g transform="translate(0 -10) scale(1 0.26)">
      <g data-blade>
        <ellipse rx="64" ry="64" fill="#dcfbff" opacity=".17" stroke="none"/>
        <path d="M-2 0Q-66 32-65 4-57-10 0-5 66-34 65-4 59 9 2 5Z" fill="#86f4ff" stroke-width="6"/>
        <path d="M-54 3v10M54-3v-10" stroke="white" stroke-width="10"/>
      </g>
    </g>
    <circle cy="-10" r="9" fill="url(#amber)"/>
  </g>`);
}
function droneScene() {
  return `${sky('night',{moon:557,horizon:316,town:false})}
    ${rocks(702,370,1.27)}${tower(708,114,1.07)}
    ${rocks(366,403,1.2)}
    <g ${edge}>
      <path d="M585 226v-42h92v42" fill="none" stroke-width="5"/>
      <path d="M590 228l78 39v-39Z" fill="#516790"/>
      <rect x="563" y="216" width="109" height="13" rx="5" fill="url(#teal)"/>
      <path d="M219 393h281" stroke-width="20" stroke="#162842"/>
      <path d="M219 388h281" stroke-width="8" stroke="#9ff3ff"/>
      <rect x="129" y="150" width="515" height="60" rx="15" fill="#54ffb4" opacity=".28" stroke="none"/>
      <path d="M139 150h497m-497 60h497" stroke="#9affe0" stroke-width="4" stroke-dasharray="10 11"/>
      <path d="M132 121v238" stroke-width="10" stroke="#304477"/>
      ${many(9,i=>`<path d="M126 ${360-i*30}h${i%2?21:29}" stroke="${i>=5&&i<=7?'#8affdf':'#e9f6ff'}"/>`)}
      <path data-bit="pointer" d="M165 0l25-12v24Z" fill="#ffd453"/>
      <ellipse data-bit="shadow" cx="365" cy="386" rx="110" ry="9" stroke="none" fill="#132849" opacity=".55"/>
      <path data-bit="delivery" fill="none" stroke="#fff2ab" stroke-width="4" stroke-dasharray="7 6"/>
      <g data-bit="drone">
        <g data-bit="air" fill="none" stroke="#b8faff" stroke-width="5" stroke-dasharray="12 19">
          ${many(3,i=>`<path d="M${85+i*20}-38v80M${-85-i*20}-38v80"/>`)}
        </g>
        <path d="M-116-54h232M-85-83h170" stroke-width="17"/>
        <path d="M-116-54h232M-85-83h170" stroke="#668aad" stroke-width="8"/>
        ${prop(-84,-89,0.75)}${prop(84,-89,0.75)}
        <path d="M-54-49-66 21h-20M54-49 66 21h20" fill="none" stroke-width="9"/>
        ${prop(-119,-65,1)}${prop(119,-65,1)}
        <path d="M-65-75q0-25 26-25h78q26 0 26 25L52-44q-7 12-23 12h-58q-16 0-23-12Z" fill="url(#amber)"/>
        <rect x="-45" y="-84" width="90" height="39" rx="17" fill="#243c5e"/>
        <path d="M-21-69v9m42-9v9" stroke="#90feff" stroke-width="8"/>
        <path d="M-6-58q6 8 12 0" stroke="#90feff" stroke-width="3" fill="none"/>
        <path d="M-45-93h41" stroke="#fff9c0" stroke-width="5"/>
        <g data-bit="payload">${at(0,0,0.88,lamp)}</g>
      </g>
      <g data-bit="installed">${at(708,114,0.7,lamp)}<circle cx="708" cy="114" r="84" fill="url(#halo)" stroke="none"/></g>
    </g>`;
}
function drawDrone(a,k,s,r,t,reduce) {
  const y = 360-s.height*30;
  a('pointer','transform',`translate(0 ${y})`);
  a('drone','transform',`translate(365 ${y})`);
  // Slide the lamp along the tower's cable during the steady hover.
  const travel = reduce ? 0 : s.hold / 2;
  a('delivery','opacity',travel>0 && !s.done ? 0.9 : 0);
  a('delivery','d',`M365 ${y}L708 114`);
  a('payload','transform',`translate(${343*travel} ${(114-y)*travel}) scale(${1-0.2*travel})`);
  a('payload','opacity',s.done?0:1);
  a('installed','opacity',s.done?1:0);
  a('air','opacity',s.time && !s.done?Math.min(0.76,r.watts/360):0);
  a('air','stroke-dashoffset',-t*125);
  a('shadow','rx',103-s.height*7);
  a.blades(0.62+k.diameter*0.024,reduce?0:s.angle*180/Math.PI);
}

function lighthouseScene() {
  return `${sky('deep',{moon:486,horizon:268,town:false})}
    ${tower(164,104,1.05)}${rocks(164,364,1.09)}
    <g stroke="#cedbff" fill="none" opacity=".3" stroke-linecap="round">
      <path d="M-460 280q398-22 627-20 241 14 360-1t465-12" stroke-width="12"/>
      <path d="M-300 289q257-12 572 0t530-20 406 21" stroke-width="5"/>
    </g>
    ${many(9,i=>duck(527-i*43,377+Math.sin(i)*7,0.58))}
    ${pip(651,365,1.02)}
    <g fill="none" stroke="#c8efff" stroke-width="3.6" stroke-linecap="round">
      <path d="M164 104 710 281" stroke-dasharray="3 14" opacity=".8"/>
      <circle data-bit="target" cx="710" cy="281" r="26" stroke-dasharray="28 13"/>
    </g>
    <g transform="translate(164 104)">
      <defs><linearGradient id="beam">
        <stop stop-color="#fff594"/><stop offset=".77" stop-color="#ffe682" stop-opacity=".42"/><stop offset="1" stop-color="#ffe496" stop-opacity="0"/>
      </linearGradient></defs>
      <g data-bit="beam">
        <path data-bit="cone" fill="url(#beam)"/>
        <path d="M0 0h724" stroke-width="4" stroke="#fffbcc" stroke-dasharray="14 13"/>
      </g>
      <g data-bit="lamp">
        <circle r="91" fill="url(#halo)"/>
        <circle r="17" fill="#fffbd3"/>
        ${at(0,0,1.19,gleam)}
      </g>
    </g>
    <circle data-bit="answer" cx="734" cy="281" r="69" fill="url(#halo)"/>
    <g data-bit="reply">${at(787,219,1.2,gleam)}${at(759,199,0.67,gleam)}${at(764,245,0.76,gleam)}</g>`;
}
function drawLighthouse(a,k,s,r,t) {
  const active = s.remaining>0 || s.held || s.done;
  const spread = 760 * Math.tan(degrees(k.lens));
  a('beam','transform',`rotate(${k.aim})`);
  a('cone','d',`M0-4 760 ${-spread}v${2*spread}L0 4Z`);
  a('beam','opacity',(active?0.92:0.35)*k.voltage/12);
  a('target','stroke',r.visible?'#86ffc1':'#f6f7ff');
  a('lamp','opacity',(active?1:0.62)*k.voltage/12);
  a('answer','opacity',s.done?1:active&&r.visible?0.87:0);
  a('reply','opacity',s.done?1:0);
}

export const towerArt = {
  magnet:{scene:magnetScene,paint:drawMagnet,closeup:'219 0 447 401',kit:{turns:500,core:1,gap:5,voltage:6},sample:{height:0.6,key:0.6,caught:true}},
  drone:{scene:droneScene,paint:drawDrone,closeup:'160 55 410 282',kit:{motor:60,battery:24,diameter:20,flight:'hover'},sample:{height:4.3}},
  lighthouse:{scene:lighthouseScene,paint:drawLighthouse,closeup:'-43 2 515 405',kit:{voltage:12,lens:6,aim:18},sample:{remaining:0.25}}
};
