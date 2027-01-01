import {pipCode as code} from '../signal.js?v=batteries-20270101';
import {choices, lever, slider, limit, fixed, pct, degrees, volts, voltLabels} from './controls.js?v=batteries-20270101';

// An idealized magnetic circuit. Fixed core and leakage losses are folded
// into a core factor. A current cutout protects the coil above 2 A.
const mu = 4 * Math.PI * 1e-7;
const towards = (x, goal, most) => x + limit(goal - x, -most, most);
export const magnet = {
  go: 'Go fishing', goal: 'Pull the iron key up with at least 0.8 N.',
  hint: 'Try 500 turns on an iron core. Lower the magnet to a 5 mm gap and give it 6 V. Keep it on until the key is up.',
  lesson: 'Amps (A) tell us how much current flows. Every loop adds to the magnetic field. Halve the gap and watch the pull, measured in newtons (N), grow four times as strong.',
  controls: [
    choices('turns', 'Coil turns', 100, [100, 250, 500], ['100', '250', '500'],
      'More turns give more loops to make the field. The extra wire also adds resistance, so less current flows at the same voltage.'),
    choices('core', 'Core', 0.1, [0.1, 0.7, 1], ['Plastic', 'Steel', 'Soft iron'],
      'The core is the rod inside the coil. A soft iron core carries more of the magnetic field to the key than a plastic one.'),
    choices('gap', 'Pickup gap', 20, [20, 10, 5], ['20 mm', '10 mm', '5 mm'],
      'The magnetic field weakens quickly with distance. This sets how close the winch brings the magnet to the key.'),
    slider('voltage', 'Coil supply', 3, 0, 9, 1, ' V',
      'More volts push more current through the coil. A safety switch stops the current if it would go over 2 amps.')
  ],
  meters: ['Pickup pull', 'Coil current', 'Wire resistance'],
  // `hand` is the height a player is pulling the coil to. Null means the winch.
  initial: () => ({height: 1, key: 0, caught: false, dropped: false, hand: null}),
  read(k) {
    const ohms = 2 + 0.01 * k.turns;
    const trip = k.voltage / ohms > 2;
    const amps = trip ? 0 : k.voltage / ohms;
    const field = mu * k.core * amps * k.turns / (k.gap * 0.001);
    const force = field ** 2 * 0.0004 / (2 * mu);
    return {force, amps, ohms, trip};
  },
  step(s, k, r, dt) {
    if (s.caught && r.force < 0.8) {
      s.caught = false;
      s.dropped = true;
    }
    if (!s.caught) {
      s.key = Math.max(0, s.key - dt * 1.8);
      s.height = s.hand === null ? Math.max(0, s.height - dt * 0.62) : towards(s.height, s.hand, dt * 2.6);
      if (s.height === 0 && s.key === 0 && r.force >= 0.8) {
        s.caught = true;
        s.dropped = false;
      }
    } else {
      // The key is heavy, so a hand cannot lift it as fast as an empty coil.
      s.height = s.hand === null ? Math.min(1, s.height + dt * 0.39) : towards(s.height, s.hand, dt * 0.9);
      s.key = s.height;
      s.done = s.height === 1;
    }
  },
  panel(s, k, r) {
    const tip = r.trip ? 'The safety switch stopped the current. Lower the voltage or add more turns.' :
      s.dropped && r.force < 0.8 ? 'The key slipped! Bring the pull back to 0.8 N and the winch will try again.' :
      s.caught && r.force >= 0.8 ? 'The key is sticking! Keep the current flowing as the winch winds up.' :
      !r.amps ? 'Switch the coil back on by raising the voltage.' :
      k.core === 0.1 ? 'Try a metal core. It carries more of the magnetic field to the key.' :
      r.force < 0.8 && k.gap > 5 ? 'The pull is too weak. Move the coil closer to the key.' :
      r.force < 0.8 ? 'Aim for 0.8 N of pull. Try more turns or raise the voltage a little.' :
      'That’s enough pull. The winch will lower the coil and bring the key up.';
    return {progress: s.key, label: 'Key lifted', value: pct(s.key),
      stats: [fixed(r.force, 2) + ' N', fixed(r.amps, 2) + ' A', fixed(r.ohms) + ' Ω'], tip};
  }
};

// Static rotor thrust from actuator disk theory. A speed controller
// brakes towards the requested climb rate. The practice ceiling is 8 m.
export const drone = {
  go: 'Take off', goal: 'Climb to 5–7 m. Hover there for 2 seconds.',
  hint: 'Try four 60 W motors, a 24 V pack and 20 cm propellers. Start on Up. Tap Hover near 5 m. Use Down if you fly too high.',
  lesson: 'Lift and weight are forces, measured in newtons (N). To hover, the propellers have to lift exactly as hard as gravity pulls down. Watch how many watts that takes.',
  controls: [
    choices('motor', 'Each motor', 30, [30, 60, 90], ['30 W', '60 W', '90 W'],
      'Four motors share the work. A bigger motor can turn its propeller harder if the battery can supply enough power.'),
    choices('battery', 'Battery', 12, volts, voltLabels,
      'This pack can supply up to 12 amps. More volts mean more watts at that current. The motors also have their own power limit.'),
    choices('diameter', 'Propellers', 10, [10, 15, 20], ['10 cm', '15 cm', '20 cm'],
      'Wide propellers move more air. That gives more lift from the same power.'),
    lever('flight', 'Flight control', 'up', ['down', 'hover', 'up'], ['Down', 'Hover', 'Up'],
      'Up adds lift and Down reduces it. Hover tells the controller to slow the drone and balance its weight.')
  ],
  meters: ['Max lift', 'Weight', 'Motor power'],
  initial: () => ({height: 0, speed: 0, hold: 0, angle: 0}),
  read(k, s) {
    const mass = 1, weight = mass * 9.81;
    const power = Math.min(4 * k.motor, k.battery * 12);
    const disks = 4 * Math.PI * (k.diameter / 200) ** 2;
    const lift = (0.45 * power * Math.sqrt(2 * 1.225 * disks)) ** (2 / 3);
    const target = k.flight === 'up' ? 1.32 : k.flight === 'down' ? -1.1 : 0;
    const force = limit(weight + (target - s.speed) * 4.5, 0, lift);
    const watts = power * (force / lift) ** 1.5;
    return {lift, weight, watts, acceleration: (force - weight) / mass};
  },
  step(s, k, r, dt) {
    s.speed += r.acceleration * dt;
    s.height = limit(s.height + s.speed * dt, 0, 8);
    if (s.height === 8 || s.height === 0) s.speed = 0;
    s.angle += dt * Math.sqrt(r.watts) * 2;
    const steady = k.flight === 'hover' && r.lift >= r.weight && Math.abs(s.speed) < 0.1;
    s.hold = steady && s.height >= 5 && s.height <= 7 ? s.hold + dt : 0;
    s.done = s.hold >= 2 - 1e-9;
    if (s.done) s.hold = 2;
  },
  panel(s, k, r) {
    const tip = r.lift <= r.weight ? 'Lift must beat the weight. Use wider propellers and give the motors enough power.' :
      s.height > 7 ? 'A bit too high! Pick Down, then Hover near 6 m.' :
      s.height >= 5 ? k.flight === 'hover' ? 'Keep the drone steady while the lamp slides into its holder.' :
      'You’re beside the balcony! Tap Hover to steady the lamp.' :
      'Choose Up. When the lamp reaches the green band, switch to Hover.';
    return {progress: s.hold / 2, label: 'Height', value: fixed(s.height, 2) + ' m',
      stats: [fixed(r.lift) + ' N', fixed(r.weight) + ' N', Math.round(r.watts) + ' W'], tip,
      note: 'Hover ' + Math.floor(s.hold*10)/10 + ' / 2 s'};
  }
};

// A 12-ohm lamp, a conical beam and a receiver 100 m from the lens.
// The beam attenuates off axis. Pip must see every flash in full.
export const lighthouse = {
  go: 'Power on', goal: 'Aim at Pip. Send short, short, long.',
  hint: 'Set 12 V, choose Spot and aim down 18°. Switch on. When Pip can see you, send Short, Short, Long. Tap Clear to try again.',
  lesson: 'Lux (lx) measures how much light falls on a spot. Pip needs at least 2 lx. A narrow beam lights a smaller patch more brightly, so aim it carefully before you send a message.',
  controls: [
    choices('voltage', 'Lamp supply', 6, [6, 9, 12], ['6 V', '9 V', '12 V'],
      'This lamp is rated for 12 volts. Doubling the voltage across a fixed resistance makes four times the electrical power.'),
    choices('lens', 'Lens', 12, [12, 6, 3], ['Wide', 'Narrow', 'Spot'],
      'The wide beam covers more water. The spot lens concentrates the light, so it can reach farther through fog.'),
    slider('aim', 'Aim down', 6, 0, 36, 1, '°',
      'Zero points straight out. A larger angle points down towards the water. Watch the light at Pip’s window.'),
  ],
  flashes: true,
  meters: ['Lamp power', 'At Pip', 'Visibility'],
  initial: () => ({queue: [], sent: [], remaining: 0, gap: 0, error: '', held: false}),
  read(k) {
    const power = k.voltage ** 2 / 12;
    const area = Math.PI * (100 * Math.tan(degrees(k.lens))) ** 2;
    const lux = power * 90 / area * 0.45 * Math.exp(-1.5 * ((k.aim - 18) / k.lens) ** 2);
    return {power, lux, visible: lux >= 2};
  },
  signal(s, flash) {
    if (flash === 'clear') {
      Object.assign(s, this.initial());
    } else if (code.includes(flash) && s.sent.length + s.queue.length < code.length) {
      s.error = '';
      s.queue.push(flash);
    }
  },
  // A flash made by holding the lamp has already been seen by the time the
  // finger lifts. Do not make Pip watch it a second time.
  flash(s, type) {
    const alone = !s.queue.length;
    this.signal(s, type);
    if (alone && s.queue.length) {
      s.remaining = 0.01;
      s.gap = 0;
    }
  },
  step(s, k, r, dt) {
    if (!r.visible) {
      if (s.sent.length || s.queue.length) {
        Object.assign(s, this.initial(), {held: s.held});
        s.error = 'Pip lost sight of the beam. Aim again and send all three flashes.';
      }
      return;
    }
    if (s.gap > 0) { s.gap -= dt; return; }
    if (!s.queue.length) return;
    if (s.remaining <= 0) s.remaining = s.queue[0] === 'short' ? 0.42 : 1.15;
    s.remaining -= dt;
    if (s.remaining > 0) return;
    s.sent.push(s.queue.shift());
    s.gap = 0.26;
    if (s.sent.length === code.length) {
      s.done = s.sent.every((part, i) => part === code[i]);
      if (!s.done) {
        s.error = 'Nearly! Send two short flashes and then one long one.';
        s.sent = [];
      }
    }
  },
  panel(s, k, r) {
    const tip = !r.visible ?
      (k.lens === 12 ? 'The light is spread too thin. Try a tighter beam.' :
       Math.abs(k.aim - 18) > 1 ? 'Follow the dotted guide. Aim down towards Pip’s window.' :
       'The beam is too faint. Increase the voltage or try the spot lens.') :
      s.error || 'Pip can see us! Send two short flashes and one long. You can tap all three in a row.';
    return {progress: s.sent.length / 3, label: 'Flashes seen', value: s.sent.length + ' / 3',
      stats: [fixed(r.power) + ' W', fixed(r.lux, 2) + ' lx', r.visible ? 'Clear' : 'Too dim'], tip,
      note: [...s.sent, ...s.queue].map(f => f === 'short' ? '●' : '▬').join(' ') || '● ● ▬'};
  }
};
