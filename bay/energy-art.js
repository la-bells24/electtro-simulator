import {between, clouds} from './grips.js?v=visibility-20261231';
import {at, batteryMeter, bolt, cloud, edge, gleam, gradient, ink, line, many, pack, pip, planks, rocks, screw, sky, sparky, tower} from './scenery.js?v=visibility-20261231';

// The rooftop, hill and receiver are made of separate fixed and moving
// pieces. Only the pieces marked data-bit are updated during the run.
function panel(i) {
  return at(0, (i-1)*73, 1, `<g data-bit="panel${i}" ${edge}>
    <rect x="-128" y="-34" width="256" height="72" rx="7" fill="#426595"/>
    <rect x="-129" y="-38" width="258" height="70" rx="6" fill="url(#aluminum)"/>
    <rect x="-120" y="-30" width="240" height="54" rx="2" fill="url(#cells)" stroke-width="3"/>
    <path d="M-118 -3h236${many(7,j=>`M ${j*30-90} -29v52`)}" stroke="#98e4ff" stroke-width="1.8" fill="none"/>
    <path d="M-110 22-73-28h31L-79 22Zm41 0 37-50h12l-37 50Z" fill="#d8eeff" opacity=".22" stroke="none"/>
  </g>`);
}
function solarScene() {
  return `${sky('day',{moon:false})}
    <defs>${gradient('cells','#4479de','#253d89')}</defs>
    <g transform="translate(599 91)" stroke="#ffba3f" stroke-linecap="round" stroke-width="6">
      <circle r="95" fill="url(#halo)" stroke="none"/>
      ${many(12,i=>`<path transform="rotate(${i*30})" d="M0-49v-12"/>`)}
      <circle r="37" fill="#ffe260"/><path d="M-27-8q4-16 22-19" stroke="#fffba4" fill="none"/>
    </g>
    <g data-bit="rays" stroke-linecap="round" stroke="#fff77f" stroke-width="9" stroke-dasharray="35 16">
      <path d="M542 104 376 200M568 130 393 231M522 81 361 174"/>
    </g>
    <g data-bit="clouds">${cloud(512,121,1.06,'#d7edfc')}${cloud(591,135,0.75,'#f5faff')}</g>
    ${tower(806,198,0.43)}${rocks(806,305,0.48)}
    ${planks(348,'#d8895e')}
    <path d="M-900 338H1800" stroke="#995359" stroke-width="30"/>
    <path d="M-900 330H1800" stroke="#ffd395" stroke-width="10"/>
    <ellipse cx="464" cy="376" rx="313" ry="17" fill="#5a385649"/>
    <g ${line(5)}>
      <path d="M262 359 320 221 377 359Z" fill="#6283ae"/><path d="M288 350l32-82 32 82" fill="#c6dded"/>
      <rect x="218" y="355" width="203" height="20" rx="8" fill="url(#aluminum)"/>
      <path d="M320 230q71 0 82 68t73 63h78q51 0 51-53" fill="none" stroke-width="13"/>
      <path d="M320 230q71 0 82 68t73 63h78q51 0 51-53" fill="none" stroke="#ff6445" stroke-width="7"/>
      <path data-bit="flow" d="M320 230q71 0 82 68t73 63h78q51 0 51-53" fill="none" stroke="#fffeb6" stroke-width="5" stroke-dasharray="1 22"/>
      <g transform="translate(320 215)">
        <g data-bit="tilt">
          <path data-bit="rack" d="M-38-94v188h76V-94Z" fill="#6d82aa"/>
          ${many(3,panel)}
          <circle r="15" fill="url(#amber)"/><circle r="6" fill="url(#aluminum)"/>
        </g>
      </g>
    </g>
    <g transform="translate(659 286)" ${line(5)}>
      <path d="M-65-53v-63l39-34" stroke-width="8" fill="none"/><circle cx="-24" cy="-152" r="6" fill="#ff7350"/>
      <path d="M-44-59v-32H40v32" fill="none" stroke-width="15"/>
      <path d="M-44-59v-32H40v32" fill="none" stroke-width="6" stroke="#6688ad"/>
      <rect x="-101" y="-62" width="198" height="143" rx="23" fill="#e58229"/>
      <rect x="-103" y="-70" width="200" height="142" rx="23" fill="url(#amber)"/>
      <path d="M-85-58h113" stroke="#fff19c"/>
      <circle cx="30" cy="3" r="46" fill="#394d71"/>
      <circle cx="30" cy="3" r="33" fill="#506790" stroke-width="3"/>
      <circle cx="30" cy="3" r="20" fill="#233d63"/>
      ${batteryMeter(-51,-6,1.17)}
      <g data-bit="waves" stroke="#fff" stroke-width="6" fill="none"><path d="M114-22q17 24 0 46m13-61q32 36 0 75"/></g>
      ${at(42,-57,0.85,screw)}${at(77,54,0.85,screw)}
    </g>
    ${at(502,348,1.06,bolt)}`;
}
function drawSolar(a, k, s, r, t) {
  // Add the centre panel first. Centre the rack when there are two panels.
  a('tilt','transform',`rotate(${k.tilt}) translate(0 ${k.panels===2?36:0})`);
  a('rack','opacity', k.panels > 1 ? 1 : 0);
  a('rack','d', k.panels===2?'M-38-75v76h76v-76Z':'M-38-94v188h76V-94Z');
  a('panel0','opacity',k.panels>=2?1:0);
  a('panel2','opacity',k.panels===3?1:0);
  a('clouds','opacity',between(clouds.values,[1,0.85,0.55],k.sky));
  a('clouds','transform',`translate(${between(clouds.values,clouds.places,k.sky)} 0)`);
  a('rays','opacity',k.sky);
  a('rays','stroke-dashoffset',-t*65);
  a('flow','opacity',r.net>0?1:0);
  a('flow','stroke-dashoffset',-t*r.net*5);
  a('waves','opacity',k.load ? 0.5 + 0.35*Math.sin(t*k.load) : 0);
  a.bars(s.charge/60);
}

function radioScene() {
  return `${sky('sunset', {moon:696})}${pip(752,300,0.55,true)}
    ${planks(340)}
    <g ${line(5)}>
      <path d="M318 165v-51q0-27 25-27h209q25 0 25 27v51" fill="none" stroke-width="25"/>
      <path d="M318 165v-51q0-27 25-27h209q25 0 25 27v51" fill="none" stroke="#577c9b" stroke-width="14"/>
      <path d="M333 95q3-9 22-9h106" fill="none" stroke="#b5d1e5" stroke-width="5"/>
      <g transform="translate(631 151) rotate(30)">
        <g data-bit="aerial"><path d="M0 0V-151" stroke-width="14"/><path d="M0 0V-151" stroke="#d9f1ff" stroke-width="7"/>
          <path d="M0-40v-65" stroke-width="10" stroke="#759dc1"/><circle cy="-150" r="10" fill="url(#scarlet)"/></g>
        <path d="M0 0v-27" stroke-width="22"/><path d="M0 0v-27" stroke="#98b2cf" stroke-width="12"/>
      </g>
      <ellipse cx="450" cy="376" rx="269" ry="16" fill="#633e624d" stroke="none"/>
      <rect x="253" y="353" width="67" height="25" rx="7" fill="#2b4058"/>
      <rect x="573" y="353" width="67" height="25" rx="7" fill="#2b4058"/>
      <path d="M241 162v-26q0-8 8-8h26q9 0 9 9v25" fill="url(#scarlet)"/>
      <rect x="212" y="148" width="475" height="218" rx="34" fill="#1c548b"/>
      <rect x="209" y="137" width="475" height="219" rx="34" fill="url(#teal)"/>
      <path d="M225 170q0-21 26-21h319m18 0h24" stroke="#b9fff1" fill="none" stroke-width="6"/>
      <circle cx="324" cy="248" r="91" fill="#457391"/>
      <circle cx="324" cy="248" r="82" fill="#203457"/>
      <circle cx="324" cy="248" r="70" fill="#54749d" stroke-width="3"/>
      <circle cx="324" cy="248" r="57" fill="#3c517b" stroke-width="3"/>
      <g transform="translate(324 248)"><circle data-bit="cone" r="35" fill="url(#aluminum)"/><circle r="22" fill="#2a456b"/></g>
      <g data-bit="audio" fill="none" stroke-width="9"><path d="M182 217q-22 31 0 62m-22-81q-36 50 0 100" stroke="#fffce0"/></g>
      <rect x="431" y="165" width="223" height="102" rx="13" fill="#21405e"/>
      <path d="M443 208h196M443 191h196M443 225h196${many(9,i=>`M ${447+24*i} 177v57`)}" stroke="#61abae" stroke-width="1.5" opacity=".5"/>
      <path data-bit="wave" stroke="#7bffe2" fill="none" stroke-width="3.8"/>
      <path d="M445 244h194" stroke="#a5d2f2" stroke-width="2"/>
      ${many(25,i=>`<path d="M${447+i*8} 244v${i%4===0?11:6}" stroke-width="2" stroke="#fff3c7"/>`)}
      <path data-bit="needle" d="M447 237v20" stroke="#ff824e" stroke-width="5"/>
      <rect x="436" y="284" width="114" height="49" rx="9" fill="#193454"/>
      <text data-bit="readout" text-anchor="middle" x="492" y="318" fill="#79ffef" stroke="none" font-family="Fredoka, sans-serif" font-size="26" font-weight="600"></text>
      <circle cx="604" cy="307" r="34" fill="#29476a"/>
      <g transform="translate(604 307)"><g data-bit="dial"><circle r="30" fill="url(#amber)"/><path d="M0-24v16" stroke-width="6"/></g></g>
      <circle data-bit="lock" cx="655" cy="309" r="9" fill="#ffd858"/>
    </g>`;
}
function drawRadio(a, k, s, r, t) {
  a('aerial','transform',`scale(1 ${0.36+0.64*k.aerial})`);
  a('readout','textContent',k.station.toFixed(1));
  a('lock','fill',r.clear?'#65ff92':r.clipped?'#ff633d':'#ffdf65');
  a('dial','transform',`rotate(${(k.station-96)*22})`);
  a('needle','transform',`translate(${(k.station-90)*16} 0)`);
  a('cone','transform',`scale(${1+0.09*Math.sin(t*16)*Math.min(1,r.signal+r.noise)})`);
  a('audio','opacity',r.clear?0.9:0.14+0.35*r.signal);
  const waveform = many(100,i=>{
    const phase = i/4+t*8;
    const noise = Math.sin(15.2*phase)*Math.cos(2.5*i+3*t) + 0.45*Math.cos(i*5.7+t*10);
    const wave = r.signal*Math.sin(phase) + r.noise*noise;
    return (i?'L':'M')+(444+i*2)+' '+(206+Math.max(-26, Math.min(26, wave*23))).toFixed(1);
  });
  a('wave','d',waveform);
  a('wave','stroke',r.clear?'#7bffe2':'#ffda69');
}

function windScene() {
  const blade = `<g ${edge}>
    <path d="M-9-11q-16-24-15-47l14-91q1-8 9-8 9 0 10 23l3 85-4 38Z" fill="url(#aluminum)"/>
    <path d="M-11-138h16l2 15h-21Zm-4 24h22v12h-24Z" fill="#ff7850" stroke-width="2.4"/>
    <path d="M-16-50-6-94" stroke="#fff" stroke-width="5"/>
  </g>`;
  return `${sky('sunset',{moon:660,town:false})}
    ${many(3,i=>at(612+100*i,203-i*18,0.48-i*0.08,`<path d="M-4 0-12 162h24L4 0Z" fill="#eee9ff"/>
      <g fill="#e4e8ff">${many(3,j=>`<path transform="rotate(${j*120+i*19})" d="M-5-2l-7-47 12-68 4 112Z"/>`)}</g><circle r="10" fill="#aec5dc"/>`))}
    <path d="M-1800 268h1584Q54 220 334 301t665-22h1451v570h-4250Z" fill="#4e9786"/>
    <path d="M-1800 310H-38q172-61 511 16T976 284h1474v570h-4250Z" fill="#86c577"/>
    <path d="M-1800 359H-48q244-66 524-9t565-9h1450v661h-4291Z" fill="#b4d965"/>
    <g stroke="#6ca54f" stroke-width="4" fill="none" stroke-linecap="round">${many(18,i=>`<path d="M${i*61-46} ${352+i*111%55}l-8-10m8 10 3-14m-3 14 9-7"/>`)}</g>
    <g data-bit="wind" stroke="#fff" opacity=".78" stroke-width="5" stroke-linecap="round" fill="none">
      ${many(6,i=>`<path d="M${(i*173)%530-146} ${102+((67*i)%190)}h18m12 0h${45+i*9}q21-1 13-15-6-7-12 1"/>`)}
    </g>
    <ellipse cx="435" cy="382" rx="290" ry="14" fill="#4b784953"/>
    <g ${line(5)}>
      <path d="M330 151 312 371h66l-18-220Z" fill="url(#aluminum)"/>
      <path d="M333 209 323 333" stroke="#fff" stroke-width="5"/>
      <rect x="287" y="364" width="119" height="19" rx="6" fill="#647d9f"/>
      <rect x="328" y="317" width="32" height="47" rx="6" fill="#3a617f" stroke-width="3"/>
      ${at(344,339,0.8,bolt)}
      <path d="M357 353c49 0 22 26 76 26h114q21 0 21-32" stroke-width="13" fill="none"/>
      <path data-bit="wire" d="M357 353c49 0 22 26 76 26h114q21 0 21-32" stroke-width="5" stroke="#69ffe2" fill="none" stroke-dasharray="2 15"/>
      <g transform="translate(345 178)">
        <g data-bit="rotor">${many(3,i=>`<g transform="rotate(${i*120})"><g data-blade>${blade}</g></g>`)}</g>
        <circle r="28" fill="#1a6599"/><circle r="24" fill="url(#teal)"/><circle r="12" fill="url(#amber)"/>
        <path d="M-13-13q7-7 15-5" stroke="#ccfff3" stroke-width="4" fill="none"/>
      </g>
    </g>
    ${sparky(613,292,0.98)}
    ${at(606,326,1.42,pack())}${batteryMeter(721,306,1.12)}
    ${at(680,251,1.02,gleam)}`;
}
function drawWind(a, k, s, r, t, reduce) {
  a('rotor','transform',`rotate(${reduce&&!s.hand?14+(s.rest||0):s.angle*180/Math.PI + 14}) scale(${k.diameter/4})`);
  a.blades(0.66+0.53*Math.cos(k.pitch*Math.PI/90));
  a('wind','transform',`translate(${t*k.wind*27%505} 0)`);
  a('wire','opacity',r.power>1?1:0.12);
  a('wire','stroke-dashoffset',-t*60);
  a.bars(s.energy/6000);
}

export const energyArt = {
  solar: {scene:solarScene, paint:drawSolar, closeup:'128 31 384 354', kit:{panels:3, tilt:25, sky:1, load:0}},
  radio: {scene:radioScene, paint:drawRadio, closeup:'146 28 610 379', kit:{aerial:1,station:96,filter:0.4,gain:2}},
  wind: {scene:windScene, paint:drawWind, closeup:'146 0 396 406', kit:{diameter:4,pitch:20}}
};
