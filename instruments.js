// The dial and the three meters use the same amber seven-segment displays.
// Keep ordinary, selectable text in the DOM for assistive technology.
const bars=[
  'M2 1H12L10 3H4Z', 'M12.5 1.5V11L10.5 10V4Z',
  'M12.5 12V22L10.5 19V13Z', 'M2 22.5H12L10 20.5H4Z',
  'M1.5 12V22L3.5 19V13Z', 'M1.5 1.5V11L3.5 10V4Z',
  'M2 11.5 4 10.5H10L12 11.5 10 12.5H4Z'
];
const segments=['012345','12','01643','01623','5612','05623','056432','012','0123456','012356'];
function sevenSegment(value){
  let x=0;
  const paths=Array.from(value,ch=>{
    const offset=x;
    if(ch==='.'){x+=5;return `<circle cx="${x-3}" cy="21" r="1.45"/>`}
    if(!(ch in segments)){x+=12;return `<text x="${offset}" y="21" font-size="19">${ch==='<'?'&lt;':ch}</text>`}
    x+=15;
    return `<path transform="translate(${offset} 0)" d="${[...segments[ch]].map(i=>bars[i]).join(' ')}"/>`;
  }).join('');
  return `<svg aria-hidden="true" viewBox="0 0 ${x+4} 24" class="digits" fill="currentColor"><g transform="translate(3 0) skewX(-6)">${paths}</g></svg>`;
}
export function setDisplay(el,value){
  if(el.textContent===value)return;
  el.textContent=value;
  const screen=el.parentElement;
  const [number,unit]=value.split(' ');
  screen.querySelector('.digits')?.remove();
  screen.insertAdjacentHTML('beforeend',sevenSegment(number));
  if(unit)screen.querySelector('small').textContent=unit;
}
const meters=[
  {name:'Voltage',unit:'V',range:15},
  {name:'Current',unit:'A',range:1},
  {name:'Power',unit:'W',range:10}
];
// Use the same range until the reading would leave the face. Keeping the
// lower end fixed makes zero current and an open circuit easy to recognize.
export function scaleFor(index,value){
  const first=meters[index].range;
  if(value<=first)return first;
  const decade=10**Math.floor(Math.log10(value));
  return [1,2,5,10].map(step=>step*decade).find(max=>value<=max);
}
const angle=portion=>-50+portion*100;
function scale(range){
  // Ticks, labels and needle are all referenced to the same spindle.
  let markup='<path d="M36.42 61.65A83 83 0 0 1 163.58 61.65" fill="none" stroke="#3b2a1b" stroke-width="1.1"/>';
  for(let i=0;i<=30;i++){
    const major=i%6===0;
    const a=angle(i/30),rad=a*Math.PI/180;
    markup+=`<path d="M100 ${major?21:26}V${major?34:32}" stroke="#251c13" stroke-width="${major?1.6:.88}" transform="rotate(${a} 100 115)"/>`;
    if(major){
      const label=Number((i/30*range).toFixed(1));
      markup+=`<text x="${100+104*Math.sin(rad)}" y="${115-104*Math.cos(rad)+4.5}">${label}</text>`;
    }
  }
  return markup;
}
export function buildMeters(){
  return meters.map(({name,unit},i)=>`
    <button class="meter" data-action="meter" data-i="${i}" title="Compare ${name.toLowerCase()}">
      <span class="meter-face" aria-hidden="true">
        <svg viewBox="0 0 200 105" text-anchor="middle" fill="#231a12">
          <g class="scale"></g>
          <text class="unit" x="100" y="69">${unit}</text>
          <g class="needle"><path d="M98.4 115 99.2 20 100 17 100.8 20 101.6 115Z" fill="#c12d0b" stroke="#912306" stroke-width=".55"/></g>
          <circle cx="100" cy="114" r="16" fill="#3e3028" stroke="#b38a60" stroke-width="3"/>
          <circle cx="100" cy="114" r="12.5" fill="#241b16" stroke="#6c5842"/>
        </svg>
      </span>
      <span class="readout"><strong class="sr"></strong><small aria-hidden="true"></small></span>
    </button>`).join('');
}
export function updateMeters(container,result,values){
  const quantities=[result.voltage,result.current,result.power];
  container.querySelectorAll('.meter').forEach((el,i)=>{
    const v=Math.abs(quantities[i]), max=scaleFor(i,v);
    if(Number(el.dataset.max)!==max){
      el.dataset.max=max;
      el.querySelector('.scale').innerHTML=scale(max);
    }
    el.querySelector('.needle').style.transform='rotate('+angle(v/max)+'deg)';
    el.setAttribute('aria-label',meters[i].name+' '+values[i]+', compare parts');
    setDisplay(el.querySelector('strong'),values[i]);
  });
}
