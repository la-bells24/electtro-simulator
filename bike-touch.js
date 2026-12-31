import {icon} from './icons.js?v=visibility-20261231';
// Everything you can grab in the bike picture: the kit parts, the pedals, the
// front wheel and the road. Positions use the drawing's own coordinates, which tilt with it.
const spots={
  motor:[268,352,72],battery:[452,292,50],controller:[535,201,54],
  crank:[411,352,60],brake:[565,352,92],hill:[745,438,56]
};
const isPart=id=>id==='motor'||id==='battery'||id==='controller';
const slopes=[0,5,12];
export const nearestSlope=grade=>slopes.reduce((a,b)=>Math.abs(b-grade)<Math.abs(a-grade)?b:a);

// Compare each distance with the size of its target, so close neighbours like
// the battery and the pedals can both have a generous area for a finger.
export function spotAt(x,y){
  let best=null,closest=1;
  for(const [id,[cx,cy,r]] of Object.entries(spots)){
    const reach=Math.hypot(x-cx,y-cy)/r;
    if(reach<closest){best=id;closest=reach}
  }
  return best;
}
// The shortest turn between two angles. Clockwise is positive on screen.
export const turnBetween=(from,to)=>Math.atan2(Math.sin(to-from),Math.cos(to-from));

const plusSign='<path d="M-11 0h22M0-11v22"/>';
export const gripMarks=`<g id="bike-grips">
  ${Object.entries({motor:36,battery:36,controller:31}).map(([id,r])=>
    `<g class="socket" data-socket="${id}" transform="translate(${spots[id][0]} ${spots[id][1]})"><circle r="${r}"/>${plusSign}</g>`).join('')}
  <g class="crank-ring" transform="translate(411 352)">
    <path d="M-36-38A52 52 0 0 1 36-38m0 76A52 52 0 0 1-36 38"/>
    <path class="tips" d="m40-34-1-20-17 12Zm-80 68 1 20 17-12Z"/>
  </g>
  <g class="brake-ring" transform="translate(565 352)"><circle r="95"/>
    <g class="palm" transform="translate(67 67)"><circle r="23"/><g transform="translate(-15 -15) scale(1.25)">${icon('hand',24)}</g></g></g>
  <g class="hill-grip" transform="translate(745 438)"><circle r="27"/><path d="m-9-6 9-10 9 10M-9 6 0 16 9 6"/></g>
</g>`;

export function bikeTouch(root,{art,get,fit,remove,next,crank,road,brake}){
  const svg=root.querySelector('.track-drawing'),track=root.querySelector('.bike-track');
  const plane=root.querySelector('#bike-tilt');
  let held=null;
  const local=e=>new DOMPoint(e.clientX,e.clientY).matrixTransform(plane.getScreenCTM().inverse());
  const inside=e=>{
    const box=svg.getBoundingClientRect();
    return e.clientX>box.left&&e.clientX<box.right&&e.clientY>box.top&&e.clientY<box.bottom;
  };
  const angleAt=p=>Math.atan2(p.y-spots.crank[1],p.x-spots.crank[0]);

  function carry(e){
    if(!held.ghost){
      held.ghost=document.createElement('div');held.ghost.className='bike-ghost';
      held.ghost.innerHTML=`<svg viewBox="-48 -38 96 76" stroke="#19355a" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${art[held.id]}</svg>`;
      document.body.appendChild(held.ghost);
      track.classList.add('fitting');track.dataset.fitting=held.id;
    }
    held.ghost.style.left=e.clientX+'px';held.ghost.style.top=e.clientY+'px';
  }
  function down(e,id,fromKit=false){
    if(held||e.button!==0||!e.isPrimary)return;
    // A wheel that stands still has nothing to brake, so a swipe can scroll.
    if(id==='brake'&&!brake.ready())return;
    const target=e.currentTarget;
    held={id,fromKit,pointer:e.pointerId,x:e.clientX,y:e.clientY,moved:false,fitted:isPart(id)&&!!get()[id],
      grade:get().grade,scale:svg.getScreenCTM().a};
    target.setPointerCapture(e.pointerId);
    if(id==='crank'){held.angle=angleAt(local(e));crank.grab()}
    if(id==='brake')brake.squeeze();
    track.classList.add('held-'+id);
  }
  function move(e){
    if(!held||e.pointerId!==held.pointer)return;
    if(!held.moved&&Math.hypot(e.clientX-held.x,e.clientY-held.y)<6)return;
    held.moved=true;
    // An empty place has nothing to carry. A drag that starts there, next to
    // the pedals, is a hand reaching for the pedals.
    if(isPart(held.id)&&!held.fromKit&&!held.fitted){
      const p=local(e);
      if(Math.hypot(p.x-spots.crank[0],p.y-spots.crank[1])<90){
        track.classList.remove('held-'+held.id);track.classList.add('held-crank');
        held.id='crank';held.angle=angleAt(p);crank.grab();
      }
    }
    if(held.id==='crank'){
      const p=local(e),angle=angleAt(p);
      // The direction is meaningless right on top of the axle.
      if(Math.hypot(p.x-spots.crank[0],p.y-spots.crank[1])>9)crank.turn(turnBetween(held.angle,angle));
      held.angle=angle;
    }else if(held.id==='hill'){
      const lift=(held.y-e.clientY)/held.scale;
      road.tilt(Math.max(0,Math.min(12,held.grade+lift/6)));
    }else if(held.fromKit||held.fitted){
      carry(e);
      if(!held.fromKit)track.classList.add('lifted-'+held.id);
    }
  }
  function up(e){
    if(!held||e.pointerId!==held.pointer)return;
    const {id,fromKit,moved,fitted,ghost}=held;
    const cancelled=e.type!=='pointerup';
    held=null;ghost?.remove();
    track.classList.remove('fitting','held-'+id,'lifted-'+id);delete track.dataset.fitting;
    if(id==='crank'){crank.release(moved);return}
    if(id==='brake'){brake.release();return}
    if(id==='hill'){road.settle(moved||cancelled?null:slopes[(slopes.indexOf(get().grade)+1)%slopes.length]);return}
    if(cancelled)return;
    if(fromKit){if(!moved||inside(e))fit(id);return}
    if(!moved){if(fitted)next(id);else fit(id);return}
    if(!fitted)return;
    const p=local(e),[x,y,r]=spots[id];
    if(!inside(e)||Math.hypot(p.x-x,p.y-y)>r)remove(id);
  }
  function listen(node,start){
    node.addEventListener('pointerdown',start);
    node.addEventListener('pointermove',move);
    node.addEventListener('pointerup',up);
    node.addEventListener('pointercancel',up);
    node.addEventListener('lostpointercapture',up);
    // Hold the page still during a drag. A swipe elsewhere still scrolls.
    node.addEventListener('touchstart',e=>{if(held&&e.cancelable)e.preventDefault()},{passive:false});
  }
  listen(svg,e=>{
    const p=local(e),id=spotAt(p.x,p.y);
    if(id)down(e,id);
  });
  for(const row of root.querySelectorAll('.kit-row'))
    listen(row.querySelector('.kit-icon'),e=>down(e,row.dataset.id,true));
}
