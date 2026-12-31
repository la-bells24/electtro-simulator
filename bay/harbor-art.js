import {at, bolt, edge, gleam, gradient, line, many, pack, planks, ring, rocks, screw, sky, sparky, tower} from './scenery.js?v=visibility-20261231';

// The top of the deck is y = 0. The space aft of the cabin is the battery
// cradle in the crane scene and has the same pack fitted on the crossing.
function launch(loaded) {
  return `<g ${line(5)}>
    <path d="M-131-2v-36h94V0" fill="#32557a"/>
    <path d="M-124-28h80" stroke="#89efff" stroke-width="4" stroke-dasharray="7 9"/>
    ${loaded ? at(-84,-40,1,pack()) : ''}
    <path d="M-21 4v-82q0-18 18-18h65q12 0 16 13L93 0Z" fill="url(#aluminum)"/>
    <rect x="-26" y="-101" width="111" height="14" rx="6" fill="url(#amber)"/>
    <path d="M-7-76h71l10 57H-7Z" fill="#22577b"/>
    <path d="M-1-69h44L2-34Z" fill="#8dd4eb" stroke="none"/>
    ${loaded ? sparky(29,-20,0.57) : '<path d="M31-74v54"/>'}
    <path d="M39-102v-21h18v21" fill="#ff6637"/>
    <path d="M-153-42h24v78h-24Z" fill="#566e93"/><rect x="-168" y="-53" width="47" height="40" rx="9" fill="url(#teal)"/>
    ${at(-145,-33,0.79,bolt)}
    <path d="M-145-2Q64 3 167-28q-19 63-69 87H-113Q-144 44-145-2Z" fill="url(#scarlet)"/>
    <path d="M-142 10Q38 20 157-9l-9 15Q30 33-136 26Z" fill="#fff6d5" stroke-width="2.8"/>
    <path d="M-128 42h252L97 61h-209Z" fill="#305381"/>
    <path d="M-148-3Q56 5 168-30" stroke-width="14" fill="none"/>
    <path d="M-148-4Q56 4 168-31" stroke-width="5" stroke="#7ca2bd" fill="none"/>
    ${at(57,17,1.02,ring)}
    ${many(3,i=>`<circle cx="${-87+i*34}" cy="18" r="8" fill="#3586b8" stroke-width="4"/>`)}
    <path d="M98-17v-26h38v17" fill="none" stroke-width="4"/>
    <circle cx="139" cy="-37" r="10" fill="#ffce48"/>
    <path d="M-147 53q25-10 49 0t46 0 46 0 46 0 46 0 46 0m-111 13h64m-95 0h10" fill="none" stroke="#bcf7ff" stroke-width="5"/>
  </g>`;
}

function pier(x,y,w) {
  return at(x,y,1,`<g ${line(5)}>
    ${many(3,i=>`<path d="M${w*(i+0.3)/3}-24v154" stroke-width="31"/><path d="M${w*(i+0.3)/3}-20v150" stroke-width="21" stroke="#a6634d"/>
      <path d="M${w*(i+0.3)/3}-24v9" stroke-width="25" stroke="#f3d686"/>`)}
    <rect x="0" width="${w}" height="41" rx="5" fill="#a66450"/>
    <rect x="-3" y="-5" width="${w+6}" height="20" rx="5" fill="#ffbd75"/>
    <path d="M7 2h${w-15}" stroke="#ffe4a8" stroke-width="4"/>
    ${many(7,i=>at(14+(w-28)*i/6,27,0.85,screw))}
  </g>`);
}

const pulley = `<g ${edge}>
  <circle r="29" fill="#455c80"/><circle r="24" fill="url(#amber)"/>
  ${many(6,i=>`<path transform="rotate(${i*60})" d="M0-21v9" stroke-width="5"/>`)}
  <circle r="8" fill="url(#aluminum)"/></g>`;
function craneScene() {
  return `${sky('dusk',{moon:814,horizon:267})}${pier(-230,326,665)}
    <g ${line(5)}>
      <path d="M80 316 122 78h50l49 238Z" fill="#e68731"/>
      <path d="M102 303 132 82h34l32 221Z" fill="#365986"/>
      ${many(4,i=>`<path d="M${122-8*i} ${i*51+96}l${46+i*16} 45m-${46+i*16} 0 49-45" stroke="#ffb32e" stroke-width="9"/>`)}
      <path d="M89 311h120m-99-118h76m-85 53h95" stroke-width="11"/>
      <rect x="57" y="294" width="183" height="27" rx="6" fill="#455479"/>
      <path d="M107 122 160 16 672 81M105 119l58-101 157 62" fill="none"/>
      <path d="M110 84 148 13h27l30 70Z" fill="url(#amber)"/>
      <path d="M42 63h735v41H42Z" fill="#feaf2a"/>
      ${many(15, i=>`<path d="M${55+i*47} 70h34l-17 26Z" fill="#875335" stroke-width="2.6"/>`)}
      <rect x="35" y="97" width="749" height="11" rx="4" fill="#eb8034"/>
      <path d="M52 61h717" stroke-width="5" stroke="#ffe17e"/>
      <path d="M83 154h86q10 0 15 17l15 65H73v-70q0-12 10-12Z" fill="url(#amber)"/>
      <path d="M87 165h79l15 58H87Z" fill="#246182"/>
      ${sparky(133,223,0.53)}<path d="M65 224h137v24H65Z" fill="#f18a31"/>
      ${at(138,238,0.64,bolt)}
    </g>
    ${at(690,322,1,launch(false))}
    <g data-bit="trolley">
      <path data-bit="ropes" ${line(5)} stroke-dasharray="7 3" fill="none"/>
      <rect x="-53" y="-23" width="106" height="43" rx="8" fill="url(#amber)" ${edge}/>
      ${many(2,i=>at(i?39:-39,-17,0.4,pulley))}
      <g data-bit="wheel">${pulley}</g>
      <g data-bit="cargo">
        <g data-bit="hook" ${edge}><path d="M0-63v7a9 9 0 1 0 12 10" fill="none" stroke-width="7"/>
          <path d="M-26-81h52L15-58h-30Z" fill="url(#amber)"/>
          <path d="M-18-76l9 13m4-13 9 13m4-13 9 13" stroke-width="5"/>
        </g>
        ${pack()}
      </g>
    </g>
    <g data-bit="landing" fill="none" stroke="#8dfff1" stroke-width="6" stroke-linecap="round">
      <path d="M543 276v42h125v-42" stroke-dasharray="8 12"/><path d="M587 254l19 16 19-16m-38-17 19 16 19-16"/>
    </g>`;
}
function drawCrane(a,k,s,r,t) {
  const cx = 325 + s.across * 281;
  const cy = 283 - s.height * 32;
  a('trolley','transform',`translate(${cx} 89)`);
  a('cargo','transform',`translate(0 ${cy-89})`);
  a('wheel','transform',`rotate(${s.angle * 180 / Math.PI}) scale(${0.55+k.drum*0.045})`);
  const release = s.done ? 64 : 0;
  a('hook','transform',`translate(0 ${-release})`);
  a('ropes','d',many(k.ropes, i => `M${(i-(k.ropes-1)/2)*12} 0V${cy-167-release}`));
  a('ropes','stroke-dashoffset',s.angle*3);
  a('landing','opacity',s.across > 0.9 ? 0 : 0.68+0.24*Math.sin(t*4));
}

function boatScene() {
  const buoy = `<g ${edge}>
    <path d="M-25-7-9-69H9L25-7Z" fill="url(#amber)"/>
    <path d="M-17-43h34L20-27h-40Z" fill="#274069" stroke-width="2"/>
    <rect x="-35" y="-13" width="70" height="20" rx="10" fill="#ffd94d"/>
    <circle cy="-72" r="11" fill="#ffeba4"/>
    <circle cy="-72" r="37" fill="url(#halo)" stroke="none"/>
    <path d="M-42 6q15-5 36 0t44-1" fill="none" stroke="#c4ffff"/>
  </g>`;
  return `${sky('night',{moon:630,horizon:255,town:false})}
    <g data-bit="shore">
      ${tower(715,96,0.78)}${rocks(713,292,1.08)}
      ${pier(467,243,527)}
      <g ${line(6)}><rect x="457" y="248" width="32" height="74" rx="13" fill="#405887"/>
        <path d="M473 256v52" stroke="#7891b2"/>
        <path d="M551 236v-54h43v54" fill="#a06a53"/>
        <rect x="543" y="160" width="60" height="54" rx="12" fill="#127b77"/>
        <path d="m585 187-26 0 10-12m-10 12 10 12" fill="none" stroke="#edff8a"/>
      </g>
    </g>
    <g data-bit="tide" fill="none" stroke="#adf4ff" stroke-width="5" stroke-linecap="round">
      ${many(14,i=>`<path d="M${i*93-160} ${331+(i*17)%74}h-56m12-9-12 9 12 9"/>`)}
    </g>
    <g data-bit="boat">
      ${at(0,0,1,launch(true))}
      <g transform="translate(-149 40)" ${edge}>
        <g data-bit="prop" fill="#d1e7f5">
          ${many(3,i=>`<path transform="rotate(${i*120})" d="M-4 0Q-25-22-4-26 5-27 3 0Z" stroke-width="3"/>`)}
          <circle r="7" fill="url(#amber)" stroke-width="3"/>
        </g>
      </g>
      <g data-bit="wake" fill="none" stroke="#d8ffff" stroke-width="6" stroke-linecap="round">
        <path d="M-166 47q-25-19-54 1t-80-4m109 18h-40m-13-1h-8m47-30h-23" stroke-dasharray="19 9"/>
        <path d="M119 47q32-23 49-8m-40 16h50m-39-26 12-9m18 36h17"/>
      </g>
    </g>
    <g data-bit="buoy">${buoy}</g>`;
}
function drawBoat(a,k,s,r,t,reduce) {
  a('boat','transform',`translate(275 ${258+Math.sin(t*2.6)*3}) scale(1.08)`);
  a('shore','transform',`translate(${(24-s.distance)*40} 0)`);
  // The bow reaches the marker just as the Slow cue appears at 16 metres.
  a('buoy','transform',`translate(${450+(16-s.distance)*40} ${375+Math.sin(t*3.7)*4})`);
  a('wake','opacity',Math.min(1,s.speed/2));
  a('wake','stroke-dashoffset',t*55);
  a('prop','transform',`rotate(${reduce?0:s.propAngle*180/Math.PI}) scale(${Math.sqrt(k.prop)})`);
  a('tide','opacity',r.tide*0.35);
  a('tide','transform',`translate(${-(t*r.tide*65)%93} 0)`);
}

export const ironKey = `<g ${line(4)}>
  <path fill="#d9e6f9" fill-rule="evenodd" d="M-15-8H50V9H39v12H27V9H14v8H2V9h-17a22 22 0 1 1 0-17Zm-9 8a11 11 0 1 1-22 0 11 11 0 1 1 22 0Z"/>
  <path d="M-12-2h55m-91-9 8-5" stroke="#fff" stroke-width="4"/>
</g>`;
export function workshop() {
  return `<defs>${gradient('wall','#4778a3','#86bace')}</defs>
    <rect x="-1200" y="-500" width="3300" height="1500" fill="#3f6d9a"/>
    <rect x="-1200" y="-10" width="3300" height="420" fill="url(#wall)"/>
    <path d="M-1200 12h3300m-3300 72h3300m-3300 72h3300m-3300 72h3300m-3300 72h3300"
     stroke="#35648e" stroke-width="6" opacity=".46"/>
    ${many(14,i=>`<path d="M${i*102-220}-100v600" stroke="#436891" stroke-width="7" opacity=".6"/>`)}
    <g transform="translate(742 120)" ${edge}>
      <circle r="85" fill="#375376"/><circle r="78" fill="url(#aluminum)"/>
      <circle r="62" fill="#344c91"/>
      <path d="M-55 20q29-14 52-2t60 0Q31 80-26 53q-21-10-29-33Z" fill="#3a9fba"/>
      <circle cx="12" cy="-19" r="17" fill="#fbf3c4" stroke="none"/>${at(-28,-11,0.56,gleam)}
      ${many(8,i=>`<g transform="rotate(${i*45}) translate(0 -70)">${screw}</g>`)}
    </g>
    ${planks(376,'#b47862')}`;
}
function pumpScene() {
  return `${workshop()}
    <defs>${gradient('floodwater','#42dcea','#1685bc','#255698')}</defs>
    <g ${line(5)}>
      <rect x="90" y="155" width="622" height="225" rx="19" fill="#234261"/>
      <path d="M109 360V177h586v183Z" fill="#3d637d"/>
      ${many(4,i=>`<path d="M${150+155*i} 194v143" stroke="#27496e" stroke-width="10"/>`)}
      ${at(457,331,1.22,ironKey,-13)}${at(523,304,1.1,gleam)}
      <path d="M94 363h610" stroke-width="12"/>
    </g>
    <g transform="translate(0 361)">
      <g data-bit="water">
        <path d="M105 0V-176q34-10 65 0t65 0 65 0 65 0 65 0 65 0 65 0 65 0 67 0V0Z" fill="url(#floodwater)" opacity=".9"/>
        <path d="M105-176q34-10 65 0t65 0 65 0 65 0 65 0 65 0 65 0 65 0 67 0" stroke="#c9ffff" stroke-width="6" fill="none"/>
        <path d="M299-124h64m26-24h114m-201 74h44m199-17h57m-26-56h48m-230 91h21" stroke="#afeaff" stroke-width="6" stroke-linecap="round" opacity=".6"/>
        ${many(10,i=>`<circle cx="${305+(i*117)%356}" cy="${-26-(i*121)%130}" r="${4+i%9}" stroke="#adffff" fill="none" opacity=".7" stroke-width="3"/>`)}
      </g>
    </g>
    <g data-bit="leak" fill="none" stroke="#8dffff" stroke-linecap="round"><path data-bit="drops" d="M392 113v184" stroke-dasharray="15 39"/></g>
    <g ${line(5)}>
      <path d="M-1200 45H365q27 0 27 27v45" stroke-width="34" fill="none"/>
      <path d="M-1200 45H365q27 0 27 27v45" stroke="#9cc7db" stroke-width="23" fill="none"/>
      <rect x="368" y="105" width="49" height="17" rx="5" fill="url(#aluminum)"/>
      <g transform="translate(145 45)"><g data-bit="valve">
        <circle r="32" fill="#fd644a"/><circle r="21" fill="#8b3e4a"/>
        <path d="M-19 0h38M0-19v38" stroke="#ff9e6e" stroke-width="9"/>
        <circle r="8" fill="#feb747"/></g>
      </g>
      <path data-bit="pipe" fill="none" stroke-width="34"/>
      <path data-bit="hose" fill="none" stroke="#85bbcf"/>
      <path data-bit="flow" fill="none" stroke="#d4ffff" stroke-dasharray="16 28"/>
      <path data-bit="outflow" fill="none" stroke="#77f1ff" stroke-dasharray="28 16"/>
      <rect x="170" y="317" width="116" height="38" rx="7" fill="#52769b"/>
      <path d="M187 338h82" stroke-width="14" stroke-dasharray="1 17"/>
      <rect x="175" y="165" width="105" height="155" rx="19" fill="url(#amber)"/>
      <path d="M196 184h58m-58 117h58" stroke="#8c4c36" stroke-width="8"/>
      <g transform="translate(227 243)">
        <circle r="62" fill="#317599"/><circle r="51" fill="#233d6a"/>
        <g data-bit="rotor">${many(6,i=>`<path d="M-4-4Q-36-34-2-46 15-45 5-6Z" fill="url(#teal)" transform="rotate(${60*i})" stroke-width="3"/>`)}</g>
        <circle r="15" fill="url(#amber)"/>${screw}
      </g>
      <path d="M730 380h174" stroke-width="12" stroke-dasharray="2 18"/>
      <g transform="translate(654 201)">
        <path d="M0-12V141" stroke="#d6f8ff" stroke-width="9"/>
        ${many(7,i=>`<path d="M-5 ${i*24-10}h${i%2?16:27}" stroke-width="4" stroke="#d6f8ff"/>`)}
      </g>
    </g>`;
}
function drawPump(a,k,s,r,t,reduce) {
  const level = 143 - k.outlet*28;
  const width = 11+k.hose*0.57;
  const path = `M227 185V${level+37}q0-37 37-37H774q37 0 37 37v21`;
  for (const bit of ['pipe','hose','flow']) {
    a(bit,'d',path);
    a(bit,'stroke-width',bit==='pipe'?width+10:bit==='hose'?width:width*0.55);
  }
  a('flow','opacity',r.output>0?1:0);
  a('outflow','opacity',r.output>0?1:0);
  a('outflow','d',`M811 ${level+64}V359`);
  a('outflow','stroke-width',width*0.76);
  a('outflow','stroke-dashoffset',reduce?0:-s.flow*22);
  a('flow','stroke-dashoffset',reduce?0:-s.flow*22);
  a('rotor','transform',`rotate(${reduce?0:s.angle*180/Math.PI})`);
  a('water','transform',`scale(1 ${s.water/60})`);
  a('leak','opacity',k.leak?1:0);
  a('drops','d',`M392 124V${361-176*s.water/60}`);
  a('leak','stroke-width',k.leak*3);
  a('leak','stroke-dashoffset',-t*148);
  a('valve','transform',`rotate(${k.leak*23})`);
}

export const harborArt = {
  crane: {scene:craneScene,paint:drawCrane,closeup:'34 0 458 385',kit:{voltage:24,drum:5,ropes:2},sample:{height:1.3}},
  boat: {scene:boatScene,paint:drawBoat,closeup:'47 49 454 316',kit:{motor:360,prop:1,tide:0.8},sample:{distance:10,speed:2}},
  pump: {scene:pumpScene,paint:drawPump,closeup:'43 24 422 383',kit:{voltage:24,hose:36,outlet:0.5,leak:2}}
};
