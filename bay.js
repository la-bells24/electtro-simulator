import {icon, buddy} from './icons.js?v=visibility-20261231';
import {story, chapters, chapterById} from './bay/story.js?v=visibility-20261231';
import {models, trial, advance, nextLab} from './bay/simulation.js?v=visibility-20261231';
import {readKit, startingKit} from './bay/controls.js?v=visibility-20261231';
import {artwork, storyArt, painter, paintPreview, cover} from './bay/art.js?v=visibility-20261231';
import {touchLayer} from './bay/touch.js?v=visibility-20261231';

import {flyPrize, watchPicture} from './feel.js?v=visibility-20261231';

const root = document.getElementById('bay');
const $ = selector => root.querySelector(selector);
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
let book, actions, chapter, model, kit, state, draw, touch;
let running = false, inView = true, frame = 0, last = 0, painted = 0, viewObserver = null;
const pageOf = c => chapters.indexOf(c) + 1;
const done = c => book.completed.includes(c.id);
const chapterCount = chapters.length;

function lantern(lit) {
  return `<svg class="bay-lantern" aria-hidden="true" viewBox="0 0 40 42" stroke="${lit?'#9f5010':'#406087'}" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round">
    <path d="M12 12V9a8 8 0 0 1 16 0v5" fill="none"/>
    <path d="M10 12 6 35h28l-4-23Z" fill="${lit?'#ffe36a':'#d6edff'}"/>
    <path d="M13 35q-4-7 8-18 0 5 4 7 5 6 1 11Z" stroke="none" fill="${lit?'#ff8b23':'#8baacf'}"/>
    <rect x="6" y="10" width="28" height="6" rx="3" fill="${lit?'#ffb031':'#a7c1e2'}"/>
    <rect x="4" y="33" width="32" height="6" rx="3" fill="${lit?'#ffac32':'#a7c1e2'}"/>
  </svg>`;
}
function countBadge() {
  return `<span class="bay-count">${lantern(true)} ${book.completed.length} / ${chapterCount}<span class="sr"> lanterns lit</span></span>`;
}
function hub() {
  const count = book.completed.length, next = nextLab(book.completed);
  const cta = !count ? 'data-action="bayRead" data-page="0"' : next ?
    `data-action="bayLab" data-id="${next.id}"` : `data-action="bayRead" data-page="${chapterCount+1}"`;
  const text = count === 0 ? 'Start story' : next ? 'Continue' : 'Read the ending';
  const pitch = !count ?
    'Two short flashes. One long. Pip, the little mail boat, is blinking from the fog. The lighthouse is dark. Help Sparky send a light back.' :
    next ? `You’ve lit ${count} ${count===1?'lantern':'lanterns'} on the pier. Next up, ${next.name}. ${next.task}.` :
    'Nine lanterns, nine ducklings and one last letter. It’s addressed to the light keeper. That’s you!';
  root.innerHTML = `<div class="bay-index">
    <section class="bay-hero">
      <div class="bay-hero-copy">
        <span class="bay-kicker">${icon('book',18)} Lantern Night</span>
        <h2 tabindex="-1">${story.title}</h2>
        <p>${pitch}</p>
        <div class="bay-links">
          <button class="primary" ${cta}>${icon(next?'play':'book',19)} ${text}</button>
          ${count?`<button class="bay-read" data-action="bayRead" data-page="0">${icon('book',20)} Storybook</button>`:''}
        </div>
      </div>
      <div class="bay-hero-pic">${cover(count)}</div>
    </section>
    <div class="bay-heading"><h3>Choose a lab</h3>${countBadge()}
      <button class="secondary" data-action="profiles">${actions.player} ${icon('down',17)}</button>
    </div>
    <ol class="bay-cards">
      ${chapters.map((c,i)=>`<li><button class="bay-card panel${done(c)?' solved':''}" data-action="bayLab" data-id="${c.id}">
        <span class="bay-tile">${artwork(c.id,'tile')}</span>
        <span class="bay-card-text"><strong>${i+1}. ${c.name}</strong><span>${c.task}</span></span>
        <span class="bay-mark">${done(c)?lantern(true)+'<span class="sr">Solved</span>':icon('next',20)}</span>
      </button></li>`).join('')}
    </ol>
  </div>`;
  for (const c of chapters) paintPreview($(`.bay-card[data-id="${c.id}"]`), c.id);
}

// Reading a chapter never changes the trial behind it. The pictures and the
// second half of each chapter become available in the book as the labs are won.
function showPage(page) {
  const c = chapters[page-1], last = chapterCount + 2;
  if (!Number.isInteger(page) || page < 0 || page > last) return;
  if (page > chapterCount && nextLab(book.completed)) return;
  const back = page ? `<button class="secondary" data-action="bayRead" data-page="${page-1}" aria-label="Previous page">${icon('back',18)}</button>` : '';
  const forward = label => `<button class="primary" data-action="bayRead" data-page="${page+1}">${label} ${icon('next',18)}</button>`;
  const play = target => target === chapter ?
    '<button class="primary" data-action="dismiss">Back to lab</button>' :
    `<button class="primary" data-action="bayLab" data-id="${target.id}">${target.name} ${icon('next',18)}</button>`;
  function spread(title, label, image, lines, buttons) {
    actions.modal(title, `<div class="bay-page">
      <figure>${image}</figure>
      <div class="bay-page-label">${label}</div>
      ${lines.map(line=>`<p>${line}</p>`).join('')}
      <div class="bay-book-buttons">${back}${buttons}</div>
    </div>`, 'bay-book');
  }
  if (page === 0) {
    const start = done(chapters[0]) ? forward('Next') : play(chapters[0]);
    spread(story.title,'Lantern Night',storyArt('opening'),story.opening,start);
  } else if (c) {
    const lines = done(c) ? [c.before,c.after] : [c.before];
    let buttons = play(c);
    if (done(c) && (page < chapterCount || !nextLab(book.completed))) {
      const replay = `<button class="secondary" data-action="bayLab" data-id="${c.id}">Replay lab</button>`;
      buttons = replay + forward(page===chapterCount?'Ending':'Next');
    }
    spread(c.title,'Chapter '+page+' · '+c.name,artwork(c.id,'book'),lines,buttons);
    paintPreview(document.querySelector('dialog .bay-page'),c.id);
  } else if (page === last) {
    spread('To the light keeper','A message from the ducklings',storyArt('letter'),story.letter,
      `<button data-action="bay" class="primary">All labs ${icon('check',18)}</button>`);
  } else {
    spread('A letter for you','All nine lanterns lit',cover(chapterCount,'book-cover'),story.ending,forward('Open letter'));
  }
}

function control(field) {
  const {id,label,values,names,unit,min,max,step} = field;
  const info = `<button class="bay-field-title" data-action="bayFact" data-field="${id}" title="About ${label}">${label} ${icon('info',16)}</button>`;
  const buttons = values ? `<div class="choices">
    ${values.map((v,i)=>`<button data-action="bayChoice" data-field="${id}" data-value="${v}">${names[i]}</button>`).join('')}
  </div>` : `<div class="bay-slider">
    <button data-action="bayAdjust" data-field="${id}" data-dir="-1" aria-label="Decrease ${label}">${icon('minus',16)}</button>
    <input type="range" class="range" id="bay-${id}" aria-label="${label}" data-bay-field="${id}" min="${min}" max="${max}" step="${step}" value="${kit[id]}">
    <button data-action="bayAdjust" data-field="${id}" data-dir="1" aria-label="Increase ${label}">${icon('plus',16)}</button>
  </div>`;
  return `<div class="bay-control" role="group" aria-label="${label}">
    <div class="bay-field-label">${info}${values?'':`<output for="bay-${id}">${kit[id]}${unit}</output>`}</div>
    ${buttons}
  </div>`;
}

function signalButtons() {
  return `<div class="bay-control bay-signal" role="group" aria-label="Signal">
    <div class="bay-field-label"><span>Signal</span><span id="bay-pattern" role="img"></span></div>
    <div class="choices">${['Short','Long','Clear'].map(word=>`<button data-action="baySignal" data-signal="${word.toLowerCase()}">${word}</button>`).join('')}</div>
  </div>`;
}
function lab() {
  const page = pageOf(chapter);
  model = models[chapter.id];
  kit = readKit(model,book.settings[chapter.id]);
  state = trial(model);
  root.innerHTML = `<article class="bay-lab opening" data-lab="${chapter.id}">
    <div class="bay-heading">
      <button data-action="bay" class="bay-back">${icon('back',18)} All labs</button>
      <h2 tabindex="-1"><span>${page}. </span>${chapter.name}</h2>
      <div id="bay-badge">${countBadge()}</div>
      <button class="secondary" data-action="bayRead" data-page="${page}" aria-label="Read this chapter">${icon('book',21)} <span>Storybook</span></button>
    </div>
    <aside class="bay-kit panel" aria-label="Machine settings">
      <div class="bay-story-line"><h3>${chapter.title}</h3><p>${chapter.before}</p></div>
      ${model.controls.slice(0,3).map(control).join('')}
      <div class="bay-kit-footer">
        <button class="secondary" data-action="bayReset">${icon('reset',18)} Reset</button>
        <button class="secondary" data-action="bayLearn">${icon('info',18)} How it works</button>
      </div>
    </aside>
    <div class="bay-main">
      <section class="bay-stage panel" aria-label="${chapter.name} simulator">
        <div class="bay-target">
          <div><strong>${chapter.task}</strong><p>${model.goal}</p></div>
          <div class="bay-progress">
            <div><span id="bay-label"></span><b id="bay-value"></b></div>
            <progress max="1" value="0" aria-label="Lab progress"></progress>
          </div>
        </div>
        <div class="bay-window">${artwork(chapter.id)}
          ${chapter.id==='drone'?'<span class="bay-hover-note"></span>':''}
        </div>
        <div class="bay-play">
          ${model.flashes?signalButtons():control(model.controls[3])}
          <button class="primary" data-action="bayRun"></button>
        </div>
      </section>
      <button class="bay-meters panel" data-action="bayLearn">
        ${model.meters.map((label,i)=>`<span><i>${icon(['energy','current','bolt'][i],26)}</i><span>${label}<strong></strong></span></span>`).join('')}
      </button>
      <div class="bay-guide" role="status" aria-atomic="true"></div>
    </div>
  </article>`;
  draw = painter($('.bay-window'),chapter.id);
  viewObserver = watchPicture($('.bay-window'), visible => {
    inView = visible;
    if (!running) return;
    if (visible) {
      last = performance.now();
      frame = requestAnimationFrame(update);
    } else {
      cancelAnimationFrame(frame);
      actions.silence();
    }
  });
  touch = touchLayer($('.bay-window'),{
    id: chapter.id, controls: model.controls,
    kit: () => kit, state: () => state, running: () => running,
    open: () => !state.done && !state.failed,
    still: () => reduce.matches,
    start: () => { if (!running) run(false); },
    stop: stopBay, change, paint,
    click: () => actions.effect('click'),
    flash(type) {
      const lock = !running || !model.read(kit,state).visible || state.sent.length+state.queue.length >= 3;
      if (!lock) model.flash(state,type);
    }
  });
  refreshControls();
  paint();
}

function refreshControls() {
  for (const button of root.querySelectorAll('[data-action="bayChoice"]')) {
    const {field,value} = button.dataset;
    button.setAttribute('aria-pressed', String(kit[field]) === value);
  }
  for (const field of model.controls) {
    if (field.values) continue;
    const input = $('#bay-'+field.id);
    const value = kit[field.id], text = value + field.unit;
    if (Number(input.value) !== value) input.value = value;
    input.setAttribute('aria-valuetext', text);
    $(`output[for="bay-${field.id}"]`).textContent = text;
    $(`[data-field="${field.id}"][data-dir="-1"]`).disabled = value === field.min;
    $(`[data-field="${field.id}"][data-dir="1"]`).disabled = value === field.max;
  }
}

function controlsStatus() {
  if (!running) actions.silence();
  const run = $('[data-action=bayRun]');
  const label = running ? 'Pause' : state.done ? 'Try again' : state.failed ? 'Recharge' : state.time ? 'Resume' : model.go;
  run.innerHTML = icon(running?'pause':state.done||state.failed?'reset':'play',18) + label;
  run.classList.toggle('stop',running);
  $('.bay-lab').dataset.status = running?'running':state.done?'done':state.failed?'empty':state.time?'paused':'ready';
}

function showGuide(panel) {
  const guide = $('.bay-guide');
  const message = state.done ? chapter.after : state.failed || state.halt || panel.tip;
  if (guide.dataset.message === message) return;
  guide.dataset.message = message;
  const next = chapters.slice(pageOf(chapter)).find(c=>!done(c)) || nextLab(book.completed);
  const button = !state.done ? '<button class="secondary" data-action="bayHint">Hint</button>' :
    next ? `<button class="primary" data-action="bayLab" data-id="${next.id}">Next lab ${icon('next',17)}</button>` :
    `<button class="primary" data-action="bayRead" data-page="${chapterCount+1}">Ending ${icon('book',18)}</button>`;
  const title = state.done?'Lantern lit!':state.failed?'Try a fresh pack':state.halt?'Easy on the dock!':'Sparky’s tip';
  guide.innerHTML = buddy(state.done?'win':state.failed||state.halt?'sad':'happy') +
    `<div class="bubble task ${state.done?'success':state.halt||state.failed?'warning':''}">
      <div class="bay-intro"><strong>${chapter.title}</strong><p>${chapter.before}</p></div>
      <div class="bay-feedback"><strong>${state.done?lantern(true):''}${title}</strong><p>${message}</p></div>${button}
    </div>`;
}

function showSignal(readings) {
  const sent = [...state.sent, ...state.queue];
  const pattern = $('#bay-pattern');
  const key = state.sent.length + ':' + sent.join();
  if (pattern.dataset.key !== key) {
    pattern.dataset.key = key;
    pattern.setAttribute('aria-label',sent.length?'Signal: '+sent.join(', '):'No flashes sent');
    pattern.innerHTML = [0,1,2].map(i=>`<i class="${sent[i]||'blank'}${i<state.sent.length?' seen':''}"></i>`).join('');
  }
  const lock = !running || !readings.visible || sent.length >= 3;
  for (const button of root.querySelectorAll('[data-signal]')) {
    const disabled = button.dataset.signal==='clear' ? state.done || !sent.length : lock;
    if (button.disabled !== disabled) button.disabled = disabled;
  }
}

function setText(node, text) {
  if (node.textContent !== text) node.textContent = text;
}
function paint() {
  const readings = model.read(kit,state);
  if (inView && running && chapter.id==='radio') {
    const hiss = readings.clipped ? 1 : Math.min(1,readings.noise/(readings.signal+0.01));
    const t = state.lock;
    actions.signal(hiss,readings.clear && (t<0.42 || (t>=0.68 && t<1.1) || (t>=1.36 && t<2.51)));
  }
  if (inView && running && model.flashes) actions.signal(null,state.remaining>0 || state.held);
  const panel = model.panel(state,kit,readings);
  if (model.flashes && !running && readings.visible) {
    panel.tip = state.time ? 'Tap Resume to send your flashes.' : 'The beam is on target! Tap Power on to send your flashes.';
  }
  draw(touch.seen(),state,readings,reduce.matches);
  touch.place();
  setText($('#bay-label'),panel.label);
  setText($('#bay-value'),panel.value);
  const progress = $('progress');
  if (progress.value !== panel.progress) progress.value = panel.progress;
  root.querySelectorAll('.bay-meters strong').forEach((el,i)=>setText(el,panel.stats[i]));
  if (model.flashes) showSignal(readings);
  if (chapter.id === 'drone') setText($('.bay-hover-note'),panel.note);
  showGuide(panel);
}

function update(time) {
  if (!running || !inView) return;
  const dt = Math.max(0, Math.min(0.1,(time-last)/1000));
  last = time;
  touch.steer();
  advance(model,kit,state,dt);
  if (state.done || state.failed || state.halt) {
    running = false;
    touch.cancel();
    if (state.done) {
      if (!done(chapter)) {
        book.completed.push(chapter.id);
        actions.save();
      }
      $('#bay-badge').innerHTML = countBadge();
      actions.effect('won');
    }
    controlsStatus();
    paint();
    $('.bay-guide').scrollIntoView({block:'nearest',behavior:'instant'});
    if (state.done) flyPrize(lantern(true),$('.bay-window'),$('#bay-badge'));
    return;
  }
  if (time - painted >= (reduce.matches ? 125 : 1000/60 - 1)) {
    paint();
    painted = time;
  }
  frame = requestAnimationFrame(update);
}

export function stopBay() {
  if (!running) return;
  running = false;
  touch.cancel();
  cancelAnimationFrame(frame);
  controlsStatus();
  paint();
}

function retry() {
  state = trial(model);
  kit = startingKit(model,kit);
  refreshControls();
}

function run(scroll = true) {
  if (running) { stopBay(); return; }
  $('.bay-lab').classList.remove('opening');
  if (state.done || state.failed) retry();
  state.halt = '';
  running = true;
  last = performance.now();
  painted = 0;
  controlsStatus();
  paint();
  if (inView) frame = requestAnimationFrame(update);
  if (!scroll) return; // Never move the picture under a finger.
  // On short phones, keep the picture and lever in view after fitting parts.
  const main = $('.bay-main');
  const target = main.offsetHeight <= innerHeight ? main : $('.bay-stage');
  target.scrollIntoView({block:'nearest',behavior:'instant'});
}

function change(field, value) {
  $('.bay-lab').classList.remove('opening');
  if (kit[field] === value) return;
  if (state.done || state.failed) retry();
  kit = readKit(model,{...kit,[field]:value});
  book.settings[chapter.id] = startingKit(model,kit);
  model.adjust?.(state,field);
  // Changing the signal while paused also breaks a lock or a flash.
  if (chapter.id==='radio' || model.flashes) model.step(state,kit,model.read(kit,state),0);
  if (state.halt && kit.throttle !== 'full') state.halt = '';
  refreshControls();
  controlsStatus();
  paint();
  actions.save();
}
function explain(title, copy, show = '') {
  actions.modal(title, `<div class="explain">${buddy()}<p>${copy}</p></div>
    <button class="primary wide" data-action="dismiss" data-show="${show}">Got it</button>`);
}
function learn() {
  actions.modal(chapter.name, `<div class="explain">${buddy()}<p>${model.lesson}</p></div>
    <ul class="steps">${model.controls.map(c=>`<li>${icon('info')}<span><b>${c.label}.</b> ${c.fact}</span></li>`).join('')}</ul>
    <p class="safety">These are pretend machines. Play on the screen. Ask a grown-up for help with real electricity.</p>
    <button class="primary wide" data-action="dismiss">Back to lab</button>`);
}

export function buildBay(progress, api, id) {
  viewObserver?.disconnect();
  viewObserver = null;
  inView = true;
  stopBay();
  actions = api;
  book = progress;
  chapter = chapterById(id);
  if (chapter) {
    lab();
    controlsStatus();
  } else {
    model = state = draw = kit = touch = null;
    hub();
    viewObserver = watchPicture($('.bay-hero-pic'));
  }
  $('h2').focus({preventScroll:true});
}

export function handleBay(button) {
  const {action, field, value, dir, signal, page} = button.dataset;
  if (action === 'bayRead') { showPage(Number(page)); return; }
  if (!chapter) return;
  const control = model.controls.find(c=>c.id===field);
  switch (action) {
    case 'bayRun': run(); break;
    case 'bayReset':
      stopBay();
      $('.bay-lab').classList.add('opening');
      kit = readKit(model);
      state = trial(model);
      book.settings[chapter.id] = kit;
      actions.save();
      refreshControls();
      controlsStatus();
      paint();
      break;
    case 'bayChoice':
      change(field,control.values.find(v=>String(v)===value));
      actions.effect('click');
      break;
    case 'bayAdjust':
      change(field,kit[field]+Number(dir)*control.step);
      actions.effect('click');
      break;
    case 'baySignal':
      model.signal(state,signal);
      paint();
      actions.effect('click');
      break;
    case 'bayHint': explain(chapter.task,model.hint,'grips'); break;
    case 'bayLearn': learn(); break;
    case 'bayFact': explain(control.label,control.fact); break;
  }
}
root.addEventListener('input', e => {
  if (e.target.dataset.bayField && !root.hidden) change(e.target.dataset.bayField,Number(e.target.value));
});
