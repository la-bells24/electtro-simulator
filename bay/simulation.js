import {solar, radio, wind} from './energy.js?v=visibility-20261231';
import {crane, boat, pump} from './harbor.js?v=visibility-20261231';
import {magnet, drone, lighthouse} from './tower.js?v=visibility-20261231';
import {startingKit} from './controls.js?v=visibility-20261231';
import {chapters} from './story.js?v=visibility-20261231';

export const models = {solar, radio, wind, crane, boat, pump, magnet, drone, lighthouse};
export const isLab = id => Object.hasOwn(models, id);

export function readBay(saved) {
  const settings = {}, completed = [];
  for (const {id} of chapters) {
    if (Array.isArray(saved?.completed) && saved.completed.includes(id)) completed.push(id);
    if (saved?.settings?.[id]) settings[id] = startingKit(models[id], saved.settings[id]);
  }
  return {completed, settings};
}

export function nextLab(completed) {
  return chapters.find(chapter => !completed.includes(chapter.id));
}

export function trial(model) {
  return {time: 0, done: false, ...model.initial()};
}

// The screen and the tests use exactly the same integration. Small time
// steps keep the fastest rotors and the flight controller stable at low fps.
export function advance(model, kit, state, seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return;
  const count = Math.ceil(seconds * 120);
  const dt = seconds / count;
  for (let i = 0; i < count && !state.done && !state.halt && !state.failed; i++) {
    state.time += dt;
    model.step(state, kit, model.read(kit, state), dt);
  }
}
