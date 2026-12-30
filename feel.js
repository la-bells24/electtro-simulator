// Small physical responses shared by every activity: a buzz under the finger,
// a prize that flies to the score, and a glow around the thing to touch next.
const calm=matchMedia('(prefers-reduced-motion: reduce)');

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
