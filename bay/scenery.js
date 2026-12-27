// Shared scenery, characters and machine parts. The camera has a 900 × 420
// safe area. Extend the backdrop so wide screens show more of the coastline.
export const many = (n, draw) => Array.from({length:n}, (_, i) => draw(i)).join('');
export const at = (x, y, scale, body, angle = 0) =>
  `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${scale})">${body}</g>`;
export const ink = '#153252';
export const line = (w=4) => `stroke="${ink}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
export const edge = line();
export const bolt = `<path d="M2-18-12 2h10l-2 16L13-5H2l6-13Z" fill="#ffdc38" stroke="${ink}" stroke-width="2.6"/>`;
export const gleam = `<path d="M0-13Q2-1 9 0 2 2 0 13-2 2-9 0-2-1 0-13Z" fill="#fff9b1" stroke="none"/>`;
export const screw = `<circle r="5" fill="#d8eef9" stroke="${ink}" stroke-width="2.4"/><path d="m-2 2 4-4" stroke="${ink}" stroke-width="1.7"/>`;
export const ring = `<g ${edge}><circle r="24" fill="#ff7043"/><circle r="12" fill="#284567"/>
  <path d="M-13-13l-1-1m27 27 1 1m0-28-1 1m-26 26-1 1" stroke="#fff6df" stroke-width="9"/>
  <path d="M-21-12a24 24 0 0 1 8-8m26 0 7 7" fill="none" stroke="#fff" stroke-width="2"/></g>`;

const palette = {
  day:    ['#6ccfff','#fff3bd','#fb9861','#8db8c6','#5f9fa7','#48c7da','#2589b4'],
  sunset: ['#799cec','#ffb697','#ffe490','#b78eb1','#866fa2','#72c1e8','#4965ac'],
  dusk:   ['#535eae','#d28ed1','#ffb88f','#8f78b4','#5966a5','#56a1d0','#394685'],
  night:  ['#172e72','#4662ae','#bb93ca','#4b5497','#323f81','#428aba','#203778'],
  deep:   ['#152652','#274a94','#8c83c7','#40498b','#202e69','#326aa3','#13285e']
};

export function gradient(id, a, b, c) {
  return `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${a}"/>
    ${c ? `<stop offset=".65" stop-color="${b}"/>` : ''}
    <stop offset="1" stop-color="${c || b}"/></linearGradient>`;
}
export function lightDefs() {
  return `<defs><radialGradient id="halo">
    <stop stop-color="#fffbd4"/><stop offset=".32" stop-color="#ffec7e" stop-opacity=".72"/>
    <stop offset="1" stop-color="#ffac3a" stop-opacity="0"/></radialGradient>
    ${gradient('aluminum','#fdfefe','#cfe6f4','#8ba7c3')}${gradient('amber','#ffe56e','#ffb423','#f28a21')}
    ${gradient('teal','#72f7ec','#19c4cb','#0c88af')}${gradient('blueBox','#5cc7ff','#3095ef','#2665cb')}
    ${gradient('scarlet','#ff9666','#ff5843','#d52b43')}
  </defs>`;
}
export function cloud(x, y, scale, color = '#fff') {
  return at(x, y, scale, `<path d="M0 0q2-21 19-20Q28-54 64-37q30-46 63-13 9 8 12 27 30-14 39 13Q209-12 211 0Z" fill="${color}"/>`);
}
export function house(x, y, scale, i) {
  return at(x, y, scale, `<g stroke="#273e71" stroke-width="3" stroke-linejoin="round">
    <path fill="${['#85a0c8','#c292a7','#f4aa7c','#73bacc'][i%4]}" d="M-21 0v-39l21-18 21 18V0Z"/>
    <path d="M-26-39 0-62l26 23-3 5L0-53l-23 19Z" fill="#364e87"/>
    <path d="M-14-31h9v10h-9Zm19 0h9v10H5Zm-19 17h9V-4h-9Z" fill="#fff0a1" stroke-width="1.8"/>
    <path d="M4-2v-12h10v12" fill="#415384" stroke-width="2"/>
    </g>`);
}

export function sky(mode = 'sunset', {horizon = 277, moon = 715, town = true, water = true} = {}) {
  const [a,b,c,d,e,f,g] = palette[mode];
  const dark = mode === 'night' || mode === 'deep' || mode === 'dusk';
  return `<defs>${gradient('horizon',a,b,c)}${gradient('sea',f,g)}</defs>
    <rect x="-1800" y="-600" width="4500" height="1600" fill="${a}"/>
    <rect x="-1800" y="-36" width="4500" height="${horizon+36}" fill="url(#horizon)"/>
    ${dark ? many(62,i => `<circle cx="${(i*187+71)%1200-150}" cy="${(i*67+113)%232-10}" r="${i%4===1?2:1.2}" fill="#f7f6fb" opacity="${0.55+(i%5)*0.08}"/>`) +
      many(8, i => at(17+i*127, 22+(i*73)%122, 0.34+i%3*0.18, gleam)) : ''}
    ${moon === false ? '' : at(moon, dark?83:126, dark?1:1.4, `<circle r="87" fill="url(#halo)" opacity=".42"/><circle r="31" fill="#fff4bd"/>
      ${dark ? '<path d="M-4-31A31 31 0 0 0 29 9 31 31 0 0 1-4-31Z" fill="#fffceb"/><circle cx="11" cy="-13" r="5" fill="#eedfa9"/><circle cx="18" cy="-4" r="3" fill="#eedfa9"/>' : ''}`)}
    <g opacity="${dark?0.19:0.55}">${cloud(-80,84,0.95)}${cloud(158,109,0.53)}${cloud(441,140,0.81)}${cloud(775,127,1.04)}${cloud(980,83,0.68)}</g>
    <g transform="translate(0 ${horizon})">
      <rect x="-1800" y="-50" width="4500" height="1100" fill="${d}"/>
      <path fill="${d}" d="M-800 1v-87q90 50 235-31t250 30L-91-160 55-79l80-59 51 37 39-24 84 72 128-86 135 93 160-116 87 72 69-56 202 77 156-100 470 97V1Z"/>
      <path d="M-650-85Q-502-122-386-55T-44-96q58-20 192 42t239 10Q511-118 611-76t207 7q139-82 398 19t430-24V18H-650Z" fill="${e}"/>
      ${town ? `<g opacity=".86">${many(23, i=>house(-34+i*46,-6,0.6+(i*13)%7/12,i))}</g>` : ''}
      <path fill="${e}" d="M-1600-19q500-15 800 2T-90-26Q40-38 165-12q90 19 330-2t346-7q141-7 222 10t470-10V10H-1600Z"/>
      ${water ? `<rect y="0" x="-1800" width="4500" height="192" fill="url(#sea)"/>
      <rect y="191" x="-1800" width="4500" height="710" fill="${g}"/>
      <path d="M-1800 1H2400" stroke="#c3e8ff" stroke-width="4" opacity=".55"/>
      ${moon===false?'':many(13,i=>`<rect x="${moon-7-i*2.3+(i%3-1)*13}" y="${6+i*7}" width="${16+i*4}" height="4" rx="2" fill="#ffe9ad" opacity="${0.68-i*0.044}"/>`)}
      <g fill="#cbf7ff" opacity=".46">${many(42,i=>`<rect x="${(i*313+64)%1543-250}" y="${(i*47+17)%155}" width="${15+(i*71)%50}" height="${2+i%3}" rx="2"/>`)}</g>` : ''}
    </g>`;
}

export function rocks(x, y, scale) {
  return at(x,y,scale,`<g stroke="#1a315a" stroke-width="3" stroke-linejoin="round">
    <path d="M-143 0-132-19-96-18-74-38-31-32 1-42 34-29 81-30 92-20 121-17 139 0Z" fill="#384678"/>
    <path d="M-96-18-77-12-49-20-27-7 14-19 43-12 54-17 82-8 92-20 81-30 34-29 1-42-31-32-74-38Z" fill="#6274a0"/>
    <path d="M-159 0h315m-187 10h61m-101 8h-18m203-7h-36" stroke="#9ae1ff" stroke-width="4" stroke-linecap="round"/>
  </g>`);
}

// Origin at the lens. The base is 221 units below.
export function tower(x, y, scale = 1, lit = false) {
  return at(x,y,scale,`<g ${edge}>
    <path d="M-35 31-55 217H55L35 31Z" fill="url(#aluminum)"/>
    <path d="M-39 65H39L44 112H-44ZM-48 150H48L52 186H-52Z" fill="url(#scarlet)" stroke-width="2.7"/>
    <path d="M15 35 21 213h31L33 35Z" fill="#26386c" stroke="none" opacity=".18"/>
    <path d="M-29 45-43 200" stroke="#fff" stroke-width="6" opacity=".55"/>
    ${many(2,i=>at(0,82+i*52,1,'<rect x="-9" y="-13" width="18" height="27" rx="8" fill="#223761"/><rect x="-6" y="-10" width="8" height="14" rx="3" fill="#ffde7c" stroke="none"/>'))}
    <path d="M-14 216v-28a14 14 0 0 1 28 0v28" fill="#203d65"/><circle cx="7" cy="201" r="2.5" stroke="none" fill="#ffe28d"/>
    <rect x="-62" y="209" width="124" height="15" rx="4" fill="#425484"/>
    <rect x="-38" y="-28" width="76" height="55" rx="3" fill="${lit?'#ffe68a':'#273e6c'}"/>
    <path d="M-32-21v39M30-21v39" stroke="#9cdeff" opacity=".7"/>
    <path d="M0-71v21"/><circle cy="-70" r="6" fill="#ffcb4e"/>
    <path d="M-50-28Q-31-57 0-57T50-28Z" fill="url(#scarlet)"/>
    <path d="M-29-39q10-11 27-12" stroke="#ffd5b6" stroke-width="5" fill="none"/>
    <rect x="-49" y="-30" width="98" height="8" rx="3" fill="#315780"/>
    <rect x="-59" y="21" width="118" height="13" rx="4" fill="#3a628e"/>
    <path d="M-54 22V3h108v19m-78-17v15M24 5v15M0 4v16" stroke-width="3.2" fill="none"/>
    ${lit ? '<circle r="82" fill="url(#halo)" stroke="none"/><circle r="14" fill="#ffffd5" stroke="none"/>' :
    '<rect x="-13" y="-12" width="26" height="24" rx="7" fill="#577daa" stroke-width="3"/>'}
  </g>`);
}

export function planks(y, color = '#ca7954') {
  return `<g transform="translate(0 ${y})" stroke-linecap="round">
    <rect x="-1800" width="4500" height="800" fill="${color}"/>
    ${many(7,i=>`<path d="M-1800 ${i*53}h4500" stroke="#824458" stroke-width="5"/><path d="M-1800 ${i*53+5}h4500" stroke="#ffcc82" stroke-width="4"/>`)}
    ${many(19,i=>`<path d="M${(i*137)%1180-120} ${(i*63)%140+8}q21-4 56 1m6 0h13" stroke="#743952" stroke-width="4" opacity=".25" fill="none"/>`)}
  </g>`;
}
export function flag(x, y, scale = 1) {
  return at(x, y, scale, `<g ${edge}><path d="M0 0v-76"/><path d="M0-72q-16-6-32 0t-31-1l8 15-8 13q21 5 33-1t30 0Z" fill="url(#scarlet)"/>
    <path d="M-42-65h18v13h-18Zm0 0 9 8 9-8" fill="white" stroke-width="1.8"/>
    <circle cy="-78" r="5" fill="#ffcd47"/></g>`);
}

export function duck(x, y, s = 1, reversed = false) {
  return at(x,y,s,`<g ${line(3)} transform="scale(${reversed?-1:1} 1)">
    <path d="M-32-20q8 7 22 4-3-18 13-21l-5-5q8-2 11 4c18 0 21 15 13 22C25 4-22 11-32-20Z" fill="#ffda4d"/>
    <path d="M-21-12q20-6 21 3-5 10-21-3Z" fill="#ffb434" stroke-width="2.4"/>
    <path d="M19-24q16-1 10 6l-10 2Z" fill="#fa8839" stroke-width="2.5"/>
    <circle cx="12" cy="-27" r="3" fill="${ink}" stroke="none"/><circle cx="7" cy="-21" r="3.4" fill="#ff9b70" stroke="none"/>
    <path d="M-35 1h59" stroke="#aff4ff" stroke-width="4"/>
  </g>`);
}

export function pip(x, y, scale = 1, lit = false) {
  return at(x,y,scale,`<g ${line(5)}>
    ${flag(-43,-100,1)}
    <path d="M-87-47v-47h31v45" fill="#ed5a47"/><rect x="-91" y="-99" width="39" height="12" rx="3" fill="#253e69"/>
    <path d="M-53-43v-66q0-18 14-18h79q15 0 18 18l10 66Z" fill="#fff2bf"/>
    <rect x="-64" y="-132" height="18" width="128" rx="9" fill="url(#scarlet)"/>
    <path d="M-50-126h68" stroke="#ffba92" stroke-width="4"/>
    <path d="M-36-89q0-10 10-10h57q10 0 12 11l4 20q0 7-8 7h-65q-10 0-10-11Z" fill="#254267"/>
    <path d="M-29-86q1-7 6-7h43q-22 1-49 19Z" fill="#3a6987" stroke="none"/>
    <path d="M-16-83v7m43-7v7" stroke="#8efbff" stroke-width="8"/>
    <path d="M0-73q6 8 12 0" stroke="#93fcff" stroke-width="3.5" fill="none"/>
    <path d="M-106-55h156l70-15Q111-25 80-8 34 5-70-3q-31-16-36-52Z" fill="url(#amber)"/>
    <path d="M-97-22q40 8 107 6t95-14Q96-8 74-4H-69Q-90-9-97-22Z" fill="#e85746" stroke-width="3"/>
    <path d="M-108-57q106 18 231-14" stroke-width="15" fill="none"/>
    <path d="M-108-57q106 18 231-14" stroke-width="7" stroke="#5482a7" fill="none"/>
    ${at(-55,-43,0.81,ring)}
    ${many(3,i=>`<circle cx="${i*31}" cy="${-31-i*3}" r="7" fill="#24618b" stroke-width="3.7"/>`)}
    <path d="M67-64v-14l13-5" fill="none"/>
    <circle cx="82" cy="-84" r="12" fill="${lit?'#ffffcc':'#ffe275'}"/>
    ${lit?'<circle cx="83" cy="-84" r="45" stroke="none" fill="url(#halo)"/>':''}
    <path d="M-122 0q25-13 48-2t46-1q25-9 47-1t45 0q22-10 51 0m-162 16h60m12-2h10m54-3h25" fill="none" stroke="#a7ebff" stroke-width="6"/>
  </g>`);
}

// A compact version of Sparky for scenes that need a driver.
export function sparky(x,y,scale=1) {
  return at(x,y,scale,`<g ${edge}><path d="M-25 8v-25q0-23 25-23t25 23V8" fill="#f6fdff"/>
    ${at(0,-10,0.65,bolt)}
    <g transform="rotate(6 0 -59)">
    <path d="M0-84v-15"/><circle cy="-99" r="6" fill="#ffaf23"/>
    <rect x="-48" y="-69" width="96" height="27" rx="9" fill="#258eff"/>
    <rect x="-38" y="-86" width="77" height="58" rx="20" fill="url(#aluminum)"/>
    <rect x="-27" y="-75" width="59" height="36" rx="13" fill="#203454"/>
    <path d="M-12-62v7m29-7v7" stroke="#78ffff" stroke-width="6"/>
    <path d="M-3-52q5 7 11 0" stroke="#94f8ff" fill="none" stroke-width="3"/>
    <path d="M-17-49h3m34-1h3" stroke="#ff979a"/>
    </g><path d="M-31-29q23 13 62 0l-3 10q-29 10-56 0Z" fill="#ff9136"/>
  </g>`);
}

export function pack(scale = 1) {
  return at(0,0,scale,`<g ${edge}><path d="M-20-24v-21h40v21" stroke-width="9" fill="none"/>
    <rect x="-44" y="-39" width="16" height="16" rx="4" fill="#ff6554"/><rect x="28" y="-39" width="16" height="16" rx="4" fill="#84caff"/>
    <rect x="-57" y="-29" width="114" height="67" rx="9" fill="url(#blueBox)"/>
    <rect x="-60" y="-30" width="120" height="13" rx="5" fill="#334e78"/>
    <path d="M-43-6h12m-6-6V0M29-6h12" stroke="#fff" stroke-width="4"/>
    <path d="M-44 27h27m32 0h29" stroke="#163c78" stroke-width="5"/>
    ${at(0,9,1,bolt)}</g>`);
}
export function batteryMeter(x, y, scale) {
  return at(x,y,scale,`<g ${edge}>
    <path d="M-10-31v-9h20v9" fill="#ffda58"/>
    <rect x="-28" y="-32" width="56" height="87" rx="8" fill="#253c61"/>
    ${many(5, i=>`<rect data-bar="${i}" x="-19" y="${34-14*i}" width="38" height="10" rx="3" fill="#58ffaa" stroke="none"/>`)}
  </g>`);
}
export function meterBars(root, amount) {
  root.querySelectorAll('[data-bar]').forEach(bar=>{
    bar.setAttribute('fill', amount > +bar.dataset.bar/5 ? '#62ffae' : '#426583');
  });
}
