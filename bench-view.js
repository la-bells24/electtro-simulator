import {icon} from './icons.js?v=burnout-20261226';
import {illustration,burstArt} from './art.js?v=burnout-20261226';
import {connections, PARTS, plus, minus, clamp} from './circuit.js?v=burnout-20261226';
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
    const spec=PARTS[kind],name=spec.name;
    const fixLabel='Replace '+name+' '+(i+1);
    const item=burntAt?
      `<button class="item" data-action="details" data-i="${i}" aria-label="Inspect burned-out ${name} ${i+1}" title="See why it burned out">
         ${illustration(kind,'device-'+i,false,on,true)}
       </button>
       <button class="caption repair" data-action="replace" data-i="${i}" aria-label="${fixLabel}">
         ${icon('reset',16)}<strong>Replace</strong>
       </button>`:`
      <button class="item" data-action="toggle" data-i="${i}" aria-label="Switch ${name} ${i+1}" aria-pressed="${on}" title="Turn ${name} ${on?'off':'on'}">
        ${illustration(kind,'device-'+i,false,on)}
        <span class="off-marker">${icon('power',15)} Off</span>
      </button>
      <button class="caption" data-action="details" data-i="${i}" aria-label="${name} ${i+1} settings and readings">
        <strong>${name}</strong>${icon('down',15)}
      </button>
      `;
    return `<div class="device${burntAt?' burnt':''}" data-index="${i}">
      ${item}
      <button class="remove" data-action="remove" data-i="${i}" title="Remove ${name}" aria-label="Remove ${name} ${i+1}">${icon('close',17)}</button>
    </div>`;
  }).join('');
  $('#empty').hidden=!!circuit.loads.length;
  $('#empty').innerHTML=`<div>${icon('plus',34)}</div><strong>Add a part</strong><span>Pick one from the parts box.</span>`;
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
    dev.style.setProperty('--spin',Math.min(8,1380/Math.max(1,Math.abs(rpm)))+'s');
    dev.style.setProperty('--dir',rpm>=0?'normal':'reverse');
    dev.style.setProperty('--lift-time',Math.min(10,2/Math.max(.05,strength))+'s');
    const name=spec.name;
    const button=dev.querySelector('.item');
    if(load.burntAt){
      dev.querySelector('.caption').title='Replace the burned-out '+(load.kind==='led'?'LED':name.toLowerCase());
      return;
    }
    button.setAttribute('aria-pressed',load.on);
    button.setAttribute('title','Turn '+name+(load.on?' off':' on'));
    const cap=dev.querySelector('.caption');
    cap.title=name+' · '+Number(reading.volts.toFixed(1))+' V · '+Number(Math.abs(reading.amps).toFixed(3))+' A';
  });
}

// Fit the same electrical network to horizontal desks and upright phones.
// In portrait the supply sits under the parts so all touch targets stay large.
function place(el,x,y,w,h){
  Object.assign(el.style,{left:x+'px',top:y+'px',width:w+'px',height:h+'px'});
}
function layout(circuit){
  const W=$('#stage').clientWidth,H=$('#stage').clientHeight, n=circuit.loads.length;
  const upright=W<560&&H>W*.72;
  const size=partSizes(W,H,n,upright);
  const {s,d}=size;
  const sh=s*1.18;
  const sx=upright?(W-s)/2:W*.06, sy=upright?H-sh-14:(H-sh)*.44;
  place($('#supply'),sx,sy,s,sh);
  const y=upright?Math.max(26,(sy-d-34)*.5):(H-d-44)*.46;
  const pins=upright?
    [[sx,sy+sh*.36],[sx+s,sy+sh*.36]]:
    [[sx+s*.99,sy+sh*.26],[sx+s*.99,sy+sh*.726]];
  const left=upright?W*.02:sx+s+W*.066,right=W*(upright?.98:.974);
  const slot=(right-left)/Math.max(1,n);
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
  return {W,H,n,d,s,sx,sy,sh,y,upright,pins,slot};
}
function partSizes(W,H,n,upright){
  if(upright){
    const s=clamp(Math.min(H*.42,W*.61),152,225);
    return {s,d:Math.min((W-12)/Math.max(n,1)*.83,(H-1.18*s-84),212)};
  }
  const s=clamp(Math.min(H*.6,W*(n>=3?.225:.246)),157,296);
  const d=Math.min(H*.54,(W*.848-s)/Math.max(1,n)*.755,W*.25,282);
  return {s,d};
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
function cable(d,color,width,amps=0,tag=''){
  const [dark,body,shine]=colors[color];
  const stroke=(c,w,extra='')=>`<path d="${d}" stroke="${c}" stroke-width="${w}" ${extra}/>`;
  return `<g class="cable">
   ${stroke('#15396020',width+2,'transform="translate(0 3)"')}
   ${stroke(dark,width+2)}${stroke(body,width-1.2)}
   ${stroke(shine,1.8,'transform="translate(0 -1.9)" opacity=".6"')}
   ${Math.abs(amps)>1e-6?stroke('white',width*.46,`class="flow ${amps<0?'reverse':''}"`):''}
   ${tag?stroke('transparent',Math.max(15,width+10),`class="wire-hit" ${tag}`):''}
   </g>`;
}

// Parallel paths share a rail until their junction. Draw the common line
// once, with the sum of the branch currents moving in the supply direction.
function automatic(geo,circuit,result,width){
  const {pins,H,W,n,d,y,sx,sy,upright,slot}=geo;
  if(!n)return '';
  const series=circuit.wiring==='series';
  let output='';
  const top=Math.max(10,Math.min(y*.42,y-11)),
        low=upright?sy-7:Math.min(H-12,Math.max(H*.896,y+d+59));
  const order=Array.from({length:n},(_,i)=>i);
  const rail=(positive)=>{
    const source=pins[positive?0:1],color=positive?'red':'blue';
    const seq=series?[positive?0:n-1]:!positive&&upright?[...order].reverse():order;
    const routeY=positive?top:low;
    let last;
    const nodes=[];
    for(let k=0;k<seq.length;k++){
      const i=seq[k],end=pins[positive?plus(i):minus(i)];
      const amps=result.parts[i].amps*(positive?1:-1);
      const remaining=series?amps:seq.slice(k).reduce((a,j)=>a+result.parts[j].amps,0)*(positive?1:-1);
      const edge=positive?end[0]-Math.min(slot*.113,d*.177):end[0]+Math.min(slot*.078,d*.121);
      const bend=positive?Math.max(14,edge):Math.min(W-15,edge);
      const junction=[bend,routeY];
      let common;
      if(k===0){
        const x=upright?(positive?16:W-16):source[0]+W*.046;
        common=[source,[x,source[1]],[x,routeY]];
      }else common=[last];
      common.push(junction);
      const tail=[junction,[bend,end[1]],end];
      if(k===seq.length-1){
        output+=cable(rounded([...common,...tail.slice(1)],22),color,width,remaining);
      }else{
        output+=cable(rounded(common,22),color,width,remaining);
        output+=cable(rounded(tail,15),color,width,amps);
        nodes.push(junction);
      }
      last=junction;
    }
    for(const [x,y] of nodes)output+=`<circle cx="${x}" cy="${y}" r="${width*.8}" fill="${colors[color][1]}" stroke="${colors[color][0]}" stroke-width="2"/><circle cx="${x}" cy="${y}" r="${width*.29}" fill="white"/>`;
  };
  rail(true);
  if(series)for(let i=0;i<n-1;i++){
    const a=pins[minus(i)],b=pins[plus(i+1)],gap=(b[0]-a[0])*.3;
    output+=cable(`M${a} C${a[0]+gap} ${a[1]+8} ${b[0]-gap} ${b[1]+8} ${b}`,'green',width,result.current);
  }
  rail(false);
  return output;
}
function manual(geo,circuit,result,width){
  const {W,H,pins,sx,sy,y,d,upright}=geo;
  return circuit.wires.map(([a,b],i)=>{
    const [x1,y1]=pins[a],[x2,y2]=pins[b];
    const color=a===0||b===0?'red':a===1||b===1?'blue':i%2?'green':'gold';
    let path;
    if(a<2||b<2){
      const from=a<2?a:b, to=from===a?b:a, [x,y0]=pins[from],[X,Y]=pins[to];
      const side=upright?(from?W-18:18):x+W*.045;
      const level=from===0?Math.max(9,y*.38):upright?sy-8:H-16;
      const entry=clamp(X+(to%2===0?-1:1)*d*.165,12,W-12);
      const route=to<2?[pins[0],[side,pins[0][1]],[side,pins[1][1]],pins[1]]:
      [[x,y0],[side,y0],[side,level],[entry,level],[entry,Y],[X,Y]];
      path=rounded(from===a?route:route.reverse(),16);
    }else{
      const dip=(Math.abs(x1-x2)<d*.6?.06:.31)*d;
      path=`M${x1} ${y1} C${x1} ${y1+dip} ${x2} ${y2+dip} ${x2} ${y2}`;
    }
    return cable(path,color,width,result.flow[i],`data-action="unwire" data-wire="${i}"`);
  }).join('');
}
export const pinName=(circuit,i)=>(i<=1?'Supply':PARTS[circuit.loads[Math.floor(i/2)-1].kind].name+' '+Math.floor(i/2))+(i%2?' negative':' positive');
export function drawCircuit(circuit,result,selected=null){
  if(!$('#stage').clientWidth)return;
  const geo=layout(circuit);
  const {pins,W,d,s,n}=geo;
  const width=clamp(W/110,5.5,10);
  const hand=circuit.wiring==='wire';
  $('#stage').classList.toggle('manual',hand);
  $('#stage').dataset.count=n;
  $('#wires').innerHTML=hand?manual(geo,circuit,result,width):automatic(geo,circuit,result,width);
  const links=connections(circuit).flat();
  $('#pins').innerHTML=pins.map(([x,y],i)=>{
    const source=i<=1, size=source?clamp(s*.125,22,34):clamp(d*.121,hand?17:13,32);
    const hit=Math.min(48,source?51:d*.49);
    return `<${hand?'button':'span'} class="pin ${i%2?'neg':'pos'} ${source?'source':''} ${links.includes(i)?'connected':''} ${selected===i?'selected':''}"
      style="left:${x}px;top:${y}px;width:${hit}px;height:${hit}px;--diameter:${size}px"
      ${hand?`data-action="pin" data-pin="${i}" aria-label="${pinName(circuit,i)}" aria-pressed="${i===selected}"`:'aria-hidden="true"'}><b>${source?icon(i%2?'minus':'plus',20):''}</b></${hand?'button':'span'}>`;
  }).join('');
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
