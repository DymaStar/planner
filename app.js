{
'use strict';
/* ---------- helpers ---------- */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const pad = n => String(n).padStart(2, '0');
const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const parseD = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const todayS = () => ymd(new Date());
const addDays = (s, n) => { const d = parseD(s); d.setDate(d.getDate() + n); return ymd(d); };
const MONTHS = ['січень','лютий','березень','квітень','травень','червень','липень','серпень','вересень','жовтень','листопад','грудень'];
const MONTHS_G = ['січня','лютого','березня','квітня','травня','червня','липня','серпня','вересня','жовтня','листопада','грудня'];
const WD = ['Пн','Вт','Ср','Чт','Пт','Сб','Нд'];
const WDL = ['неділя','понеділок','вівторок','середа','четвер','пʼятниця','субота'];
const fmtDate = s => { if (!s) return ''; const d = parseD(s); const t = todayS();
  if (s === t) return 'сьогодні'; if (s === addDays(t, 1)) return 'завтра'; if (s === addDays(t, -1)) return 'вчора';
  return d.getDate() + ' ' + MONTHS_G[d.getMonth()] + (d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : ''); };
const fmtDur = s => Math.floor(s / 60) + ':' + pad(Math.floor(s % 60));
const ICON = {
  task: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="4" y="4" width="16" height="16" rx="4"/><path d="m8.5 12 2.5 2.5 4.5-5"/></svg>',
  event: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
  note: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 3h9l4 4v14H6z"/><path d="M9 11h7M9 15h7"/></svg>',
  mic: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',
  stop: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>',
  play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>',
  pause: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>',
  x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  l: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="m15 5-7 7 7 7"/></svg>',
  r: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="m9 5 7 7-7 7"/></svg>',
  file: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 3v12M7 10l5 5 5-5M5 21h14"/></svg>'
};

/* ---------- storage (IndexedDB, fallback to memory) ---------- */
const STORES = ['sections', 'tasks', 'events', 'notes', 'audio'];
let idb = null, memOnly = false;
const mem = {}; STORES.forEach(s => mem[s] = new Map());
function openDB() {
  return new Promise(res => {
    try {
      const r = indexedDB.open('planner', 1);
      r.onupgradeneeded = () => { const d = r.result; STORES.forEach(s => { if (!d.objectStoreNames.contains(s)) d.createObjectStore(s, { keyPath: 'id' }); }); };
      r.onsuccess = () => res(r.result);
      r.onerror = () => res(null);
      r.onblocked = () => res(null);
    } catch (e) { res(null); }
  });
}
const tx = (store, mode, fn) => new Promise((res, rej) => {
  const t = idb.transaction(store, mode); const st = t.objectStore(store); const r = fn(st);
  t.oncomplete = () => res(r && r.result); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error);
});
const dbAll = async s => idb ? await tx(s, 'readonly', st => st.getAll()) : [...mem[s].values()];
const dbGet = async (s, id) => idb ? await tx(s, 'readonly', st => st.get(id)) : mem[s].get(id);
const dbPut = async (s, v) => { if (idb) await tx(s, 'readwrite', st => st.put(v)); else mem[s].set(v.id, v); };
const dbDel = async (s, id) => { if (idb) await tx(s, 'readwrite', st => st.delete(id)); else mem[s].delete(id); };
const dbClear = async s => { if (idb) await tx(s, 'readwrite', st => st.clear()); else mem[s].clear(); };

/* ---------- state ---------- */
const S = { sections: [], tasks: [], events: [], notes: [] };
const ui = { view: 'today', calMonth: null, calSel: todayS(), taskSec: 'all', showDone: false, noteSec: 'all', secOpen: null };
const DEFAULT_SECTIONS = [['Робота', '#3e63dd'], ['Авто', '#d98a00'], ['Дім', '#2f9e5b'], ['Родина', '#e5484d'], ['Довгострокові', '#8e4ec6']];
const SEC_COLORS = ['#3e63dd', '#d98a00', '#2f9e5b', '#e5484d', '#8e4ec6', '#0f9fb5', '#d6409f', '#6b6f76'];
const secById = id => S.sections.find(s => s.id === id);
const secPill = id => { const s = secById(id); return s ? `<span class="secpill"><i class="dot" style="background:${esc(s.color)}"></i>${esc(s.name)}</span>` : ''; };
const now = () => new Date().toISOString();

async function save(store, obj) {
  obj.updated = now();
  await dbPut(store, obj);
  const arr = S[store]; const i = arr.findIndex(x => x.id === obj.id);
  if (i >= 0) arr[i] = obj; else arr.push(obj);
}
async function remove(store, id) {
  await dbDel(store, id);
  S[store] = S[store].filter(x => x.id !== id);
}

/* ---------- UI primitives ---------- */
function toast(msg) {
  const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg;
  document.body.appendChild(t); setTimeout(() => t.remove(), 2600);
}
let sheetStack = [];
function openSheet(html, opts = {}) {
  const sc = document.createElement('div'); sc.className = 'scrim';
  sc.innerHTML = `<div class="sheet${opts.full ? ' full' : ''}" role="dialog" aria-modal="true">${html}</div>`;
  sc.addEventListener('click', e => { if (e.target === sc && !opts.sticky) closeSheet(); });
  document.body.appendChild(sc); sheetStack.push({ el: sc, onClose: opts.onClose });
  const f = sc.querySelector('[autofocus]'); if (f && !opts.noFocus) setTimeout(() => f.focus(), 60);
  return sc.querySelector('.sheet');
}
function closeSheet() {
  const s = sheetStack.pop(); if (!s) return;
  if (s.onClose) s.onClose(); s.el.remove();
}
const sheetHead = t => `<div class="sh"><b>${esc(t)}</b><button class="ib" data-close aria-label="Закрити">${ICON.x}</button></div>`;
function confirmBox(text, yes = 'Так', danger = true) {
  return new Promise(res => {
    const sh = openSheet(`${sheetHead('Підтвердження')}<div class="sb"><p style="margin:0">${esc(text)}</p></div>
      <div class="btns"><button class="btn" data-no>Скасувати</button><button class="btn pri" data-yes style="${danger ? 'background:var(--acc);color:#fff' : ''}">${esc(yes)}</button></div>`, { onClose: () => res(false) });
    sh.querySelector('[data-close]').onclick = closeSheet;
    sh.querySelector('[data-no]').onclick = closeSheet;
    sh.querySelector('[data-yes]').onclick = () => { sheetStack[sheetStack.length - 1].onClose = null; closeSheet(); res(true); };
  });
}
const secOptions = sel => `<option value="">Без розділу</option>` + S.sections.slice().sort((a, b) => a.order - b.order).map(s => `<option value="${esc(s.id)}"${s.id === sel ? ' selected' : ''}>${esc(s.name)}</option>`).join('');

/* ---------- quadrant ---------- */
const QUADS = [
  { k: 1, i: true, u: true, name: 'Зробити зараз', hint: 'важливо і терміново', c: 'var(--q1)' },
  { k: 2, i: true, u: false, name: 'Запланувати', hint: 'важливо, не терміново', c: 'var(--q2)' },
  { k: 3, i: false, u: true, name: 'Делегувати чи швидко закрити', hint: 'терміново, не важливо', c: 'var(--q3)' },
  { k: 4, i: false, u: false, name: 'Відкинути', hint: 'не важливо і не терміново', c: 'var(--q4)' }
];
const quadOf = t => QUADS.find(q => q.i === !!t.important && q.u === !!t.urgent);

/* ---------- rows ---------- */
function taskRow(t, opts = {}) {
  const over = t.date && !t.done && t.date < todayS();
  const meta = [];
  if (t.date && !opts.noDate) meta.push(`<span class="${over ? 'over' : ''}">${esc(fmtDate(t.date))}${t.time ? ' ' + esc(t.time) : ''}</span>`);
  else if (t.time) meta.push(esc(t.time));
  if (!opts.noSec && t.section) meta.push(secPill(t.section));
  if (!opts.noFlags) { if (t.important) meta.push('<span class="flag f-i">важливо</span>'); if (t.urgent) meta.push('<span class="flag f-u">терміново</span>'); }
  return `<div class="row${t.done ? ' done' : ''}" data-task="${esc(t.id)}">
    <button class="chk" data-toggle="${esc(t.id)}" aria-label="${t.done ? 'Повернути' : 'Виконано'}"><i></i></button>
    <div class="main" data-open-task="${esc(t.id)}" role="button" tabindex="0"><span class="t">${esc(t.title)}</span>${meta.length ? `<span class="s">${meta.join('')}</span>` : ''}</div></div>`;
}
function eventRow(e, opts = {}) {
  const meta = [];
  if (!opts.noDate) meta.push(esc(fmtDate(e.date)));
  if (e.end) meta.push('до ' + esc(e.end));
  if (e.place) meta.push(esc(e.place));
  if (e.section) meta.push(secPill(e.section));
  return `<button class="row" data-open-event="${esc(e.id)}"><span class="time">${esc(e.start || 'весь день').replace('весь день', '<small>весь<br>день</small>')}</span>
    <span class="main"><span class="t">${esc(e.title)}</span>${meta.length ? `<span class="s">${meta.join('')}</span>` : ''}</span><i class="dot" style="background:var(--q2)"></i></button>`;
}
function noteRow(n) {
  const meta = [];
  if (n.date) meta.push(esc(fmtDate(n.date)));
  if (n.section) meta.push(secPill(n.section));
  if (n.audio) meta.push('голосова · ' + fmtDur(n.duration || 0));
  const pv = (n.text || '').trim().slice(0, 200);
  return `<div class="row nrow">${n.audio ? `<button class="play" data-play="${esc(n.audio)}" aria-label="Слухати">${ICON.play}</button>` : ''}
    <div class="main" data-open-note="${esc(n.id)}" role="button" tabindex="0"><span class="t">${esc(n.title || (pv ? pv.split('\n')[0].slice(0, 60) : 'Голосова нотатка'))}</span>
    ${pv && n.title ? `<span class="pv">${esc(pv)}</span>` : ''}${meta.length ? `<span class="s">${meta.join('')}</span>` : ''}</div></div>`;
}
const listOr = (items, empty) => `<div class="list">${items.length ? items.join('') : `<div class="empty">${esc(empty)}</div>`}</div>`;
const byTaskOrder = (a, b) => (a.date || '9999').localeCompare(b.date || '9999') || (a.time || '99').localeCompare(b.time || '99') || (b.important - a.important) || (b.urgent - a.urgent);
const byEvent = (a, b) => a.date.localeCompare(b.date) || (a.start || '').localeCompare(b.start || '');

/* ---------- views ---------- */
const TITLES = { today: 'Сьогодні', calendar: 'Календар', tasks: 'Справи', matrix: 'Матриця', notes: 'Нотатки', sections: 'Розділи' };
function render() {
  const v = ui.view;
  $('#ttl').textContent = v === 'sections' && ui.secOpen ? (secById(ui.secOpen)?.name || 'Розділ') : TITLES[v];
  document.querySelectorAll('#tabs a').forEach(a => a.classList.toggle('on', a.dataset.v === v));
  const html = ({ today: vToday, calendar: vCalendar, tasks: vTasks, matrix: vMatrix, notes: vNotes, sections: vSections })[v]();
  $('#view').innerHTML = (memOnly ? `<div class="warn" style="margin-bottom:12px">Цей браузер не дає зберігати дані (IndexedDB недоступний). Зміни зникнуть після закриття. Відкрий застосунок за звичайним посиланням у Safari чи Chrome.</div>` : '') + html;
}
function vToday() {
  const t = todayS(); const d = new Date();
  const open = S.tasks.filter(x => !x.done);
  const overdue = open.filter(x => x.date && x.date < t).sort(byTaskOrder);
  const todays = S.tasks.filter(x => x.date === t).sort((a, b) => a.done - b.done || byTaskOrder(a, b));
  const q1 = open.filter(x => x.important && x.urgent && x.date !== t && !(x.date && x.date < t)).sort(byTaskOrder);
  const evs = S.events.filter(e => e.date >= t && e.date <= addDays(t, 7)).sort(byEvent).slice(0, 8);
  const notes = S.notes.filter(n => n.date === t);
  const left = todays.filter(x => !x.done).length + overdue.length;
  return `<div class="hero"><b>${d.getDate()} ${MONTHS_G[d.getMonth()]}</b><span>${WDL[d.getDay()]}</span></div>
    <p style="margin:0 0 4px;color:var(--mute)">${left ? `Залишилось справ: ${left}` : 'На сьогодні все зроблено або ще нічого не заплановано.'}</p>
    ${overdue.length ? `<h2 style="color:var(--acc)">Прострочені</h2>${listOr(overdue.map(x => taskRow(x)), '')}` : ''}
    <h2>Справи на сьогодні</h2>${listOr(todays.map(x => taskRow(x, { noDate: true })), 'Немає справ на сьогодні. Натисни +, щоб додати.')}
    <h2>Найважливіше: зробити зараз</h2>${listOr(q1.map(x => taskRow(x, { noFlags: true })), 'Немає інших важливих і термінових справ.')}
    <h2>Найближчі події</h2>${listOr(evs.map(e => eventRow(e)), 'Подій на тиждень немає.')}
    ${notes.length ? `<h2>Нотатки на сьогодні</h2>${listOr(notes.map(noteRow), '')}` : ''}`;
}
function vCalendar() {
  if (!ui.calMonth) ui.calMonth = ui.calSel.slice(0, 7);
  const [y, m] = ui.calMonth.split('-').map(Number);
  const first = new Date(y, m - 1, 1); const off = (first.getDay() + 6) % 7;
  const start = new Date(y, m - 1, 1 - off);
  const t = todayS();
  const mark = {};
  const add = (d, k) => { (mark[d] = mark[d] || new Set()).add(k); };
  S.tasks.forEach(x => x.date && !x.done && add(x.date, 't'));
  S.events.forEach(x => add(x.date, 'e'));
  S.notes.forEach(x => x.date && add(x.date, 'n'));
  let cells = WD.map(w => `<div class="wd">${w}</div>`).join('');
  const weeks = Math.ceil((off + new Date(y, m, 0).getDate()) / 7);
  for (let i = 0; i < weeks * 7; i++) {
    const d = new Date(start); d.setDate(start.getDate() + i); const s = ymd(d);
    const mk = mark[s] ? [...mark[s]].sort().map(k => `<i class="${k}"></i>`).join('') : '';
    cells += `<button class="day${d.getMonth() !== m - 1 ? ' out' : ''}${s === t ? ' today' : ''}${s === ui.calSel ? ' sel' : ''}" data-day="${s}" aria-label="${d.getDate()} ${MONTHS_G[d.getMonth()]}">${d.getDate()}<span class="ds">${mk}</span></button>`;
  }
  const sel = ui.calSel;
  const evs = S.events.filter(e => e.date === sel).sort(byEvent);
  const tks = S.tasks.filter(x => x.date === sel).sort((a, b) => a.done - b.done || byTaskOrder(a, b));
  const nts = S.notes.filter(n => n.date === sel);
  const sd = parseD(sel);
  return `<div class="calhead"><button class="ib" data-mon="-1" aria-label="Попередній місяць">${ICON.l}</button><b>${MONTHS[m - 1]} ${y}</b>
    <button class="chip" data-gotoday>Сьогодні</button><button class="ib" data-mon="1" aria-label="Наступний місяць">${ICON.r}</button></div>
    <div class="grid">${cells}</div>
    <h2 style="color:var(--ink);font-size:18px">${sd.getDate()} ${MONTHS_G[sd.getMonth()]}, ${WDL[sd.getDay()]}</h2>
    <h2>Події</h2>${listOr(evs.map(e => eventRow(e, { noDate: true })), 'Подій немає.')}
    <h2>Справи</h2>${listOr(tks.map(x => taskRow(x, { noDate: true })), 'Справ немає.')}
    ${nts.length ? `<h2>Нотатки</h2>${listOr(nts.map(noteRow), '')}` : ''}`;
}
function secChips(cur, attr) {
  return `<div class="chips"><button class="chip${cur === 'all' ? ' on' : ''}" ${attr}="all">Усі</button>` +
    S.sections.slice().sort((a, b) => a.order - b.order).map(s => `<button class="chip${cur === s.id ? ' on' : ''}" ${attr}="${esc(s.id)}"><i class="dot" style="background:${esc(s.color)}"></i>${esc(s.name)}</button>`).join('') +
    `<button class="chip${cur === 'none' ? ' on' : ''}" ${attr}="none">Без розділу</button></div>`;
}
const secFilter = (arr, cur) => cur === 'all' ? arr : cur === 'none' ? arr.filter(x => !x.section) : arr.filter(x => x.section === cur);
function vTasks() {
  const t = todayS();
  const list = secFilter(S.tasks, ui.taskSec);
  const open = list.filter(x => !x.done);
  const groups = [
    ['Прострочені', open.filter(x => x.date && x.date < t)],
    ['Сьогодні', open.filter(x => x.date === t)],
    ['Заплановані', open.filter(x => x.date && x.date > t)],
    ['Без дати', open.filter(x => !x.date)]
  ];
  const done = list.filter(x => x.done).sort((a, b) => (b.updated || '').localeCompare(a.updated || ''));
  let h = secChips(ui.taskSec, 'data-tsec');
  if (!open.length) h += listOr([], 'Відкритих справ немає. Натисни +, щоб додати.');
  groups.forEach(([n, a]) => { if (a.length) h += `<h2${n === 'Прострочені' ? ' style="color:var(--acc)"' : ''}>${n} · ${a.length}</h2>` + listOr(a.sort(byTaskOrder).map(x => taskRow(x, { noSec: ui.taskSec !== 'all' })), ''); });
  if (done.length) h += `<h2><button class="chip" data-showdone>${ui.showDone ? 'Сховати' : 'Показати'} виконані · ${done.length}</button></h2>` + (ui.showDone ? listOr(done.slice(0, 100).map(x => taskRow(x)), '') : '');
  return h;
}
function vMatrix() {
  const open = S.tasks.filter(x => !x.done);
  return `<div class="axis"><span>↑ важливо</span><span>терміново →</span></div><div class="mx">` + QUADS.map(q => {
    const items = open.filter(x => quadOf(x) === q).sort(byTaskOrder);
    return `<section class="q" style="--c:${q.c}"><header><div><b>${q.name}</b><small>${q.hint} · ${items.length}</small></div>
      <button class="ib" data-addq="${q.k}" aria-label="Додати в «${q.name}»">${ICON.plus}</button></header>
      ${items.map(x => taskRow(x, { noFlags: true, noSec: true })).join('') || '<div class="empty" style="padding:8px 12px 14px;font-size:14px">Порожньо</div>'}</section>`;
  }).join('') + `</div><p class="qhint" style="margin-top:12px">Познач справу «важливо» і «терміново» в її картці, і вона потрапить у потрібний квадрат. Справи без позначок опиняються у «Відкинути».</p>`;
}
function vNotes() {
  const list = secFilter(S.notes, ui.noteSec).sort((a, b) => (b.updated || '').localeCompare(a.updated || ''));
  return secChips(ui.noteSec, 'data-nsec') + `<div class="two" style="margin-bottom:12px"><button class="btn" data-new="note">${ICON.note.replace('<svg', '<svg width="20" height="20" style="vertical-align:-4px;margin-right:6px"')}Текстова</button><button class="btn" data-new="voice">${ICON.mic.replace('<svg', '<svg width="20" height="20" style="vertical-align:-4px;margin-right:6px"')}Голосова</button></div>` +
    listOr(list.map(noteRow), 'Нотаток поки немає.');
}
function vSections() {
  if (ui.secOpen) {
    const s = secById(ui.secOpen); if (!s) { ui.secOpen = null; return vSections(); }
    const tks = S.tasks.filter(x => x.section === s.id && !x.done).sort(byTaskOrder);
    const evs = S.events.filter(x => x.section === s.id && x.date >= todayS()).sort(byEvent);
    const nts = S.notes.filter(x => x.section === s.id).sort((a, b) => (b.updated || '').localeCompare(a.updated || ''));
    return `<div class="chips"><button class="chip" data-secback>${ICON.l.replace('<svg', '<svg width="18" height="18"')}Усі розділи</button><button class="chip" data-secedit="${esc(s.id)}">Перейменувати</button></div>
      <h2>Справи</h2>${listOr(tks.map(x => taskRow(x, { noSec: true })), 'Відкритих справ немає.')}
      ${evs.length ? `<h2>Події</h2>${listOr(evs.map(e => eventRow(e)), '')}` : ''}
      <h2>Нотатки</h2>${listOr(nts.map(noteRow), 'Нотаток немає.')}`;
  }
  const rows = S.sections.slice().sort((a, b) => a.order - b.order).map(s => {
    const nt = S.tasks.filter(x => x.section === s.id && !x.done).length, nn = S.notes.filter(x => x.section === s.id).length;
    return `<button class="row" data-sec="${esc(s.id)}"><i class="dot" style="background:${esc(s.color)};width:14px;height:14px"></i><span class="main"><span class="t">${esc(s.name)}</span><span class="s">справ: ${nt} · нотаток: ${nn}</span></span>${ICON.r.replace('<svg', '<svg width="20" height="20"')}</button>`;
  });
  return listOr(rows, 'Розділів немає.') + `<div style="margin-top:12px"><button class="btn" data-secadd style="width:100%">+ Новий розділ</button></div>`;
}

/* ---------- editors ---------- */
function bindClose(sh) { sh.querySelectorAll('[data-close]').forEach(b => b.onclick = closeSheet); }
function editTask(id, preset = {}) {
  const t = id ? { ...S.tasks.find(x => x.id === id) } : { id: uid(), title: '', notes: '', section: '', date: '', time: '', important: false, urgent: false, done: false, created: now(), ...preset };
  const sh = openSheet(`${sheetHead(id ? 'Справа' : 'Нова справа')}<form class="sb" id="f">
    <label class="fld"><span>Назва</span><input class="in" name="title" value="${esc(t.title)}" placeholder="Що треба зробити?" required autofocus enterkeyhint="done"></label>
    <div class="tog"><button type="button" class="tg i${t.important ? ' on' : ''}" data-flag="important">★ Важливо</button><button type="button" class="tg u${t.urgent ? ' on' : ''}" data-flag="urgent">⏱ Терміново</button></div>
    <div class="qhint" id="qh"></div>
    <div class="two"><label class="fld"><span>Дата</span><input class="in" type="date" name="date" value="${esc(t.date)}"></label>
    <label class="fld"><span>Час</span><input class="in" type="time" name="time" value="${esc(t.time)}"></label></div>
    <label class="fld"><span>Розділ</span><select class="in" name="section">${secOptions(t.section)}</select></label>
    <label class="fld"><span>Подробиці</span><textarea class="in" name="notes" rows="3">${esc(t.notes)}</textarea></label>
  </form><div class="btns">${id ? '<button class="btn del" data-del>Видалити</button>' : ''}<button class="btn pri" data-save>Зберегти</button></div>`, { noFocus: !!id });
  bindClose(sh);
  const qh = () => { const q = quadOf(t); sh.querySelector('#qh').innerHTML = `У матриці: <b style="color:${q.c}">${q.name}</b>`; };
  qh();
  sh.querySelectorAll('[data-flag]').forEach(b => b.onclick = () => { const k = b.dataset.flag; t[k] = !t[k]; b.classList.toggle('on', t[k]); qh(); });
  const f = sh.querySelector('#f');
  const doSave = async () => {
    const fd = new FormData(f); const title = String(fd.get('title')).trim();
    if (!title) { f.title.focus(); toast('Додай назву'); return; }
    Object.assign(t, { title, date: fd.get('date'), time: fd.get('time'), section: fd.get('section'), notes: fd.get('notes') });
    await save('tasks', t); closeSheet(); render(); toast('Збережено');
  };
  f.onsubmit = e => { e.preventDefault(); doSave(); };
  sh.querySelector('[data-save]').onclick = doSave;
  const del = sh.querySelector('[data-del]');
  if (del) del.onclick = async () => { if (await confirmBox('Видалити справу «' + t.title + '»?', 'Видалити')) { await remove('tasks', t.id); closeSheet(); render(); } };
}
function editEvent(id, preset = {}) {
  const e = id ? { ...S.events.find(x => x.id === id) } : { id: uid(), title: '', date: ui.view === 'calendar' ? ui.calSel : todayS(), start: '', end: '', place: '', section: '', notes: '', created: now(), ...preset };
  const sh = openSheet(`${sheetHead(id ? 'Подія' : 'Нова подія')}<form class="sb" id="f">
    <label class="fld"><span>Назва</span><input class="in" name="title" value="${esc(e.title)}" placeholder="Зустріч, візит, поїздка…" required autofocus enterkeyhint="done"></label>
    <label class="fld"><span>Дата</span><input class="in" type="date" name="date" value="${esc(e.date)}" required></label>
    <div class="two"><label class="fld"><span>Початок</span><input class="in" type="time" name="start" value="${esc(e.start)}"></label>
    <label class="fld"><span>Кінець</span><input class="in" type="time" name="end" value="${esc(e.end)}"></label></div>
    <label class="fld"><span>Місце</span><input class="in" name="place" value="${esc(e.place)}"></label>
    <label class="fld"><span>Розділ</span><select class="in" name="section">${secOptions(e.section)}</select></label>
    <label class="fld"><span>Опис</span><textarea class="in" name="notes" rows="3">${esc(e.notes)}</textarea></label>
  </form><div class="btns">${id ? '<button class="btn del" data-del>Видалити</button>' : ''}<button class="btn pri" data-save>Зберегти</button></div>`, { noFocus: !!id });
  bindClose(sh);
  const f = sh.querySelector('#f');
  const doSave = async () => {
    const fd = new FormData(f); const title = String(fd.get('title')).trim();
    if (!title) { toast('Додай назву'); return; } if (!fd.get('date')) { toast('Вибери дату'); return; }
    Object.assign(e, { title, date: fd.get('date'), start: fd.get('start'), end: fd.get('end'), place: fd.get('place'), section: fd.get('section'), notes: fd.get('notes') });
    await save('events', e); closeSheet(); render(); toast('Збережено');
  };
  f.onsubmit = ev => { ev.preventDefault(); doSave(); };
  sh.querySelector('[data-save]').onclick = doSave;
  const del = sh.querySelector('[data-del]');
  if (del) del.onclick = async () => { if (await confirmBox('Видалити подію «' + e.title + '»?', 'Видалити')) { await remove('events', e.id); closeSheet(); render(); } };
}

/* audio */
const urls = new Map();
async function audioUrl(aid) {
  if (urls.has(aid)) return urls.get(aid);
  const a = await dbGet('audio', aid); if (!a) return null;
  const u = URL.createObjectURL(a.blob); urls.set(aid, u); return u;
}
let player = null, playingId = null;
async function togglePlay(aid, btn) {
  if (player && playingId === aid) { player.pause(); player = null; playingId = null; btn.innerHTML = ICON.play; return; }
  if (player) { player.pause(); document.querySelectorAll('[data-play]').forEach(b => b.innerHTML = ICON.play); }
  const u = await audioUrl(aid); if (!u) { toast('Аудіо не знайдено'); return; }
  player = new Audio(u); playingId = aid; btn.innerHTML = ICON.pause;
  player.onended = () => { btn.innerHTML = ICON.play; player = null; playingId = null; };
  try { await player.play(); } catch (e) { toast('Не вдалося відтворити'); btn.innerHTML = ICON.play; }
}

function editNote(id, presetIn = {}) {
  const { startRec, ...preset } = presetIn;
  const n = id ? { ...S.notes.find(x => x.id === id) } : { id: uid(), title: '', text: '', section: '', date: '', audio: '', duration: 0, created: now(), ...preset };
  let pending = null; // {blob,type,duration}
  const sh = openSheet(`${sheetHead(id ? 'Нотатка' : 'Нова нотатка')}<form class="sb" id="f">
    <input class="in" name="title" value="${esc(n.title)}" placeholder="Заголовок (необовʼязково)" style="font-weight:700;font-size:18px">
    <div id="aud"></div>
    <textarea class="in big" name="text" placeholder="Текст нотатки…" ${id || startRec ? '' : 'autofocus'}>${esc(n.text)}</textarea>
    <div class="two"><label class="fld"><span>Розділ</span><select class="in" name="section">${secOptions(n.section)}</select></label>
    <label class="fld"><span>Дата</span><input class="in" type="date" name="date" value="${esc(n.date)}"></label></div>
  </form><div class="btns">${id ? '<button class="btn del" data-del>Видалити</button>' : ''}<button class="btn" data-rec>${n.audio ? 'Перезаписати' : 'Додати голос'}</button><button class="btn pri" data-save>Зберегти</button></div>`, { full: true, noFocus: !!id, sticky: true });
  bindClose(sh);
  const audBox = sh.querySelector('#aud');
  const showAudio = async () => {
    let u = null;
    if (pending) u = URL.createObjectURL(pending.blob); else if (n.audio) u = await audioUrl(n.audio);
    audBox.innerHTML = u ? `<audio controls preload="metadata" src="${u}"></audio>` : '';
  };
  showAudio();
  sh.querySelector('[data-rec]').onclick = () => recorder(r => { pending = r; showAudio(); sh.querySelector('[data-rec]').textContent = 'Перезаписати'; });
  const f = sh.querySelector('#f');
  sh.querySelector('[data-save]').onclick = async () => {
    const fd = new FormData(f);
    Object.assign(n, { title: String(fd.get('title')).trim(), text: fd.get('text'), section: fd.get('section'), date: fd.get('date') });
    if (!n.title && !n.text.trim() && !pending && !n.audio) { toast('Нотатка порожня'); return; }
    if (pending) {
      const old = n.audio; const aid = uid();
      await dbPut('audio', { id: aid, blob: pending.blob, type: pending.type, duration: pending.duration, created: now() });
      n.audio = aid; n.duration = pending.duration;
      if (old) { await dbDel('audio', old); urls.delete(old); }
    }
    await save('notes', n); closeSheet(); render(); toast('Збережено');
  };
  const del = sh.querySelector('[data-del]');
  if (del) del.onclick = async () => { if (await confirmBox('Видалити нотатку?', 'Видалити')) { if (n.audio) await dbDel('audio', n.audio); await remove('notes', n.id); closeSheet(); render(); } };
  if (startRec) recorder(r => { pending = r; showAudio(); sh.querySelector('[data-rec]').textContent = 'Перезаписати'; });
}

function pickMime() {
  if (!window.MediaRecorder) return '';
  for (const m of ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus']) if (MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(m)) return m;
  return '';
}
function recorder(done) {
  const canRec = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);
  let stream = null, mr = null, chunks = [], t0 = 0, timer = null, result = null;
  const stopAll = () => { clearInterval(timer); if (mr && mr.state !== 'inactive') try { mr.stop(); } catch (e) {} if (stream) stream.getTracks().forEach(t => t.stop()); };
  const sh = openSheet(`${sheetHead('Голосовий запис')}<div class="sb"><div class="rec">
      ${canRec ? `<div class="rt" id="rt">0:00</div><button class="recbtn" id="rb" aria-label="Почати запис">${ICON.mic}</button><div id="rs" style="color:var(--mute)">Натисни, щоб почати запис</div>` : `<div class="warn">Запис з мікрофона в цьому браузері недоступний. Можна додати готовий аудіофайл (на Android відкриється диктофон).</div>`}
      <button class="btn" id="fileRec">${ICON.file.replace('<svg', '<svg width="20" height="20" style="vertical-align:-4px;margin-right:6px"')}Додати аудіофайл</button>
    </div><div id="prev"></div></div>
    <div class="btns"><button class="btn" data-close>Скасувати</button><button class="btn pri" id="use" disabled>Готово</button></div>`, { onClose: stopAll, sticky: true });
  bindClose(sh);
  const use = sh.querySelector('#use');
  const setResult = r => { result = r; use.disabled = false; sh.querySelector('#prev').innerHTML = `<audio controls src="${URL.createObjectURL(r.blob)}"></audio>`; };
  use.onclick = () => { if (result) { done(result); closeSheet(); } };
  sh.querySelector('#fileRec').onclick = () => {
    const fi = $('#fileIn'); fi.accept = 'audio/*'; fi.setAttribute('capture', ''); fi.value = '';
    fi.onchange = () => {
      const file = fi.files[0]; fi.removeAttribute('capture'); if (!file) return;
      const a = new Audio(URL.createObjectURL(file));
      a.onloadedmetadata = () => setResult({ blob: file, type: file.type || 'audio/mpeg', duration: isFinite(a.duration) ? a.duration : 0 });
      a.onerror = () => setResult({ blob: file, type: file.type || 'audio/mpeg', duration: 0 });
    };
    fi.click();
  };
  if (!canRec) return;
  const rb = sh.querySelector('#rb'), rt = sh.querySelector('#rt'), rs = sh.querySelector('#rs');
  rb.onclick = async () => {
    if (mr && mr.state === 'recording') { mr.stop(); return; }
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
    catch (e) { rs.textContent = 'Немає доступу до мікрофона. Дозволь його в налаштуваннях браузера або додай аудіофайл.'; return; }
    const mime = pickMime(); chunks = [];
    try { mr = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream); } catch (e) { mr = new MediaRecorder(stream); }
    mr.ondataavailable = ev => { if (ev.data && ev.data.size) chunks.push(ev.data); };
    mr.onstop = () => {
      clearInterval(timer); stream.getTracks().forEach(t => t.stop());
      const type = (mr.mimeType || mime || 'audio/webm').split(';')[0];
      const dur = (Date.now() - t0) / 1000;
      rb.classList.remove('live'); rb.innerHTML = ICON.mic; rs.textContent = 'Записано. Можна записати ще раз або натиснути «Готово».';
      if (chunks.length) setResult({ blob: new Blob(chunks, { type }), type, duration: dur });
    };
    mr.start(1000); t0 = Date.now();
    rb.classList.add('live'); rb.innerHTML = ICON.stop; rs.textContent = 'Іде запис… натисни, щоб зупинити';
    timer = setInterval(() => rt.textContent = fmtDur((Date.now() - t0) / 1000), 250);
  };
}

/* ---------- sections ---------- */
function editSection(id) {
  const s = id ? { ...secById(id) } : { id: uid(), name: '', color: SEC_COLORS[S.sections.length % SEC_COLORS.length], order: S.sections.length };
  const sh = openSheet(`${sheetHead(id ? 'Розділ' : 'Новий розділ')}<form class="sb" id="f">
    <label class="fld"><span>Назва</span><input class="in" name="name" value="${esc(s.name)}" required autofocus></label>
    <div class="fld"><span>Колір</span><div class="chips">${SEC_COLORS.map(c => `<button type="button" class="chip${c === s.color ? ' on' : ''}" data-c="${c}" aria-label="Колір"><i class="dot" style="background:${c};width:18px;height:18px"></i></button>`).join('')}</div></div>
  </form><div class="btns">${id ? '<button class="btn del" data-del>Видалити</button>' : ''}<button class="btn pri" data-save>Зберегти</button></div>`);
  bindClose(sh);
  sh.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { s.color = b.dataset.c; sh.querySelectorAll('[data-c]').forEach(x => x.classList.toggle('on', x === b)); });
  const f = sh.querySelector('#f');
  const doSave = async () => { const name = f.name.value.trim(); if (!name) { toast('Додай назву'); return; } s.name = name; await save('sections', s); closeSheet(); render(); };
  f.onsubmit = e => { e.preventDefault(); doSave(); };
  sh.querySelector('[data-save]').onclick = doSave;
  const del = sh.querySelector('[data-del]');
  if (del) del.onclick = async () => {
    if (!await confirmBox(`Видалити розділ «${s.name}»? Справи, події й нотатки залишаться, але без розділу.`, 'Видалити')) return;
    for (const st of ['tasks', 'events', 'notes']) for (const x of S[st].filter(x => x.section === s.id)) { x.section = ''; await save(st, x); }
    await remove('sections', s.id); ui.secOpen = null; closeSheet(); render();
  };
}

/* ---------- export / import ---------- */
const blobToDataURL = b => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(b); });
async function dataURLToBlob(u) { return await (await fetch(u)).blob(); }
async function exportAll() {
  const audio = [];
  for (const a of await dbAll('audio')) audio.push({ id: a.id, type: a.type, duration: a.duration, created: a.created, data: await blobToDataURL(a.blob) });
  const data = { app: 'planner', version: 1, exported: now(), sections: S.sections, tasks: S.tasks, events: S.events, notes: S.notes, audio };
  const name = 'planner-backup-' + todayS() + '.json';
  const file = new File([JSON.stringify(data)], name, { type: 'application/json' });
  try { localStorage.setItem('lastExport', todayS()); } catch (e) {}
  if (navigator.canShare && navigator.canShare({ files: [file] }) && /iPhone|iPad|Android/i.test(navigator.userAgent)) {
    try { await navigator.share({ files: [file], title: name }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
  toast('Файл резервної копії збережено');
}
function importAll() {
  const fi = $('#fileIn'); fi.accept = '.json,application/json'; fi.removeAttribute('capture'); fi.value = '';
  fi.onchange = async () => {
    const file = fi.files[0]; if (!file) return;
    let data; try { data = JSON.parse(await file.text()); } catch (e) { toast('Це не файл резервної копії'); return; }
    if (!data || data.app !== 'planner') { toast('Це не файл резервної копії планувальника'); return; }
    if (!await confirmBox(`Замінити всі поточні дані даними з файлу від ${String(data.exported || '').slice(0, 10)}? Поточні дані буде видалено.`, 'Замінити')) return;
    for (const s of STORES) await dbClear(s);
    for (const s of ['sections', 'tasks', 'events', 'notes']) for (const x of (data[s] || [])) await dbPut(s, x);
    for (const a of (data.audio || [])) await dbPut('audio', { id: a.id, type: a.type, duration: a.duration, created: a.created, blob: await dataURLToBlob(a.data) });
    urls.clear(); await load(); closeSheet(); render(); toast('Дані відновлено');
  };
  fi.click();
}

/* ---------- menu ---------- */
function applyTheme() { const t = localStorage.getItem('theme') || ''; if (t) document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme; }
function moreMenu() {
  const th = localStorage.getItem('theme') || '';
  const last = localStorage.getItem('lastExport');
  const sh = openSheet(`${sheetHead('Меню')}<div class="menu">
    <button data-m="sections">${ICON.note}Розділи</button>
    <div class="fld"><span>Тема</span><div class="chips">${[['', 'Як у системі'], ['light', 'Світла'], ['dark', 'Темна']].map(([k, n]) => `<button class="chip${th === k ? ' on' : ''}" data-th="${k}">${n}</button>`).join('')}</div></div>
    <button data-m="export">${ICON.file}Експорт усіх даних у файл</button>
    <button data-m="import">${ICON.file.replace('M7 10l5 5 5-5', 'M7 8l5-5 5 5')}Імпорт з файлу</button>
    <p class="qhint" style="margin:4px 2px">${last ? 'Остання копія: ' + esc(fmtDate(last)) + '. ' : ''}Усі дані зберігаються лише на цьому пристрої. Роби копію хоча б раз на тиждень.</p>
  </div>`);
  bindClose(sh);
  sh.querySelectorAll('[data-th]').forEach(b => b.onclick = () => { if (b.dataset.th) localStorage.setItem('theme', b.dataset.th); else localStorage.removeItem('theme'); applyTheme(); sh.querySelectorAll('[data-th]').forEach(x => x.classList.toggle('on', x === b)); });
  sh.querySelector('[data-m=sections]').onclick = () => { closeSheet(); ui.secOpen = null; go('sections'); };
  sh.querySelector('[data-m=export]').onclick = () => exportAll().catch(e => toast('Помилка експорту: ' + e.message));
  sh.querySelector('[data-m=import]').onclick = importAll;
}
function addMenu() {
  const sh = openSheet(`${sheetHead('Додати')}<div class="menu">
    <button data-a="task">${ICON.task}Справа</button><button data-a="event">${ICON.event}Подія</button>
    <button data-a="note">${ICON.note}Текстова нотатка</button><button data-a="voice">${ICON.mic}Голосова нотатка</button></div>`);
  bindClose(sh);
  sh.querySelectorAll('[data-a]').forEach(b => b.onclick = () => { closeSheet(); newItem(b.dataset.a); });
}
function newItem(kind) {
  const p = {};
  if (ui.view === 'calendar') p.date = ui.calSel;
  else if (ui.view === 'today' && kind === 'task') p.date = todayS();
  const sec = ui.view === 'sections' && ui.secOpen ? ui.secOpen : ui.view === 'tasks' && !['all', 'none'].includes(ui.taskSec) ? ui.taskSec : ui.view === 'notes' && !['all', 'none'].includes(ui.noteSec) ? ui.noteSec : '';
  if (sec) p.section = sec;
  if (kind === 'task') editTask(null, p);
  else if (kind === 'event') editEvent(null, p);
  else if (kind === 'note') editNote(null, p);
  else editNote(null, { ...p, startRec: true });
}

/* ---------- events ---------- */
function go(v) { if (location.hash !== '#' + v) location.hash = v; else { ui.view = v; render(); } }
function route() { const h = location.hash.slice(1); ui.view = TITLES[h] ? h : 'today'; render(); window.scrollTo(0, 0); }
document.addEventListener('click', async e => {
  const el = e.target.closest('button,[role=button]'); if (!el) return;
  const d = el.dataset;
  if (d.toggle) { const t = S.tasks.find(x => x.id === d.toggle); if (t) { t.done = !t.done; await save('tasks', t); render(); } }
  else if (d.openTask) editTask(d.openTask);
  else if (d.openEvent) editEvent(d.openEvent);
  else if (d.openNote) editNote(d.openNote);
  else if (d.play) togglePlay(d.play, el);
  else if (d.day) { ui.calSel = d.day; if (d.day.slice(0, 7) !== ui.calMonth) ui.calMonth = d.day.slice(0, 7); render(); }
  else if (d.mon) { const [y, m] = ui.calMonth.split('-').map(Number); const n = new Date(y, m - 1 + Number(d.mon), 1); ui.calMonth = ymd(n).slice(0, 7); render(); }
  else if ('gotoday' in d) { ui.calSel = todayS(); ui.calMonth = ui.calSel.slice(0, 7); render(); }
  else if (d.tsec) { ui.taskSec = d.tsec; render(); }
  else if (d.nsec) { ui.noteSec = d.nsec; render(); }
  else if ('showdone' in d) { ui.showDone = !ui.showDone; render(); }
  else if (d.addq) { const q = QUADS.find(x => x.k === Number(d.addq)); editTask(null, { important: q.i, urgent: q.u }); }
  else if (d.new) newItem(d.new);
  else if (d.sec) { ui.secOpen = d.sec; render(); window.scrollTo(0, 0); }
  else if ('secback' in d) { ui.secOpen = null; render(); }
  else if (d.secedit) editSection(d.secedit);
  else if ('secadd' in d) editSection(null);
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && sheetStack.length) closeSheet();
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[role=button]')) { e.preventDefault(); e.target.click(); }
});
$('#fab').onclick = addMenu;
$('#moreBtn').onclick = moreMenu;
window.addEventListener('hashchange', route);

/* ---------- boot ---------- */
async function load() {
  for (const s of ['sections', 'tasks', 'events', 'notes']) S[s] = (await dbAll(s)) || [];
  if (!S.sections.length && !localStorage.getItem('seeded')) {
    for (let i = 0; i < DEFAULT_SECTIONS.length; i++) await save('sections', { id: uid(), name: DEFAULT_SECTIONS[i][0], color: DEFAULT_SECTIONS[i][1], order: i });
    try { localStorage.setItem('seeded', '1'); } catch (e) {}
  }
}
async function boot() {
  try { applyTheme(); } catch (e) {}
  idb = await openDB();
  if (!idb) memOnly = true;
  try { await load(); } catch (e) { console.error(e); memOnly = true; idb = null; await load(); }
  route();
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    try { navigator.serviceWorker.register('sw.js').catch(() => {}); } catch (e) {}
  }
  // refresh "today" when the day changes while app stays open
  let lastDay = todayS();
  setInterval(() => { if (todayS() !== lastDay) { lastDay = todayS(); render(); } }, 60000);
}
boot();
}
