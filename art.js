// The workbench, parts tray and saved builds share this 200-unit coordinate
// system. Terminals follow the actual binding posts on each photographed part.
const lamps=new Set(['lamp','bulb']);
const fans=new Set(['fan','turbo']);
const sizeOf=kind=>kind==='bulb' ? .76 : kind==='fan' ? .88 : 1;
export function terminals(kind){
  const scale=sizeOf(kind);
  const [x,y]=lamps.has(kind)?[50.8,126.5]:fans.has(kind)?[31,170]:[32,172];
  return [(100-(100-x)*scale)/200,1-(200-y)*scale/200];
}
// The middle of the part that turns, as a fraction of the drawing.
export function hub(kind){
  const scale=sizeOf(kind);
  const [x,y]={fan:[99,102.5],turbo:[99.3,104],motor:[164,106],engine:[176,100]}[kind];
  return [(100-(100-x)*scale)/200,1-(200-y)*scale/200];
}
const photo=(name,x,y,w,h=w)=>`<image x="${x}" y="${y}" width="${w}" height="${h}" href="./assets/real/${name}.webp" preserveAspectRatio="none"/>`;
// Each sheet has a 1254 x 1254 design grid. An inner viewport keeps neighbours
// out of the drawing, even when the outer SVG overflows for the light spill.
const cells={
  motor:['parts',26,151,590,350],speaker:['parts',650,35,570,570],
  led:['parts',183,651,265,573],buzzer:['parts',712,680,437,529],
  engine:['machines',524,717,716,418],turbo:['machines',664,33,552,552],
  flood:['lights',34,68,577,522],horn:['lights',626,71,623,470],
  beacon:['lights',29,640,579,583],siren:['lights',640,637,594,593],
  lift:['fittings',27,22,583,592],resistor:['fittings',661,173,557,345],
  toggle:['fittings',146,661,337,569],weight:['fittings',758,661,360,564]
};
function cutout(kind,x,y,w,h){
  const [file,...view]=cells[kind];
  return `<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="${view.join(' ')}" preserveAspectRatio="none" style="overflow:hidden">${photo(file,0,0,1254)}</svg>`;
}
function base(id){
  return `<defs>
    <linearGradient id="${id}-rail" x2="0" y2="1">
      <stop stop-color="#726758"/><stop offset=".06" stop-color="#ffecd4"/>
      <stop offset=".18" stop-color="#d6c4ad"/><stop offset=".6" stop-color="#94877a"/>
      <stop offset=".66" stop-color="#584738"/><stop offset=".7" stop-color="#b2997f"/>
      <stop offset="1" stop-color="#594a3c"/>
    </linearGradient>
    </defs>
    <rect x="9" y="159" width="182" height="38" rx="9" fill="#171310"/>
    <rect x="9" y="154" width="182" height="37" rx="8" fill="url(#${id}-rail)" stroke="#31241e" stroke-width="1.4"/>
    <path d="M17 178H183" stroke="#fff2dd" opacity=".6"/>
    <rect x="55" y="163" width="90" height="12" rx="2" fill="#2c241e" stroke="#bcac99"/>
    <g fill="#eee2ce" font-family="monospace" font-weight="bold" font-size="9" text-anchor="middle">
      <text x="78" y="172">+</text><text class="dc" x="100" y="172">DC</text><text x="122" y="172">−</text></g>`;
}
function lamp(broken){
  // Both exposures share a socket. The solver fades the lit glass on top of
  // the cold filament; opening the circuit can leave the part switched on.
  const cold=photo('lamp-off',20,0,160,200);
  if(broken)return cold+`<path fill="#120f0e" opacity=".87" d="M79 84C72 67 59 61 59 44A40 40 0 0 1 139 44C139 61 126 67 120 84Q101 94 79 84Z"/>
    <path d="M91 75 87 45l7 3-3-6m17 33 4-29-5 3-3-5" stroke="#f9e8ba" stroke-width="1.4" fill="none"/>
    <path d="m96 39-3-6m8 6 4-6m-6 16 1 5" stroke="#f87c20" stroke-width="2"/>`;
  return cold+`<g class="lit-glass" style="opacity:var(--glow,1)">${photo('lamp',20,0,160,200)}</g>`;
}
function fan(kind,id,tile){
  const turbo=kind==='turbo';
  const picture=turbo?cutout('turbo',0,0,200,200):photo('fan',0,0,200);
  if(tile)return picture;
  const [x,y,r,hub]=turbo?[99.3,104,81,27]:[99,102.5,75.6,30.5];
  // Only the blades move. The bearing and the housing catch light from
  // the same window even as the rotor spins up or coasts to a stop.
  return `<defs>
    <g id="${id}-fan">${picture}</g>
    <clipPath id="${id}-blade"><circle cx="${x}" cy="${y}" r="${r}"/></clipPath>
    <clipPath id="${id}-frame">
      <path clip-rule="evenodd" d="M0 0H200V200H0Z M${x-r+.4} ${y}a${r-.4} ${r-.4} 0 1 0 ${2*r-.8} 0a${r-.4} ${r-.4} 0 1 0 ${-2*r+.8} 0"/>
      <circle cx="${x}" cy="${y}" r="${hub}"/>
    </clipPath>
  </defs>
  <g clip-path="url(#${id}-blade)">
    <g class="rotor blades" style="transform-origin:${x}px ${y}px"><use href="#${id}-fan"/></g>
  </g>
  <use clip-path="url(#${id}-frame)" href="#${id}-fan"/>`;
}
function motor(kind){
  const big=kind==='engine',x=big?176:164;
  const housing=big?cutout(kind,4,44,192,112):cutout(kind,14,52,172,102);
  return `<rect x="49" y="137" width="83" height="24" rx="3" fill="#554437"/>
    ${housing}
    <g transform="translate(${x} ${big?100:106}) scale(${big ? .47 : .59} 1)">
      <g class="rotor">
        <circle r="28" fill="#995428" stroke="#f1c390" stroke-width="2"/>
        <circle r="24" fill="none" stroke="#eda565" stroke-width="1.4" stroke-dasharray="2 2"/>
        <circle r="7" fill="#d8d2bf" stroke="#5f3e24" stroke-width="2"/>
        <path d="M-4 0H4" stroke="#4b3325" stroke-width="2"/>
        <circle cy="-17" r="5" fill="#351805"/><circle cx="14" cy="9" r="5" fill="#351805"/>
        <circle cx="-14" cy="9" r="5" fill="#351805"/>
        <path d="M0 -26V-21" stroke="#fff5c5" stroke-width="4"/>
      </g>
    </g>`;
}
function lift(){
  return cutout('lift',14,0,160,162)+`
    <g transform="translate(160 32)"><g class="rotor"><circle r="8" fill="#50412b" stroke="#342820"/>
    <path d="M-5 0H5M0-5V5" stroke="#deb65a" stroke-width="2"/></g></g>
    <svg x="128" y="34" width="62" height="128" viewBox="0 0 62 128" style="overflow:hidden">
      <g class="crane-load"><path d="M32 -48V70" stroke="#181513" stroke-width="2.8"/>
      <path d="M32 -48V70" stroke="#d5bd97" stroke-width="1" stroke-dasharray="3 2"/>
      <g class="crane-weight">${cutout('weight',14,67,36,56)}</g></g>
    </svg>`;
}
// A spring return button. Only the cap moves inside the polished collar.
// Keep the face, sleeve and metal contacts on the same 200-unit binding rail.
function pushButton(id){
  const finish=(name,stops)=>`<linearGradient id="${id}-${name}">
    ${stops.map(([at,color])=>`<stop offset="${at}" stop-color="${color}"/>`).join('')}
  </linearGradient>`;
  const paint=name=>'url(#'+id+'-'+name+')';
  return `<defs>
    ${finish('steel',[[0,'#211e1c'],[.04,'#8b7e6c'],[.09,'#f6e2c4'],[.17,'#7f7773'],[.25,'#453831'],[.36,'#a3a09c'],[.48,'#fff6e4'],[.59,'#beb3a5'],[.72,'#5b4b40'],[.83,'#2b2620'],[.92,'#e1d2b8'],[.98,'#7c6b52'],[1,'#352a21']])}
    ${finish('rim',[[0,'#1c1714'],[.09,'#534a42'],[.19,'#302b29'],[.59,'#161210'],[.86,'#302a23'],[1,'#0c0a09']])}
    ${finish('red',[[0,'#5d0904'],[.07,'#bc1206'],[.17,'#f94a23'],[.24,'#df1d07'],[.51,'#ae0c03'],[.85,'#710603'],[.97,'#b71708'],[1,'#590601']])}
    <radialGradient id="${id}-cap" cx=".39" cy=".24" r=".83">
      <stop stop-color="#ff6d45"/><stop offset=".4" stop-color="#fb3213"/>
      <stop offset=".8" stop-color="#d01806"/><stop offset=".97" stop-color="#a60b04"/><stop offset="1" stop-color="#e7250f"/>
    </radialGradient>
    <linearGradient id="${id}-shine" x2="0" y2="1">
      <stop stop-color="#fff3dc" stop-opacity=".88"/><stop offset="1" stop-color="#ffe6d8" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <path d="M54 123h92v32q-46 11-92 0Z" fill="${paint('steel')}" stroke="#251f1a" stroke-width="2"/>
  <path d="M34 94h132v34c0 34-132 34-132 0Z" fill="${paint('rim')}" stroke="#150e0a" stroke-width="2"/>
  <path d="M34 112c0 37 132 37 132 0v9c0 37-132 37-132 0Z" fill="${paint('steel')}"/>
  <ellipse cx="100" cy="94" rx="66" ry="31" fill="${paint('steel')}" stroke="#302217" stroke-width="2"/>
  <ellipse cx="100" cy="94" rx="61" ry="27" fill="#25201e" stroke="#eee0cb" stroke-width="1.5"/>
  <ellipse class="push-rim" cx="100" cy="94" rx="57" ry="24" fill="#150c06" stroke="#65594b" stroke-width="3"/>
  <g class="push-cap">
    <path d="M49 66h102v24c0 32-102 32-102 0Z" fill="${paint('red')}" stroke="#5f0903" stroke-width="1.5"/>
    <ellipse cx="100" cy="66" rx="51" ry="25" fill="${paint('cap')}" stroke="#681004" stroke-width="1.3"/>
    <ellipse cx="100" cy="65" rx="48" ry="22" fill="none" stroke="#ff9a62" opacity=".55"/>
    <path d="M59 61Q70 42 112 46Q75 50 59 61" fill="${paint('shine')}"/>
    <path d="M122 48q16 4 21 12l-10-4Z" fill="#ffb696" opacity=".42"/>
    <text x="100" y="74" fill="#fff9db" stroke="#8c1607" stroke-width="2.3" paint-order="stroke"
      text-anchor="middle" font-family="Arial,sans-serif" font-size="19" font-weight="bold">PUSH</text>
  </g>`;
}
function emitter(kind,broken){
  if(kind==='led'){
    const body=cutout('led',66,13,68,147);
    return broken?`<g style="filter:grayscale(1) brightness(.42)">${body}</g><path d="m102 37-8 12 12 6-8 13" fill="none" stroke="#f3d2ad" stroke-width="2"/>`:
      body+'<ellipse cx="100" cy="65" rx="29" ry="41" fill="#ff2715" style="opacity:var(--glow,1)"/>';
  }
  if(kind==='flood'){
    const lights=Array.from({length:8},(_,i)=>`<rect x="${76+(i%4)*13.8}" y="${62+Math.floor(i/4)*14.5}" width="8" height="8" rx="1.4" fill="#fffde2"/>`).join('');
    return cutout(kind,10,12,180,148)+`<g style="opacity:var(--glow,1)">${lights}</g>`;
  }
  if(kind==='beacon'||kind==='siren')return cutout(kind,22,5,156,156);
  return '';
}
// Soot, a crack and the last glowing edges on a part that got too much.
// The middle of each patch follows the photographed part, not its frame.
const wounds={
  motor:[88,103,46],engine:[92,98,50],fan:[99,102,58],turbo:[99,104,62],speaker:[100,84,56],
  buzzer:[100,84,42],horn:[92,80,50],siren:[100,86,54],beacon:[100,82,52],lift:[78,84,52]
};
function charred(kind,id,body){
  const wound=wounds[kind];
  if(!wound)return body;
  const [x,y,r]=wound;
  return `<defs><radialGradient id="${id}-soot"><stop stop-color="#070504" stop-opacity=".95"/>
      <stop offset=".45" stop-color="#0d0907" stop-opacity=".72"/><stop offset="1" stop-color="#1a120c" stop-opacity="0"/></radialGradient></defs>
    <g style="filter:grayscale(.75) brightness(.5) contrast(1.1)">${body}</g>
    <g transform="translate(${x} ${y}) scale(${r/50})">
      <ellipse rx="52" ry="44" fill="url(#${id}-soot)"/>
      <path d="m-8-37 9 15-12 9 15 13-10 12 13 10-5 14" fill="none" stroke="#060403" stroke-width="7" stroke-linejoin="round"/>
      <path d="m-8-37 9 15-12 9 15 13-10 12 13 10-5 14" fill="none" stroke="#ff7b24" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="m4 0 17-7 7 8 12-5M-6 12l-16 1-6 9" fill="none" stroke="#e2541a" stroke-width="1.8"/>
      <path d="M-26-16q-8-9 1-14t4-13M24 20q10 4 7 13t8 12" fill="none" stroke="#d98a4c" stroke-width="2.6" stroke-linecap="round"/>
    </g>`;
}
// Thin smoke keeps rising for a few seconds after something burns out.
export const wisps=(x=100,y=50)=>`<g class="wisps" fill="none" stroke="#d9d2c8" stroke-width="7" stroke-linecap="round">
  ${[-16,2,19].map((dx,i)=>`<path style="--lag:${i*.55}s" d="M${x+dx} ${y}q-9-11 0-22t0-22"/>`).join('')}</g>`;
export function illustration(kind,id,tile=false,on=true,broken=false){
  let body;
  switch(kind){
    case 'lamp':case 'bulb':body=lamp(broken);break;
    case 'fan':case 'turbo':body=fan(kind,id,tile);break;
    case 'motor':case 'engine':body=motor(kind);break;
    case 'speaker':body=`<g class="cone">${cutout(kind,20,2,160,160)}</g>`;break;
    case 'buzzer':body=cutout(kind,41,19,118,143);break;
    case 'horn':body=cutout(kind,4,15,192,146);break;
    case 'lift':body=lift();break;
    case 'resistor':body=cutout(kind,16,62,168,104);break;
    case 'push':body=pushButton(id);break;
    case 'toggle':body=`<g class="rocker${on?' closed':''}">${cutout(kind,56,12,88,149)}</g>`;break;
    default:body=emitter(kind,broken);
  }
  if(!broken&&['horn','speaker','buzzer','siren'].includes(kind)){
    body+=`<g class="soundwaves" fill="none" stroke="#ffdb88" stroke-width="3" stroke-linecap="round" style="opacity:var(--moving,0)">
      <path d="M14 62Q6 78 14 94M5 52Q-8 78 5 104M186 62Q194 78 186 94M195 52Q208 78 195 104"/></g>`;
  }
  if(broken)body=charred(kind,id,body)+(tile?'':wisps(wounds[kind]?.[0],wounds[kind]?Math.max(34,wounds[kind][1]-38):30));
  const ownBase=lamps.has(kind)||fans.has(kind);
  const scale=sizeOf(kind);
  const y=tile&&!ownBase?19:200*(1-scale);
  const light=!broken&&['lamp','bulb','led','beacon','siren','flood'].includes(kind);
  const glow=light?`<defs><radialGradient id="${id}-light">
    <stop stop-color="#fffce4" stop-opacity=".9"/><stop offset=".22" stop-color="currentColor" stop-opacity=".55"/>
    <stop offset=".55" stop-color="currentColor" stop-opacity=".21"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/>
    </radialGradient></defs>
    <g style="opacity:var(--glow,1)"><circle class="${kind==='beacon'||kind==='siren'?'flash':''}" opacity="${ownBase ? .4 : 1}" cx="100" cy="${ownBase?46:65}" r="${kind==='led'?57:97}" fill="url(#${id}-light)"/></g>`:'';
  return `<svg aria-hidden="true" class="drawing art-${kind}" viewBox="0 0 200 200">
    ${tile||ownBase?'':base(id)}
    <g transform="translate(${100*(1-scale)} ${y}) scale(${scale})"><g class="part-body">${body}${glow}</g></g>
  </svg>`;
}

// Burst particles. Each kind of failure has its own word and colors.
const bursts={
  pop:['POP!',51,['#ff5b27','#ffdd38','#fffbc3'],5],
  fizz:['FZZT!',43,['#4d5a78','#9fd2ff','#f2fbff'],8],
  bang:['BANG!',41,['#e02b12','#ff9a1f','#fff3a8'],9],
  boom:['BOOM!',40,['#e02b12','#ff9a1f','#fff3a8'],9]
};
export const burstKind=kind=>['bulb','lamp','led'].includes(kind)?'pop':'fizz';
const ink="#3c2518";
const repeated=(n,fn)=>Array.from({length:n},(_,i)=>fn(i,i*360/n)).join('');
const group=(what,attr='')=>`<g ${attr}>${what}</g>`;
const fill=(color,width)=>`fill="${color}" ${width==null?'':width===0?'stroke="none"':'stroke-width="'+width+'"'}`;
const path=(d,c='none',w)=>`<path d="${d}" ${fill(c,w)}/>`;
const rect=(x,y,w,h,r,c,s)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" ${fill(c,s)}/>`;
const circle=(x,y,r,c,s)=>`<circle cx="${x}" cy="${y}" r="${r}" ${fill(c,s)}/>`;
const tilt=(body,degrees,x=100,y=100)=>group(body,`transform="rotate(${degrees} ${x} ${y})"`);
export function burstArt(kind='pop'){
  const [word,size,[outer,middle,core],puffs]=bursts[kind];
  const blast='M0 -99 16 -64 48 -86 43 -50 94 -62 66 -27 105 -10 77 10 100 41 61 39 69 84 35 62 18 100 -3 69 -32 99 -42 59 -80 80 -69 39 -107 33 -79 6 -105 -27 -65 -28 -81 -77 -33 -57 -23 -95 -9 -63Z';
  const specks=repeated(16,(i,angle)=>{
    const travel=119+i%5*10;
    const color=['#ff7330','#ffbe17','#fff796','#ff5a2d'][i%4];
    const shape=i%3===0?path('M0-12 3-4 11 0 3 3 0 12 -3 3 -11 0 -3-4Z',color,2.4):
      i%3===1?circle(0,0,4+i%3,color,2.1):rect(-3,-10,6,22,3,color,2);
    return tilt(group(shape,`class="ember" style="--reach:-${travel}px;--lag:${i%4*16}ms"`),angle,0,0);
  });
  const clouds=repeated(puffs,i=>group(
    circle(0,0,12+i*2,'#8494a8',0)+circle(-7,-4,7+i,'#b1c1d0',0),
    `class="smoke" style="--drift:${i%2===0?-1:1};--lag:${i*90}ms"`));
  return `<svg class="burn-burst ${kind}" viewBox="-110 -110 220 220" aria-hidden="true" stroke="${ink}" stroke-width="5" stroke-linejoin="round">
      <circle class="shockwave" r="96" fill="none" stroke="#ffb326" stroke-width="10"/>
      ${clouds}${specks}
      <g class="boom">
       ${path(blast,outer,5)}
       <g transform="scale(.8)">${path(blast,middle,0)}</g>
       <g transform="scale(.60)">${path(blast,core,0)}</g>
       <g transform="rotate(-10)" text-anchor="middle" font-family="Fredoka, sans-serif" font-weight="700" font-size="${size}" stroke-width="9" paint-order="stroke">
         <text fill="#13325b" y="21">${word}</text><text y="15" fill="#fff">${word}</text>
       </g>
      </g>
    </svg>`;
}
