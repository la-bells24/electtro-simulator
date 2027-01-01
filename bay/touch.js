// Real fingers for the Story Lab pictures. This layer sits exactly on top of
// the drawing. The labelled buttons do the same jobs, so it stays silent for
// screen readers and out of the way of the keyboard.
import {grips, snap, wording} from './grips.js?v=batteries-20270101';
import {flashType} from '../signal.js?v=batteries-20270101';

const badges = {
  tap: '<circle cx="12" cy="12" r="3.6" fill="currentColor"/><circle cx="12" cy="12" r="8.6" opacity=".55"/>',
  hold: '<circle cx="12" cy="12" r="5" fill="currentColor"/><circle cx="12" cy="12" r="9" stroke-dasharray="3.5 3.5"/>',
  x: '<path d="M3 12h18M7 7l-5 5 5 5M17 7l5 5-5 5"/>',
  y: '<path d="M12 3v18M7 7l5-5 5 5M7 17l5 5 5-5"/>',
  move: '<path d="M12 3v18M3 12h18M9 5l3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3M19 9l3 3-3 3"/>',
  turn: '<path d="M4.5 10a8 8 0 0 1 15 0M20.5 4.5v6h-6M19.5 14a8 8 0 0 1-15 0M3.5 19.5v-6h6"/>'
};
const badge = name => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">${badges[name]}</svg>`;
const value = (x, ...args) => typeof x === 'function' ? x(...args) : x;
const pct = (n, whole) => n / whole * 100 + '%';
let learned = false; // Show the reminder until something has been grabbed.

// `lab` reads the live experiment and changes it through the same path as the
// buttons: {id, kit, state, running, controls, change, start, stop, paint, click, still}
export function touchLayer(windowNode, lab) {
  const list = grips[lab.id];
  const layer = document.createElement('div');
  layer.className = 'bay-grips';
  layer.setAttribute('aria-hidden','true');
  layer.innerHTML = `<svg class="bay-tether" viewBox="0 0 900 420"><path/></svg>
    ${list.map(g=>`<div class="bay-grip" data-grip="${g.id}" data-move="${g.icon}"><i>${badge(g.icon)}</i></div>`).join('')}
    <span class="bay-bubble" hidden></span>
    ${learned?'':'<span class="bay-touch-note">Grab the picture. Move the marked parts!</span>'}`;
  windowNode.append(layer);
  const nodes = [...layer.querySelectorAll('.bay-grip')];
  const rope = layer.querySelector('.bay-tether path'), bubble = layer.querySelector('.bay-bubble');
  let hold = null, ease = 0, bubbleTimer = 0;
  // In-between positions of the part being held. The machine itself only ever
  // sees real settings.
  let look = null;

  const point = e => {
    const box = layer.getBoundingClientRect();
    return [(e.clientX-box.left) / box.width * 900, (e.clientY-box.top) / box.height * 420];
  };
  const seen = () => look ? {...lab.kit(), ...look} : lab.kit();

  function say(field) {
    const control = lab.controls.find(c=>c.id===field);
    bubble.textContent = wording(control,lab.kit()[field]);
    bubble.hidden = false;
    clearTimeout(bubbleTimer);
    bubbleTimer = setTimeout(()=>{ if (!hold) bubble.hidden = true; }, 1100);
  }
  function choose(settings) {
    let changed = false;
    for (const [field, raw] of Object.entries(settings)) {
      const control = lab.controls.find(c=>c.id===field);
      const picked = snap(control,raw);
      if (picked === lab.kit()[field]) continue;
      lab.change(field,picked);
      changed = true;
    }
    return changed;
  }

  function place() {
    const kit = seen(), state = lab.state();
    let held = null;
    list.forEach((grip,i)=>{
      const [x,y,w,h,angle=0] = grip.box(kit,state), node = nodes[i];
      const [px,py] = value(grip.pin,kit,state) || [0,0];
      const css = `left:${pct(x,900)};top:${pct(y,420)};width:${pct(w,900)};height:${pct(h,420)};` +
        `--px:${pct(px,w)};--py:${pct(py,h)};--angle:${angle}deg`;
      if (node.dataset.css !== css) node.style.cssText = node.dataset.css = css;
      if (hold?.grip === grip) held = [x,y-h/2];
      else if (bubble.dataset.grip === grip.id) held ||= [x,y-h/2];
    });
    if (held) {
      bubble.style.left = pct(Math.max(70,Math.min(830,held[0])),900);
      bubble.style.top = pct(Math.max(44,held[1]),420);
    }
    let path = '';
    const tow = list.find(g=>g.rope);
    if (tow) {
      const [x,y] = tow.box(kit,state);
      path = `M${tow.rope}Q${(tow.rope[0]+x)/2} ${y+26} ${x-24} ${y}`;
    } else if (hold?.goal && hold.moved) {
      const [x,y] = hold.grip.anchor(kit,state);
      if (Math.hypot(hold.goal[0]-x,hold.goal[1]-y) > 24) path = `M${x} ${y}L${hold.goal}`;
    }
    if (rope.getAttribute('d') !== path) rope.setAttribute('d',path);
  }

  // Lead a crane, drone or winch. It chases the finger with its own motor.
  function steer() {
    if (hold?.goal && hold.moved) choose(hold.grip.steer(lab.kit(),lab.state(),hold.goal));
  }
  function spin(e) {
    const {grip, state} = hold, p = point(e);
    const [cx,cy] = grip.spin, now = Math.atan2(p[1]-cy,p[0]-cx);
    let change = now - hold.angle;
    change -= Math.round(change/(2*Math.PI)) * 2*Math.PI;
    const dt = Math.max(0.001,(e.timeStamp-hold.time)/1000);
    hold.angle = now;
    hold.time = e.timeStamp;
    hold.rate = hold.rate*0.6 + Math.max(-6,Math.min(6,change/dt))*0.4;
    state.angle = (state.angle + change + 2*Math.PI) % (2*Math.PI);
    state.omega = 0;
  }

  function begin() {
    const {grip} = hold;
    hold.moved = true;
    bubble.hidden = true;
    layer.classList.add('holding');
    hold.node.classList.add('held');
    if (grip.live && !lab.running()) {
      hold.started = true;
      lab.start();
    }
    if (grip.spin) {
      hold.state = lab.state();
      hold.state.hand = true;
      hold.angle = Math.atan2(hold.from[1]-grip.spin[1],hold.from[0]-grip.spin[0]);
      hold.time = hold.at;
      hold.rate = 0;
    }
    lab.click();
  }
  function used(grip, node) {
    learned = true;
    layer.querySelector('.bay-touch-note')?.remove();
    node.classList.add('used');
    bubble.dataset.grip = grip.id;
  }

  layer.addEventListener('pointerdown', e => {
    if (e.button !== 0 || !e.isPrimary || hold || !lab.open()) return;
    const node = e.target.closest('.bay-grip');
    if (!node) return;
    const grip = list[nodes.indexOf(node)], from = point(e);
    cancelAnimationFrame(ease);
    look = null;
    hold = {grip, node, from, id: e.pointerId, x: e.clientX, y: e.clientY, at: e.timeStamp, moved: false};
    node.setPointerCapture(e.pointerId);
    if (e.pointerType !== 'touch') e.preventDefault();
    if (grip.hold) {
      begin();
      if (hold) { lab.state().held = true; lab.paint(); }
      return;
    }
    if (grip.steer) {
      const [ax,ay] = grip.anchor(lab.kit(),lab.state());
      hold.offset = [from[0]-ax,from[1]-ay];
    } else if (grip.drag) hold.move = grip.drag(lab.kit(),lab.state(),from);
    node.classList.add('pressed');
  });
  layer.addEventListener('pointermove', e => {
    if (!hold || e.pointerId !== hold.id || hold.grip.hold) return;
    if (!hold.moved) {
      const dx = e.clientX-hold.x, dy = e.clientY-hold.y;
      if (Math.hypot(dx,dy) < 5) return;
      if (!hold.move && !hold.offset && !hold.grip.spin) return;
      // A vertical swipe on a horizontal handle scrolls the page. The
      // browser sends a few moves before pointercancel, so decide first.
      if (e.pointerType === 'touch' && hold.grip.icon === 'x' && Math.abs(dy) > Math.abs(dx)) {
        letGo();
        return;
      }
      begin();
      if (!hold) return;
    }
    if (e.pointerType === 'touch' && e.cancelable) e.preventDefault();
    const {grip} = hold, p = point(e);
    if (grip.spin) spin(e);
    else if (hold.offset) {
      hold.goal = [p[0]-hold.offset[0],p[1]-hold.offset[1]];
      steer();
    } else {
      look = hold.move(p);
      const field = Object.keys(look)[0];
      if (choose(look)) lab.click();
      bubble.dataset.grip = grip.id;
      say(field);
    }
    lab.paint();
  });

  function finish(e) {
    if (!hold || e.pointerId !== hold.id) return;
    const {grip, node, moved, started} = hold;
    const cancelled = e.type !== 'pointerup';
    if (cancelled) {
      cancel();
      if (moved && grip.rest) choose(grip.rest);
      if (grip.pause && started) lab.stop();
      lab.paint();
      return;
    }
    const duration = e.timeStamp-hold.at, rate = hold.rate;
    const from = hold.from;
    letGo();
    used(grip,node);
    if (grip.hold) {
      lab.state().held = false;
      lab.flash(flashType(duration));
    } else if (!moved) {
      const settings = grip.tap(lab.kit(),lab.state(),from,lab.running());
      const changed = choose(settings);
      const field = Object.keys(settings)[0];
      if (field && !grip.steer || grip.tapOnly) say(field);
      if (changed) lab.click();
      if (grip.live && !grip.tapOnly && !lab.running()) lab.start();
      node.classList.remove('pop');
      void node.offsetWidth;
      node.classList.add('pop');
    } else if (grip.spin) {
      // A push can start the blades. After that it is up to the wind.
      const state = lab.state();
      state.rest = state.angle*180/Math.PI;
      state.omega = Math.max(0,rate);
    } else if (grip.steer) {
      if (grip.rest) choose(grip.rest);
      if (grip.pause && started) lab.stop();
    } else settle();
    lab.paint();
  }
  layer.addEventListener('pointerup', finish);
  layer.addEventListener('pointercancel', finish);
  layer.addEventListener('lostpointercapture', finish);
  layer.addEventListener('contextmenu', e => e.preventDefault());
  // A tap on plain scenery shows where the moving parts are.
  windowNode.addEventListener('pointerdown', e => {
    if (e.target.closest('.bay-grip')) return;
    layer.classList.remove('show');
    void layer.offsetWidth;
    layer.classList.add('show');
  });

  function letGo() {
    if (hold.grip.hoist) lab.state().hand = null;
    if (hold.grip.spin) lab.state().hand = false;
    hold.node.classList.remove('held','pressed');
    layer.classList.remove('holding');
    hold = null;
  }
  // Ease the held part into its real setting.
  function settle() {
    const from = look, begun = performance.now();
    if (!from || lab.still()) { look = null; return; }
    const field = Object.keys(from)[0], controls = lab.controls.find(c=>c.id===field);
    const goal = controls.values && typeof controls.values[0] === 'string' ?
      controls.values.indexOf(lab.kit()[field]) : lab.kit()[field];
    const slide = now => {
      const f = Math.min(1,(now-begun)/150);
      look = f < 1 ? {[field]: from[field]+(goal-from[field])*(1-(1-f)**2)} : null;
      if (!layer.isConnected) return;
      if (f < 1) ease = requestAnimationFrame(slide);
      lab.paint();
    };
    ease = requestAnimationFrame(slide);
  }
  function cancel() {
    cancelAnimationFrame(ease);
    look = null;
    if (!hold) return;
    if (hold.grip.hold) lab.state().held = false;
    letGo();
  }
  return {place, steer, cancel, seen};
}
