// Everything in a Story Lab picture that can be grabbed, turned or tapped.
// Positions use the 900 × 420 drawing. This file only does sums, so the tests
// can play with it without a browser. touch.js looks after real fingers.
//
// box(kit, state)      [centre x, centre y, width, height, angle]
// tap(kit, state, at)  the settings a tap picks
// drag(kit, state, at) starts a drag and returns point => unrounded settings
// steer(kit, state, goal)  runs on every frame while a machine is being led
// live                 touching this also switches the machine on
import {limit, degrees} from './controls.js?v=visibility-20261231';

const turn = 180 / Math.PI;
const heading = ([x,y], [px,py]) => Math.atan2(py-y, px-x) * turn;
const shortest = angle => ((angle + 540) % 360) - 180;

// Follow a finger around a pivot. Close to the middle a tiny wobble would
// spin the part wildly, so wait until the finger is a little further out.
function around(pivot, from) {
  let last = null, total = 0;
  const read = p => {
    if (Math.hypot(p[0]-pivot[0], p[1]-pivot[1]) < 14) return total;
    const now = heading(pivot,p);
    if (last !== null) total += shortest(now - last);
    last = now;
    return total;
  };
  read(from);
  return read;
}

export function between(from, to, x) {
  if (from[0] > from.at(-1)) return between(from.toReversed(), to.toReversed(), x);
  if (x <= from[0]) return to[0];
  for (let i = 1; i < from.length; i++) {
    if (x <= from[i]) return to[i-1] + (to[i]-to[i-1]) * (x-from[i-1]) / (from[i]-from[i-1]);
  }
  return to.at(-1);
}
// Slide something between marked places. The value keeps every in-between
// position, and `snap` picks the closest real setting.
function rail(field, axis, values, places) {
  return (k, s, from) => {
    const start = between(values, places, k[field]);
    return p => ({[field]: between(places, values, start + p[axis] - from[axis])});
  };
}
const next = (field, values) => k => ({[field]: values[(values.indexOf(k[field])+1) % values.length]});

export function snap(control, value) {
  const {values, min, max, step} = control;
  if (typeof value === 'string') return value;
  // Levers slide between numbered notches.
  if (typeof values?.[0] === 'string') return values[limit(Math.round(value), 0, values.length-1)];
  if (values) return values.reduce((best, v) => Math.abs(v-value) < Math.abs(best-value) ? v : best);
  return limit(min + Math.round((value-min)/step) * step, min, max);
}
export function wording(control, value) {
  return control.values ? control.names[control.values.indexOf(value)] : value + control.unit;
}

export const clouds = {values: [0.25, 0.6, 1], places: [50, 108, 235]};
const aerialTip = a => 151 * (0.36 + 0.64*a);
const lean = [Math.sin(degrees(30)), -Math.cos(degrees(30))];
const pack = s => [325 + s.across*281, 283 - s.height*32];
const magnetPath = k => {
  const low = 249 - k.gap*2.1;
  return {low, span: low - 138};
};
const throttles = ['stop', 'slow', 'full'], ropes = [440, 505, 575];
const bow = [458, 226];
export const flightY = s => 360 - s.height*30;

export const grips = {
  solar: [
    {id: 'tilt', icon: 'turn', live: true, pin: [0, 0], box: () => [320, 215, 250, 220],
      drag(k, s, from) {
        const start = k.tilt, angle = around([320,215], from);
        return p => ({tilt: start + angle(p)});
      },
      tap: next('panels', [1,2,3])},
    {id: 'sky', icon: 'x', live: true, box: k => [595+between(clouds.values,clouds.places,k.sky), 112, 260, 100],
      drag: rail('sky', 0, clouds.values, clouds.places), tap: next('sky', clouds.values)},
    {id: 'load', icon: 'tap', live: true, pin: [30, 3], box: () => [659, 288, 195, 145], tap: next('load', [0,4,9])}
  ],
  radio: [
    {id: 'gain', icon: 'tap', live: true, box: () => [324, 248, 180, 180], tap: next('gain', [1,2,4])},
    {id: 'needle', icon: 'x', live: true, pin: k => [(k.station-96)*16, 12], box: () => [543, 228, 224, 74],
      drag(k, s, from) {
        const start = k.station;
        return p => ({station: start + (p[0]-from[0])/16});
      },
      tap: (k, s, at) => ({station: 90 + (at[0]-447)/16})},
    {id: 'aerial', icon: 'y', live: true,
      box: k => [631 + lean[0]*aerialTip(k.aerial), 151 + lean[1]*aerialTip(k.aerial), 84, 84],
      drag(k, s, from) {
        const start = aerialTip(k.aerial);
        return p => {
          const length = start + (p[0]-from[0])*lean[0] + (p[1]-from[1])*lean[1];
          return {aerial: limit((length/151 - 0.36)/0.64, 0.28, 1)};
        };
      },
      tap: next('aerial', [0.28,0.6,1])},
    {id: 'dial', icon: 'turn', live: true, box: () => [604, 307, 84, 84],
      drag(k, s, from) {
        const start = k.station, angle = around([604,307], from);
        return p => ({station: start + angle(p)/22});
      },
      tap: k => ({station: k.station >= 102 ? 90 : k.station + 0.5})}
  ],
  wind: [
    {id: 'breeze', icon: 'x', live: true, box: () => [110, 180, 210, 170],
      drag: rail('wind', 0, [4,8,12], [0,75,150]), tap: next('wind', [4,8,12])},
    {id: 'rotor', icon: 'turn', live: true, spin: [345, 178], pin: [0, 0],
      box: k => [345, 178, 70+58*k.diameter, 70+58*k.diameter], tap: next('diameter', [2,3,4])},
    {id: 'generator', icon: 'tap', live: true, box: () => [344, 341, 88, 76], tap: next('generator', [0,0.35,1])}
  ],
  crane: [
    {id: 'cab', icon: 'tap', pin: [0, 40], box: () => [133, 200, 140, 100], tap: next('voltage', [12,18,24])},
    {id: 'drum', icon: 'tap', box: (k, s) => [pack(s)[0], 86, 112, 66], tap: next('drum', [5,7.5,10])},
    {id: 'pack', icon: 'move', live: true, pause: true, pin: [0, 34],
      box: (k, s) => [pack(s)[0], pack(s)[1]-8, 134, 104], anchor: (k, s) => pack(s),
      steer(k, s, [x,y]) {
        const [cx,cy] = pack(s), top = s.height === 3;
        // Fingers are rarely spot on. The last bit of each trip finishes itself.
        if (s.across === 1) return {lever: y > Math.min(cy+5,262) ? 'lower' : y < cy-9 && !top ? 'lift' : 'cross'};
        if (s.across > 0) return {lever: x > Math.min(cx+5,578) ? 'cross' : 'lift'};
        if (top) return {lever: x > cx+12 ? 'cross' : y > cy+16 ? 'lower' : 'lift'};
        // Aiming across from the pier lifts the pack over the rail first.
        return {lever: x > cx+40 || y < cy-5 ? 'lift' : y > cy+7 && s.height > 0 ? 'lower' : 'cross'};
      },
      tap: (k, s) => ({lever: s.across === 1 ? 'lower' : s.height === 3 ? 'cross' : 'lift'})}
  ],
  boat: [
    {id: 'tide', icon: 'x', box: () => [665, 352, 420, 100],
      drag: rail('tide', 0, [1.6,0.8,0], [0,95,190]), tap: next('tide', [1.6,0.8,0])},
    {id: 'motor', icon: 'tap', box: () => [184, 212, 140, 80], tap: next('motor', [180,360,540])},
    {id: 'prop', icon: 'tap', box: () => [114, 303, 84, 80], tap: next('prop', [1.35,1,0.65])},
    {id: 'tow', icon: 'x', live: true, handle: true, rope: bow,
      box: k => [between([0,1,2], ropes, typeof k.throttle === 'number' ? k.throttle : throttles.indexOf(k.throttle)), 212, 92, 92],
      drag(k, s, from) {
        const start = ropes[throttles.indexOf(k.throttle)];
        return p => ({throttle: between(ropes, [0,1,2], start + p[0]-from[0])});
      },
      tap: (k, s, at, running) => running ? {throttle: k.throttle === 'full' ? 'slow' : k.throttle === 'slow' ? 'stop' : 'full'} : {}}
  ],
  pump: [
    {id: 'outlet', icon: 'y', live: true, box: k => [510, 143-k.outlet*28, 440, 54],
      drag(k, s, from) {
        const start = k.outlet;
        return p => ({outlet: limit(start - (p[1]-from[1])/28, 0.5, 4)});
      },
      tap: next('outlet', [4,2,0.5])},
    {id: 'motor', icon: 'tap', live: true, box: () => [227, 243, 128, 156], tap: next('voltage', [12,18,24])},
    {id: 'hose', icon: 'tap', live: true, box: k => [806, 185-k.outlet*28, 80, 84], tap: next('hose', [12,24,36])},
    {id: 'valve', icon: 'turn', live: true, box: () => [145, 45, 92, 92],
      drag(k, s, from) {
        const start = k.leak, angle = around([145,45], from);
        return p => ({leak: limit(start + angle(p)/23, 0, 5)});
      },
      tap: next('leak', [5,2,0])}
  ],
  magnet: [
    {id: 'supply', icon: 'y', live: false, pin: [0, 34], box: () => [145, 302, 142, 136],
      drag(k, s, from) {
        const start = k.voltage;
        return p => ({voltage: start - (p[1]-from[1])/15});
      },
      tap: k => ({voltage: (k.voltage+1) % 10})},
    {id: 'coil', icon: 'y', live: true, pause: true, hoist: true,
      box: (k, s) => [445, magnetPath(k).low - magnetPath(k).span*s.height, 156, 112],
      anchor: (k, s) => [445, magnetPath(k).low - magnetPath(k).span*s.height],
      steer(k, s, goal) {
        const {low,span} = magnetPath(k);
        s.hand = limit((low-goal[1])/span, 0, 1);
        return {};
      },
      tap: next('turns', [100,250,500]), tapOnly: true}
  ],
  drone: [
    {id: 'drone', icon: 'y', live: true, pin: [0, -86], box: (k, s) => [365, flightY(s)-42, 280, 140],
      anchor: (k, s) => [365, flightY(s)],
      // Look a little ahead so the controller brakes before it arrives.
      // A hovering drone ignores the small wobble of a real finger.
      steer(k, s, goal) {
        const gap = (360-goal[1])/30 - s.height - s.speed*0.2;
        const calm = k.flight === 'hover' ? 0.4 : 0.1;
        return {flight: gap > calm ? 'up' : gap < -calm ? 'down' : 'hover'};
      },
      rest: {flight: 'hover'},
      tap: (k, s, at, running) => ({flight: running && k.flight !== 'hover' ? 'hover' : s.height >= 7 ? 'down' : 'up'})},
    {id: 'wings', icon: 'tap', box: (k, s) => [484, flightY(s)-72, 100, 78], tap: next('diameter', [10,15,20])}
  ],
  lighthouse: [
    {id: 'aim', icon: 'turn', live: true, pin: [-40, 0],
      box: k => [164 + 350*Math.cos(degrees(k.aim)), 104 + 350*Math.sin(degrees(k.aim)), 520, 96, k.aim],
      drag(k, s, from) {
        const start = k.aim, angle = around([164,104], from);
        return p => ({aim: start + angle(p)});
      },
      tap: next('lens', [12,6,3])},
    {id: 'supply', icon: 'tap', live: true, pin: [0, 20], box: () => [164, 240, 120, 150], tap: next('voltage', [6,9,12])},
    {id: 'lamp', icon: 'hold', live: true, hold: true, box: () => [164, 100, 112, 100]}
  ]
};
