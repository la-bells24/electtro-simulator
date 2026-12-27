// The control descriptions are also the allowlist for saved settings.
export const limit = (x, min, max) => Math.max(min, Math.min(max, x));
export const fixed = (n, places = 1) => Number(n.toFixed(places));
export const fraction = (x, target) => limit(x / target, 0, 1);
export const pct = f => Math.floor(100 * limit(f, 0, 1)) + '%';
export const degrees = a => a * Math.PI / 180;
export const volts = [12, 18, 24];
export const voltLabels = volts.map(v => v + ' V');

export function choices(id, label, initial, values, names, fact) {
  return {id, label, initial, fact, values, names};
}
// Movement commands belong to one crossing, flight or lift. A new attempt
// keeps the chosen equipment but should never start on Lower, Brake or Hover.
export function lever(...args) {
  return {...choices(...args), lever: true};
}
export function slider(id, label, initial, min, max, step, unit, fact) {
  return {id, label, initial, fact, min, max, step, unit};
}
export function readKit(model, source) {
  const kit = {};
  for (const field of model.controls) {
    const {id, values, min, max, step, initial} = field;
    const value = source?.[id];
    const valid = values ? values.includes(value) :
      Number.isFinite(value) && value >= min && value <= max && Number.isInteger((value - min) / step);
    kit[id] = valid ? value : initial;
  }
  return kit;
}
export function startingKit(model, source) {
  const kit = readKit(model, source);
  for (const field of model.controls) {
    if (field.lever) kit[field.id] = field.initial;
  }
  return kit;
}
