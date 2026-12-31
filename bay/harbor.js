import {choices, lever, limit, fixed, fraction, volts, voltLabels} from './controls.js?v=visibility-20261231';

// The pack weighs 392.4 N. A geared drum has a linear torque/speed curve.
// The hoist brake holds the load when the motor cannot lift it. The trolley
// can only cross at the top and the hoist only lowers above the boat or pier.
export const crane = {
  go: 'Start crane', goal: 'Lift the 40 kg pack, slide across, then lower it.',
  hint: 'Set 24 V, a 5 cm drum and 2 ropes. Start on Lift. At the top choose Across. Over the boat choose Lower.',
  lesson: 'Newtons (N) measure a push or pull. The crane’s pull must beat the weight. A smaller drum or more rope strands can lift a heavier load, but the rope moves more slowly.',
  controls: [
    choices('voltage', 'Motor supply', 12, volts, voltLabels,
      'More voltage increases how hard this motor can turn. A brake holds the pack safely if the motor stalls.'),
    choices('drum', 'Drum radius', 10, [5, 7.5, 10], ['5 cm', '7.5 cm', '10 cm'],
      'A small drum pulls the rope harder. A large drum reels in more rope every turn.'),
    choices('ropes', 'Rope strands', 1, [1, 2, 4], ['1 rope', '2 ropes', '4 ropes'],
      'Pulleys let several strands share the weight. With two strands the drum winds twice as much rope for the same lift.'),
    lever('lever', 'Crane lever', 'lift', ['lift', 'cross', 'lower'], ['Lift', 'Across', 'Lower'],
      'Use Lift until the pack clears the rail. Move it across to the boat and then lower it into the slot.')
  ],
  meters: ['Max pull', 'Pack weight', 'Height'],
  initial: () => ({height: 0, across: 0, angle: 0}),
  read(k, s) {
    const voltage = k.voltage / 24, radius = k.drum / 100;
    const pull = 24 * voltage * k.ropes * 0.9 / radius;
    const weight = 40 * 9.81;
    const free = 100 * voltage * radius / k.ropes;
    const lift = free * Math.max(0, 1 - weight / pull);
    const atTop = s.height === 3, atEnd = s.across === 1;
    const vertical = k.lever === 'lift' && !atTop ? lift :
      k.lever === 'lower' && (atEnd || s.across === 0) && s.height > 0 ? -Math.min(1.45, free) : 0;
    return {pull, weight, vertical, atTop, atEnd};
  },
  step(s, k, r, dt) {
    if (r.atTop && k.lever === 'cross') s.across = Math.min(1, s.across + dt / 2);
    const old = s.height;
    s.height = limit(old + r.vertical * dt, 0, 3);
    s.angle += (s.height - old) * k.ropes * 100 / k.drum;
    s.done = s.height === 0 && s.across === 1;
  },
  panel(s, k, r) {
    const tip = r.atEnd ? 'The pack is over the boat. Choose Lower to fit it into the slot.' :
      r.atTop ? 'The pack is high enough. Move the lever to Across.' :
      k.lever !== 'lift' ? 'The rail is in the way. Choose Lift to raise the pack to 3 m first.' :
      r.pull <= r.weight ? 'The brake is holding the pack. Add rope strands or use a smaller drum to pull harder.' :
      'The crane can lift it! Watch the hook climb to the top rail.';
    const stage = !r.atTop && !s.across ? 'Lift' : r.atEnd ? 'Lower' : 'Across';
    const progress = r.atEnd ? 1 - s.height / 9 : s.height / 9 + s.across / 3;
    return {progress, label: 'Next move', value: s.done ? 'Loaded' : stage,
      stats: [Math.round(r.pull) + ' N', Math.round(r.weight) + ' N', fixed(s.height) + ' m'], tip};
  }
};

// The second half of the crossing is sheltered. Speed is relative to the
// dock. Water drag is relative to the tide. Slow uses a speed governor that
// throttles back or brakes at 0.95 m/s. Fenders catch a rushed arrival.
export const boat = {
  go: 'Cast off', goal: 'Cross 24 m. Dock at 1.2 m/s or less.',
  hint: 'Use 360 W, the cruise propeller and a calm tide. Travel at Full. At the yellow buoy, switch to Slow for a gentle landing.',
  lesson: 'At 1 m/s, the boat travels one metre each second. The propeller pushes water back to move the boat forward. Even after you slow the motor, the boat keeps gliding.',
  controls: [
    choices('motor', 'Boat motor', 180, [180, 360, 540], ['180 W', '360 W', '540 W'],
      'A stronger motor can push harder against a tide. Running at full power drains the battery faster.'),
    choices('prop', 'Propeller', 1, [1.35, 1, 0.65], ['Tug', 'Cruise', 'Fast'],
      'The tug propeller gives a strong push at low speed. The fast propeller works best when the boat is already moving.'),
    choices('tide', 'Tide', 1.6, [0, 0.8, 1.6], ['Calm', 'Mild', 'Strong'],
      'The tide runs towards the start. The first half of the crossing is exposed. The island shelters the second half.'),
    lever('throttle', 'Throttle', 'full', ['stop', 'slow', 'full'], ['Brake', 'Slow', 'Full'],
      'The brake slows the boat. Slow uses a speed control to stay near 0.95 meters per second. Switch to it by the yellow buoy.')
  ],
  meters: ['Dock speed', 'Motor power', 'Battery left'],
  initial: () => ({distance: 0, speed: 0, energy: 6000, bump: false, propAngle: 0}),
  read(k, s) {
    const tide = k.tide * (1 - fraction(s.distance - 10, 4));
    const water = s.speed + tide;
    const drag = 7.5 * water ** 2;
    // A tug propeller has more starting thrust. A fast one turns a larger
    // fraction of motor power into useful thrust once the boat is moving.
    const efficiency = k.prop > 1 ? 0.6 : k.prop < 1 ? 0.8 : 0.7;
    const thrust = Math.min(0.49 * k.motor * k.prop, efficiency * k.motor / Math.max(water, 0.1));
    const brake = k.throttle === 'stop', slow = k.throttle === 'slow';
    const force = brake ? -95 : slow ? limit(drag + 170 * (0.95 - s.speed), -95, thrust) : thrust;
    const power = Math.max(0, force / thrust) * k.motor;
    const acceleration = (force - drag) / 74;
    return {power, acceleration, tide};
  },
  step(s, k, r, dt) {
    s.speed = Math.max(0, s.speed + r.acceleration * dt);
    s.distance += s.speed * dt;
    s.energy = Math.max(0, s.energy - r.power * dt);
    s.propAngle += r.power / k.motor * 16 * dt;
    if (s.distance >= 24) {
      if (s.speed <= 1.2) {
        s.done = true;
        s.distance = 24;
      } else {
        s.bump = true;
        s.distance = 18;
        s.speed = 0;
        s.halt = 'The soft bumper caught us. Pick Slow, then resume from the buoy.';
      }
    }
    if (!s.done && !s.energy) s.failed = 'Battery empty. Try a calmer tide or a lower power motor.';
  },
  panel(s, k, r) {
    const tip = s.bump && k.throttle === 'full' ? 'That was too fast. Choose Slow for the last 6 m.' :
      k.throttle === 'stop' ? 'The brake is on. Pick Slow to ease up to the dock or Full to cross the bay.' :
      s.distance >= 16 && k.throttle === 'full' ? 'Yellow buoy! Pick Slow now. Aim for 1.2 m/s or less at the dock.' :
      k.throttle === 'slow' ? 'The speed control is on. Watch how little power it takes to glide.' :
      'Look for the yellow buoy. Switch to Slow there so we reach the dock gently.';
    return {progress: s.distance / 24, label: 'Crossing', value: fixed(s.distance) + ' / 24 m',
      stats: [fixed(s.speed, 2) + ' m/s', Math.round(r.power) + ' W', Math.ceil(s.energy) + ' J'], tip};
  }
};

// Pump affinity laws give a shutoff head proportional to motor speed squared.
// Flow through the hose follows the remaining pressure and cross section.
export const pump = {
  go: 'Pump out', goal: 'Empty 60 L of water from the workshop.',
  hint: 'Close the leak. Use a 24 V motor, the 36 mm hose and the lowest outlet.',
  lesson: 'Compare litres per second (L/s). If the pump removes 5 L each second and the leak adds 2 L, the water level falls by 3 L each second. A wider hose lets more water through.',
  controls: [
    choices('voltage', 'Pump motor', 12, volts, voltLabels,
      'A faster pump can push water higher. If it spins too slowly the water never reaches the outlet.'),
    choices('hose', 'Hose width', 24, [12, 24, 36], ['12 mm', '24 mm', '36 mm'],
      'Doubling the width gives water four times the space to flow through.'),
    choices('outlet', 'Outlet height', 2, [0.5, 2, 4], ['0.5 m', '2 m', '4 m'],
      'The pump has to lift every drop this high. Try lowering the outlet if the motor spins but the water stays put.'),
    choices('leak', 'Water coming in', 2, [0, 2, 5], ['Closed', 'Drip', 'Pour'],
      'A leak adds water. The workshop can only drain if the pump takes more water out than the leak lets in.')
  ],
  meters: ['Pump flow', 'Leak', 'Motor power'],
  initial: () => ({water: 60, flow: 0, angle: 0}),
  read(k) {
    const speed = k.voltage / 24;
    const head = 6 * speed ** 2;
    const area = Math.PI * (k.hose / 2000) ** 2;
    const output = 1000 * 0.79 * area * Math.sqrt(2 * 9.81 * Math.max(0, head - k.outlet));
    const watts = 15 * speed ** 3 + output * 9.81 * head / 0.74;
    return {output, head, watts, speed};
  },
  step(s, k, r, dt) {
    s.water = limit(s.water + (k.leak - r.output) * dt, 0, 60);
    s.flow += r.output * dt;
    s.angle += 14 * r.speed * dt;
    s.done = s.water <= 0;
  },
  panel(s, k, r) {
    const tip = !r.output ? 'The pump can only lift water ' + fixed(r.head) + ' m. Lower the outlet or speed up the motor.' :
      r.output <= k.leak ? 'Water is coming in too fast. Close the leak or fit a wider hose.' :
      r.output - k.leak < 4 ? 'It’s draining slowly. Try a bigger hose or stop the water coming in.' :
      'The pump is winning! Look for something shiny under the water.';
    return {progress: 1 - s.water / 60, label: 'Water left', value: Math.ceil(s.water) + ' L',
      stats: [fixed(r.output) + ' L/s', k.leak + ' L/s', Math.round(r.watts) + ' W'], tip};
  }
};
