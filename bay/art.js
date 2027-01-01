import {at, duck, edge, gleam, lightDefs, many, pip, rocks, sky, tower} from './scenery.js?v=batteries-20270101';
import {energyArt} from './energy-art.js?v=batteries-20270101';
import {harborArt} from './harbor-art.js?v=batteries-20270101';
import {towerArt} from './tower-art.js?v=batteries-20270101';
import {pierScene, letterScene} from './book-art.js?v=batteries-20270101';
import {models, trial} from './simulation.js?v=batteries-20270101';
import {readKit} from './controls.js?v=batteries-20270101';

const scenes = {...energyArt, ...harborArt, ...towerArt};

// Scope paint servers to each illustration, including previews behind a modal.
function svg(body, box, prefix, className) {
  const shapes = (lightDefs()+body).replaceAll('id="',`id="${prefix}-`).replaceAll('url(#',`url(#${prefix}-`);
  return `<svg class="${className}" aria-hidden="true" viewBox="${box}" preserveAspectRatio="xMidYMid meet"
    xmlns="http://www.w3.org/2000/svg">${shapes}</svg>`;
}
export function artwork(id, kind = 'stage') {
  const {scene, closeup} = scenes[id];
  return svg(scene(), kind === 'tile' ? closeup : '0 0 900 420', kind+'-'+id, 'bay-drawing');
}
export function storyArt(kind = 'opening') {
  return svg(kind === 'letter' ? letterScene() : pierScene(), '0 0 900 420', 'story-' + kind, 'bay-drawing');
}
export function pipBadge(prefix) {
  return svg(pip(0,0,1,true), '-138 -200 280 230', prefix, 'pip-badge');
}

// Cache nodes once per scene. The simulation never replaces a focused button,
// active slider or SVG tree on an animation frame.
export function painter(root, id) {
  const bits = {};
  for (const node of root.querySelectorAll('[data-bit]')) bits[node.dataset.bit] = node;
  function write(node, attribute, value) {
    if (attribute === 'textContent') {
      if (node.textContent !== String(value)) node.textContent = value;
    } else if (node.getAttribute(attribute) !== String(value)) node.setAttribute(attribute, value);
  }
  const set = (name, attribute, value) => write(bits[name],attribute,value);
  const bars = root.querySelectorAll('[data-bar]');
  const blades = root.querySelectorAll('[data-blade]');
  set.bars = level => {
    for (const bar of bars) write(bar,'fill',level > +bar.dataset.bar/5 ? '#62ffae' : '#426583');
  };
  set.blades = (width, angle) => {
    const transform = angle == null ? `scale(${width} 1)` : `rotate(${angle}) scale(${width})`;
    for (const blade of blades) write(blade,'transform',transform);
  };
  return (kit, state, readings, reduce = false) =>
    scenes[id].paint(set, kit, state, readings, reduce ? 0 : state.time, reduce);
}
export function paintPreview(root, id) {
  const model = models[id], scene = scenes[id];
  const kit = readKit(model, scene.kit);
  const state = {...trial(model), ...scene.sample};
  painter(root, id)(kit, state, model.read(kit, state), true);
}

export function cover(completed = 0, prefix = 'bay-cover') {
  const home = completed === 9;
  const lamps = many(9, i => {
    const lit = i < completed;
    return at(70+i*85, -20 + 66 * Math.sin(Math.PI*(i+1)/10), 1, `<g ${edge}>
      <path d="M0 0v11" stroke-width="3.8"/><rect x="-7" y="8" width="14" height="9" rx="3" fill="#436693"/>
      ${lit?'<circle cy="29" r="41" fill="url(#halo)" stroke="none"/>':''}
      <path d="M-6 15Q-24 36 0 41 24 36 6 15Z" fill="${lit?'#ffe258':'#afcdf1'}" stroke-width="3"/>
      <path d="M-6 29q0-3 2-6" stroke="#fff" stroke-width="3" fill="none"/></g>`);
  });
  const art = `${sky('night',{horizon:245,moon:510,town:false})}
    <path d="M-35-28Q430 119 873-28" fill="none" stroke="#152b50" stroke-width="5"/>
    ${lamps}
    <g transform="translate(112 124)">
      ${home ? '<path d="M0-5 720 16v180L0 5Z" fill="#ffdf76" opacity=".5"/>' : ''}
      ${tower(0,0,0.61,home)}
      ${rocks(0,153,0.82)}
    </g>
    <path d="M-122 247q76-22 136-15t138 0 122 4 135 0 269 0 351 8M-145 274Q62 258 204 264t232 0q156-13 427 3" fill="none" stroke="#dddfff" opacity=".22" stroke-linecap="round" stroke-width="12"/>
    <g class="pip-bob">${pip(home?604:451,333,1.28,true)}
      ${at(home?767:610,176,1.18,gleam)}${at(home?715:556,152,0.57,gleam)}
    </g>
    ${home ? many(9, i=>duck(435-i*48,344+Math.sin(i*1.54)*10,0.77, i===8)) :
       `${at(610,299,0.7,gleam)}${at(677,354,0.62,gleam)}${at(228,344,0.8,gleam)}
       <path d="M55 325h90m121 61h85m190-21h52m20 0h13" fill="none" stroke="#aecff5" stroke-width="5" stroke-linecap="round"/>`}
    ${many(3,i=>at(246+47*i,126-i*17,0.62+i*0.07,
      '<path d="M-22-9q14-4 22 9 6-15 23-12" fill="none" stroke="#f5dafe" stroke-width="6" stroke-linecap="round"/>'))}`;
  return svg(art,'0 0 813 398',prefix,'bay-cover-art');
}
