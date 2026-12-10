'use strict';

/* ───────── Puente con Electron (con respaldo para probar en navegador) ───────── */
const bridge = window.api || {
  load: async () => { try { return JSON.parse(localStorage.getItem('rincon')); } catch { return null; } },
  save: (d) => { try { localStorage.setItem('rincon', JSON.stringify(d)); } catch {} },
  minimize() {}, close() { window.close(); },
  setPin: async (v) => v, getPrefs: async () => ({ pin: false, autostart: false }), setAutostart: async (v) => v,
};

/* ───────── Utilidades ───────── */
const $ = (s, r = document) => r.querySelector(s);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
const PALETTE = ['#e9a47a', '#e48f8f', '#d79ec0', '#b7a7dc', '#9fb6e0', '#86c3c6', '#93c2a4', '#e3c16f'];
const SVG = {
  check: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  chev: '<svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  x: '<svg viewBox="0 0 24 24"><path d="M7 7l10 10M17 7 7 17"/></svg>',
  trash: '<svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/></svg>',
};
const icon = (name) => { const t = document.createElement('template'); t.innerHTML = SVG[name]; return t.content.firstChild; };

function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null) continue;
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v);
  }
  for (const k of kids.flat()) if (k != null) el.append(k);
  return el;
}

const PRAISE = ['¡Bien hecho! ✨', '¡Una menos! 🌿', '¡Así se hace! 🍂', 'Paso a paso 🐢', '¡Genial! ☕', 'Sigue así 🌙', '¡Tachada! 📚'];
const rand = (a) => a[Math.floor(Math.random() * a.length)];

/* ───────── Estado ───────── */
const DEFAULT_SETTINGS = { focus: 25, short: 5, long: 15, theme: 'night', sound: true, lastSubject: null };
let state;
let tab = 'todo';
const fresh = new Set();          // tareas recién creadas (animación de entrada)
const prevPct = new Map();        // progreso previo de cada asignatura (para animar la barra)
let saveTimer;

function save() { clearTimeout(saveTimer); saveTimer = setTimeout(() => bridge.save(state), 250); }
function flush() { clearTimeout(saveTimer); bridge.save(state); }

function seed() {
  const g = { id: uid(), name: 'General', color: PALETTE[0], collapsed: false };
  const now = Date.now();
  return {
    subjects: [g],
    tasks: [
      { id: uid(), text: 'Crea una asignatura con «＋ Asignatura»', subjectId: g.id, done: false, createdAt: now },
      { id: uid(), text: 'Doble clic sobre una tarea para editarla', subjectId: g.id, done: false, createdAt: now + 1 },
      { id: uid(), text: 'Marca esta tarea como hecha ✓', subjectId: g.id, done: false, createdAt: now + 2 },
    ],
    settings: { ...DEFAULT_SETTINGS },
    stats: { date: today(), pomos: 0, doneToday: 0 },
  };
}

function rollDay() {
  if (state.stats.date !== today()) state.stats = { date: today(), pomos: 0, doneToday: 0 };
}

/* ───────── Render de la lista ───────── */
function render({ animate = false, dir = '' } = {}) {
  rollDay();
  const list = $('#list');
  list.replaceChildren();
  list.className = 'list' + (animate ? ' anim-in' + (dir ? ' from-' + dir : '') : '');
  if (animate) setTimeout(() => list.classList.remove('anim-in', 'from-left', 'from-right'), 700);

  const isDone = tab === 'done';
  const todoN = state.tasks.filter((t) => !t.done).length;
  $('#count-todo').textContent = todoN;
  $('#count-done').textContent = state.tasks.length - todoN;

  let shown = 0;
  state.subjects.forEach((s, i) => {
    const all = state.tasks.filter((t) => t.subjectId === s.id);
    const items = all.filter((t) => t.done === isDone);
    if (isDone && !items.length) return;
    shown++;
    const g = groupEl(s, items, all);
    if (animate) g.style.animationDelay = i * 55 + 'ms';
    list.append(g);
  });

  if (!shown) {
    list.append(isDone
      ? h('div', { class: 'empty' }, h('span', { class: 'big', text: '🌱' }), h('p', { text: 'Aún no hay nada hecho' }), h('small', { text: 'Cada tarea tachada aparecerá aquí' }))
      : h('div', { class: 'empty' }, h('span', { class: 'big', text: '📚' }), h('p', { text: 'Todo despejado' }), h('small', { text: 'Crea una asignatura para empezar' })));
  } else if (isDone) {
    list.append(h('button', { class: 'clear-done', text: 'Vaciar tareas hechas', onclick: clearDone }));
  }

  fillSubjectSelect();
  renderStats();
}

function groupEl(s, items, all) {
  const doneCount = all.filter((t) => t.done).length;
  const pct = all.length ? Math.round((doneCount / all.length) * 100) : 0;
  const g = h('section', { class: 'group' + (s.collapsed ? ' collapsed' : ''), 'data-id': s.id });
  g.style.setProperty('--c', s.color);

  const name = h('span', { class: 'gname', text: s.name, title: 'Doble clic para renombrar' });
  name.addEventListener('dblclick', () => editInline(name, (v) => { s.name = v; save(); fillSubjectSelect(); }));

  const head = h('header', { class: 'ghead' },
    h('button', { class: 'chev', title: 'Plegar / desplegar', onclick: () => { s.collapsed = !s.collapsed; g.classList.toggle('collapsed', s.collapsed); save(); } }, icon('chev')),
    h('button', { class: 'dot', title: 'Cambiar color', onclick: () => cycleColor(s, g) }),
    name,
    h('span', { class: 'gcount', text: `${doneCount}/${all.length}` }),
    tab === 'todo' ? h('button', { class: 'icon', title: 'Añadir tarea aquí', onclick: () => openInlineAdd(s.id) }, icon('plus')) : null,
    h('button', { class: 'icon danger', title: 'Eliminar asignatura', onclick: () => deleteSubject(s, g) }, icon('trash')),
  );

  const fill = h('i');
  const from = prevPct.has(s.id) ? prevPct.get(s.id) : 0;
  fill.style.width = from + '%';
  requestAnimationFrame(() => requestAnimationFrame(() => { fill.style.width = pct + '%'; }));
  prevPct.set(s.id, pct);

  const sorted = [...items].sort((a, b) => (tab === 'done' ? (b.doneAt || 0) - (a.doneAt || 0) : a.createdAt - b.createdAt));
  const inner = h('div', { class: 'ginner' }, sorted.map((t) => taskEl(t, s)));
  if (!items.length) inner.append(h('div', { class: 'gempty', text: all.length ? '¡Todo hecho por aquí! 🎉' : 'Sin tareas todavía' }));

  g.append(head, h('div', { class: 'gbar' }, fill), h('div', { class: 'gbody' }, inner));
  return g;
}

function taskEl(t, s) {
  const el = h('div', { class: 'task' + (t.done ? ' is-done' : '') + (fresh.has(t.id) ? ' enter' : ''), 'data-id': t.id });
  fresh.delete(t.id);
  const check = h('button', { class: 'check', title: t.done ? 'Devolver a pendientes' : 'Marcar como hecha' }, icon('check'));
  check.addEventListener('click', () => toggleTask(t, el, check, s));
  const text = h('span', { class: 'ttext', text: t.text });
  text.addEventListener('dblclick', () => editInline(text, (v) => { t.text = v; save(); }));
  el.append(check, text);
  if (t.done && t.doneAt) el.append(h('span', { class: 'tmeta', text: relTime(t.doneAt) }));
  el.append(h('button', { class: 'icon del', title: 'Eliminar', onclick: () => removeTask(t, el) }, icon('x')));
  return el;
}

function relTime(ts) {
  const m = Math.round((Date.now() - ts) / 60000);
  if (m < 1) return 'ahora';
  if (m < 60) return `hace ${m} min`;
  const hh = Math.round(m / 60);
  if (hh < 24) return `hace ${hh} h`;
  const d = Math.round(hh / 24);
  return d === 1 ? 'ayer' : `hace ${d} días`;
}

/* ───────── Acciones ───────── */
function collapseOut(el) {
  return new Promise((r) => {
    el.style.height = el.offsetHeight + 'px';
    void el.offsetHeight;
    el.classList.add('leaving');
    setTimeout(r, 320);
  });
}

async function toggleTask(t, el, check, s) {
  if (el.dataset.busy) return;
  el.dataset.busy = '1';
  if (!t.done) {
    el.classList.add('checking');
    burst(check);
    await wait(560);
  } else {
    el.classList.add('unchecking');
    await wait(220);
  }
  await collapseOut(el);
  t.done = !t.done;
  t.doneAt = t.done ? Date.now() : null;
  if (t.done) {
    rollDay();
    state.stats.doneToday++;
    const rest = state.tasks.filter((x) => x.subjectId === s.id && !x.done).length;
    if (rest === 0) { toast(`¡Terminaste «${s.name}»! 🎉`); confetti(); }
    else toast(rand(PRAISE));
  } else {
    state.stats.doneToday = Math.max(0, state.stats.doneToday - 1);
  }
  save();
  render();
  bump(t.done ? '#count-done' : '#count-todo');
}

function burst(anchor) {
  for (let i = 0; i < 10; i++) {
    const a = (Math.PI * 2 * i) / 10 + Math.random() * 0.4;
    const d = 16 + Math.random() * 12;
    const p = h('span', { class: 'spark' });
    p.style.setProperty('--dx', Math.cos(a) * d + 'px');
    p.style.setProperty('--dy', Math.sin(a) * d + 'px');
    anchor.append(p);
    setTimeout(() => p.remove(), 700);
  }
}

function confetti() {
  const app = $('#app');
  for (let i = 0; i < 46; i++) {
    const c = h('span', { class: 'confetti' });
    c.style.left = Math.random() * 100 + '%';
    c.style.background = rand(PALETTE);
    c.style.setProperty('--dx', (Math.random() - 0.5) * 160 + 'px');
    c.style.setProperty('--r', (Math.random() - 0.5) * 900 + 'deg');
    c.style.setProperty('--t', 1.6 + Math.random() * 1.4 + 's');
    c.style.animationDelay = Math.random() * 0.4 + 's';
    app.append(c);
    setTimeout(() => c.remove(), 3600);
  }
}

function bump(sel) {
  const b = $(sel);
  b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump');
}

function snapshot() { return JSON.stringify({ subjects: state.subjects, tasks: state.tasks }); }
function undoable(msg, snap) {
  toast(msg, { action: 'Deshacer', onAction: () => {
    const s = JSON.parse(snap);
    state.subjects = s.subjects; state.tasks = s.tasks;
    save(); render();
  } });
}

async function removeTask(t, el) {
  const snap = snapshot();
  await collapseOut(el);
  state.tasks = state.tasks.filter((x) => x.id !== t.id);
  save(); render();
  undoable('Tarea eliminada', snap);
}

async function deleteSubject(s, g) {
  const snap = snapshot();
  const n = state.tasks.filter((t) => t.subjectId === s.id).length;
  g.classList.add('leaving');
  await wait(300);
  state.subjects = state.subjects.filter((x) => x.id !== s.id);
  state.tasks = state.tasks.filter((t) => t.subjectId !== s.id);
  save(); render();
  undoable(`«${s.name}» eliminada${n ? ` (${n} tareas)` : ''}`, snap);
}

function clearDone() {
  const snap = snapshot();
  const n = state.tasks.filter((t) => t.done).length;
  state.tasks = state.tasks.filter((t) => !t.done);
  save(); render({ animate: true });
  undoable(`${n} tareas archivadas`, snap);
}

function cycleColor(s, g) {
  s.color = PALETTE[(PALETTE.indexOf(s.color) + 1) % PALETTE.length];
  g.style.setProperty('--c', s.color);
  save(); fillSubjectSelect();
}

function addTask(text, subjectId) {
  text = text.trim();
  if (!text) return false;
  if (!state.subjects.length) {
    state.subjects.push({ id: uid(), name: 'General', color: PALETTE[0], collapsed: false });
  }
  if (!state.subjects.some((s) => s.id === subjectId)) subjectId = state.subjects[0].id;
  const t = { id: uid(), text, subjectId, done: false, createdAt: Date.now() };
  state.tasks.push(t);
  fresh.add(t.id);
  const s = state.subjects.find((x) => x.id === subjectId);
  s.collapsed = false;
  state.settings.lastSubject = subjectId;
  save();
  if (tab !== 'todo') switchTab('todo'); else render();
  requestAnimationFrame(() => $(`.task[data-id="${t.id}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
  return true;
}

function openInlineAdd(subjectId) {
  const g = $(`.group[data-id="${subjectId}"]`);
  if (!g) return;
  const s = state.subjects.find((x) => x.id === subjectId);
  if (s.collapsed) { s.collapsed = false; g.classList.remove('collapsed'); save(); }
  let row = $('.inline-add', g);
  if (!row) {
    const input = h('input', { placeholder: 'Nueva tarea y Enter…', maxlength: '200' });
    row = h('div', { class: 'inline-add' }, input);
    $('.gempty', g)?.remove();
    $('.ginner', g).append(row);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && input.value.trim()) {
        addTask(input.value, subjectId);
        openInlineAdd(subjectId); // re-abrir tras el render para seguir añadiendo
      } else if (e.key === 'Escape') { row.remove(); }
    });
    input.addEventListener('blur', () => setTimeout(() => { if (!input.value.trim()) row.remove(); }, 120));
  }
  const inp = $('input', row);
  inp.focus();
  row.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

function editInline(el, onSave) {
  if (el.isContentEditable) return;
  const original = el.textContent;
  el.contentEditable = 'plaintext-only';
  el.focus();
  const range = document.createRange(); range.selectNodeContents(el);
  const sel = getSelection(); sel.removeAllRanges(); sel.addRange(range);
  const finish = (commit) => {
    el.removeEventListener('keydown', onKey);
    el.removeEventListener('blur', onBlur);
    el.contentEditable = 'false';
    const v = el.textContent.replace(/\s+/g, ' ').trim();
    if (commit && v && v !== original) onSave(v.slice(0, 200));
    else el.textContent = original;
  };
  const onKey = (e) => {
    if (e.key === 'Enter') { e.preventDefault(); el.blur(); }
    else if (e.key === 'Escape') { el.textContent = original; finish(false); }
  };
  const onBlur = () => finish(true);
  el.addEventListener('keydown', onKey);
  el.addEventListener('blur', onBlur);
}

function fillSubjectSelect() {
  const sel = $('#new-subject');
  const cur = state.settings.lastSubject;
  sel.replaceChildren(...state.subjects.map((s) => h('option', { value: s.id, text: s.name })));
  if (!state.subjects.length) sel.append(h('option', { value: '', text: 'General' }));
  sel.value = state.subjects.some((s) => s.id === cur) ? cur : (state.subjects[0]?.id || '');
  const s = state.subjects.find((x) => x.id === sel.value);
  $('#sp-dot').style.background = s ? s.color : PALETTE[0];
}

function switchTab(next) {
  if (next === tab) return;
  tab = next;
  $('#tabs').dataset.tab = tab;
  document.querySelectorAll('.tab').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
  render({ animate: true, dir: tab === 'done' ? 'right' : 'left' });
}

/* ───────── Toasts ───────── */
function toast(msg, { action, onAction, ms = 3200 } = {}) {
  const box = $('#toasts');
  while (box.children.length > 2) box.firstChild.remove();
  const t = h('div', { class: 'toast' }, h('span', { text: msg }));
  const close = () => { if (!t.isConnected) return; t.classList.add('out'); setTimeout(() => t.remove(), 350); };
  if (action) t.append(h('button', { text: action, onclick: () => { onAction(); close(); } }));
  box.append(t);
  setTimeout(close, action ? 5000 : ms);
}

/* ───────── Nueva asignatura (popover) ───────── */
let chosenColor = PALETTE[0];
function openSubjectPop() {
  const used = new Set(state.subjects.map((s) => s.color));
  chosenColor = PALETTE.find((c) => !used.has(c)) || rand(PALETTE);
  const sw = $('#swatches');
  sw.replaceChildren(...PALETTE.map((c) => {
    const b = h('button', { class: c === chosenColor ? 'on' : '', title: c });
    b.style.setProperty('--sw', c);
    b.addEventListener('click', () => { chosenColor = c; sw.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); });
    return b;
  }));
  $('#subject-name').value = '';
  $('#subject-pop').classList.add('open');
  setTimeout(() => $('#subject-name').focus(), 60);
}
function closeSubjectPop() { $('#subject-pop').classList.remove('open'); }
function createSubject() {
  const input = $('#subject-name');
  const name = input.value.replace(/\s+/g, ' ').trim();
  if (!name) { input.classList.remove('shake'); void input.offsetWidth; input.classList.add('shake'); return; }
  const s = { id: uid(), name: name.slice(0, 40), color: chosenColor, collapsed: false };
  state.subjects.push(s);
  state.settings.lastSubject = s.id;
  save(); closeSubjectPop();
  if (tab !== 'todo') switchTab('todo'); else render();
  const g = $(`.group[data-id="${s.id}"]`);
  if (g) { g.style.animation = 'taskIn .5s var(--spring) both'; g.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
  toast(`Asignatura «${s.name}» creada 📒`);
  setTimeout(() => openInlineAdd(s.id), 350);
}

/* ───────── Temporizador Pomodoro ───────── */
const CIRC = 2 * Math.PI * 52;
const MODE_LABEL = { focus: 'a concentrarse', short: 'respira un poco', long: 'descanso largo' };
const T = { mode: 'focus', total: 0, remaining: 0, running: false, endAt: 0, iv: null };

function setMode(m) {
  stopTimer();
  T.mode = m;
  T.total = T.remaining = state.settings[m] * 60;
  $('#app').dataset.mode = m;
  document.querySelectorAll('#modes button').forEach((b) => b.classList.toggle('on', b.dataset.mode === m));
  $('#mode-label').textContent = MODE_LABEL[m];
  drawTimer();
}
function startTimer() {
  if (T.remaining <= 0) T.remaining = T.total;
  T.endAt = Date.now() + T.remaining * 1000;
  T.running = true;
  clearInterval(T.iv);
  T.iv = setInterval(tick, 250);
  $('#app').classList.add('running');
  ensureAudio();
}
function stopTimer() {
  T.running = false;
  clearInterval(T.iv);
  $('#app').classList.remove('running');
}
function tick() {
  const r = Math.max(0, Math.ceil((T.endAt - Date.now()) / 1000));
  if (r !== T.remaining) { T.remaining = r; drawTimer(); }
  if (r === 0) finishTimer();
}
function finishTimer() {
  stopTimer();
  if (state.settings.sound) chime();
  const dial = $('#dial');
  dial.classList.remove('ping'); void dial.offsetWidth; dial.classList.add('ping');
  let next;
  if (T.mode === 'focus') {
    rollDay();
    state.stats.pomos++;
    save();
    next = state.stats.pomos % 4 === 0 ? 'long' : 'short';
    notify('¡Pomodoro completado! 🍅', next === 'long' ? 'Te has ganado un descanso largo ☕' : 'Tómate un respiro de unos minutos 🌿');
    toast('¡Pomodoro completado! 🍅');
    confetti();
  } else {
    next = 'focus';
    notify('Se acabó el descanso', 'A por la siguiente sesión 📚');
    toast('A por la siguiente 📚');
  }
  setMode(next);
  renderStats();
}
function drawTimer() {
  const m = Math.floor(T.remaining / 60), s = T.remaining % 60;
  const txt = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  $('#time').textContent = txt;
  $('#ring').style.strokeDashoffset = CIRC * (1 - (T.total ? T.remaining / T.total : 0));
  document.title = T.running ? `${txt} · Rincón de estudio` : 'Rincón de estudio';
}
function renderStats() {
  const p = state.stats.pomos;
  const filled = p === 0 ? 0 : (p % 4 || 4);
  document.querySelectorAll('#pdots i').forEach((d, i) => d.classList.toggle('on', i < filled));
  $('#stat-pomos').textContent = p;
  $('#stat-done').textContent = state.stats.doneToday;
}
function notify(title, body) {
  try { if (document.hidden || !document.hasFocus()) new Notification(title, { body, silent: true }); } catch {}
}

let actx;
function ensureAudio() {
  try { actx = actx || new AudioContext(); if (actx.state === 'suspended') actx.resume(); } catch {}
}
function chime() {
  ensureAudio();
  if (!actx) return;
  const notes = [659.25, 783.99, 1046.5, 1318.5];
  notes.forEach((f, i) => {
    const t0 = actx.currentTime + i * 0.18;
    const o = actx.createOscillator(), g = actx.createGain();
    o.type = 'sine'; o.frequency.value = f;
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(0.16, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0008, t0 + 1.4);
    o.connect(g).connect(actx.destination);
    o.start(t0); o.stop(t0 + 1.5);
  });
}

/* ───────── Ajustes y ventana ───────── */
const THEMES = [
  { id: 'night',    name: 'Café',       p: ['#2d231e', '#1d1714', '#e9a47a', '#f4e8db'] },
  { id: 'day',      name: 'Latte',      p: ['#fdf6ee', '#f3e4d4', '#d8805a', '#4b372b'] },
  { id: 'forest',   name: 'Bosque',     p: ['#233026', '#141c17', '#9fcf8c', '#e7efe3'] },
  { id: 'ocean',    name: 'Océano',     p: ['#1d2738', '#101722', '#7fb6e8', '#e4ecf7'] },
  { id: 'lavender', name: 'Lavanda',    p: ['#2c2440', '#191424', '#c6a8f2', '#eee7fa'] },
  { id: 'sunset',   name: 'Atardecer',  p: ['#382220', '#1f1316', '#f3a35c', '#f8e6dc'] },
  { id: 'midnight', name: 'Medianoche', p: ['#1b1b26', '#0c0c12', '#e5c27a', '#ecebf3'] },
  { id: 'sakura',   name: 'Sakura',     p: ['#fff3f5', '#f7dfe5', '#e07a98', '#5a3a45'] },
  { id: 'matcha',   name: 'Matcha',     p: ['#f6f8ec', '#e4ebd3', '#7ea35a', '#3b4731'] },
];

function buildThemeGrid() {
  $('#theme-grid').replaceChildren(...THEMES.map((t) => {
    const pv = h('span', { class: 'pv' });
    ['--p1', '--p2', '--pa', '--pt'].forEach((k, i) => pv.style.setProperty(k, t.p[i]));
    const b = h('button', { class: 'theme-card', 'data-theme': t.id, title: t.name }, pv, h('span', { text: t.name }), h('span', { class: 'tick' }, icon('check')));
    b.addEventListener('click', () => setTheme(t.id));
    return b;
  }));
}

function setTheme(id) {
  if (id === state.settings.theme) return;
  // Fundido suave: capa con el fondo anterior que se desvanece sobre el nuevo
  const cur = THEMES.find((t) => t.id === state.settings.theme) || THEMES[0];
  const fade = $('#fade-bg');
  fade.classList.remove('go');
  fade.style.background = `linear-gradient(165deg, ${cur.p[0]}, ${cur.p[1]})`;
  fade.style.opacity = '1';
  void fade.offsetWidth;
  state.settings.theme = id;
  applyTheme();
  save();
  requestAnimationFrame(() => { fade.classList.add('go'); fade.style.opacity = '0'; });
}

function applyTheme() {
  if (!THEMES.some((t) => t.id === state.settings.theme)) state.settings.theme = 'night';
  $('#app').dataset.theme = state.settings.theme;
  document.querySelectorAll('.theme-card').forEach((b) => b.classList.toggle('on', b.dataset.theme === state.settings.theme));
}

function togglePanel(which) {
  for (const k of ['themes', 'settings']) {
    const open = k === which && !$('#' + k).classList.contains('open');
    $('#' + k).classList.toggle('open', open);
    $('#btn-' + k).classList.toggle('on', open);
  }
}
async function setPin(v) {
  const on = await bridge.setPin(v);
  $('#btn-pin').classList.toggle('on', on);
  $('#opt-pin').checked = on;
  return on;
}

function bindUI() {
  // Ventana
  $('#btn-min').onclick = () => bridge.minimize();
  $('#btn-close').onclick = () => { flush(); bridge.close(); };
  $('#btn-pin').onclick = async () => {
    const on = await setPin(!$('#btn-pin').classList.contains('on'));
    toast(on ? 'Siempre visible 📌' : 'Ya no está fijado');
  };
  $('#btn-settings').onclick = () => togglePanel('settings');
  $('#btn-themes').onclick = () => togglePanel('themes');

  // Ajustes
  $('#opt-pin').onchange = (e) => setPin(e.target.checked);
  $('#opt-auto').onchange = async (e) => { e.target.checked = await bridge.setAutostart(e.target.checked); };
  $('#opt-sound').checked = state.settings.sound;
  $('#opt-sound').onchange = (e) => { state.settings.sound = e.target.checked; save(); if (e.target.checked) chime(); };
  for (const k of ['focus', 'short', 'long']) {
    const inp = $('#d-' + k);
    inp.value = state.settings[k];
    inp.onchange = () => {
      const v = Math.max(1, Math.min(+inp.max, Math.round(+inp.value) || DEFAULT_SETTINGS[k]));
      inp.value = v; state.settings[k] = v; save();
      if (!T.running && T.mode === k) setMode(k);
    };
  }

  // Temporizador
  document.querySelectorAll('#modes button').forEach((b) => b.onclick = () => setMode(b.dataset.mode));
  $('#t-play').onclick = () => (T.running ? stopTimer() : startTimer());
  $('#t-reset').onclick = () => setMode(T.mode);
  $('#t-skip').onclick = () => setMode(T.mode === 'focus' ? (((state.stats.pomos + 1) % 4 === 0) ? 'long' : 'short') : 'focus');

  // Pestañas
  document.querySelectorAll('.tab').forEach((b) => b.onclick = () => switchTab(b.dataset.tab));

  // Añadir tarea
  const submit = () => {
    const inp = $('#new-task');
    if (addTask(inp.value, $('#new-subject').value)) inp.value = '';
    else { inp.classList.remove('shake'); void inp.offsetWidth; inp.classList.add('shake'); inp.focus(); }
  };
  $('#add-task').onclick = submit;
  $('#new-task').addEventListener('keydown', (e) => { if (e.key === 'Enter') submit(); });
  $('#new-subject').onchange = (e) => { state.settings.lastSubject = e.target.value; save(); fillSubjectSelect(); };

  // Asignaturas
  $('#add-subject').onclick = openSubjectPop;
  $('#subject-cancel').onclick = closeSubjectPop;
  $('#subject-create').onclick = createSubject;
  $('#subject-pop').addEventListener('click', (e) => { if (e.target.id === 'subject-pop') closeSubjectPop(); });
  $('#subject-name').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') createSubject();
    else if (e.key === 'Escape') closeSubjectPop();
  });

  // Atajos
  document.addEventListener('keydown', (e) => {
    const typing = /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName) || document.activeElement.isContentEditable;
    if (e.ctrlKey && e.key.toLowerCase() === 'n') { e.preventDefault(); $('#new-task').focus(); }
    else if (!typing && e.code === 'Space') { e.preventDefault(); $('#t-play').click(); }
  });

  window.addEventListener('beforeunload', flush);
  // Refrescar "hace X min" y cambio de día
  setInterval(() => { if (tab === 'done' && !document.querySelector('[contenteditable="plaintext-only"]')) render(); else renderStats(); }, 60000);
}

/* ───────── Arranque ───────── */
(async function init() {
  const saved = await bridge.load();
  state = saved && Array.isArray(saved.tasks)
    ? { ...saved, settings: { ...DEFAULT_SETTINGS, ...saved.settings }, stats: { date: today(), pomos: 0, doneToday: 0, ...saved.stats } }
    : seed();
  buildThemeGrid();
  applyTheme();
  bindUI();
  setMode('focus');
  render({ animate: true });
  const prefs = await bridge.getPrefs();
  $('#btn-pin').classList.toggle('on', prefs.pin);
  $('#opt-pin').checked = prefs.pin;
  $('#opt-auto').checked = prefs.autostart;
})();
