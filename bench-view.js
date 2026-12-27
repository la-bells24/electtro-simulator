import {icon} from './icons.js?v=wires-20261226';
import {illustration,burstArt} from './art.js?v=wires-20261226';
import {connections, PARTS, plus, minus, clamp} from './circuit.js?v=wires-20261226';
import {POS_RAIL,NEG_RAIL} from './leads.js?v=wires-20261226';
const $=s=>document.querySelector(s);

// The power station is made from native controls with a physical dial.
function dialTicks(){
  return Array.from({length:25},(_,i)=>{
    const angle=-132+i*11;
    return `<path d="M50 3v${i%3===0?7:4}" transform="rotate(${angle} 50 50)" stroke="#2e476a" stroke-width="${i%3===0?3:1.8}" stroke-linecap="round"/>`;
  }).join('');
}
export function powerStation(){
  $('#supply').innerHTML=`
    <div class="case">
      <div class="case-top"><i></i><b>DC SUPPLY</b><i></i></div>
      <div class="gauge">
        <button id="dial-display" data-action="voltage" aria-label="Choose a voltage"><span id="volts"></span><small>V</small></button>
        <button data-action="power" role="switch" aria-label="DC power" id="power">${icon('power')}<b>ON</b></button>
      </div>
      <div class="regulator">
        <button class="nudge" data-action="lower" aria-label="Decrease voltage">${icon('minus')}</button>
        <div class="dial">
          <svg viewBox="0 0 100 100">${dialTicks()}</svg>
          <div class="knob"><i></i></div>
          <div id="dial" tabindex="0" role="slider" aria-label="Voltage dial" aria-valuemin="0" aria-valuemax="48"></div>
        </div>
        <button class="nudge" data-action="raise" aria-label="Increase voltage">${icon('plus')}</button>
      </div>
      <div class="case-bottom"><i></i><b>0 – 48 V</b><i></i></div>
    </div>`;
}
export function updateSupply(circuit,result){
  const {voltage,power}=circuit;
  $('#power').setAttribute('aria-label','DC power '+(power?'ON':'OFF'));
  $('#volts').textContent=voltage.toFixed(1);
  $('#dial-display').setAttribute('aria-label',voltage.toFixed(1)+'V, choose a voltage');
  $('#dial').setAttribute('aria-valuenow',voltage);
  $('#dial').setAttribute('aria-valuetext',voltage+' volts');
  $('.knob').style.setProperty('--angle',-132+voltage*5.5+'deg');
  $('#power').setAttribute('aria-checked',String(power));
  $('#power b').textContent=power?'ON':'OFF';
  $('#supply').classList.toggle('tripped',result.trip);
  $('.nudge[data-action=lower]').disabled=voltage===0;
  $('.nudge[data-action=raise]').disabled=voltage===48;
}
export function drawDevices(circuit){
  $('#loads').innerHTML=circuit.loads.map(({kind,on,burntAt},i)=>{
    const name=PARTS[kind].name;
    const label=burntAt?'Replace '+name+' '+(i+1):name+' '+(i+1)+' settings and readings';
    const valuesId='part-values-'+i;
    const item=burntAt?
      `<button class="item" data-action="details" data-i="${i}" aria-label="Inspect burned-out ${name} ${i+1}" aria-describedby="${valuesId}" title="See why it burned out">
         ${illustration(kind,'device-'+i,false,on,true)}
       </button>`:`
      <button class="item" data-action="toggle" data-i="${i}" aria-label="Switch ${name} ${i+1}" aria-describedby="${valuesId}" aria-pressed="${on}" title="Turn ${name} ${on?'off':'on'}">
        ${illustration(kind,'device-'+i,false,on)}
        <span class="off-marker">${icon('power',15)} Off</span>
      </button>`;
    return `<div class="device${burntAt?' burnt':''}" data-index="${i}">
      ${item}
      <button class="caption${burntAt?' repair':''}" data-action="${burntAt?'replace':'details'}" data-i="${i}"
        title="${label}">
        <span class="caption-name">${burntAt?icon('reset',16)+'<strong>Replace</strong>':'<strong>'+name+'</strong>'+icon('down',15)}</span>
        <span class="part-values" id="${valuesId}">
          <span data-quantity="volts"></span>
          <span data-quantity="amps"></span>
          <span data-quantity="watts"></span>
        </span>
      </button>
      <button class="remove" data-action="remove" data-i="${i}" title="Remove ${name}" aria-label="Remove ${name} ${i+1}">${icon('close',17)}</button>
    </div>`;
  }).join('');
  $('#empty').hidden=!!circuit.loads.length;
  $('#empty').innerHTML=`<div>${icon('plus',34)}</div><strong>Add a part</strong><span>Pick one from the parts box.</span>`;
}

// Keep the same units on every part so children can compare columns directly.
// Show a small positive value separately from a genuinely open circuit.
function measured(value,unit,places=3){
  const n=Math.abs(value);
  const digits=Math.min(places,n>=100?1:n>=10?2:3);
  const rounded=Number(n.toFixed(digits));
  return (n>1e-7&&!rounded?'<0.001':rounded)+' '+unit;
}
export function partReadings({volts,amps,watts}){
  return [measured(volts,'V',volts<1?3:2),measured(amps,'A'),measured(watts,'W')];
}
// Adjust speed on the existing rotation. Restarting a CSS animation on every
// contact change would snap the fan back to its initial angle.
const rotors=new WeakMap();
function updateRotor(device,rpm){
  if(rpm)device.style.setProperty('--dir',rpm>0?'normal':'reverse');
  const spin=device.querySelector('.rotor')?.getAnimations?.()[0];
  if(!spin?.updatePlaybackRate)return;
  const target=rpm?Math.max(.125,Math.abs(rpm)/1380):0;
  const state=rotors.get(spin);
  if(!state){
    spin.playbackRate=target;
    rotors.set(spin,{target,speed:target});
    return;
  }
  if(state.target===target)return;
  cancelAnimationFrame(state.frame);
  state.target=target;
  device.classList.toggle('coasting',!target);
  const start=performance.now(),from=state.speed,duration=target>from?230:430;
  function coast(now){
    if(!device.isConnected||spin.playState==='idle')return;
    const remaining=clamp(1-(now-start)/duration,0,1);
    state.speed=target+(from-target)*remaining**2;
    spin.updatePlaybackRate(state.speed);
    if(remaining)state.frame=requestAnimationFrame(coast);
    else device.classList.remove('coasting');
  }
  state.frame=requestAnimationFrame(coast);
}
export function updateDevices(circuit,result){
  result.parts.forEach((reading,i)=>{
    const dev=$('.device[data-index="'+i+'"]'), load=circuit.loads[i],spec=PARTS[load.kind];
    const {running,strength,rpm,over}=reading;
    dev.classList.toggle('working',running);
    dev.classList.toggle('too-high',over);
    dev.style.setProperty('--moving',running?1:0);
    dev.style.setProperty('--glow',Math.pow(strength,1.42));
    dev.style.setProperty('--led-halo',strength*.19);
    if(spec.rpm)updateRotor(dev,rpm);
    dev.style.setProperty('--lift-time',Math.min(10,2/Math.max(.05,strength))+'s');
    const name=spec.name;
    const button=dev.querySelector('.item');
    const cap=dev.querySelector('.caption');
    const values=partReadings(reading);
    cap.querySelectorAll('[data-quantity]').forEach((field,j)=>{
      if(field.textContent!==values[j])field.textContent=values[j];
    });
    if(load.burntAt)return;
    // Keep the meter probes and other moving parts in place while flipping
    // a switch. Only the rocker needs a new drawing.
    if(load.kind==='toggle'&&button.getAttribute('aria-pressed')!==String(load.on)){
      button.querySelector('.drawing').outerHTML=illustration(load.kind,'device-'+i,false,load.on);
    }
    button.setAttribute('aria-pressed',load.on);
    button.setAttribute('title','Turn '+name+(load.on?' off':' on'));
  });
}

// Fit the same electrical network to horizontal desks and upright phones.
// In portrait the supply sits under the parts so all touch targets stay large.
function place(el,x,y,w,h){
  Object.assign(el.style,{left:x+'px',top:y+'px',width:w+'px',height:h+'px'});
}
function layout(circuit){
  const stage=$('#stage'),W=stage.clientWidth,H=stage.clientHeight,n=circuit.loads.length;
  // Stacking the readings can increase the height, so only width should
  // decide orientation. Otherwise a resize could toggle both repeatedly.
  const upright=W<560;
  const sx0=W*.06;
  const deskSupply=clamp(Math.min(H*.6,W*(n>=3?.225:.246)),157,296);
  const left=upright?12:sx0+deskSupply+W*.066,right=upright?W-12:W*.974;
  const slot=(right-left)/Math.max(1,n);
  // Reserve a lane for the return wires and a fixed space for the readings.
  // Values can change every tick without moving the pins or the other parts.
  const labelWidth=Math.min(upright?178:216,slot-(upright?14:22));
  // Keep long values such as "<0.001 W" readable on narrow slots.
  const stacked=labelWidth<146;
  const labelHeight=stacked?86:labelWidth<186?56:64;
  const labelGap=upright?3:5;
  stage.classList.toggle('stack-values',stacked);
  stage.style.setProperty('--caption-width',labelWidth+'px');
  stage.style.setProperty('--caption-height',labelHeight+'px');
  stage.style.setProperty('--caption-gap',labelGap+'px');
  const top=upright&&n===4?34:26;
  const available=H-top-labelGap-labelHeight-(upright?34:32);
  const s=upright?clamp(Math.min(available*.52,W*.56),122,225):deskSupply;
  const sh=s*1.18;
  const d=upright?Math.min(slot*.83,available-sh,212):Math.min(H*.54,slot*.755,W*.25,282,available);
  const sx=upright?(W-s)/2:sx0,sy=upright?H-sh-14:(H-sh)*.44;
  place($('#supply'),sx,sy,s,sh);
  const y=upright?top+(available-d-sh)*.5:Math.max(top,(H-d-labelHeight-labelGap)*.46);
  const pins=upright?
    [[sx,sy+sh*.36],[sx+s,sy+sh*.36]]:
    [[sx+s*.99,sy+sh*.26],[sx+s*.99,sy+sh*.726]];
  for(let i=0;i<n;i++){
    const x=left+slot*(i+.5)-d*.5;
    const box=$('.device[data-index="'+i+'"]');
    place(box,x,y,d,d);
    pins.push([x+.165*d,y+.832*d],[x+.835*d,y+.832*d]);
  }
  $('#stage').classList.toggle('vertical',upright);
  if(n===0){
    if(upright)place($('#empty'),0,0,W,sy);
    else place($('#empty'),left,0,right-left,H);
  }
  return {W,H,n,d,s,sx,sy,sh,y,upright,pins,slot,labelWidth,labelBottom:y+d+labelHeight+labelGap};
}
const colors={
 red:['#912b31','#fa5348','#ffb6a5'],blue:['#11458e','#2479ef','#82cbff'],
 green:['#006854','#12bc92','#8affde'],gold:['#8b4c10','#f7a71b','#ffe677']
};
function rounded(points,r=19){
  let d='M'+points[0].join(' ');
  const offset=([x,y],[X,Y],value)=>[x+(X-x)*value,y+(Y-y)*value].join(' ');
  for(let i=1;i<points.length-1;i++){
    const a=points[i-1], b=points[i], c=points[i+1];
    const u=Math.hypot(a[0]-b[0],a[1]-b[1]),v=Math.hypot(b[0]-c[0],b[1]-c[1]);
    if(!u||!v)continue;
    const radius=Math.min(r,u/2,v/2);
    d+=' L'+offset(b,a,radius/u)+' Q'+b.join(' ')+' '+offset(b,c,radius/v);
  }
  return d+' L'+points.at(-1).join(' ');
}
function cable(d,color,width,index=null,branches=[],reverse=false){
  const [dark,body,shine]=colors[color];
  const stroke=(c,w,extra='')=>`<path d="${d}" stroke="${c}" stroke-width="${w}" ${extra}/>`;
  const route=index==null?'':`data-lead="${index}" data-branches="${branches.join(',')}" data-sign="${reverse?-1:1}"`;
  return `<g class="cable" ${route}>
   ${stroke('#15396020',width+2,'transform="translate(0 3)"')}
   ${index==null?'':stroke('#58bbfe',width+10,'class="wire-halo"')}
   ${stroke(dark,width+2)}${stroke(body,width-1.2)}
   ${stroke(shine,1.8,'transform="translate(0 -1.9)" opacity=".6"')}
   ${index==null?'':stroke('white',width*.46,'class="flow"')}
   ${index==null?'':stroke('transparent',Math.max(20,width+13),`class="wire-hit" data-action="inspectWire" data-wire="${index}"`)}
   </g>`;
}

export function updateWireReadings(result,selectedWire=null,conceal=false){
  document.querySelectorAll('#wires .cable[data-lead]').forEach(el=>{
    const i=Number(el.dataset.lead),lead=result.leads[i];
    const branches=el.dataset.branches;
    const amps=branches?branches.split(',').reduce((a,j)=>a+result.parts[j].amps,0):lead.amps;
    const flow=el.querySelector('.flow');
    flow.style.visibility=Math.abs(amps)>1e-6?'visible':'hidden';
    flow.classList.toggle('reverse',amps*Number(el.dataset.sign)<0);
    const pace=clamp(Math.sqrt(Math.abs(amps)/.45),.3,2.5);
    if(flow.getAnimations)for(const animation of flow.getAnimations()){
      if(animation.playbackRate!==pace)animation.updatePlaybackRate(pace);
    }
    el.classList.toggle('inspected',selectedWire===i);
    const joint=!branches||lead.a===0||lead.b===1;
    el.classList.toggle('fault',!conceal&&joint&&(lead.config.broken||lead.contact!=='tight'));
    el.classList.toggle('gap',!conceal&&joint&&lead.open);
  });
  document.querySelectorAll('#pins [data-lead]').forEach(el=>{
    const lead=result.leads[el.dataset.lead];
    if(!lead)return;
    el.classList.toggle('gap',!conceal&&lead.open);
    el.classList.toggle('touching',!conceal&&lead.contact==='loose'&&!lead.open);
    el.classList.toggle('inspected',lead.index===selectedWire);
  });
}

// Parallel paths share a rail until their junction. Draw the common line
// once, with the sum of the branch currents moving in the supply direction.
function automatic(geo,circuit,result,width){
  const {pins,H,W,n,d,y,sy,upright,slot,labelWidth,labelBottom}=geo;
  if(!n)return '';
  const series=circuit.wiring==='series';
  let output='';
  const top=Math.max(10,Math.min(y*.42,y-11)),
        low=upright?sy-7:Math.min(H-12,Math.max(H*.896,labelBottom+17));
  const order=Array.from({length:n},(_,i)=>i);
  const rail=(positive)=>{
    const source=pins[positive?0:1],color=positive?'red':'blue';
    const seq=series?[positive?0:n-1]:!positive&&upright?[...order].reverse():order;
    const routeY=positive?top:low;
    let last;
    const nodes=[];
    for(let k=0;k<seq.length;k++){
      const i=seq[k],end=pins[positive?plus(i):minus(i)];
      const index=series?(positive?0:n):2*i+(positive?0:1);
      const commonIndex=2*n+(positive?0:1);
      const edge=positive?end[0]-Math.min(slot*.113,d*.177):
        end[0]+Math.max(Math.min(slot*.078,d*.121),labelWidth/2+(upright?7:11)-.335*d);
      const bend=positive?Math.max(12,edge):Math.min(W-12,edge);
      const junction=[bend,routeY];
      let common;
      if(k===0){
        const x=upright?(positive?10:W-10):source[0]+W*.046;
        common=[source,[x,source[1]],[x,routeY]];
      }else common=[last];
      common.push(junction);
      const tail=[junction,[bend,end[1]],end];
      if(k===seq.length-1){
        output+=cable(rounded([...common,...tail.slice(1)],22),color,width,index,[],!positive);
      }else{
        output+=cable(rounded(common,22),color,width,commonIndex,seq.slice(k),!positive);
        output+=cable(rounded(tail,15),color,width,index,[],!positive);
        nodes.push(junction);
      }
      last=junction;
    }
    if(nodes.length)geo.rails.push({pin:positive?POS_RAIL:NEG_RAIL,point:nodes[0]});
    for(const [x,y] of nodes)output+=`<circle cx="${x}" cy="${y}" r="${width*.8}" fill="${colors[color][1]}" stroke="${colors[color][0]}" stroke-width="2"/><circle cx="${x}" cy="${y}" r="${width*.29}" fill="white"/>`;
  };
  rail(true);
  if(series)for(let i=0;i<n-1;i++){
    const a=pins[minus(i)],b=pins[plus(i+1)],gap=(b[0]-a[0])*.3;
    output+=cable(`M${a} C${a[0]+gap} ${a[1]+8} ${b[0]-gap} ${b[1]+8} ${b}`,'green',width,i+1);
  }
  rail(false);
  return output;
}
function manual(geo,circuit,result,width){
  const {W,H,pins,sy,y,d,upright,labelWidth}=geo;
  return circuit.wires.map(([a,b],i)=>{
    const [x1,y1]=pins[a],[x2,y2]=pins[b];
    const color=a===0||b===0?'red':a===1||b===1?'blue':i%2?'green':'gold';
    let path;
    if(a<2||b<2){
      const from=a<2?a:b, to=from===a?b:a, [x,y0]=pins[from],[X,Y]=pins[to];
      const side=upright?(from?W-10:10):x+W*.045;
      const level=from===0?Math.max(9,y*.38):upright?sy-8:H-16;
      const clearance=from===1?Math.max(d*.165,labelWidth/2+(upright?7:11)-.335*d):d*.165;
      const entry=clamp(X+(to%2===0?-1:1)*clearance,12,W-12);
      const route=to<2?[pins[0],[side,pins[0][1]],[side,pins[1][1]],pins[1]]:
      [[x,y0],[side,y0],[side,level],[entry,level],[entry,Y],[X,Y]];
      path=rounded(from===a?route:route.reverse(),16);
    }else{
      const dip=(Math.abs(x1-x2)<d*.6?.06:.31)*d;
      path=`M${x1} ${y1} C${x1} ${y1+dip} ${x2} ${y2+dip} ${x2} ${y2}`;
    }
    return cable(path,color,width,i);
  }).join('');
}
export const pinName=(circuit,i)=>(i<=1?'Supply':PARTS[circuit.loads[Math.floor(i/2)-1].kind].name+' '+Math.floor(i/2))+(i%2?' negative':' positive');
export function drawCircuit(circuit,result,selected=null,selectedWire=null,conceal=false){
  if(!$('#stage').clientWidth)return;
  const geo=layout(circuit);
  const {pins,W,d,s,n}=geo;
  const width=clamp(W/110,5.5,10);
  const hand=circuit.wiring==='wire';
  const probing=$('#stage').classList.contains('probing');
  $('#stage').classList.toggle('manual',hand);
  $('#stage').dataset.count=n;
  geo.rails=[];
  $('#wires').innerHTML=hand?manual(geo,circuit,result,width):automatic(geo,circuit,result,width);
  const links=connections(circuit).flat();
  const flags=[];
  $('#pins').innerHTML=pins.map(([x,y],i)=>{
    const source=i<=1, size=source?clamp(s*.125,22,34):clamp(d*.121,hand?17:13,32);
    const hit=Math.min(48,source?51:d*.49);
    const lead=result.leads.find(w=>w.a===i||w.b===i);
    const clickable=probing||hand||lead;
    const action=probing?'testPin':hand?'pin':'inspectWire';
    const attr=probing?`data-test-pin="${i}"`:hand?`data-pin="${i}" aria-pressed="${selected===i}"`:lead?`data-lead="${lead.index}" data-wire="${lead.index}"`:'';
    const label=(probing?'Test ':hand?'':'Inspect wire at ')+pinName(circuit,i);
    return `<${clickable?'button':'span'} class="pin ${i%2?'neg':'pos'} ${source?'source':''} ${links.includes(i)?'connected':''} ${selected===i?'selected':''}"
      style="left:${x}px;top:${y}px;width:${hit}px;height:${hit}px;--diameter:${size}px"
      ${clickable?`data-action="${action}" ${attr} aria-label="${label}" title="${label}"`:'aria-hidden="true"'}><b>${source?icon(i%2?'minus':'plus',20):''}</b></${clickable?'button':'span'}>`;
  }).join('');
  if(probing){
    for(const {pin,point:[x,y]} of geo.rails){
      const positive=pin===POS_RAIL;
      const label='Test shared '+(positive?'positive':'negative')+' rail';
      $('#pins').insertAdjacentHTML('beforeend',`<button class="pin rail ${positive?'pos':'neg'}"
        style="left:${x}px;top:${y}px;width:28px;height:28px;--diameter:${Math.max(12,width*1.5)}px"
        data-action="testPin" data-test-pin="${pin}" aria-label="${label}" title="${label}"><b></b></button>`);
    }
  }
  for(const w of result.leads){
    if(conceal||w.contact==='tight'&&!w.config.broken)continue;
    const end=w.b>=pins.length||(w.b<2&&w.a<pins.length)?w.a:w.b;
    const [x,y]=pins[end];
    const lift=end<2?Math.max(28,s*.14):clamp(d*.15,19,36);
    const issue=w.config.broken?'Broken wire':w.contact==='open'?'Unplugged wire':'Loose wire';
    const count=flags.filter(f=>f.end===end).length;
    const fx=clamp(x+(count%2?1:-1)*Math.ceil(count/2)*25,13,W-13);
    flags.push({end,html:`<button class="wire-flag ${w.contact==='loose'&&!w.config.broken?'wobbly':'cut'}" style="left:${fx}px;top:${y-lift}px"
      data-action="inspectWire" data-lead="${w.index}" data-wire="${w.index}" aria-label="${issue} ${w.index+1}" title="${issue}">${w.contact==='loose'&&!w.config.broken?'<span>!</span>':icon('close',15)}</button>`});
  }
  $('#pins').insertAdjacentHTML('beforeend',flags.map(f=>f.html).join(''));
  updateWireReadings(result,selectedWire,conceal);
}
export function previewWire(from,x,y){
  const rect=$('#stage').getBoundingClientRect(),pin=$('[data-pin="'+from+'"]').getBoundingClientRect();
  const x1=pin.x+pin.width/2-rect.left,y1=pin.y+pin.height/2-rect.top;
  const path=`M${x1} ${y1} Q${(x1+x-rect.left)/2} ${Math.max(y1,y-rect.top)+25} ${x-rect.left} ${y-rect.top}`;
  $('#loose-wire')?.remove();
  $('#wires').insertAdjacentHTML('beforeend','<g id="loose-wire">'+cable(path,from%2?'blue':'red',6)+'</g>');
}

export function showBurst(index) {
  const device=$('.device[data-index="'+index+'"]');
  // A tap in the parts box can happen while the circuit is above the viewport.
  const box=device.getBoundingClientRect();
  if(box.top<12||box.bottom>innerHeight-12)
    device.scrollIntoView({block:'center',behavior:'instant'});
  device.insertAdjacentHTML('beforeend',burstArt());
  const burst=device.querySelector('.burn-burst');
  setTimeout(()=>burst.remove(),1550);
}

export function showReplacement(index) {
  const device=$('.device[data-index="'+index+'"]');
  device.classList.add('fitted');
  setTimeout(()=>device.classList.remove('fitted'),650);
}
