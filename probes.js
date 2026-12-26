import {icon} from './icons.js?v=wires-20261226';
import {PARTS,resistanceBetween,clamp} from './circuit.js?v=wires-20261226';
import {POS_RAIL,NEG_RAIL} from './leads.js?v=wires-20261226';

const $=s=>document.querySelector(s);
export const meterIcon=`<svg class="meter-art" viewBox="0 0 60 60" aria-hidden="true" width="42" height="42" fill="none" stroke="#1b3859" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">
 <path d="M22 43Q2 55 4 38V25M39 44q20 13 17-9V20" stroke-width="2.5"/>
 <path d="M5 15v12" stroke="#ed433e" stroke-width="6"/><path d="M5 7v6M56 4v9"/>
 <path d="M56 12v12" stroke-width="6"/>
 <rect x="11" y="5" width="38" height="50" rx="7" fill="#ff9d14"/>
 <rect x="11" y="3" width="38" height="48" rx="7" fill="#ffcc3c"/>
 <rect x="16" y="10" width="28" height="14" rx="3" fill="#d6faee"/>
 <path d="M20 18h6l3-4 3 6 3-4h4" stroke-width="1.8"/>
 <circle cx="30" cy="37" r="8" fill="#486180"/>
 <path d="M27 41l6-8" stroke="#fff"/>
 <circle cx="17" cy="45" r="1.8" fill="#f35531" stroke-width="1.5"/>
 <circle cx="43" cy="45" r="1.8" fill="#173456" stroke-width="1.5"/>
</svg>`;
export const newMeter=(mode='volts')=>({mode,pins:[0,1],next:0,beep:false});
const socketName=(c,n)=>{
  if(n===POS_RAIL||n===NEG_RAIL)return 'Shared '+(n===POS_RAIL?'+':'−');
  const k=Math.floor(n/2);
  return (k?PARTS[c.loads[k-1].kind].name+' '+k:'Supply')+(n%2?' −':' +');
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
    btn.querySelector('b').textContent=socketName(circuit,probe.pins[i]);
  });
  panel.querySelectorAll('[data-action=testMode]').forEach(btn=>{
    btn.setAttribute('aria-pressed',String(btn.dataset.value===probe.mode));
  });
}
export function readProbes(circuit,result,probe,instant,beep){
  if(!probe)return;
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
  $('#probe-hint').textContent=v===null?'Switch off the supply to test resistance.':points?'Both tips touch the same dot.':
    gap?'OL means there is no path.':ohms?(pass?'Connected. A low-resistance path.':'Above 2 Ω. No beep.'):
    'Tap a dot to move the '+(probe.next?'black':'red')+' probe.';
  if(pass&&!probe.beep)beep();
  probe.beep=pass;
  return v;
}

// Flexible insulated leads run to the actual positions of the selected
// terminal buttons. The overlay never intercepts a tap or creates a wire.
export function drawProbes(probe){
  const svg=$('#test-leads');
  if(!probe||!$('#stage').clientWidth)return;
  const stage=$('#stage').getBoundingClientRect();
  const box=$('.test-case').getBoundingClientRect();
  const W=stage.width,H=stage.height;
  const vertical=$('#stage').classList.contains('vertical');
  const supply=$('#supply').getBoundingClientRect();
  const terminal=n=>$('[data-test-pin="'+n+'"]').getBoundingClientRect();
  svg.innerHTML=probe.pins.map((pin,i)=>{
    const pos=terminal(pin),x=pos.x+pos.width/2-stage.x,y=pos.y+pos.height/2-stage.y;
    const size=clamp(W/810,.65,1.12);
    const red=!i, color=red?'#ee4141':'#2b3c55',shade=red?'#912234':'#101f36';
    // Point outwards from a part even after the two probes are swapped.
    // On a phone the supply is below the parts. Route around its sides.
    const dir=probe.pins[0]===probe.pins[1]?(red?-1:1):pin<2&&!vertical?1:pin%2?1:-1;
    const angle=Math.asin(clamp((dir===1?W-x-9:x-9)/(61*size),0,.53));
    const endX=x+dir*61*size*Math.sin(angle),endY=y+61*size*Math.cos(angle);
    const startX=box.left-stage.left+(red?.27:.74)*box.width;
    const bend=clamp(endX+dir*27,8,W-8);
    let curve;
    if(vertical){
      const left=pin<2?pin===0:x<W/2;
      const lane=left?supply.left-stage.left-30-(red?11:0):supply.right-stage.left+30+(red?0:11);
      const elbow=Math.max(endY+16,supply.top-stage.top-13);
      const base=H-(red?6:12);
      curve=`M${startX} ${H+2} Q${startX} ${base} ${startX+(lane-startX)*.16} ${base}
        C${lane} ${base} ${lane} ${base} ${lane} ${base-36}
        L${lane} ${elbow+18} C${lane} ${elbow-7} ${bend} ${endY+16} ${endX} ${endY}`;
    }else{
      const lane=pin<2?supply.right-stage.left+(red?57:34):bend;
      curve=`M${startX} ${H+2} C${startX} ${H-46} ${lane} ${H+18} ${endX} ${endY}`;
    }
    return `<g stroke-linecap="round" stroke-linejoin="round">
      <path d="${curve}" stroke="#fff" stroke-width="8" fill="none"/>
      <path d="${curve}" stroke="${shade}" stroke-width="5" fill="none"/>
      <path d="${curve}" stroke="${color}" stroke-width="2.8" fill="none"/>
      <g transform="translate(${x} ${y}) scale(${size}) rotate(${-dir*angle*180/Math.PI})">
        <path d="M0 0v21" stroke="#173457" stroke-width="6"/><path d="M0 0v21" stroke="#e5f6ff" stroke-width="3"/>
        <rect x="-7" y="18" width="14" height="43" rx="5" stroke="${shade}" stroke-width="2.5" fill="${color}"/>
        <path d="M-9 22H9" stroke="${shade}" stroke-width="6"/>
        <path d="M-8 21H8M-3 29v17" stroke="#ffffff77" stroke-width="2.6"/>
      </g>
    </g>`;
  }).join('');
}
