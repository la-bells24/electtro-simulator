// Small physical responses shared by every activity: a buzz under the finger,
// a prize that flies to the score, and a glow around the thing to touch next.
const calm=matchMedia('(prefers-reduced-motion: reduce)');

// An observer also reports its initial state and partial crossings. Only
// real changes should start or stop the simulation clock.
export function watchPicture(node,change){
  if(!window.IntersectionObserver)return;
  let visible=true;
  const observer=new IntersectionObserver(entries=>{
    const shown=entries.at(-1).isIntersecting;
    if(!node.isConnected||visible===shown)return;
    visible=shown;
    node.classList.toggle('out-of-view',!shown);
    change?.(shown);
  });
  observer.observe(node);
  return observer;
}

// On phones, a native range can jump to the finger on touchstart, before the
// browser recognizes a page swipe. Wait for a tap or horizontal drag before
// applying that first value. A vertical scroll must never burn out a lamp.
export function protectSliders(){
  let touch;
  document.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.pointerType!=='touch'||!e.target.matches('input.range'))return;
    touch={id:e.pointerId,input:e.target,x:e.clientX,y:e.clientY,start:e.target.value};
  });
  document.addEventListener('input',e=>{
    if(touch?.input!==e.target)return;
    touch.value=e.target.value;
    e.target.value=touch.start;
    e.stopPropagation();
  },true);
  function decide(e){
    if(e.pointerId!==touch?.id)return;
    const dx=Math.abs(e.clientX-touch.x),dy=Math.abs(e.clientY-touch.y);
    if(e.type==='pointermove'&&(dx<8||dy>dx))return;
    const {input,value}=touch;
    touch=null;
    if(e.type==='pointercancel'||dy>Math.max(8,dx)||value==null||input.value===value)return;
    input.value=value;
    input.dispatchEvent(new Event('input',{bubbles:true}));
  }
  for(const type of ['pointermove','pointerup','pointercancel'])document.addEventListener(type,decide);
  window.addEventListener('blur',()=>{touch=null});
}

// Phones that can vibrate only allow it after the first touch.
export function buzz(ms=8){
  if(navigator.userActivation?.hasBeenActive)navigator.vibrate?.(ms);
}

const middle=node=>{
  const box=node.getBoundingClientRect();
  return [box.x+box.width/2,box.y+box.height/2];
};
// A star or lantern pops up over the experiment, then flies to the counter.
export function flyPrize(art,from,to){
  if(calm.matches||!from||!to)return;
  let [x,y]=middle(from);
  y=Math.max(90,Math.min(innerHeight-90,y));
  const [X,Y]=middle(to),layer=document.createElement('div');
  layer.className='prize';
  layer.setAttribute('aria-hidden','true');
  layer.innerHTML=`<b>${art}</b>`+'<i></i>'.repeat(14);
  document.body.append(layer);
  const prize=layer.firstChild,at=(px,py,scale,turn=0)=>
    `translate(${px}px,${py}px) translate(-50%,-50%) rotate(${turn}deg) scale(${scale})`;
  layer.querySelectorAll('i').forEach((spark,n)=>{
    const angle=n/14*2*Math.PI+.2,reach=95+n%3*34;
    spark.animate([
      {transform:at(x,y,.4),opacity:1},
      {transform:at(x+Math.cos(angle)*reach,y+Math.sin(angle)*reach,1),opacity:1,offset:.6},
      {transform:at(x+Math.cos(angle)*reach*1.12,y+Math.sin(angle)*reach*1.12+22,.2),opacity:0}
    ],{duration:760,easing:'cubic-bezier(.15,.75,.4,1)',fill:'both'});
  });
  const flight=prize.animate([
    {transform:at(x,y,0,-50)},
    {transform:at(x,y,1.12,8),offset:.2},
    {transform:at(x,y,1),offset:.5,easing:'cubic-bezier(.5,0,.8,.6)'},
    {transform:at(X,Y,.3,340)}
  ],{duration:1250,easing:'cubic-bezier(.3,1.3,.5,1)',fill:'both'});
  flight.onfinish=()=>{
    layer.remove();
    to.animate([{scale:1},{scale:1.28},{scale:1}],{duration:330,easing:'ease-out'});
  };
}

let glowing=[],glowTimer;
// After a hint, ring the control it talks about.
export function pointAt(selector){
  for(const node of glowing)node.classList.remove('look-here');
  clearTimeout(glowTimer);
  glowing=selector?[...document.querySelectorAll(selector)].filter(node=>node.getClientRects().length):[];
  if(!glowing.length)return;
  const box=glowing[0].getBoundingClientRect();
  if(box.top<8||box.bottom>innerHeight-8)glowing[0].scrollIntoView({block:'center',behavior:'instant'});
  for(const node of glowing)node.classList.add('look-here');
  glowTimer=setTimeout(()=>pointAt(null),4500);
}
