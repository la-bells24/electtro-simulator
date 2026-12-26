// The same parts are drawn at two scales. The workbench version adds a
// plug-in base and animates the moving pieces independently of the housing.
import { PARTS } from './circuit.js?v=burnout-20261226';

const ink='#173457';
const metal='url(#~chrome)';
const night='url(#~navy)';
const steel='url(#~steel)';
const yellow='url(#~amber)';
const aqua='url(#~aqua)';
const purple='url(#~purple)';
const red='url(#~red)';
const blue='url(#~blue)';
const white='#fff';
const repeated=(n,fn)=>Array.from({length:n},(_,i)=>fn(i,i*360/n)).join('');
const group=(what,attr='')=>`<g ${attr}>${what}</g>`;
const fill=(color,width)=>`fill="${color}" ${width==null?'':width===0?'stroke="none"':'stroke-width="'+width+'"'}`;
const path=(d,c='none',w)=>`<path d="${d}" ${fill(c,w)}/>`;
const line=(d,c=ink,w=4)=>`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}"/>`;
const rect=(x,y,w,h,r,c,s)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" ${fill(c,s)}/>`;
const circle=(x,y,r,c,s)=>`<circle cx="${x}" cy="${y}" r="${r}" ${fill(c,s)}/>`;
const tilt=(body,degrees,x=100,y=100)=>group(body,`transform="rotate(${degrees} ${x} ${y})"`);
const rotator=(body,x,y)=>group(body,`class="rotor" style="transform-origin:${x}px ${y}px"`);
const fade=(body,variable='--glow')=>group(body,`style="opacity:var(${variable},1)"`);
const palettes={
  smoked:['#293346','#495570','#808aa0','#c8ced5'],
  chrome:['#7a98ba','#daebfa','#fff','#d9e8f6','#a2bfd9','#7093b8'],
  navy:['#426695','#284c75','#153354'], steel:['#f8fcff','#c1d5ea','#84a5ca'],
  amber:['#fff278','#ffca27','#ffa20d','#ed7008'], aqua:['#90fff5','#37e2d2','#08b3b6','#07859d'],
  purple:['#d4b8ff','#a772ff','#7953df','#5e34bb'], red:['#ff9470','#ff5344','#cf2831'],
  blue:['#8cdfff','#37abff','#147fdf','#1656ac']
};
const url=id=>'url(#~'+id+')';
const gradient=(id,colors)=>`<linearGradient id="~${id}" x1="0" x2="${id==='chrome'?1:.2}" y1="0" y2="${id==='chrome'?0:1}">${colors.map((c,i)=>`<stop offset="${i/(colors.length-1)}" stop-color="${c}"/>`).join('')}</linearGradient>`;
const lightDefs=`<radialGradient id="~lit" cx=".52" cy=".54" r=".55">
<stop stop-color="#fffedf"/><stop offset=".4" stop-color="#fffa8a"/><stop offset=".76" stop-color="#ffe32c"/><stop offset="1" stop-color="#ffae0d"/></radialGradient>
<radialGradient id="~glow"><stop stop-color="#fff8a0"/><stop offset=".55" stop-color="#ffe558" stop-opacity=".54"/><stop offset="1" stop-color="#ffdd25" stop-opacity="0"/></radialGradient>
<linearGradient id="~glass" x1="0" x2=".4" y1="0" y2="1"><stop stop-color="#ffffff"/><stop offset="1" stop-color="#c7def1"/></linearGradient>`;
const bolt=(x,y,c=white)=>group(path('M0 -12H10L3 -2H11L-4 13L-1 3H-9Z',c,0),`transform="translate(${x} ${y})"`);

function base(){
  return rect(13,154,174,39,13,night,4.2)+rect(13,148,174,37,13,steel,4.2)+
  line('M27 153h146','#fff',3)+rect(67,158,66,18,8,night,2.8)+
  line('M78 167h6m7 0h6m7 0h6m7 0h5','#a1bbd9',3);
}

function bulb(small){
  const glass='M76 127C76 102 48 102 48 65a52 52 0 1 1 104 0c0 35-28 39-28 62Z';
  const rays=repeated(12,(i,a)=>i>4&&i<8?'':tilt(line('M100 -1v-11','#ffb517',6),a,100,65));
  return fade(circle(100,65,119,url('glow'),0)+rays)+
    path('M79 138v9q0 13 13 13h16q13 0 13-13v-9Z',night)+
    path(glass,url('glass'))+fade(path(glass,url('lit')))+
    path('M52 61q6-53 65-42Q69 20 52 61Z','#fff6cb',0)+
    line('M67 48q4-10 16-15',white,9)+circle(64,61,4,white,0)+
    line('M135 74q-2 12-13 22','#fff7c3',4)+
    line('M92 122 79 69m29 53 13-53','#815f39',3.8)+
    line('M79 69q7-11 13 1t9 0q5-12 10-1t10 0','#ad7b43',4.6)+
    fade(line('M79 69q7-11 13 1t9 0q5-12 10-1t10 0','#ff8611',6)+
      line('M79 69q7-11 13 1t9 0q5-12 10-1t10 0',white,2.8))+
    rect(77,116,46,35,9,metal,4)+
    [118,128,138].map(y=>tilt(rect(73,y,54,11,5,metal,3.5),-5,100,y)).join('')+
    (small?line('M85 152h29',white,2):'');
}

function fan(large){
  const blade=large?'M101 74Q97 45 127 31Q148 33 151 66C133 65 120 63 105 79Z':
    'M96 71Q77 36 109 22Q137 19 153 60C134 73 124 56 104 80Z';
  const n=large?6:4;
  return path('M89 115h22l5 30q14 0 22 9H62q4-9 22-9Z',metal)+
    rect(54,145,92,13,6,large?purple:aqua,4)+
    circle(100,77,68,night,4.5)+circle(100,77,65,large?purple:aqua,3.5)+
    circle(100,77,57,'#e6faff',4)+
    repeated(8,(_,a)=>tilt(line('M100 77V23','#a8c2d6',2.8),a,100,77))+
    rotator(repeated(n,(_,a)=>tilt(path(blade,large?purple:aqua,3.8)+
      line(large?'M111 51q8-12 15-13':'M96 48q-1-14 15-19',large?'#eadcff':'#b3fff8',3.8),a,100,77)),100,77)+
    circle(100,77,16,night,3.6)+circle(100,77,12,yellow,3)+circle(97,73,3.6,white,0)+
    line('M46 59q10-29 36-37',white,3.2)+
    repeated(4,(_,a)=>tilt(circle(100,16,1.8,ink,0),a+40,100,77))+
    fade(group(line('M16 50Q6 68 12 95M25 32l-3 5m-2 71 4 7M178 43q19 24 7 59m-11 15-3 4',large?'#9672ef':'#20bcb9',4.2),'class="wind"'),'--moving');
}

function motor(big,tile){
  const wires=line('M39 65C25 57 14 67 12 42M39 84Q6 82 9 109',ink,8)+
    line('M39 65C25 57 14 67 12 42','#fb4b38',4)+line('M39 84Q6 82 9 109','#3086fb',4);
  const shell=rect(29,36,106,86,18,big?purple:steel,4.8)+
    rect(26,43,23,72,10,big?night:red,4)+
    path('M49 36h63q-11 42 0 86H49q-11-44 0-86Z',big?purple:steel)+
    line('M57 46h43',big?'#e7d5ff':white,5)+
    [0,10,20].map(dx=>rect(57+dx,85,5,19,2,ink,0)).join('')+
    `<ellipse cx="120" cy="79" rx="23" ry="43" fill="${metal}"/>`+
    `<ellipse cx="123" cy="79" rx="13" ry="27" fill="${night}" stroke-width="3.4"/>`+
    rect(120,72,65,14,6,metal,3.8)+
    (big?bolt(75,67):'');
  if(tile)return tilt(wires+shell,-18,100,76);
  const shaft=group(rotator(repeated(8,(_,a)=>tilt(rect(160,34,13,21,3,yellow,3.5),a,166,79))+
    circle(166,79,33,yellow,3.6)+circle(166,79,23,'#fff1ae',3.6)+
    repeated(3,(_,a)=>tilt(circle(166,64,4.3,ink,0),a,166,79))+
    circle(166,79,9,metal,3.6)+line('m162 82 8-6',ink,2.4),166,79),
    'transform="translate(49.8 0) scale(.7 1)"');
  return rect(67,97,36,53,6,metal)+rect(37,141,94,16,6,night)+
    path('M37 62Q17 70 14 130L31 151M51 86Q37 136 165 151','none',6)+
    line('M37 62Q17 70 14 130L31 151','#ff5041',3)+
    shell+shaft+fade(line('M154 18q12-6 23 0m-15-9h7m-11 129q9 4 17 0','#3596f6',4),'--moving');
}

function soundWaves(){
  return fade(group(line('M34 51q-23 24-1 53m-13-61q-27 33-1 69M166 51q23 24 1 53m13-61q27 33 1 69','#8a68e7',5),'class="soundwaves"'),'--moving');
}
function speaker(){
  return soundWaves()+rect(48,3,108,154,16,night)+
    rect(43,3,105,150,16,purple,4.5)+
    line('M52 25q-1-14 10-14h65','#e9d6ff',4)+
    rect(59,20,73,27,10,night,3)+
    circle(82,33,8,steel,3)+circle(109,33,8,steel,3)+
    circle(95.5,96,43,ink,0)+circle(95.5,96,38,'#364e78',2.5)+
    group(circle(95.5,96,31,night,3.5)+circle(95.5,96,18,yellow,3.6)+
      line('M85 95q.8-7 9-10','#fff6ad',3),'class="cone"')+
    [56,135].map(x=>circle(x,141,2,ink,0)).join('');
}

function led(){
  return line('M81 113v41m39-41 1 41',ink,11)+line('M81 113v41m39-41 1 41','#b6d0ea',5)+
    fade(circle(100,75,88,'#ff6274',0)+circle(100,75,100,'#ff7688',0),'--led-halo')+
    path('M56 107V65a44 44 0 0 1 88 0v42Z',red,4.8)+
    fade(path('M62 106V66a38 38 0 0 1 76 0v40Z','#ff2f44',0))+
    line('M71 64q0-19 19-25',white,8)+
    path('M77 108V82h9l9 12v14Zm28 0V94L95 78h28v30Z','#922747',0)+
    fade(circle(100,78,9,'#ffedbf',0)+line('M34 75H18m146 0h16M46 34 34 22m120 12 12-12M100 6V-6','#ff5344',6))+
    rect(48,104,104,19,7,red)+line('M58 110h24','#ffceca',3);
}
function buzzer(){
  return soundWaves()+line('M80 102v51m40-51v51',ink,10)+line('M80 102v51m40-51v51','#efc069',4)+
    rect(41,33,118,99,28,night)+path('M42 78V53h116v25q-7 31-59 31T42 78Z',yellow,3)+
    '<ellipse cx="100" cy="57" rx="59" ry="33" fill="#385379"/>'+
    '<ellipse cx="100" cy="56" rx="20" ry="12" fill="#0e2441"/>'+
    line('M55 53q7-15 35-20','#6c95b8',4)+line('M126 53h16m-8-8v16',white,4);
}
function horn(){
  return path('M73 99v44H54v12h82v-12h-26V99Z',steel)+
    tilt(rect(27,53,79,52,19,night)+rect(42,52,36,54,9,red)+
    path('M69 57q45-2 78-32v109q-35-31-78-32Z',yellow)+line('M80 65q27-2 52-18',white,5)+
    '<ellipse cx="147" cy="79" rx="23" ry="55" fill="url(#~amber)"/>'+
    '<ellipse cx="149" cy="79" rx="14" ry="42" fill="#e86711"/>'+
    fade(line('M179 58q11 18 1 40m9-53q17 31 2 63','#fa8e17',4.5),'--moving'),-12,90,80);
}
function beacon(siren){
  const fill=siren?blue:red;
  const glass='M47 128V68a53 53 0 0 1 106 0v60Z';
  return path(glass,fill)+
    fade(group(path(glass,siren?'#83f8ff':'#ffcb54',0)+circle(100,79,30,'#fff4b8',0)+
      line('M19 65H4m24-31-14-9m167 40h15m-24-31 14-9M100 0v-10',siren?'#20adff':'#ff762e',6),'class="flash"'))+
    line('M63 68V56q4-15 17-20',white,8)+
    rect(35,120,130,36,10,night)+rect(47,130,106,14,4,yellow,2)+
    [0,20,40,60,80].map(dx=>line('M'+(66+dx)+' 132l-9 10',ink,6)).join('');
}
function flood(){
  return path('M75 99v42H48v14h104v-14h-26V99Z',metal)+
    rect(15,22,170,108,15,night)+rect(24,31,152,90,9,yellow)+
    rect(33,40,134,72,7,steel)+fade(circle(100,72,120,url('glow'),0))+
    repeated(8,i=>{const x=52+i%4*32, y=i<4?60:90;
      return circle(x,y,12,'#a2b3c7',2)+fade(circle(x,y,11,'#fff38a',0)+circle(x,y,7,white,0))})+
    fade(line('M2 33-6 23m205 10 8-10M63 6 59-5m78 11 4-11','#ffb21e',5));
}
function lift(){
  return path('M34 154V31h28v123ZM20 36V12h150v24Z',yellow)+
    line('M36 148l24-22-24-22 24-22-24-22 24-21M43 34 63 14l20 20 20-20 20 20 20-20',ink,3.2)+
    rect(20,142,58,15,4,night)+
    rect(28,53,65,43,6,yellow)+rect(39,61,43,25,4,blue,3)+
    line('m44 75 8-9m3 13 12-13','#b1f5ff',3)+
    line('M145 35v41',ink,4)+
    group(line('M145 37v58m-17 14 17-14 17 14',ink,4)+
      rect(122,108,46,40,5,'#ffa24e')+line('m129 116 30 25m0-25-30 25','#a55c26',3),
      'class="crane-load"')+
    circle(145,31,14,night)+rotator(circle(145,31,11,yellow,2)+line('m139 34 11-6',ink,4),145,31);
}
function resistor(){
  return line('M26 153v-42q0-26 20-26h108q19 0 19 26v42',ink,13)+
    line('M26 153v-42q0-26 20-26h108q19 0 19 26v42','#bcdaef',6)+
    rect(36,52,128,66,28,'#ffdf9f')+
    ['#ce3828','#f56326','#18365a','#de9a00'].map((c,i)=>line('M'+[61,84,106,139][i]+' 55v60',c,10)).join('')+
    line('M54 68h91','rgba(255,255,255,.72)',5);
}
function toggle(on){
  return rect(43,15,114,140,16,night)+rect(54,24,92,120,11,ink)+
    rect(58,on?27:38,84,101,10,on?'#126549':'#8b3337')+
    rect(58,on?37:26,84,100,9,on?'#38cd83':'#ff674c',3.4)+
    line(on?'M68 43h64':'M68 32h64','#ffffff99',4)+
    line('M100 52v20',white,7)+circle(100,103,11,'none',0)+
    '<circle cx="100" cy="103" r="12" fill="none" stroke="#fff" stroke-width="6"/>';
}
export function illustration(kind,id,tile=false,on=true,broken=false){
  const type=PARTS[kind].type;
  const shapes={
    bulb:()=>bulb(true),lamp:()=>bulb(false),motor:()=>motor(false,tile),engine:()=>motor(true,tile),
    fan:()=>fan(false),turbo:()=>fan(true),flood,speaker,buzzer,led,horn,
    lift,resistor,beacon:()=>beacon(false),siren:()=>beacon(true),toggle:()=>toggle(on)
  };
  let drawing=broken?brokenLamp(kind==='led'):shapes[kind]();
  if(kind==='bulb'||kind==='motor')drawing=group(drawing,'transform="translate(20 31) scale(.80)"');
  const offset={bulb:-4,lamp:4,motor:-5,engine:0,led:-6,buzzer:-5,fan:0,turbo:0,speaker:4,beacon:-4,toggle:-5};
  if(tile)drawing=group(drawing,`transform="translate(0 ${offset[kind]||0})"`);
  if(!tile)drawing=base()+group(drawing,'class="part-body"');
  if(tile&&['bulb','lamp','led','resistor','horn'].includes(kind))drawing=tilt(drawing,kind==='bulb'?-17:kind==='lamp'?12:kind==='led'?-11:-8);
  const defs=Object.entries(palettes).filter(([key])=>drawing.includes('#~'+key+')')).map(([key,colors])=>gradient(key,colors)).join('')+
    (type==='light'?lightDefs:'');
  return `<svg aria-hidden="true" class="drawing art-${kind}" viewBox="${tile?'0 -8 200 182':'0 0 200 200'}" fill="none" stroke="${ink}" stroke-linecap="round" stroke-linejoin="round" stroke-width="4.6"><defs>${defs}</defs>${drawing}</svg>`.replaceAll('~',id+'-');
}

// Soot-darkened glass and a gap between the two curled ends of the filament.
function brokenLamp(led){
  const soot=led?'M56 107V65a44 44 0 0 1 88 0v42Z':
    'M76 127C76 102 48 102 48 65a52 52 0 1 1 104 0c0 35-28 39-28 62Z';
  const glass=path(soot,url('smoked'))+
    line('M69 48q5-11 14-14','#bac5d4',7)+circle(66,59,3.5,'#dfeafa',0)+
    line('M128 81l-9 13','#9caec6',3)+
    line('M80 73l-9-5 2-8m45 4 9-7-3-8','#242d44',3.4)+
    group(line('M90 119 79 78Q74 68 83 65l4 6 3-5m21 54 9-42q1-11-6-10l-4 7-4-6','#182338',7)+
      line('M90 118 79 78Q74 68 83 65l4 6 3-5m21 54 9-42q1-11-6-10l-4 7-4-6','#e3d6c1',3.2)+
      circle(90,66,3.8,'#ff983a',0)+circle(106,69,3.8,'#ff983a',0))+
    line('M94 54 90 47m12 7 6-10m-6 38 4 7m-14-7-3 4','#ffcd61',3.8);
  if(led)return line('M81 113v41m39-41 1 41',ink,11)+line('M81 113v41m39-41 1 41','#b6d0ea',5)+glass+
    rect(48,104,104,19,7,night)+line('M58 110h24','#9ba4bd',3);
  return path('M79 138v9q0 13 13 13h16q13 0 13-13v-9Z',night)+glass+
    rect(77,116,46,35,9,metal,4)+[118,128,138].map(y=>tilt(rect(73,y,54,11,5,metal,3.5),-5,100,y)).join('');
}

export function burstArt(){
  const blast='M0 -99 16 -64 48 -86 43 -50 94 -62 66 -27 105 -10 77 10 100 41 61 39 69 84 35 62 18 100 -3 69 -32 99 -42 59 -80 80 -69 39 -107 33 -79 6 -105 -27 -65 -28 -81 -77 -33 -57 -23 -95 -9 -63Z';
  const specks=repeated(16,(i,angle)=>{
    const travel=119+i%5*10;
    const color=['#ff7330','#ffbe17','#fff796','#ff5a2d'][i%4];
    const shape=i%3===0?path('M0-12 3-4 11 0 3 3 0 12 -3 3 -11 0 -3-4Z',color,2.4):
      i%3===1?circle(0,0,4+i%3,color,2.1):rect(-3,-10,6,22,3,color,2);
    return tilt(group(shape,`class="ember" style="--reach:-${travel}px;--lag:${i%4*16}ms"`),angle,0,0);
  });
  const clouds=repeated(5,i=>group(
    circle(0,0,12+i*2,'#8494a8',0)+circle(-7,-4,7+i,'#b1c1d0',0),
    `class="smoke" style="--drift:${i%2===0?-1:1};--lag:${i*90}ms"`));
  return `<svg class="burn-burst" viewBox="-110 -110 220 220" aria-hidden="true" stroke="${ink}" stroke-width="5" stroke-linejoin="round">
      <circle class="shockwave" r="96" fill="none" stroke="#ffb326" stroke-width="10"/>
      ${clouds}${specks}
      <g class="boom">
       ${path(blast,'#ff5b27',5)}
       <g transform="scale(.8)">${path(blast,'#ffdd38',0)}</g>
       <g transform="scale(.60)">${path(blast,'#fffbc3',0)}</g>
       <g transform="rotate(-10)" text-anchor="middle" font-family="Fredoka, sans-serif" font-weight="700" font-size="51" stroke-width="9" paint-order="stroke">
         <text fill="#13325b" y="21">POP!</text><text y="15" fill="#fff">POP!</text>
       </g>
      </g>
    </svg>`;
}
