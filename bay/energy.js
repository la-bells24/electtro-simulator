import {choices, slider, limit, fixed, pct, degrees} from './controls.js?v=visibility-20261231';

// The radio needs 60 joules. A watt is a joule per second. The regulator
// delivers 90% of surplus panel power and a load can also drain the pack.
export const solar = {
  go: 'Charge', goal: 'Store 60 J in the radio battery.',
  hint: 'Try 3 panels, a 60° tilt and clear skies. Turn the radio off while it charges.',
  lesson: 'A watt (W) is one joule (J) of energy each second. Point the panels at the sun, then turn the radio off. Watch how many more joules the battery gets each second.',
  controls: [
    choices('panels', 'Solar panels', 1, [1, 2, 3], ['1 panel', '2 panels', '3 panels'],
      'Each panel can make up to 6 watts. The panels are wired in parallel so their currents add together.'),
    slider('tilt', 'Panel tilt', 0, 0, 90, 5, '°',
      'Zero means flat. Tilt the panel so its face points at the sun. Here the sun is 30 degrees above the sea.'),
    choices('load', 'Radio use', 4, [0, 4, 9], ['Off', 'Quiet', 'Loud'],
      'This radio uses 4 watts when quiet and 9 watts when loud. It can drain the battery faster than the panels can fill it.'),
    choices('sky', 'Sky', 0.6, [0.25, 0.6, 1], ['Cloudy', 'Hazy', 'Clear'],
      'Clouds block part of the sunlight. Try the same panel on all three days.')
  ],
  meters: ['Panel power', 'Radio uses', 'Battery gain'],
  initial: () => ({charge: 0}),
  read(k) {
    const power = 6 * k.panels * k.sky * Math.cos(degrees(k.tilt - 60));
    const gain = power - k.load;
    return {power, net: gain > 0 ? gain * 0.9 : gain};
  },
  step(s, k, r, dt) {
    s.charge = limit(s.charge + r.net * dt, 0, 60);
    s.done = s.charge >= 60;
  },
  panel(s, k, r) {
    const tip = r.net <= 0 ? 'The radio needs all the power the panel makes. Switch the radio off or add a panel.' :
      k.sky < 1 ? 'Clouds block the sun. Pick a clearer sky to see how fast the battery fills.' :
      Math.abs(k.tilt - 60) > 15 ? 'Tilt the panels towards the sun. Watch the watts climb.' :
      k.load ? 'Turn the radio off to save more of that sunlight.' :
      k.panels < 3 ? 'Try another panel. The currents from the panels add together.' : 'The sun hits the panels straight on. Watch the green bars fill up!';
    return {progress: s.charge / 60, label: 'Radio battery', value: pct(s.charge / 60),
      stats: [fixed(r.power) + ' W', k.load + ' W', fixed(r.net) + ' W'], tip};
  }
};

// A teaching receiver with three carriers and a tunable bandpass.
// Amplitudes are normalized. Noise includes the amplified neighbours.
export const radio = {
  go: 'Listen', goal: 'Tune to 96 MHz. Stay clear for 3 seconds.',
  hint: 'Raise the tall aerial. Pick the narrow filter and 2× gain. Tune to 96 MHz, then listen.',
  lesson: 'The aerial catches lots of stations. A filter keeps the neighbours out. Listen for two short beeps and one long one as Pip’s signal rises above the noise.',
  controls: [
    choices('aerial', 'Aerial', 0.28, [0.28, 0.6, 1], ['Short', 'Half', 'Tall'],
      'This aerial picks up more of the radio wave as you extend it. A weak signal can get lost in the hiss.'),
    choices('filter', 'Filter', 2.5, [0.4, 1, 2.5], ['Narrow', 'Medium', 'Wide'],
      'A narrow filter cuts out stations close to the one you want. It also means you must tune more carefully.'),
    choices('gain', 'Signal gain', 1, [1, 2, 4], ['1×', '2×', '4×'],
      'Gain makes a signal bigger. The amplifier clips the tops of waves that grow too large. That makes a clear voice sound fuzzy.'),
    slider('station', 'Tune', 93, 90, 102, 0.5, ' MHz',
      'A megahertz is a million cycles per second. Pip sends her voice on a 96 MHz radio wave.')
  ],
  meters: ['Pip’s signal', 'Noise', 'Reception'],
  initial: () => ({lock: 0}),
  read(k) {
    const response = f => 0.48 * k.aerial * k.gain / Math.sqrt(1 + ((f - k.station) / k.filter) ** 4);
    const signal = response(96);
    const weather = response(94.5), soup = response(97.5);
    const noise = Math.hypot(0.045, weather, soup);
    const clipped = signal + noise > 1.25;
    const clear = !clipped && signal >= 0.54 && signal > noise * 3 && k.station === 96;
    return {signal, noise, clipped, clear, weather, soup};
  },
  step(s, k, r, dt) {
    s.lock = r.clear ? s.lock + dt : 0;
    s.done = s.lock >= 3 - 1e-9;
    if (s.done) s.lock = 3;
  },
  panel(s, k, r) {
    const tip = k.station !== 96 ?
      (r.weather > 0.2 && r.weather > r.signal ? 'That’s the weather report. Tune up to Pip at 96 MHz.' :
       r.soup > 0.2 && r.soup > r.signal ? '“Two carrots, three peas …” That’s the soup station. Tune down to 96 MHz.' : 'Move the dial to 96 MHz to find Pip’s voice.') :
      k.filter > 0.4 ? 'Other stations are getting through. A narrower filter can cut them out.' :
      r.clipped ? 'The wave is too big for the speaker. Turn down the gain.' :
      r.signal < 0.54 ? 'The signal is faint. Raise the aerial or turn up the gain.' :
      'That’s Pip! Hold the dial still while we catch her message.';
    return {progress: s.lock / 3, label: 'Clear signal', value: Math.floor(s.lock*10)/10 + ' / 3 s',
      stats: [pct(r.signal), pct(r.noise), r.clear ? 'Clear' : r.clipped ? 'Clipped' : r.signal < 0.54 ? 'Faint' : 'Fuzzy'], tip};
  }
};

// Rotor power follows swept area and wind speed cubed. A linear torque
// curve peaks at half the free speed. Generator torque opposes rotation.
export const wind = {
  go: 'Generate', goal: 'Store 6,000 J in the boat battery.',
  hint: 'Use the 4 m rotor and a 20° blade angle. Connect the high load in a strong wind.',
  lesson: 'RPM counts turns per minute. With the generator off, the blades can spin quickly but make no power. Connect a load and watch the speed fall as the battery fills.',
  controls: [
    choices('diameter', 'Rotor width', 2, [2, 3, 4], ['2 m', '3 m', '4 m'],
      'Twice the width sweeps through four times as much air. A bigger rotor can catch more power.'),
    slider('pitch', 'Blade angle', 45, 0, 60, 5, '°',
      'Turn the blades to catch the breeze. These blades work best near 20 degrees. Turn them too far and the air slips past.'),
    choices('generator', 'Generator load', 0, [0, 0.35, 1], ['Off', 'Low', 'High'],
      'A generator pushes back as it supplies current. Disconnect the load and see how fast the blades turn without charging anything.'),
    choices('wind', 'Wind speed', 8, [4, 8, 12], ['4 m/s', '8 m/s', '12 m/s'],
      'Doubling the wind speed gives eight times the power in the moving air.')
  ],
  meters: ['Rotor speed', 'Electric power', 'Stored'],
  initial: () => ({energy: 0, omega: 0, angle: 0, hand: false}),
  adjust(s, field) {
    // Stop the hub when fitting a new rotor. A wider rotor must pick up
    // speed from rest instead of inheriting the little rotor's high rpm.
    if (field === 'diameter') s.omega = 0;
  },
  read(k, s) {
    const radius = k.diameter / 2;
    const available = 0.5 * 1.225 * Math.PI * radius ** 2 * k.wind ** 3;
    const peak = available * 0.36 * Math.cos(degrees((k.pitch - 20) * 2)) ** 2;
    const free = 8 * k.wind / radius;
    const torque = 4 * peak / free;
    const drag = torque / free + 0.05;
    const load = k.generator * radius ** 4 * 0.45;
    const inertia = 1.2 * radius ** 3;
    const acceleration = (torque - (drag + load) * s.omega) / inertia;
    const power = 0.82 * load * s.omega ** 2;
    return {power, acceleration, available, rpm: s.omega * 30 / Math.PI};
  },
  step(s, k, r, dt) {
    if (s.hand) return; // Somebody is holding the blades.
    s.omega = Math.max(0, s.omega + r.acceleration * dt);
    s.angle = (s.angle + s.omega * dt) % (2 * Math.PI);
    s.energy = Math.min(6000, s.energy + r.power * dt);
    s.done = s.energy >= 6000;
  },
  panel(s, k, r) {
    const tip = !k.generator ? 'The blades can spin with the generator off. Connect a load to charge the battery.' :
      Math.abs(k.pitch - 20) > 10 ? 'Try a blade angle near 20°. Watch the power change.' :
      k.wind < 12 ? 'A faster wind brings much more energy. Try 12 m/s.' :
      k.diameter < 4 ? 'A wider rotor sweeps through more air. Compare the watts.' :
      'Watch how the rotor speed settles as the generator pushes back.';
    return {progress: s.energy / 6000, label: 'Boat battery', value: pct(s.energy / 6000),
      stats: [Math.round(r.rpm) + ' rpm', Math.round(r.power) + ' W', Math.floor(s.energy) + ' J'], tip};
  }
};
