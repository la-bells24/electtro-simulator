import {icon} from './icons.js?v=batteries-20270101';
import {PARTS,resistanceBetween,clamp} from './circuit.js?v=batteries-20270101';
import {sourceName} from './battery.js?v=batteries-20270101';
import {POS_RAIL,NEG_RAIL} from './leads.js?v=batteries-20270101';

const $=s=>document.querySelector(s);
export const meterIcon=`<svg class="meter-art" viewBox="0 0 60 60" aria-hidden="true" width="42" height="42" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">
 <path d="M18 45Q4 53 5 37V21M42 45q14 8 13-8V21" stroke-width="2"/>
 <rect x="10" y="5" width="40" height="50" rx="7" fill="#d6c0a2" stroke="#241a13"/>
 <rect x="14" y="9" width="32" height="15" rx="2" fill="#f4ead8" stroke="#6b4b31"/>
 <path d="M18 19h6l3-5 3 7 3-5h5" stroke="#241a13" stroke-width="1.8"/>
 <path d="M18 38q12-13 24 0" stroke="#241a13"/>
 <path d="M30 38l7-10" stroke="#c94b14" stroke-width="2.8"/>
 <circle cx="30" cy="38" r="4.2" fill="#241a13"/>
 <circle cx="17" cy="47" r="2" fill="#c94b14"/><circle cx="43" cy="47" r="2" fill="#241a13"/>
</svg>`;
export const newMeter=(mode='volts')=>({mode,pins:[0,1],next:0,beep:false});
const socketName=(c,n)=>{
  if(n===POS_RAIL||n===NEG_RAIL)return 'Shared '+(n===POS_RAIL?'+':'−');
  const k=Math.floor(n/2);
  return (k?PARTS[c.loads[k-1].kind].name+' '+k:sourceName(c))+(n%2?' −':' +');
};
export function showProbes(circuit,probe){
  const panel=$('#probe-panel');
  panel.hidden=!probe;
  $('#test-leads').toggleAttribute('hidden',!probe);
  $('#stage').classList.toggle('probing',!!probe);
  if(!probe){panel.replaceChildren();$('#test-leads').replaceChildren();return}
  $('#meters').hidden=true;
  if(!panel.hasChildNodes()){
    panel.innerHTML=`<div class="test-case">
      <div class="test-screen">
        <div><b id="meter-unit"></b><i></i></div>
        <strong id="test-value"></strong>
      </div>
      <div class="test-modes">
        <button data-action="testMode" data-value="volts">DC V</button>
        <button data-action="testMode" data-value="ohms" aria-label="Continuity and resistance in ohms">${icon('audio',15)} Ω</button>
      </div>
    </div>
    <div class="probe-control">
      <div class="probe-header"><b>Multimeter</b>
        <button data-action="swapProbes" aria-label="Swap probes">${icon('reset',17)} Swap</button>
        <button data-action="closeProbes" aria-label="Close multimeter">${icon('close',17)}</button>
      </div>
      <div class="probe-pair">${['Red','Black'].map((name,i)=>`
        <button data-action="probeTip" data-i="${i}"><span><i></i>${name}</span><b></b></button>`).join('')}</div>
      <p id="probe-hint"></p>
    </div>`;
  }
  panel.querySelectorAll('[data-action=probeTip]').forEach((btn,i)=>{
    btn.setAttribute('aria-pressed',String(i===probe.next));
    btn.querySelector('b').textContent=probe.held?.i===i?'In your hand':socketName(circuit,probe.pins[i]);
  });
  panel.querySelectorAll('[data-action=testMode]').forEach(btn=>{
    btn.setAttribute('aria-pressed',String(btn.dataset.value===probe.mode));
  });
}
export function readProbes(circuit,result,probe,instant,beep){
  if(!probe)return;
  if(probe.held){
    // One tip is in the air, so there is nothing to measure.
    $('#test-value').textContent='- - -';
    $('.test-screen').classList.remove('beep','blocked');
    $('#test-value').classList.remove('compact');
    $('#probe-hint').textContent='Touch a metal dot with the tip.';
    probe.beep=false;
    return;
  }
  const [a,b]=probe.pins;
  const ohms=probe.mode==='ohms';
  const v=ohms?resistanceBetween(circuit,a,b,instant):result.pins[a]-result.pins[b];
  const pass=ohms&&v!==null&&v<=2+1e-6;
  const points=a===b;
  const gap=v===Infinity;
  const text=v===null?'LIVE':gap?'OL':(Math.abs(v)<.005?0:v).toFixed(Math.abs(v)>=100?1:2)+(ohms?' Ω':' V');
  $('#meter-unit').textContent=ohms?'Continuity':'DC voltage';
  $('#test-value').textContent=text;
  $('#test-value').classList.toggle('compact',text.length>7);
  $('.test-screen').classList.toggle('beep',pass);
  $('.test-screen').classList.toggle('blocked',v===null);
  $('#probe-hint').textContent=v===null?'Switch off the power to test resistance.':points?'Both tips touch the same dot.':
    gap?'OL means there is no path.':ohms?(pass?'Connected. A low-resistance path.':'Above 2 Ω. No beep.'):
    'Drag a probe to a dot, or tap a dot to move the '+(probe.next?'black':'red')+' one.';
  if(pass&&!probe.beep)beep();
  probe.beep=pass;
  return v;
}

// Pass a flexible lead through the gaps between the reading plates and the
// supply. Rounding each bend keeps short sections from doubling back.
function probePath(points){
  let d='M'+points[0];
  for(let i=1;i<points.length-1;i++){
    const [x,y]=points[i];
    function toward([a,b]){
      const t=Math.min(.48,24/(Math.hypot(a-x,b-y)||1));
      return [x+t*(a-x),y+t*(b-y)];
    }
    d+=' L'+toward(points[i-1])+' Q'+points[i]+' '+toward(points[i+1]);
  }
  return d+' L'+points.at(-1);
}

// Probes are above the wires. Their handles can be dragged, and a tap still
// reaches a terminal behind one. `probe.held` is a probe in the hand.
export function drawProbes(probe){
  const svg=$('#test-leads'),stage=$('#stage').getBoundingClientRect();
  if(!probe||!stage.width)return;
  const box=$('.test-case').getBoundingClientRect();
  const {width:W,height:H}=stage;
  const vertical=$('#stage').classList.contains('vertical');
  const supply=$('#supply').getBoundingClientRect();
  const terminal=n=>$('[data-test-pin="'+n+'"]').getBoundingClientRect();
  svg.innerHTML=probe.pins.map((pin,i)=>{
    const held=probe.held?.i===i?probe.held:null;
    const pos=terminal(pin),x=held?held.x:pos.x+pos.width/2-stage.x,y=held?held.y:pos.y+pos.height/2-stage.y;
    const red=!i,color=red?'#ed3825':'#383333',shade=red?'#7b1709':'#130f0c';
    const source=pin<2,rail=pin>=POS_RAIL;
    const same=probe.pins[0]===probe.pins[1];
    const plate=!source&&!held&&$('.caption[data-i="'+(rail?0:Math.floor(pin/2)-1)+'"]').getBoundingClientRect();
    const side=plate&&!rail?(x+stage.x<plate.x+plate.width/2?-1:1):pin%2?1:-1;
    const dir=same?(red?-1:1):source&&!vertical?-side:side;
    const jack=box.left-stage.left+(red===vertical ? .27 : .74)*box.width;
    const size=clamp(W/1000,.64,1.12);
    let dx,dy=56*size;
    const route=[];
    if(held)dx=(red?1:-1)*dy*.41;
    else if(source){
      // A supply socket already sits just above the meter in portrait.
      dy=Math.min(dy,(H-y)*.61);
      dx=dir*dy*.41;
    }else{
      const edge=dir<0?plate.left-stage.x-6:plate.right-stage.x+6;
      const lane=clamp(rail?x+dir*12:edge,6,W-6);
      const below=plate.bottom-stage.y+(red?7:14);
      dy=Math.min(dy,rail?26:Math.max(8,(plate.top-stage.y-y)*.6));
      dx=dir*Math.min(Math.abs(lane-x)*.87,Math.sqrt((61*size)**2-dy**2));
      if(pin!==NEG_RAIL){
        route.push([lane,y+dy],[lane,below]);
      }
      if(vertical){
        const outer=lane<W/2?supply.left-stage.x-14-i*9:supply.right-stage.x+14+i*9;
        route.push([outer,Math.max(y+dy,below)]);
      }
    }
    const endX=x+dx,endY=y+dy;
    const scale=Math.hypot(dx,dy)/61;
    const angle=-Math.atan2(dx,dy)*180/Math.PI;
    const floor=H-(red?10:18);
    const curve=probePath([[endX,endY],...route,[route.at(-1)?.[0]??endX,floor],[jack,floor],[jack,H+2]]);
    // A finger needs a wider grip than the handle itself.
    const grip=Math.max(11,17/scale);
    return `<g stroke-linecap="round" stroke-linejoin="round">
      <path d="${curve}" stroke="#fff2d8" stroke-width="7" fill="none"/>
      <path d="${curve}" stroke="${shade}" stroke-width="5" fill="none"/>
      <path d="${curve}" stroke="${color}" stroke-width="2.8" fill="none"/>
      <g transform="translate(${x} ${y}) scale(${scale}) rotate(${angle})">
        <path d="M0 0v21" stroke="#2e211d" stroke-width="6"/><path d="M0 0v21" stroke="#e9e2d8" stroke-width="3"/>
        <rect x="-7" y="18" width="14" height="43" rx="5" stroke="${shade}" stroke-width="2.5" fill="${color}"/>
        <path d="M-9 22H9" stroke="${shade}" stroke-width="6"/>
        <path d="M-8 21H8M-3 29v17" stroke="#ffffff77" stroke-width="2.6"/>
        <rect class="probe-grip" data-probe="${i}" x="${-grip}" y="16" width="${2*grip}" height="${46+grip*.5}" fill="transparent"/>
      </g>
    </g>`;
  }).join('');
}
