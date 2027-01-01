import {icon} from './icons.js?v=batteries-20270101';
import {PARTS} from './circuit.js?v=batteries-20270101';
import {sourceName} from './battery.js?v=batteries-20270101';
import {lengths,areas,cableOhms,POS_RAIL} from './leads.js?v=batteries-20270101';

const $=s=>document.querySelector(s);
const num=(v,d=2)=>Number(v.toFixed(d));
const current=v=>Math.abs(v)>0&&Math.abs(v)<.1?num(Math.abs(v)*1000,1)+' mA':num(Math.abs(v),3)+' A';
const resistance=ohms=>ohms===Infinity?'Gap':num(ohms,3)+' Ω';
const watts=w=>w>0&&w<.01?num(w*1000,1)+' mW':num(w)+' W';
const volts=v=>v>0&&v<.01?num(v*1000,1)+' mV':num(v)+' V';
const pinLabel=(c,n)=>{
  const part=n<2?sourceName(c):PARTS[c.loads[Math.floor(n/2)-1].kind].name+' '+Math.floor(n/2);
  return part+' '+(n%2?'−':'+');
};
export function wireTitle(c,w){
  if(w.from>=POS_RAIL||w.to>=POS_RAIL)return w.from===0?sourceName(c)+' + to all':'All to '+sourceName(c).toLowerCase()+' −';
  if(w.from<2||w.to<2){
    if(w.from<2&&w.to<2)return sourceName(c)+' + to −';
    const terminal=w.from<2?w.to:w.from;
    if(c.wiring!=='wire')return pinLabel(c,terminal);
  }
  return pinLabel(c,w.from)+' → '+pinLabel(c,w.to);
}
export function leadColor(w){
  if(w.from===0||w.to===0)return 'red';
  if(w.from===1||w.to===1)return 'black';
  return w.key.startsWith('series')||w.index%2?'green':'gold';
}
export function wireStatus(w){
  if(w.config.broken)return 'Broken';
  if(w.contact==='open')return 'Unplugged';
  if(w.contact==='loose')return 'Loose';
  return w.cable?'Tight · '+resistance(w.cable):'Tight';
}

// The jacket, exposed strands and screw move independently inside the cutaway.
export function terminalArt(prefix='joint'){
  return `<svg class="terminal-art" aria-hidden="true" viewBox="0 0 196 92" fill="none" stroke="#372517" stroke-width="3.8" stroke-linecap="round" stroke-linejoin="round">
    <defs>
      <linearGradient id="${prefix}-clamp-steel" x2="0" y2="1">
        <stop stop-color="#fff"/><stop offset=".5" stop-color="#e0d8c9"/><stop offset="1" stop-color="#807363"/>
      </linearGradient>
      <linearGradient id="${prefix}-clamp-brass" x2="0" y2="1">
        <stop stop-color="#ffe28b"/><stop offset=".45" stop-color="#ffb642"/><stop offset="1" stop-color="#ea8013"/>
      </linearGradient>
      <radialGradient id="${prefix}-joint-heat">
        <stop stop-color="#ffdf42"/><stop offset=".38" stop-color="#ff7c09" stop-opacity=".84"/>
        <stop offset="1" stop-color="#f4531a" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <ellipse cx="145" cy="82" rx="47" ry="6" stroke="none" fill="#af8259"/>
    <rect x="95" y="25" width="94" height="56" rx="10" fill="#67513d"/>
    <rect x="95" y="21" width="94" height="53" rx="10" fill="url(#${prefix}-clamp-steel)"/>
    <path d="M105 28h74" stroke="#fff7dd"/>
    <rect x="99" y="37" width="78" height="28" rx="4" fill="#332418"/>
    <path d="M101 56h72v8h-72Z" fill="url(#${prefix}-clamp-brass)" stroke-width="2"/>
    <g class="clamp-tip">
      <path d="M67 43l83-1q12 7 0 14H67Z" fill="#f39849"/>
      <path d="M70 46h78" stroke="#ffe092" stroke-width="3"/>
      <path d="M70 52h82" stroke="#c15a2c" stroke-width="2"/>
      <path d="M1 35h77q12 13 0 28H1" fill="var(--jacket)"/>
      <path d="M3 41h71" stroke="white" opacity=".58"/>
      <path d="M4 57h70" stroke="#291604" opacity=".28"/>
      <path d="M78 35q-8 13 0 28" stroke-width="3"/>
      <path d="M49 49H18m7-6-7 6 7 6m18-12 7 6-7 6" stroke="white" stroke-width="3"/>
    </g>
    <ellipse cx="124" cy="53" rx="43" ry="28" fill="url(#${prefix}-joint-heat)" stroke="none" opacity="var(--heat,0)"/>
    <g class="clamp-head">
      <rect x="123" y="21" width="30" height="26" rx="4" fill="url(#${prefix}-clamp-steel)"/>
      <path d="M124 28l28 5m-28 2 28 5" stroke-width="2.5" stroke="#624d3b"/>
      <rect x="112" y="37" width="53" height="11" rx="4" fill="url(#${prefix}-clamp-brass)" stroke-width="3"/>
      <rect x="115" y="12" width="46" height="17" rx="6" fill="url(#${prefix}-clamp-steel)"/>
      <path d="M135 12v8h6v-8" stroke-width="3" fill="#5b4833"/>
      <path d="M121 17h7" stroke="#fff" stroke-width="3"/>
    </g>
    <g class="clamp-zap" stroke="#ed8a00" stroke-width="4">
      <path d="M88 20l-3-10m-9 14-7-7m9 56-6 9m19-8-1 12"/>
    </g>
    <path class="clamp-break" d="m49 30-9 16 13 6-12 16" stroke="#372517" stroke-width="12"/>
    <path class="clamp-break" d="m49 30-9 16 13 6-12 16" stroke="#fff4e3" stroke-width="7"/>
  </svg>`;
}

const connectorIcon=mode=>`<svg viewBox="0 0 25 21" width="23" height="19" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" aria-hidden="true">
  ${mode==='tight'?'<path d="M2 11h6m9 0h6M8 5v12M17 5v12M12 7v8M13 7v8"/>':
    mode==='loose'?'<path d="M2 12h5l2-5 4 9 3-8 2 4h5M8 2l2 1m7 0 1-1"/>':
    '<path d="M1 11h7M17 11h7M8 6v10M17 6v10M12 2v3m0 11v3"/>'}
  </svg>`;

let scopeKey=null;
let points=[];
function scopeMarkup(){
  return `<button class="wire-scope" data-action="meter" data-i="1" title="Open live readings">
    <div class="scope-line"><b><i></i> Current</b><strong id="wire-amps"></strong></div>
    <svg class="scope-plot" viewBox="0 0 270 41" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <pattern id="scope-grid" width="18" height="10" patternUnits="userSpaceOnUse"><path d="M18 0H0v10" fill="none" stroke="#87e4ff" stroke-opacity=".25" stroke-width="1.1"/></pattern>
        <linearGradient id="scope-fill" x2="0" y2="1"><stop stop-color="#56efcb" stop-opacity=".35"/><stop offset="1" stop-color="#56efcb" stop-opacity=".04"/></linearGradient>
      </defs>
      <rect width="270" height="41" fill="url(#scope-grid)"/>
      <path id="scope-area" fill="url(#scope-fill)"/>
      <path id="scope-trace" stroke="#5affe1" stroke-linejoin="round" stroke-width="2.4" vector-effect="non-scaling-stroke" fill="none"/>
      <circle id="scope-tip" r="3" fill="#bcfff0"/>
    </svg>
    <div class="scope-more"><span>Drop <b id="wire-drop"></b></span><span>Heat <b id="wire-heat"></b></span></div>
  </button>`;
}

export function sampleScope(w,now=performance.now()){
  const plot=$('#scope-trace');
  if(!plot||!w)return;
  const amps=Math.abs(w.amps);
  if(!points.length||points.at(-1).amps!==amps)points.push({time:now,amps});
  const start=now-6500;
  while(points.length>1&&points[1].time<start)points.shift();
  const scale=Math.max(.02,...points.map(p=>p.amps))*1.12;
  let path='',y=0;
  points.forEach((p,i)=>{
    const x=Math.max(0,(p.time-start)*267/6500);
    y=37-34*p.amps/scale;
    path+=i?' H'+num(x)+' V'+num(y):'M'+num(x)+' '+num(y);
  });
  path+=' H267';
  plot.setAttribute('d',path);
  $('#scope-area').setAttribute('d',path+' V41 H'+num(Math.max(0,(points[0].time-start)*267/6500))+'Z');
  $('#scope-tip').setAttribute('cx',267);
  $('#scope-tip').setAttribute('cy',y);
}

export function showInspector(circuit,w){
  const panel=$('#wire-panel');
  $('#wire-tools').setAttribute('aria-expanded',String(!!w));
  $('#meters').hidden=!!w;
  panel.hidden=!w;
  $('.board').classList.toggle('inspecting',!!w);
  if(!w){scopeKey=null;panel.replaceChildren();return}
  if(scopeKey!==w.key){points=[];scopeKey=w.key}
  if(!panel.hasChildNodes()){
    panel.innerHTML=`<div class="wire-select">
      <button class="wire-prev" data-action="prevWire" aria-label="Previous wire">${icon('back',17)}</button>
      <button data-action="wireList" class="wire-name"><i></i><span></span>${icon('down',17)}</button>
      <button class="wire-next" data-action="nextWire" aria-label="Next wire">${icon('next',17)}</button>
      <button class="cable-pick" data-action="cableOptions">${icon('tune',19)}Cable</button>
      <button class="wire-close" data-action="closeWire" aria-label="Close wire inspector">${icon('close',19)}</button>
    </div>
    <button class="wire-cutaway" data-action="clamp" title="Drag the wire left to loosen it or right to tighten it">${terminalArt()}<strong></strong></button>
    <div class="joint-controls">
      <div class="joint-status"><span id="wire-state"></span><strong id="wire-ohms"></strong></div>
      <div class="joint-settings">${[['tight','Tight'],['loose','Loose'],['open','Unplug']].map(([mode,title])=>
        `<button data-action="contact" data-contact="${mode}">${connectorIcon(mode)}${title}</button>`).join('')}</div>
    </div>
    ${scopeMarkup()}`;
  }
  panel.dataset.color=leadColor(w);
  panel.dataset.wire=w.index;
  const title=wireTitle(circuit,w);
  $('.wire-name span').textContent=title;
  $('.wire-name').title='All wires · '+title;
  updateInspector(w);
}
function showContact(panel,w){
  for(const b of panel.querySelectorAll('[data-contact]')){
    b.setAttribute('aria-pressed',String(w.contact===b.dataset.contact));
    b.disabled=!!w.config.broken;
    if(b.dataset.contact==='tight')b.lastChild.textContent=w.contact==='tight'?'Tight':'Tighten';
  }
  $('.wire-cutaway strong').textContent=w.config.broken?'Replace':w.contact==='loose'?'Wiggle!':w.contact==='open'?'Plug in':'Loosen';
}
export function updateInspector(w){
  if(!w)return;
  const panel=$('#wire-panel');
  const state=w.config.broken?'broken':w.contact;
  if(panel.dataset.state!==state||!panel.querySelector('[data-contact][aria-pressed]'))showContact(panel,w);
  panel.dataset.state=state;
  panel.classList.toggle('gap',w.open);
  panel.classList.toggle('pulling',w.pull!==null);
  if(w.pull!==null)panel.style.setProperty('--shift',-71*w.pull+'px');
  const heat=w.open?0:w.amps*w.amps*w.joint;
  panel.style.setProperty('--heat',Math.min(.9,heat*.5));
  $('#wire-state').textContent=w.config.broken?'Broken wire':w.contact==='open'?'Unplugged':
    w.contact==='tight'?'Tight connection':w.open?'Lost contact':w.joint===0?'Touching':'Weak contact';
  $('#wire-ohms').textContent=resistance(w.ohms);
  $('#wire-amps').textContent=current(w.amps);
  $('#wire-drop').textContent=volts(w.volts);
  $('#wire-heat').textContent=watts(w.watts);
  sampleScope(w);
}

export function wireListContent(circuit,result){
  const hand=circuit.wiring==='wire';
  return `<p>Pick a wire to inspect its connection and watch the current.</p>
    <div class="list all-wires">${result.leads.map(w=>
      `<div><button data-action="inspectWire" data-wire="${w.index}" data-color="${leadColor(w)}">
        ${icon('wire',26)}<span>${wireTitle(circuit,w)}<small>${wireStatus(w)}</small></span>
        <b data-live-amps="${w.index}">${current(w.amps)}</b>${icon('next',17)}</button>
        ${hand?`<button data-action="unwire" data-wire="${w.index}" aria-label="Remove wire ${w.index+1}">${icon('trash',19)}</button>`:''}</div>`).join('')}</div>
    ${hand?'<button class="danger wide" data-action="clearWires">Unplug all wires</button>':''}`;
}
export function updateList(result){
  document.querySelectorAll('dialog[open] [data-live-amps]').forEach(el=>{
    const w=result.leads[el.dataset.liveAmps];
    if(w)el.textContent=current(w.amps);
  });
}

export function cableContent(circuit,w){
  const draft={...w.config};
  const buttons=(field,items)=>`<div class="wire-choices">${items.map(([v,label])=>
    `<button data-action="cableChoice" data-field="${field}" data-value="${v}" aria-pressed="${String(draft[field]??'patch')===String(v)}">${label}</button>`).join('')}</div>`;
  return `<div class="cable-options">
    <div class="lead-preview" data-color="${leadColor(w)}">
      ${icon('wire',38)}<div><b>${wireTitle(circuit,w)}</b><span>Wire resistance</span></div><strong id="cable-ohms"></strong>
    </div>
    <h3>Material</h3>
    ${buttons('metal',[['patch','Lab wire'],['copper','Copper'],['aluminum','Aluminum']])}
    <div id="custom-wire">
      <h3>Length</h3>${buttons('length',lengths.map(n=>[n,n+' m']))}
      <h3>Thickness <small>Cross section</small></h3>
      ${buttons('area',areas.map((n,i)=>[n,['Thin','Medium','Thick'][i]+'<small>'+n+' mm²</small>']))}
    </div>
    <p id="cable-tip"></p>
    <button class="primary wide" data-action="applyCable">${icon('check',18)} Fit this wire</button>
    <div class="wire-bottom">
      ${!w.config.broken?'<button data-action="cutCable">'+icon('warning',17)+' Break wire</button>':''}
      ${circuit.wiring==='wire'?'<button data-action="unwire" data-wire="'+w.index+'">'+icon('trash',17)+' Remove wire</button>':''}
    </div>
  </div>`;
}
export function showCableDraft(draft){
  const custom=draft.metal!=='patch';
  $('#custom-wire').hidden=!custom;
  $('#cable-ohms').textContent=custom?resistance(cableOhms(draft)):'≈ 0 Ω';
  document.querySelectorAll('.wire-choices button').forEach(b=>{
    b.setAttribute('aria-pressed',String(b.dataset.value===String(draft[b.dataset.field])));
  });
  $('#cable-tip').textContent=custom?
    'A longer or thinner wire has more resistance. It can leave less voltage for your parts.':
    'These short lab wires have almost no resistance. Try a long, thin copper wire to see the difference.';
}
