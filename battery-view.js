import {CELLS,MAX_CELLS,packVolts,packLabel} from './battery.js?v=burnouts-20270102';
import {icon} from './icons.js?v=burnouts-20270102';
const $=s=>document.querySelector(s);

// Width, height, sleeve and the color of the band around the positive end.
const looks={
  aaa:[24,86,['#0c3a2d','#1d8a62','#0a2c22'],'#e9c479'],
  aa:[31,102,['#2b211c','#5b4a40','#1a130f'],'#e0822c'],
  lithium:[38,112,['#123a66','#3b86cb','#0c2848'],'#dfe8ee'],
  nine:[54,92,['#3a1710','#a03b22','#2b0f0a'],'#e9c479'],
  twelve:[72,86,['#2c2f31','#6b7073','#1c1e1f'],'#f0ddb6']
};
let drawings=0;
export function cellArt(kind,burst=false){
  const [w,h,[dark,light,edge],band]=looks[kind],id='cell-'+kind+'-'+(++drawings);
  const block=kind==='nine'||kind==='twelve',top=block?11:7;
  const metal=`fill="url(#${id}-m)" stroke="#4b3826" stroke-width="1"`;
  const shade=(name,stops)=>`<linearGradient id="${id}-${name}">${stops.map(([at,color])=>`<stop offset="${at}" stop-color="${color}"/>`).join('')}</linearGradient>`;
  const ends=kind==='nine'?`<circle cx="${w*.28}" cy="7" r="6" ${metal}/><path d="M${w*.56} 3h${w*.28}l2 9h-${w*.28+4}Z" ${metal}/>`:
    kind==='twelve'?`<rect x="9" y="2" width="14" height="12" rx="2" fill="#d02c17" stroke="#55150b"/><rect x="${w-23}" y="2" width="14" height="12" rx="2" fill="#211c19" stroke="#080605"/>`:
    `<rect x="${w*.32}" y="1" width="${w*.36}" height="9" rx="2.5" ${metal}/>`;
  const marks=block?`<path d="M${w*.28-5} 21h10m-5-5v10M${w*.7-5} 21h10" stroke="#fff3dc" stroke-width="2.8"/>`:
    `<path d="M${w/2-5} ${top+12}h10m-5-5v10" stroke="#201409" stroke-width="2.8"/><path d="M${w/2-5} ${h-11}h10" stroke="#fff3dc" stroke-width="2.8"/>`;
  const name=CELLS[kind].name.replace(' ','');
  return `<svg class="cell-art" viewBox="0 0 ${w} ${h}" ${burst?'data-burst':''} style="--w:${w};--h:${h}" aria-hidden="true">
    <defs>${shade('m',[[0,'#6f5d49'],[.3,'#fff7e2'],[.6,'#b9a78d'],[1,'#5d4935']])}
    ${shade('b',[[0,dark],[.3,light],[.55,dark],[1,edge]])}
    ${shade('s',[[0,'#0006'],[.27,'#fff6'],[.45,'#fff0'],[1,'#0009']])}</defs>
    ${ends}
    <rect x="1" y="${top}" width="${w-2}" height="${h-top-1}" rx="${block?5:4}" fill="url(#${id}-b)" stroke="#170e08"/>
    ${block?`<rect x="1.500" y="${h*.36}" width="${w-3}" height="${h*.4}" fill="${band}"/>`:
      `<rect x="1.500" y="${top+.5}" width="${w-3}" height="21" rx="3.500" fill="${band}"/>`}
    <rect x="1.500" y="${top+.5}" width="${w-3}" height="${h-top-2}" rx="4" fill="url(#${id}-s)"/>
    ${marks}
    <text ${block?`x="${w/2}" y="${h*.63}" fill="#24160c" font-size="${kind==='nine'?21:23}" text-anchor="middle"`:
      `transform="translate(${w/2+w*.17} ${h*.56+3}) rotate(-90)" fill="#fff3dc" font-size="${w*.53}" text-anchor="middle"`} font-family="Arial,Helvetica,sans-serif" font-weight="700">${name}</text>
    ${burst?`<g transform="translate(${w/2} ${h*.42}) scale(${w/40} ${h/100})" stroke-linejoin="round">
      <path d="m-19-22 12 7 4-17 8 15 13-9-5 18 7 10-12 4 3 19-12-10-9 15-3-17-9-2 7-12Z" fill="#0b0706" stroke="#f0d9b0" stroke-width="2.5"/>
      <path d="m-8-9 7 3 3-9 4 11 6 1-7 6 1 10-7-7-6 6 1-10Z" fill="#ff8a24"/>
      <path d="M2 24q-5 12 1 19t-3 14" fill="none" stroke="#9fc46a" stroke-width="5" stroke-linecap="round"/></g>`:''}
  </svg>`;
}

// Spare batteries stand on top of the supply. Drag one into the box, or tap it.
export function batteryBox(){
  return `<div class="spares" role="group" aria-label="Spare batteries">${Object.keys(CELLS).map(kind=>
      `<button class="spare" data-action="addCell" data-cell="${kind}">${cellArt(kind)}<span aria-hidden="true">${CELLS[kind].name}</span></button>`).join('')}</div>
    <div class="cells" role="group" aria-label="Battery box">${Array.from({length:MAX_CELLS},(_,i)=>`<button class="cell" data-slot="${i}"></button>`).join('')}</div>
    <button class="to-supply" data-action="dcSupply" aria-label="Use the DC power supply" title="Back to the DC supply">
      <svg viewBox="0 0 40 40" aria-hidden="true"><path d="M8 31A16 16 0 1 1 32 31" fill="none" stroke="currentColor" stroke-width="2.600" stroke-dasharray="2.500 4.200"/><circle cx="20" cy="20" r="11" fill="#211b18"/><path d="M20 19V11" stroke="#ff9a11" stroke-width="3" stroke-linecap="round"/></svg>
      <b>DC dial</b></button>`;
}

// Only the number of batteries matters to the circuit. Remember which slot a
// child emptied, so the other batteries stay where they are.
let filled=[],shown='',shownKind,shownBurst=false;
export const setSlot=(slot,on)=>{filled[slot]=on};
export function updateBatteryBox(circuit,fixed){
  const {battery}=circuit,box=$('#supply'),burst=!!circuit.blown;
  box.classList.toggle('battery',!!battery);
  box.classList.toggle('fixed',fixed);
  const state=()=>(battery?battery.kind+battery.count:'supply')+burst+filled.join();
  if(state()===shown)return;
  const first=!shown,swapped=burst!==shownBurst,changed=shownKind!==battery?.kind;
  shownBurst=burst;
  shownKind=battery?.kind;
  if(changed)filled=[];
  const before=[...filled];
  if(battery){
    let spare=battery.count-filled.filter(Boolean).length;
    for(let i=0;i<MAX_CELLS;i++)if(!filled[i]&&spare>0){filled[i]=true;spare--}
    for(let i=0;i<MAX_CELLS;i++)filled[i]=!!filled[i];
    for(let i=MAX_CELLS-1;i>=0&&spare<0;i--)if(filled[i]){filled[i]=false;spare++}
  }
  for(const spare of box.querySelectorAll('.spare')){
    const {name,volts}=CELLS[spare.dataset.cell];
    const same=battery?.kind===spare.dataset.cell;
    const text=(same?'Add another ':'Use ')+(same?'':/^A/.test(name)?'an ':'a ')+name+' battery'+(/^A/.test(name)?', '+volts+' V':'');
    spare.setAttribute('aria-label',text);spare.title=text;
  }
  if(battery){
    const {name}=CELLS[battery.kind];
    box.querySelectorAll('.cell').forEach((slot,i)=>{
      const on=filled[i];
      if(changed||swapped||on!==slot.classList.contains('full')){
        slot.innerHTML=on?cellArt(battery.kind,burst):icon('plus',20);
        // Animate a new battery, but not the ones from a saved build.
        slot.classList.toggle('fresh',on&&!first&&!burst&&(swapped||!before[i]));
      }
      slot.classList.toggle('full',on);
      // Neighbors face opposite ways, like they do in a real battery box.
      slot.classList.toggle('upside-down',i===1&&!['nine','twelve'].includes(battery.kind));
      slot.dataset.action=burst?'fixSource':on?'takeCell':'addCell';
      slot.dataset.cell=battery.kind;
      const label=burst?'Fit new batteries':on?'Take out '+name+' battery '+(i+1):'Put '+(/^A/.test(name)?'an ':'a ')+name+' battery in slot '+(i+1);
      slot.setAttribute('aria-label',label);slot.title=label;
    });
    $('.cells').setAttribute('aria-label','Battery box, '+(battery.count?packLabel(battery)+', '+packVolts(battery)+' V':'empty'));
  }
  shown=state();
}
