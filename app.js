{
'use strict';
document.title = _t(document.title); _tDom(document.body);
/* ---------- helpers ---------- */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const buzz = p => { if (navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) navigator.vibrate(p); };
const pad = n => String(n).padStart(2, '0');
const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const parseD = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const todayS = () => ymd(new Date());
const addDays = (s, n) => { const d = parseD(s); d.setDate(d.getDate() + n); return ymd(d); };
const MONTHS = [_t('січень'),_t('лютий'),_t('березень'),_t('квітень'),_t('травень'),_t('червень'),_t('липень'),_t('серпень'),_t('вересень'),_t('жовтень'),_t('листопад'),_t('грудень')];
const MONTHS_G = [_t('січня'),_t('лютого'),_t('березня'),_t('квітня'),_t('травня'),_t('червня'),_t('липня'),_t('серпня'),_t('вересня'),_t('жовтня'),_t('листопада'),_t('грудня')];
const WD = [_t('Пн'),_t('Вт'),_t('Ср'),_t('Чт'),_t('Пт'),_t('Сб'),_t('Нд')];
const WDL = [_t('неділя'),_t('понеділок'),_t('вівторок'),_t('середа'),_t('четвер'),_t('пʼятниця'),_t('субота')];
const fmtDate = s => { if (!s) return ''; const d = parseD(s); const t = todayS();
  if (s === t) return _t('сьогодні'); if (s === addDays(t, 1)) return _t('завтра'); if (s === addDays(t, -1)) return _t('вчора');
  return dayMon(d) + (d.getFullYear() !== new Date().getFullYear() ? (LANG === 'en' ? ', ' : ' ') + d.getFullYear() : ''); };
const dayMon = d => LANG === 'en' ? MONTHS_G[d.getMonth()] + ' ' + d.getDate() : d.getDate() + (LANG === 'de' ? '. ' : ' ') + MONTHS_G[d.getMonth()];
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
  bell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4"/></svg>',
  file: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 3v12M7 10l5 5 5-5M5 21h14"/></svg>'
};

/* ---------- storage (IndexedDB, fallback to memory) ---------- */
const STORES = ['sections', 'tasks', 'events', 'notes', 'audio', 'extra', 'photos'];
let idb = null, memOnly = false;
const mem = {}; STORES.forEach(s => mem[s] = new Map());
function openDB() {
  return new Promise(res => {
    try {
      const r = indexedDB.open('planner', 3);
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
const S = { sections: [], tasks: [], events: [], notes: [], extra: {} };
const ui = { plug: null, view: 'today', calMonth: null, calSel: todayS(), taskSec: 'all', showDone: false, noteSec: 'all', secOpen: null };
const DEFAULT_SECTIONS = [[_t('Робота'), '#3e63dd'], [_t('Авто'), '#d98a00'], [_t('Дім'), '#2f9e5b'], [_t('Родина'), '#e5484d'], [_t('Довгострокові'), '#8e4ec6']];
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
const sheetHead = t => _t`<div class="sh"><b>${esc(t)}</b><button class="ib" data-close aria-label="Закрити">${ICON.x}</button></div>`;
function confirmBox(text, yes = _t('Так'), danger = true) {
  return new Promise(res => {
    const sh = openSheet(_t`${sheetHead(_t('Підтвердження'))}<div class="sb"><p style="margin:0">${esc(text)}</p></div>
      <div class="btns"><button class="btn" data-no>Скасувати</button><button class="btn pri" data-yes style="${danger ? 'background:var(--acc);color:#fff' : ''}">${esc(yes)}</button></div>`, { onClose: () => res(false) });
    sh.querySelector('[data-close]').onclick = closeSheet;
    sh.querySelector('[data-no]').onclick = closeSheet;
    sh.querySelector('[data-yes]').onclick = () => { sheetStack[sheetStack.length - 1].onClose = null; closeSheet(); res(true); };
  });
}
const secOptions = sel => _t`<option value="">Без розділу</option>` + S.sections.slice().sort((a, b) => a.order - b.order).map(s => `<option value="${esc(s.id)}"${s.id === sel ? ' selected' : ''}>${esc(s.name)}</option>`).join('');

/* ---------- quadrant ---------- */
const QUADS = [
  { k: 1, i: true, u: true, name: _t('Зробити зараз'), hint: _t('важливо і терміново'), c: 'var(--q1)' },
  { k: 2, i: true, u: false, name: _t('Запланувати'), hint: _t('важливо, не терміново'), c: 'var(--q2)' },
  { k: 3, i: false, u: true, name: _t('Делегувати чи швидко закрити'), hint: _t('терміново, не важливо'), c: 'var(--q3)' },
  { k: 4, i: false, u: false, name: _t('Відкинути'), hint: _t('не важливо і не терміново'), c: 'var(--q4)' }
];
const quadOf = t => QUADS.find(q => q.i === !!t.important && q.u === !!t.urgent);

/* ---------- rows ---------- */
function taskRow(t, opts = {}) {
  if (t.proj && !opts.plain) return projRow(t, opts);
  const over = t.date && !t.done && t.date < todayS();
  const meta = [];
  if (t.date && !opts.noDate) meta.push(`<span class="${over ? 'over' : ''}">${esc(fmtDate(t.date))}${t.time ? ' ' + esc(t.time) : ''}</span>`);
  else if (t.time) meta.push(esc(t.time));
  if (t.parent && !opts.noProj) meta.push(projPill(t.parent));
  if (!opts.noSec && t.section) meta.push(secPill(t.section));
  if (t.goal) { const g = (S.extra.goals?.list || []).find(x => x.id === t.goal); if (g) meta.push(_t`<span class="glpill">ціль: ${esc(g.title)}</span>`); }
  if (!opts.noFlags) { if (t.important) meta.push(_t('<span class="flag f-i">важливо</span>')); if (t.urgent) meta.push(_t('<span class="flag f-u">терміново</span>')); }
  return `<div class="row${t.done ? ' done' : ''}" data-task="${esc(t.id)}"${opts.drag ? ` data-rid="${esc(t.id)}"` : ''}>${opts.drag ? _t('<span class="grip" aria-label="Перетягни, щоб змінити чергу" title="Перетягни вгору-вниз або в інший квадрат">⠿</span>') : ''}
    <button class="chk" data-toggle="${esc(t.id)}" aria-label="${t.done ? _t('Повернути') : _t('Виконано')}"><i></i></button>
    <div class="main" data-open-task="${esc(t.id)}" role="button" tabindex="0"><span class="t">${esc(t.title)}</span>${meta.length ? `<span class="s">${meta.map(m => '<span>' + m + '</span>').join('')}</span>` : ''}</div></div>`;
}
function eventRow(e, opts = {}) {
  const meta = [];
  if (!opts.noDate) meta.push(esc(fmtDate(e.date)));
  if (e.end) meta.push(_t('до ') + esc(e.end));
  if (e.endDate) meta.push(_t('до ') + esc(fmtDate(e.endDate)));
  if (e.src) meta.push((e.gTask ? _t('Завдання Google: ') : 'Google: ') + esc(e.src) + (e.ro && !e.gTask ? _t(' · лише перегляд') : ''));
  if (e.place) meta.push(esc(e.place));
  if (e.section) meta.push(secPill(e.section));
  return `<button class="row" data-open-event="${esc(e.id)}"><span class="time">${esc(e.start || _t('весь день')).replace(_t('весь день'), _t('<small>весь<br>день</small>'))}</span>
    <span class="main"><span class="t">${e.gTask ? '✓ ' : ''}${esc(e.title)}</span>${meta.length ? `<span class="s">${meta.map(m => '<span>' + m + '</span>').join('')}</span>` : ''}</span><i class="dot" style="background:${esc(e.gColor || 'var(--q2)')}"></i></button>`;
}
function noteRow(n) {
  const meta = [];
  if (n.date) meta.push(esc(fmtDate(n.date)));
  if (n.section) meta.push(secPill(n.section));
  if (n.audio) meta.push(_t('голосова · ') + fmtDur(n.duration || 0));
  const pv = (n.text || '').trim().slice(0, 200);
  return `<div class="row nrow">${n.audio ? _t`<button class="play" data-play="${esc(n.audio)}" aria-label="Слухати">${ICON.play}</button>` : ''}
    <div class="main" data-open-note="${esc(n.id)}" role="button" tabindex="0"><span class="t">${esc(n.title || (pv ? pv.split('\n')[0].slice(0, 60) : _t('Голосова нотатка')))}</span>
    ${pv && n.title ? `<span class="pv">${esc(pv)}</span>` : ''}${meta.length ? `<span class="s">${meta.map(m => '<span>' + m + '</span>').join('')}</span>` : ''}</div></div>`;
}
const listOr = (items, empty) => `<div class="list">${items.length ? items.join('') : `<div class="empty">${esc(empty)}</div>`}</div>`;
const byTaskOrder = (a, b) => (a.date || '9999').localeCompare(b.date || '9999') || (a.time || '99').localeCompare(b.time || '99') || (b.important - a.important) || (b.urgent - a.urgent);
const rankOf = t => typeof t.rank === 'number' ? t.rank : 1e15;
// own order (drag by the grip in the matrix or quick list) wins; tasks never moved keep date/time order after them
const byRank = (a, b) => rankOf(a) - rankOf(b) || byTaskOrder(a, b);
const byDateRank = (a, b) => (a.date || '9999').localeCompare(b.date || '9999') || byRank(a, b);
const byEvent = (a, b) => a.date.localeCompare(b.date) || (a.start || '').localeCompare(b.start || '');

/* ---------- living oak ---------- */
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const OAK = { tips: [], timer: 0 };
function season(d = new Date()) { const m = d.getMonth(); return m <= 1 || m === 11 ? 'winter' : m <= 4 ? 'spring' : m <= 7 ? 'summer' : 'autumn'; }
const PAL = {
  spring: ['#8fb84f', '#9cc35a', '#7aa443', '#b2d16b', '#86b04a', '#a6c862'],
  summer: ['#4f6b2e', '#5d7a34', '#3f5a25', '#6f8a3c', '#7d9440', '#47632a'],
  autumn: ['#c08a1e', '#d29a2a', '#a8622a', '#8f4a1e', '#7d8a3c', '#b5762a'],
  winter: ['#8a5a2c', '#9c6b35', '#7a4a22', '#a87a45', '#8f6236', '#6e4420']
};
const isDark = () => document.documentElement.dataset.theme === 'dark' || document.documentElement.dataset.theme !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches;
function oakSvg() {
  const mode = oakMode(); OAK.mono = false;
  if (mode === 'photo') return oakPhoto();
  if (mode !== 'drawn') return oakSchema(mode);
  OAK.ground = 244;
  const R = rng(20261207); const tips = []; const W = 400, H = 260;
  const se = season(); const ML = monthLook(); const leafCols = ML.leaf || PAL[se];
  const doneTotal = S.tasks.filter(t => t.done).length;
  const grow = Math.min(1, doneTotal / 120);
  const density = ((se === 'winter' ? .32 : .55) + (se === 'winter' ? .25 : .45) * grow) * (ML.dens || 1);
  const wx = weatherNow();
  const snowy = wx && (wx.kind === 'snow' || wx.temp <= 0) || se === 'winter' && !wx;
  const br = (x, y, ang, len, w, d) => {
    const a = ang * Math.PI / 180;
    const bend = (R() - .5) * 18;
    const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len;
    const cx = x + Math.cos(a + bend * Math.PI / 180) * len * .55, cy = y + Math.sin(a + bend * Math.PI / 180) * len * .55;
    let h = `<path d="M${x.toFixed(1)} ${y.toFixed(1)}Q${cx.toFixed(1)} ${cy.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}" stroke-width="${w.toFixed(1)}"/>`;
    let kids = '', lv = '';
    if (d > 0) {
      const n = d >= 5 ? 3 : 2;
      for (let i = 0; i < n; i++) {
        let off = n === 3 ? [-1, 0, 1][i] * (30 + R() * 16) : (i ? 1 : -1) * (20 + R() * 22);
        let na = ang + off;
        na = na + (-90 - na) * -0.18;
        if (na > -8) na = -8 - R() * 10; if (na < -172) na = -172 + R() * 10;
        kids += br(x2, y2, na, len * (.7 + R() * .12) * (d === 6 && n === 3 && i !== 1 ? 1.15 : 1), w * .66, d - 1);
      }
    }
    if (d <= 1) {
      tips.push([x2, y2]);
      for (let k = 0; k < 5; k++) {
        const r = 7 + R() * 6, lx = x2 + (R() - .5) * 22, ly = y2 + (R() - .6) * 18, ci = (R() * leafCols.length) | 0, op = .78 + R() * .22, keep = R() < density;
        if (keep) lv += `<circle cx="${lx.toFixed(1)}" cy="${ly.toFixed(1)}" r="${(se === 'winter' ? r * .7 : r).toFixed(1)}" fill="${leafCols[ci]}" fill-opacity="${op.toFixed(2)}"/>`;
      }
      const acorn = R() < .12 * (.4 + grow);
      if (acorn && se !== 'spring') lv += `<ellipse cx="${(x2 + 3).toFixed(1)}" cy="${(y2 + 9).toFixed(1)}" rx="3" ry="4" fill="#8a5a22"/><path d="M${(x2).toFixed(1)} ${(y2 + 6).toFixed(1)}h6" stroke="#5a3a14" stroke-width="2.5"/>`;
      if (snowy && R() < .55) lv += `<ellipse cx="${x2.toFixed(1)}" cy="${(y2 - 2).toFixed(1)}" rx="${(5 + R() * 5).toFixed(1)}" ry="2.6" fill="#fbfbf7"/>`;
      if (se === 'spring' && R() < .25) lv += `<circle cx="${(x2 + (R() - .5) * 14).toFixed(1)}" cy="${(y2 + 4).toFixed(1)}" r="2.2" fill="#e3d56b"/>`;
    }
    const sw = d >= 3 ? ` class="sw" style="transform-origin:${x.toFixed(0)}px ${y.toFixed(0)}px;--a:${(0.6 + R() * 1.4).toFixed(2)}deg;--d:${(4 + R() * 4).toFixed(1)}s;--dl:${(-R() * 6).toFixed(1)}s"` : '';
    return `<g${sw}>${h}${kids}<g stroke="none">${lv}</g></g>`;
  };
  const tree = br(200, 238, -90, 62, 24, 7);
  OAK.tips = tips; OAK.season = se;
  const dark = isDark();
  const night = wx ? !wx.day : dark;
  const flies = dark && (se === 'summer' || se === 'spring') && !(wx && /rain|snow|storm/.test(wx.kind)) ? Array.from({ length: 9 }, () => `<circle class="ff" cx="${40 + R() * 320}" cy="${60 + R() * 160}" r="${1.6 + R() * 1.4}" fill="#ffe28a" style="--t:${5 + R() * 5}s;--x:${(R() - .5) * 60}px;--y:${(R() - .5) * 50}px;animation-delay:${-R() * 8}s;filter:drop-shadow(0 0 4px #ffd75a)"/>`).join('') : '';
  const [back, front] = weatherLayers(wx, night, R);
  const ground = snowy ? `<path d="M20 246q90-10 180-6t180 4v8H20z" fill="#fbfbf7" opacity=".9"/>` : `<path d="M30 244q60-8 120-3t120 2 100-1" stroke="var(--leaf)" stroke-width="2" fill="none" opacity=".5"/>`;
  return _t`<svg class="oak" id="oak" viewBox="-20 -6 ${W + 40} ${H + 6}" preserveAspectRatio="xMidYMax meet" role="button" aria-label="Дуб. Торкнись, щоб подув вітер">
    ${back}<ellipse cx="200" cy="244" rx="150" ry="12" fill="#3a2a14" opacity=".16"/>${ground}
    <path d="M186 240q-14 4-28 4M214 240q16 4 30 3M196 241q-4 6-12 8" stroke="#5a3a1c" stroke-width="5" stroke-linecap="round" fill="none"/>
    <g fill="none" stroke="#5a3a1c" stroke-linecap="round">${tree}</g><g id="falls"></g>${front}${flies}</svg>`;
}

/* photo oak: real photo (morning mist / golden evening) + the same live layers on top */
const OAK_PH = {
  morning: { src: 'img/oak-morning.webp', cx: 200, cy: 112, rx: 180, ry: 95, ground: 306, glow: [214, 150] },
  evening: { src: 'img/oak-evening.webp', cx: 200, cy: 105, rx: 195, ry: 95, ground: 290, glow: [222, 120] }
};
function oakPhoto() {
  const R = rng(20261207); const h = new Date().getHours();
  const P = OAK_PH[h >= 4 && h < 12 ? 'morning' : 'evening'];
  const se = season(); const grow = Math.min(1, S.tasks.filter(t => t.done).length / 120);
  const wx = weatherNow(); const night = wx ? !wx.day : h >= 21 || h < 5;
  const snowy = wx && (wx.kind === 'snow' || wx.temp <= 0) || se === 'winter' && !wx;
  OAK.tips = Array.from({ length: 40 }, () => { const a = R() * Math.PI * 2, r = Math.sqrt(R()); return [P.cx + Math.cos(a) * P.rx * r, P.cy + Math.sin(a) * P.ry * r * .9]; });
  OAK.season = se; OAK.ground = P.ground;
  const f = [`saturate(${(.78 + .32 * grow).toFixed(2)})`, `brightness(${(.94 + .08 * grow).toFixed(2)})`,
    sceneOn() ? monthLook().ph : { spring: 'hue-rotate(-12deg) saturate(1.12) brightness(1.04)', summer: '', autumn: 'sepia(.5) saturate(1.5) hue-rotate(-18deg)', winter: 'grayscale(.75) brightness(1.08) contrast(.92)' }[se],
    night ? 'brightness(.55) saturate(.75)' : ''].join(' ');
  const flies = night && (se === 'summer' || se === 'spring') && !(wx && /rain|snow|storm/.test(wx.kind)) ? Array.from({ length: 9 }, () => `<circle class="ff" cx="${(30 + R() * 340).toFixed(0)}" cy="${(80 + R() * 200).toFixed(0)}" r="${(1.6 + R() * 1.4).toFixed(1)}" fill="#ffe28a" style="--t:${(5 + R() * 5).toFixed(1)}s;--x:${((R() - .5) * 60).toFixed(0)}px;--y:${((R() - .5) * 50).toFixed(0)}px;animation-delay:${(-R() * 8).toFixed(1)}s;filter:drop-shadow(0 0 4px #ffd75a)"/>`).join('') : '';
  let [back, front] = weatherLayers(wx, night, R);
  back = back.replace(/<circle cx="385" cy="15" r="13" fill="var\(--card\)"[^>]*\/>/, '');
  const sc = night ? '#b8c0cc' : '#f4f6f8';
  const snow = snowy ? `<path d="M0 ${P.ground - 6}q100-10 200-4t200 2V320H0z" fill="url(#snowg)"/>` : '';
  return _t`<div class="oakph${night ? ' night' : ''}" role="button" aria-label="Дуб. Торкнись, щоб подув вітер"><img src="${P.src}" alt="" style="filter:${f}" decoding="async">
    <svg class="oak photo" id="oak" viewBox="0 0 400 320" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs><radialGradient id="oglow"><stop offset="0" stop-color="#ffe9a8" stop-opacity=".9"/><stop offset="1" stop-color="#ffe9a8" stop-opacity="0"/></radialGradient>
    <linearGradient id="snowg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sc}" stop-opacity="0"/><stop offset=".5" stop-color="${sc}" stop-opacity="${night ? .2 : .32}"/><stop offset="1" stop-color="${sc}" stop-opacity="${night ? .28 : .45}"/></linearGradient></defs>
    ${night ? '<rect width="400" height="320" fill="#0b1630" opacity=".28"/>' : ''}
    <circle class="glow" cx="${P.glow[0]}" cy="${P.glow[1]}" r="${(70 + 60 * grow).toFixed(0)}" fill="url(#oglow)" opacity="${night ? 0 : (.12 + .4 * grow).toFixed(2)}"/>
    ${back}${snow}<g id="falls"></g>${front}${flies}</svg></div>`;
}

/* schematic «tree of life»: one-tone symbol (crown above, mirrored roots below), colour from the theme.
   variants: ring (коло), knot (вузол-стрічка), bare (просте, без кола). Grows with done tasks, follows seasons. */
const OAK_MODES = [
  ['ring', _t('Коло життя'), _t('крона й коріння вростають у коло')],
  ['knot', _t('Вузол'), _t('стрічкове плетиво, як старовинний оберіг')],
  ['bare', _t('Просте дерево'), _t('кругла крона й коріння, без кола')],
  ['photo', _t('Фото'), _t('справжній дуб, ранок і вечір')],
  ['drawn', _t('Малюнок'), _t('перший намальований дуб')]
];
const oakMode = () => { const m = lsGet('oakMode', 'photo'); return OAK_MODES.some(x => x[0] === m) ? m : 'photo'; };
function oakSchema(v, opt = {}) {
  const R = rng(1203 + v.length * 7);
  const cx = 200, cy = 166, RING = 140;
  const se = season(); const doneAll = S.tasks.filter(t => t.done).length;
  const grow = opt.grow ?? Math.min(1, doneAll / 120);
  const fruit = opt.mini ? 0 : Math.min(12, S.tasks.filter(t => t.done && t.date === todayS()).length);
  const depth = grow < .25 ? 4 : 5;
  const knot = v === 'knot', ring = v !== 'bare';
  // trunk from the crown base (top) to the ground (bot); crown is a wide, tall, lobed dome, roots a smaller one
  const top = 152, bot = 222;
  const ccy = 122, crx = 166, cry = 112;          // crown ellipse (breaks out of the ring at the top and sides)
  const rcy = 224, rrx = 118, rry = 70;           // roots ellipse (smaller than the crown)
  const tips = [], rootTips = [];
  const lobe = (dx, dy, up) => { const t = Math.atan2(dy, dx); return up ? 1 + .07 * Math.cos(5 * t + .6) + .05 * Math.cos(9 * t) : 1 + .06 * Math.cos(4 * t + 1.3); };
  const fit = (x, y, up, d) => {
    const ox = cx, oy = up ? ccy : rcy, rx = up ? crx : rrx, ry = up ? cry : rry;
    const dx = x - ox, dy = y - oy, e = Math.hypot(dx / rx, dy / ry), L = lobe(dx, dy, up) * (1 - d * .05) * (.96 + R() * .06);
    return e > L ? [ox + dx * L / e, oy + dy * L / e] : [x, y];
  };
  const P = n => n.toFixed(1);
  // one half (right), mirrored for perfect symmetry
  const br = (x, y, ang, len, w, d, up, out) => {
    const a = ang * Math.PI / 180;
    let [x2, y2] = fit(x + Math.cos(a) * len, y + Math.sin(a) * len, up, d);
    if (!up && y2 < bot - 4) y2 = bot - 4 + R() * 4;
    const curl = (up ? 1 : -1) * (14 + R() * 8) * (d ? 1 : 1.4);
    const mx = (x + x2) / 2 + Math.cos(a + Math.PI / 2) * curl * .5, my = (y + y2) / 2 + Math.sin(a + Math.PI / 2) * curl * .5;
    out.push(`<path d="M${P(x)} ${P(y)}Q${P(mx)} ${P(my)} ${P(x2)} ${P(y2)}" stroke-width="${P(w)}"/>`);
    if (d > 0) {
      const spread = (up ? 24 : 22) + R() * 10;
      const k = d >= depth - 1 && d > 2 ? 3 : 2;
      for (let i = 0; i < k; i++) {
        const off = k === 3 ? [-1, 0, 1][i] * spread : (i ? 1 : -1) * spread * .8;
        br(x2, y2, ang + off, len * (.74 + R() * .1), Math.max(1.1, w * .64), d - 1, up, out);
      }
    } else (up ? tips : rootTips).push([x2, y2, ang]);
  };
  const half = up => {
    const out = [], y0 = up ? top + 2 : bot - 2;
    const limbs = up ? [[-84, 46, 12, 3], [-58, 52, 11, 8], [-30, 54, 9.5, 12]] : [[80, 30, 8, 4], [46, 38, 8, 9], [14, 40, 7, 14]];
    limbs.forEach(([ang, len, w, ox], i) => {
      const g = [];
      br(cx + ox, y0, ang, len, w, up ? depth - (i === 0 ? 1 : 0) : depth - 1 - (i === 0 ? 1 : 0), up, g);
      const sw = up && !opt.mini ? ` class="sw" style="transform-origin:${cx}px ${y0}px;--a:${(.5 + R() * .7).toFixed(2)}deg;--d:${(5 + R() * 4).toFixed(1)}s;--dl:${(-R() * 6).toFixed(1)}s"` : '';
      out.push(`<g${sw}>${g.join('')}</g>`);
    });
    return out.join('');
  };
  const crown = half(true), roots = half(false);
  const mirror = s => `<g>${s}</g><g transform="translate(${cx * 2} 0) scale(-1 1)">${s}</g>`;
  // thick trunk: flared at the crown and at the roots; braided strands for the knot
  const trunk = knot
    ? [-9, 0, 9].map(o => `<path d="M${cx + o * 1.4} ${bot + 2}C${cx - o * 1.6} ${bot - 22} ${cx + o * 1.6} ${top + 22} ${cx - o * 1.3} ${top - 2}" stroke-width="6.5"/>`).join('')
    : '';
  const trunkFill = knot ? '' : `<path d="M${cx - 15} ${top - 4}C${cx - 13} ${top + 16} ${cx - 14} ${bot - 22} ${cx - 24} ${bot + 2}H${cx + 24}C${cx + 14} ${bot - 22} ${cx + 13} ${top + 16} ${cx + 15} ${top - 4}Z" fill="currentColor"/>`;
  // hollow with an owl that blinks now and then
  const hy = top + 32;
  const hollow = `<ellipse cx="${cx}" cy="${hy}" rx="7.5" ry="11" fill="${knot ? 'currentColor' : '#000'}" fill-opacity="${knot ? 1 : .55}"/>` +
    `<ellipse cx="${cx}" cy="${hy}" rx="9.5" ry="13" fill="none" stroke="currentColor" stroke-width="1.6" opacity="${knot ? 0 : .9}"/>` +
    `<g class="owl" style="transform-origin:${cx}px ${hy - 2}px"><circle cx="${cx - 3}" cy="${hy - 2}" r="2.1"/><circle cx="${cx + 3}" cy="${hy - 2}" r="2.1"/></g>`;
  // leaves: count grows with done tasks; season shapes them
  const dens = { spring: .45, summer: .75, autumn: .5, winter: 0 }[se] * (.35 + .65 * grow);
  const leaf = (x, y, a, sc) => `<path class="lp" d="M0 0c3-5 9-6 13-1c-4 5-10 5-13 1z" transform="translate(${P(x)} ${P(y)}) rotate(${(a + (R() - .5) * 60).toFixed(0)}) scale(${sc.toFixed(2)})" style="animation-delay:${(-R() * 6).toFixed(1)}s"/>`;
  let lv = '', bud = '';
  tips.forEach(([x, y, a]) => {
    for (let k = 0; k < 3; k++) {
      const t = .6 + R() * .38; const bx = cx + (x - cx) * t + (R() - .5) * 14, by = ccy + (y - ccy) * t + (R() - .5) * 14;
      if (R() < dens) lv += leaf(bx, by, a, se === 'spring' ? .7 : 1);
    }
    if (se === 'winter' || !ring) bud += `<circle cx="${P(x)}" cy="${P(y)}" r="${ring ? 2.2 : 2.6}"/>`;
    if (se === 'spring' && R() < .35) bud += `<circle cx="${P(x + (R() - .5) * 18)}" cy="${P(y + 8)}" r="3.4" fill="none" stroke-width="1.3"/>`;
    if (se === 'autumn' && R() < .25) bud += `<circle cx="${P(x - 4)}" cy="${P(y + 10)}" r="2.6"/>`;
  });
  rootTips.forEach(([x, y]) => { bud += `<circle cx="${P(x)}" cy="${P(y)}" r="1.7"/>`; });
  // fruits of the day: one golden seed per task done today, on the crown
  let fr = '';
  for (let i = 0; i < fruit; i++) {
    const [x0, y] = tips[(i * 7 + 3) % tips.length] || [cx, top]; const x = i % 2 ? cx * 2 - x0 : x0;
    fr += `<circle class="fr" cx="${P(cx + (x - cx) * .8)}" cy="${P(ccy + (y - ccy) * .8)}" r="4.2" style="animation-delay:${(i * .15).toFixed(2)}s"/>`;
  }
  const tree = `<g fill="none" stroke-linecap="round" stroke-linejoin="round">${mirror(crown)}${mirror(roots)}${trunk}</g>`;
  // the ring sits behind the tree: crown spills over it, roots stay inside
  let ringSvg = '';
  if (ring) ringSvg = knot
    ? `<circle cx="${cx}" cy="${cy}" r="${RING}" fill="none" stroke-width="7"/>`
    : `<circle cx="${cx}" cy="${cy}" r="${RING}" fill="none" stroke-width="3.4"/><circle cx="${cx}" cy="${cy}" r="${RING + 7}" fill="none" stroke-width="1.1" opacity=".5"/>`;
  const groundLine = `<path d="M${cx - 110} ${bot + 1}q110 -7 220 0" fill="none" stroke-width="1.6" opacity="${ring ? .35 : .55}"/>`;
  const id = opt.mini ? 'm' + v : 's' + v;
  // the crown erases the ring where it spills over it, so the circle is broken, not a hard frame
  const cut = `<mask id="${id}c" maskUnits="userSpaceOnUse" x="0" y="0" width="400" height="320"><rect width="400" height="320" fill="#fff"/><path d="${(() => { let d = ''; for (let i = 0; i <= 48; i++) { const t = Math.PI + i / 48 * Math.PI; const dx = Math.cos(t), dy = Math.sin(t), L = lobe(dx * crx, dy * cry, true) * .9; d += `${i ? 'L' : 'M'}${P(cx + dx * crx * L)} ${P(ccy + dy * cry * L)}`; } return d + 'Z'; })()}" fill="#000"/></mask>`;
  let body;
  if (knot) {
    // stroke everything wide (white) then cut the middle (black): hollow ribbons that merge like a knot
    const thick = s => s.replace(/stroke-width="([\d.]+)"/g, (_, w) => `stroke-width="${(+w * 1.3 + 4.5).toFixed(1)}"`);
    const thin = s => s.replace(/stroke-width="([\d.]+)"/g, (_, w) => `stroke-width="${Math.max(.8, +w * 1.3 + 4.5 - 6).toFixed(1)}"`);
    body = `<defs>${cut}<mask id="${id}k" maskUnits="userSpaceOnUse" x="0" y="0" width="400" height="320"><g stroke="#fff">${thick(tree)}</g><g stroke="#000">${thin(tree)}</g></mask>
      <mask id="${id}r" maskUnits="userSpaceOnUse" x="0" y="0" width="400" height="320"><g stroke="#fff">${thick(ringSvg)}</g><g stroke="#000">${thin(ringSvg)}</g></mask></defs>
      <g mask="url(#${id}c)"><rect width="400" height="320" fill="currentColor" mask="url(#${id}r)"/></g>
      <rect width="400" height="320" fill="currentColor" mask="url(#${id}k)"/>`;
  } else body = `<defs>${cut}</defs><g stroke="currentColor"><g mask="url(#${id}c)">${ringSvg}</g>${groundLine}${tree}</g>${trunkFill}`;
  if (!opt.mini) { OAK.tips = tips.flatMap(([x, y]) => [[cx + (x - cx) * .8, ccy + (y - ccy) * .8], [cx - (x - cx) * .8, ccy + (y - ccy) * .8]]); OAK.season = se; OAK.ground = bot; OAK.mono = true; }
  const dots = ring && !knot ? Array.from({ length: 24 }, (_, i) => { const a = i / 24 * Math.PI * 2; return `<circle cx="${P(cx + Math.cos(a) * (RING + 7))}" cy="${P(cy + Math.sin(a) * (RING + 7))}" r="1.8"/>`; }).join('') : '';
  const snow = se === 'winter' && !opt.mini ? Array.from({ length: 14 }, () => `<circle class="flake" cx="${(cx - 130 + R() * 260).toFixed(0)}" cy="10" r="${(1.2 + R() * 1.4).toFixed(1)}" style="--t:${(7 + R() * 5).toFixed(1)}s;--x:${((R() - .5) * 30).toFixed(0)}px;animation-delay:${(-R() * 9).toFixed(1)}s"/>`).join('') : '';
  return `<svg class="oak schema${opt.mini ? ' mini' : ''}"${opt.mini ? '' : _t(' id="oak" role="button" aria-label="Дерево життя. Торкнись, щоб подув вітер"')} viewBox="0 0 400 320" preserveAspectRatio="xMidYMid meet">
    ${opt.mini ? '' : `<ellipse class="aura" cx="${cx}" cy="${ccy}" rx="${(90 + 60 * grow).toFixed(0)}" ry="${(70 + 40 * grow).toFixed(0)}" opacity="${(.06 + .1 * grow).toFixed(2)}"/>`}
    ${body}<g fill="currentColor" stroke="none"><g mask="url(#${id}c)">${dots}</g>${mirror(lv)}</g><g fill="currentColor" stroke="currentColor">${mirror(bud)}</g>
    ${hollow.replace('<g class="owl"', '<g class="owl" fill="var(--gold)"')}
    <g fill="var(--gold)">${fr}</g>${snow ? `<g fill="currentColor" opacity=".5">${snow}</g>` : ''}${opt.mini ? '' : '<g id="falls"></g>'}</svg>`;
}
/* oakPicker(): «Вигляд дерева» sheet, see the tree block near the end */

/* ---------- weather over the oak (Open-Meteo, no key) ---------- */
function weatherNow() { try { const w = JSON.parse(lsGet('wx', 'null')); return w && Date.now() - w.at < 6 * 3600e3 ? w : null; } catch (e) { return null; } }
function wxKind(code) {
  if (code === 0 || code === 1) return 'clear'; if (code <= 3) return 'clouds'; if (code === 45 || code === 48) return 'fog';
  if (code >= 95) return 'storm'; if (code >= 71 && code <= 77 || code === 85 || code === 86) return 'snow'; return 'rain';
}
const WX_NAME = { clear: _t('ясно'), clouds: _t('хмарно'), fog: _t('туман'), rain: _t('дощ'), snow: _t('сніг'), storm: _t('гроза') };
async function fetchWeather(force) {
  const loc = lsGet('wxLoc'); if (!loc || !navigator.onLine) return;
  const w = weatherNow(); if (!force && w && Date.now() - w.at < 30 * 60e3) return;
  try {
    const [la, lo] = loc.split(',');
    const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${la}&longitude=${lo}&current=temperature_2m,weather_code,is_day&timezone=auto`);
    const j = await r.json(); const c = j.current;
    lsSet('wx', JSON.stringify({ at: Date.now(), temp: Math.round(c.temperature_2m), kind: wxKind(c.weather_code), day: !!c.is_day }));
    if (ui.view === 'today' && !sheetStack.length) render();
  } catch (e) {}
}
function askWeather() {
  if (!navigator.geolocation) { toast(_t('Браузер не дає визначити місце')); return; }
  navigator.geolocation.getCurrentPosition(p => {
    lsSet('wxLoc', p.coords.latitude.toFixed(2) + ',' + p.coords.longitude.toFixed(2)); fetchWeather(true);
  }, () => toast(_t('Без доступу до місця погоду не показати')), { timeout: 15000, maximumAge: 3600e3 });
}
function weatherLayers(wx, night, R) {
  if (!wx) return ['', ''];
  let back = '', front = '';
  const sky = (wx.kind === 'clear' || wx.kind === 'clouds');
  if (sky && !night) back += `<g class="sun"><circle cx="392" cy="20" r="16" fill="#f2c14e" opacity=".85"/>${Array.from({ length: 10 }, (_, i) => `<path d="M392 -2v-7" stroke="#f2c14e" stroke-width="3" stroke-linecap="round" opacity=".6" transform="rotate(${i * 36} 392 20)"/>`).join('')}</g>`;
  if (sky && night) back += `<circle cx="392" cy="20" r="14" fill="#f3e6b8"/><circle cx="385" cy="15" r="13" fill="var(--card)" opacity=".95"/>` + Array.from({ length: 8 }, () => `<circle cx="${(R() * 400).toFixed(0)}" cy="${(R() * 70).toFixed(0)}" r="1.3" fill="#f3e6b8" class="tw" style="animation-delay:${(-R() * 3).toFixed(1)}s"/>`).join('');
  // soft clouds and fog: radial-gradient blobs (no hard edges, no blur filters), dimmer at night / in dark theme
  const dim = night || matchMedia('(prefers-color-scheme: dark)').matches && document.documentElement.dataset.theme !== 'light' || document.documentElement.dataset.theme === 'dark';
  const dk = /rain|storm/.test(wx.kind);
  const cc = dk ? '#8a8f96' : dim ? '#9ea4ad' : '#ffffff', fc = dim ? '#8d95a3' : '#eef0f2';
  back += `<defs><radialGradient id="wxcloud"><stop offset="0" stop-color="${cc}" stop-opacity="${dim || dk ? .55 : .85}"/><stop offset=".55" stop-color="${cc}" stop-opacity="${dim || dk ? .3 : .5}"/><stop offset="1" stop-color="${cc}" stop-opacity="0"/></radialGradient>
    <radialGradient id="wxfog"><stop offset="0" stop-color="${fc}" stop-opacity="${dim ? .22 : .38}"/><stop offset=".6" stop-color="${fc}" stop-opacity="${dim ? .1 : .18}"/><stop offset="1" stop-color="${fc}" stop-opacity="0"/></radialGradient></defs>`;
  const clouds = wx.kind === 'clear' ? 0 : wx.kind === 'clouds' ? 2 : wx.kind === 'fog' ? 0 : 3;
  for (let i = 0; i < clouds; i++) {
    const x = 20 + R() * 360, y = 8 + R() * 14;
    back += `<g class="cloud" style="--t:${(40 + R() * 30).toFixed(0)}s;animation-delay:${(-R() * 40).toFixed(0)}s" fill="url(#wxcloud)"><ellipse cx="${x}" cy="${y}" rx="52" ry="20"/><ellipse cx="${x + 22}" cy="${y - 9}" rx="32" ry="17"/><ellipse cx="${x - 20}" cy="${y - 4}" rx="28" ry="14"/></g>`;
  }
  if (wx.kind === 'rain' || wx.kind === 'storm') front += `<g stroke="#7f9bb8" stroke-width="1.6" stroke-linecap="round" opacity=".7">` + Array.from({ length: 34 }, () => `<path class="drop" d="M${(R() * 420 - 10).toFixed(0)} -10l-4 14" style="--t:${(.7 + R() * .5).toFixed(2)}s;animation-delay:${(-R() * 1.2).toFixed(2)}s"/>`).join('') + `</g>`;
  if (wx.kind === 'storm') front += `<rect class="flash" x="-20" y="-6" width="440" height="266" fill="#fff"/>`;
  if (wx.kind === 'snow') front += `<g fill="#ffffff">` + Array.from({ length: 30 }, () => `<circle class="flake" cx="${(R() * 420 - 10).toFixed(0)}" cy="-8" r="${(1.4 + R() * 2).toFixed(1)}" style="--t:${(5 + R() * 5).toFixed(1)}s;--x:${((R() - .5) * 40).toFixed(0)}px;animation-delay:${(-R() * 9).toFixed(1)}s"/>`).join('') + `</g>`;
  if (wx.kind === 'fog') front += `<g fill="url(#wxfog)">` + Array.from({ length: 5 }, (_, i) => `<ellipse class="cloud" cx="${(60 + R() * 280).toFixed(0)}" cy="${(150 + i * 32 + R() * 10).toFixed(0)}" rx="${(230 + R() * 80).toFixed(0)}" ry="${(30 + R() * 14).toFixed(0)}" style="--t:${30 + i * 9}s;animation-delay:${(-R() * 30).toFixed(0)}s"/>`).join('') + `</g>`;
  return [back, front];
}
function dropLeaf(n = 1) {
  const g = document.getElementById('falls'); if (!g || !OAK.tips.length || OAK.noFall) return;
  for (let i = 0; i < n; i++) {
    if (g.childElementCount > 14) return;
    const [x, y] = OAK.tips[(Math.random() * OAK.tips.length) | 0];
    const fk = OAK.fallKind || (OAK.mono && OAK.season === 'winter' ? 'snow' : 'leaf');
    const pal = OAK.fallCols || PAL[OAK.season || 'summer']; const c = OAK.mono ? 'currentColor' : fk === 'snow' ? '#fbfbf7' : pal[(Math.random() * pal.length) | 0];
    const el = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    el.setAttribute('d', fk === 'snow' ? `M${x} ${y}m-2 0a2 2 0 1 0 4 0a2 2 0 1 0-4 0z` : fk === 'petal' ? `M${x} ${y}c2-3 6-3 6 0c0 3-4 3-6 0z` : `M${x} ${y}c4-6 10-6 12 0c-2 6-8 7-12 0z`); el.setAttribute('fill', c);
    el.setAttribute('class', 'fl'); el.style.transformBox = 'fill-box'; el.style.transformOrigin = 'center';
    el.style.setProperty('--x', ((Math.random() - .4) * 120).toFixed(0) + 'px');
    el.style.setProperty('--y', ((OAK.ground || 244) - y + 4 + Math.random() * 14).toFixed(0) + 'px');
    el.style.setProperty('--r', ((Math.random() - .5) * 900).toFixed(0) + 'deg');
    el.style.setProperty('--t', (4 + Math.random() * 4).toFixed(1) + 's');
    el.addEventListener('animationend', () => el.remove());
    g.appendChild(el);
  }
}
function startOak() {
  clearInterval(OAK.timer);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  OAK.timer = setInterval(() => { if (!document.getElementById('oak')) { clearInterval(OAK.timer); return; } if (!document.hidden) dropLeaf(1); }, OAK.fallEvery || 3800);
}
function gust() {
  const o = document.getElementById('oak'); if (!o) return;
  o.classList.remove('gust'); void o.getBBox(); o.classList.add('gust');
  setTimeout(() => o.classList.remove('gust'), 1700);
  dropLeaf(6); try { buzz(12); } catch (e) {}
}
function spark(el) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const r = el.getBoundingClientRect(); const s = document.createElement('div'); s.className = 'spark';
  s.style.left = (r.left + r.width / 2 - 9) + 'px'; s.style.top = (r.top + r.height / 2 - 9) + 'px';
  s.style.setProperty('--x', ((Math.random() - .5) * 50).toFixed(0) + 'px');
  s.innerHTML = '<svg viewBox="0 0 20 20"><path d="M3 17C3 8 9 3 17 3c0 8-5 14-14 14z" fill="#6f8a3c"/><path d="M3 17 13 7" stroke="#3f5a25" stroke-width="1.5"/></svg>';
  document.body.appendChild(s); setTimeout(() => s.remove(), 1000);
  try { buzz(10); } catch (e) {}
}

/* ---------- bookmarks (plugins): habits, shopping, car, birthdays, diary ---------- */
const PLUGINS = [
  { k: 'habits', name: _t('Звички'), hint: _t('щоденні позначки і серії'), c: '#4f6b2e' },
  { k: 'shopping', name: _t('Покупки'), hint: _t('на сьогодні й довгострокові'), c: '#b07a12' },
  { k: 'money', name: _t('Фінанси'), hint: _t('чеки й витрати по категоріях'), c: '#2f6b5a' },
  { k: 'car', name: _t('Авто'), hint: _t('витрати, пробіг, пальне'), c: '#35577a' },
  { k: 'bdays', name: _t('Дні народження'), hint: _t('родина й друзі'), c: '#a8322a' },
  { k: 'dates', name: _t('Важливі дати'), hint: _t('річниці, оплати, техогляд: нагадаю завчасно'), c: '#6b4a8a' },
  { k: 'diary', name: _t('Щоденник'), hint: _t('один рядок на день'), c: '#8e4ec6' }
];
const X = k => (S.extra[k] = S.extra[k] || ({ habits: { list: [] }, shopping: { list: [] }, car: { list: [] }, bdays: { list: [] }, dates: { list: [] }, diary: { days: {} }, money: { cats: [], list: [] }, plugins: { on: ['habits', 'shopping', 'money', 'car', 'bdays', 'diary'], money: 1 } })[k] || {});
const saveX = async k => { await dbPut('extra', { id: k, data: X(k) }); };
const plugOn = k => X('plugins').on.includes(k);
const UAH = n => (Math.round(n * 100) / 100).toLocaleString(LOC) + _t(' грн');
function habitStreak(h) { let n = 0, d = todayS(); if (!h.days.includes(d)) d = addDays(d, -1); while (h.days.includes(d)) { n++; d = addDays(d, -1); } return n; }
function nextBday(b) {
  const t = parseD(todayS()); let d = new Date(t.getFullYear(), b.m - 1, b.d); if (d < t) d = new Date(t.getFullYear() + 1, b.m - 1, b.d);
  return { date: ymd(d), days: Math.round((d - t) / 864e5), age: b.y ? d.getFullYear() - b.y : null };
}
const bdayWord = n => n === 0 ? _t('сьогодні') : n === 1 ? _t('завтра') : _t`через ${n} дн.`;
function todayPlugins() {
  let h = '';
  const on = X('plugins').on;
  if (on.includes('bdays')) {
    const soon = X('bdays').list.map(b => ({ b, n: nextBday(b) })).filter(x => x.n.days <= 7).sort((a, b) => a.n.days - b.n.days);
    if (soon.length) h += _t`<h2>Дні народження</h2><div class="list">${soon.map(({ b, n }) => `<button class="row" data-plug="bdays"><span class="main"><span class="t">${esc(b.name)}</span><span class="s"><span${n.days === 0 ? ' class="over"' : ''}>${bdayWord(n.days)}</span>${n.age ? _t`<span>виповнюється ${n.age}</span>` : ''}</span></span></button>`).join('')}</div>`;
  }
  h += todayDates();
  if (on.includes('habits') && X('habits').list.length) {
    const t = todayS();
    h += _t`<h2>Звички сьогодні</h2><div class="list">${X('habits').list.map(x => _t`<div class="row${x.days.includes(t) ? ' done' : ''}" data-rx="habits:${esc(x.id)}"><span class="grip" aria-label="Перетягни, щоб змінити порядок">⠿</span><button class="chk" data-habit="${esc(x.id)}" aria-label="Позначити"><i></i></button><span class="main"><span class="t">${esc(x.name)}</span><span class="s"><span>серія: ${habitStreak(x)}</span></span></span></div>`).join('')}</div>`;
  }
  if (on.includes('shopping')) {
    const L = X('shopping').list.filter(x => !x.done && (x.when || 'today') === 'today');
    // shown in the quick list block above (quickToday)
  }
  if (on.includes('diary')) {
    const dd = X('diary').days; const t = todayS();
    const yr = addDays(t, -365), mo = ymd(new Date(new Date().getFullYear(), new Date().getMonth() - 1, new Date().getDate()));
    const mem = [[yr, _t('рік тому')], [mo, _t('місяць тому')], [addDays(t, -7), _t('тиждень тому')]].filter(([d]) => dd[d]);
    h += _t`<h2>Рядок про сьогодні</h2><div class="list"><div class="row" style="flex-wrap:wrap"><input class="in" id="diaryIn" value="${esc(dd[t] || '')}" placeholder="Що сьогодні було головним?" enterkeyhint="done" style="border:0;background:none;padding:6px 0;flex:1"><button class="ib dmic" data-dtoday aria-label="Надиктувати рядок">${ICON.mic}</button><button class="btn" data-diarysave style="min-height:40px">Записати</button></div>
      <div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn" data-dnew="text" style="flex:1">Довгий запис</button><button class="btn" data-dnew="voice" style="flex:1">Голосова замітка</button></div>
      ${(DIA().list.filter(x => x.date === t)).sort((a, b) => (a.created || '').localeCompare(b.created || '')).map(diaryRow).join('')}
      ${mem.map(([d, w]) => _t`<div class="row"><span class="main"><span class="s"><span>Цей день ${w}</span></span><span class="t" style="font:italic 600 19px/1.3 var(--serif)">${esc(dd[d])}</span></span></div>`).join('')}</div>`;
  }
  const marks = PLUGINS.filter(p => on.includes(p.k) && p.k !== 'diary');
  if (marks.length) h += `<div class="ribbons">${marks.map(p => `<button class="ribbon" data-plug="${p.k}" style="--c:${p.c}">${esc(p.name)}</button>`).join('')}</div>`;
  return h;
}
function vBookmarks() {
  const p = ui.plug && PLUGINS.find(x => x.k === ui.plug);
  if (!p) {
    const on = X('plugins').on;
    return _t`<p class="qhint" style="margin:0 0 10px">Закладки це маленькі додатки всередині книги. Вмикай потрібні, і вони зʼявляться на сторінці «Сьогодні».</p><div class="list">${PLUGINS.map(x => _t`<div class="row"><i class="dot" style="background:${x.c};width:14px;height:14px"></i><button class="main" data-plug="${x.k}" style="border:0;background:none;text-align:left;padding:0"><span class="t">${esc(x.name)}</span><span class="s"><span>${esc(x.hint)}</span></span></button>
      <label class="sw-tog"><input type="checkbox" data-plugon="${x.k}" ${on.includes(x.k) ? 'checked' : ''} aria-label="Увімкнути ${esc(x.name)}"><span></span></label></div>`).join('')}</div>`;
  }
  const back = _t`<div class="chips"><button class="chip" data-plugback>${ICON.l.replace('<svg', '<svg width="18" height="18"')}Усі закладки</button></div>`;
  const form = (inner, btn = _t('Додати')) => `<form class="list addf" data-addf="${p.k}" style="padding:10px;display:grid;gap:8px">${inner}<button class="btn pri">${btn}</button></form>`;
  if (p.k === 'habits') {
    const t = todayS(); const days = Array.from({ length: 7 }, (_, i) => addDays(t, i - 6));
    return back + form(_t`<input class="in" name="name" placeholder="Нова звичка: зарядка, вода, читання…" required>`) + _t`<h2>Мої звички</h2>` +
      listOr(X('habits').list.map(x => _t`<div class="row" data-rx="habits:${esc(x.id)}"><span class="grip" aria-label="Перетягни, щоб змінити порядок">⠿</span><span class="main"><span class="t">${esc(x.name)}</span><span class="s"><span>серія: ${habitStreak(x)} · всього: ${x.days.length}</span></span>
      <span style="display:flex;gap:4px;margin-top:6px">${days.map(d => `<button class="hd${x.days.includes(d) ? ' on' : ''}" data-habit="${esc(x.id)}" data-hday="${d}" aria-label="${esc(fmtDate(d))}">${WD[(parseD(d).getDay() + 6) % 7]}</button>`).join('')}</span></span>
      <button class="ib" data-xdel="habits:${esc(x.id)}" aria-label="Видалити">${ICON.x}</button></div>`), _t('Додай першу звичку.'));
  }
  if (p.k === 'shopping') return back + shopView();
  if (p.k === 'money') return back + finView();
  if (p.k === 'car') {
    const L = X('car').list.slice().sort((a, b) => b.date.localeCompare(a.date) || (b.odo || 0) - (a.odo || 0));
    const y = String(new Date().getFullYear()), mth = todayS().slice(0, 7);
    const sum = f => L.filter(f).reduce((s, x) => s + (+x.amount || 0), 0);
    const fills = L.filter(x => (x.kind === 'Пальне' || x.kind === _t('Пальне')) && x.odo && x.liters).sort((a, b) => a.odo - b.odo);
    let cons = '';
    if (fills.length >= 2) { const km = fills[fills.length - 1].odo - fills[0].odo, l = fills.slice(1).reduce((s, x) => s + +x.liters, 0); if (km > 0) cons = (l / km * 100).toFixed(1) + _t(' л/100 км'); }
    const lastOdo = L.find(x => x.odo);
    return back + _t`<div class="two" style="margin-bottom:10px"><div class="list" style="padding:12px"><div class="qhint">Цей місяць</div><b style="font:700 26px/1.1 var(--serif)">${UAH(sum(x => x.date.startsWith(mth)))}</b></div><div class="list" style="padding:12px"><div class="qhint">Цей рік</div><b style="font:700 26px/1.1 var(--serif)">${UAH(sum(x => x.date.startsWith(y)))}</b></div></div>
      <p class="qhint" style="margin:0 0 10px">${lastOdo ? _t('Пробіг: ') + (+lastOdo.odo).toLocaleString(LOC) + _t(' км. ') : ''}${cons ? _t('Середня витрата: ') + cons + '.' : _t('Для розрахунку витрати пального вказуй пробіг і літри при заправці.')}</p>` +
      form(_t`<div class="two"><select class="in" name="kind"><option>Пальне</option><option>Сервіс</option><option>Запчастини</option><option>Мийка</option><option>Страховка</option><option>Інше</option></select><input class="in" name="amount" type="number" inputmode="decimal" step="0.01" placeholder="Сума, грн" required></div>
      <div class="two"><input class="in" name="odo" type="number" inputmode="numeric" placeholder="Пробіг, км"><input class="in" name="liters" type="number" inputmode="decimal" step="0.01" placeholder="Літри"></div>
      <div class="two"><input class="in" name="date" type="date" value="${todayS()}"><input class="in" name="note" placeholder="Нотатка"></div>`) +
      _t`<h2>Історія</h2>` + listOr(L.slice(0, 200).map(x => _t`<div class="row"><span class="main"><span class="t">${esc(x.kind)} · ${UAH(+x.amount)}</span><span class="s"><span>${esc(fmtDate(x.date))}</span>${x.odo ? _t`<span>${(+x.odo).toLocaleString(LOC)} км</span>` : ''}${x.liters ? _t`<span>${esc(x.liters)} л</span>` : ''}${x.note ? `<span>${esc(x.note)}</span>` : ''}</span></span><button class="ib" data-xdel="car:${esc(x.id)}" aria-label="Видалити">${ICON.x}</button></div>`), _t('Записів ще немає.'));
  }
  if (p.k === 'bdays') {
    const L = X('bdays').list.map(b => ({ b, n: nextBday(b) })).sort((a, b) => a.n.days - b.n.days);
    return back + form(_t`<input class="in" name="name" placeholder="Імʼя" required><div class="two"><input class="in" name="date" type="date" required><input class="in" name="noyear" type="hidden"></div><p class="qhint" style="margin:0">Рік народження необовʼязковий: якщо невідомий, вибери будь-який рік і зніми галочку.</p><label class="row" style="min-height:40px;padding:0"><input type="checkbox" name="hasyear" checked style="width:22px;height:22px"><span class="main">Рік народження відомий</span></label>`) +
      _t`<h2>Найближчі</h2>` + listOr(L.map(({ b, n }) => _t`<div class="row"><span class="main"><span class="t">${esc(b.name)}</span><span class="s"><span>${b.d} ${MONTHS_G[b.m - 1]}</span><span${n.days <= 7 ? ' class="over"' : ''}>${bdayWord(n.days)}</span>${n.age ? _t`<span>виповнюється ${n.age}</span>` : ''}</span></span><button class="ib" data-xdel="bdays:${esc(b.id)}" aria-label="Видалити">${ICON.x}</button></div>`), _t('Додай дні народження родини й друзів.'));
  }
  if (p.k === 'dates') return back + datesView();
  if (p.k === 'diary') return back + vDiary();
  return back;
}
async function plugSubmit(f) {
  const k = f.dataset.addf; const fd = new FormData(f);
  if (k === 'habits') X('habits').list.push({ id: uid(), name: String(fd.get('name')).trim(), days: [] });
  if (k === 'shopping') String(fd.get('name')).split(/[,\n]/).map(s => s.trim()).filter(Boolean).forEach(n => X('shopping').list.push({ id: uid(), name: n, done: false, when: ui.shopTab || 'today', cat: shopGuess(n) }));
  if (k === 'car') X('car').list.push({ id: uid(), kind: fd.get('kind'), amount: +fd.get('amount'), odo: +fd.get('odo') || 0, liters: +fd.get('liters') || 0, date: fd.get('date') || todayS(), note: String(fd.get('note') || '').trim() });
  if (k === 'bdays') { const d = parseD(fd.get('date')); X('bdays').list.push({ id: uid(), name: String(fd.get('name')).trim(), d: d.getDate(), m: d.getMonth() + 1, y: fd.get('hasyear') ? d.getFullYear() : 0 }); }
  await saveX(k); render(); toast(_t('Додано'));
}
async function plugClick(d, el) {
  if (await finClick(d, el)) return true;
  if (d.plug) { ui.plug = d.plug; go('bookmarks'); render(); window.scrollTo(0, 0); return true; }
  if ('plugback' in d) { ui.plug = null; render(); return true; }
  if (d.plugon) { const on = new Set(X('plugins').on); el.checked ? on.add(d.plugon) : on.delete(d.plugon); X('plugins').on = PLUGINS.map(p => p.k).filter(k => on.has(k)); await saveX('plugins'); return true; }
  if (d.habit) { const h = X('habits').list.find(x => x.id === d.habit); if (!h) return true; const day = d.hday || todayS(); const i = h.days.indexOf(day); if (i >= 0) h.days.splice(i, 1); else { h.days.push(day); spark(el); } await saveX('habits'); render(); return true; }
  if (d.shop) { const x = X('shopping').list.find(x => x.id === d.shop); if (x) { x.done = !x.done; await saveX('shopping'); render(); } return true; }
  if ('shopclear' in d) { X('shopping').list = X('shopping').list.filter(x => !x.done); await saveX('shopping'); render(); return true; }
  if (d.xdel) { const [k, id] = d.xdel.split(':'); if (!await confirmBox(_t('Видалити запис?'), _t('Видалити'))) return true; X(k).list = X(k).list.filter(x => x.id !== id); await saveX(k); render(); return true; }
  if ('diarysave' in d) { const v = $('#diaryIn').value.trim(); const dd = X('diary').days; if (v) dd[todayS()] = v; else delete dd[todayS()]; await saveX('diary'); toast(_t('Записано')); return true; }
  return false;
}

/* ---------- views ---------- */
const ORDER = ['today', 'calendar', 'tasks', 'matrix', 'book', 'notes', 'sections', 'bookmarks'];
function turn(el, dir) {
  if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches || Date.now() - (ui.flipAt || 0) < 900) return;
  el.classList.remove('turnF', 'turnB'); void el.offsetWidth; el.classList.add(dir > 0 ? 'turnF' : 'turnB');
  el.addEventListener('animationend', () => el.classList.remove('turnF', 'turnB'), { once: true });
}
const TITLES = { quick: _t('На сьогодні'), today: _t('Сьогодні'), calendar: _t('Календар'), tasks: _t('Справи'), matrix: _t('Матриця'), notes: _t('Нотатки'), sections: _t('Розділи'), bookmarks: _t('Закладки') };
function render() {
  const v = ui.view;
  $('#ttl').textContent = v === 'sections' && ui.secOpen ? (secById(ui.secOpen)?.name || _t('Розділ')) : v === 'bookmarks' && ui.plug ? PLUGINS.find(p => p.k === ui.plug).name : TITLES[v];
  document.querySelectorAll('#tabs a').forEach(a => a.classList.toggle('on', a.dataset.v === v));
  const html = ({ quick: vQuick, today: vToday, calendar: vCalendar, tasks: vTasks, matrix: vMatrix, notes: vNotes, sections: vSections, bookmarks: vBookmarks, book: vBook })[v]();
  const vEl = $('#view'); qkKeep();
  vEl.innerHTML = (memOnly ? _t`<div class="warn" style="margin-bottom:12px">Цей браузер не дає зберігати дані (IndexedDB недоступний). Зміни зникнуть після закриття. Відкрий застосунок за звичайним посиланням у Safari чи Chrome.</div>` : '') + html;
  if (v === 'today') { startOak(); fetchWeather(false); }
  afterRender(v);
  clearTimeout(render.t); render.t = setTimeout(syncSwState, 800);
}
function vToday() {
  const t = todayS(); const d = new Date();
  const open = S.tasks.filter(x => !x.done);
  const overdue = open.filter(x => x.date && x.date < t).sort(byTaskOrder);
  const todays = S.tasks.filter(x => x.date === t).sort((a, b) => a.done - b.done || byTaskOrder(a, b));
  const q1 = open.filter(x => !x.proj && x.important && x.urgent && x.date !== t && !(x.date && x.date < t)).sort(byRank);
  const evs = S.events.filter(e => e.date >= t && e.date <= addDays(t, 7)).sort(byEvent).slice(0, 8);
  const notes = S.notes.filter(n => n.date === t);
  const left = todays.filter(x => !x.done).length + overdue.length;
  const doneToday = todays.filter(x => x.done).length;
  return _t`<div class="page"><div class="hero"><div><b>${dayMon(d)}</b><span>${WDL[d.getDay()]}</span></div>
    <div class="tally">${left ? _t`залишилось: ${left}` : todays.length ? _t('усе зроблено') : _t('тиха сторінка')}${doneToday ? _t`<br>виконано: ${doneToday}` : ''}
    <br><button class="wxchip" data-wx>${(w => w ? `${w.temp > 0 ? '+' : ''}${w.temp}° · ${WX_NAME[w.kind]}` : _t('погода?'))(weatherNow())}</button></div></div>
    <div class="oakwrap">${oakDecor(oakSvg())}<button class="oaktog" data-oakmode aria-label="Змінити вигляд дерева">${treeLabel()} ▾</button></div>${underOak()}</div>
    ${quickToday()}
    ${typeof wisdomToday === 'function' ? wisdomToday() : ''}
    ${overdue.length ? _t`<h2 style="color:var(--acc)">Прострочені</h2>${listOr(overdue.map(x => taskRow(x)), '')}` : ''}
    <h2>Найважливіше: зробити зараз</h2>${listOr(q1.map(x => taskRow(x, { noFlags: true })), _t('Немає інших важливих і термінових справ.'))}
    <h2>Найближчі події</h2>${listOr(evs.map(e => eventRow(e)), _t('Подій на тиждень немає.'))}
    ${notes.length ? _t`<h2>Нотатки на сьогодні</h2>${listOr(notes.map(noteRow), '')}` : ''}
    ${tripsToday()}${typeof goalsToday === 'function' ? goalsToday() : ''}${moodToday()}${typeof bodyToday === 'function' ? bodyToday() : ''}${todayPlugins()}${backupNudge()}`;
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
  S.events.forEach(x => { const k = 'e' + (x.gColor || ''); add(x.date, k); if (x.endDate) for (let d = addDays(x.date, 1), i = 0; d <= x.endDate && i < 62; d = addDays(d, 1), i++) add(d, k); });
  S.notes.forEach(x => x.date && add(x.date, 'n'));
  let cells = WD.map(w => `<div class="wd">${w}</div>`).join('');
  const weeks = Math.ceil((off + new Date(y, m, 0).getDate()) / 7);
  for (let i = 0; i < weeks * 7; i++) {
    const d = new Date(start); d.setDate(start.getDate() + i); const s = ymd(d);
    const mk = mark[s] ? [...mark[s]].sort().slice(0, 5).map(k => k[0] === 'e' && k.length > 1 ? `<i class="e" style="background:${esc(k.slice(1))}"></i>` : `<i class="${k}"></i>`).join('') : '';
    cells += `<button class="day${d.getMonth() !== m - 1 ? ' out' : ''}${s === t ? ' today' : ''}${s === ui.calSel ? ' sel' : ''}" data-day="${s}" aria-label="${dayMon(d)}">${d.getDate()}<span class="ds">${mk}</span></button>`;
  }
  const sel = ui.calSel;
  const evs = S.events.filter(e => e.date === sel || (e.endDate && e.date <= sel && sel <= e.endDate)).sort(byEvent);
  const tks = S.tasks.filter(x => x.date === sel).sort((a, b) => a.done - b.done || byTaskOrder(a, b));
  const nts = S.notes.filter(n => n.date === sel);
  const sd = parseD(sel);
  return _t`<div class="calhead"><button class="ib" data-mon="-1" aria-label="Попередній місяць">${ICON.l}</button><b>${MONTHS[m - 1]} ${y}</b>
    <button class="chip" data-gotoday>Сьогодні</button><button class="ib" id="syncBtn" data-gsyncbtn data-st="${esc(G.badge || '')}" aria-label="Оновити з Google Календаря">↻</button><button class="ib" data-mon="1" aria-label="Наступний місяць">${ICON.r}</button></div>
    <div class="grid">${cells}</div>
    <h2 style="color:var(--ink);font-size:18px">${dayMon(sd)}, ${WDL[sd.getDay()]}</h2>
    <h2>Події</h2>${listOr(evs.map(e => eventRow(e, { noDate: true })), _t('Подій немає.'))}
    <h2>Справи</h2>${listOr(tks.map(x => taskRow(x, { noDate: true })), _t('Справ немає.'))}
    ${nts.length ? _t`<h2>Нотатки</h2>${listOr(nts.map(noteRow), '')}` : ''}`;
}
function secChips(cur, attr) {
  return _t`<div class="chips"><button class="chip${cur === 'all' ? ' on' : ''}" ${attr}="all">Усі</button>` +
    S.sections.slice().sort((a, b) => a.order - b.order).map(s => `<button class="chip${cur === s.id ? ' on' : ''}" ${attr}="${esc(s.id)}"><i class="dot" style="background:${esc(s.color)}"></i>${esc(s.name)}</button>`).join('') +
    _t`<button class="chip${cur === 'none' ? ' on' : ''}" ${attr}="none">Без розділу</button></div>`;
}
const secFilter = (arr, cur) => cur === 'all' ? arr : cur === 'none' ? arr.filter(x => !x.section) : arr.filter(x => x.section === cur);
function vTasks() {
  if (ui.proj) return vProject();
  const t = todayS();
  const list = secFilter(S.tasks, ui.taskSec);
  const projs = list.filter(x => x.proj && !x.done).sort(byProj);
  const open = list.filter(x => !x.done && !x.proj && !(x.parent && !x.date && projById(x.parent)));
  const groups = [
    [_t('Проєкти'), projs],
    [_t('Прострочені'), open.filter(x => x.date && x.date < t)],
    [_t('Сьогодні'), open.filter(x => x.date === t)],
    [_t('Заплановані'), open.filter(x => x.date && x.date > t)],
    [_t('Без дати'), open.filter(x => !x.date)]
  ];
  const done = list.filter(x => x.done).sort((a, b) => (b.updated || '').localeCompare(a.updated || ''));
  let h = secChips(ui.taskSec, 'data-tsec');
  if (!open.length && !projs.length) h += listOr([], _t('Відкритих справ немає. Натисни +, щоб додати.'));
  groups.forEach(([n, a]) => { if (a.length) h += `<h2${n === _t('Прострочені') ? ' style="color:var(--acc)"' : ''}>${n} · ${a.length}</h2>` + listOr((n === _t('Проєкти') ? a : a.sort(byDateRank)).map(x => taskRow(x, { noSec: ui.taskSec !== 'all' })), ''); });
  if (done.length) h += _t`<h2><button class="chip" data-showdone>${ui.showDone ? _t('Сховати') : _t('Показати')} виконані · ${done.length}</button></h2>` + (ui.showDone ? listOr(done.slice(0, 100).map(x => taskRow(x)), '') : '');
  return h;
}
function vMatrix() {
  const open = S.tasks.filter(x => !x.done && !x.proj && !(x.parent && !x.important && !x.urgent && projById(x.parent)));
  return _t`<div class="axis"><span>↑ важливо</span><span>терміново →</span></div><div class="mx">` + QUADS.map(q => {
    const items = open.filter(x => quadOf(x) === q).sort(byRank);
    return _t`<section class="q" data-q="${q.k}" style="--c:${q.c}"><header><div><b>${q.name}</b><small>${q.hint} · ${items.length}</small></div>
      <button class="ib" data-addq="${q.k}" aria-label="Додати в «${q.name}»">${ICON.plus}</button></header>
      ${items.map(x => taskRow(x, { noFlags: true, noSec: true, drag: true })).join('') || _t('<div class="empty" style="padding:8px 12px 14px;font-size:14px">Порожньо</div>')}</section>`;
  }).join('') + _t`</div><p class="qhint" style="margin-top:12px">Підсправи проєктів потрапляють сюди, лише коли позначені «важливо» чи «терміново». Познач справу «важливо» і «терміново» в її картці, і вона потрапить у потрібний квадрат. Справи без позначок опиняються у «Відкинути». Тягни справу за ручку ⠿ зліва: вгору-вниз змінюєш чергу (що робити спершу), а в інший квадрат міняєш важливість. Ця ж черга у «Справах», на «Сьогодні» і в швидкому списку.</p>`;
}
function vNotes() {
  const list = secFilter(S.notes, ui.noteSec).sort((a, b) => (b.updated || '').localeCompare(a.updated || ''));
  return secChips(ui.noteSec, 'data-nsec') + _t`<div class="two" style="margin-bottom:12px"><button class="btn" data-new="note">${ICON.note.replace('<svg', '<svg width="20" height="20" style="vertical-align:-4px;margin-right:6px"')}Текстова</button><button class="btn" data-new="voice">${ICON.mic.replace('<svg', '<svg width="20" height="20" style="vertical-align:-4px;margin-right:6px"')}Голосова</button></div>` +
    listOr(list.map(noteRow), _t('Нотаток поки немає.'));
}
function vSections() {
  if (ui.secOpen) {
    const s = secById(ui.secOpen); if (!s) { ui.secOpen = null; return vSections(); }
    const tks = S.tasks.filter(x => x.section === s.id && !x.done).sort(byTaskOrder);
    const evs = S.events.filter(x => x.section === s.id && x.date >= todayS()).sort(byEvent);
    const nts = S.notes.filter(x => x.section === s.id).sort((a, b) => (b.updated || '').localeCompare(a.updated || ''));
    return _t`<div class="chips"><button class="chip" data-secback>${ICON.l.replace('<svg', '<svg width="18" height="18"')}Усі розділи</button><button class="chip" data-secedit="${esc(s.id)}">Перейменувати</button></div>
      <h2>Справи</h2>${listOr(tks.map(x => taskRow(x, { noSec: true })), _t('Відкритих справ немає.'))}
      ${evs.length ? _t`<h2>Події</h2>${listOr(evs.map(e => eventRow(e)), '')}` : ''}
      <h2>Нотатки</h2>${listOr(nts.map(noteRow), _t('Нотаток немає.'))}`;
  }
  const rows = S.sections.slice().sort((a, b) => a.order - b.order).map(s => {
    const nt = S.tasks.filter(x => x.section === s.id && !x.done).length, nn = S.notes.filter(x => x.section === s.id).length;
    return _t`<button class="row" data-sec="${esc(s.id)}"><i class="dot" style="background:${esc(s.color)};width:14px;height:14px"></i><span class="main"><span class="t">${esc(s.name)}</span><span class="s">справ: ${nt} · нотаток: ${nn}</span></span>${ICON.r.replace('<svg', '<svg width="20" height="20"')}</button>`;
  });
  return listOr(rows, _t('Розділів немає.')) + _t`<div style="margin-top:12px"><button class="btn" data-secadd style="width:100%">+ Новий розділ</button></div>`;
}

/* ---------- editors ---------- */
function bindClose(sh) { sh.querySelectorAll('[data-close]').forEach(b => b.onclick = closeSheet); }
function editTask(id, preset = {}) {
  const t = id ? { ...S.tasks.find(x => x.id === id) } : { id: uid(), title: '', notes: '', section: '', date: '', time: '', important: false, urgent: false, done: false, created: now(), ...preset };
  const kids = id ? projKids(id) : [];
  const sh = openSheet(_t`${sheetHead(t.proj ? (id ? _t('Проєкт') : _t('Новий проєкт')) : id ? _t('Справа') : _t('Нова справа'))}<form class="sb" id="f">
    <label class="fld"><span>Назва</span><input class="in" name="title" value="${esc(t.title)}" placeholder="Що треба зробити?" required autofocus enterkeyhint="done"></label>
    <div class="tog"><button type="button" class="tg i${t.important ? ' on' : ''}" data-flag="important">★ Важливо</button><button type="button" class="tg u${t.urgent ? ' on' : ''}" data-flag="urgent">⏱ Терміново</button></div>
    <div class="qhint" id="qh"></div>
    <div class="two"><label class="fld"><span>Дата</span><input class="in" type="date" name="date" value="${esc(t.date)}"></label>
    <label class="fld"><span>Час</span><input class="in" type="time" name="time" value="${esc(t.time)}"></label></div>
    ${remSelect(t.remind)}
    <label class="fld"><span>Розділ</span><select class="in" name="section">${secOptions(t.section)}</select></label>
    ${projFields(t, kids)}
    <label class="fld"><span>Подробиці</span><textarea class="in" name="notes" rows="3">${esc(t.notes)}</textarea></label>
    ${gConnected() ? _t`<label class="row" style="border:1px solid var(--line);border-radius:12px"><input type="checkbox" name="toG" ${(id ? t.gOn : lsGet('gTaskPushDefault') === '1') ? 'checked' : ''} style="width:22px;height:22px"><span class="main"><span class="t">Показати в Google Календарі</span><span class="s"><span>коли є дата; видно на всіх твоїх пристроях і тим, з ким ділишся календарем</span></span></span></label>` : ''}
  </form><div class="btns">${id ? _t('<button class="btn del" data-del>Видалити</button>') : ''}<button class="btn pri" data-save>Зберегти</button></div>`, { noFocus: !!id });
  bindClose(sh);
  const qh = () => { const q = quadOf(t); sh.querySelector('#qh').innerHTML = _t`У матриці: <b style="color:${q.c}">${q.name}</b>`; };
  qh(); projFieldsBind(sh, t);
  sh.querySelectorAll('[data-flag]').forEach(b => b.onclick = () => { const k = b.dataset.flag; t[k] = !t[k]; b.classList.toggle('on', t[k]); qh(); });
  const f = sh.querySelector('#f');
  const doSave = async () => {
    const fd = new FormData(f); const title = String(fd.get('title')).trim();
    if (!title) { f.title.focus(); toast(_t('Додай назву')); return; }
    Object.assign(t, { title, date: fd.get('date'), time: fd.get('time'), section: fd.get('section'), notes: fd.get('notes'), remind: fd.get('remind') });
    if (!await projFieldsSave(t, fd, kids)) return;
    if (t.remind !== '' && !t.date) { toast(_t('Для нагадування вибери дату')); return; }
    if (t.remind !== '' && 'Notification' in window && Notification.permission === 'default') askNotify();
    if (gConnected()) { t.gOn = !!fd.get('toG'); if (!id) lsSet('gTaskPushDefault', t.gOn ? '1' : '0'); if (t.gOn && !t.date) toast(_t('У Google справа піде, коли буде дата')); }
    await save('tasks', t); await projAfter(t); closeSheet(); if (t.proj && !id) { ui.proj = t.id; go('tasks'); } render(); toast(_t('Збережено'));
    if (t.gOn || t.gEvId) gPushTask(S.tasks.find(x => x.id === t.id) || t, true);
  };
  f.onsubmit = e => { e.preventDefault(); doSave(); };
  sh.querySelector('[data-save]').onclick = doSave;
  const del = sh.querySelector('[data-del]');
  if (del) del.onclick = async () => { if (t.proj && projKids(t.id).length) { await projDelete(t); return; } if (await confirmBox(_t('Видалити справу «') + t.title + '»?', _t('Видалити'))) { await gTaskRemoved(t); await remove('tasks', t.id); const pr = t.parent && projById(t.parent); if (pr) await projAfter({ parent: pr.id }); closeSheet(); render(); } };
}
function viewEventRO(e) {
  const when = [fmtDate(e.date), e.start ? e.start + (e.end ? '–' + e.end : '') : _t('весь день'), e.endDate ? _t('до ') + fmtDate(e.endDate) : ''].filter(Boolean).join(' · ');
  const sh = openSheet(_t`${sheetHead(e.gTask ? _t('Завдання Google') : _t('Подія'))}<div class="sb">
    <p style="margin:0;font-size:20px"><i class="dot" style="background:${esc(e.gColor || 'var(--q2)')};display:inline-block;margin-right:8px"></i>${esc(e.title)}</p>
    <p style="margin:0">${esc(when)}</p>
    ${e.place ? `<p style="margin:0"><a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(e.place)}" target="_blank" rel="noopener" style="color:var(--ink)">${esc(e.place)}</a></p>` : ''}
    ${e.notes ? `<p style="margin:0;white-space:pre-wrap">${esc(e.notes)}</p>` : ''}
    <p class="qhint" style="margin:0">${e.gTask ? _t`Зі списку завдань «${esc(e.src)}». Позначити виконаним можна в Google Календарі чи Google Tasks.` : _t`З календаря «${esc(e.src)}», у тебе до нього доступ лише для перегляду. Змінити подію може власник календаря.`}</p>
  </div><div class="btns">${e.gLink ? _t`<a class="btn" href="${esc(e.gLink)}" target="_blank" rel="noopener" style="text-align:center;text-decoration:none">Відкрити в Google</a>` : ''}<button class="btn pri" data-close>Закрити</button></div>`);
  bindClose(sh);
}
function editEvent(id, preset = {}) {
  if (id) { const ro = S.events.find(x => x.id === id); if (ro && ro.ro) return viewEventRO(ro); }
  const e = id ? { ...S.events.find(x => x.id === id) } : { id: uid(), title: '', date: ui.view === 'calendar' ? ui.calSel : todayS(), start: '', end: '', place: '', section: '', notes: '', created: now(), ...preset };
  const sh = openSheet(_t`${sheetHead(id ? _t('Подія') : _t('Нова подія'))}<form class="sb" id="f">
    <label class="fld"><span>Назва</span><input class="in" name="title" value="${esc(e.title)}" placeholder="Зустріч, візит, поїздка…" required autofocus enterkeyhint="done"></label>
    <label class="fld"><span>Дата</span><input class="in" type="date" name="date" value="${esc(e.date)}" required></label>
    <div class="two"><label class="fld"><span>Початок</span><input class="in" type="time" name="start" value="${esc(e.start)}"></label>
    <label class="fld"><span>Кінець</span><input class="in" type="time" name="end" value="${esc(e.end)}"></label></div>
    ${remSelect(e.remind ?? (id ? '' : '30'))}
    <label class="fld"><span>Місце</span><input class="in" name="place" value="${esc(e.place)}"></label>
    <label class="fld"><span>Розділ</span><select class="in" name="section">${secOptions(e.section)}</select></label>
    <label class="fld"><span>Опис</span><textarea class="in" name="notes" rows="3">${esc(e.notes)}</textarea></label>
    ${gConnected() && !e.gId ? _t`<label class="row" style="border:1px solid var(--line);border-radius:12px"><input type="checkbox" name="toG" ${lsGet('gPushDefault', '1') === '1' ? 'checked' : ''} style="width:22px;height:22px"><span class="main">Додати також у Google Календар</span></label>` : ''}
    ${e.gId ? _t`<p class="qhint" style="margin:0">Подія з Google Календаря «${esc(e.src)}». Зміни підуть і в Google.</p>` : ''}
  </form><div class="btns">${id ? _t('<button class="btn del" data-del>Видалити</button>') : ''}<button class="btn pri" data-save>Зберегти</button></div>`, { noFocus: !!id });
  bindClose(sh);
  const f = sh.querySelector('#f');
  const doSave = async () => {
    const fd = new FormData(f); const title = String(fd.get('title')).trim();
    if (!title) { toast(_t('Додай назву')); return; } if (!fd.get('date')) { toast(_t('Вибери дату')); return; }
    Object.assign(e, { title, date: fd.get('date'), start: fd.get('start'), end: fd.get('end'), place: fd.get('place'), section: fd.get('section'), notes: fd.get('notes'), remind: fd.get('remind') });
    if (e.remind !== '' && 'Notification' in window && Notification.permission === 'default') askNotify();
    const toG = !!fd.get('toG'); if (gConnected() && !e.gId) lsSet('gPushDefault', toG ? '1' : '0');
    closeSheet();
    await gPushEvent(e, toG);
    await save('events', e); render(); toast(_t('Збережено'));
  };
  f.onsubmit = ev => { ev.preventDefault(); doSave(); };
  sh.querySelector('[data-save]').onclick = doSave;
  const del = sh.querySelector('[data-del]');
  if (del) del.onclick = async () => { if (await confirmBox(_t('Видалити подію «') + e.title + '»?', _t('Видалити'))) { await gDeleteEvent(e); await remove('events', e.id); closeSheet(); render(); } };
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
  const u = await audioUrl(aid); if (!u) { toast(_t('Аудіо не знайдено')); return; }
  player = new Audio(u); playingId = aid; btn.innerHTML = ICON.pause;
  player.onended = () => { btn.innerHTML = ICON.play; player = null; playingId = null; };
  try { await player.play(); } catch (e) { toast(_t('Не вдалося відтворити')); btn.innerHTML = ICON.play; }
}

function editNote(id, presetIn = {}) {
  const { startRec, ...preset } = presetIn;
  const n = id ? { ...S.notes.find(x => x.id === id) } : { id: uid(), title: '', text: '', section: '', date: '', audio: '', duration: 0, created: now(), ...preset };
  let pending = null; // {blob,type,duration}
  const sh = openSheet(_t`${sheetHead(id ? _t('Нотатка') : _t('Нова нотатка'))}<form class="sb" id="f">
    <input class="in" name="title" value="${esc(n.title)}" placeholder="Заголовок (необовʼязково)" style="font-weight:700;font-size:18px">
    <div id="aud"></div>
    <textarea class="in big" name="text" placeholder="Текст нотатки…" ${id || startRec ? '' : 'autofocus'}>${esc(n.text)}</textarea>
    <div class="two"><label class="fld"><span>Розділ</span><select class="in" name="section">${secOptions(n.section)}</select></label>
    <label class="fld"><span>Дата</span><input class="in" type="date" name="date" value="${esc(n.date)}"></label></div>
  </form><div class="btns">${id ? _t('<button class="btn del" data-del>Видалити</button>') : ''}<button class="btn" data-rec>${n.audio ? _t('Перезаписати') : _t('Додати голос')}</button><button class="btn pri" data-save>Зберегти</button></div>`, { full: true, noFocus: !!id, sticky: true });
  bindClose(sh);
  const audBox = sh.querySelector('#aud');
  const showAudio = async () => {
    let u = null;
    if (pending) u = URL.createObjectURL(pending.blob); else if (n.audio) u = await audioUrl(n.audio);
    audBox.innerHTML = u ? `<audio controls preload="metadata" src="${u}"></audio>` : '';
  };
  showAudio();
  sh.querySelector('[data-rec]').onclick = () => recorder(r => { pending = r; showAudio(); sh.querySelector('[data-rec]').textContent = _t('Перезаписати'); });
  const f = sh.querySelector('#f');
  sh.querySelector('[data-save]').onclick = async () => {
    const fd = new FormData(f);
    Object.assign(n, { title: String(fd.get('title')).trim(), text: fd.get('text'), section: fd.get('section'), date: fd.get('date') });
    if (!n.title && !n.text.trim() && !pending && !n.audio) { toast(_t('Нотатка порожня')); return; }
    if (pending) {
      const old = n.audio; const aid = uid();
      await dbPut('audio', { id: aid, blob: pending.blob, type: pending.type, duration: pending.duration, created: now() });
      n.audio = aid; n.duration = pending.duration;
      if (old) { await dbDel('audio', old); urls.delete(old); }
    }
    await save('notes', n); closeSheet(); render(); toast(_t('Збережено'));
  };
  const del = sh.querySelector('[data-del]');
  if (del) del.onclick = async () => { if (await confirmBox(_t('Видалити нотатку?'), _t('Видалити'))) { if (n.audio) await dbDel('audio', n.audio); await remove('notes', n.id); closeSheet(); render(); } };
  if (startRec) recorder(r => { pending = r; showAudio(); sh.querySelector('[data-rec]').textContent = _t('Перезаписати'); });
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
  const sh = openSheet(_t`${sheetHead(_t('Голосовий запис'))}<div class="sb"><div class="rec">
      ${canRec ? _t`<div class="rt" id="rt">0:00</div><button class="recbtn" id="rb" aria-label="Почати запис">${ICON.mic}</button><div id="rs" style="color:var(--mute)">Натисни, щоб почати запис</div>` : _t`<div class="warn">Запис з мікрофона в цьому браузері недоступний. Можна додати готовий аудіофайл (на Android відкриється диктофон).</div>`}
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
    catch (e) { rs.textContent = _t('Немає доступу до мікрофона. Дозволь його в налаштуваннях браузера або додай аудіофайл.'); return; }
    const mime = pickMime(); chunks = [];
    try { mr = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream); } catch (e) { mr = new MediaRecorder(stream); }
    mr.ondataavailable = ev => { if (ev.data && ev.data.size) chunks.push(ev.data); };
    mr.onstop = () => {
      clearInterval(timer); stream.getTracks().forEach(t => t.stop());
      const type = (mr.mimeType || mime || 'audio/webm').split(';')[0];
      const dur = (Date.now() - t0) / 1000;
      rb.classList.remove('live'); rb.innerHTML = ICON.mic; rs.textContent = _t('Записано. Можна записати ще раз або натиснути «Готово».');
      if (chunks.length) setResult({ blob: new Blob(chunks, { type }), type, duration: dur });
    };
    mr.start(1000); t0 = Date.now();
    rb.classList.add('live'); rb.innerHTML = ICON.stop; rs.textContent = _t('Іде запис… натисни, щоб зупинити');
    timer = setInterval(() => rt.textContent = fmtDur((Date.now() - t0) / 1000), 250);
  };
}

/* ---------- sections ---------- */
function editSection(id) {
  const s = id ? { ...secById(id) } : { id: uid(), name: '', color: SEC_COLORS[S.sections.length % SEC_COLORS.length], order: S.sections.length };
  const sh = openSheet(_t`${sheetHead(id ? _t('Розділ') : _t('Новий розділ'))}<form class="sb" id="f">
    <label class="fld"><span>Назва</span><input class="in" name="name" value="${esc(s.name)}" required autofocus></label>
    <div class="fld"><span>Колір</span><div class="chips">${SEC_COLORS.map(c => _t`<button type="button" class="chip${c === s.color ? ' on' : ''}" data-c="${c}" aria-label="Колір"><i class="dot" style="background:${c};width:18px;height:18px"></i></button>`).join('')}</div></div>
  </form><div class="btns">${id ? _t('<button class="btn del" data-del>Видалити</button>') : ''}<button class="btn pri" data-save>Зберегти</button></div>`);
  bindClose(sh);
  sh.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { s.color = b.dataset.c; sh.querySelectorAll('[data-c]').forEach(x => x.classList.toggle('on', x === b)); });
  const f = sh.querySelector('#f');
  const doSave = async () => { const name = f.name.value.trim(); if (!name) { toast(_t('Додай назву')); return; } s.name = name; await save('sections', s); closeSheet(); render(); };
  f.onsubmit = e => { e.preventDefault(); doSave(); };
  sh.querySelector('[data-save]').onclick = doSave;
  const del = sh.querySelector('[data-del]');
  if (del) del.onclick = async () => {
    if (!await confirmBox(_t`Видалити розділ «${s.name}»? Справи, події й нотатки залишаться, але без розділу.`, _t('Видалити'))) return;
    for (const st of ['tasks', 'events', 'notes']) for (const x of S[st].filter(x => x.section === s.id)) { x.section = ''; await save(st, x); }
    await remove('sections', s.id); ui.secOpen = null; closeSheet(); render();
  };
}

/* ---------- backup: file + Google Drive ---------- */
const blobToDataURL = b => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(b); });
async function dataURLToBlob(u) { return await (await fetch(u)).blob(); }
// settings worth carrying to a new phone; sign-in tokens and the Claude key stay behind on purpose
const LS_SKIP = /^(gToken|gTokenExp|gScopes|gConnected|gLast|gCals|claudeKey|aiKey_\w+|aiChat|driveFileId|lastExport|lastDrive|bkSnooze)$/;
async function buildBackup() {
  const audio = [];
  for (const a of await dbAll('audio')) audio.push({ id: a.id, type: a.type, duration: a.duration, created: a.created, data: await blobToDataURL(a.blob) });
  const photos = [];
  for (const ph of await dbAll('photos')) photos.push({ id: ph.id, type: ph.type, created: ph.created, data: await blobToDataURL(ph.blob) });
  const settings = {};
  try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (!LS_SKIP.test(k)) settings[k] = localStorage.getItem(k); } } catch (e) {}
  return { app: 'planner', version: 2, exported: now(), sections: S.sections, tasks: S.tasks, events: S.events, notes: S.notes, extra: Object.entries(S.extra).map(([id, data]) => ({ id, data })), audio, photos, settings };
}
const bkSummary = d => _t`справ ${(d.tasks || []).length}, подій ${(d.events || []).length}, нотаток ${(d.notes || []).length}, голосових ${(d.audio || []).length}, фото ${(d.photos || []).length}`;
async function restoreBackup(data) {
  if (!data || data.app !== 'planner') { toast(_t('Це не резервна копія планувальника')); return false; }
  if (!await confirmBox(_t`Замінити всі поточні дані копією від ${String(data.exported || '').slice(0, 10)} (${bkSummary(data)})? Поточні дані буде видалено.`, _t('Замінити'))) return false;
  for (const s of STORES) await dbClear(s);
  for (const s of ['sections', 'tasks', 'events', 'notes', 'extra']) for (const x of (data[s] || [])) await dbPut(s, x);
  for (const a of (data.audio || [])) await dbPut('audio', { id: a.id, type: a.type, duration: a.duration, created: a.created, blob: await dataURLToBlob(a.data) });
  for (const a of (data.photos || [])) await dbPut('photos', { id: a.id, type: a.type, created: a.created, blob: await dataURLToBlob(a.data) });
  for (const [k, v] of Object.entries(data.settings || {})) if (!LS_SKIP.test(k)) lsSet(k, v);
  try { applyTheme(); } catch (e) {}
  urls.clear(); await load(); while (sheetStack.length) closeSheet(); render(); toast(_t('Дані відновлено'));
  return true;
}
async function exportAll() {
  const data = await buildBackup();
  const name = 'planner-backup-' + todayS() + '.json';
  const file = new File([JSON.stringify(data)], name, { type: 'application/json' });
  lsSet('lastExport', todayS());
  if (navigator.canShare && navigator.canShare({ files: [file] }) && /iPhone|iPad|Android/i.test(navigator.userAgent)) {
    try { await navigator.share({ files: [file], title: name }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
  toast(_t('Файл резервної копії збережено'));
}
function importAll() {
  const fi = $('#fileIn'); fi.accept = '.json,application/json'; fi.removeAttribute('capture'); fi.multiple = false; fi.value = '';
  fi.onchange = async () => {
    const file = fi.files[0]; if (!file) return;
    let data; try { data = JSON.parse(await file.text()); } catch (e) { toast(_t('Це не файл резервної копії')); return; }
    await restoreBackup(data);
  };
  fi.click();
}
/* Google Drive: one file «Планувальник — резервна копія.json» in the user's Drive (scope drive.file: the app sees only files it created).
   Overwritten in place; Drive keeps earlier versions in the file's history. */
const DRIVE_NAME = 'Планувальник — резервна копія.json'; // не перекладати: за цією назвою шукаємо копію в Drive
const DRIVE_API = 'https://www.googleapis.com/drive/v3/files', DRIVE_UP = 'https://www.googleapis.com/upload/drive/v3/files';
async function driveReady(interactive) {
  if (gToken() && gHas(G.drive)) return true;
  if (!interactive) return false;
  await gAuth(gHas(G.drive) ? '' : 'consent', G.drive);
  return gHas(G.drive);
}
async function driveFind() {
  const q = `appProperties has { key='planner' and value='backup' } and trashed=false`;
  const r = await gFetch(DRIVE_API + '?' + new URLSearchParams({ q, spaces: 'drive', orderBy: 'modifiedTime desc', fields: 'files(id,name,modifiedTime,size)', pageSize: '10' }));
  return (r.files || [])[0] || null;
}
async function driveUpload(body, id) {
  const meta = id ? {} : { name: DRIVE_NAME, mimeType: 'application/json', appProperties: { planner: 'backup' } };
  // resumable upload: no 5 MB limit, so photos and voice notes fit
  const tok = gToken();
  const r = await fetch(id ? `${DRIVE_UP}/${encodeURIComponent(id)}?uploadType=resumable` : `${DRIVE_UP}?uploadType=resumable`, {
    method: id ? 'PATCH' : 'POST', headers: { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': 'application/json' }, body: JSON.stringify(meta) });
  if (r.status === 404 && id) return null;
  if (!r.ok) { if (r.status === 403) throw Object.assign(new Error(_t('Google Drive недоступний: у Google Cloud треба увімкнути Drive API')), { disabled: true }); throw new Error('Google Drive: ' + r.status); }
  const loc = r.headers.get('Location');
  if (loc) {
    const u = await fetch(loc, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body });
    if (!u.ok) throw new Error('Google Drive: ' + u.status);
    return (await u.json()).id;
  }
  // fallback: multipart (if the browser can't read the upload link)
  const b = 'plannerbk' + uid(), fd = new Blob([`--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${b}\r\nContent-Type: application/json\r\n\r\n`, body, `\r\n--${b}--`]);
  const m = await fetch(id ? `${DRIVE_UP}/${encodeURIComponent(id)}?uploadType=multipart` : `${DRIVE_UP}?uploadType=multipart`, { method: id ? 'PATCH' : 'POST', headers: { Authorization: 'Bearer ' + tok, 'Content-Type': 'multipart/related; boundary=' + b }, body: fd });
  if (!m.ok) throw new Error('Google Drive: ' + m.status);
  return (await m.json()).id;
}
async function driveBackup(interactive) {
  if (G.driveBusy) return; G.driveBusy = true;
  try {
    if (!await driveReady(interactive)) return;
    const body = JSON.stringify(await buildBackup());
    let id = lsGet('driveFileId');
    if (!id) { const f = await driveFind(); id = f ? f.id : ''; }
    let nid = await driveUpload(body, id);
    if (!nid && id) nid = await driveUpload(body, '');
    lsSet('driveFileId', nid); lsSet('lastDrive', new Date().toISOString());
    if (interactive) toast(_t`Копію збережено в Google Drive (${Math.max(1, Math.round(body.length / 1048576))} МБ)`);
  } catch (e) { if (interactive) toast(e.auth ? _t('Потрібно увійти в Google ще раз') : e.message); }
  finally { G.driveBusy = false; }
}
async function driveRestore() {
  try {
    if (!await driveReady(true)) return;
    toast(_t('Шукаю копію в Google Drive…'));
    const f = await driveFind();
    if (!f) { toast(_t('У Google Drive копії ще немає')); return; }
    const r = await gFetch(`${DRIVE_API}/${encodeURIComponent(f.id)}?alt=media`, { blob: true });
    const data = await r.json();
    lsSet('driveFileId', f.id);
    await restoreBackup(data);
  } catch (e) { toast(e.auth ? _t('Потрібно увійти в Google ще раз') : e.message); }
}
// quietly refresh the Drive copy once a day whenever a Google sign-in is fresh
function driveAuto() {
  if (lsGet('driveAuto') !== '1' || !gToken() || !gHas(G.drive)) return;
  if (Date.now() - tsOf('lastDrive') < 20 * 3600e3) return;
  setTimeout(() => driveBackup(false), 3000);
}
const tsOf = k => { const v = lsGet(k); return v ? Date.parse(v) || 0 : 0; };
const lastBackup = () => Math.max(tsOf('lastExport'), tsOf('lastDrive'));
const daysSinceBackup = () => { const l = lastBackup(); return l ? Math.floor((Date.now() - l) / 864e5) : Infinity; };
function backupNudge() {
  const has = S.tasks.length + S.notes.length + S.events.filter(e => !e.src).length > 5;
  if (!has) return '';
  const d = daysSinceBackup(), every = +lsGet('bkEvery', '7');
  if (!every || d < every || Date.now() < +lsGet('bkSnooze', '0')) return '';
  return _t`<div class="warn" style="margin:14px 0;display:flex;flex-direction:column;gap:8px"><span>${d === Infinity ? _t('Резервної копії ще не було.') : _t`Остання резервна копія ${d} дн. тому.`} Якщо телефон загубиться чи дані браузера очистяться, записи зникнуть.</span>
    <div class="two"><button class="btn pri" data-bkn="drive">У Google Drive</button><button class="btn" data-bkn="later">Пізніше</button></div></div>`;
}
function backupSheet() {
  const lf = lsGet('lastExport'), ld = lsGet('lastDrive'), every = lsGet('bkEvery', '7');
  const sh = openSheet(_t`${sheetHead(_t('Резервна копія'))}<div class="sb">
    <p style="margin:0">Усе зберігається на цьому телефоні, у браузері Chrome для сайту застосунку. Тому записи <b>не зникають</b>, якщо оновити застосунок чи прибрати й знову додати його ярлик. Зникають, якщо очистити дані Chrome, змінити телефон або перейти в інший браузер. Від цього рятує копія.</p>
    <p class="qhint" style="margin:0">У копії: справи, події, нотатки й голосові, щоденник (з аудіо), настрій, закладки, фінанси з фото чеків, подорожі з фото, мої дані й контакти, розділи та налаштування. Без паролів і входу в Google.</p>
    <div class="fld"><span>Google Drive${ld ? _t(' · остання: ') + esc(new Date(ld).toLocaleString(LOC, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })) : ''}</span>
      <div class="two"><button class="btn pri" data-bkd="save">Зберегти зараз</button><button class="btn" data-bkd="restore">Відновити</button></div></div>
    <label class="row" style="border:1px solid var(--line);border-radius:12px"><input type="checkbox" data-bkauto ${lsGet('driveAuto') === '1' ? 'checked' : ''} style="width:22px;height:22px"><span class="main"><span class="t">Оновлювати копію в Drive самостійно</span><span class="s"><span>раз на день, коли застосунок увійшов у Google</span></span></span></label>
    <div class="fld"><span>Файл на телефоні${lf ? _t(' · останній: ') + esc(fmtDate(lf)) : ''}</span>
      <div class="two"><button class="btn" data-bkf="export">Зберегти у файл</button><button class="btn" data-bkf="import">Відновити з файлу</button></div></div>
    <div class="fld"><span>Нагадувати про копію раз на</span><div class="chips">${[['3', _t('3 дні')], ['7', _t('тиждень')], ['30', _t('місяць')], ['0', _t('ніколи')]].map(([k, n]) => `<button class="chip${every === k ? ' on' : ''}" data-bkevery="${k}">${n}</button>`).join('')}</div></div>
    <p class="qhint" style="margin:0">Новий телефон: відкрий застосунок → Меню → Резервна копія → «Відновити» (з Drive чи з файлу).</p>
  </div>`);
  bindClose(sh);
  sh.querySelector('[data-bkd=save]').onclick = async () => { await driveBackup(true); if (lsGet('lastDrive')) { closeSheet(); backupSheet(); } };
  sh.querySelector('[data-bkd=restore]').onclick = () => driveRestore();
  sh.querySelector('[data-bkf=export]').onclick = () => exportAll().catch(e => toast(_t('Помилка експорту: ') + e.message));
  sh.querySelector('[data-bkf=import]').onclick = importAll;
  sh.querySelector('[data-bkauto]').onchange = async ev => {
    const on = ev.target.checked; lsSet('driveAuto', on ? '1' : null);
    if (on) { try { if (await driveReady(true)) driveBackup(false); } catch (e) { ev.target.checked = false; lsSet('driveAuto', null); toast(e.message); } }
  };
  sh.querySelectorAll('[data-bkevery]').forEach(b => b.onclick = () => { lsSet('bkEvery', b.dataset.bkevery); sh.querySelectorAll('[data-bkevery]').forEach(x => x.classList.toggle('on', x === b)); });
}

/* ---------- Google Calendar import (.ics / .zip) ---------- */
async function unzipIcs(buf) {
  const v = new DataView(buf); const out = [];
  let e = buf.byteLength - 22;
  while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('zip');
  const n = v.getUint16(e + 10, true); let p = v.getUint32(e + 16, true);
  const dec = new TextDecoder();
  for (let i = 0; i < n; i++) {
    if (v.getUint32(p, true) !== 0x02014b50) break;
    const method = v.getUint16(p + 10, true), csize = v.getUint32(p + 20, true);
    const nl = v.getUint16(p + 28, true), xl = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true);
    const lho = v.getUint32(p + 42, true);
    const name = dec.decode(new Uint8Array(buf, p + 46, nl));
    p += 46 + nl + xl + cl;
    if (!/\.ics$/i.test(name)) continue;
    const start = lho + 30 + v.getUint16(lho + 26, true) + v.getUint16(lho + 28, true);
    const raw = new Uint8Array(buf, start, csize);
    let text;
    if (method === 0) text = dec.decode(raw);
    else if (method === 8) {
      if (!window.DecompressionStream) throw new Error('nodecomp');
      text = await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
    } else continue;
    out.push({ name, text });
  }
  return out;
}
function icsDate(val, params) {
  // returns {date:'YYYY-MM-DD', time:'HH:MM'|''}
  const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?/.exec(val || '');
  if (!m) return null;
  if (!m[4] || /VALUE=DATE(?!-)/.test(params || '')) return { date: `${m[1]}-${m[2]}-${m[3]}`, time: '' };
  if (m[7]) { const d = new Date(Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5])); return { date: ymd(d), time: pad(d.getHours()) + ':' + pad(d.getMinutes()) }; }
  return { date: `${m[1]}-${m[2]}-${m[3]}`, time: m[4] + ':' + m[5] }; // TZID / floating: taken as local time
}
const icsText = s => (s || '').replace(/\\n/gi, '\n').replace(/\\([,;\\])/g, '$1');
function parseIcs(text) {
  const lines = text.replace(/\r\n[ \t]/g, '').replace(/\n[ \t]/g, '').split(/\r?\n/);
  let cal = '', cur = null; const evs = [];
  for (const ln of lines) {
    const i = ln.indexOf(':'); if (i < 0) continue;
    const head = ln.slice(0, i), val = ln.slice(i + 1);
    const [key, ...ps] = head.split(';'); const params = ps.join(';'); const K = key.toUpperCase();
    if (K === 'BEGIN' && val === 'VEVENT') cur = { exdates: [] };
    else if (K === 'END' && val === 'VEVENT') { if (cur) evs.push(cur); cur = null; }
    else if (!cur) { if (K === 'X-WR-CALNAME') cal = icsText(val); }
    else if (K === 'UID') cur.uid = val;
    else if (K === 'SUMMARY') cur.title = icsText(val);
    else if (K === 'LOCATION') cur.place = icsText(val);
    else if (K === 'DESCRIPTION') cur.notes = icsText(val).replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '');
    else if (K === 'DTSTART') cur.s = icsDate(val, params);
    else if (K === 'DTEND') cur.e = icsDate(val, params);
    else if (K === 'RRULE') cur.rrule = val;
    else if (K === 'EXDATE') val.split(',').forEach(x => { const d = icsDate(x, params); if (d) cur.exdates.push(d.date); });
    else if (K === 'RECURRENCE-ID') cur.recId = icsDate(val, params);
    else if (K === 'STATUS') cur.status = val.toUpperCase();
  }
  return { cal, evs };
}
function expandRule(ev, from, to) {
  const r = {}; ev.rrule.split(';').forEach(kv => { const [k, v] = kv.split('='); r[k] = v; });
  const freq = r.FREQ, iv = Math.max(1, +r.INTERVAL || 1), count = +r.COUNT || 0;
  const until = r.UNTIL ? icsDate(r.UNTIL, '').date : '';
  const byday = r.BYDAY ? r.BYDAY.split(',').map(x => ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'].indexOf(x.slice(-2))) : null;
  const out = []; const start = parseD(ev.s.date); let n = 0;
  const push = d => { const s = ymd(d); if (s < ev.s.date) return true; if (until && s > until) return false; if (count && n >= count) return false; n++; if (s >= from && s <= to && !ev.exdates.includes(s)) out.push(s); return s <= to; };
  if (freq === 'DAILY') { for (let d = new Date(start); out.length < 800; d.setDate(d.getDate() + iv)) if (!push(d)) break; }
  else if (freq === 'WEEKLY') {
    const days = byday && byday.every(x => x >= 0) ? byday : [start.getDay()];
    const wk = new Date(start); wk.setDate(wk.getDate() - ((wk.getDay() + 6) % 7));
    outer: for (let w = 0; w < 2000 && out.length < 800; w += iv) {
      for (const dd of [1, 2, 3, 4, 5, 6, 0]) if (days.includes(dd)) { const d = new Date(wk); d.setDate(wk.getDate() + w * 7 + ((dd + 6) % 7)); if (!push(d)) break outer; }
    }
  } else if (freq === 'MONTHLY') { for (let k = 0; k < 1200 && out.length < 800; k += iv) { const d = new Date(start.getFullYear(), start.getMonth() + k, start.getDate()); if (d.getDate() !== start.getDate()) continue; if (!push(d)) break; } }
  else if (freq === 'YEARLY') { for (let k = 0; k < 200; k += iv) { const d = new Date(start.getFullYear() + k, start.getMonth(), start.getDate()); if (d.getMonth() !== start.getMonth()) continue; if (!push(d)) break; } }
  else return [ev.s.date];
  return out;
}
async function importIcsFiles(files) {
  const from = addDays(todayS(), -365), to = addDays(todayS(), 730);
  let added = 0, removed = 0; const cals = [];
  for (const f of files) {
    const { cal: calName, evs } = parseIcs(f.text);
    const cal = calName || f.name.replace(/^.*\//, '').replace(/\.ics$/i, '');
    cals.push(cal);
    const overrides = {}; evs.filter(e => e.recId).forEach(e => { overrides[e.uid + '|' + e.recId.date] = e; });
    const keep = new Set();
    for (const ev of evs) {
      if (!ev.s || ev.status === 'CANCELLED' && !ev.recId) continue;
      let dates;
      if (ev.recId) dates = [ev.s.date];
      else if (ev.rrule) dates = expandRule(ev, from, to).filter(d => !overrides[ev.uid + '|' + d]);
      else dates = ev.s.date >= from && ev.s.date <= to ? [ev.s.date] : [];
      if (ev.status === 'CANCELLED') continue;
      for (const d of dates) {
        const key = (ev.uid || ev.title) + '|' + (ev.recId ? ev.recId.date : d);
        const id = 'ics-' + cal + '-' + key;
        let endDate = '';
        if (ev.e && !ev.s.time) { const last = addDays(ev.e.date, -1); if (last > ev.s.date) endDate = addDays(d, Math.round((parseD(last) - parseD(ev.s.date)) / 864e5)); }
        const old = S.events.find(x => x.id === id);
        const obj = { id, title: ev.title || _t('(без назви)'), date: d, start: ev.s.time, end: ev.e && ev.e.time && ev.e.date === ev.s.date ? ev.e.time : '', endDate,
          place: ev.place || '', notes: (ev.notes || '').trim(), section: old ? old.section : '', src: cal, created: old ? old.created : now() };
        keep.add(id); await save('events', obj); if (!old) added++;
      }
    }
    for (const x of S.events.filter(x => x.src === cal && !keep.has(x.id))) { await remove('events', x.id); removed++; }
  }
  return { added, removed, cals, total: S.events.filter(x => cals.includes(x.src)).length };
}
function importIcs() {
  const fi = $('#fileIn'); fi.accept = '.ics,.zip,text/calendar,application/zip'; fi.removeAttribute('capture'); fi.multiple = true; fi.value = '';
  fi.onchange = async () => {
    const list = [...fi.files]; fi.multiple = false; if (!list.length) return;
    try {
      const files = [];
      for (const f of list) {
        if (/\.zip$/i.test(f.name) || f.type.includes('zip')) files.push(...await unzipIcs(await f.arrayBuffer()));
        else files.push({ name: f.name, text: await f.text() });
      }
      if (!files.length) { toast(_t('У файлі немає календарів (.ics)')); return; }
      const r = await importIcsFiles(files);
      closeSheet(); render();
      toast(_t`Календарі: ${r.cals.length}. Подій: ${r.total} (нових ${r.added}${r.removed ? _t(', прибрано ') + r.removed : ''})`);
    } catch (e) {
      console.error(e);
      toast(e.message === 'nodecomp' ? _t('Браузер не вміє розпаковувати zip. Розпакуй архів і вибери файл .ics') : _t('Не вдалося прочитати файл календаря'));
    }
  };
  fi.click();
}
function icsHelp() {
  const cals = [...new Set(S.events.filter(x => x.src).map(x => x.src))];
  const sh = openSheet(_t`${sheetHead(_t('Google Календар'))}<div class="sb">
    <ol style="margin:0;padding-left:20px;display:grid;gap:6px">
      <li>На компʼютері відкрий <b>calendar.google.com</b> → ⚙ Налаштування → <b>Імпорт і експорт</b> → <b>Експортувати</b>. Завантажиться архів .zip.</li>
      <li>Перекинь архів на телефон (Telegram «Збережене», Google Диск чи пошта).</li>
      <li>Натисни кнопку нижче і вибери цей .zip (або окремий файл .ics).</li>
    </ol>
    <p class="qhint" style="margin:0">Події за останній рік і на два роки вперед, повторювані теж. Повторний імпорт оновлює події без дублів, а видалені в Google прибирає. Правки імпортованих подій у планувальнику перезапишуться при наступному імпорті, крім розділу.</p>
    ${cals.length ? _t`<p class="qhint" style="margin:0">Уже імпортовано: ${cals.map(esc).join(', ')}</p>` : ''}
  </div><div class="btns">${cals.length ? _t('<button class="btn del" data-icsdel>Прибрати імпортовані</button>') : ''}<button class="btn pri" data-icsgo>Вибрати файл</button></div>`);
  bindClose(sh);
  sh.querySelector('[data-icsgo]').onclick = importIcs;
  const d = sh.querySelector('[data-icsdel]');
  if (d) d.onclick = async () => {
    if (!await confirmBox(_t('Прибрати всі події, імпортовані з Google Календаря? Твої власні події залишаться.'), _t('Прибрати'))) return;
    for (const x of S.events.filter(x => x.src)) await remove('events', x.id);
    closeSheet(); render(); toast(_t('Імпортовані події прибрано'));
  };
}

/* ---------- Google Calendar sync (in-browser OAuth, no server) ---------- */
const G = {
  scope: 'https://www.googleapis.com/auth/calendar.events https://www.googleapis.com/auth/calendar.calendarlist.readonly',
  tasks: 'https://www.googleapis.com/auth/tasks.readonly',
  drive: 'https://www.googleapis.com/auth/drive.file',
  api: 'https://www.googleapis.com/calendar/v3',
  client: null, busy: false
};
const DEFAULT_GCLIENT = '1090795936720-tpi9rrapj7p4ono5c0phojdvj45m8nae.apps.googleusercontent.com';
const lsGet = (k, d = '') => { try { return localStorage.getItem(k) ?? d; } catch (e) { return d; } };
const lsSet = (k, v) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} };
const lsJ = (k, d) => { try { return JSON.parse(lsGet(k, '')) ?? d; } catch (e) { return d; } };
const gClientId = () => lsGet('gClientId', DEFAULT_GCLIENT);
const gConnected = () => lsGet('gConnected') === '1';
const gToken = () => { const t = lsGet('gToken'), x = +lsGet('gTokenExp', '0'); return t && Date.now() < x - 60000 ? t : ''; };
const gHas = s => lsGet('gScopes').split(' ').includes(s);
const G_RW = ['owner', 'writer'];
function loadGis() {
  return new Promise((res, rej) => {
    if (window.google && google.accounts && google.accounts.oauth2) return res();
    const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
    s.onload = () => res(); s.onerror = () => rej(new Error(_t('Немає звʼязку з Google'))); document.head.appendChild(s);
  });
}
// scope: what to ask for now; Google adds what was granted before (include_granted_scopes)
async function gAuth(prompt, scope = G.scope) {
  if (!gClientId()) throw new Error(_t('Не вказано Client ID'));
  await loadGis();
  return new Promise((res, rej) => {
    const tc = google.accounts.oauth2.initTokenClient({
      client_id: gClientId(), scope, include_granted_scopes: true,
      callback: r => {
        if (r.error) return rej(new Error(r.error_description || r.error));
        lsSet('gToken', r.access_token); lsSet('gTokenExp', String(Date.now() + (r.expires_in || 3600) * 1000));
        if (r.scope) lsSet('gScopes', r.scope);
        if (scope.includes('/calendar')) lsSet('gConnected', '1');
        res(r.access_token);
      },
      error_callback: e => rej(new Error(e && e.type === 'popup_closed' ? _t('Вікно входу закрито') : _t('Не вдалося увійти в Google')))
    });
    tc.requestAccessToken({ prompt });
  });
}
async function gFetch(path, opts = {}) {
  let tok = gToken(); if (!tok) throw Object.assign(new Error('auth'), { auth: true });
  const url = /^https?:/.test(path) ? path : G.api + path;
  const r = await fetch(url, { ...opts, headers: { Authorization: 'Bearer ' + tok, ...(opts.raw ? {} : { 'Content-Type': 'application/json' }), ...(opts.headers || {}) } });
  if (r.status === 401) { lsSet('gToken', null); throw Object.assign(new Error('auth'), { auth: true }); }
  if (r.status === 204) return null;
  if (!r.ok) {
    let j = null; try { j = await r.json(); } catch (e) {}
    const reason = j && j.error && (j.error.errors && j.error.errors[0] && j.error.errors[0].reason || j.error.status) || '';
    const msg = j && j.error && j.error.message || '';
    if (r.status === 403 && /accessNotConfigured|SERVICE_DISABLED/i.test(reason + msg)) throw Object.assign(new Error(_t('У проєкті Google Cloud не увімкнено потрібний API')), { disabled: true, status: 403 });
    if (r.status === 403 && /insufficient/i.test(reason + msg)) throw Object.assign(new Error(_t('Google не дав дозволу на цю дію')), { scope: true, status: 403 });
    throw Object.assign(new Error('Google: ' + r.status), { status: r.status });
  }
  if (opts.blob) return r;
  return r.json();
}
const gLocalFromApi = (t) => {
  if (!t) return null;
  if (t.date) return { date: t.date, time: '' };
  const d = new Date(t.dateTime); return { date: ymd(d), time: pad(d.getHours()) + ':' + pad(d.getMinutes()) };
};
async function gSync(interactive) {
  if (G.busy || !gConnected() && !interactive) return;
  if (!navigator.onLine) { if (interactive) toast(_t('Немає інтернету')); return; }
  G.busy = true; setSyncBadge('…');
  try {
    if (!gToken()) { if (!interactive) { setSyncBadge('↻'); return; } await gAuth(gConnected() ? '' : 'consent', G.scope + (lsGet('gTasksOn') === '1' ? ' ' + G.tasks : '')); }
    await gFlushTasks();
    const from = new Date(); from.setDate(from.getDate() - 60); const to = new Date(); to.setDate(to.getDate() + 400);
    const cl = await gFetch('/users/me/calendarList?minAccessRole=reader&maxResults=250&showHidden=true');
    const hidden = lsJ('gHidden', []);
    // every calendar of the account counts (own, shared by a spouse, family, birthdays…); only the ones switched off here are skipped
    const all = (cl.items || []).filter(c => !c.deleted);
    const cals = all.filter(c => !hidden.includes(c.id));
    lsSet('gCals', JSON.stringify(all.map(c => ({ id: c.id, name: c.summaryOverride || c.summary, primary: !!c.primary, color: c.backgroundColor, role: c.accessRole }))));
    let n = 0; const seen = new Set();
    for (const c of cals) {
      const ro = !G_RW.includes(c.accessRole), name = c.summaryOverride || c.summary, color = c.backgroundColor || '';
      let pt = '';
      do {
        const q = new URLSearchParams({ singleEvents: 'true', orderBy: 'startTime', maxResults: '2500', timeMin: from.toISOString(), timeMax: to.toISOString() });
        if (pt) q.set('pageToken', pt);
        let r;
        try { r = await gFetch('/calendars/' + encodeURIComponent(c.id) + '/events?' + q); }
        catch (e) { if (e.auth) throw e; r = {}; } // one unreadable calendar must not stop the rest
        for (const ge of r.items || []) {
          if (ge.status === 'cancelled' || !ge.start) continue;
          if (ge.extendedProperties && ge.extendedProperties.private && ge.extendedProperties.private.plannerTask) continue; // our own task copy
          const s = gLocalFromApi(ge.start), e = gLocalFromApi(ge.end);
          const id = 'g-' + c.id + '-' + ge.id; seen.add(id);
          const old = S.events.find(x => x.id === id);
          if (old && old.gEtag === ge.etag && old.gColor === color && !!old.ro === ro && old.src === name) continue;
          let endDate = '';
          if (!s.time && e && e.date) { const last = addDays(e.date, -1); if (last > s.date) endDate = last; }
          await save('events', { id, title: ge.summary || _t('(без назви)'), date: s.date, start: s.time, end: e && e.time && e.date === s.date ? e.time : '', endDate,
            place: ge.location || '', notes: (ge.description || '').replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '').trim(), section: old ? old.section : '',
            src: name, gCal: c.id, gId: ge.id, gEtag: ge.etag, gColor: color, ro, gLink: ge.htmlLink || '', remind: old ? old.remind : undefined, created: old ? old.created : now() });
          n++;
        }
        pt = r.nextPageToken || '';
      } while (pt);
    }
    const calIds = new Set(cals.map(c => c.id));
    for (const x of S.events.filter(x => x.id.startsWith('g-') && (!calIds.has(x.gCal) || !seen.has(x.id)) && x.date >= ymd(from))) await remove('events', x.id);
    n += await gSyncTasks(interactive);
    lsSet('gLast', new Date().toISOString()); setSyncBadge('');
    if (interactive) toast(n ? _t`Google Календар: оновлено подій ${n}` : _t('Google Календар: усе актуально'));
    driveAuto();
    if (!sheetStack.length) render();
  } catch (e) {
    setSyncBadge(e.auth ? '↻' : '!');
    if (interactive) toast(e.auth ? _t('Потрібно увійти в Google ще раз') : e.message);
  } finally { G.busy = false; }
}
/* Google Tasks (the ✓ items in Google Calendar): read-only, shown as all-day items on their due date */
async function gSyncTasks(interactive) {
  const on = lsGet('gTasksOn') === '1';
  const drop = async () => { let k = 0; for (const x of S.events.filter(x => x.id.startsWith('gt-'))) { await remove('events', x.id); k++; } return 0; };
  if (!on || !gHas(G.tasks)) return drop();
  let lists;
  try { lists = await gFetch('https://tasks.googleapis.com/tasks/v1/users/@me/lists?maxResults=100'); }
  catch (e) { if (e.auth) throw e; if (interactive) toast(e.disabled ? _t('Завдання Google: у Google Cloud треба увімкнути Tasks API') : _t('Завдання Google: ') + e.message); return 0; }
  const seen = new Set(); let n = 0;
  const from = new Date(); from.setDate(from.getDate() - 60);
  for (const L of lists.items || []) {
    let pt = '';
    do {
      const q = new URLSearchParams({ showCompleted: 'false', showHidden: 'false', maxResults: '100', dueMin: from.toISOString() });
      if (pt) q.set('pageToken', pt);
      const r = await gFetch(`https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(L.id)}/tasks?` + q);
      for (const t of r.items || []) {
        if (!t.due || t.deleted || t.status === 'completed') continue;
        const id = 'gt-' + L.id + '-' + t.id; seen.add(id);
        const old = S.events.find(x => x.id === id);
        if (old && old.gEtag === t.etag) continue;
        await save('events', { id, title: t.title || _t('(без назви)'), date: t.due.slice(0, 10), start: '', end: '', endDate: '', place: '', notes: t.notes || '', section: old ? old.section : '',
          src: L.title || _t('Завдання'), gTask: true, ro: true, gColor: '#7986CB', gEtag: t.etag, gLink: t.webViewLink || '', created: old ? old.created : now() });
        n++;
      }
      pt = r.nextPageToken || '';
    } while (pt);
  }
  for (const x of S.events.filter(x => x.id.startsWith('gt-') && !seen.has(x.id))) await remove('events', x.id);
  return n;
}
async function gPushEvent(ev, toGoogle) {
  if (!gConnected()) return ev;
  if (!ev.gId && !toGoogle) return ev;
  if (ev.ro) return ev;
  if (!gToken()) { try { await gAuth(''); } catch (e) { toast(_t('Подію збережено лише тут: ') + e.message); return ev; } }
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const body = { summary: ev.title, location: ev.place || '', description: ev.notes || '' };
  if (ev.start) {
    const st = parseD(ev.date); const [h, m] = ev.start.split(':'); st.setHours(+h, +m);
    const en = new Date(st); if (ev.end) { const [h2, m2] = ev.end.split(':'); en.setHours(+h2, +m2); if (en <= st) en.setTime(st.getTime() + 3600e3); } else en.setTime(st.getTime() + 3600e3);
    body.start = { dateTime: st.toISOString(), timeZone: tz }; body.end = { dateTime: en.toISOString(), timeZone: tz };
  } else { body.start = { date: ev.date }; body.end = { date: addDays(ev.endDate || ev.date, 1) }; }
  try {
    if (ev.gId) {
      const r = await gFetch(`/calendars/${encodeURIComponent(ev.gCal)}/events/${encodeURIComponent(ev.gId)}`, { method: 'PATCH', body: JSON.stringify(body) });
      ev.gEtag = r.etag;
    } else {
      const cal = 'primary';
      const r = await gFetch(`/calendars/${cal}/events`, { method: 'POST', body: JSON.stringify(body) });
      const prim = lsJ('gCals', []).find(c => c.primary);
      const calId = prim ? prim.id : r.organizer && r.organizer.email || 'primary';
      await remove('events', ev.id);
      Object.assign(ev, { id: 'g-' + calId + '-' + r.id, gCal: calId, gId: r.id, gEtag: r.etag, src: prim ? prim.name : 'Google', gColor: prim ? prim.color : '' });
    }
  } catch (e) { toast(_t('У Google не збережено: ') + (e.auth ? _t('потрібен вхід') : e.message)); }
  return ev;
}
async function gDeleteEvent(ev) {
  if (!ev.gId || !gConnected() || ev.ro) return;
  try { if (!gToken()) await gAuth(''); await gFetch(`/calendars/${encodeURIComponent(ev.gCal)}/events/${encodeURIComponent(ev.gId)}`, { method: 'DELETE' }); }
  catch (e) { toast(_t('У Google не видалено: ') + (e.auth ? _t('потрібен вхід') : e.message)); }
}
/* Справи → Google Calendar (only when the task's «Показати в Google Календарі» is on).
   The copy is an event in the main calendar, tagged with extendedProperties.private.plannerTask so sync never pulls it back as a second item. */
function gTaskBody(t) {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const b = { summary: (t.done ? '✓ ' : '') + t.title, description: (t.notes || '') + (t.notes ? '\n\n' : '') + _t('Справа з планувальника'), extendedProperties: { private: { plannerTask: t.id } }, transparency: 'transparent' };
  if (t.time) { const st = parseD(t.date); const [h, m] = t.time.split(':'); st.setHours(+h, +m); const en = new Date(st.getTime() + 30 * 60000); b.start = { dateTime: st.toISOString(), timeZone: tz }; b.end = { dateTime: en.toISOString(), timeZone: tz }; }
  else { b.start = { date: t.date }; b.end = { date: addDays(t.date, 1) }; }
  return b;
}
async function gPushTask(t, interactive) {
  if (!gConnected() || !t) return;
  const want = !!(t.gOn && t.date);
  if (!want && !t.gEvId) { if (t.gDirty) { delete t.gDirty; await save('tasks', t); } return; }
  if (!gToken()) {
    if (interactive) { try { await gAuth(''); } catch (e) { t.gDirty = 1; await save('tasks', t); toast(_t('Справу збережено, у Google піде пізніше')); return; } }
    else { t.gDirty = 1; await save('tasks', t); return; }
  }
  try {
    if (!want) { await gFetch(`/calendars/primary/events/${encodeURIComponent(t.gEvId)}`, { method: 'DELETE' }).catch(e => { if (![404, 410].includes(e.status)) throw e; }); t.gEvId = ''; }
    else {
      if (t.gEvId) { try { await gFetch(`/calendars/primary/events/${encodeURIComponent(t.gEvId)}`, { method: 'PATCH', body: JSON.stringify(gTaskBody(t)) }); } catch (e) { if ([404, 410].includes(e.status)) t.gEvId = ''; else throw e; } }
      if (!t.gEvId) { const r = await gFetch('/calendars/primary/events', { method: 'POST', body: JSON.stringify(gTaskBody(t)) }); t.gEvId = r.id; }
    }
    delete t.gDirty;
  } catch (e) { t.gDirty = 1; if (interactive) toast(_t('У Google не збережено: ') + (e.auth ? _t('потрібен вхід') : e.message)); }
  await save('tasks', t);
}
async function gTaskRemoved(t) {
  if (!t || !t.gEvId || !gConnected()) return;
  const q = lsJ('gTaskDel', []); q.push(t.gEvId); lsSet('gTaskDel', JSON.stringify(q));
  if (gToken()) await gFlushTasks();
}
async function gFlushTasks() {
  if (!gToken()) return;
  const q = lsJ('gTaskDel', []), left = [];
  for (const id of q) { try { await gFetch(`/calendars/primary/events/${encodeURIComponent(id)}`, { method: 'DELETE' }); } catch (e) { if (![404, 410].includes(e.status)) left.push(id); } }
  lsSet('gTaskDel', left.length ? JSON.stringify(left) : null);
  for (const t of S.tasks.filter(x => x.gDirty)) await gPushTask(t, false);
}
function setSyncBadge(t) { G.badge = t; const b = document.getElementById('syncBtn'); if (b) b.dataset.st = t; }
const roleName = r => G_RW.includes(r) ? _t('можна змінювати') : _t('лише перегляд');
function gSettings() {
  const cals = lsJ('gCals', []); const hidden = lsJ('gHidden', []);
  const last = lsGet('gLast');
  const sh = openSheet(_t`${sheetHead(_t('Google Календар'))}<div class="sb">
    ${gConnected() ? _t`<p style="margin:0">Синхронізація увімкнена.${last ? _t(' Остання: ') + esc(new Date(last).toLocaleString(LOC, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })) + '.' : ''}</p>` :
    _t`<p style="margin:0">Увійди в Google, і події з усіх календарів твого акаунта зʼявляться тут: твої, спільні, календар дружини, якщо вона ним поділилася. Оновлення: під час відкриття, кожні 15 хвилин і кнопкою ↻ у календарі.</p>`}
    ${cals.length ? _t`<div class="fld"><span>Які календарі показувати</span>${cals.map(c => `<label class="row" style="border:1px solid var(--line);border-radius:12px;margin-top:6px"><input type="checkbox" data-gcal="${esc(c.id)}" ${hidden.includes(c.id) ? '' : 'checked'} style="width:22px;height:22px"><i class="dot" style="background:${esc(c.color || '#888')}"></i><span class="main"><span class="t">${esc(c.name)}${c.primary ? _t(' (мій)') : ''}</span><span class="s"><span>${roleName(c.role)}</span></span></span></label>`).join('')}</div>` : ''}
    ${gConnected() ? _t`<label class="row" style="border:1px solid var(--line);border-radius:12px"><input type="checkbox" data-gtasks ${lsGet('gTasksOn') === '1' ? 'checked' : ''} style="width:22px;height:22px"><i class="dot" style="background:#7986CB"></i><span class="main"><span class="t">Завдання Google (✓ у Google Календарі)</span><span class="s"><span>лише перегляд, на день терміну</span></span></span></label>` : ''}
    <details><summary class="qhint" style="cursor:pointer">Не бачиш календар дружини?</summary><p class="qhint" style="margin:8px 0 0">Тут видно все, що є у твоєму акаунті Google. Якщо її календар бачиш лише в додатку Google Календар на телефоні, бо там додано обидва акаунти, попроси її поділитися: calendar.google.com → її календар → ⋮ → Налаштування й спільний доступ → «Надати доступ певним людям» → твоя пошта. Після цього натисни «Оновити зараз», і календар зʼявиться в списку вище.</p></details>
    <details><summary class="qhint" style="cursor:pointer">Що з планувальника потрапляє в Google?</summary><div class="qhint" style="margin:8px 0 0">${gWhatGoes()}</div></details>
    <details><summary class="qhint" style="cursor:pointer">Технічне: Client ID</summary><input class="in" id="gcid" value="${esc(gClientId())}" placeholder="…apps.googleusercontent.com" style="margin-top:8px"></details>
    <p class="qhint" style="margin:0">Дані йдуть напряму між цим пристроєм і Google, без проміжних серверів. Імпорт файлом .ics теж лишається.</p>
  </div><div class="btns">${gConnected() ? _t('<button class="btn del" data-gout>Відʼєднати</button>') : _t('<button class="btn" data-ics>Імпорт .ics</button>')}<button class="btn pri" data-gsync>${gConnected() ? _t('Оновити зараз') : _t('Увійти в Google')}</button></div>`);
  bindClose(sh);
  const saveCid = () => { const v = sh.querySelector('#gcid').value.trim(); if (v !== gClientId()) lsSet('gClientId', v || null); };
  sh.querySelectorAll('[data-gcal]').forEach(cb => cb.onchange = () => {
    const h = new Set(lsJ('gHidden', [])); cb.checked ? h.delete(cb.dataset.gcal) : h.add(cb.dataset.gcal); lsSet('gHidden', JSON.stringify([...h]));
    clearTimeout(gSettings.t); gSettings.t = setTimeout(() => gSync(false), 600);
  });
  const gt = sh.querySelector('[data-gtasks]');
  if (gt) gt.onchange = async () => {
    lsSet('gTasksOn', gt.checked ? '1' : null);
    if (gt.checked && !gHas(G.tasks)) { try { await gAuth('', G.scope + ' ' + G.tasks); } catch (e) { gt.checked = false; lsSet('gTasksOn', null); toast(e.message); return; } }
    gSync(true);
  };
  sh.querySelector('[data-gsync]').onclick = async () => { saveCid(); if (!gClientId()) { toast(_t('Спершу встав Client ID (розділ «Технічне»)')); sh.querySelector('details:last-of-type').open = true; return; } closeSheet(); await gSync(true); };
  const ics = sh.querySelector('[data-ics]'); if (ics) ics.onclick = () => { closeSheet(); icsHelp(); };
  const out = sh.querySelector('[data-gout]');
  if (out) out.onclick = async () => {
    if (!await confirmBox(_t('Відʼєднати Google Календар? Події з Google буде прибрано з планувальника (у самому Google нічого не зміниться).'), _t('Відʼєднати'))) return;
    try { const t = lsGet('gToken'); if (t && window.google) google.accounts.oauth2.revoke(t, () => {}); } catch (e) {}
    ['gToken', 'gTokenExp', 'gConnected', 'gCals', 'gLast', 'gScopes', 'gTasksOn'].forEach(k => lsSet(k, null));
    for (const x of S.events.filter(x => x.id.startsWith('g-') || x.id.startsWith('gt-'))) await remove('events', x.id);
    closeSheet(); render(); toast(_t('Google Календар відʼєднано'));
  };
}
const gWhatGoes = () => _t`<b>Іде в Google:</b> події (вкладка «Календар» → + → Подія), якщо при створенні стоїть галочка «Додати також у Google Календар»; зміни й видалення подій, що прийшли з Google (крім календарів «лише перегляд»); справи, у яких увімкнено «Показати в Google Календарі» (у Google зʼявляться як подія в твоєму календарі, виконані з ✓).<br><b>Лишається тільки тут:</b> решта справ, нотатки, голосові, щоденник, настрій, закладки (звички, покупки, фінанси, авто, дні народження), подорожі, мої дані й контакти. Їх зберігає резервна копія.`;

/* ---------- menu ---------- */
function applyTheme() { const t = localStorage.getItem('theme') || ''; if (t) document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme; }
function moreMenu() {
  const th = localStorage.getItem('theme') || '';
  const last = lastBackup();
  const sh = openSheet(_t`${sheetHead(_t('Меню'))}<div class="menu">
    <button data-m="guide"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9.5"/><path d="M9.4 9.3a2.7 2.7 0 1 1 3.6 2.5c-.6.3-1 .8-1 1.5v.7"/><circle cx="12" cy="17.2" r=".6" fill="currentColor"/></svg>Як користуватися</button>
    <button data-m="notif">${ICON.bell}Нагадування і ранковий сувій</button>
    <button data-m="alarm"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="13" r="7.5"/><path d="M12 9v4l2.5 2M4 5l3-2.5M20 5l-3-2.5"/></svg>Будильник${(n => n ? ' · ' + n : '')(almNextTxt().split(',')[0])}</button>
    <button data-m="bookmarks">${ICON.task}Закладки: звички, покупки, фінанси, авто, дні народження, важливі дати, щоденник</button>
    <button data-m="sections">${ICON.note}Розділи</button>
    <button data-m="tree"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21v-6M7 15a5 5 0 0 1-1-9.6A5 5 0 0 1 15 4a5 5 0 0 1 3 9 4 4 0 0 1-6 2 4 4 0 0 1-5 0z"/></svg>Вигляд дерева: дуб чи ялинка, прикраси, тваринка</button>
    <div class="fld"><span>Тема</span><div class="chips">${[['', _t('Як у системі')], ['light', _t('Світла')], ['dark', _t('Темна')]].map(([k, n]) => `<button class="chip${th === k ? ' on' : ''}" data-th="${k}">${n}</button>`).join('')}</div></div>
    <button data-m="photo">${ICON.cam}Справи з фото: розпізнавання${phMode() === 'claude' ? ' · Claude' : ''}</button>
    <button data-m="gcal">${ICON.event}Google Календар${gConnected() ? _t(' · увімкнено') : ''}</button>
    <button data-m="backup">${ICON.file}Резервна копія: Google Drive і файл</button>
    <p class="qhint" style="margin:4px 2px">${last ? _t('Остання копія: ') + esc(new Date(last).toLocaleDateString(LOC, { day: 'numeric', month: 'long' })) + '. ' : ''}Усі дані зберігаються лише на цьому пристрої. Копія в Google Drive переносить їх на новий телефон.</p>
  </div>`);
  bindClose(sh);
  sh.querySelectorAll('[data-th]').forEach(b => b.onclick = () => { if (b.dataset.th) localStorage.setItem('theme', b.dataset.th); else localStorage.removeItem('theme'); applyTheme(); sh.querySelectorAll('[data-th]').forEach(x => x.classList.toggle('on', x === b)); });
  sh.querySelector('[data-m=notif]').onclick = () => { closeSheet(); notifSettings(); };
  sh.querySelector('[data-m=alarm]').onclick = () => { closeSheet(); alarmSheet(); };
  sh.querySelector('[data-m=guide]').onclick = () => { closeSheet(); guideSheet(); };
  sh.querySelector('[data-m=bookmarks]').onclick = () => { closeSheet(); ui.plug = null; go('bookmarks'); };
  sh.querySelector('[data-m=tree]').onclick = () => { closeSheet(); oakPicker(); };
  sh.querySelector('[data-m=sections]').onclick = () => { closeSheet(); ui.secOpen = null; go('sections'); };
  sh.querySelector('[data-m=backup]').onclick = () => { closeSheet(); backupSheet(); };
  sh.querySelector('[data-m=photo]').onclick = () => { closeSheet(); photoSettings(); };
  sh.querySelector('[data-m=gcal]').onclick = () => { closeSheet(); gSettings(); };
}
/* ---------- guide «Як користуватися» (text; interactive hints come later) ---------- */
const GUIDE = [
  [_t('Встановити'), _t`<p>На телефоні відкрий <b>${location.host + location.pathname.replace(/[^/]*$/, '')}</b> у Chrome → ⋮ → <b>Додати на головний екран</b>. ${location.host.endsWith('github.io') ? _t('Або встанови APK (Android): <a href="https://github.com/DymaStar/planner/releases/latest/download/planner.apk">завантажити</a>.') : _t('Для Android є й APK: попроси файл у того, хто дав тобі доступ.')} Працює й без інтернету.</p>`],
  [_t('Сьогодні'), _t`<p>Дата, що залишилось, погода (торкнись «погода?» і дозволь місце). Під ними живий дуб: торкнись, і подує вітер. Кнопка в куті дерева (або Меню → Вигляд дерева) відкриває <b>вигляд</b>: дуб (фото, малюнок, «дерево життя») чи ялинка, і <b>чисте дерево</b> або <b>з прикрасами</b> (тваринка, сцена місяця, предмети під деревом, на ялинці на свята іграшки й гірлянда). Дуб росте від виконаних справ, міняється з порою року, а кожна справа, виконана сьогодні, додає золоте зерно на крону.</p><p>Нижче: прострочені, справи на сьогодні, найважливіше, події на тиждень, нотатки, настрій і закладки.</p>`],
  [_t('Справи'), _t`<p><b>+</b> → Справа, або <b>Справа голосом</b>: скажи «завтра о 9 зателефонувати мамі». Свайп рядка вправо = виконано (перо викреслює), вліво = на завтра. Важлива/термінова справа потрапляє в <b>матрицю</b> (перемикач у «Справах»), там справи можна перетягувати між квадратами.</p><p><b>Проєкти</b> (+ → Проєкт): справа з підсправами, наприклад «Ремонт авто» → олива, EGR. У списку проєкт займає один рядок з прогресом 3/5, стрілка розгортає підсправи. На екрані проєкту підсправи додаються списком чи голосом (пауза = нова підсправа). Підсправа з датою чи позначками видна в «Сьогодні», календарі й матриці з кольоровою міткою проєкту. Викреслиш усі, і проєкт закриється. У картці будь-якої справи можна зробити її проєктом або вкласти в проєкт.</p><p><b>Справи з фото</b>: сфотографуй список на папері, текст розпізнається прямо на телефоні.</p>`],
  [_t('Календар'), _t`<p>Місяць, свайп для гортання, торкнись день, щоб побачити справи й події. Імпорт файлу .ics з Google. <b>Google Календар</b> (Меню → Google Календар → Увійти): синхронізація в обидва боки. Поки застосунок у тестовому режимі Google, увійти можуть лише додані тестові користувачі.</p>`],
  [_t('Книга'), _t`<p>Стрічки-закладки: нотатки (текст і голос), мої дані й контакти, мрії, ідеї, сни, подорожі зі скретч-мапою, настрій. Закладки: звички, покупки, фінанси (фото чеків), авто, дні народження, щоденник. Зайві закладки можна сховати.</p><p><b>Обмін</b>: список чи контакт можна надіслати посиланням або файлом, друг відкриває його в «Отримати від друга».</p>`],
  [_t('Нагадування'), _t`<p>Меню → Нагадування і ранковий сувій. Нагадування приходять, коли браузер може їх показати; з вимкненим екраном Android інколи затримує їх. Для важливого краще ще й системний будильник.</p><p><b>Важливі дати</b> (Книга → Закладки → Важливі дати): річниці, дні памʼяті, оплати, техогляд, страховка, документи. Повтор щороку, щомісяця чи раз, нагадування за місяць, 2 тижні, тиждень, 3 дні, день і в сам день. Дні народження теж нагадують: напередодні й зранку.</p>`],
  [_t('Будильник'), _t`<p>Меню → <b>Будильник</b>: час, дні, мелодія, анімація (дуб струшується й сиплеться листя, сова прокидається, позіхає й потягується). Спрацьовує, лише коли планувальник відкритий: браузер не може дзвонити з вимкненим екраном. Тому в картці будильника є кнопка <b>«У будильник телефона»</b>: в APK вона відкриває системний Годинник з уже виставленим часом.</p>`],
  [_t('Покупки за групами'), _t`<p>Покупки самі розходяться по групах (продукти, побутові, аптека, електроніка, одяг, для дому, інше) за словами в назві. Кольорова крапка біля покупки = група, торкнись, щоб змінити, і застосунок запамʼятає. Перемикач «За групами / Мій порядок», фільтр за групою, ⚙ для своїх груп, кольорів і слів. Ручкою ⠿ покупку можна перетягнути в іншу групу.</p>`],
  [_t('Резервна копія'), _t`<p>Усе зберігається лише на цьому пристрої. Меню → <b>Експорт</b> раз на тиждень, файл зберегти в хмару. На новому телефоні: Меню → Імпорт з файлу.</p>`],
  [_t('Заставка й віджет'), _t`<p>Тільки в APK: Меню → Встановити живу заставку з годинником (дуб і годинник: старовинний, сова або цифри), а також віджет годинника на головний екран.</p>`],
  [_t('Анімації пера'), _t`<p>Якщо в Android увімкнено «Вимкнути анімацію» (Спеціальні можливості), перо, вітер і листопад вимикаються навмисно.</p>`]
];
function guideSheet() {
  const sh = openSheet(`${sheetHead(_t('Як користуватися'))}<div class="sb guide">${GUIDE.map(([t, h], i) => `<details${i === 1 ? ' open' : ''}><summary>${t}</summary>${h}</details>`).join('')}</div>`, { full: true });
  bindClose(sh);
}
function addMenu() {
  const sh = openSheet(_t`${sheetHead(_t('Додати'))}<div class="menu">
    <button data-a="qlist">${ICON.task}Список на сьогодні</button><button data-a="qshop">${ICON.coin}Покупки на сьогодні</button>
    <button data-a="quick">${ICON.mic}Справа голосом</button>
    <button data-a="photo">${ICON.cam}Справи з фото записів</button>
    <button data-a="receipt">${ICON.cam}Фото чека</button><button data-a="expense">${ICON.coin}Витрата</button>
    <button data-a="task">${ICON.task}Справа</button><button data-a="project">${ICON.task}Проєкт (справа з підсправами)</button><button data-a="event">${ICON.event}Подія</button>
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
  if (kind === 'project') { editTask(null, { ...p, proj: true, pcolor: projNextColor() }); return; }
  if (ui.view === 'tasks' && ui.proj && projById(ui.proj)) { const pr = projById(ui.proj); p.parent = pr.id; if (pr.section) p.section = pr.section; }
  if (kind === 'qlist' || kind === 'qshop') { ui.qkFocus = kind === 'qshop' ? 'shop' : ''; go('quick'); }
  else if (kind === 'quick') quickTask(true);
  else if (kind === 'photo') photoTasks(p);
  else if (kind === 'receipt') receiptPick();
  else if (kind === 'expense') editExpense(null, {});
  else if (kind === 'task') editTask(null, p);
  else if (kind === 'event') editEvent(null, p);
  else if (kind === 'note') editNote(null, p);
  else editNote(null, { ...p, startRec: true });
}

/* ---------- events ---------- */
function go(v) { if (location.hash !== '#' + v) location.hash = v; else { ui.view = v; render(); } }
function route() {
  let h = location.hash.slice(1); if (h === 'shop') { h = 'quick'; ui.qkFocus = 'shop'; }
  // links from the Android widget and shortcuts: #new, #voice (add a task), #mood, #goals… (a page of the Book)
  const act = { new: 'task', voice: 'quick' }[h];
  if (act) { h = 'today'; history.replaceState(null, '', '#today'); setTimeout(() => newItem(act), 350); }
  else if (h && !TITLES[h] && BK[h]) { ui.book = h; h = 'book'; history.replaceState(null, '', '#book'); }
  const prev = ui.view; ui.view = TITLES[h] ? h : 'today'; if (ui.view !== 'tasks') ui.proj = null;
  render(); window.scrollTo(0, 0);
  if (prev !== ui.view && booted) turn($('#view'), ORDER.indexOf(ui.view) - ORDER.indexOf(prev));
}
let booted = false;
document.addEventListener('click', async e => {
  const el = e.target.closest('button,[role=button],input[data-plugon]'); if (!el) return;
  const d = el.dataset;
  if (e.target.closest('#oak')) { gust(); return; }
  if (d.oakmode !== undefined) { oakPicker(); return; }
  if (await plugClick(d, el)) return;
  if (d.toggle) { const t = S.tasks.find(x => x.id === d.toggle); if (t) { t.done = !t.done; if (t.done) { spark(el); await penDone(el.closest('.row')); } await save('tasks', t); await projAfter(t); if (t.goal) await goalSyncTask(t); render(); if (t.gEvId) gPushTask(t, false); } }
  else if (d.openTask) editTask(d.openTask);
  else if (d.openEvent) editEvent(d.openEvent);
  else if (d.openNote) editNote(d.openNote);
  else if (d.play) togglePlay(d.play, el);
  else if (d.day) { ui.calSel = d.day; if (d.day.slice(0, 7) !== ui.calMonth) ui.calMonth = d.day.slice(0, 7); render(); }
  else if (d.mon) { const [y, m] = ui.calMonth.split('-').map(Number); const n = new Date(y, m - 1 + Number(d.mon), 1); ui.calMonth = ymd(n).slice(0, 7); render(); turn($('.grid'), Number(d.mon)); }
  else if ('wx' in d) { if (lsGet('wxLoc')) fetchWeather(true).then(() => toast(_t('Погоду оновлено'))); else askWeather(); }
  else if ('gsyncbtn' in d) { if (!gConnected()) gSettings(); else gSync(true); }
  else if (d.bkn) { if (d.bkn === 'drive') { await driveBackup(true); } else lsSet('bkSnooze', String(Date.now() + 3 * 864e5)); render(); }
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
document.addEventListener('submit', e => { const f = e.target.closest('[data-addf]'); if (!f) return; e.preventDefault(); plugSubmit(f); });
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.id === 'diaryIn') { e.preventDefault(); document.querySelector('[data-diarysave]').click(); return; }
  if (e.key === 'Escape' && sheetStack.length) closeSheet();
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[role=button]')) { e.preventDefault(); e.target.click(); }
});
/* swipe: between tabs, or months on the calendar grid */
let tStart = null;
document.addEventListener('touchstart', e => { if (sheetStack.length || e.touches.length > 1) { tStart = null; return; } const t = e.touches[0]; tStart = { x: t.clientX, y: t.clientY, el: e.target, at: Date.now() }; }, { passive: true });
document.addEventListener('touchend', e => {
  if (!tStart) return; const t = e.changedTouches[0]; const dx = t.clientX - tStart.x, dy = t.clientY - tStart.y; const el = tStart.el, at = tStart.at; tStart = null;
  if (Math.abs(dx) < 70 || Math.abs(dy) > Math.abs(dx) * .6 || Date.now() - at > 700) return;
  if (el.closest('.chips,.scroll,[data-task],input,textarea,select,audio,nav')) return;
  if (el.closest('.grid')) { const b = document.querySelector(`[data-mon="${dx < 0 ? 1 : -1}"]`); if (b) b.click(); return; }
  if (!el.closest('main')) return;
  const tabs = ORDER.slice(0, 5); const i = tabs.indexOf(ui.view); if (i < 0) return;
  const j = i + (dx < 0 ? 1 : -1); if (j >= 0 && j < tabs.length) go(tabs[j]);
}, { passive: true });
$('#fab').onclick = addMenu;
$('#moreBtn').onclick = moreMenu;
$('#searchBtn').onclick = searchSheet;
window.addEventListener('hashchange', route);

/* ---------- task by voice / quick text ---------- */
const WD_FULL = { 'понеділ': 1, 'вівтор': 2, 'серед': 3, 'четвер': 4, 'пʼятниц': 5, "п'ятниц": 5, 'пятниц': 5, 'субот': 6, 'неділ': 0 };
const NUMW = { 'першій': 1, 'одній': 1, 'другій': 2, 'третій': 3, 'четвертій': 4, 'пʼятій': 5, "п'ятій": 5, 'шостій': 6, 'сьомій': 7, 'восьмій': 8, 'девʼятій': 9, "дев'ятій": 9, 'десятій': 10, 'одинадцятій': 11, 'дванадцятій': 12 };
function parseQuick(raw) {
  let s = ' ' + raw.trim() + ' '; const out = { important: false, urgent: false, date: '', time: '', section: '' };
  const cut = re => { const m = s.match(re); if (m) s = s.replace(m[0], ' '); return m; };
  if (cut(/\s(дуже\s)?важлив(о|а|е)(?=[\s,.!?]|$)[,.]?/i)) out.important = true;
  if (cut(/\s(дуже\s)?терміново(?=[\s,.!?]|$)[,.]?/i)) out.urgent = true;
  const t = todayS(); let m;
  if (cut(/\sпіслязавтра(?=[\s,.!?]|$)/i)) out.date = addDays(t, 2);
  else if (cut(/\sзавтра(?=[\s,.!?]|$)/i)) out.date = addDays(t, 1);
  else if (cut(/\sсьогодні(?=[\s,.!?]|$)/i)) out.date = t;
  else if (m = cut(/\sчерез\s(\d+|один|два|три|тиждень)\s*(дн(і|я|ів)|день|тижн(і|я|ів))?(?=[\s,.!?]|$)/i)) {
    const n = { 'один': 1, 'два': 2, 'три': 3, 'тиждень': 7 }[m[1].toLowerCase()] || +m[1];
    out.date = addDays(t, /тижн/i.test(m[2] || '') ? n * 7 : n);
  } else if (m = cut(/\s(?:в|у|во)\s(понеділ\S*|вівтор\S*|серед\S*|четвер\S*|п.?ятниц\S*|субот\S*|неділ\S*)/i)) {
    const k = Object.keys(WD_FULL).find(k => m[1].toLowerCase().replace("'", 'ʼ').startsWith(k.replace("'", 'ʼ'))) || Object.keys(WD_FULL).find(k => m[1].toLowerCase().startsWith(k));
    const wd = WD_FULL[k]; const d = parseD(t); let add = (wd - d.getDay() + 7) % 7; if (add === 0) add = 7; out.date = addDays(t, add);
  } else if (m = cut(new RegExp('\\s(\\d{1,2})\\s(' + MONTHS_G.join('|') + ')(?=[\\s,.!?]|$)', 'i'))) {
    const mi = MONTHS_G.indexOf(m[2].toLowerCase()); const y = new Date().getFullYear();
    let d = new Date(y, mi, +m[1]); if (ymd(d) < t) d = new Date(y + 1, mi, +m[1]); out.date = ymd(d);
  }
  if (m = cut(/\s(?:о|об|на)\s(\d{1,2})(?:[:.\s](\d{2}))?(?:\s(годин\S*))?(?:\s(ранку|вечора|дня|ночі))?(?=\s)/i)) {
    let h = +m[1]; const mm = m[2] || '00'; if (/вечора|дня/i.test(m[4] || '') && h < 12) h += 12; if (h < 24 && +mm < 60) out.time = pad(h) + ':' + mm;
  } else if (m = cut(/\s(?:о|об)\s(\S+ій)(?:\s(ранку|вечора|дня))?(?=[\s,.!?]|$)/i)) {
    let h = NUMW[m[1].toLowerCase()]; if (h) { if (/вечора|дня/i.test(m[2] || '') && h < 12) h += 12; out.time = pad(h) + ':00'; }
  }
  for (const sec of S.sections) {
    const re = new RegExp(_t('\\s(?:(?:в|у|до)\\s)?(?:розділ\\S*\\s)?') + sec.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\S*', 'i');
    if (re.test(s) && (new RegExp(_t('розділ\\S*\\s') + sec.name, 'i').test(s) || new RegExp(sec.name + '\\S*\\s*$', 'i').test(s.trim()))) { s = s.replace(re, ' '); out.section = sec.id; break; }
  }
  if (out.time && !out.date) out.date = out.time < pad(new Date().getHours()) + ':' + pad(new Date().getMinutes()) ? addDays(t, 1) : t;
  let title = s.replace(/\s+/g, ' ').replace(/^[\s,.\-–]+|[\s,.\-–]+$/g, '').replace(/\s,/g, ',');
  out.title = title ? title[0].toUpperCase() + title.slice(1) : '';
  return out;
}
function quickTask(listen) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const sh = openSheet(_t`${sheetHead(_t('Справа голосом'))}<div class="sb">
    ${SR ? _t`<div class="rec" style="padding:4px 0"><button class="recbtn" id="qmic" aria-label="Говорити">${ICON.mic}</button><div id="qst" style="color:var(--mute);text-align:center">Натисни й скажи, наприклад: «завтра о 10 замінити масло, важливо»</div></div>` : _t`<p class="qhint" style="margin:0">Напиши або продиктуй клавіатурою, наприклад: «завтра о 10 замінити масло, важливо»</p>`}
    <textarea class="in" id="qtx" rows="2" placeholder="Що треба зробити і коли?" ${SR ? '' : 'autofocus'}></textarea>
    <div id="qpv"></div>
  </div><div class="btns"><button class="btn" data-qfull>Детальніше</button><button class="btn pri" data-qadd>Створити</button></div>`, { sticky: true, onClose: () => { try { rec && rec.abort(); } catch (e) {} } });
  bindClose(sh);
  const tx = sh.querySelector('#qtx'), pv = sh.querySelector('#qpv');
  const show = () => {
    const r = parseQuick(tx.value); const q = quadOf(r);
    pv.innerHTML = r.title ? `<div class="list"><div class="row"><span class="main"><span class="t">${esc(r.title)}</span><span class="s">${[r.date ? `<span>${esc(fmtDate(r.date))}${r.time ? ' ' + esc(r.time) : ''}</span>` : _t('<span>без дати</span>'), r.section ? `<span>${secPill(r.section)}</span>` : '', r.important ? _t('<span class="flag f-i">важливо</span>') : '', r.urgent ? _t('<span class="flag f-u">терміново</span>') : '', `<span style="color:${q.c}">${q.name}</span>`].join('')}</span></span></div></div>` : '';
    return r;
  };
  tx.oninput = show;
  const add = async () => { const r = show(); if (!r.title) { toast(_t('Скажи, що треба зробити')); return; }
    await save('tasks', { id: uid(), title: r.title, notes: '', section: r.section, date: r.date, time: r.time, important: r.important, urgent: r.urgent, done: false, created: now() });
    closeSheet(); render(); toast(_t('Справу додано')); };
  sh.querySelector('[data-qadd]').onclick = add;
  sh.querySelector('[data-qfull]').onclick = () => { const r = show(); closeSheet(); editTask(null, { title: r.title, date: r.date, time: r.time, important: r.important, urgent: r.urgent, section: r.section }); };
  let rec = null;
  if (!SR) return;
  const mic = sh.querySelector('#qmic'), st = sh.querySelector('#qst');
  const go = () => {
    if (rec) { rec.stop(); return; }
    rec = new SR(); rec.lang = LOC; rec.interimResults = true; rec.continuous = false;
    rec.onresult = e => { tx.value = [...e.results].map(r => r[0].transcript).join(' '); inkFlash(tx); show(); };
    rec.onerror = e => { st.textContent = e.error === 'not-allowed' ? _t('Немає доступу до мікрофона. Можна написати текстом.') : _t('Не почув. Спробуй ще раз або напиши.'); };
    rec.onend = () => { mic.classList.remove('live'); rec = null; if (tx.value.trim()) st.textContent = _t('Перевір і натисни «Створити»'); };
    try { rec.start(); mic.classList.add('live'); st.textContent = _t('Слухаю…'); } catch (e) { rec = null; }
  };
  mic.onclick = go; if (listen) go();
}

/* ---------- reminders, morning scroll, search ---------- */
const REM_OPTS = [['', _t('Без нагадування')], ['0', _t('У момент події')], ['10', _t('За 10 хвилин')], ['30', _t('За 30 хвилин')], ['60', _t('За 1 годину')], ['1440', _t('За 1 день')]];
const remSelect = v => _t`<label class="fld"><span>Нагадування</span><select class="in" name="remind">${REM_OPTS.map(([k, n]) => `<option value="${k}"${String(v ?? '') === k ? ' selected' : ''}>${n}</option>`).join('')}</select></label>`;
function remindAt(x) {
  if (x.remind === '' || x.remind == null || !x.date) return 0;
  const tm = x.time || x.start || '09:00'; const d = parseD(x.date); const [h, m] = tm.split(':'); d.setHours(+h, +m, 0, 0);
  return d.getTime() - (+x.remind) * 60000;
}
function dueReminders() {
  const shown = JSON.parse(lsGet('remShown', '{}')); const nowT = Date.now(); const out = [];
  for (const [kind, arr] of [['task', S.tasks], ['event', S.events]]) for (const x of arr) {
    if (kind === 'task' && x.done) continue;
    const at = remindAt(x); if (!at || at > nowT || nowT - at > 36 * 3600e3) continue;
    const key = x.id + '@' + at; if (shown[key]) continue; out.push({ kind, x, key });
  }
  // з кількох прострочених нагадувань однієї дати показуємо лише останнє; нічого раніше за створення запису
  try { const last = {}; for (const r of dateRems()) if (r.at <= nowT && nowT - r.at <= 36 * 3600e3 && r.at >= r.since - 60000 && !shown[r.key] && (!last[r.id] || last[r.id].at < r.at)) last[r.id] = r;
    for (const r of Object.values(last)) out.push({ kind: 'date', x: r, key: r.key }); } catch (e) {}
  return out;
}
async function notify(title, body, tag) {
  try {
    if (!('Notification' in window) || Notification.permission !== 'granted') return false;
    const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration();
    if (reg) { await reg.showNotification(title, { body, tag, icon: 'icon-192.png', badge: 'icon-192.png', data: { url: './#today' } }); return true; }
    new Notification(title, { body, tag, icon: 'icon-192.png' }); return true;
  } catch (e) { return false; }
}
async function checkReminders() {
  const due = dueReminders(); if (!due.length) return;
  const shown = JSON.parse(lsGet('remShown', '{}'));
  for (const { kind, x, key } of due) {
    shown[key] = Date.now();
    if (kind === 'date') { await notify(x.title, x.body, key); if (!document.hidden) banner(x.title, x.body, () => { ui.plug = x.key.includes(':b') ? 'bdays' : 'dates'; go('bookmarks'); }); continue; }
    const when = (x.time || x.start) ? _t`${fmtDate(x.date)} о ${x.time || x.start}` : fmtDate(x.date);
    await notify(kind === 'task' ? _t('Справа: ') + x.title : _t('Подія: ') + x.title, when + (x.place ? ' · ' + x.place : ''), key);
    if (!document.hidden) banner(`${kind === 'task' ? _t('Нагадування') : _t('Скоро подія')}: ${x.title}`, when, () => kind === 'task' ? editTask(x.id) : editEvent(x.id));
  }
  for (const k of Object.keys(shown)) if (Date.now() - shown[k] > 7 * 864e5) delete shown[k];
  lsSet('remShown', JSON.stringify(shown));
}
function banner(title, sub, onOpen) {
  const b = document.createElement('div'); b.className = 'banner';
  b.innerHTML = _t`<div class="main"><b>${esc(title)}</b><span>${esc(sub)}</span></div><button class="btn" data-bo>Відкрити</button><button class="ib" data-bx aria-label="Закрити">${ICON.x}</button>`;
  document.body.appendChild(b);
  b.querySelector('[data-bo]').onclick = () => { b.remove(); onOpen && onOpen(); };
  b.querySelector('[data-bx]').onclick = () => b.remove();
  setTimeout(() => b.remove(), 60000);
  try { buzz([30, 60, 30]); } catch (e) {}
}
function topThree() {
  const t = todayS(); const open = S.tasks.filter(x => !x.done && !x.proj);
  const score = x => (x.important && x.urgent ? 100 : 0) + (x.date && x.date < t ? 60 : 0) + (x.date === t ? 40 : 0) + (x.important ? 25 : 0) + (x.urgent ? 15 : 0) - (x.date && x.date > t ? 50 : 0);
  return open.filter(x => !x.date || x.date <= t || (x.important && x.urgent)).sort((a, b) => score(b) - score(a) || byTaskOrder(a, b)).slice(0, 3);
}
function morningDue() {
  if (lsGet('mornOn', '1') !== '1') return false;
  const t = todayS(); if (lsGet('mornShown') === t) return false;
  const [h, m] = lsGet('mornTime', '07:00').split(':'); const d = new Date(); return d.getHours() * 60 + d.getMinutes() >= +h * 60 + +m && d.getHours() < 14;
}
function morningScroll(force) {
  if (!force && !morningDue()) return;
  lsSet('mornShown', todayS());
  const top = topThree(); const ev = S.events.filter(e => e.date === todayS()).sort(byEvent)[0];
  const d = new Date();
  const sh = openSheet(_t`${sheetHead(_t('Ранковий сувій'))}<div class="sb">
    <p style="margin:0;font:italic 600 22px/1.3 var(--serif)">${dayMon(d)}, ${WDL[d.getDay()]}. ${top.length ? _t('Три головні справи:') : _t('Головних справ немає, гарний день для планів.')}</p>
    ${top.length ? `<div class="list">${top.map((x, i) => `<div class="row" style="gap:12px"><b style="font:700 28px/1 var(--serif);color:var(--gold);width:22px">${i + 1}</b>${taskRow(x).replace(/^<div class="row[^"]*"[^>]*>/, '<div class="main" style="flex-direction:row;align-items:center;gap:10px" data-task="' + esc(x.id) + '">')}</div>`).join('')}</div>` : ''}
    ${ev ? _t`<h2 style="margin-top:6px">Перша подія</h2><div class="list">${eventRow(ev, { noDate: true })}</div>` : ''}
    ${(w => w ? _t`<h2 style="margin-top:6px">Мудрість дня</h2><p class="wis-t" style="margin:0 2px">${esc(w.text)}</p>` : '')(window.WISDOM && wisPick(wisState().cat, Date.parse(todayS() + 'T00:00:00Z'), wisState().off || 0))}
  </div><div class="btns"><button class="btn pri" data-close>До справ</button></div>`);
  bindClose(sh);
}
async function morningNotify() {
  if (!morningDue() || !document.hidden) return;
  const top = topThree(); if (!top.length) return;
  if (await notify(_t('Ранковий сувій'), top.map((x, i) => `${i + 1}. ${x.title}`).join('\n'), 'morning')) lsSet('mornShown', todayS());
}
async function askNotify() {
  if (!('Notification' in window)) { toast(_t('Цей браузер не показує сповіщення. На iPhone спершу додай застосунок на головний екран.')); return false; }
  const r = await Notification.requestPermission(); if (r !== 'granted') { toast(_t('Сповіщення не дозволено. Нагадування показуватимуться всередині застосунку.')); return false; }
  await registerPeriodic(); toast(_t('Сповіщення увімкнено')); return true;
}
async function registerPeriodic() {
  try { const reg = await navigator.serviceWorker.ready; if ('periodicSync' in reg) { await reg.periodicSync.register('planner-check', { minInterval: 60 * 60 * 1000 }); } } catch (e) {}
}
function syncSwState() {
  // the service worker reads this snapshot to show reminders/morning scroll when the app is closed (Chrome on Android)
  try {
    const snap = { at: Date.now(), tx: { at: _t('о '), rem: _t('нагадування'), morning: _t('Ранковий сувій') }, morning: lsGet('mornOn', '1') === '1' ? lsGet('mornTime', '07:00') : '', mornShown: lsGet('mornShown'), top: topThree().map(x => x.title),
      rem: [...S.tasks.filter(x => !x.done), ...S.events].map(x => ({ id: x.id, t: x.title, at: remindAt(x), when: (x.time || x.start || '') })).filter(r => r.at && r.at > Date.now() - 3600e3).slice(0, 300)
        .concat((() => { try { return dateRems().filter(r => r.at > Date.now() - 3600e3).map(r => ({ id: r.key, t: r.title, at: r.at, b: r.body })); } catch (e) { return []; } })()) };
    caches.open('planner-state').then(c => c.put('./__state', new Response(JSON.stringify(snap), { headers: { 'Content-Type': 'application/json' } })));
  } catch (e) {}
}
function notifSettings() {
  const perm = 'Notification' in window ? Notification.permission : 'unsupported';
  const ios = /iPhone|iPad/.test(navigator.userAgent);
  const sh = openSheet(_t`${sheetHead(_t('Нагадування'))}<div class="sb">
    <p style="margin:0">Сповіщення: <b>${perm === 'granted' ? _t('дозволено') : perm === 'denied' ? _t('заборонено в налаштуваннях браузера') : perm === 'unsupported' ? _t('недоступні в цьому браузері') : _t('ще не дозволено')}</b></p>
    <div class="warn">Чесно про обмеження: поки застосунок відкритий, нагадування спрацьовують точно. Коли він закритий, Chrome на Android сам вирішує, як часто будити застосунок (зазвичай раз на кілька годин), тож сповіщення може запізнитися. ${ios ? _t('На iPhone сповіщення працюють лише для застосунку, доданого на головний екран, і лише поки він відкритий або щойно був відкритий.') : _t('На iPhone сповіщення працюють лише для застосунку, доданого на головний екран.')} Для будильника використовуй будильник телефона.</div>
    <label class="row" style="border:1px solid var(--line);border-radius:12px"><span class="main"><span class="t">Ранковий сувій</span><span class="s"><span>три головні справи і перша подія</span></span></span><label class="sw-tog"><input type="checkbox" id="mornOn" ${lsGet('mornOn', '1') === '1' ? 'checked' : ''}><span></span></label></label>
    <label class="fld"><span>Час ранкового сувою</span><input class="in" type="time" id="mornTime" value="${esc(lsGet('mornTime', '07:00'))}"></label>
  </div><div class="btns"><button class="btn" data-mtest>Показати сувій</button>${perm !== 'granted' && perm !== 'unsupported' ? _t('<button class="btn pri" data-nperm>Дозволити сповіщення</button>') : _t('<button class="btn pri" data-close>Готово</button>')}</div>`);
  bindClose(sh);
  sh.querySelector('#mornOn').onchange = e => { lsSet('mornOn', e.target.checked ? '1' : '0'); syncSwState(); };
  sh.querySelector('#mornTime').onchange = e => { lsSet('mornTime', e.target.value || '07:00'); syncSwState(); };
  sh.querySelector('[data-mtest]').onclick = () => { closeSheet(); morningScroll(true); };
  const np = sh.querySelector('[data-nperm]'); if (np) np.onclick = async () => { await askNotify(); closeSheet(); };
}
function searchSheet() {
  const sh = openSheet(_t`${sheetHead(_t('Пошук'))}<div class="sb"><input class="in" id="sq" type="search" placeholder="Справи, нотатки, контакти, мрії…" autofocus enterkeyhint="search"><div id="sr"></div></div>`, { full: true });
  bindClose(sh);
  const q = sh.querySelector('#sq'), out = sh.querySelector('#sr');
  const norm = s => String(s || '').toLowerCase().replace(/ʼ|'/g, '’');
  const run = () => {
    const w = norm(q.value).trim().split(/\s+/).filter(Boolean); if (!w.length) { out.innerHTML = ''; return; }
    const hit = (...f) => { const t = norm(f.join(' ')); return w.every(x => t.includes(x)); };
    const tks = S.tasks.filter(x => hit(x.title, x.notes, secById(x.section)?.name)).sort((a, b) => a.done - b.done || byTaskOrder(a, b)).slice(0, 50);
    const evs = S.events.filter(x => hit(x.title, x.notes, x.place, x.src)).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 50);
    const nts = S.notes.filter(x => hit(x.title, x.text, secById(x.section)?.name)).slice(0, 50);
    out.innerHTML = (tks.length ? _t`<h2>Справи · ${tks.length}</h2>${listOr(tks.map(x => taskRow(x)), '')}` : '') + (evs.length ? _t`<h2>Події · ${evs.length}</h2>${listOr(evs.map(e => eventRow(e)), '')}` : '') + (nts.length ? _t`<h2>Нотатки · ${nts.length}</h2>${listOr(nts.map(noteRow), '')}` : '') + bookSearch(hit) || _t('<p class="empty">Нічого не знайдено.</p>');
  };
  q.oninput = run;
  out.addEventListener('click', e => { if (e.target.closest('[data-open-task],[data-open-event],[data-open-note]')) setTimeout(() => { const s = sheetStack[0]; if (s) { s.el.remove(); sheetStack.shift(); } }, 0); });
}

/* ---------- gestures: swipe a task row, drag in the matrix ---------- */
function postponeTask(t) { const base = t.date && t.date > todayS() ? t.date : todayS(); t.date = addDays(base, 1); }
(() => {
  let sw = null, dg = null;
  const rowOf = el => el && el.closest && el.closest('[data-task]');
  document.addEventListener('touchstart', e => {
    const row = rowOf(e.target); if (!row || e.touches.length > 1 || sheetStack.length) return;
    const t = e.touches[0];
    if (e.target.closest('.grip')) return; // the grip drags at once (reorder engine below)
    if (row.closest('.mx')) {
      dg = { row, id: row.dataset.task, x: t.clientX, y: t.clientY, on: false, timer: setTimeout(() => { if (!dg) return; dg.on = true; dg.rd = true; RD.start(row, t.clientX, t.clientY); }, 320) };
      return;
    }
    sw = { row, id: row.dataset.task, x: t.clientX, y: t.clientY, dx: 0, lock: null };
  }, { passive: true });
  document.addEventListener('touchmove', e => {
    const t = e.touches[0];
    if (dg) {
      if (!dg.on) { if (Math.hypot(t.clientX - dg.x, t.clientY - dg.y) > 10) { clearTimeout(dg.timer); dg = null; } return; }
      e.preventDefault(); RD.move(t.clientX, t.clientY); return;
    }
    if (!sw) return;
    const dx = t.clientX - sw.x, dy = t.clientY - sw.y;
    if (sw.lock === null && Math.hypot(dx, dy) > 8) sw.lock = Math.abs(dx) > Math.abs(dy) * 1.3 ? 'x' : 'y';
    if (sw.lock !== 'x') return;
    e.preventDefault(); sw.dx = dx;
    const r = sw.row; r.classList.add('swiping'); r.style.setProperty('--sx', dx + 'px');
    const done = r.classList.contains('done');
    r.dataset.sw = dx > 0 ? (done ? _t('↺ Повернути') : _t('✓ Виконано')) : _t('→ На завтра');
    r.classList.toggle('swr', dx > 0); r.classList.toggle('swl', dx < 0); r.classList.toggle('arm', Math.abs(dx) > 90);
  }, { passive: false });
  document.addEventListener('touchend', async () => {
    if (dg) { clearTimeout(dg.timer); const was = dg.on; dg = null; if (was) await RD.end(); return; }
    if (!sw) return; const s = sw; sw = null;
    const r = s.row; r.classList.remove('swiping', 'arm'); r.style.setProperty('--sx', '0px');
    if (s.lock !== 'x' || Math.abs(s.dx) < 90) { setTimeout(() => r.classList.remove('swr', 'swl'), 200); return; }
    const t = S.tasks.find(x => x.id === s.id); if (!t) return;
    if (s.dx > 0) { t.done = !t.done; if (t.done) spark(r.querySelector('.chk') || r); }
    else { postponeTask(t); toast(_t('Перенесено на ') + fmtDate(t.date)); }
    try { buzz(12); } catch (e) {}
    if (s.dx > 0 && t.done) { setTimeout(() => r.classList.remove('swr', 'swl'), 0); await penDone(r); }
    await save('tasks', t); await projAfter(t); if (t.goal) await goalSyncTask(t); render(); if (t.gEvId) gPushTask(t, false);
  });
  document.addEventListener('touchcancel', () => { if (dg) { clearTimeout(dg.timer); if (dg.on) RD.cancel(); dg = null; } if (sw) { sw.row.classList.remove('swiping', 'arm', 'swr', 'swl'); sw.row.style.setProperty('--sx', '0px'); sw = null; } });
  function startDrag(x, y) {
    if (!dg) return; dg.on = true;
    const r = dg.row.getBoundingClientRect(); const g = dg.row.cloneNode(true);
    g.className = 'row ghost'; g.style.width = r.width + 'px'; document.body.appendChild(g); dg.ghost = g; dg.ox = x - r.left; dg.oy = y - r.top;
    dg.row.classList.add('dragsrc'); try { buzz(20); } catch (e) {}
    moveDrag(x, y);
  }
  function moveDrag(x, y) {
    dg.ghost.style.transform = `translate(${x - dg.ox}px,${y - dg.oy}px) rotate(-2deg)`;
    dg.ghost.style.visibility = 'hidden'; const el = document.elementFromPoint(x, y); dg.ghost.style.visibility = '';
    const q = el && el.closest('.q'); document.querySelectorAll('.q').forEach(z => z.classList.toggle('over', z === q)); dg.q = q;
  }
  function cancelDrag() { if (!dg) return; dg.ghost && dg.ghost.remove(); dg.row.classList.remove('dragsrc'); document.querySelectorAll('.q.over').forEach(z => z.classList.remove('over')); }
  async function endDrag() {
    const q = dg.q, id = dg.id; cancelDrag(); if (!q) return;
    const Q = QUADS.find(z => z.k === +q.dataset.q); const t = S.tasks.find(x => x.id === id); if (!Q || !t) return;
    if (!!t.important === Q.i && !!t.urgent === Q.u) return;
    t.important = Q.i; t.urgent = Q.u; await save('tasks', t); render(); toast(_t('Тепер: ') + Q.name);
  }
  // mouse drag on desktop (HTML5 DnD)
  document.addEventListener('dragstart', e => { const r = rowOf(e.target); if (!r || !r.closest('.mx')) return; e.dataTransfer.setData('text/plain', r.dataset.task); r.classList.add('dragsrc'); });
  document.addEventListener('dragend', e => { const r = rowOf(e.target); if (r) r.classList.remove('dragsrc'); document.querySelectorAll('.q.over').forEach(z => z.classList.remove('over')); });
  document.addEventListener('dragover', e => { const q = e.target.closest && e.target.closest('.q'); if (!q) return; e.preventDefault(); document.querySelectorAll('.q').forEach(z => z.classList.toggle('over', z === q)); });
  document.addEventListener('drop', async e => {
    const q = e.target.closest && e.target.closest('.q'); if (!q) return; e.preventDefault();
    const t = S.tasks.find(x => x.id === e.dataTransfer.getData('text/plain')); const Q = QUADS.find(z => z.k === +q.dataset.q); if (!t || !Q) return;
    t.important = Q.i; t.urgent = Q.u; await save('tasks', t); render(); toast(_t('Тепер: ') + Q.name);
  });
})();

/* ---------- wave 1: ink pen effect ---------- */
const INK = { known: null, strike: null };
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
function inkFlash(el) { if (!el || calm()) return; el.classList.remove('inkwet'); void el.offsetWidth; el.classList.add('inkwet'); }
document.addEventListener('input', e => { const t = e.target; if (t.matches && t.matches('textarea.in, input.in:not([type=date]):not([type=time]):not([type=number]):not([type=checkbox]):not([type=file])')) inkFlash(t); });
// remember which checkbox was pressed on a not-yet-done row: after re-render it gets an animated pen strike
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('.chk'); if (!b) return;
  const row = b.closest('.row'); if (!row || row.classList.contains('done')) return;
  const a = [...b.attributes].find(x => x.name.startsWith('data-')); if (a) INK.strike = `[${a.name}="${CSS.escape(a.value)}"]`;
}, true);
// the pen strikes the row out where it stands, and only then the list re-sorts or hides done items
async function penDone(row) {
  INK.strike = null; if (!row || calm()) return;
  row.classList.add('done', 'inkstrike'); await new Promise(r => setTimeout(r, 750));
}
let inkQueue = Promise.resolve();
function inkType(el, text) { // dictated text is "written" letter by letter
  if (!text) return inkQueue;
  inkQueue = inkQueue.then(() => new Promise(res => {
    const pre = el.value && !/\s$/.test(el.value) ? ' ' : '';
    if (calm()) { el.value += pre + text; res(); return; }
    const s = pre + text; let i = 0;
    const step = () => { if (!el.isConnected) return res(); el.value += s.slice(i, i + 2); i += 2; if (i % 6 === 0) inkFlash(el); el.scrollTop = el.scrollHeight; if (i < s.length) setTimeout(step, 22); else { inkFlash(el); res(); } };
    step();
  }));
  return inkQueue;
}
function inkIds() { const ids = new Set(); ['tasks', 'notes', 'events'].forEach(k => S[k].forEach(x => ids.add(x.id))); (S.extra.journal?.list || []).forEach(x => ids.add(x.id)); (S.extra.diary?.list || []).forEach(x => ids.add(x.id)); (S.extra.contacts?.list || []).forEach(x => ids.add(x.id)); (S.extra.trips?.list || []).forEach(x => ids.add(x.id)); Object.keys(S.extra.mood?.days || {}).forEach(d => ids.add('mood-' + d)); return ids; }
function inkAfter() {
  const ids = inkIds(); const prev = INK.known; INK.known = ids;
  if (calm()) { INK.strike = null; return; }
  if (prev) ids.forEach(id => {
    if (prev.has(id)) return; const q = CSS.escape(id);
    document.querySelectorAll(`#view [data-task="${q}"] .t, #view [data-open-note="${q}"] .t, #view [data-open-event="${q}"] .t, #view [data-ink="${q}"]`).forEach(t => {
      t.style.setProperty('--dur', Math.min(1.8, .35 + (t.textContent.length * .035)) + 's'); t.classList.add('inkwrite');
      t.addEventListener('animationend', () => t.classList.remove('inkwrite'), { once: true });
    });
  });
  if (INK.strike) { const el = document.querySelector('#view ' + INK.strike); const row = el && el.closest('.row'); if (row && row.classList.contains('done')) row.classList.add('inkstrike'); INK.strike = null; }
}

/* ---------- wave 1: the Book (ribbon bookmarks), my data, contacts, dreams/ideas/sleep ---------- */
const BK = {
  me: { name: _t('Мої дані'), hint: _t('телефон, адреса, важливі номери'), c: '#6b4a2b' },
  contacts: { name: _t('Контакти'), hint: _t('записна книга з фото й соцмережами'), c: '#2f6f73' },
  wish: { name: _t('Мої мрії'), hint: _t('чого хочу в житті'), c: '#a8436a', one: _t('мрія'), add: _t('Нова мрія') },
  idea: { name: _t('Мої ідеї'), hint: _t('думки, які не можна загубити'), c: '#b47d12', one: _t('ідея'), add: _t('Нова ідея') },
  dream: { name: _t('Мої сни'), hint: _t('записати, поки памʼятаю'), c: '#3d4f8c', one: _t('сон'), add: _t('Записати сон') }
};
const JKINDS = ['wish', 'idea', 'dream'];
TITLES.book = _t('Книга');
ui.book = null; ui.jtag = ''; ui.cq = '';
const XD = k => (S.extra[k] = S.extra[k] || ({ me: { name: '', phone: '', phone2: '', email: '', address: '', notes: '' }, contacts: { list: [] }, journal: { list: [] } })[k]);
const saveXD = async k => { await dbPut('extra', { id: k, data: XD(k) }); };
const telHref = p => 'tel:' + String(p || '').replace(/[^\d+*#]/g, '');
const initials = n => String(n || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0] || '').join('').toUpperCase() || '?';
const hue = s => [...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % 360;
const ava = (c, big) => c.photo ? `<img class="ava${big ? ' big' : ''}" src="${esc(c.photo)}" alt="">` : `<span class="ava${big ? ' big' : ''}" style="background:hsl(${hue(c.name)} 35% 42%)">${esc(initials(c.name))}</span>`;
const IC = {
  phone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/></svg>',
  share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/></svg>',
  star: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/></svg>',
  inbox: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7 10l5 5 5-5"/><path d="M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/></svg>'
};
const SOC = [['site', _t('Сайт'), 'https://'], ['instagram', 'Instagram', 'https://instagram.com/'], ['facebook', 'Facebook', 'https://facebook.com/'], ['telegram', 'Telegram', 'https://t.me/'],
  ['viber', 'Viber', 'viber://chat?number='], ['whatsapp', 'WhatsApp', 'https://wa.me/'], ['tiktok', 'TikTok', 'https://www.tiktok.com/@'], ['youtube', 'YouTube', 'https://youtube.com/@'], ['linkedin', 'LinkedIn', 'https://linkedin.com/in/'], ['x', 'X', 'https://x.com/']];
function socUrl(k, v) {
  v = String(v || '').trim(); if (!v) return '';
  if (/^(https?:|viber:|tg:)/i.test(v)) return v;
  if (/^[\w-]+(\.[\w-]+)+(\/|$)/.test(v) && k !== 'viber' && k !== 'whatsapp') return 'https://' + v;
  const pre = SOC.find(s => s[0] === k)[2];
  if (k === 'viber') return pre + encodeURIComponent(v.replace(/[^\d+]/g, ''));
  if (k === 'whatsapp') return pre + v.replace(/\D/g, '');
  return pre + v.replace(/^@/, '');
}
function photoData(file, max = 320) {
  return new Promise((res, rej) => {
    const img = new Image(); const u = URL.createObjectURL(file);
    img.onload = () => { const s = Math.min(img.naturalWidth, img.naturalHeight), k = Math.min(1, max / s); const cv = document.createElement('canvas'); cv.width = cv.height = Math.round(s * k);
      cv.getContext('2d').drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, cv.width, cv.height); URL.revokeObjectURL(u); res(cv.toDataURL('image/jpeg', .82)); };
    img.onerror = () => { URL.revokeObjectURL(u); rej(new Error('img')); }; img.src = u;
  });
}

/* ---------- Книга за темами: розділи (глави), у кожному свої сторінки; одна сторінка може бути в кількох розділах ---------- */
const BGROUPS = [
  { k: 'money', name: _t('Гроші й покупки'), short: _t('Гроші'), c: '#2f6b5a', hint: _t('що купити, куди пішли гроші, авто й оплати'), pages: ['p:shopping', 'p:money', 'p:car', 'p:dates'] },
  { k: 'health', name: _t('Здоровʼя і спокій'), short: _t('Здоровʼя'), c: '#a8452f', hint: _t('тіло, дихання, мандала, медитація, настрій і баланс'), pages: ['body', 'calm', 'mood', 'wheel', 'p:habits'] },
  { k: 'growth', name: _t('Цілі й розвиток'), short: _t('Цілі'), c: '#4f7a3a', hint: _t('куди рухаюсь, звички, мрії, ідеї й порада'), pages: ['goals', 'wheel', 'p:habits', 'wish', 'idea', 'advisor'] },
  { k: 'life', name: _t('Життя й спогади'), short: _t('Життя'), c: '#8e4ec6', hint: _t('щоденник, настрій, подорожі, сни й нотатки'), pages: ['p:diary', 'mood', 'trips', 'dream', 'notes', 'p:dates'] },
  { k: 'people', name: _t('Люди й мої дані'), short: _t('Люди'), c: '#2f6f73', hint: _t('мої номери, контакти, дні народження й дати'), pages: ['me', 'contacts', 'p:bdays', 'p:dates'] }
];
const bkAll = () => ['notes', ...Object.keys(BK), ...PLUGINS.filter(p => plugOn(p.k)).map(p => 'p:' + p.k)];
const bkHas = k => k === 'notes' || (k.startsWith('p:') ? plugOn(k.slice(2)) : !!BK[k]);
function bkMeta(k) {
  if (k === 'notes') return { n: _t('Нотатки'), c: '#5c6b3a', h: _t('текстові й голосові') };
  if (k.startsWith('p:')) { const p = PLUGINS.find(x => x.k === k.slice(2)); return p ? { n: p.name, c: p.c, h: p.hint } : { n: k, c: '#8a7f70', h: '' }; }
  const b = BK[k]; return b ? { n: b.name, c: b.c, h: b.hint } : { n: k, c: '#8a7f70', h: '' };
}
/* розділи з увімкненими сторінками; те, що не ввійшло нікуди (нова сторінка, яку ще не розклали), падає в «Інше» */
function bkGroups() {
  const G = BGROUPS.map(g => ({ ...g, list: g.pages.filter(bkHas) })), used = new Set(G.flatMap(g => g.list));
  const rest = bkAll().filter(k => !used.has(k));
  if (rest.length) G.push({ k: 'other', name: _t('Інше'), short: _t('Інше'), c: '#8a7f70', hint: _t('решта сторінок книги'), list: rest });
  return G.filter(g => g.list.length);
}
const bkGroupOf = g => g === 'all' ? { k: 'all', name: _t('Усе підряд'), short: _t('Усе підряд'), c: '#7a5a3a', hint: _t('усі сторінки й закладки одним списком, як раніше'), list: bkAll() } : bkGroups().find(x => x.k === g);
const bookTitle = k => k.startsWith('g:') ? (bkGroupOf(k.slice(2)) || { name: _t('Книга') }).name : bkMeta(k).n;
/* у якому розділі зараз читаємо: сторінку, відкриту ззовні (з «Сьогодні», пошуку), кладемо в перший розділ, де вона є */
function bkCtx(cur) {
  let g = ui.bgrp || '';
  if (cur === '' || cur === null) g = '';
  else if (cur.startsWith('g:')) g = cur.slice(2);
  else if (g !== 'all') { const G = bkGroups(); if (!G.some(x => x.k === g && x.list.includes(cur))) g = (G.find(x => x.list.includes(cur)) || { k: 'all' }).k; }
  ui.bgrp = g; return g;
}
function bkCount(k) {
  try {
    if (JKINDS.includes(k)) return XD('journal').list.filter(x => x.kind === k).length;
    switch (k) {
      case 'notes': return S.notes.length;
      case 'contacts': return XD('contacts').list.length;
      case 'trips': return XT().list.length;
      case 'mood': return Object.keys(XM().days).length;
      case 'goals': return (S.extra.goals?.list || []).filter(g => !g.done).length;
      case 'body': return Object.keys(S.extra.body?.days || {}).length;
      case 'calm': return (S.extra.calm?.log || []).length;
      case 'p:shopping': return (X('shopping').list || []).filter(x => !x.done).length;
      case 'p:diary': return DIA().list.length + Object.keys(DIA().days).length;
      case 'p:habits': case 'p:car': case 'p:bdays': case 'p:dates': case 'p:money': return (X(k.slice(2)).list || []).length;
    }
  } catch (e) {}
  return 0;
}
const bkAttr = k => k.startsWith('p:') ? `data-plug="${k.slice(2)}"` : `data-bk="${k}"`;
function bkStrip(cur) {
  const g = bkCtx(cur), G = bkGroups(), here = bkGroupOf(g);
  const r = (attr, c, n, on) => `<button class="rib${on ? ' on' : ''}" ${attr} style="--c:${c}">${esc(n)}</button>`;
  const tab = (k, c, n) => `<button class="chtab${g === k ? ' on' : ''}" data-bk="g:${k}" style="--c:${c}">${esc(n)}</button>`;
  return _t`<div class="bkchap scroll"><button class="chtab toc0" data-bk="" style="--c:#7a5a3a">Зміст</button>${G.map(x => tab(x.k, x.c, x.short)).join('')}${tab('all', '#7a5a3a', _t('Усе підряд'))}</div>` +
    `<div class="bkstrip scroll"${here ? ` style="--gc:${here.c}"` : ''}>` + (here ? here.list : bkAll()).map(k => { const m = bkMeta(k); return r(bkAttr(k), m.c, m.n, cur === k); }).join('') + '</div>';
}
function vBook() {
  const k = ui.book;
  if (k === 'me') return vMe();
  if (k === 'contacts') return vContacts();
  if (JKINDS.includes(k)) return vJournal(k);
  if (k === 'trips') return vTrips();
  if (k === 'mood') return vMood();
  if (k === 'goals') return vGoals();
  if (k === 'wheel') return vWheel();
  if (k === 'body') return vBody();
  if (k === 'calm') return vCalm();
  if (k === 'advisor') return vAdvisor();
  if (k === 'g:all') return vBookAll();
  if (k && k.startsWith('g:') && bkGroupOf(k.slice(2))) return vChapter(k.slice(2));
  return vContents();
}
const bkSetup = () => _t`<h2 class="tocpart">Налаштування</h2><div class="list">` +
  _t`<button class="row toc" data-bkplugs><i class="tocrib" style="--c:#8a7f70"></i><span class="main"><span class="t">Налаштувати закладки</span><span class="s"><span>увімкнути чи сховати</span></span></span></button>` +
  _t`<button class="row toc" data-bksecs><i class="tocrib" style="--c:#8a7f70"></i><span class="main"><span class="t">Розділи справ${S.sections.length ? ` <small class="tocn">· ${S.sections.length}</small>` : ''}</span><span class="s"><span>Робота, Дім, Родина…</span></span></span></button></div>` +
  _t`<h2>Обмін</h2><div class="list"><button class="row" data-bkrecv><span class="main"><span class="t">Отримати від друга</span><span class="s"><span>відкрити посилання чи файл зі списком або контактом</span></span></span>${IC.inbox.replace('<svg', '<svg width="24" height="24"')}</button></div>`;
/* «Зміст»: розділи книги великими картками, у кожній видно, що в ній лежить */
function vContents() {
  bkCtx('');
  const P = bookPages(), pg = k => P.findIndex(p => p.k === k) + 1;
  const card = (G, sub) => `<button class="chcard" data-bk="g:${G.k}" style="--c:${G.c}"><span class="chc-t"><b>${esc(G.name)}</b><i class="tocdots"></i><span class="tocpg">${sub ? '' : pg('g:' + G.k)}</span></span>` +
    `<span class="chc-h">${esc(G.hint)}</span><span class="chc-l">${G.list.map(k => `<span style="--c:${bkMeta(k).c}">${esc(bkMeta(k).n)}</span>`).join('')}</span></button>`;
  return _t`<div class="tochead"><b>Зміст</b><span>книга поділена на розділи за темами: відкрий розділ і гортай його сторінки, як у справжній книзі</span></div>` +
    `<div class="chlist">${bkGroups().map(G => card(G)).join('')}${card(bkGroupOf('all'), 1)}</div>` + bkSetup();
}
/* сторінка-вступ розділу: що в нього входить, плитки переходу */
function vChapter(g) {
  const G = bkGroupOf(g), all = bkGroups(), n = all.findIndex(x => x.k === g) + 1;
  const tile = k => {
    const m = bkMeta(k), c = bkCount(k), also = all.filter(x => x.k !== g && x.list.includes(k)).map(x => x.short);
    return `<button class="chtile" ${bkAttr(k)} style="--c:${m.c}"><b>${esc(m.n)}${c ? ` <small>${c}</small>` : ''}</b><span>${esc(m.h)}</span>${also.length ? _t`<em>також у: ${esc(also.join(', '))}</em>` : ''}</button>`;
  };
  return bkStrip('g:' + g) + _t`<div class="chhead" style="--c:${G.c}"><small>Розділ ${n}</small><b>${esc(G.name)}</b><span>${esc(G.hint)}</span></div>` +
    _t`<p class="chnote">У цьому розділі ${G.list.length} ${G.list.length === 1 ? _t('сторінка') : G.list.length < 5 ? _t('сторінки') : _t('сторінок')}. Торкнись плитки або гортай свайпом.</p>` +
    `<div class="chgrid">${G.list.map(tile).join('')}</div>`;
}
/* «Усе підряд»: старий повний список сторінок і закладок */
function vBookAll() {
  const pages = bookPages(), pgOf = k => { const i = pages.findIndex(p => p.k === k); return i > 0 ? i + 1 : ''; };
  const line = k => { const m = bkMeta(k), num = bkCount(k); return `<button class="row toc" ${bkAttr(k)}><i class="tocrib" style="--c:${m.c}"></i><span class="main"><span class="t">${esc(m.n)}${num ? ` <small class="tocn">· ${num}</small>` : ''}</span><span class="s"><span>${esc(m.h)}</span></span></span><i class="tocdots"></i><span class="tocpg">${pgOf(k)}</span></button>`; };
  const L = bkAll();
  return bkStrip('g:all') + _t`<div class="tochead"><b>Усе підряд</b><span>усі сторінки й закладки одним списком, без розділів</span></div><h2 class="tocpart">Сторінки</h2><div class="list">` +
    L.filter(k => !k.startsWith('p:')).map(line).join('') + _t`</div><h2 class="tocpart">Закладки</h2><div class="list">` + L.filter(k => k.startsWith('p:')).map(line).join('') + `</div>` + bkSetup();
}

/* my data */
const SOS = [[_t('Екстрена служба'), '112'], [_t('Пожежна'), '101'], [_t('Поліція'), '102'], [_t('Швидка'), '103'], [_t('Газова служба'), '104']];
function vMe() {
  const m = XD('me'); if (!m.nums) m.nums = SOS.map(([name, phone]) => ({ id: uid(), name, phone }));
  const callRow = (name, sub, phone, attrs = '') => `<div class="row"><span class="main"${attrs}><span class="t">${esc(name)}</span>${sub ? `<span class="s"><span>${esc(sub)}</span></span>` : ''}</span>${phone ? _t`<a class="callb" href="${esc(telHref(phone))}" aria-label="Подзвонити ${esc(name)}">${IC.phone}</a>` : ''}</div>`;
  const imp = XD('contacts').list.filter(c => c.important).sort((a, b) => a.name.localeCompare(b.name, LANG));
  const info = [[_t('Телефон'), m.phone, telHref(m.phone)], [_t('Ще телефон'), m.phone2, telHref(m.phone2)], ['Email', m.email, 'mailto:' + m.email], [_t('Адреса'), m.address, 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(m.address || '')]].filter(x => x[1]);
  return bkStrip('me') + _t`<div class="list mecard"><div class="row"><span class="main"><span class="t" style="font:700 24px/1.2 var(--serif)">${esc(m.name || _t('Про мене'))}</span>${!info.length && !m.notes ? _t('<span class="s"><span>Натисни «Редагувати», щоб записати свої телефони й адресу.</span></span>') : ''}</span><button class="btn" data-meedit>Редагувати</button></div>` +
    info.map(([n, v, href]) => `<a class="row" href="${esc(href)}"${href.startsWith('http') ? ' target="_blank" rel="noopener"' : ''}><span class="main"><span class="s"><span>${n}</span></span><span class="t">${esc(v)}</span></span></a>`).join('') +
    (m.notes ? _t`<div class="row"><span class="main"><span class="s"><span>Нотатки</span></span><span class="t" style="white-space:pre-wrap;font-weight:400">${esc(m.notes)}</span></span></div>` : '') +
    (m.phone || m.email ? _t`<div class="row"><button class="btn" data-meshare style="width:100%">${IC.share.replace('<svg', '<svg width="18" height="18" style="vertical-align:-3px;margin-right:6px"')}Надіслати мої контакти</button></div>` : '') + `</div>` +
    _t`<h2>Важливі номери</h2><div class="list">${m.nums.map(n => callRow(n.name, n.phone, n.phone, ` data-numedit="${esc(n.id)}" role="button" tabindex="0"`)).join('')}<button class="row" data-numedit=""><span class="main"><span class="t" style="color:var(--mute)">+ Додати номер</span></span></button></div>` +
    _t`<h2>Важливі контакти</h2>` + listOr(imp.map(c => contactRow(c)), _t('Познач контакт зірочкою «важливе» в записній книзі, і він зʼявиться тут.'));
}
function editMe() {
  const m = XD('me');
  const f = (n, l, t = 'text', extra = '') => `<label class="fld"><span>${l}</span><input class="in" name="${n}" type="${t}" value="${esc(m[n] || '')}" ${extra}></label>`;
  const sh = openSheet(_t`${sheetHead(_t('Мої дані'))}<form class="sb" id="mef">${f('name', _t('Імʼя'))}<div class="two">${f('phone', _t('Телефон'), 'tel', 'inputmode="tel"')}${f('phone2', _t('Ще телефон'), 'tel', 'inputmode="tel"')}</div>${f('email', 'Email', 'email')}${f('address', _t('Адреса'))}
    <label class="fld"><span>Нотатки (номер авто, група крові, алергії…)</span><textarea class="in" name="notes" rows="3">${esc(m.notes || '')}</textarea></label></form>
    <div class="btns"><button class="btn" data-close>Скасувати</button><button class="btn pri" data-mesave>Зберегти</button></div>`, { full: true });
  bindClose(sh);
  sh.querySelector('[data-mesave]').onclick = async () => { const fd = new FormData(sh.querySelector('#mef')); ['name', 'phone', 'phone2', 'email', 'address', 'notes'].forEach(k => m[k] = String(fd.get(k) || '').trim()); await saveXD('me'); closeSheet(); render(); toast(_t('Збережено')); };
}
function editNum(id) {
  const m = XD('me'); const n = m.nums.find(x => x.id === id) || { id: uid(), name: '', phone: '' };
  const sh = openSheet(_t`${sheetHead(id ? _t('Номер') : _t('Новий номер'))}<div class="sb"><label class="fld"><span>Назва</span><input class="in" id="nn" value="${esc(n.name)}" placeholder="Сімейний лікар, сервіс, ЖЕК…" autofocus></label><label class="fld"><span>Телефон</span><input class="in" id="np" type="tel" inputmode="tel" value="${esc(n.phone)}"></label></div>
    <div class="btns">${id ? _t('<button class="btn" data-numdel style="color:var(--acc)">Видалити</button>') : _t('<button class="btn" data-close>Скасувати</button>')}<button class="btn pri" data-numok>Зберегти</button></div>`);
  bindClose(sh);
  sh.querySelector('[data-numok]').onclick = async () => { n.name = sh.querySelector('#nn').value.trim(); n.phone = sh.querySelector('#np').value.trim(); if (!n.name || !n.phone) { toast(_t('Вкажи назву й телефон')); return; } if (!m.nums.includes(n)) m.nums.push(n); await saveXD('me'); closeSheet(); render(); };
  const del = sh.querySelector('[data-numdel]'); if (del) del.onclick = async () => { m.nums = m.nums.filter(x => x !== n); await saveXD('me'); closeSheet(); render(); };
}

/* contacts */
function contactRow(c) {
  const sub = [c.phone, c.desc && c.desc.split('\n')[0].slice(0, 60)].filter(Boolean);
  return `<div class="row crow">${ava(c)}<span class="main" data-copen="${esc(c.id)}" role="button" tabindex="0"><span class="t" data-ink="${esc(c.id)}">${c.important ? `<i class="imp">${IC.star}</i>` : ''}${esc(c.name)}</span>${sub.length ? `<span class="s">${sub.map(s => `<span>${esc(s)}</span>`).join('')}</span>` : ''}</span>${c.phone ? _t`<a class="callb" href="${esc(telHref(c.phone))}" aria-label="Подзвонити ${esc(c.name)}">${IC.phone}</a>` : ''}</div>`;
}
function vContacts() {
  const q = ui.cq.toLowerCase().trim();
  const L = XD('contacts').list.filter(c => !q || [c.name, c.phone, c.phone2, c.email, c.desc].join(' ').toLowerCase().includes(q)).sort((a, b) => (b.important ? 1 : 0) - (a.important ? 1 : 0) || a.name.localeCompare(b.name, LANG));
  return bkStrip('contacts') + _t`<div class="two" style="margin-bottom:10px"><button class="btn" data-cnew>+ Новий контакт</button>${'contacts' in navigator && navigator.contacts.select ? _t('<button class="btn" data-cpick>З телефону</button>') : _t('<button class="btn" data-bkrecv>Отримати .vcf</button>')}</div>` +
    _t`<input class="in" id="cq" type="search" placeholder="Пошук у записній книзі" value="${esc(ui.cq)}" style="margin-bottom:10px">` +
    listOr(L.map(contactRow), q ? _t('Нікого не знайдено.') : _t('Записна книга порожня. Додай людей, яким дзвониш найчастіше.'));
}
function openContact(id) {
  const c = XD('contacts').list.find(x => x.id === id); if (!c) return;
  const links = SOC.filter(([k]) => c.links && c.links[k]).map(([k, n]) => `<a class="chip" href="${esc(socUrl(k, c.links[k]))}" target="_blank" rel="noopener">${n}</a>`).join('');
  const sh = openSheet(_t`${sheetHead(c.important ? _t('★ Важливий контакт') : _t('Контакт'))}<div class="sb" style="text-align:center">${ava(c, true)}<h3 class="cname">${esc(c.name)}</h3>
    ${c.desc ? `<p style="white-space:pre-wrap;margin:0 0 6px;text-align:left">${esc(c.desc)}</p>` : ''}
    <div class="list" style="text-align:left">${[[c.phone, telHref(c.phone), _t('Телефон')], [c.phone2, telHref(c.phone2), _t('Ще телефон')], [c.email, 'mailto:' + c.email, 'Email'], [c.address, 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(c.address || ''), _t('Адреса')]].filter(x => x[0]).map(([v, h, n]) => `<a class="row" href="${esc(h)}"${h.startsWith('http') ? ' target="_blank" rel="noopener"' : ''}><span class="main"><span class="s"><span>${n}</span></span><span class="t">${esc(v)}</span></span>${h.startsWith('tel:') ? `<span class="callb">${IC.phone}</span>` : ''}</a>`).join('') || _t('<div class="empty">Немає номерів.</div>')}</div>
    ${c.phone ? _t`<div class="two" style="margin-top:10px"><a class="btn pri" href="${esc(telHref(c.phone))}">Подзвонити</a><a class="btn" href="sms:${esc(String(c.phone).replace(/[^\d+]/g, ''))}">SMS</a></div>` : ''}
    ${links ? `<div class="chips" style="flex-wrap:wrap;justify-content:center;margin-top:10px">${links}</div>` : ''}</div>
    <div class="btns"><button class="btn" data-cshare>${IC.share.replace('<svg', '<svg width="18" height="18" style="vertical-align:-3px"')} Надіслати</button><button class="btn pri" data-cedit>Редагувати</button></div>`, { full: true });
  bindClose(sh);
  sh.querySelector('[data-cedit]').onclick = () => { closeSheet(); editContact(id); };
  sh.querySelector('[data-cshare]').onclick = () => shareVcf([c], c.name);
}
function editContact(id, preset = {}) {
  const L = XD('contacts').list; const c = L.find(x => x.id === id) || { id: uid(), name: '', phone: '', phone2: '', email: '', address: '', desc: '', photo: '', important: false, links: {}, ...preset };
  let photo = c.photo || '';
  const f = (n, l, t = 'text', extra = '') => `<label class="fld"><span>${l}</span><input class="in" name="${n}" type="${t}" value="${esc(c[n] || '')}" ${extra}></label>`;
  const sh = openSheet(_t`${sheetHead(id ? _t('Редагувати контакт') : _t('Новий контакт'))}<form class="sb" id="cf">
    <div style="display:flex;gap:12px;align-items:center"><button type="button" class="cphbtn" data-cphoto aria-label="Фото">${photo ? `<img src="${esc(photo)}" alt="">` : _t('<span>+ фото</span>')}</button>
      <label class="fld" style="flex:1"><span>Імʼя</span><input class="in" name="name" value="${esc(c.name)}" required autofocus></label></div>
    <div class="two">${f('phone', _t('Телефон'), 'tel', 'inputmode="tel"')}${f('phone2', _t('Ще телефон'), 'tel', 'inputmode="tel"')}</div>
    ${f('email', 'Email', 'email')}${f('address', _t('Адреса'))}
    <label class="fld"><span>Опис: хто це, звідки знаємо, що важливо памʼятати</span><textarea class="in" name="desc" rows="3">${esc(c.desc || '')}</textarea></label>
    <label class="row" style="min-height:44px;padding:0;border:0"><input type="checkbox" name="important" ${c.important ? 'checked' : ''} style="width:22px;height:22px"><span class="main">Важливий контакт (зверху списку і в «Моїх даних»)</span></label>
    <details class="socd"${Object.values(c.links || {}).some(Boolean) ? ' open' : ''}><summary>Сайт і соцмережі</summary>${SOC.map(([k, n]) => `<label class="fld"><span>${n}</span><input class="in" name="s_${k}" value="${esc((c.links || {})[k] || '')}" placeholder="${k === 'viber' || k === 'whatsapp' ? _t('номер телефону') : k === 'site' ? _t('адреса сайту') : _t('@імʼя або посилання')}"></label>`).join('')}</details>
  </form><div class="btns">${id ? _t('<button class="btn" data-cdel style="color:var(--acc)">Видалити</button>') : _t('<button class="btn" data-close>Скасувати</button>')}<button class="btn pri" data-csave>Зберегти</button></div>`, { full: true });
  bindClose(sh);
  sh.querySelector('[data-cphoto]').onclick = () => {
    const fi = $('#fileIn'); fi.accept = 'image/*'; fi.removeAttribute('capture'); fi.multiple = false; fi.value = '';
    fi.onchange = async () => { const file = fi.files[0]; if (!file) return; try { photo = await photoData(file); sh.querySelector('[data-cphoto]').innerHTML = `<img src="${photo}" alt="">`; } catch (e) { toast(_t('Не вдалося відкрити фото')); } };
    fi.click();
  };
  sh.querySelector('[data-csave]').onclick = async () => {
    const fd = new FormData(sh.querySelector('#cf')); const name = String(fd.get('name') || '').trim(); if (!name) { toast(_t('Вкажи імʼя')); return; }
    Object.assign(c, { name, photo, important: !!fd.get('important'), updated: now() }); ['phone', 'phone2', 'email', 'address', 'desc'].forEach(k => c[k] = String(fd.get(k) || '').trim());
    c.links = {}; SOC.forEach(([k]) => { const v = String(fd.get('s_' + k) || '').trim(); if (v) c.links[k] = v; });
    if (!L.includes(c)) L.push(c); await saveXD('contacts'); closeSheet(); render(); toast(_t('Збережено'));
  };
  const del = sh.querySelector('[data-cdel]'); if (del) del.onclick = async () => { if (!await confirmBox(_t`Видалити контакт «${c.name}»?`, _t('Видалити'))) return; XD('contacts').list = L.filter(x => x !== c); await saveXD('contacts'); closeSheet(); render(); };
}
async function pickContacts() {
  try {
    const props = await navigator.contacts.getProperties().catch(() => ['name', 'tel', 'email']);
    const got = await navigator.contacts.select(props.filter(p => ['name', 'tel', 'email', 'address', 'icon'].includes(p)), { multiple: true });
    let n = 0;
    for (const g of got) {
      const name = (g.name || [])[0]; if (!name) continue;
      let photo = ''; if (g.icon && g.icon[0]) try { photo = await photoData(g.icon[0]); } catch (e) {}
      const a = g.address && g.address[0];
      XD('contacts').list.push({ id: uid(), name, phone: (g.tel || [])[0] || '', phone2: (g.tel || [])[1] || '', email: (g.email || [])[0] || '', address: a ? [a.addressLine && a.addressLine.join(' '), a.city].filter(Boolean).join(', ') : '', desc: '', photo, important: false, links: {}, updated: now() }); n++;
    }
    if (n) { await saveXD('contacts'); render(); toast(_t('Додано контактів: ') + n); }
  } catch (e) { if (e.name !== 'AbortError' && e.name !== 'InvalidStateError') toast(_t('Телефон не дав доступу до контактів')); }
}
const vEsc = s => String(s || '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');
function vcard(c) {
  const L = ['BEGIN:VCARD', 'VERSION:3.0', 'FN:' + vEsc(c.name), 'N:' + vEsc(c.name) + ';;;;'];
  if (c.phone) L.push('TEL;TYPE=CELL:' + c.phone); if (c.phone2) L.push('TEL:' + c.phone2); if (c.email) L.push('EMAIL:' + c.email);
  if (c.address) L.push('ADR;TYPE=HOME:;;' + vEsc(c.address) + ';;;;');
  const notes = [c.desc || c.notes]; SOC.forEach(([k, n]) => { if (c.links && c.links[k]) { const u = socUrl(k, c.links[k]); if (k === 'site') L.push('URL:' + u); else notes.push(n + ': ' + u); } });
  if (notes.filter(Boolean).length) L.push('NOTE:' + vEsc(notes.filter(Boolean).join('\n')));
  if (c.photo && c.photo.startsWith('data:image/jpeg;base64,')) L.push('PHOTO;ENCODING=b;TYPE=JPEG:' + c.photo.split(',')[1]);
  L.push('END:VCARD'); return L.join('\r\n');
}
function parseVcf(text) {
  const out = []; const lines = text.replace(/\r?\n[ \t]/g, '').split(/\r?\n/); let c = null;
  const un = s => s.replace(/\\n/gi, '\n').replace(/\\([,;\\])/g, '$1');
  for (const ln of lines) {
    const i = ln.indexOf(':'); if (i < 0) continue; const key = ln.slice(0, i).toUpperCase(), val = ln.slice(i + 1), base = key.split(';')[0].replace(/^ITEM\d+\./, '');
    if (base === 'BEGIN') c = { id: uid(), name: '', phone: '', phone2: '', email: '', address: '', desc: '', photo: '', important: false, links: {} };
    else if (!c) continue;
    else if (base === 'END') { if (c.name) out.push(c); c = null; }
    else if (base === 'FN') c.name = un(val);
    else if (base === 'N' && !c.name) c.name = un(val.split(';').slice(0, 2).reverse().join(' ').trim());
    else if (base === 'TEL') { if (!c.phone) c.phone = val; else if (!c.phone2) c.phone2 = val; }
    else if (base === 'EMAIL' && !c.email) c.email = val;
    else if (base === 'ADR' && !c.address) c.address = un(val).split(';').filter(Boolean).join(', ');
    else if (base === 'URL' && !c.links.site) c.links.site = val;
    else if (base === 'NOTE') c.desc = un(val);
    else if (base === 'PHOTO' && /ENCODING=B|BASE64/.test(key)) c.photo = 'data:image/jpeg;base64,' + val.replace(/\s/g, '');
    else if (base === 'PHOTO' && val.startsWith('data:image')) c.photo = val;
  }
  return out;
}
async function shareVcf(list, name) {
  const file = new File([list.map(vcard).join('\r\n')], (name || 'contacts').replace(/[^\p{L}\d]+/gu, '_').slice(0, 40) + '.vcf', { type: 'text/vcard' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: name }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  downloadFile(file); toast(_t('Файл контакту збережено'));
}
function downloadFile(file) { const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000); }

/* journal: dreams / ideas / sleep */
function jRow(x) {
  const txt = (x.text || '').trim(); const head = x.title || txt.split('\n')[0].slice(0, 80) || BK[x.kind].one;
  const pv = x.title ? txt : txt.slice(head.length).trim();
  return `<div class="row jrow${x.done ? ' done' : ''}">${x.kind === 'wish' ? `<button class="chk" data-jdone="${esc(x.id)}" aria-label="${x.done ? _t('Ще мрію') : _t('Здійснилась')}"><i></i></button>` : ''}<span class="main" data-jopen="${esc(x.id)}" role="button" tabindex="0"><span class="t" data-ink="${esc(x.id)}">${esc(head)}</span>
    ${pv ? `<span class="pv">${esc(pv.slice(0, 220))}</span>` : ''}<span class="s"><span>${esc(fmtDate(x.date))}</span>${x.done ? _t('<span>здійснилась</span>') : ''}${(x.tags || []).map(t => `<span class="tag">#${esc(t)}</span>`).join('')}</span></span></div>`;
}
function vJournal(k) {
  const all = XD('journal').list.filter(x => x.kind === k);
  const tags = [...new Set(all.flatMap(x => x.tags || []))].sort((a, b) => a.localeCompare(b, LANG));
  if (ui.jtag && !tags.includes(ui.jtag)) ui.jtag = '';
  const L = all.filter(x => !ui.jtag || (x.tags || []).includes(ui.jtag)).sort((a, b) => (a.done ? 1 : 0) - (b.done ? 1 : 0) || b.date.localeCompare(a.date) || (b.created || '').localeCompare(a.created || ''));
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const hint = { wish: _t('Мрії, великі й маленькі. Коли мрія здійсниться, постав позначку, і перо її викреслить.'), idea: _t('Ідеї, поки вони свіжі. Будь-яку можна одним дотиком перетворити на справу.'), dream: _t('Сни краще записувати одразу після пробудження: натисни «Голосом» і просто розкажи.') }[k];
  return bkStrip(k) + `<p class="qhint" style="margin:0 0 10px">${hint}</p><div class="two" style="margin-bottom:10px"><button class="btn" data-jnew="${k}">${esc(BK[k].add)}</button><button class="btn" data-jnew="${k}" data-jvoice="1">${ICON.mic.replace('<svg', '<svg width="20" height="20" style="vertical-align:-4px;margin-right:6px"')}${SR ? _t('Голосом') : _t('Диктувати')}</button></div>` +
    (tags.length ? _t`<div class="chips"><button class="chip${!ui.jtag ? ' on' : ''}" data-jtag="">Усі</button>${tags.map(t => `<button class="chip${ui.jtag === t ? ' on' : ''}" data-jtag="${esc(t)}">#${esc(t)}</button>`).join('')}</div>` : '') +
    listOr(L.map(jRow), all.length ? _t('Немає записів з цим тегом.') : _t('Тут поки порожньо. Перший запис чекає на тебе.')) +
    (L.length ? _t`<div style="margin-top:10px"><button class="btn" data-jshareall="${k}" style="width:100%">${IC.share.replace('<svg', '<svg width="18" height="18" style="vertical-align:-3px;margin-right:6px"')}Поділитися ${ui.jtag ? _t('записами #') + esc(ui.jtag) : _t('усім списком')}</button></div>` : '');
}
function dictate(btn, ta, st) { // speech → text, "written" into the field by pen
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { st.textContent = _t('Цей браузер не розпізнає голос. Натисни мікрофон на клавіатурі телефона й диктуй у поле.'); ta.focus(); return () => {}; }
  let rec = null;
  const stop = () => { try { rec && rec.stop(); } catch (e) {} };
  btn.onclick = () => {
    if (rec) { stop(); return; }
    rec = new SR(); rec.lang = LOC; rec.interimResults = true; rec.continuous = true;
    rec.onresult = e => { let interim = ''; for (let i = e.resultIndex; i < e.results.length; i++) { const r = e.results[i]; if (r.isFinal) inkType(ta, r[0].transcript.trim()); else interim += r[0].transcript; } st.textContent = interim ? '…' + interim : _t('Слухаю…'); };
    rec.onerror = e => { st.textContent = e.error === 'not-allowed' ? _t('Немає доступу до мікрофона. Можна писати текстом.') : e.error === 'no-speech' ? _t('Не почув. Натисни й говори ще раз.') : _t('Голос не розпізнано. Спробуй ще раз.'); };
    rec.onend = () => { btn.classList.remove('live'); rec = null; if (!/Немає|Не почув|не розпізнано/.test(st.textContent)) st.textContent = _t('Натисни мікрофон, щоб продовжити.'); };
    try { rec.start(); btn.classList.add('live'); st.textContent = _t('Слухаю…'); } catch (e) { rec = null; }
  };
  return stop;
}
function editEntry(id, kind, voice) {
  const L = XD('journal').list; const x = L.find(e => e.id === id) || { id: uid(), kind, date: todayS(), title: '', text: '', tags: [], done: false, created: now() };
  const k = x.kind; const allTags = [...new Set(L.filter(e => e.kind === k).flatMap(e => e.tags || []))];
  let stop = () => {};
  const sh = openSheet(_t`${sheetHead(id ? BK[k].name.replace(_t('Мої '), '').replace(/^./, c => c.toUpperCase()) : BK[k].add)}<div class="sb">
    <div class="two"><label class="fld"><span>Дата</span><input class="in" id="jd" type="date" value="${esc(x.date)}"></label><label class="fld"><span>Назва (необовʼязково)</span><input class="in" id="jt" value="${esc(x.title)}"></label></div>
    <div class="rec" style="padding:2px 0;flex-direction:row;gap:12px;justify-content:flex-start"><button class="recbtn" id="jmic" aria-label="Диктувати" style="width:56px;height:56px;flex:none">${ICON.mic}</button><span id="jst" style="color:var(--mute);font-size:14px">Пиши або натисни мікрофон і розповідай</span></div>
    <textarea class="in inkfield" id="jx" rows="7" placeholder="${k === 'dream' ? _t('Що наснилося?') : k === 'idea' ? _t('Що за ідея?') : _t('Про що мрієш?')}" ${voice ? '' : 'autofocus'}>${esc(x.text)}</textarea>
    <label class="fld"><span>Теги через кому</span><input class="in" id="jg" value="${esc((x.tags || []).join(', '))}" placeholder="${k === 'dream' ? _t('яскравий, повторюється') : k === 'idea' ? _t('робота, дім') : _t('подорож, сімʼя')}"></label>
    ${allTags.length ? `<div class="chips" style="flex-wrap:wrap">${allTags.map(t => `<button type="button" class="chip" data-addtag="${esc(t)}">#${esc(t)}</button>`).join('')}</div>` : ''}
    ${k === 'wish' ? _t`<label class="row" style="min-height:44px;padding:0;border:0"><input type="checkbox" id="jdone" ${x.done ? 'checked' : ''} style="width:22px;height:22px"><span class="main">Мрія здійснилась</span></label>` : ''}
    ${id ? _t`<div class="two"><button class="btn" data-jshare>${IC.share.replace('<svg', '<svg width="18" height="18" style="vertical-align:-3px;margin-right:4px"')}Поділитися</button>${k === 'idea' ? _t('<button class="btn" data-jtask>Зробити справою</button>') : _t('<button class="btn" data-jdel style="color:var(--acc)">Видалити</button>')}</div>${k === 'idea' ? _t('<button class="btn" data-jdel style="color:var(--acc)">Видалити</button>') : ''}` : ''}
  </div><div class="btns"><button class="btn" data-close>Скасувати</button><button class="btn pri" data-jsave>Зберегти</button></div>`, { full: true, sticky: true, onClose: () => stop() });
  bindClose(sh);
  const ta = sh.querySelector('#jx'), tg = sh.querySelector('#jg');
  stop = dictate(sh.querySelector('#jmic'), ta, sh.querySelector('#jst'));
  sh.querySelectorAll('[data-addtag]').forEach(b => b.onclick = () => { const cur = tg.value.split(',').map(s => s.trim()).filter(Boolean); if (!cur.includes(b.dataset.addtag)) cur.push(b.dataset.addtag); tg.value = cur.join(', '); inkFlash(tg); });
  const collect = () => { x.date = sh.querySelector('#jd').value || todayS(); x.title = sh.querySelector('#jt').value.trim(); x.text = ta.value.trim(); x.tags = [...new Set(tg.value.split(/[,#]/).map(s => s.trim().toLowerCase()).filter(Boolean))]; const d = sh.querySelector('#jdone'); if (d) x.done = d.checked; x.updated = now(); };
  sh.querySelector('[data-jsave]').onclick = async () => { await inkQueue; collect(); if (!x.text && !x.title) { toast(_t('Запиши хоч кілька слів')); return; } if (!L.includes(x)) L.push(x); await saveXD('journal'); closeSheet(); render(); toast(_t('Записано')); };
  const q = s => sh.querySelector(s);
  if (q('[data-jshare]')) q('[data-jshare]').onclick = () => { collect(); shareList({ kind: 'entries', title: BK[k].name, items: [entryItem(x)] }); };
  if (q('[data-jtask]')) q('[data-jtask]').onclick = () => { collect(); closeSheet(); editTask(null, { title: x.title || x.text.split('\n')[0].slice(0, 120), notes: x.title ? x.text : x.text.split('\n').slice(1).join('\n') }); };
  sh.querySelectorAll('[data-jdel]').forEach(b => b.onclick = async () => { if (!await confirmBox(_t('Видалити запис?'), _t('Видалити'))) return; XD('journal').list = L.filter(e => e !== x); await saveXD('journal'); sheetStack[sheetStack.length - 1].onClose = null; closeSheet(); render(); });
  if (voice) setTimeout(() => sh.querySelector('#jmic').click(), 250);
}
const entryItem = x => ({ kind: x.kind, date: x.date, title: x.title, text: x.text, tags: x.tags || [], done: !!x.done });

/* ---------- wave 1: share lists with others (no accounts) ---------- */
const b64u = bytes => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
async function packShare(obj) {
  const raw = new TextEncoder().encode(JSON.stringify(obj));
  if (window.CompressionStream) try { return 'z' + b64u(new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer())); } catch (e) {}
  return 'j' + b64u(raw);
}
async function unpackShare(code) {
  const bytes = unb64u(code.slice(1));
  const txt = code[0] === 'z' ? await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text() : new TextDecoder().decode(bytes);
  const o = JSON.parse(txt); if (!o || !Array.isArray(o.items)) throw new Error('bad'); return o;
}
const shareBase = () => location.origin + location.pathname;
function shareText(p) {
  const line = it => p.kind === 'tasks' ? `${it.done ? '✓' : '☐'} ${it.title}${it.date ? ' (' + fmtDate(it.date) + (it.time ? ' ' + it.time : '') + ')' : ''}` : p.kind === 'shopping' ? '☐ ' + it.title : `• ${it.title || ''}${it.title && it.text ? ': ' : ''}${it.text || ''}`;
  if (p.kind === 'shopping' && p.items.some(it => it.g)) { let g0 = null; return p.title + p.items.map(it => (it.g !== g0 ? ((g0 = it.g), `\n\n${it.g || _t('Інше')}:`) : '') + '\n' + line(it)).join(''); }
  return `${p.title}\n${p.items.map(line).join('\n')}`;
}
async function shareList(p) {
  if (!p.items.length) { toast(_t('Список порожній')); return; }
  p = { app: 'planner-share', v: 1, ...p };
  const url = shareBase() + '#share=' + await packShare(p);
  const text = shareText(p);
  const file = new File([JSON.stringify(p)], (p.title || 'list').replace(/[^\p{L}\d]+/gu, '_').slice(0, 40) + '.planner.json', { type: 'application/json' });
  const sh = openSheet(_t`${sheetHead(_t('Поділитися'))}<div class="sb"><p style="margin:0"><b>${esc(p.title)}</b> · ${p.items.length} ${p.items.length === 1 ? _t('пункт') : p.items.length < 5 ? _t('пункти') : _t('пунктів')}</p>
    <p class="qhint" style="margin:0">Людина отримає посилання. Якщо в неї теж є цей планувальник, список відкриється в ньому і його можна буде додати до себе. Якщо ні, вона просто побачить текст.</p>${url.length > 6000 ? _t('<p class="warn" style="margin:0">Список великий, посилання довге. Для месенджерів краще надіслати файлом.</p>') : ''}</div>
    <div class="menu">${navigator.share ? _t`<button data-s="native">${IC.share}Надіслати… (месенджер, пошта)</button>` : ''}<button data-s="link">${ICON.file}Скопіювати посилання</button><button data-s="text">${ICON.note}Скопіювати як текст</button><button data-s="file">${ICON.file}${navigator.canShare && navigator.canShare({ files: [file] }) ? _t('Надіслати файлом') : _t('Зберегти файл')}</button></div>`);
  bindClose(sh);
  const copy = async (s, msg) => { try { await navigator.clipboard.writeText(s); toast(msg); closeSheet(); } catch (e) { const ta = document.createElement('textarea'); ta.value = s; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); toast(msg); closeSheet(); } catch (e2) { toast(_t('Не вдалося скопіювати')); } ta.remove(); } };
  const q = s => sh.querySelector(`[data-s=${s}]`);
  if (q('native')) q('native').onclick = async () => { try { await navigator.share({ title: p.title, text: text + _t('\n\nВідкрити в планувальнику:'), url }); closeSheet(); } catch (e) { if (e.name !== 'AbortError') toast(_t('Не вдалося поділитися')); } };
  q('link').onclick = () => copy(url, _t('Посилання скопійовано'));
  q('text').onclick = () => copy(text + '\n\n' + url, _t('Текст скопійовано'));
  q('file').onclick = async () => { if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: p.title }); closeSheet(); return; } catch (e) { if (e.name === 'AbortError') return; } } downloadFile(file); closeSheet(); toast(_t('Файл збережено')); };
}
const taskItem = t => ({ title: t.title, date: t.date || '', time: t.time || '', important: !!t.important, urgent: !!t.urgent, notes: t.notes || '', done: !!t.done });
function shareTasks() {
  const sec = ui.view === 'tasks' ? ui.taskSec : 'all';
  const L = secFilter(S.tasks, sec).filter(t => !t.done).sort(byTaskOrder);
  const name = sec === 'all' ? _t('Справи') : sec === 'none' ? _t('Справи без розділу') : _t('Справи: ') + (secById(sec)?.name || '');
  shareList({ kind: 'tasks', title: name, items: L.map(taskItem) });
}
function shareShopping() {
  const L = (X('shopping').list || []).filter(x => !x.done && (x.name || x.title));
  const G = shopGroups().map(g => g.k); const srt = shopByGroup() ? L.slice().sort((a, b) => G.indexOf(shopCat(a)) - G.indexOf(shopCat(b))) : L;
  shareList({ kind: 'shopping', title: _t('Покупки'), items: srt.map(x => ({ title: x.name || x.title, g: shopGroup(shopCat(x)).name })) });
}
function receivedSheet(p) {
  const kinds = { tasks: _t('справи'), shopping: _t('покупки'), entries: _t('записи'), notes: _t('нотатки') };
  const targets = [['tasks', _t('Як справи')], ['shopping', _t('У список покупок')], ['note', _t('Однією нотаткою')]];
  if (p.kind === 'entries') targets.unshift(['entries', _t('У мої записи')]);
  const def = p.kind === 'entries' ? 'entries' : p.kind === 'shopping' && plugOn('shopping') ? 'shopping' : p.kind === 'shopping' ? 'note' : 'tasks';
  const sh = openSheet(_t`${sheetHead(_t('Тобі надіслали список'))}<div class="sb"><p style="margin:0"><b>${esc(p.title || _t('Список'))}</b> · ${kinds[p.kind] || _t('пункти')}: ${p.items.length}</p>
    <div class="list">${p.items.map((it, i) => `<label class="row" style="min-height:48px"><input type="checkbox" data-ri="${i}" checked style="width:22px;height:22px;flex:none"><span class="main"><span class="t">${esc(it.title || (it.text || '').slice(0, 80))}</span>${it.date || it.tags?.length ? `<span class="s">${it.date ? `<span>${esc(fmtDate(it.date))}${it.time ? ' ' + esc(it.time) : ''}</span>` : ''}${(it.tags || []).map(t => `<span class="tag">#${esc(t)}</span>`).join('')}</span>` : ''}</span></label>`).join('')}</div>
    <label class="fld"><span>Куди додати</span><select class="in" id="rt">${targets.map(([k, n]) => `<option value="${k}"${k === def ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
    <label class="fld" id="rsecw"><span>Розділ</span><select class="in" id="rsec">${secOptions('')}</select></label>
    ${p.kind === 'tasks' && p.items.some(x => x.date) ? _t('<label class="row" id="rdatew" style="min-height:44px;padding:0;border:0"><input type="checkbox" id="rdate" checked style="width:22px;height:22px"><span class="main">Зберегти дати зі списку</span></label>') : ''}
  </div><div class="btns"><button class="btn" data-close>Не треба</button><button class="btn pri" data-radd>Додати</button></div>`, { full: true });
  bindClose(sh);
  const rt = sh.querySelector('#rt'); const upd = () => { sh.querySelector('#rsecw').style.display = rt.value === 'tasks' || rt.value === 'note' ? '' : 'none'; const dw = sh.querySelector('#rdatew'); if (dw) dw.style.display = rt.value === 'tasks' ? '' : 'none'; }; rt.onchange = upd; upd();
  sh.querySelector('[data-radd]').onclick = async () => {
    const pick = p.items.filter((_, i) => sh.querySelector(`[data-ri="${i}"]`).checked); if (!pick.length) { toast(_t('Нічого не вибрано')); return; }
    const t = rt.value, sec = sh.querySelector('#rsec').value, keepDate = sh.querySelector('#rdate')?.checked;
    if (t === 'tasks') for (const it of pick) await save('tasks', { id: uid(), title: String(it.title || it.text || '').slice(0, 300), notes: it.title ? (it.notes || it.text || '') : '', section: sec, date: keepDate ? it.date || '' : '', time: keepDate ? it.time || '' : '', important: !!it.important, urgent: !!it.urgent, done: false, created: now() });
    else if (t === 'shopping') { if (!plugOn('shopping')) { X('plugins').on.push('shopping'); await saveX('plugins'); } pick.forEach(it => { const n = String(it.title || it.text || '').slice(0, 200); X('shopping').list.push({ id: uid(), name: n, done: false, cat: (it.g && shopGroups().find(g => g.name === it.g) || {}).k || shopGuess(n) }); }); await saveX('shopping'); }
    else if (t === 'entries') { pick.forEach(it => XD('journal').list.push({ id: uid(), kind: JKINDS.includes(it.kind) ? it.kind : 'idea', date: it.date || todayS(), title: it.title || '', text: it.text || '', tags: Array.isArray(it.tags) ? it.tags.map(String) : [], done: !!it.done, created: now() })); await saveXD('journal'); }
    else await save('notes', { id: uid(), title: p.title || _t('Отриманий список'), text: pick.map(it => '• ' + [it.title, it.text].filter(Boolean).join(': ')).join('\n'), section: sec, date: todayS(), created: now() });
    closeSheet(); render(); toast(_t('Додано: ') + pick.length);
  };
}
async function receiveCode(code) { try { receivedSheet(await unpackShare(code)); } catch (e) { toast(_t('Посилання пошкоджене або неповне')); } }
async function receiveFile(file) {
  const text = await file.text();
  if (/BEGIN:VCARD/i.test(text)) {
    const got = parseVcf(text); if (!got.length) { toast(_t('У файлі немає контактів')); return; }
    if (!await confirmBox(_t`Додати в записну книгу: ${got.map(c => c.name).slice(0, 5).join(', ')}${got.length > 5 ? _t(' та ще ') + (got.length - 5) : ''}?`, _t('Додати'), false)) return;
    XD('contacts').list.push(...got); await saveXD('contacts'); ui.book = 'contacts'; go('book'); render(); toast(_t('Контакти додано')); return;
  }
  try { const p = JSON.parse(text); if (p && p.app === 'planner-share' && Array.isArray(p.items)) { receivedSheet(p); return; } if (p && p.app === 'planner') { toast(_t('Це повна резервна копія. Її відкривають у Меню → Імпорт з файлу.')); return; } } catch (e) {}
  toast(_t('Не впізнаю цей файл'));
}
function receiveSheet() {
  const sh = openSheet(_t`${sheetHead(_t('Отримати від друга'))}<div class="sb"><p class="qhint" style="margin:0">Встав посилання, яке тобі надіслали, або відкрий файл (.planner.json зі списком чи .vcf з контактом).</p>
    <input class="in" id="rl" placeholder="Встав посилання сюди" autofocus></div><div class="btns"><button class="btn" data-rfile>Відкрити файл</button><button class="btn pri" data-rgo>Відкрити посилання</button></div>`);
  bindClose(sh);
  sh.querySelector('[data-rgo]').onclick = () => { const m = sh.querySelector('#rl').value.match(/#share=([zj][\w-]+)/); if (!m) { toast(_t('Це не посилання зі списком')); return; } closeSheet(); receiveCode(m[1]); };
  sh.querySelector('[data-rfile]').onclick = () => { const fi = $('#fileIn'); fi.accept = '.json,.vcf,application/json,text/vcard,text/x-vcard'; fi.removeAttribute('capture'); fi.multiple = false; fi.value = ''; fi.onchange = () => { const f = fi.files[0]; if (f) { closeSheet(); receiveFile(f); } }; fi.click(); };
}
let pendingShare = (location.hash.match(/^#share=([zj][\w-]+)/) || [])[1] || '';
if (pendingShare) history.replaceState(null, '', location.pathname + location.search + '#today');
window.addEventListener('hashchange', () => { const m = location.hash.match(/^#share=([zj][\w-]+)/); if (m) { history.replaceState(null, '', location.pathname + location.search + '#today'); ui.view = 'today'; render(); receiveCode(m[1]); } });
(function waitBoot() { if (!booted) { setTimeout(waitBoot, 200); return; } if (pendingShare) { const c = pendingShare; pendingShare = ''; setTimeout(() => receiveCode(c), 400); } })();

/* ---------- wave 1: wiring ---------- */
const TAB_OF = { quick: 'today', matrix: 'tasks', notes: 'book', sections: 'book', bookmarks: 'book' };
function afterRender(v) {
  document.querySelectorAll('#tabs a').forEach(a => a.classList.toggle('on', a.dataset.v === (TAB_OF[v] || v)));
  const vEl = $('#view');
  if (v === 'book' && ui.book) $('#ttl').textContent = bookTitle(ui.book);
  if ((v === 'tasks' && !ui.proj) || v === 'matrix') vEl.insertAdjacentHTML('afterbegin', _t`<div class="seg"><button class="${v === 'tasks' ? 'on' : ''}" data-tview="tasks">Список</button><button class="${v === 'matrix' ? 'on' : ''}" data-tview="matrix">Матриця</button><button class="segshare" data-tshare aria-label="Поділитися справами">${IC.share}</button></div>`);
  if (v === 'notes') vEl.insertAdjacentHTML('afterbegin', bkStrip('notes'));
  if (v === 'bookmarks' && ui.plug) vEl.insertAdjacentHTML('afterbegin', bkStrip('p:' + ui.plug));
  if (v === 'bookmarks' && ui.plug === 'shopping' && Array.isArray(X('shopping').list) && X('shopping').list.some(x => !x.done)) vEl.insertAdjacentHTML('beforeend', _t`<div style="margin-top:10px"><button class="btn" data-shopshare style="width:100%">${IC.share.replace('<svg', '<svg width="18" height="18" style="vertical-align:-3px;margin-right:6px"')}Поділитися списком покупок</button></div>`);
  const st = vEl.querySelector('.bkstrip .on'); if (st) st.scrollIntoView({ block: 'nearest', inline: 'center' });
  inkAfter();
  bookAfter(v);
  wave2After(v);
  qkAfter(v);
}
document.addEventListener('click', async e => {
  const el = e.target.closest('button,[role=button]'); if (!el) return;
  const d = el.dataset;
  if ('bk' in d) { if (d.bk === 'notes') { go('notes'); return; } ui.book = d.bk || null; ui.jtag = ''; if (ui.view === 'book') { render(); window.scrollTo(0, 0); } else go('book'); }
  else if ('bkplugs' in d) { ui.plug = null; go('bookmarks'); }
  else if ('bksecs' in d) { ui.secOpen = null; go('sections'); }
  else if ('bkrecv' in d) receiveSheet();
  else if ('meedit' in d) editMe();
  else if ('meshare' in d) { const m = XD('me'); shareVcf([{ ...m, name: m.name || _t('Мої контакти'), notes: '', links: {} }], m.name || _t('Мої контакти')); }
  else if ('numedit' in d) { if (e.target.closest('a')) return; editNum(d.numedit); }
  else if ('cnew' in d) editContact(null);
  else if ('cpick' in d) pickContacts();
  else if (d.copen) openContact(d.copen);
  else if (d.jnew) editEntry(null, d.jnew, !!d.jvoice);
  else if (d.jopen) editEntry(d.jopen);
  else if ('jtag' in d) { ui.jtag = d.jtag; render(); }
  else if (d.jdone) { const x = XD('journal').list.find(j => j.id === d.jdone); if (x) { x.done = !x.done; x.updated = now(); if (x.done) spark(el); await saveXD('journal'); render(); } }
  else if (d.jshareall) { const L = XD('journal').list.filter(x => x.kind === d.jshareall && (!ui.jtag || (x.tags || []).includes(ui.jtag))).sort((a, b) => b.date.localeCompare(a.date)); shareList({ kind: 'entries', title: BK[d.jshareall].name + (ui.jtag ? ' #' + ui.jtag : ''), items: L.map(entryItem) }); }
  else if (d.tview) { ui.proj = null; go(d.tview); }
  else if ('tshare' in d) shareTasks();
  else if ('shopshare' in d) shareShopping();
});
document.addEventListener('input', e => { if (e.target.id === 'cq') { ui.cq = e.target.value; const pos = e.target.selectionStart; render(); const q = $('#cq'); if (q) { q.focus(); try { q.setSelectionRange(pos, pos); } catch (er) {} } } });
document.querySelector('#tabs a[data-v=book]')?.addEventListener('click', () => { ui.book = null; if (ui.view === 'book') render(); });
$('#fab').onclick = () => {
  if (ui.view === 'book' && JKINDS.includes(ui.book)) return editEntry(null, ui.book);
  if (ui.view === 'book' && ui.book === 'contacts') return editContact(null);
  if (ui.view === 'book' && ui.book === 'me') return editNum('');
  addMenu();
};
function bookSearch(hit) {
  const cs = XD('contacts').list.filter(c => hit(c.name, c.phone, c.phone2, c.email, c.desc, c.address)).slice(0, 30);
  const js = XD('journal').list.filter(x => hit(x.title, x.text, (x.tags || []).join(' '), BK[x.kind].name)).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 50);
  const dl = (S.extra.diary?.list || []).filter(x => hit(x.text)).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 40);
  return (dl.length ? _t`<h2>Щоденник · ${dl.length}</h2>${listOr(dl.map(diaryRow), '')}` : '') + (cs.length ? _t`<h2>Контакти · ${cs.length}</h2>${listOr(cs.map(contactRow), '')}` : '') + (js.length ? _t`<h2>Мрії, ідеї, сни · ${js.length}</h2>${listOr(js.map(jRow), '')}` : '') + moodSearch(hit) + goalSearch(hit);
}

/* ---------- boot ---------- */
async function load() {
  for (const s of ['sections', 'tasks', 'events', 'notes']) S[s] = (await dbAll(s)) || [];
  S.extra = {}; for (const x of (await dbAll('extra')) || []) S.extra[x.id] = x.data;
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
  try { const P = X('plugins'); if (!P.money) { P.money = 1; if (!P.on.includes('money')) P.on.splice(Math.max(0, P.on.indexOf('shopping') + 1), 0, 'money'); await saveX('plugins'); } } catch (e) {}
  try { const P = X('plugins'); if (!P.dates) { P.dates = 1; if (!P.on.includes('dates')) P.on.splice(Math.max(0, P.on.indexOf('bdays') + 1), 0, 'dates'); await saveX('plugins'); } } catch (e) {}
  route(); booted = true;
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    try { navigator.serviceWorker.register('sw.js').catch(() => {}); } catch (e) {}
  }
  if (gConnected()) { setTimeout(() => gSync(false), 1500); setInterval(() => { if (!document.hidden) gSync(false); }, 15 * 60000); }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && gConnected() && Date.now() - Date.parse(lsGet('gLast') || 0) > 5 * 60000) gSync(false); });
  setInterval(() => { checkReminders(); morningNotify(); }, 30000); setTimeout(checkReminders, 2000);
  setTimeout(() => morningScroll(false), 1200);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { checkReminders(); morningScroll(false); } });
  if ('Notification' in window && Notification.permission === 'granted') registerPeriodic();
  // refresh "today" when the day changes while app stays open
  let lastDay = todayS();
  setInterval(() => { if (todayS() !== lastDay) { lastDay = todayS(); render(); } }, 60000);
}
/* ---------- tasks from a photo of notes ----------
   Default: OCR on the device (Tesseract.js, ukr+eng, files in vendor/ocr, cached by the service worker → works offline).
   Optional: Claude API with the user's own key (kept only in localStorage) — better for handwriting; the photo is sent to Anthropic. */
ICON.cam = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>';
const PH = { worker: null, loading: null, prog: null };
const phMode = () => lsGet('ocrMode', 'local') === 'claude' && lsGet('claudeKey') ? 'claude' : 'local';
const OCR_BASE = () => new URL('vendor/ocr/', location.href).href;

function loadScript(src) {
  return new Promise((res, rej) => {
    if ([...document.scripts].some(s => s.src.endsWith(src))) return res();
    const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error(_t('не вдалося завантажити ') + src)); document.head.appendChild(s);
  });
}
async function ocrWorker() {
  if (PH.worker) return PH.worker;
  if (!PH.loading) PH.loading = (async () => {
    await loadScript('vendor/ocr/tesseract.min.js');
    const b = OCR_BASE();
    PH.worker = await Tesseract.createWorker(['ukr', 'eng'], 1, {
      workerPath: b + 'worker.min.js', corePath: b, langPath: b + 'lang', gzip: true, workerBlobURL: false,
      logger: m => PH.prog && PH.prog(m)
    });
    return PH.worker;
  })().catch(e => { PH.loading = null; throw e; });
  return PH.loading;
}

// photo → canvas (respects EXIF rotation), scaled so the long side ≤ max
async function photoCanvas(file, max) {
  let bmp;
  try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
  catch (e) { const u = URL.createObjectURL(file); bmp = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error(_t('це не схоже на фото'))); i.src = u; }); }
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height);
  return c;
}

// cleans one OCR/handwritten line into a task title
const BULLET = /^\s*(?:[-–—•·*>+~□☐☑✓✔✗✘○●◦▪▫■]|\[[ xXхХvV✓]?\]|\(?\d{1,2}[.)]|[a-zа-яіїє][.)](?=\s))\s*/i;
function cleanLine(s) {
  let t = String(s).replace(/[|_]{2,}/g, ' ').replace(/\s+/g, ' ').trim();
  for (let i = 0; i < 2 && BULLET.test(t); i++) t = t.replace(BULLET, '');
  return t.replace(/^[\s,.;:\-–]+|[\s,;:\-–]+$/g, '');
}
const letters = s => (s.match(/[A-Za-zА-Яа-яІіЇїЄєҐґʼ']/g) || []).length;

// Tesseract result → task drafts (one per line; a line that starts in lower case continues the previous one)
function linesToDrafts(data) {
  const out = [];
  const paras = [];
  (data.blocks || []).forEach(b => (b.paragraphs || []).forEach(p => paras.push(p.lines || [])));
  if (!paras.length) paras.push(String(data.text || '').split('\n').map(text => ({ text, confidence: 80 })));
  for (const lines of paras) {
    let prev = null;
    for (const ln of lines) {
      const raw = String(ln.text || '').trim(); if (!raw) continue;
      const bullet = BULLET.test(raw);
      const t = cleanLine(raw);
      if (letters(t) < 2 || ln.confidence < 35 || letters(t) / t.length < 0.45) { prev = null; continue; }
      if (prev && !bullet && /^[a-zа-яіїєґ]/.test(t) && !/[.!?]$/.test(prev.raw)) { prev.raw += ' ' + t; continue; }
      prev = { raw: t, conf: ln.confidence, head: /:$/.test(raw) }; out.push(prev);
    }
  }
  return out.map(x => { const r = parseQuick(x.raw); return { title: r.title || x.raw, date: r.date, time: r.time, important: r.important, urgent: r.urgent, section: r.section, low: x.conf < 60, head: x.head }; });
}

async function ocrLocal(file, st) {
  st(_t('Готую розпізнавач…'));
  PH.prog = m => { if (m.status === 'recognizing text') st(_t('Розпізнаю текст… ') + Math.round(m.progress * 100) + '%'); else if (/load|initializ/i.test(m.status)) st(_t('Завантажую розпізнавач') + (m.progress ? ' ' + Math.round(m.progress * 100) + '%' : '…')); };
  const w = await ocrWorker();
  const c = await photoCanvas(file, 2400);
  st(_t('Розпізнаю текст…'));
  const { data } = await w.recognize(c, {}, { text: true, blocks: true });
  return { drafts: linesToDrafts(data), text: data.text || '' };
}

async function ocrClaude(file, st) {
  st(_t('Стискаю фото…'));
  const c = await photoCanvas(file, 1568);
  const b64 = c.toDataURL('image/jpeg', 0.85).split(',')[1];
  st(_t('Надсилаю в Claude…'));
  const { default: Anthropic } = await import('./vendor/anthropic.min.js');
  const client = new Anthropic({ apiKey: lsGet('claudeKey'), dangerouslyAllowBrowser: true });
  const t = todayS();
  const schema = { type: 'object', additionalProperties: false, required: ['tasks', 'text'], properties: {
    text: { type: 'string', description: 'the full text from the photo, line by line' },
    tasks: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['title', 'date', 'time', 'important', 'urgent'], properties: {
      title: { type: 'string' }, date: { type: 'string', description: 'YYYY-MM-DD or empty' }, time: { type: 'string', description: 'HH:MM or empty' },
      important: { type: 'boolean' }, urgent: { type: 'boolean' } } } } } };
  let msg;
  try {
    msg = await client.beta.messages.create({
      model: 'claude-opus-5-5', max_tokens: 16000,
      betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
      output_config: { format: { type: 'json_schema', schema } },
      messages: [{ role: 'user', content: [
        { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: b64 } },
        { type: 'text', text: _t`This is a photo of handwritten or printed notes (usually Ukrainian, sometimes English or Russian). Read it carefully and turn it into a to-do list.
Rules:
- One task per item or line of the list; join a line that clearly continues the previous one. Skip headings, dates written as headings, page numbers and crossed-out items.
- Keep each title in the original language and wording, fix only obvious misreadings, start with a capital letter, no bullets or numbering.
- Today is ${t} (${WDL[new Date().getDay()]}). If an item mentions when (e.g. «завтра», «в пʼятницю», «12.12», «о 15:00»), put the date as YYYY-MM-DD and time as HH:MM and remove that phrase from the title; otherwise leave them empty.
- important = true if the item is marked as important (!, star, underlined, «важливо»); urgent = true if marked urgent («терміново», «ASAP», «!!»).
- Also return the plain text you read in "text".` }
      ] }]
    });
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) throw new Error(_t('ключ Claude не підходить. Перевір його в Меню → Справи з фото.'));
    if (e instanceof Anthropic.RateLimitError) throw new Error(_t('забагато запитів або закінчився баланс ключа. Спробуй пізніше.'));
    if (e instanceof Anthropic.APIConnectionError) throw new Error(_t('немає звʼязку з Claude. Без інтернету працює лише розпізнавання на пристрої.'));
    if (e instanceof Anthropic.APIError) throw new Error(_t('Claude відповів помилкою') + (e.status ? ' ' + e.status : '') + '. ' + (e.error && e.error.error && e.error.error.message || ''));
    throw e;
  }
  if (msg.stop_reason === 'refusal') throw new Error(_t('Claude відмовився обробляти це фото.'));
  const block = msg.content.find(b => b.type === 'text');
  if (!block) throw new Error(_t('Claude не повернув тексту.'));
  const r = JSON.parse(block.text);
  const okD = s => /^\d{4}-\d{2}-\d{2}$/.test(s || '') ? s : '', okT = s => /^\d{2}:\d{2}$/.test(s || '') ? s : '';
  return { text: r.text || '', drafts: (r.tasks || []).filter(x => x.title && x.title.trim()).map(x => ({ title: x.title.trim(), date: okD(x.date), time: okT(x.time), important: !!x.important, urgent: !!x.urgent, section: '' })) };
}

/* step 1: pick a photo */
function photoTasks(preset = {}) {
  const mode = phMode();
  const sh = openSheet(_t`${sheetHead(_t('Справи з фото'))}<div class="sb">
    <p class="qhint" style="margin:0">Сфотографуй список справ або нотатки. Кожен рядок стане окремою справою, ти перевіриш їх і вибереш, що додати.</p>
    <div class="menu" style="padding:0">
      <label class="phbtn">${ICON.cam}Сфотографувати<input type="file" accept="image/*" capture="environment" hidden data-phfile></label>
      <label class="phbtn">${ICON.note}Обрати фото з галереї<input type="file" accept="image/*" multiple hidden data-phfile></label>
    </div>
    <div class="fld"><span>Як розпізнавати</span><div class="chips" style="padding:0">
      <button class="chip${mode === 'local' ? ' on' : ''}" data-phmode="local">На пристрої</button>
      <button class="chip${mode === 'claude' ? ' on' : ''}" data-phmode="claude">Claude (рукопис)</button></div></div>
    <p class="qhint" id="phHint" style="margin:0"></p>
  </div>`);
  bindClose(sh);
  const hint = () => { const m = phMode(); sh.querySelector('#phHint').innerHTML = m === 'local'
    ? _t('Працює без інтернету, фото нікуди не надсилається. Друкований текст розпізнає добре, рукописний гірше: тоді спробуй Claude.')
    : _t('Фото буде надіслано в Anthropic (Claude) за твоїм ключем. Краще читає рукопис і сам знаходить дати.'); };
  hint();
  sh.querySelectorAll('[data-phmode]').forEach(b => b.onclick = () => {
    if (b.dataset.phmode === 'claude' && !lsGet('claudeKey')) { photoSettings(); return; }
    lsSet('ocrMode', b.dataset.phmode); sh.querySelectorAll('[data-phmode]').forEach(x => x.classList.toggle('on', x === b)); hint();
  });
  sh.querySelectorAll('[data-phfile]').forEach(inp => inp.onchange = () => { const fs = [...inp.files]; if (!fs.length) return; closeSheet(); photoReview(fs, preset); });
}

/* step 2: recognise and review */
async function photoReview(files, preset = {}, prev = null) {
  const drafts = prev ? prev.drafts : [];
  const texts = prev ? prev.texts : [];
  const mode = phMode();
  const def = { date: preset.date || '', section: preset.section || '' };
  let busy = true;
  const sh = openSheet(_t`${sheetHead(_t('Знайдені справи'))}<div class="sb" id="phBody">
    <div class="phwait"><div class="phspin"></div><div id="phSt">Готую…</div></div></div>
    <div class="btns"><button class="btn" data-phmore>Ще фото</button><button class="btn pri" data-phadd disabled>Додати вибрані</button></div>`,
    { full: true, sticky: true, onClose: () => { busy = false; } });
  bindClose(sh);
  const body = sh.querySelector('#phBody'), addBtn = sh.querySelector('[data-phadd]');
  const st = t => { const e = sh.querySelector('#phSt'); if (e) e.textContent = t; };
  try {
    for (let i = 0; i < files.length; i++) {
      const pre = files.length > 1 ? _t`Фото ${i + 1} з ${files.length}. ` : '';
      const r = await (mode === 'claude' ? ocrClaude : ocrLocal)(files[i], t => st(pre + t));
      if (!busy) return;
      r.drafts.forEach(d => drafts.push({ ...d, date: d.date || def.date, section: d.section || def.section, on: !d.head, id: uid() }));
      if (r.text.trim()) texts.push(r.text.trim());
    }
  } catch (e) {
    if (!busy) return;
    body.innerHTML = _t`<div class="empty">Не вийшло розпізнати: ${esc(e.message || e)}</div>`;
    if (!drafts.length) { addBtn.remove(); sh.querySelector('[data-phmore]').onclick = () => { closeSheet(); photoTasks(preset); }; return; }
  }
  if (!busy) return;
  const qSel = d => { const q = quadOf(d); return `<select class="in sm" data-phq="${d.id}" style="color:${q.c}">${QUADS.map(x => `<option value="${x.k}"${x === q ? ' selected' : ''}>${x.name}</option>`).join('')}</select>`; };
  const row = d => _t`<div class="phrow${d.on ? '' : ' off'}" data-phid="${d.id}">
    <button class="chk${d.on ? ' done' : ''}" data-phchk="${d.id}" aria-label="${d.on ? _t('Не додавати') : _t('Додати')}"><i></i></button>
    <div class="phmain"><input class="in" data-pht="${d.id}" value="${esc(d.title)}" aria-label="Назва справи">
    <div class="phmeta"><input class="in sm" type="date" data-phd="${d.id}" value="${esc(d.date)}" aria-label="Дата">${qSel(d)}</div>
    ${d.low ? _t('<small class="qhint" style="margin:0">Перевір: розпізнано нечітко</small>') : ''}</div></div>`;
  const count = () => { const n = drafts.filter(d => d.on && d.title.trim()).length; addBtn.disabled = !n; addBtn.textContent = n ? _t`Додати вибрані · ${n}` : _t('Нічого не вибрано'); };
  const draw = () => {
    body.innerHTML = (drafts.length ? _t`<p class="qhint" style="margin:0">Зніми галочку з того, що не треба. Назву, дату і квадрат матриці можна змінити.</p>
      <div class="fld"><span>Для всіх вибраних</span><div class="phmeta"><input class="in sm" type="date" id="phAllD" aria-label="Дата для всіх"><select class="in sm" id="phAllS">${secOptions(def.section)}</select></div></div>
      <div class="list">${drafts.map(row).join('')}</div>`
      : _t`<div class="empty">Справ на фото не знайдено. ${mode === 'local' ? _t('Якщо це рукопис, спробуй розпізнавання через Claude або сфотографуй ближче й рівніше, при доброму світлі.') : _t('Спробуй інше фото.')}</div>`)
      + _t`<button class="chip" data-phnew style="align-self:flex-start">${ICON.plus}Додати рядок вручну</button>`
      + (texts.length ? _t`<details class="phraw"><summary>Розпізнаний текст</summary><pre>${esc(texts.join('\n\n— — —\n\n'))}</pre></details>` : '');
    const allD = body.querySelector('#phAllD'), allS = body.querySelector('#phAllS');
    if (allD) allD.onchange = () => { drafts.forEach(d => { if (d.on) d.date = allD.value; }); body.querySelectorAll('[data-phd]').forEach(i => { const d = drafts.find(x => x.id === i.dataset.phd); i.value = d.date; }); };
    if (allS) allS.onchange = () => { def.section = allS.value; drafts.forEach(d => { if (d.on) d.section = allS.value; }); };
    count();
  };
  body.addEventListener('click', e => {
    const c = e.target.closest('[data-phchk]');
    if (c) { const d = drafts.find(x => x.id === c.dataset.phchk); d.on = !d.on; c.classList.toggle('done', d.on); c.closest('.phrow').classList.toggle('off', !d.on); count(); return; }
    if (e.target.closest('[data-phnew]')) { drafts.push({ id: uid(), title: '', date: def.date, time: '', important: false, urgent: false, section: def.section, on: true }); draw(); const ins = body.querySelectorAll('[data-pht]'); ins[ins.length - 1].focus(); }
  });
  body.addEventListener('input', e => { const i = e.target; if (i.dataset.pht) { drafts.find(x => x.id === i.dataset.pht).title = i.value; count(); } });
  body.addEventListener('change', e => {
    const i = e.target;
    if (i.dataset.phd) drafts.find(x => x.id === i.dataset.phd).date = i.value;
    if (i.dataset.phq) { const d = drafts.find(x => x.id === i.dataset.phq), q = QUADS.find(x => x.k === +i.value); d.important = q.i; d.urgent = q.u; i.style.color = q.c; }
  });
  draw();
  sh.querySelector('[data-phmore]').onclick = () => {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.multiple = true;
    inp.onchange = () => { const fs = [...inp.files]; if (!fs.length) return; closeSheet(); photoReview(fs, { ...preset, ...def }, { drafts, texts }); };
    inp.click();
  };
  addBtn.onclick = async () => {
    const pick = drafts.filter(d => d.on && d.title.trim());
    for (const d of pick) await save('tasks', { id: uid(), title: d.title.trim(), notes: '', section: d.section || '', date: d.date || '', time: d.date ? d.time || '' : '', important: !!d.important, urgent: !!d.urgent, done: false, created: now() });
    busy = false; closeSheet(); render(); toast(pick.length === 1 ? _t('Справу додано') : _t`Додано справ: ${pick.length}`);
  };
}

/* settings: Menu → Справи з фото */
function photoSettings() {
  const key = lsGet('claudeKey');
  const sh = openSheet(_t`${sheetHead(_t('Справи з фото'))}<div class="sb">
    <p style="margin:0"><b>На пристрої</b> (за замовчуванням): текст розпізнається прямо в телефоні, без інтернету і без жодних акаунтів. Перший раз завантажується близько 6 МБ, далі працює офлайн.</p>
    <button class="btn" data-phwarm>Підготувати для роботи без інтернету</button>
    <hr style="border:0;border-top:1px solid var(--line);width:100%;margin:2px 0">
    <p style="margin:0"><b>Claude</b> (необовʼязково): набагато краще читає рукописний текст. Потрібен твій власний ключ Claude API.</p>
    <p class="qhint" style="margin:0;color:var(--acc)">Коли обрано Claude, фото надсилається в компанію Anthropic для розпізнавання. Ключ зберігається лише на цьому пристрої (у браузері), не потрапляє в експорт і нікуди більше не передається. Кожне фото коштує з твого балансу приблизно 1–3 центи.</p>
    <p class="qhint" style="margin:0">Ключ створюється на console.anthropic.com → API Keys (потрібно поповнити баланс). Починається з <code>sk-ant-</code>.</p>
    <label class="fld"><span>Ключ Claude API</span><input class="in" type="password" id="ck" autocomplete="off" spellcheck="false" placeholder="${key ? _t('збережено: ') + esc(key.slice(0, 10)) + '…' + esc(key.slice(-4)) : 'sk-ant-…'}"></label>
  </div><div class="btns">${key ? _t('<button class="btn del" data-ckdel>Видалити ключ</button>') : ''}<button class="btn pri" data-cksave>Зберегти</button></div>`);
  bindClose(sh);
  sh.querySelector('[data-phwarm]').onclick = async e => {
    const b = e.currentTarget; b.disabled = true;
    PH.prog = m => { b.textContent = _t('Завантажую') + (m.progress ? ' ' + Math.round(m.progress * 100) + '%' : '…'); };
    try { await ocrWorker(); b.textContent = _t('Готово: працює без інтернету'); } catch (er) { b.disabled = false; b.textContent = _t('Не вдалося. Спробувати ще раз'); }
  };
  sh.querySelector('[data-cksave]').onclick = () => {
    const v = sh.querySelector('#ck').value.trim();
    if (!v) { closeSheet(); return; }
    if (!/^sk-ant-/.test(v)) { toast(_t('Ключ має починатися з sk-ant-')); return; }
    lsSet('claudeKey', v); lsSet('ocrMode', 'claude'); closeSheet(); toast(_t('Ключ збережено. Розпізнавання: Claude'));
    document.querySelectorAll('[data-phmode]').forEach(x => x.classList.toggle('on', x.dataset.phmode === 'claude'));
  };
  const del = sh.querySelector('[data-ckdel]');
  if (del) del.onclick = () => { lsSet('claudeKey', null); lsSet('ocrMode', 'local'); closeSheet(); toast(_t('Ключ видалено'));
    document.querySelectorAll('[data-phmode]').forEach(x => x.classList.toggle('on', x.dataset.phmode === 'local')); };
}

/* ---------- shopping: today / long-term lists ---------- */
ICON.coin = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18M7 15h3"/></svg>';
ICON.move = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 4v16M3 16l4 4 4-4M17 20V4M13 8l4-4 4 4"/></svg>';
const shopWhen = x => x.when === 'later' ? 'later' : 'today';
const shopRow = x => _t`<div class="row${x.done ? ' done' : ''}" data-rx="shopping:${esc(x.id)}"><span class="grip" aria-label="Перетягни, щоб змінити порядок">⠿</span><button class="chk" data-shop="${esc(x.id)}" aria-label="${x.done ? _t('Повернути') : _t('Куплено')}"><i></i></button>${shopDot(x)}<span class="main"><span class="t">${esc(x.name)}</span></span>${x.done ? '' : `<button class="ib" data-shopmove="${esc(x.id)}" aria-label="${shopWhen(x) === 'today' ? _t('Перенести в довгострокові') : _t('Купити сьогодні')}" title="${shopWhen(x) === 'today' ? _t('У довгострокові') : _t('На сьогодні')}">${ICON.move}</button>`}<button class="ib" data-shopdel="${esc(x.id)}" aria-label="Видалити">${ICON.x}</button></div>`;
function shopView() {
  const tab = ui.shopTab || 'today';
  const L = X('shopping').list;
  const open = w => L.filter(x => !x.done && shopWhen(x) === w);
  const mine = open(tab), done = L.filter(x => x.done);
  return _t`<div class="chips"><button class="chip${tab === 'today' ? ' on' : ''}" data-shoptab="today">На сьогодні · ${open('today').length}</button><button class="chip${tab === 'later' ? ' on' : ''}" data-shoptab="later">Довгострокові · ${open('later').length}</button></div>
    <form class="list addf" data-addf="shopping" style="padding:10px;display:grid;gap:8px"><input class="in" name="name" placeholder="${tab === 'today' ? _t('Що купити сьогодні? Можна кілька через кому') : _t('Що купити колись: шини, подарунок, пилосос…')}" required enterkeyhint="done"><button class="btn pri">Додати</button></form>
    <p class="qhint" style="margin:8px 0">${tab === 'today' ? _t('Кнопка зі стрілками переносить покупку в довгострокові. Кольорова крапка = група, торкнись, щоб змінити.') : _t('Довгострокові не зникають, доки не купиш. Стрілки переносять покупку на сьогодні.')}</p>` + shopBar(mine) +
    shopList(mine, shopRow, tab === 'today' ? _t('На сьогодні нічого купувати.') : _t('Довгострокових покупок немає.'), { filter: true }) +
    (done.length ? _t`<h2>Куплено · ${done.length}</h2>` + listOr(done.map(shopRow), '') +
      _t`<div class="two" style="margin-top:10px"><button class="btn" data-shopspent>Записати витрату</button><button class="btn" data-shopclear>Прибрати куплене</button></div>` : '');
}

/* ---------- finances: receipts, categories, totals ---------- */
const BASE_CATS = [
  { k: 'food', name: _t('Їжа'), c: '#4f6b2e' }, { k: 'fuel', name: _t('Бензин'), c: '#35577a' }, { k: 'home', name: _t('Дім'), c: '#b07a12' },
  { k: 'health', name: _t('Здоровʼя'), c: '#a8322a' }, { k: 'car', name: _t('Авто'), c: '#6b4a2b' }, { k: 'other', name: _t('Інше'), c: '#857563' }
];
const CAT_COLORS = ['#8e4ec6', '#0f9fb5', '#d6409f', '#3e63dd', '#2f9e5b', '#d98a00', '#6b6f76', '#c2410c'];
const finCats = () => [...BASE_CATS.slice(0, -1), ...(X('money').cats || []), BASE_CATS[BASE_CATS.length - 1]];
const catOf = k => finCats().find(c => c.k === k) || BASE_CATS[BASE_CATS.length - 1];
const money = n => (Math.round((+n || 0) * 100) / 100).toLocaleString(LOC, { minimumFractionDigits: 0, maximumFractionDigits: 2 }) + ' ₴';
// own expenses + car bookmark records (read-only here)
function allExpenses() {
  const out = (X('money').list || []).slice();
  if (plugOn('car')) for (const c of X('car').list || []) out.push({ id: 'car:' + c.id, date: c.date, amount: +c.amount || 0, cat: (c.kind === 'Пальне' || c.kind === _t('Пальне')) ? 'fuel' : 'car', note: c.kind + (c.note ? ' · ' + c.note : ''), car: true });
  return out;
}
function finRange() {
  const p = ui.finP || 'month', at = ui.finAt || todayS(), d = parseD(at);
  if (p === 'day') return { from: at, to: at, label: fmtDate(at) + ', ' + WDL[d.getDay()] };
  if (p === 'week') { const from = addDays(at, -((d.getDay() + 6) % 7)), to = addDays(from, 6); const a = parseD(from), b = parseD(to);
    return { from, to, label: a.getMonth() === b.getMonth() ? `${a.getDate()}–${dayMon(b)}` : `${dayMon(a)} – ${dayMon(b)}` }; }
  const from = at.slice(0, 8) + '01', to = ymd(new Date(d.getFullYear(), d.getMonth() + 1, 0));
  return { from, to, label: MONTHS[d.getMonth()][0].toUpperCase() + MONTHS[d.getMonth()].slice(1) + ' ' + d.getFullYear() };
}
function finShift(n) {
  const p = ui.finP || 'month', d = parseD(ui.finAt || todayS());
  if (p === 'day') d.setDate(d.getDate() + n); else if (p === 'week') d.setDate(d.getDate() + 7 * n); else d.setMonth(d.getMonth() + n, 1);
  ui.finAt = ymd(d);
}
function finView() {
  const p = ui.finP || 'month', r = finRange();
  const L = allExpenses().filter(x => x.date >= r.from && x.date <= r.to).sort((a, b) => b.date.localeCompare(a.date) || String(b.created || '').localeCompare(String(a.created || '')));
  const total = L.reduce((s, x) => s + (+x.amount || 0), 0);
  const by = {}; L.forEach(x => by[x.cat] = (by[x.cat] || 0) + (+x.amount || 0));
  const rows = Object.entries(by).map(([k, v]) => ({ c: catOf(k), v })).sort((a, b) => b.v - a.v);
  const max = rows.length ? rows[0].v : 1;
  const t = todayS(), sumIn = (a, b) => allExpenses().filter(x => x.date >= a && x.date <= b).reduce((s, x) => s + (+x.amount || 0), 0);
  const wk = addDays(t, -((parseD(t).getDay() + 6) % 7));
  // per-day columns for week / month
  let cols = '';
  if (p !== 'day') {
    const days = []; for (let d = r.from; d <= r.to; d = addDays(d, 1)) days.push(d);
    const per = days.map(d => L.filter(x => x.date === d).reduce((s, x) => s + (+x.amount || 0), 0)); const m = Math.max(...per, 1);
    cols = `<div class="fcols" style="--n:${days.length}" aria-hidden="true">${days.map((d, i) => `<i style="height:${Math.max(per[i] ? 6 : 2, per[i] / m * 100)}%"${d === t ? ' class="now"' : ''} title="${esc(fmtDate(d))}: ${esc(money(per[i]))}"></i>`).join('')}</div>`;
  }
  return _t`<div class="two" style="margin-bottom:10px"><button class="btn pri" data-receipt>${ICON.cam}Фото чека</button><button class="btn" data-expadd>${ICON.plus}Витрата</button></div>
    <div class="fsum"><div><span class="qhint">Сьогодні</span><b>${money(sumIn(t, t))}</b></div><div><span class="qhint">Тиждень</span><b>${money(sumIn(wk, addDays(wk, 6)))}</b></div><div><span class="qhint">Місяць</span><b>${money(sumIn(t.slice(0, 8) + '01', t.slice(0, 8) + '31'))}</b></div></div>
    <div class="chips" style="margin-top:12px">${[['day', _t('День')], ['week', _t('Тиждень')], ['month', _t('Місяць')]].map(([k, n]) => `<button class="chip${p === k ? ' on' : ''}" data-finp="${k}">${n}</button>`).join('')}</div>
    <div class="fnav"><button class="ib" data-finmove="-1" aria-label="Попередній">${ICON.l}</button><button class="fper" data-finnow>${esc(r.label)}</button><button class="ib" data-finmove="1" aria-label="Наступний">${ICON.r}</button></div>
    <div class="list" style="padding:14px 14px 10px"><div class="ftot"><span>Усього</span><b>${money(total)}</b></div>${cols}
      ${rows.length ? `<div class="fbars">${rows.map(x => `<div class="fbar"><div class="fl"><span><i class="dot" style="background:${x.c.c}"></i>${esc(x.c.name)}</span><b>${money(x.v)}</b><small>${Math.round(x.v / (total || 1) * 100)}%</small></div><div class="ft"><i style="width:${Math.max(2, x.v / max * 100)}%;background:${x.c.c}"></i></div></div>`).join('')}</div>` : _t('<div class="empty" style="padding:8px 0">Витрат за цей період немає.</div>')}</div>
    <h2>Витрати · ${L.length}</h2>` +
    listOr(L.map(x => { const c = catOf(x.cat); return `<button class="row" data-expopen="${esc(x.id)}"><i class="dot" style="background:${c.c};width:12px;height:12px"></i><span class="main"><span class="t">${esc(x.note || c.name)}</span><span class="s"><span>${esc(c.name)}</span><span>${esc(fmtDate(x.date))}</span>${x.photo ? _t('<span>📷 чек</span>') : ''}${x.car ? _t('<span>із закладки «Авто»</span>') : ''}</span></span><b class="famt">${money(x.amount)}</b></button>`; }), _t('Тут зʼявляться витрати. Сфотографуй чек або додай витрату вручну.')) +
    _t`<div class="two" style="margin-top:12px"><button class="btn" data-fincats>Категорії</button><button class="btn" data-fincsv>Таблиця CSV</button></div>
    <p class="qhint" style="margin:10px 0 0">Усе зберігається лише на цьому пристрої. Чеки й витрати входять у резервну копію (Меню → Експорт).</p>`;
}
async function finClick(d, el) {
  if (d.shoptab) { ui.shopTab = d.shoptab; render(); return true; }
  if (d.shopmove) { const x = X('shopping').list.find(x => x.id === d.shopmove); if (x) { x.when = shopWhen(x) === 'today' ? 'later' : 'today'; await saveX('shopping'); render(); toast(x.when === 'today' ? _t('Купити сьогодні') : _t('Перенесено в довгострокові')); } return true; }
  if (d.shopdel) { X('shopping').list = X('shopping').list.filter(x => x.id !== d.shopdel); await saveX('shopping'); render(); return true; }
  if ('shopspent' in d) { const L = X('shopping').list.filter(x => x.done); editExpense(null, { cat: shopFinCat(L), note: L.map(x => x.name).join(', ').slice(0, 120) }); return true; }
  if ('receipt' in d) { receiptPick(); return true; }
  if ('expadd' in d) { editExpense(null, {}); return true; }
  if (d.finp) { ui.finP = d.finp; render(); return true; }
  if (d.finmove) { finShift(+d.finmove); render(); return true; }
  if ('finnow' in d) { ui.finAt = todayS(); render(); return true; }
  if (d.expopen) { if (d.expopen.startsWith('car:')) { ui.plug = 'car'; render(); window.scrollTo(0, 0); } else editExpense(d.expopen); return true; }
  if ('fincats' in d) { finCatsSheet(); return true; }
  if ('fincsv' in d) { finCsv(); return true; }
  return false;
}

/* photo of a receipt: pick → compress & store → editor fills sum/date/category from OCR */
function receiptPick() {
  const sh = openSheet(_t`${sheetHead(_t('Фото чека'))}<div class="sb">
    <p class="qhint" style="margin:0">Фото зберігається лише на цьому пристрої. Суму, дату й категорію я спробую прочитати з чека, ти перевіриш.</p>
    <div class="menu" style="padding:0">
      <label class="phbtn">${ICON.cam}Сфотографувати чек<input type="file" accept="image/*" capture="environment" hidden data-rcfile></label>
      <label class="phbtn">${ICON.note}Обрати з галереї<input type="file" accept="image/*" hidden data-rcfile></label>
    </div></div>`);
  bindClose(sh);
  sh.querySelectorAll('[data-rcfile]').forEach(inp => inp.onchange = () => { const f = inp.files[0]; if (!f) return; closeSheet(); editExpense(null, { file: f }); });
}
async function storePhoto(file) {
  const c = await photoCanvas(file, 1600);
  const blob = await new Promise(res => c.toBlob(res, 'image/jpeg', 0.78));
  const id = uid(); await dbPut('photos', { id, type: 'image/jpeg', blob, created: now() }); return id;
}
const RC_NUM = /(\d{1,3}(?:[  ]\d{3})+|\d+)\s?[.,]\s?(\d{2})(?!\d)/g;
const RC_TOTAL = /(с\s?у\s?м\s?[аa]|cyma|суммa?|вс[ьb]ого|разом|до\s+спла|до\s+опла|итого|total|загальна)/i;
const RC_SKIP = /(пдв|пдb|акциз|решта|здача|знижк|готівк|бонус|кешбек|ндс)/i;
const RC_CATS = [
  ['fuel', /(азс|окко|okko|wog|вог|socar|сокар|upg|брсм|кло\b|shell|amic|авіас|бензин|дизел|а-?95|а-?92|пальн|паливо|\bдп\b|\bгаз\b)/i],
  ['health', /(аптек|фарм|pharm|подорожник|бажаємо здоров|ліки|медик|клінік|стомат)/i],
  ['home', /(епіцентр|нова лінія|леруа|jysk|ikea|будмаркет|господар|eva\b|ева\b|watsons|прост[іи]р)/i],
  ['car', /(автозапч|шиномонт|сто\b|автомий|мийка|автосервіс)/i],
  ['food', /(атб|сільпо|silpo|новус|novus|ашан|auchan|варус|varus|фора|fora|metro|метро|велмарт|таврія|наш край|сім23|копійка|рукавичка|продукт|хліб|молок|кафе|ресторан|піца|макдон|mcdonald|kfc|пузата)/i]
];
const rcNum = m => +(m[1].replace(/[  ]/g, '') + '.' + m[2]);
function parseReceipt(text) {
  const lines = String(text || '').split('\n').map(s => s.trim()).filter(Boolean);
  let amount = 0;
  const tot = [];
  lines.forEach((ln, i) => {
    if (!RC_TOTAL.test(ln) || RC_SKIP.test(ln)) return;
    let ms = [...ln.matchAll(RC_NUM)];
    if (!ms.length && lines[i + 1] && !RC_SKIP.test(lines[i + 1])) ms = [...lines[i + 1].matchAll(RC_NUM)];
    if (ms.length) tot.push(rcNum(ms[ms.length - 1]));
  });
  const all = lines.filter(l => !RC_SKIP.test(l)).flatMap(l => [...l.matchAll(RC_NUM)].map(rcNum)).filter(v => v > 0 && v < 200000);
  if (tot.length) amount = Math.max(...tot.filter(v => v < 200000), 0);
  if (!amount && all.length) { const cnt = {}; all.forEach(v => cnt[v] = (cnt[v] || 0) + 1); const rep = Object.entries(cnt).filter(([, n]) => n > 1).map(([v]) => +v); amount = rep.length ? Math.max(...rep) : Math.max(...all); }
  let date = '';
  const t = todayS(), old = addDays(t, -400);
  for (const m of String(text).matchAll(/(?<!\d)(\d{1,2})\s?[.\/-]\s?(\d{1,2})\s?[.\/-]\s?(\d{4}|\d{2})(?!\d)/g)) {
    const y = m[3].length === 2 ? 2000 + +m[3] : +m[3], mo = +m[2], da = +m[1];
    if (mo < 1 || mo > 12 || da < 1 || da > 31) continue;
    const s = y + '-' + pad(mo) + '-' + pad(da); if (s <= t && s >= old) { date = s; break; }
  }
  if (!date) for (const m of String(text).matchAll(/(20\d{2})-(\d{2})-(\d{2})/g)) { const s = m[0]; if (s <= t && s >= old) { date = s; break; } }
  const hit = RC_CATS.find(([, re]) => re.test(text));
  return { amount: Math.round(amount * 100) / 100, date, cat: hit ? hit[0] : '', store: '' };
}
async function receiptClaude(file) {
  const c = await photoCanvas(file, 1568);
  const b64 = c.toDataURL('image/jpeg', 0.85).split(',')[1];
  const { default: Anthropic } = await import('./vendor/anthropic.min.js');
  const client = new Anthropic({ apiKey: lsGet('claudeKey'), dangerouslyAllowBrowser: true });
  const cats = finCats();
  const schema = { type: 'object', additionalProperties: false, required: ['total', 'date', 'store', 'category'], properties: {
    total: { type: 'number', description: 'final amount paid, in UAH' }, date: { type: 'string', description: 'YYYY-MM-DD or empty' },
    store: { type: 'string' }, category: { type: 'string', enum: cats.map(c => c.k) } } };
  const msg = await client.beta.messages.create({
    model: 'claude-opus-5-5', max_tokens: 2000, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
    output_config: { format: { type: 'json_schema', schema } },
    messages: [{ role: 'user', content: [
      { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: b64 } },
      { type: 'text', text: `This is a photo of a shop receipt (usually Ukrainian). Return the final total paid, the purchase date (today is ${todayS()}), the shop name, and the best spending category: ${cats.map(c => c.k + ' = ' + c.name).join(', ')}.` }] }]
  });
  const block = msg.content.find(b => b.type === 'text'); if (!block) throw new Error(_t('порожня відповідь'));
  const r = JSON.parse(block.text);
  return { amount: +r.total || 0, date: /^\d{4}-\d{2}-\d{2}$/.test(r.date || '') && r.date <= todayS() ? r.date : '', cat: r.category || '', store: r.store || '' };
}
async function readReceipt(file, st) {
  if (phMode() === 'claude') { try { st(_t('Claude читає чек…')); return await receiptClaude(file); } catch (e) { st(_t('Claude недоступний, читаю на пристрої…')); } }
  PH.prog = m => { if (m.status === 'recognizing text') st(_t('Читаю чек… ') + Math.round(m.progress * 100) + '%'); else if (/load|initializ/i.test(m.status)) st(_t('Готую розпізнавач') + (m.progress ? ' ' + Math.round(m.progress * 100) + '%' : '…')); };
  const w = await ocrWorker();
  const c = await photoCanvas(file, 2400);
  const { data } = await w.recognize(c);
  return parseReceipt(data.text);
}

async function photoURL(id) { const p = id && await dbGet('photos', id); return p && p.blob ? URL.createObjectURL(p.blob) : ''; }
function showPhoto(url) {
  const sh = openSheet(_t`${sheetHead(_t('Чек'))}<div class="sb" style="align-items:center"><img src="${url}" alt="Фото чека" style="max-width:100%;border-radius:10px"></div>`, { full: true });
  bindClose(sh);
}
async function editExpense(id, preset = {}) {
  const M = X('money'); const old = id ? M.list.find(x => x.id === id) : null; if (id && !old) return;
  const x = old ? { ...old } : { id: uid(), date: todayS(), amount: 0, cat: preset.cat || 'food', note: preset.note || '', photo: '', created: now() };
  const file = preset.file || null;
  let touched = { amount: !!old, date: !!old, cat: !!old || !!preset.cat }, url = old ? await photoURL(old.photo) : file ? URL.createObjectURL(file) : '';
  const catChips = () => finCats().map(c => `<button type="button" class="chip${x.cat === c.k ? ' on' : ''}" data-ecat="${c.k}"><i class="dot" style="background:${c.c}"></i>${esc(c.name)}</button>`).join('');
  const sh = openSheet(_t`${sheetHead(old ? _t('Витрата') : file ? _t('Новий чек') : _t('Нова витрата'))}<div class="sb">
    ${url ? _t`<button class="rcimg" data-eimg><img src="${url}" alt="Фото чека"></button>` : ''}
    ${file ? _t('<div class="rcst" id="rcSt"><div class="phspin"></div><span>Читаю чек…</span></div>') : ''}
    <div class="two"><label class="fld"><span>Сума, ₴</span><input class="in" id="eAmt" type="number" inputmode="decimal" step="0.01" min="0" value="${x.amount || ''}" placeholder="0" ${file ? '' : 'autofocus'}></label>
    <label class="fld"><span>Дата</span><input class="in" id="eDate" type="date" value="${esc(x.date)}"></label></div>
    <div class="fld"><span>Категорія</span><div class="chips" style="flex-wrap:wrap;padding:0" id="eCats">${catChips()}</div></div>
    <label class="fld"><span>Нотатка</span><input class="in" id="eNote" value="${esc(x.note)}" placeholder="Магазин або що купив"></label>
    ${!url ? _t`<label class="chip" style="align-self:flex-start">${ICON.cam}Додати фото чека<input type="file" accept="image/*" hidden id="eFile"></label>` : ''}
  </div><div class="btns">${old ? _t('<button class="btn del" data-edel>Видалити</button>') : ''}<button class="btn pri" data-esave>Зберегти</button></div>`,
    { onClose: () => { alive = false; if (url) setTimeout(() => URL.revokeObjectURL(url), 1000); } });
  let alive = true, newFile = file;
  bindClose(sh);
  const $e = q => sh.querySelector(q);
  $e('#eAmt').oninput = () => touched.amount = true; $e('#eDate').onchange = () => touched.date = true;
  $e('#eCats').onclick = e => { const b = e.target.closest('[data-ecat]'); if (!b) return; x.cat = b.dataset.ecat; touched.cat = true; $e('#eCats').querySelectorAll('.chip').forEach(c => c.classList.toggle('on', c === b)); };
  const img = $e('[data-eimg]'); if (img) img.onclick = () => showPhoto(url);
  const fi = $e('#eFile'); if (fi) fi.onchange = () => { const f = fi.files[0]; if (!f) return; closeSheet(); editExpense(id, { file: f, keep: { ...x, amount: +$e('#eAmt').value || 0, date: $e('#eDate').value, note: $e('#eNote').value } }); };
  if (preset.keep) { Object.assign(x, preset.keep); $e('#eAmt').value = x.amount || ''; $e('#eDate').value = x.date; $e('#eNote').value = x.note; touched = { amount: !!x.amount, date: true, cat: true }; $e('#eCats').innerHTML = catChips(); }
  $e('[data-esave]').onclick = async () => {
    const amt = Math.round((parseFloat(String($e('#eAmt').value).replace(',', '.')) || 0) * 100) / 100;
    if (!(amt > 0)) { toast(_t('Вкажи суму')); $e('#eAmt').focus(); return; }
    const btn = $e('[data-esave]'); btn.disabled = true;
    try {
      if (newFile) { const pid = await storePhoto(newFile); if (x.photo && x.photo !== pid) await dbDel('photos', x.photo); x.photo = pid; }
    } catch (e) { toast(_t('Фото не вдалося зберегти: ') + (e.message || e)); }
    Object.assign(x, { amount: amt, date: $e('#eDate').value || todayS(), note: $e('#eNote').value.trim(), updated: now() });
    const i = M.list.findIndex(z => z.id === x.id); if (i >= 0) M.list[i] = x; else M.list.push(x);
    await saveX('money'); closeSheet(); render(); toast(old ? _t('Збережено') : _t('Витрату записано: ') + money(amt));
  };
  const del = $e('[data-edel]');
  if (del) del.onclick = async () => {
    if (!await confirmBox(_t('Видалити цю витрату') + (old.photo ? _t(' разом із фото чека') : '') + '?', _t('Видалити'))) return;
    if (old.photo) await dbDel('photos', old.photo);
    M.list = M.list.filter(z => z.id !== old.id); await saveX('money'); closeSheet(); render(); toast(_t('Видалено'));
  };
  if (file) {
    const st = t => { const e = $e('#rcSt span'); if (e) e.textContent = t; };
    try {
      const r = await readReceipt(file, st);
      if (!alive) return;
      const got = [];
      if (r.amount && !touched.amount) { $e('#eAmt').value = r.amount; got.push(_t('суму')); }
      if (r.date && !touched.date) { $e('#eDate').value = r.date; got.push(_t('дату')); }
      if (r.cat && !touched.cat && finCats().some(c => c.k === r.cat)) { x.cat = r.cat; $e('#eCats').innerHTML = catChips(); got.push(_t('категорію')); }
      if (r.store && !$e('#eNote').value) $e('#eNote').value = r.store;
      const box = $e('#rcSt'); if (box) box.innerHTML = got.length ? _t`<span>Прочитав ${got.join(', ')}. Перевір і збережи.</span>` : _t('<span>Не вдалося прочитати суму. Введи її вручну, фото чека збережеться.</span>');
    } catch (e) {
      const box = $e('#rcSt'); if (box && alive) box.innerHTML = _t`<span>Розпізнати не вийшло (${esc(e.message || e)}). Введи суму вручну, фото збережеться.</span>`;
    }
  }
}

function finCatsSheet() {
  const M = X('money'); M.cats = M.cats || [];
  const draw = () => _t`${sheetHead(_t('Категорії витрат'))}<div class="sb">
    <div class="list">${BASE_CATS.map(c => _t`<div class="row"><i class="dot" style="background:${c.c};width:14px;height:14px"></i><span class="main"><span class="t">${esc(c.name)}</span></span><small class="qhint">основна</small></div>`).join('')}
    ${M.cats.map(c => _t`<div class="row"><i class="dot" style="background:${c.c};width:14px;height:14px"></i><span class="main"><span class="t">${esc(c.name)}</span></span><button class="ib" data-catdel="${esc(c.k)}" aria-label="Видалити">${ICON.x}</button></div>`).join('')}</div>
    <form class="list" id="catAdd" style="padding:10px;display:grid;gap:8px"><input class="in" name="name" placeholder="Нова категорія: діти, одяг, подарунки…" required maxlength="30"><button class="btn pri">Додати категорію</button></form>
  </div>`;
  const sh = openSheet(draw());
  const bind = () => {
    bindClose(sh);
    sh.querySelector('#catAdd').onsubmit = async e => {
      e.preventDefault(); const name = new FormData(e.target).get('name').trim(); if (!name) return;
      if (finCats().some(c => c.name.toLowerCase() === name.toLowerCase())) { toast(_t('Така категорія вже є')); return; }
      M.cats.push({ k: 'c' + uid(), name, c: CAT_COLORS[M.cats.length % CAT_COLORS.length] }); await saveX('money'); sh.innerHTML = draw(); bind(); render();
    };
    sh.querySelectorAll('[data-catdel]').forEach(b => b.onclick = async () => {
      const k = b.dataset.catdel, n = M.list.filter(x => x.cat === k).length;
      if (!await confirmBox(_t`Видалити категорію?${n ? _t` Витрати (${n}) перейдуть в «Інше».` : ''}`, _t('Видалити'))) return;
      M.cats = M.cats.filter(c => c.k !== k); M.list.forEach(x => { if (x.cat === k) x.cat = 'other'; }); await saveX('money'); sh.innerHTML = draw(); bind(); render();
    });
  };
  bind();
}
async function finCsv() {
  const r = finRange(), q = s => '"' + String(s ?? '').replace(/"/g, '""') + '"';
  const L = allExpenses().filter(x => x.date >= r.from && x.date <= r.to).sort((a, b) => a.date.localeCompare(b.date));
  if (!L.length) { toast(_t('За цей період витрат немає')); return; }
  const csv = '﻿' + [_t('Дата;Категорія;Сума;Нотатка;Фото чека'), ...L.map(x => [x.date, q(catOf(x.cat).name), String(x.amount).replace('.', ','), q(x.note), x.photo ? _t('так') : ''].join(';'))].join('\r\n');
  const name = `vytraty-${r.from}_${r.to}.csv`;
  const file = new File([csv], name, { type: 'text/csv' });
  if (navigator.canShare && navigator.canShare({ files: [file] }) && /iPhone|iPad|Android/i.test(navigator.userAgent)) { try { await navigator.share({ files: [file], title: name }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
  toast(_t('Таблицю збережено'));
}

/* ---------- wave 2: travel planner (ribbon «Подорожі») ----------
   extra.trips = { list: [trip], scratched: [ISO2] }; trip photos live in the IDB 'photos' store (exported with the backup).
   The scratch map uses vendor/world.js (simplified Natural Earth borders), loaded only when needed and precached by the SW. */
BK.trips = { name: _t('Подорожі'), hint: _t('майбутні, зараз і де вже був'), c: '#2e6b8a' };
BK.mood = { name: _t('Настрій'), hint: _t('настрій дня, добрі справи, вдячність'), c: '#b8652a' };
ui.tripTab = ''; ui.mapV = 'world'; ui.moodM = '';
const XT = () => { const T = S.extra.trips = S.extra.trips || {}; T.list = T.list || []; T.scratched = T.scratched || []; return T; };
const XM = () => { const M = S.extra.mood = S.extra.mood || {}; M.days = M.days || {}; return M; };
const saveE = async k => { await dbPut('extra', { id: k, data: S.extra[k] }); };
let RNAMES = null; try { RNAMES = new Intl.DisplayNames([LANG], { type: 'region' }); } catch (e) {}
const ccName = c => { if (!c) return ''; if (c === 'XK') return _t('Косово'); try { return RNAMES ? RNAMES.of(c) : c; } catch (e) { return c; } };
const flag = c => /^[A-Z]{2}$/.test(c || '') ? String.fromCodePoint(...[...c].map(ch => 127397 + ch.charCodeAt(0))) : '';
const GEO = { rings: null };
async function world() {
  if (GEO.rings) return GEO.rings;
  if (!self.WORLD) await loadScript('vendor/world.js');
  const R = {};
  for (const [k, s] of Object.entries(self.WORLD)) R[k] = s.split('|').map(g => { let x = 0, y = 0; return g.split(' ').map(p => { const i = p.indexOf(','); x += +p.slice(0, i); y += +p.slice(i + 1); return [x, y]; }); });
  return GEO.rings = R;
}
function inRing(x, y, r) { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; }
async function countryAt(lat, lon) {
  const R = await world(); const x = lon * 10, y = lat * 10;
  for (const [k, rs] of Object.entries(R)) if (rs.some(r => inRing(x, y, r))) return k;
  let best = '', bd = 15 * 15; // small countries vanish when simplified: take the nearest border within ~1.5°
  for (const [k, rs] of Object.entries(R)) for (const r of rs) for (const [px, py] of r) { const d = (px - x) ** 2 + (py - y) ** 2; if (d < bd) { bd = d; best = k; } }
  return best;
}
function parseCoords(a, b) {
  const s = String(a || '').trim();
  const m = s.match(/(-?\d{1,2}(?:\.\d+)?)\s*[,; ]\s*(-?\d{1,3}(?:\.\d+)?)/);
  if (m && !String(b || '').trim()) return [+m[1], +m[2]];
  const n = v => { const x = parseFloat(String(v || '').trim().replace(',', '.')); return isFinite(x) ? x : NaN; };
  return [n(a), n(b)];
}
const okCoords = (la, lo) => isFinite(la) && isFinite(lo) && Math.abs(la) <= 90 && Math.abs(lo) <= 180 && !(la === 0 && lo === 0);
const dayDiff = (a, b) => Math.round((parseD(b) - parseD(a)) / 864e5);
function tripSt(t, d = todayS()) { if (t.been) return 'past'; if (!t.from) return 'next'; const end = t.to || t.from; return end < d ? 'past' : t.from <= d ? 'now' : 'next'; }
function tripDates(t) {
  if (!t.from) return '';
  const a = parseD(t.from), b = t.to && t.to !== t.from ? parseD(t.to) : null, cy = new Date().getFullYear();
  const y = x => x.getFullYear() !== cy ? ' ' + x.getFullYear() : '';
  if (!b) return `${dayMon(a)}${y(a)}`;
  if (a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear()) return `${a.getDate()}–${dayMon(b)}${y(b)}`;
  return `${dayMon(a)}${a.getFullYear() !== b.getFullYear() ? ' ' + a.getFullYear() : ''} – ${dayMon(b)}${y(b)}`;
}
function tripWhen(t) {
  const d = todayS(), st = tripSt(t, d);
  if (!t.from) return st === 'past' ? _t('уже відбулась') : _t('дати ще не вибрані');
  if (st === 'now') { const n = dayDiff(t.from, d) + 1, all = dayDiff(t.from, t.to || t.from) + 1; return all > 1 ? _t`день ${n} з ${all}` : _t('сьогодні'); }
  if (st === 'next') { const n = dayDiff(d, t.from); return n === 1 ? _t('завтра') : n < 60 ? _t`через ${n} дн.` : n < 365 ? _t`через ${Math.round(n / 30)} міс.` : _t`через ${Math.round(n / 365)} р.`; }
  const n = dayDiff(t.to || t.from, d); return n < 1 ? _t('щойно') : n < 45 ? _t`${n} дн. тому` : n < 365 ? _t`${Math.round(n / 30)} міс. тому` : _t`${Math.floor(n / 365)} р. тому`;
}
const tripName = t => t.title || t.place || ccName(t.cc) || _t('Подорож');
const starsH = (n, attr) => `<span class="stars">${[1, 2, 3, 4, 5].map(i => attr ? _t`<button type="button" class="st${i <= n ? ' on' : ''}" ${attr}="${i}" aria-label="${i} з 5">${IC.star}</button>` : `<i class="st${i <= n ? ' on' : ''}">${IC.star}</i>`).join('')}</span>`;
const phUrls = new Map();
async function phUrl(id) { if (!phUrls.has(id)) phUrls.set(id, await photoURL(id)); return phUrls.get(id); }
function fillThumbs(root = document) { root.querySelectorAll('img[data-ph]:not([src])').forEach(async im => { const u = await phUrl(im.dataset.ph); if (u) im.src = u; else im.replaceWith(Object.assign(document.createElement('span'), { className: im.className + ' tflag', textContent: '🧭' })); }); }
function tripRow(t) {
  const st = tripSt(t), P = t.pack || [], done = P.filter(x => x.done).length;
  const where = [t.place, ccName(t.cc)].filter(Boolean).join(', ');
  return `<button class="row trow" data-trip="${esc(t.id)}">${t.photos && t.photos.length ? `<img class="tthumb" data-ph="${esc(t.photos[0])}" alt="">` : `<span class="tthumb tflag">${flag(t.cc) || '🧭'}</span>`}
    <span class="main"><span class="t" data-ink="${esc(t.id)}">${esc(tripName(t))}</span>
    <span class="s">${where && where !== tripName(t) ? `<span>${esc(where)}</span>` : ''}${t.from ? `<span>${esc(tripDates(t))}</span>` : ''}<span${st === 'now' ? ' class="over"' : ''}>${esc(tripWhen(t))}</span>${P.length && st !== 'past' ? _t`<span>готово ${done}/${P.length}</span>` : ''}${t.stars ? starsH(t.stars) : ''}</span></span></button>`;
}
function tripGroups() {
  const d = todayS(), by = { next: [], now: [], past: [] };
  XT().list.forEach(t => by[tripSt(t, d)].push(t));
  by.next.sort((a, b) => (a.from || '9999').localeCompare(b.from || '9999') || (a.created || '').localeCompare(b.created || ''));
  by.now.sort((a, b) => a.from.localeCompare(b.from));
  by.past.sort((a, b) => (b.to || b.from || '').localeCompare(a.to || a.from || ''));
  return by;
}
function visitedSets() {
  const by = tripGroups(), V = new Set(XT().scratched), P = new Set();
  [...by.past, ...by.now].forEach(t => t.cc && V.add(t.cc));
  by.next.forEach(t => t.cc && !V.has(t.cc) && P.add(t.cc));
  return { V, P, by };
}
function vTrips() {
  const by = tripGroups();
  const tab = ui.tripTab || (by.now.length ? 'now' : 'next');
  const tabs = [['next', _t('Майбутні'), by.next.length], ['now', _t('Зараз'), by.now.length], ['past', _t('Були'), by.past.length], ['map', _t('Мапа'), '']];
  let h = bkStrip('trips') + `<div class="seg tseg">${tabs.map(([k, n, c]) => `<button class="${tab === k ? 'on' : ''}" data-ttab="${k}">${n}${c ? ` <small>${c}</small>` : ''}</button>`).join('')}</div>`;
  if (tab === 'map') return h + mapPage();
  const empty = { next: _t('Тут живуть плани й мрії про поїздки. Додай першу подорож: навіть без дат.'), now: _t('Зараз ти вдома. Коли настануть дати подорожі, вона сама переїде сюди.'), past: _t('Тут збиратимуться спогади: враження, зірочки, фото й координати.') }[tab];
  h += _t`<button class="btn" data-tripnew style="width:100%;margin-bottom:10px">+ Нова подорож</button>` + listOr(by[tab].map(tripRow), empty);
  if (tab === 'past' && by.past.length) {
    const { V } = visitedSets(); const cities = new Set(by.past.map(t => (t.place || '').trim().toLowerCase()).filter(Boolean));
    h += _t`<p class="qhint" style="margin:10px 0 0">Відкрито країн: ${V.size}, міст і місць: ${cities.size}. Усе видно на вкладці «Мапа».</p>`;
  }
  return h;
}

/* scratch map */
const MAPV = { world: [-1800, -840, 3600, 1420], europe: [-110, -720, 560, 390], ukraine: [215, -530, 200, 100] };
function mapPage() {
  const { V, P, by } = visitedSets();
  const places = [...new Map([...by.past, ...by.now].filter(t => t.place).map(t => [t.place.trim().toLowerCase(), t])).values()];
  const pct = Math.round(V.size / 195 * 1000) / 10;
  const tile = (c, cls) => `<button class="ctile ${cls}" data-cctile="${c}"><span>${flag(c)}</span>${esc(ccName(c))}</button>`;
  return _t`<div class="fsum" style="margin-bottom:10px"><div><span class="qhint">Країн</span><b>${V.size}</b></div><div><span class="qhint">Місць</span><b>${places.length}</b></div><div><span class="qhint">Світу</span><b>${String(pct).replace('.', ',')}%</b></div></div>
    <div class="chips">${[['world', _t('Світ')], ['europe', _t('Європа')], ['ukraine', _t('Україна')]].map(([k, n]) => `<button class="chip${ui.mapV === k ? ' on' : ''}" data-mapv="${k}">${n}</button>`).join('')}</div>
    <div class="smap" id="smap"><div class="phwait" style="padding:30px"><div class="phspin"></div>Розгортаю мапу…</div></div>
    <p class="qhint" style="margin:8px 0 0">Країни з минулих подорожей стираються самі. Торкнись країни, щоб стерти її вручну або повернути позолоту.</p>
    <h2>Стерті країни · ${V.size}</h2>${V.size ? `<div class="ctiles">${[...V].sort((a, b) => ccName(a).localeCompare(ccName(b), LANG)).map(c => tile(c, 'on')).join('')}</div>` : _t('<div class="list"><div class="empty">Поки жодної. Перша подорож чи дотик до мапи зітре позолоту.</div></div>')}
    ${P.size ? _t`<h2>Попереду · ${P.size}</h2><div class="ctiles">${[...P].map(c => tile(c, 'plan')).join('')}</div>` : ''}
    ${places.length ? _t`<h2>Міста й місця · ${places.length}</h2><div class="chips" style="flex-wrap:wrap">${places.map(t => `<button class="chip" data-trip="${esc(t.id)}">${flag(t.cc)} ${esc(t.place)}</button>`).join('')}</div>` : ''}`;
}
async function drawMap() {
  const box = document.getElementById('smap'); if (!box) return;
  let R; try { R = await world(); } catch (e) { box.innerHTML = _t('<div class="empty">Мапа ще не завантажилась. Відкрий застосунок з інтернетом один раз, і далі вона працюватиме офлайн.</div>'); return; }
  if (!box.isConnected) return;
  const { V, P, by } = visitedSets(); const vb = MAPV[ui.mapV] || MAPV.world; const k = vb[2] / 3600;
  const paths = Object.entries(R).map(([c, rs]) => `<path data-cc="${c}" class="${V.has(c) ? 'cv' : P.has(c) ? 'cp' : 'cf'}" style="--h:${hue(c)}" d="${rs.map(r => 'M' + r.map(([x, y]) => x + ' ' + -y).join('L') + 'Z').join('')}"><title>${esc(ccName(c))}</title></path>`).join('');
  const pts = [...by.past, ...by.now, ...by.next].filter(t => okCoords(+t.lat, +t.lon)).map(t => { const p = tripSt(t) === 'next'; return `<circle class="tpt${p ? ' p' : ''}" data-trip="${esc(t.id)}" cx="${(+t.lon * 10).toFixed(1)}" cy="${(-t.lat * 10).toFixed(1)}" r="${(Math.max(4, 18 * k)).toFixed(1)}"><title>${esc(tripName(t))}</title></circle>`; }).join('');
  box.innerHTML = _t`<svg viewBox="${vb.join(' ')}" role="img" aria-label="Скретч-мапа відвіданих країн" style="--sw:${(1.4 * k + .25).toFixed(2)}"><defs><linearGradient id="foil" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#cdb88a"/><stop offset=".45" stop-color="#ecdcae"/><stop offset=".55" stop-color="#c3a76f"/><stop offset="1" stop-color="#d9c493"/></linearGradient>
    <pattern id="hatch" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(45) scale(${(k * 1.6 + .3).toFixed(2)})"><rect width="12" height="12" fill="url(#foil)"/><path d="M0 0v12" stroke="#2e6b8a" stroke-width="4" opacity=".45"/></pattern></defs>
    <rect x="${vb[0]}" y="${vb[1]}" width="${vb[2]}" height="${vb[3]}" class="sea"/>${paths}${pts}</svg>`;
}
async function scratchToggle(c, el) {
  const T = XT(); const { by } = visitedSets();
  const fromTrip = [...by.past, ...by.now].find(t => t.cc === c);
  if (fromTrip) { toast(_t`${ccName(c)}: тут була подорож «${tripName(fromTrip)}»`); return; }
  const i = T.scratched.indexOf(c);
  if (i >= 0) T.scratched.splice(i, 1); else { T.scratched.push(c); buzz(15); }
  await saveE('trips');
  toast(i >= 0 ? _t`${ccName(c)}: позолоту повернуто` : _t`Стерто: ${flag(c)} ${ccName(c)}`);
  if (el && i < 0 && !calm()) { el.setAttribute('class', 'cv scratch'); setTimeout(render, 900); } else render();
}

/* trip editor */
const PACK_DEF = [_t('Паспорт і документи'), _t('Гроші й картки'), _t('Телефон і зарядка'), _t('Павербанк'), _t('Аптечка й ліки'), _t('Зубна щітка й паста'), _t('Одяг за погодою'), _t('Зручне взуття'), _t('Дощовик або парасоля'), _t('Окуляри від сонця'), _t('Навушники'), _t('Страховка')];
const TODO_DEF = [_t('Купити квитки'), _t('Забронювати житло'), _t('Перевірити документи'), _t('Обміняти гроші'), _t('Домовитися, хто догляне дім')];
function photoViewer(id, url, onDel, onCover) {
  const sh = openSheet(_t`${sheetHead(_t('Фото'))}<div class="sb" style="align-items:center"><img src="${url}" alt="Фото з подорожі" style="max-width:100%;border-radius:10px"></div>
    <div class="btns"><button class="btn" data-pdel style="color:var(--acc)">Прибрати</button>${onCover ? _t('<button class="btn" data-pcover>Зробити обкладинкою</button>') : ''}</div>`, { full: true });
  bindClose(sh);
  sh.querySelector('[data-pdel]').onclick = () => { closeSheet(); onDel(); };
  const cv = sh.querySelector('[data-pcover]'); if (cv) cv.onclick = () => { closeSheet(); onCover(); };
}
async function editTrip(id, preset = {}) {
  const T = XT(); const old = id ? T.list.find(x => x.id === id) : null; if (id && !old) return;
  const t = old ? JSON.parse(JSON.stringify(old)) : { id: uid(), title: '', place: '', cc: '', from: '', to: '', notes: '', stars: 0, photos: [], lat: '', lon: '', pack: [], been: false, created: now(), ...preset };
  t.pack = t.pack || []; t.photos = t.photos || [];
  let codes = []; try { await world(); codes = Object.keys(self.WORLD); } catch (e) {}
  if (t.cc && !codes.includes(t.cc)) codes.push(t.cc);
  codes.sort((a, b) => ccName(a).localeCompare(ccName(b), LANG));
  const added = [], dropped = []; let saved = false, stop = () => {}, autoCc = !t.cc;
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const sh = openSheet(_t`${sheetHead(old ? tripName(t) : _t('Нова подорож'))}<div class="sb">
    <label class="fld"><span>Назва</span><input class="in" id="tt" value="${esc(t.title)}" placeholder="Карпати з друзями, Відень на вихідні…"></label>
    <div class="two"><label class="fld"><span>Місто чи місце</span><input class="in" id="tpl" value="${esc(t.place)}" placeholder="Львів"></label>
      <label class="fld"><span>Країна</span><select class="in" id="tcc"><option value="">не вибрано</option>${codes.map(c => `<option value="${c}"${c === t.cc ? ' selected' : ''}>${flag(c)} ${esc(ccName(c))}</option>`).join('')}</select></label></div>
    <div class="two"><label class="fld"><span>Від</span><input class="in" id="tfr" type="date" value="${esc(t.from)}"></label><label class="fld"><span>До</span><input class="in" id="tto" type="date" value="${esc(t.to)}"></label></div>
    <label class="row" style="min-height:40px;padding:0;border:0"><input type="checkbox" id="tbeen" ${t.been ? 'checked' : ''} style="width:22px;height:22px"><span class="main">Уже була (без точних дат)</span></label>
    <div class="fld"><span>Координати</span><div class="two"><input class="in" id="tla" inputmode="decimal" value="${esc(t.lat)}" placeholder="Широта: 48.6208"><input class="in" id="tlo" inputmode="decimal" value="${esc(t.lon)}" placeholder="Довгота: 22.2879"></div>
      <div class="two" style="margin-top:6px"><button type="button" class="btn" data-tgeo>📍 Моя позиція</button><a class="btn" id="tmap" target="_blank" rel="noopener">🗺 На мапі</a></div><span class="qhint" id="tgst" style="margin:2px 0 0">Можна вставити й посилання з Google Maps чи «48.62, 22.29» в одне поле.</span></div>
    <div class="fld"><span>Оцінка</span><div id="tstars">${starsH(t.stars, 'data-tstar')}</div></div>
    <div class="fld"><span>Враження</span><div class="rec" style="padding:2px 0;flex-direction:row;gap:12px;justify-content:flex-start"><button type="button" class="recbtn" id="tmic" aria-label="Диктувати" style="width:48px;height:48px;flex:none">${ICON.mic}</button><span id="tst" style="color:var(--mute);font-size:14px">${SR ? _t('Пиши або розкажи голосом') : _t('Пиши, перо все запамʼятає')}</span></div>
      <textarea class="in inkfield" id="tno" rows="5" placeholder="Що запамʼяталось: люди, смаки, краєвиди…">${esc(t.notes)}</textarea></div>
    <div class="fld"><span>Фото</span><div class="tphs" id="tphs"></div></div>
    <div class="fld"><span>Перед поїздкою зробити</span><div class="list" id="pk-todo"></div><form class="pkadd" data-pkind="todo"><input class="in" placeholder="Купити квитки, забронювати…"><button class="btn">+</button></form></div>
    <div class="fld"><span>Взяти з собою</span><div class="list" id="pk-pack"></div><form class="pkadd" data-pkind="pack"><input class="in" placeholder="Що покласти в рюкзак (можна через кому)"><button class="btn">+</button></form>
      <div class="two"><button type="button" class="btn" data-pkdef>Типовий список</button><button type="button" class="btn" data-pkshare>${IC.share.replace('<svg', '<svg width="18" height="18" style="vertical-align:-3px;margin-right:4px"')}Поділитися</button></div></div>
    ${old ? _t('<button type="button" class="btn" data-tdel style="color:var(--acc)">Видалити подорож</button>') : ''}
  </div><div class="btns"><button class="btn" data-close>Скасувати</button><button class="btn pri" data-tsave>Зберегти</button></div>`,
  { full: true, sticky: true, noFocus: true, onClose: () => { stop(); if (!saved) added.forEach(p => dbDel('photos', p)); } });
  bindClose(sh);
  const q = s => sh.querySelector(s), la = q('#tla'), lo = q('#tlo'), cc = q('#tcc'), gst = q('#tgst');
  stop = dictate(q('#tmic'), q('#tno'), q('#tst'));
  const updMap = () => {
    const [a, b] = parseCoords(la.value, lo.value); const m = q('#tmap');
    const qy = okCoords(a, b) ? `${a},${b}` : [q('#tpl').value.trim(), cc.value ? ccName(cc.value) : ''].filter(Boolean).join(', ');
    if (qy) { m.href = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(qy); m.style.opacity = ''; } else { m.removeAttribute('href'); m.style.opacity = '.5'; }
  };
  const coordsIn = async () => {
    const [a, b] = parseCoords(la.value, lo.value);
    if (okCoords(a, b)) { if (!lo.value.trim()) { la.value = a; lo.value = b; } if (autoCc || !cc.value) { try { const c = await countryAt(a, b); if (c) { cc.value = c; autoCc = true; gst.textContent = _t`Це ${flag(c)} ${ccName(c)}`; } } catch (e) {} } }
    updMap();
  };
  la.addEventListener('change', coordsIn); lo.addEventListener('change', coordsIn); la.addEventListener('paste', () => setTimeout(coordsIn, 0));
  q('#tpl').addEventListener('input', updMap); cc.onchange = () => { autoCc = false; updMap(); };
  updMap();
  q('[data-tgeo]').onclick = () => {
    if (!navigator.geolocation) { gst.textContent = _t('Цей пристрій не дає визначити позицію. Введи координати вручну.'); return; }
    gst.textContent = _t('Шукаю тебе на мапі…');
    navigator.geolocation.getCurrentPosition(async p => { la.value = p.coords.latitude.toFixed(5); lo.value = p.coords.longitude.toFixed(5); inkFlash(la); inkFlash(lo); const acc = Math.round(p.coords.accuracy); await coordsIn(); gst.textContent = (gst.textContent.startsWith(_t('Це ')) ? gst.textContent + '. ' : '') + _t`Точність близько ${acc > 999 ? (acc / 1000).toFixed(1) + _t(' км') : acc + _t(' м')}.`; },
      e => { gst.textContent = e.code === 1 ? _t('Немає дозволу на геолокацію. Дозволь його в налаштуваннях браузера або введи координати вручну.') : _t('Не вдалося визначити позицію. Вийди ближче до неба або введи координати вручну.'); },
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 60000 });
  };
  sh.addEventListener('click', e => { const b = e.target.closest('[data-tstar]'); if (!b) return; const n = +b.dataset.tstar; t.stars = t.stars === n ? 0 : n; q('#tstars').innerHTML = starsH(t.stars, 'data-tstar'); });
  const drawPhotos = async () => {
    const box = q('#tphs');
    box.innerHTML = t.photos.map(p => _t`<button type="button" class="tph" data-tph="${esc(p)}"><img data-ph="${esc(p)}" alt="Фото"></button>`).join('') + _t`<label class="tph add">${ICON.cam}<span>Додати</span><input type="file" accept="image/*" multiple hidden id="tphin"></label>`;
    fillThumbs(box);
    q('#tphin').onchange = async ev => {
      const files = [...ev.target.files]; if (!files.length) return; gst.textContent = gst.textContent;
      for (const f of files) { try { const pid = await storePhoto(f); added.push(pid); t.photos.push(pid); } catch (er) { toast(_t('Не вдалося прочитати фото')); } }
      drawPhotos();
    };
    box.querySelectorAll('[data-tph]').forEach(b => b.onclick = async () => {
      const pid = b.dataset.tph; const url = await phUrl(pid); if (!url) return;
      photoViewer(pid, url, () => { t.photos = t.photos.filter(x => x !== pid); dropped.push(pid); drawPhotos(); }, t.photos[0] !== pid ? () => { t.photos = [pid, ...t.photos.filter(x => x !== pid)]; drawPhotos(); } : null);
    });
  };
  drawPhotos();
  const drawPack = () => ['todo', 'pack'].forEach(kind => {
    const L = t.pack.filter(x => (x.kind || 'pack') === kind);
    q('#pk-' + kind).innerHTML = L.length ? L.map(x => _t`<div class="row pk${x.done ? ' done' : ''}"><button type="button" class="chk" data-pk="${esc(x.id)}" aria-label="${x.done ? _t('Повернути') : _t('Готово')}"><i></i></button><span class="main"><span class="t">${esc(x.t)}</span></span><button type="button" class="ib" data-pkdel="${esc(x.id)}" aria-label="Видалити">${ICON.x}</button></div>`).join('') : `<div class="empty" style="padding:10px 12px">${kind === 'todo' ? _t('Справ перед дорогою ще немає.') : _t('Список речей порожній.')}</div>`;
  });
  drawPack();
  sh.addEventListener('click', e => {
    const c = e.target.closest('[data-pk]'), dl = e.target.closest('[data-pkdel]');
    if (c) { const x = t.pack.find(p => p.id === c.dataset.pk); if (x) { x.done = !x.done; drawPack(); if (x.done) { const r = q(`[data-pk="${CSS.escape(x.id)}"]`)?.closest('.row'); if (r && !calm()) r.classList.add('inkstrike'); } } }
    if (dl) { t.pack = t.pack.filter(p => p.id !== dl.dataset.pkdel); drawPack(); }
  });
  sh.querySelectorAll('.pkadd').forEach(f => f.onsubmit = e => {
    e.preventDefault(); const inp = f.querySelector('input'); const items = inp.value.split(/[,\n]/).map(s => s.trim()).filter(Boolean); if (!items.length) return;
    items.forEach(s => t.pack.push({ id: uid(), t: s, done: false, kind: f.dataset.pkind })); inp.value = ''; drawPack();
    const box = q('#pk-' + f.dataset.pkind); const last = box.lastElementChild?.querySelector('.t'); if (last && !calm()) { last.style.setProperty('--dur', '.7s'); last.classList.add('inkwrite'); }
  });
  q('[data-pkdef]').onclick = () => {
    const have = new Set(t.pack.map(x => x.t.toLowerCase())); let n = 0;
    TODO_DEF.forEach(s => { if (!have.has(s.toLowerCase())) { t.pack.push({ id: uid(), t: s, done: false, kind: 'todo' }); n++; } });
    PACK_DEF.forEach(s => { if (!have.has(s.toLowerCase())) { t.pack.push({ id: uid(), t: s, done: false, kind: 'pack' }); n++; } });
    drawPack(); toast(n ? _t`Додано пунктів: ${n}` : _t('Типовий список уже є'));
  };
  q('[data-pkshare]').onclick = () => { const L = t.pack.filter(x => !x.done); shareList({ kind: 'shopping', title: _t('В дорогу: ') + (q('#tt').value.trim() || q('#tpl').value.trim() || _t('подорож')), items: L.map(x => ({ title: x.t })) }); };
  const collect = () => {
    t.title = q('#tt').value.trim(); t.place = q('#tpl').value.trim(); t.cc = cc.value;
    let a = q('#tfr').value, b = q('#tto').value; if (!a && b) { a = b; b = ''; } if (a && b && b < a) [a, b] = [b, a]; t.from = a; t.to = b === a ? '' : b;
    t.been = q('#tbeen').checked; t.notes = q('#tno').value.trim();
    const [la2, lo2] = parseCoords(la.value, lo.value); if (okCoords(la2, lo2)) { t.lat = String(+la2.toFixed(6)); t.lon = String(+lo2.toFixed(6)); } else { t.lat = ''; t.lon = ''; }
    t.updated = now();
  };
  q('[data-tsave]').onclick = async () => {
    await inkQueue; collect();
    if (!t.title && !t.place && !t.cc) { toast(_t('Назви подорож або вибери, куди')); return; }
    const L = XT().list; const i = L.findIndex(x => x.id === t.id); if (i >= 0) L[i] = t; else L.push(t);
    await saveE('trips'); saved = true; for (const p of dropped) { await dbDel('photos', p); phUrls.delete(p); }
    closeSheet(); ui.tripTab = tripSt(t); if (ui.view === 'book' && ui.book === 'trips') render(); else render(); toast(_t('Збережено'));
  };
  const del = q('[data-tdel]'); if (del) del.onclick = async () => {
    if (!await confirmBox(_t`Видалити подорож «${tripName(old)}» разом із фото?`, _t('Видалити'))) return;
    XT().list = XT().list.filter(x => x.id !== old.id); await saveE('trips');
    for (const p of new Set([...old.photos || [], ...t.photos])) { await dbDel('photos', p); phUrls.delete(p); }
    saved = true; closeSheet(); render(); toast(_t('Видалено'));
  };
}
function tripsToday() {
  const d = todayS();
  const L = XT().list.filter(t => { const s = tripSt(t, d); return s === 'now' || (s === 'next' && t.from && dayDiff(d, t.from) <= 14); }).sort((a, b) => a.from.localeCompare(b.from));
  return L.length ? _t`<h2>Подорожі</h2>${listOr(L.map(tripRow), '')}` : '';
}

/* ---------- wave 2: mood calendar (ribbon «Настрій») ----------
   extra.mood = { days: { 'YYYY-MM-DD': { m: 1..5, good, better, thanks, at } } } */
const MOODS = [
  { v: 1, e: '😞', n: _t('важко'), c: '#56658f' },
  { v: 2, e: '😕', n: _t('так собі'), c: '#8f86ad' },
  { v: 3, e: '😐', n: _t('рівно'), c: '#bda57c' },
  { v: 4, e: '🙂', n: _t('добре'), c: '#7da35a' },
  { v: 5, e: '😄', n: _t('чудово'), c: '#d9a22b' }
];
const moodOf = v => MOODS[Math.min(5, Math.max(1, Math.round(v))) - 1];
const monthKey = d => d.slice(0, 7);
const shiftMonth = (k, n) => { const [y, m] = k.split('-').map(Number); const d = new Date(y, m - 1 + n, 1); return d.getFullYear() + '-' + pad(d.getMonth() + 1); };
const monthName = k => { const [y, m] = k.split('-').map(Number); return MONTHS[m - 1] + (y !== new Date().getFullYear() ? ' ' + y : ''); };
const EMOS = [
  ['joy', '😊', _t('радість'), '#e0a21f', 1], ['calm', '😌', _t('спокій'), '#6fa88a', 1], ['love', '🥰', _t('любов'), '#d46a8c', 1], ['proud', '😎', _t('гордість'), '#c9822b', 1],
  ['inspired', '🤩', _t('натхнення'), '#d9b23a', 1], ['hope', '🌱', _t('надія'), '#7da35a', 1], ['grateful', '🙏', _t('вдячність'), '#b9925a', 1], ['interest', '🤔', _t('цікавість'), '#4f8fa8', 1],
  ['sad', '😢', _t('сум'), '#5a73a8', 0], ['anxious', '😰', _t('тривога'), '#7b6aa8', 0], ['angry', '😠', _t('злість'), '#b8443a', 0], ['irritated', '😤', _t('роздратування'), '#c76a3a', 0],
  ['tired', '😩', _t('втома'), '#8a7f70', 0], ['apathy', '😶', _t('апатія'), '#9a9a9a', 0], ['lonely', '🥺', _t('самотність'), '#6a7f9a', 0], ['fear', '😨', _t('страх'), '#5c4f7a', 0],
  ['stress', '🤯', _t('стрес'), '#a8503a', 0], ['confused', '😵‍💫', _t('розгубленість'), '#8f86ad', 0], ['hurt', '💔', _t('образа'), '#9a4a6a', 0], ['guilt', '😔', _t('провина'), '#6b6070', 0],
  ['bored', '🥱', _t('нудьга'), '#a89a7a', 0], ['sick', '🤒', _t('нездужання'), '#7a8f5a', 0]
].map(([k, e, n, c, pos]) => ({ k, e, n, c, pos: !!pos }));
const emoOf = k => EMOS.find(x => x.k === k);
const emoChips = sel => _t`<div class="emos"><div class="qhint" style="margin:0">Приємні</div><div class="emog">${EMOS.filter(x => x.pos).map(x => emoChip(x, sel)).join('')}</div><div class="qhint" style="margin:6px 0 0">Важкі, і це нормально</div><div class="emog">${EMOS.filter(x => !x.pos).map(x => emoChip(x, sel)).join('')}</div></div>`;
const emoChip = (x, sel) => `<button type="button" class="emo${sel.includes(x.k) ? ' on' : ''}" data-emo="${x.k}" style="--mc:${x.c}">${x.e} ${x.n}</button>`;
const dayEmoji = e => e && e.m ? moodOf(e.m).e : e && e.emo && e.emo.length ? emoOf(e.emo[0])?.e || '✎' : e ? '✎' : '';
const dayColor = e => e && e.m ? moodOf(e.m).c : e && e.emo && e.emo.length ? emoOf(e.emo[0])?.c : '';
const moodPicker = (cur, attr) => `<div class="mpick">${MOODS.map(x => `<button type="button" class="${cur === x.v ? 'on' : ''}" ${attr}="${x.v}" style="--mc:${x.c}" aria-label="${x.n}"><span>${x.e}</span><small>${x.n}</small></button>`).join('')}</div>`;
function monthStats(k) {
  const D = XM().days; const days = Object.keys(D).filter(d => d.startsWith(k) && D[d].m).sort();
  const avg = days.length ? days.reduce((s, d) => s + D[d].m, 0) / days.length : 0;
  return { days, avg };
}
function moodChart(k) {
  const D = XM().days; const [y, m] = k.split('-').map(Number); const N = new Date(y, m, 0).getDate();
  const X = i => 26 + (i - 1) * (266 / (N - 1)), Y = v => 96 - (v - 1) * 21;
  let segs = [], cur = [];
  for (let i = 1; i <= N; i++) { const e = D[k + '-' + pad(i)]; if (e && e.m) cur.push([X(i), Y(e.m)]); else if (cur.length) { segs.push(cur); cur = []; } }
  if (cur.length) segs.push(cur);
  const dots = []; for (let i = 1; i <= N; i++) { const e = D[k + '-' + pad(i)]; if (e && e.m) dots.push(`<circle cx="${X(i).toFixed(1)}" cy="${Y(e.m)}" r="3.6" fill="${moodOf(e.m).c}"/>`); }
  return _t`<svg class="mchart" viewBox="0 0 300 112" role="img" aria-label="Настрій по днях місяця">${MOODS.map(x => `<line x1="24" x2="296" y1="${Y(x.v)}" y2="${Y(x.v)}" class="gl"/><text x="2" y="${Y(x.v) + 4}" font-size="11">${x.e}</text>`).join('')}
    ${segs.map(s => s.length > 1 ? `<polyline points="${s.map(p => p.map(n => n.toFixed(1)).join(',')).join(' ')}" class="ml"/>` : '').join('')}${dots.join('')}
    ${[1, 8, 15, 22, N].map(i => `<text x="${X(i)}" y="110" font-size="9" text-anchor="middle" class="ax">${i}</text>`).join('')}</svg>`;
}
function vMood() {
  const t = todayS(); const k = ui.moodM || monthKey(t); const D = XM().days; const te = D[t];
  const [y, m] = k.split('-').map(Number); const first = new Date(y, m - 1, 1); const N = new Date(y, m, 0).getDate(); const lead = (first.getDay() + 6) % 7;
  let h = bkStrip('mood');
  h += te && te.m ? _t`<div class="list mtoday"><button class="row" data-mday="${t}"><span class="mbig">${moodOf(te.m).e}</span><span class="main"><span class="s"><span>Сьогодні: ${moodOf(te.m).n}</span></span><span class="t jt" data-ink="mood-${t}">${esc(te.good || te.thanks || te.hard || te.better || (te.emo || []).map(x => emoOf(x)?.n).join(', ') || _t('Допиши, що відчуваєш і що було за день'))}</span></span></button></div>`
    : _t`<div class="list mtoday" style="padding:12px"><b class="mq">Як ти сьогодні?</b>${moodPicker(0, 'data-moodpick')}</div>`;
  h += _t`<div class="calhead" style="margin-top:14px"><button class="ib" data-moodmove="-1" aria-label="Попередній місяць">${ICON.l}</button><b style="text-align:center">${esc(monthName(k))}</b><button class="ib" data-moodmove="1" aria-label="Наступний місяць"${k >= monthKey(t) ? ' disabled style="opacity:.3"' : ''}>${ICON.r}</button></div>`;
  h += `<div class="grid mgrid">${WD.map(w => `<div class="wd">${w}</div>`).join('')}${'<span></span>'.repeat(lead)}${Array.from({ length: N }, (_, i) => {
    const d = k + '-' + pad(i + 1), e = D[d], mc = dayColor(e), fut = d > t;
    const lab = e ? [e.m ? moodOf(e.m).n : '', ...(e.emo || []).map(x => emoOf(x)?.n)].filter(Boolean).join(', ') : '';
    return `<button class="mday${mc ? ' has' : ''}${d === t ? ' today' : ''}" data-mday="${d}"${fut ? ' disabled' : ''}${mc ? ` style="--mc:${mc}"` : ''} aria-label="${i + 1}${lab ? ': ' + esc(lab) : ''}"><span>${i + 1}</span><i>${dayEmoji(e)}</i></button>`;
  }).join('')}</div>`;
  const st = monthStats(k), prev = monthStats(shiftMonth(k, -1));
  const cnt = MOODS.map(x => st.days.filter(d => D[d].m === x.v).length); const mx = Math.max(1, ...cnt);
  const elapsed = k === monthKey(t) ? +t.slice(8) : N;
  let cmp = '';
  if (st.days.length && prev.days.length) { const dlt = st.avg - prev.avg; cmp = Math.abs(dlt) < .15 ? _t('приблизно як минулого місяця') : dlt > 0 ? _t('світліше, ніж минулого місяця') : _t('важче, ніж минулого місяця'); }
  const entries = st.days.slice().reverse();
  const lst = (f, title, empty) => { const L = Object.keys(D).filter(d => d.startsWith(k) && D[d][f]).sort().reverse(); return `<details class="mdet"${f === 'good' ? ' open' : ''}><summary>${title} · ${L.length}</summary>${listOr(L.map(d => `<button class="row" data-mday="${d}"><span class="main"><span class="s"><span>${esc(fmtDate(d))}</span>${D[d].m ? `<span>${moodOf(D[d].m).e}</span>` : ''}</span><span class="t jt" data-ink="mood-${d}">${esc(D[d][f])}</span></span></button>`), empty)}</details>`; };
  h += _t`<h2>Підсумок місяця</h2><div class="list" style="padding:14px">
    ${st.days.length ? _t`<div class="msum"><span class="mbig">${moodOf(st.avg).e}</span><div><b>${moodOf(st.avg).n}</b><span class="qhint">середній настрій ${String(Math.round(st.avg * 10) / 10).replace('.', ',')} з 5 · записано ${st.days.length} з ${elapsed} дн.${cmp ? '<br>' + cmp : ''}</span></div></div>
    ${moodChart(k)}
    <div class="fbars" style="margin-top:8px">${MOODS.slice().reverse().map(x => `<div class="fbar"><div class="fl"><span>${x.e} ${x.n}</span><b>${cnt[x.v - 1]}</b></div><div class="ft"><i style="width:${cnt[x.v - 1] ? Math.max(3, cnt[x.v - 1] / mx * 100) : 0}%;background:${x.c}"></i></div></div>`).join('')}</div>`
    : _t('<div class="empty" style="padding:4px 0">Цього місяця записів ще немає. Познач настрій сьогодні, і тут зʼявиться графік.</div>')}</div>`;
  { const ec = {}; Object.keys(D).filter(d => d.startsWith(k)).forEach(d => (D[d].emo || []).forEach(x => ec[x] = (ec[x] || 0) + 1));
    const top = Object.entries(ec).filter(([x]) => emoOf(x)).sort((a, b) => b[1] - a[1]); const em = Math.max(1, ...top.map(x => x[1]));
    const pos = top.filter(([x]) => emoOf(x).pos).reduce((s, x) => s + x[1], 0), neg = top.filter(([x]) => !emoOf(x).pos).reduce((s, x) => s + x[1], 0);
    if (top.length) h += _t`<h2>Емоції місяця</h2><div class="list" style="padding:14px"><div class="ebal"><i style="flex:${pos || .001};background:var(--ok)"></i><i style="flex:${neg || .001};background:#7b6aa8"></i></div><p class="qhint" style="margin:6px 0 12px">Приємних ${pos}, важких ${neg}. Важкі дні теж частина життя: добре, що вони записані.</p>
      <div class="fbars">${top.map(([x, n]) => { const o = emoOf(x); return `<div class="fbar"><div class="fl"><span>${o.e} ${o.n}</span><b>${n}</b></div><div class="ft"><i style="width:${Math.max(3, n / em * 100)}%;background:${o.c}"></i></div></div>`; }).join('')}</div></div>`; }
  h += lst('hard', _t('Що було важко'), _t('Поки порожньо.')) + lst('good', _t('Добрі справи'), _t('Поки порожньо.')) + lst('thanks', _t('Вдячність'), _t('Поки порожньо.')) + lst('better', _t('Що покращити'), _t('Поки порожньо.'));
  return h;
}
function moodYearAgo(d) {
  const ya = addDays(d, -365), e = XM().days[ya], dl = X('diary').days?.[ya];
  if (!(e && (e.m || e.good || e.thanks)) && !dl) return '';
  return _t`<div class="list mago"><div class="row"><span class="main"><span class="s"><span>Цей день рік тому</span>${e && e.m ? `<span>${moodOf(e.m).e} ${moodOf(e.m).n}</span>` : ''}</span>
    ${dl ? `<span class="t jt">${esc(dl)}</span>` : ''}${e && e.good ? _t`<span class="pv">Добре: ${esc(e.good)}</span>` : ''}${e && e.thanks ? _t`<span class="pv">Вдячність: ${esc(e.thanks)}</span>` : ''}</span></div></div>`;
}
function editMood(d, pre = 0) {
  const D = XM().days; const e = { m: 0, good: '', better: '', thanks: '', hard: '', emo: [], ...(D[d] || {}) }; e.emo = [...(e.emo || [])]; if (pre) e.m = pre;
  const diaryOn = plugOn('diary'); const dd = X('diary').days || {};
  const ta = (id, label, v, ph) => `<label class="fld"><span>${label}</span><textarea class="in inkfield" id="${id}" rows="2" placeholder="${ph}">${esc(v)}</textarea></label>`;
  const sh = openSheet(_t`${sheetHead(d === todayS() ? _t('Настрій сьогодні') : fmtDate(d).replace(/^./, c => c.toUpperCase()))}<div class="sb">
    ${moodPicker(e.m, 'data-mset')}
    <div class="fld"><span>Що я відчуваю (можна кілька)</span>${emoChips(e.emo)}</div>
    ${ta('mhard', _t('Що було важко'), e.hard, _t('Що засмутило, втомило чи розізлило…'))}
    ${ta('mgood', _t('Що доброго вдалося зробити'), e.good, _t('Допоміг сусідові, подзвонив мамі…'))}
    ${ta('mthanks', _t('За що чи кому я вдячний'), e.thanks, _t('За тепле сонце, за підтримку друга…'))}
    ${ta('mbetter', _t('Що хочу покращити'), e.better, _t('Раніше лягати спати…'))}
    ${diaryOn ? _t`<label class="fld"><span>Рядок у щоденник</span><input class="in" id="mdiary" value="${esc(dd[d] || '')}" placeholder="Головне за день одним рядком"></label>` : ''}
    ${moodYearAgo(d)}
    ${D[d] ? _t('<button type="button" class="btn" data-mdel style="color:var(--acc)">Стерти запис дня</button>') : ''}
  </div><div class="btns"><button class="btn" data-close>Скасувати</button><button class="btn pri" data-msave>Записати</button></div>`, { full: true, noFocus: true });
  bindClose(sh);
  const q = s => sh.querySelector(s);
  sh.addEventListener('click', ev => { const b = ev.target.closest('[data-mset]'); if (!b) return; e.m = e.m === +b.dataset.mset ? 0 : +b.dataset.mset; sh.querySelectorAll('[data-mset]').forEach(x => x.classList.toggle('on', +x.dataset.mset === e.m)); if (e.m) spark(b); });
  sh.addEventListener('click', ev => { const b = ev.target.closest('[data-emo]'); if (!b) return; const k2 = b.dataset.emo, i = e.emo.indexOf(k2); if (i >= 0) e.emo.splice(i, 1); else e.emo.push(k2); b.classList.toggle('on', i < 0); });
  q('[data-msave]').onclick = async () => {
    const v = { m: e.m, emo: e.emo, hard: q('#mhard').value.trim(), good: q('#mgood').value.trim(), better: q('#mbetter').value.trim(), thanks: q('#mthanks').value.trim(), at: now() };
    if (!v.m && !v.emo.length && !v.hard && !v.good && !v.better && !v.thanks) delete D[d]; else D[d] = v;
    await saveE('mood');
    if (diaryOn) { const l = q('#mdiary').value.trim(); if (l) dd[d] = l; else delete dd[d]; X('diary').days = dd; await saveX('diary'); }
    closeSheet(); render(); toast(_t('Записано'));
  };
  const del = q('[data-mdel]'); if (del) del.onclick = async () => { if (!await confirmBox(_t('Стерти запис настрою за цей день?'), _t('Стерти'))) return; delete D[d]; await saveE('mood'); closeSheet(); render(); };
}
function moodToday() {
  const t = todayS(), e = XM().days[t];
  if (e && e.m) return _t`<h2>Настрій дня</h2><div class="list"><button class="row" data-mday="${t}"><span class="mbig" style="font-size:30px">${moodOf(e.m).e}</span><span class="main"><span class="t">${esc(moodOf(e.m).n)}</span><span class="s"><span>${e.good || e.thanks ? _t('записано, торкнись щоб дописати') : _t('допиши, що доброго було сьогодні')}</span></span></span></button></div>`;
  return _t`<h2>Настрій дня</h2><div class="list" style="padding:10px 10px 6px">${moodPicker(0, 'data-moodpick')}</div>`;
}
function moodSearch(hit) {
  const D = XM().days; const ms = Object.keys(D).filter(d => hit(D[d].good, D[d].better, D[d].thanks, D[d].hard, (D[d].emo || []).map(x => emoOf(x)?.n).join(' '))).sort().reverse().slice(0, 40);
  const ts = XT().list.filter(t => hit(t.title, t.place, ccName(t.cc), t.notes, (t.pack || []).map(x => x.t).join(' '))).slice(0, 30);
  return (ts.length ? _t`<h2>Подорожі · ${ts.length}</h2>${listOr(ts.map(tripRow), '')}` : '') +
    (ms.length ? _t`<h2>Настрій · ${ms.length}</h2>${listOr(ms.map(d => `<button class="row" data-mday="${d}"><span class="main"><span class="s"><span>${esc(fmtDate(d))}</span>${D[d].m ? `<span>${moodOf(D[d].m).e}</span>` : ''}</span><span class="t">${esc([(D[d].emo || []).map(x => emoOf(x)?.n).join(', '), D[d].hard, D[d].good, D[d].thanks, D[d].better].filter(Boolean).join(' · '))}</span></span></button>`), '')}` : '');
}
function wave2After(v) {
  if (v === 'book' && ui.book === 'trips') { fillThumbs($('#view')); if ((ui.tripTab || '') === 'map') drawMap(); }
  if (v === 'today') fillThumbs($('#view'));
}
document.addEventListener('click', async e => {
  const cp = e.target.closest && e.target.closest('#smap [data-cc]');
  if (cp) { scratchToggle(cp.dataset.cc, cp); return; }
  const el = e.target.closest && e.target.closest('button,[role=button],circle[data-trip]'); if (!el || el.disabled) return;
  const d = el.dataset;
  const inSheet = !!el.closest('.sheet');
  if (d.trip) { if (inSheet && el.closest('#sr')) { const s = sheetStack[0]; if (s) { s.el.remove(); sheetStack.shift(); } } editTrip(d.trip); }
  else if ('tripnew' in d) editTrip(null, ui.tripTab === 'past' ? { been: true } : {});
  else if (d.ttab) { ui.tripTab = d.ttab; render(); }
  else if (d.mapv) { ui.mapV = d.mapv; render(); }
  else if (d.cctile) { const tr = tripGroups(); const hit = [...tr.now, ...tr.past, ...tr.next].find(t => t.cc === d.cctile); if (hit) editTrip(hit.id); else toast(_t`${flag(d.cctile)} ${ccName(d.cctile)}: стерто вручну на мапі`); }
  else if (d.moodpick) { const t = todayS(); const D = XM().days; D[t] = { good: '', better: '', thanks: '', ...(D[t] || {}), m: +d.moodpick, at: now() }; spark(el); buzz(12); await saveE('mood'); render(); setTimeout(() => editMood(t), 250); }
  else if (d.mday && !inSheet) editMood(d.mday);
  else if (d.mday && el.closest('#sr')) { const s = sheetStack[0]; if (s) { s.el.remove(); sheetStack.shift(); } editMood(d.mday); }
  else if (d.moodmove) { const k = shiftMonth(ui.moodM || monthKey(todayS()), +d.moodmove); if (k > monthKey(todayS())) return; ui.moodM = k; render(); }
});
{ const prevFab = $('#fab').onclick; $('#fab').onclick = () => { if (ui.view === 'book' && ui.book === 'trips') return editTrip(null); if (ui.view === 'book' && ui.book === 'mood') return editMood(todayS()); prevFab(); }; }


/* ---------- full diary: many entries a day, long text, dictation, voice memos; the old "line of the day" stays ---------- */
const DIA = () => { const d = X('diary'); d.days = d.days || {}; d.list = d.list || []; return d; };
const hhmm = iso => { try { return new Date(iso).toLocaleTimeString(LOC, { hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; } };
function diaryRow(x) {
  const txt = (x.text || '').trim();
  return `<div class="row drow"><span class="main" data-dopen="${esc(x.id)}" role="button" tabindex="0"><span class="s"><span>${esc(hhmm(x.created))}</span>${x.audio ? _t`<span>голосова · ${fmtDur(x.duration || 0)}</span>` : ''}</span>
    <span class="t dtext" data-ink="${esc(x.id)}">${txt ? esc(txt.length > 420 ? txt.slice(0, 420) + '…' : txt) : _t('<i style="color:var(--mute)">голосова замітка</i>')}</span></span>
    ${x.audio ? _t`<button class="ib" data-play="${esc(x.audio)}" aria-label="Слухати">${ICON.play}</button>` : ''}</div>`;
}
function lineRow(d, t) {
  return _t`<div class="row drow"><span class="main" data-dline="${esc(d)}" role="button" tabindex="0"><span class="s"><span>рядок дня</span></span><span class="t" style="font:italic 600 19px/1.35 var(--serif)">${esc(t)}</span></span></div>`;
}
function diaryHit(q) { const n = String(q || '').trim().toLowerCase(); return n ? v => String(v || '').toLowerCase().includes(n) : () => true; }
function vDiary() {
  const D = DIA(); const hit = diaryHit(ui.dq);
  const days = new Map();
  Object.entries(D.days).forEach(([d, t]) => { if (hit(t)) (days.get(d) || days.set(d, { line: '', list: [] }).get(d)).line = t; });
  D.list.forEach(x => { if (hit(x.text)) (days.get(x.date) || days.set(x.date, { line: '', list: [] }).get(x.date)).list.push(x); });
  const keys = [...days.keys()].sort().reverse();
  const mic = ICON.mic.replace('<svg', '<svg width="20" height="20" style="vertical-align:-4px;margin-right:6px"');
  let h = _t`<div class="dbtns"><button class="btn pri" data-dnew="text">${ICON.note.replace('<svg', '<svg width="20" height="20" style="vertical-align:-4px;margin-right:6px"')}Новий запис</button><button class="btn" data-dnew="dict">${mic}Диктувати</button><button class="btn" data-dnew="voice">${mic}Голосова замітка</button></div>
    <input class="in" id="dq" type="search" placeholder="Пошук у щоденнику" value="${esc(ui.dq || '')}" style="margin:10px 0">`;
  if (!keys.length) return h + `<p class="empty">${ui.dq ? _t('Нічого не знайдено.') : _t('Щоденник поки порожній. Напиши, надиктуй або запиши голосом, що було сьогодні.')}</p>`;
  for (const d of keys.slice(0, 120)) {
    const g = days.get(d); g.list.sort((a, b) => (a.created || '').localeCompare(b.created || ''));
    h += `<h2>${esc(fmtDate(d))}</h2><div class="list">${g.line ? lineRow(d, g.line) : ''}${g.list.map(diaryRow).join('')}</div>`;
  }
  return h;
}
function editDiary(id, mode, date) {
  const D = DIA(); const old = D.list.find(x => x.id === id);
  const x = old ? { ...old } : { id: uid(), date: date || todayS(), text: '', audio: '', duration: 0, created: now() };
  let pending = null, stop = () => {};
  const sh = openSheet(_t`${sheetHead(old ? _t('Запис у щоденнику') : _t('Новий запис'))}<div class="sb">
    <label class="fld"><span>Дата</span><input class="in" id="ddt" type="date" value="${esc(x.date)}"></label>
    <div class="rec" style="padding:2px 0;flex-direction:row;gap:12px;justify-content:flex-start"><button class="recbtn" id="dmic" aria-label="Диктувати" style="width:56px;height:56px;flex:none">${ICON.mic}</button><span id="dst" style="color:var(--mute);font-size:14px">Пиши або натисни мікрофон і говори: слова впишуться пером.</span></div>
    <textarea class="in inkfield" id="dtx" rows="10" placeholder="Як минув день? Що відчуваю, що запамʼяталось…" style="min-height:42vh">${esc(x.text)}</textarea>
    <div id="daud"></div>
  </div><div class="btns">${old ? _t('<button class="btn del" data-ddel>Видалити</button>') : ''}<button class="btn" data-drec>${x.audio ? _t('Перезаписати голос') : _t('Голосова замітка')}</button><button class="btn pri" data-dsave>Зберегти</button></div>`, { full: true, sticky: true, onClose: () => stop() });
  bindClose(sh);
  const ta = sh.querySelector('#dtx'), box = sh.querySelector('#daud'), recB = sh.querySelector('[data-drec]');
  const showAudio = async () => { const u = pending ? URL.createObjectURL(pending.blob) : x.audio ? await audioUrl(x.audio) : null; box.innerHTML = u ? `<audio controls preload="metadata" src="${u}" style="width:100%"></audio>` : ''; };
  showAudio();
  const rec = () => recorder(r => { pending = r; showAudio(); recB.textContent = _t('Перезаписати голос'); });
  recB.onclick = rec;
  stop = dictate(sh.querySelector('#dmic'), ta, sh.querySelector('#dst'));
  sh.querySelector('[data-dsave]').onclick = async () => {
    stop(); await inkQueue;
    x.text = ta.value; x.date = sh.querySelector('#ddt').value || todayS(); x.updated = now();
    if (!x.text.trim() && !pending && !x.audio) { toast(_t('Запис порожній')); return; }
    if (pending) {
      const aid = uid(); await dbPut('audio', { id: aid, blob: pending.blob, type: pending.type, duration: pending.duration, created: now() });
      if (x.audio) { await dbDel('audio', x.audio); urls.delete(x.audio); }
      x.audio = aid; x.duration = pending.duration;
    }
    if (old) Object.assign(old, x); else D.list.push(x);
    await saveX('diary'); closeSheet(); render(); toast(_t('Записано'));
  };
  const del = sh.querySelector('[data-ddel]');
  if (del) del.onclick = async () => { if (!await confirmBox(_t('Видалити запис?'), _t('Видалити'))) return; if (x.audio) await dbDel('audio', x.audio); D.list = D.list.filter(e => e.id !== x.id); await saveX('diary'); closeSheet(); render(); };
  if (mode === 'dict') setTimeout(() => sh.querySelector('#dmic').click(), 250);
  else if (mode === 'voice') setTimeout(rec, 250);
  else if (!old) setTimeout(() => ta.focus(), 250);
}
function editLine(d) {
  const D = DIA();
  const sh = openSheet(_t`${sheetHead(_t('Рядок дня · ') + fmtDate(d))}<div class="sb"><input class="in inkfield" id="dl" value="${esc(D.days[d] || '')}" placeholder="Головне за день одним рядком">
    <div class="rec" style="padding:2px 0;flex-direction:row;gap:12px;justify-content:flex-start"><button class="recbtn" id="dlm" aria-label="Диктувати" style="width:48px;height:48px;flex:none">${ICON.mic}</button><span id="dls" style="color:var(--mute);font-size:14px">Можна надиктувати</span></div></div>
    <div class="btns"><button class="btn" data-close>Скасувати</button><button class="btn pri" data-ls>Зберегти</button></div>`, { sticky: true, onClose: () => stop() });
  bindClose(sh);
  const inp = sh.querySelector('#dl'); const stop = dictate(sh.querySelector('#dlm'), inp, sh.querySelector('#dls'));
  sh.querySelector('[data-ls]').onclick = async () => { stop(); await inkQueue; const v = inp.value.trim(); if (v) D.days[d] = v; else delete D.days[d]; await saveX('diary'); closeSheet(); render(); };
}
document.addEventListener('click', e => {
  const t = e.target.closest && e.target.closest('[data-dnew],[data-dopen],[data-dline],[data-dtoday]'); if (!t) return;
  e.stopPropagation();
  if (t.dataset.dnew) editDiary(null, t.dataset.dnew);
  else if (t.dataset.dopen) editDiary(t.dataset.dopen);
  else if (t.dataset.dline) editLine(t.dataset.dline);
  else if ('dtoday' in t.dataset) { const i = $('#diaryIn'); if (!i) return; const st = { textContent: '' }; t.classList.add('live'); const SR = window.SpeechRecognition || window.webkitSpeechRecognition; if (!SR) { i.focus(); toast(_t('Натисни мікрофон на клавіатурі й диктуй')); t.classList.remove('live'); return; } const r = new SR(); r.lang = LOC; r.interimResults = false; r.onresult = ev => inkType(i, ev.results[0][0].transcript.trim()); r.onend = () => t.classList.remove('live'); r.onerror = ev => { t.classList.remove('live'); toast(ev.error === 'not-allowed' ? _t('Немає доступу до мікрофона') : _t('Не почув, спробуй ще')); }; try { r.start(); } catch (er) { t.classList.remove('live'); } }
}, true);
document.addEventListener('input', e => { if (e.target.id === 'dq') { ui.dq = e.target.value; const pos = e.target.selectionStart; render(); const q = $('#dq'); if (q) { q.focus(); try { q.setSelectionRange(pos, pos); } catch (er) {} } } });
{ const prevFab2 = $('#fab').onclick; $('#fab').onclick = () => { if (ui.view === 'bookmarks' && ui.plug === 'diary') return editDiary(null, 'text'); prevFab2(); }; }

/* ---------- «Мудрість дня»: одна порада на день (за датою), розділи і «ще одну» ---------- */
const WIS_CATS = [['all', _t('Усе')], ['wise', _t('Мудрість')], ['money', _t('Гроші')], ['family', _t('Родина')]];
const WIS_NAME = { wise: _t('Мудрість'), money: _t('Фінансова порада'), family: _t('Родина') };
const wisHash = str => { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
function wisPick(cat, day, off) {
  const W = window.WISDOM || {};
  const pool = cat === 'all' ? ['wise', 'money', 'family'].flatMap(k => (W[k] || []).map((t, i) => [k, i])) : (W[cat] || []).map((t, i) => [cat, i]);
  if (!pool.length) return null;
  // the same order for everyone within a pass through the list; no repeats until the whole list is shown
  const n = pool.length, k = Math.floor(day / 86400000) + off, cycle = Math.floor(k / n);
  const order = pool.map((p, i) => [wisHash(cat + cycle + ':' + i), p]).sort((a, b) => a[0] - b[0]);
  const [c, i] = order[((k % n) + n) % n][1];
  return { cat: c, text: _t(W[c][i]) };
}
function wisState() {
  const t = todayS(); let st = null; try { st = JSON.parse(lsGet('wisdom', 'null')); } catch (e) {}
  if (!st || typeof st !== 'object' || !WIS_CATS.some(c => c[0] === st.cat)) st = { cat: 'all' };
  if (st.date !== t) { st.date = t; st.off = 0; }
  return st;
}
function wisdomToday() {
  if (!window.WISDOM) return '';
  const st = wisState();
  const p = wisPick(st.cat, Date.parse(todayS() + 'T00:00:00Z'), st.off || 0); if (!p) return '';
  return _t`<div class="wis"><div class="wis-h"><b>Мудрість дня</b><span>${WIS_NAME[p.cat]}</span></div>
    <p class="wis-t">${esc(p.text)}</p>
    <div class="wis-b"><div class="wis-c">${WIS_CATS.map(([k, n]) => `<button class="${st.cat === k ? 'on' : ''}" data-wiscat="${k}">${n}</button>`).join('')}</div>
    <button class="wis-more" data-wismore aria-label="Ще одна порада">ще одну ↻</button></div></div>`;
}
document.addEventListener('click', e => {
  const el = e.target.closest && e.target.closest('[data-wiscat],[data-wismore]'); if (!el) return;
  const st = wisState();
  if (el.dataset.wiscat) { if (st.cat === el.dataset.wiscat) return; st.cat = el.dataset.wiscat; st.off = 0; }
  else st.off = (st.off || 0) + 1;
  lsSet('wisdom', JSON.stringify(st));
  const box = el.closest('.wis'); const h = wisdomToday();
  if (box && h) { const tmp = document.createElement('div'); tmp.innerHTML = h; const nb = tmp.firstElementChild; box.replaceWith(nb); nb.querySelector('.wis-t').classList.add('fresh'); } else render();
});

/* ---------- wave 7: goal tree (ribbon «Цілі») ----------
   extra.goals = { list: [ { id, title, measure, have, why, deadline, tpl, done, created, updated,
     ms: [ { id, title, date, steps: [ { id, title, done, taskId } ] } ] } ] }
   A step can become a task in «Справи» (task.goal, task.gstep); then the task's done state is the step's. */
BK.goals = { name: _t('Цілі'), hint: _t('дерево цілі: віхи й кроки з прогресом'), c: '#4f7a3a' };
ui.goal = null;
const XG = () => { const G = S.extra.goals = S.extra.goals || {}; G.list = G.list || []; return G; };
const goalById = id => XG().list.find(g => g.id === id);
const stTask = s => s.taskId ? S.tasks.find(t => t.id === s.taskId) : null;
const stDone = s => { const t = stTask(s); if (t) s.done = !!t.done; return !!s.done; };
function goalProg(g) {
  let done = 0, total = 0;
  (g.ms || []).forEach(m => (m.steps || []).forEach(s => { total++; if (stDone(s)) done++; }));
  return { done, total, pct: total ? Math.round(done / total * 100) : 0 };
}
const msProg = m => { const L = m.steps || []; const d = L.filter(stDone).length; return { done: d, total: L.length, full: L.length > 0 && d === L.length }; };
const nextStep = g => { for (const m of g.ms || []) for (const s of m.steps || []) if (!stDone(s)) return { m, s }; return null; };
const fmtDl = d => d ? _t('до ') + fmtDate(d) : '';

const GTPL = [
  { k: 'youtube', name: _t('Свій YouTube-канал'), hint: _t('7 віх: від ніші до аналітики'), measure: _t('12 відео за 3 місяці й перші 100 підписників'), ms: [
    [_t('Ніша й аудиторія'), [_t('Про що канал: 3 теми, які я люблю і знаю'), _t('Для кого: описати свого глядача'), _t('Знайти 3 канали-приклади'), _t('Чим я відрізняюсь від них')]],
    [_t('Назва й оформлення'), [_t('Придумати 5 назв і вибрати одну'), _t('Аватар'), _t('Шапка каналу'), _t('Опис каналу'), _t('Створити канал')]],
    [_t('Обладнання'), [_t('Телефон: перевірити камеру й памʼять'), _t('Мікрофон-петличка'), _t('Світло (вікно або лампа)'), _t('Штатив'), _t('Програма монтажу')]],
    [_t('Контент-план'), [_t('10 ідей відео'), _t('Сценарії перших 3 відео'), _t('Вибрати формат: довгі чи Shorts')]],
    [_t('Перше відео'), [_t('Сценарій'), _t('Зйомка'), _t('Монтаж'), _t('Обкладинка'), _t('Назва й опис'), _t('Публікація')]],
    [_t('Графік'), [_t('1 відео на тиждень: вибрати день публікації'), _t('День зйомки в календарі'), _t('День монтажу в календарі')]],
    [_t('Аналітика'), [_t('Через місяць: перегляди, утримання, підписники'), _t('Що спрацювало, що змінити'), _t('Оновити контент-план')]]
  ] },
  { k: 'repair', name: _t('Ремонт кімнати'), hint: _t('план, матеріали, роботи, фініш'), measure: _t('кімната готова, бюджет не перевищено'), ms: [
    [_t('План і бюджет'), [_t('Заміри кімнати'), _t('Стиль: зібрати фото-приклади'), _t('Кошторис'), _t('Відкласти 10% на непередбачене')]],
    [_t('Матеріали'), [_t('Список матеріалів'), _t('Порівняти ціни в 3 магазинах'), _t('Купити й домовитись про доставку')]],
    [_t('Підготовка'), [_t('Винести меблі'), _t('Демонтаж старого'), _t('Вирівняти стіни')]],
    [_t('Чорнові роботи'), [_t('Електрика й розетки'), _t('Сантехніка (якщо треба)'), _t('Стяжка підлоги')]],
    [_t('Оздоблення'), [_t('Стеля'), _t('Стіни'), _t('Підлога'), _t('Двері й плінтуси')]],
    [_t('Фініш'), [_t('Меблі'), _t('Світло'), _t('Текстиль і декор'), _t('Генеральне прибирання')]]
  ] },
  { k: 'lang', name: _t('Вивчити мову'), hint: _t('щоденна практика, слухання, розмова'), measure: _t('рівень B1 за рік, розмова 10 хвилин без пауз'), ms: [
    [_t('Мета й рівень'), [_t('Пройти тест рівня'), _t('Навіщо мені мова (подорож, робота)'), _t('Якого рівня хочу за рік')]],
    [_t('Інструменти'), [_t('Вибрати застосунок'), _t('Підручник або курс'), _t('Словник-картки')]],
    [_t('Щоденна практика'), [_t('15 хвилин щодня (зробити звичкою)'), _t('10 нових слів на день'), _t('Повторення карток')]],
    [_t('Слухання'), [_t('Подкаст для мого рівня'), _t('Серіал із субтитрами')]],
    [_t('Розмова'), [_t('Розмовний клуб або репетитор'), _t('Перша розмова 10 хвилин')]],
    [_t('Перевірка'), [_t('Тест рівня через 3 місяці'), _t('Підправити план')]]
  ] },
  { k: 'weight', name: _t('Схуднути'), hint: _t('харчування, рух, сон, контроль'), measure: _t('мінус 6 кг за 3 місяці (0,5 кг на тиждень)'), ms: [
    [_t('Старт'), [_t('Зважитись і зробити заміри'), _t('Здорова ціль: 0,5–1 кг на тиждень'), _t('Порадитись з лікарем')]],
    [_t('Харчування'), [_t('Тиждень записувати, що їм'), _t('Прибрати солодкі напої'), _t('Половина тарілки овочі'), _t('Вода 1,5–2 л на день')]],
    [_t('Рух'), [_t('10 000 кроків на день'), _t('3 тренування на тиждень'), _t('План тренувань на місяць')]],
    [_t('Сон і спокій'), [_t('Сон 7–8 годин'), _t('Без екрана за годину до сну')]],
    [_t('Контроль'), [_t('Зважування раз на тиждень'), _t('Фото-прогрес раз на місяць'), _t('Нагорода за кожні 3 кг')]]
  ] },
  { k: 'trip', name: _t('Подорож'), hint: _t('куди, документи, бронювання, збори'), measure: _t('поїздка відбулась у межах бюджету'), ms: [
    [_t('Куди й коли'), [_t('Вибрати напрямок'), _t('Дати'), _t('Бюджет')]],
    [_t('Документи'), [_t('Паспорт дійсний ще 6 місяців'), _t('Страховка'), _t('Чи потрібна віза')]],
    [_t('Бронювання'), [_t('Квитки'), _t('Житло'), _t('Трансфер')]],
    [_t('Маршрут'), [_t('Що побачити'), _t('План по днях'), _t('Офлайн-мапи')]],
    [_t('Збори'), [_t('Список речей'), _t('Картка й готівка'), _t('Аптечка')]],
    [_t('Після'), [_t('Фото й враження в «Подорожі»'), _t('Що візьму наступного разу')]]
  ] }
];
const tplMs = tpl => (tpl ? tpl.ms : []).map(([title, steps]) => ({ id: uid(), title, date: '', steps: steps.map(t => ({ id: uid(), title: t, done: false })) }));

/* the drawing: goal = trunk, milestone = branch, step = leaf (green when done), full branch gets an acorn */
function goalTreeSvg(g) {
  const ms = g.ms || []; const n = Math.max(1, ms.length); const gap = 46, W = 340, cx = W / 2, top = 48, H = top + 30 + n * gap;
  const p = goalProg(g);
  let br = '', lv = '', bd = '';
  ms.forEach((m, i) => {
    const y = H - 34 - i * gap, dir = i % 2 ? 1 : -1;
    const S0 = [cx + dir * 3, y], C = [cx + dir * 62, y - 2], E = [cx + dir * 134, y - 30];
    const w = Math.max(2.5, 7 - i * .5);
    br += `<path d="M${S0} Q${C} ${E}" class="gtb" stroke-width="${w}"/>`;
    const L = m.steps || []; const k = L.length;
    L.forEach((s, j) => {
      const t = .22 + (j + .5) / Math.max(k, 1) * .74;
      const bx = (1 - t) ** 2 * S0[0] + 2 * (1 - t) * t * C[0] + t * t * E[0], by = (1 - t) ** 2 * S0[1] + 2 * (1 - t) * t * C[1] + t * t * E[1];
      const tx = 2 * (1 - t) * (C[0] - S0[0]) + 2 * t * (E[0] - C[0]), ty = 2 * (1 - t) * (C[1] - S0[1]) + 2 * t * (E[1] - C[1]);
      const ang = Math.atan2(ty, tx) * 180 / Math.PI, side = j % 2 ? 1 : -1, len = Math.hypot(tx, ty) || 1;
      const ox = bx + (-ty / len) * 7 * side, oy = by + (tx / len) * 7 * side;
      const d = stDone(s), sz = k > 6 ? .8 : 1;
      lv += `<ellipse cx="${ox.toFixed(1)}" cy="${oy.toFixed(1)}" rx="${(8 * sz).toFixed(1)}" ry="${(3.8 * sz).toFixed(1)}" transform="rotate(${(ang + side * 38).toFixed(0)} ${ox.toFixed(1)} ${oy.toFixed(1)})" class="${d ? 'gld' : 'glu'}"/>`;
    });
    const full = msProg(m).full;
    bd += full ? `<g transform="translate(${E[0] + dir * 4} ${E[1] - 2})"><ellipse cy="3" rx="6" ry="7.5" class="gac"/><path d="M-7 -2 Q0 -9 7 -2 Z" class="gacc"/><text y="22" text-anchor="middle" class="gtn">${i + 1}</text></g>`
      : `<g transform="translate(${E[0] + dir * 6} ${E[1]})"><circle r="10" class="gnb"/><text y="4" text-anchor="middle" class="gtn">${i + 1}</text></g>`;
  });
  const trunk = `<path d="M${cx - 9} ${H - 6} C${cx - 7} ${H - 60} ${cx - 3} ${top + 40} ${cx - 2} ${top + 12} L${cx + 2} ${top + 12} C${cx + 3} ${top + 40} ${cx + 7} ${H - 60} ${cx + 9} ${H - 6} Z" class="gtt"/>
    <path d="M${cx - 9} ${H - 6} q-14 2 -26 6 M${cx + 9} ${H - 6} q14 2 26 6 M${cx - 3} ${H - 6} q-4 5 -10 8 M${cx + 3} ${H - 6} q4 5 10 8" class="gtr"/>`;
  const R = 22, circ = 2 * Math.PI * R;
  const crown = `<g transform="translate(${cx} ${top - 14})"><circle r="${R}" class="gcr"/><circle r="${R}" class="gcp" stroke-dasharray="${(circ * p.pct / 100).toFixed(1)} ${circ.toFixed(1)}" transform="rotate(-90)"/><text y="5" text-anchor="middle" class="gpc">${p.pct}%</text></g>`;
  return _t`<svg class="gtree" viewBox="0 0 ${W} ${H + 8}" role="img" aria-label="Дерево цілі: виконано ${p.done} з ${p.total} кроків">${trunk}${br}${lv}${bd}${crown}</svg>`;
}
const gRing = (pct, sz = 40) => { const r = sz / 2 - 4, c = 2 * Math.PI * r; return `<svg class="gring" width="${sz}" height="${sz}" viewBox="0 0 ${sz} ${sz}"><circle cx="${sz / 2}" cy="${sz / 2}" r="${r}" class="gcr"/><circle cx="${sz / 2}" cy="${sz / 2}" r="${r}" class="gcp" stroke-dasharray="${(c * pct / 100).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 ${sz / 2} ${sz / 2})"/><text x="${sz / 2}" y="${sz / 2 + 4}" text-anchor="middle">${pct}</text></svg>`; };
function goalRow(g) {
  const p = goalProg(g), nx = nextStep(g);
  const sub = [g.done ? _t('досягнуто') : fmtDl(g.deadline), _t`кроків ${p.done} з ${p.total}`].filter(Boolean);
  return `<button class="row grow" data-glopen="${esc(g.id)}">${gRing(g.done ? 100 : p.pct)}<span class="main"><span class="t">${esc(g.title)}</span><span class="s">${sub.map(s => `<span>${esc(s)}</span>`).join('')}</span>${nx && !g.done ? _t`<span class="gnx">Наступний крок: ${esc(nx.s.title)}</span>` : ''}</span></button>`;
}
function vGoals() {
  if (ui.goal && goalById(ui.goal)) return vGoal(goalById(ui.goal));
  ui.goal = null;
  const L = XG().list; const act = L.filter(g => !g.done), fin = L.filter(g => g.done);
  let h = bkStrip('goals');
  h += _t`<p class="qhint" style="margin:0 0 10px">Велика ціль ділиться на віхи (гілки), віхи на маленькі кроки (листки). Виконаний крок зеленіє, а крок можна поставити у «Справи» з датою.</p>`;
  h += act.length ? `<div class="list">${act.map(goalRow).join('')}</div>` : _t`<div class="list" style="padding:16px"><div class="empty" style="padding:0 0 12px">Ще немає цілей. Почни з шаблону, наприклад «Свій YouTube-канал», або з чистого аркуша.</div></div>`;
  h += _t`<div style="margin-top:12px"><button class="btn pri" data-glnew style="width:100%">+ Нова ціль</button></div>`;
  if (fin.length) h += _t`<h2>Досягнуті</h2><div class="list">${fin.map(goalRow).join('')}</div>`;
  return h;
}
function vGoal(g) {
  const p = goalProg(g);
  let h = bkStrip('goals');
  h += _t`<div class="ghead"><button class="btn" data-glback>‹ Усі цілі</button><button class="btn" data-gledit="${esc(g.id)}">Редагувати</button></div>`;
  h += `<div class="list gcard"><div class="gtitle">${esc(g.title)}</div>
    <div class="gmeta">${[g.deadline ? fmtDl(g.deadline) : '', _t`виконано ${p.done} з ${p.total}`].filter(Boolean).map(x => `<span>${esc(x)}</span>`).join('')}</div>
    ${goalTreeSvg(g)}
    ${g.measure ? _t`<div class="gsm"><b>Як зрозумію, що досягнув</b>${esc(g.measure)}</div>` : ''}${g.why ? _t`<div class="gsm"><b>Навіщо</b>${esc(g.why)}</div>` : ''}${g.have ? _t`<div class="gsm"><b>Що вже маю</b>${esc(g.have)}</div>` : ''}
    ${p.total && p.done === p.total && !g.done ? _t`<button class="btn pri" data-gldone="${esc(g.id)}" style="width:100%;margin-top:10px">Усі кроки зроблено: позначити ціль досягнутою</button>` : ''}
    ${g.done ? _t`<div class="gwin">Ціль досягнуто ${g.doneAt ? esc(fmtDate(g.doneAt.slice(0, 10))) : ''}. Так тримати!</div>` : ''}</div>`;
  (g.ms || []).forEach((m, i) => {
    const mp = msProg(m);
    h += _t`<div class="gms"><button class="gmh" data-glms="${esc(m.id)}"><i class="gnum${mp.full ? ' full' : ''}">${i + 1}</i><span class="main"><span class="t">${esc(m.title)}</span><span class="s"><span>${mp.done} з ${mp.total}</span>${m.date ? `<span>${esc(fmtDl(m.date))}</span>` : ''}</span></span><span class="gedit">✎</span></button>
      <div class="list">${(m.steps || []).map(s => { const t = stTask(s), d = stDone(s);
        return `<div class="row${d ? ' done' : ''}"><button class="chk" data-glstep="${esc(m.id)}:${esc(s.id)}" aria-label="${d ? _t('Повернути') : _t('Виконано')}"><i></i></button><span class="main" data-glst="${esc(m.id)}:${esc(s.id)}" role="button" tabindex="0"><span class="t">${esc(s.title)}</span>${t ? _t`<span class="s"><span class="gintask">у справах${t.date ? ': ' + esc(fmtDate(t.date)) + (t.time ? ' ' + esc(t.time) : '') : ''}</span></span>` : ''}</span>${t ? '' : _t`<button class="gtotask" data-gltask="${esc(m.id)}:${esc(s.id)}" aria-label="Поставити у Справи">${ICON_CAL}</button>`}</div>`; }).join('')}
      <button class="row" data-gladds="${esc(m.id)}"><span class="main"><span class="t" style="color:var(--mute)">+ Крок</span></span></button></div></div>`;
  });
  h += _t`<div style="margin-top:14px"><button class="btn" data-gladdm style="width:100%">+ Віха (нова гілка)</button></div>`;
  return h;
}
const ICON_CAL = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M12 13v5M9.5 15.5h5"/></svg>';

/* new goal: template, then the SMART wizard */
function newGoalSheet() {
  const sh = openSheet(_t`${sheetHead(_t('Нова ціль'))}<div class="sb"><p class="qhint" style="margin:0">Вибери готовий шаблон, його кроки можна змінити під себе, або почни з чистого аркуша.</p>
    <div class="list">${GTPL.map(t => _t`<button class="row" data-gtpl="${t.k}"><span class="main"><span class="t">${esc(t.name)}</span><span class="s"><span>${esc(t.hint)}</span><span>віх ${t.ms.length}, кроків ${t.ms.reduce((s, m) => s + m[1].length, 0)}</span></span></span></button>`).join('')}
    <button class="row" data-gtpl=""><span class="main"><span class="t">Чистий аркуш</span><span class="s"><span>своя ціль, віхи додаси самостійно</span></span></span></button></div></div>`, { full: true });
  bindClose(sh);
  sh.addEventListener('click', e => { const b = e.target.closest('[data-gtpl]'); if (!b) return; closeSheet(); smartSheet(null, GTPL.find(t => t.k === b.dataset.gtpl) || null); });
}
const SMART = [
  ['s', 'title', 'S', _t('Конкретна: що саме я хочу?'), _t('Запустити свій YouTube-канал про…')],
  ['m', 'measure', 'M', _t('Вимірна: як зрозумію, що досягнув?'), _t('Число, кількість, результат')],
  ['a', 'have', 'A', _t('Досяжна: що вже маю і що допоможе?'), _t('Час, гроші, вміння, люди поруч')],
  ['r', 'why', 'R', _t('Важлива: навіщо мені це?'), _t('Що зміниться в житті')],
  ['t', 'deadline', 'T', _t('З терміном: до якої дати?'), '']
];
function smartSheet(id, tpl) {
  const g = id ? goalById(id) : { id: uid(), title: tpl ? tpl.name : '', measure: tpl ? tpl.measure : '', have: '', why: '', deadline: tpl ? addDays(todayS(), 90) : '', tpl: tpl ? tpl.k : '', done: false, created: now(), ms: tplMs(tpl) };
  const fld = ([k, f, L, q, ph]) => `<label class="fld gsf"><span><i class="gsl" data-sl="${k}">${L}</i>${esc(q)}</span>${f === 'deadline' ? `<input class="in" type="date" name="${f}" value="${esc(g[f] || '')}">` : f === 'title' ? `<input class="in" name="${f}" value="${esc(g[f] || '')}" placeholder="${esc(ph)}" ${id ? '' : 'autofocus'}>` : `<textarea class="in" name="${f}" rows="2" placeholder="${esc(ph)}">${esc(g[f] || '')}</textarea>`}</label>`;
  const sh = openSheet(_t`${sheetHead(id ? _t('Ціль') : _t('SMART-майстер'))}<form class="sb" id="gsf">
    <p class="qhint" style="margin:0">П'ять коротких питань роблять ціль ясною. Заповнити все не обовʼязково, головне назва.</p>
    <div class="gsmart">${SMART.map(x => `<i class="gsl" data-sl="${x[0]}">${x[2]}</i>`).join('')}</div>
    ${SMART.map(fld).join('')}
    ${!id && tpl ? _t`<p class="qhint" style="margin:0">Шаблон «${esc(tpl.name)}» додасть ${tpl.ms.length} віх. Терміни віх розставиш потім.</p>` : ''}
  </form><div class="btns">${id ? _t('<button class="btn del" data-gdel>Видалити</button>') : _t('<button class="btn" data-close>Скасувати</button>')}<button class="btn pri" data-gsave>${id ? _t('Зберегти') : _t('Посадити дерево')}</button></div>`, { full: true, noFocus: !!id });
  bindClose(sh);
  const f = sh.querySelector('#gsf');
  const mark = () => { const fd = new FormData(f); SMART.forEach(([k, n]) => sh.querySelectorAll(`[data-sl="${k}"]`).forEach(x => x.classList.toggle('on', !!String(fd.get(n) || '').trim()))); };
  f.addEventListener('input', mark); mark();
  f.onsubmit = e => { e.preventDefault(); sh.querySelector('[data-gsave]').click(); };
  sh.querySelector('[data-gsave]').onclick = async () => {
    const fd = new FormData(f); const title = String(fd.get('title') || '').trim();
    if (!title) { toast(_t('Назви ціль')); f.title.focus(); return; }
    SMART.forEach(([, n]) => g[n] = String(fd.get(n) || '').trim()); g.title = title; g.updated = now();
    if (!id) XG().list.push(g);
    await saveE('goals'); closeSheet(); ui.goal = g.id; if (ui.view === 'book' && ui.book === 'goals') render(); else { ui.book = 'goals'; go('book'); }
    if (!id) toast(_t('Дерево посаджено'));
  };
  const del = sh.querySelector('[data-gdel]');
  if (del) del.onclick = async () => {
    if (!await confirmBox(_t`Видалити ціль «${g.title}» з усіма віхами? Справи, створені з кроків, лишаться у «Справах».`, _t('Видалити'))) return;
    S.tasks.filter(t => t.goal === g.id).forEach(t => { delete t.goal; delete t.gstep; save('tasks', t); });
    XG().list = XG().list.filter(x => x !== g); await saveE('goals'); closeSheet(); ui.goal = null; render();
  };
}
function msSheet(g, mid) {
  const m = (g.ms || []).find(x => x.id === mid) || { id: uid(), title: '', date: '', steps: [] };
  const i = g.ms.indexOf(m);
  const sh = openSheet(_t`${sheetHead(mid ? _t('Віха') : _t('Нова віха'))}<div class="sb"><label class="fld"><span>Назва віхи</span><input class="in" id="gmt" value="${esc(m.title)}" placeholder="Наприклад: Перше відео" ${mid ? '' : 'autofocus'}></label>
    <label class="fld"><span>Дата, до якої хочу дійти (необовʼязково)</span><input class="in" type="date" id="gmd" value="${esc(m.date || '')}"></label>
    ${!mid ? _t`<label class="fld"><span>Кроки, кожен з нового рядка</span><textarea class="in" id="gms" rows="4" placeholder="Сценарій\nЗйомка\nМонтаж"></textarea></label>` : ''}
    ${mid && g.ms.length > 1 ? _t`<div class="two"><button type="button" class="btn" data-gmv="-1"${i === 0 ? ' disabled' : ''}>↓ Нижче</button><button type="button" class="btn" data-gmv="1"${i === g.ms.length - 1 ? ' disabled' : ''}>↑ Вище</button></div>` : ''}
  </div><div class="btns">${mid ? _t('<button class="btn del" data-gmdel>Видалити</button>') : _t('<button class="btn" data-close>Скасувати</button>')}<button class="btn pri" data-gmok>Зберегти</button></div>`, { noFocus: !!mid });
  bindClose(sh);
  const q = s => sh.querySelector(s);
  q('[data-gmok]').onclick = async () => {
    const t = q('#gmt').value.trim(); if (!t) { toast(_t('Назви віху')); return; }
    m.title = t; m.date = q('#gmd').value;
    if (!mid) { m.steps = q('#gms').value.split('\n').map(x => x.trim()).filter(Boolean).map(x => ({ id: uid(), title: x, done: false })); g.ms.push(m); }
    await saveE('goals'); closeSheet(); render();
  };
  sh.querySelectorAll('[data-gmv]').forEach(b => b.onclick = async () => { const j = i + +b.dataset.gmv; if (j < 0 || j >= g.ms.length) return; g.ms.splice(i, 1); g.ms.splice(j, 0, m); await saveE('goals'); closeSheet(); render(); });
  const del = q('[data-gmdel]'); if (del) del.onclick = async () => { if (!await confirmBox(_t`Видалити віху «${m.title}» і її кроки?`, _t('Видалити'))) return; g.ms = g.ms.filter(x => x !== m); await saveE('goals'); closeSheet(); render(); };
}
function stepSheet(g, mid, sid, toTask) {
  const m = g.ms.find(x => x.id === mid); if (!m) return;
  const s = m.steps.find(x => x.id === sid) || { id: uid(), title: '', done: false };
  const t = sid ? stTask(s) : null;
  const sh = openSheet(_t`${sheetHead(sid ? _t('Крок') : _t('Новий крок'))}<div class="sb"><label class="fld"><span>Крок у віхі «${esc(m.title)}»</span><input class="in" id="gst" value="${esc(s.title)}" placeholder="Маленька дія на 5–30 хвилин" ${toTask ? '' : 'autofocus'}></label>
    <div class="gtaskbox"><b>${t ? _t('Уже у «Справах»') : _t('Поставити у «Справи»')}</b><span class="qhint">${t ? _t('Зміни дату тут або відкрий справу.') : _t('Вибери дату, і крок зʼявиться у «Справах», календарі й на «Сьогодні». Виконана справа зеленить листок.')}</span>
    <div class="two"><label class="fld"><span>Дата</span><input class="in" type="date" id="gsd" value="${esc(t ? t.date || '' : toTask ? todayS() : '')}"></label><label class="fld"><span>Час</span><input class="in" type="time" id="gsh" value="${esc(t ? t.time || '' : '')}"></label></div>
    ${t ? _t('<button type="button" class="btn" data-gstopen style="width:100%">Відкрити справу</button>') : ''}</div>
    ${sid && s.title.split(' ').length > 6 ? _t('<p class="qhint" style="margin:0">Крок здається великим? Розбий його на два-три менших, так легше почати.</p>') : ''}
  </div><div class="btns">${sid ? _t('<button class="btn del" data-gsdel>Видалити</button>') : _t('<button class="btn" data-close>Скасувати</button>')}<button class="btn pri" data-gsok>${toTask && !t ? _t('У справи') : _t('Зберегти')}</button></div>`, { noFocus: !!sid && !toTask });
  bindClose(sh);
  const q = x => sh.querySelector(x);
  if (toTask) setTimeout(() => q('#gsd').focus(), 80);
  q('[data-gsok]').onclick = async () => {
    const title = q('#gst').value.trim(); if (!title) { toast(_t('Опиши крок')); return; }
    s.title = title; if (!sid) m.steps.push(s);
    const date = q('#gsd').value, time = q('#gsh').value;
    let task = stTask(s);
    if (task) { Object.assign(task, { title, date, time }); await save('tasks', task); if (task.gEvId || task.gOn) gPushTask(task, true); }
    else if (date) {
      task = { id: uid(), title, notes: _t`Крок цілі «${g.title}» · ${m.title}`, section: '', date, time, important: false, urgent: false, done: !!s.done, created: now(), goal: g.id, gstep: s.id };
      await save('tasks', task); s.taskId = task.id;
    }
    await saveE('goals'); closeSheet(); render(); toast(task && !t ? _t('Крок у «Справах» на ') + fmtDate(date) : _t('Збережено'));
  };
  const op = q('[data-gstopen]'); if (op) op.onclick = () => { closeSheet(); editTask(t.id); };
  const del = q('[data-gsdel]'); if (del) del.onclick = async () => { m.steps = m.steps.filter(x => x !== s); if (t) { delete t.goal; delete t.gstep; await save('tasks', t); } await saveE('goals'); closeSheet(); render(); };
}
async function toggleStep(g, mid, sid, el) {
  const m = g.ms.find(x => x.id === mid), s = m && m.steps.find(x => x.id === sid); if (!s) return;
  const before = goalProg(g).pct;
  const nd = !stDone(s); s.done = nd;
  if (nd) { spark(el); buzz(10); await penDone(el.closest('.row')); }
  const t = stTask(s); if (t) { t.done = nd; await save('tasks', t); if (t.gEvId) gPushTask(t, false); }
  await saveE('goals'); render();
  const p = goalProg(g);
  if (nd && msProg(m).full) toast(p.pct === 100 && before < 100 ? _t('Усі кроки зроблено! Дерево цілі зелене 🌳') : _t`Віху «${m.title}» пройдено, на гілці жолудь`);
}
async function goalSyncTask(t) { // a step's task was ticked in «Справи»: keep the stored step in step
  const g = goalById(t.goal); const s = g && (g.ms || []).flatMap(m => m.steps || []).find(x => x.id === t.gstep);
  if (s && s.done !== !!t.done) { s.done = !!t.done; await saveE('goals'); }
}
function goalsToday() {
  const L = XG().list.filter(g => !g.done && (g.ms || []).length).slice(0, 3); if (!L.length) return '';
  return _t`<h2>Цілі</h2><div class="list">${L.map(g => { const p = goalProg(g), nx = nextStep(g);
    return `<button class="row grow" data-glopen="${esc(g.id)}">${gRing(p.pct, 36)}<span class="main"><span class="t">${esc(g.title)}</span>${nx ? _t`<span class="gnx">Наступний маленький крок: ${esc(nx.s.title)}</span>` : _t('<span class="gnx">Усі кроки зроблено</span>')}</span></button>`; }).join('')}</div>`;
}
function goalSearch(hit) {
  const R = [];
  XG().list.forEach(g => { if (hit(g.title, g.measure, g.why, g.have)) R.push(goalRow(g)); else if ((g.ms || []).some(m => hit(m.title, (m.steps || []).map(s => s.title).join(' ')))) R.push(goalRow(g)); });
  return R.length ? _t`<h2>Цілі · ${R.length}</h2><div class="list">${R.slice(0, 20).join('')}</div>` : '';
}
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-bk]'); if (b) ui.goal = null; }, true);
document.addEventListener('click', async e => {
  const el = e.target.closest && e.target.closest('button,[role=button]'); if (!el || el.disabled) return;
  const d = el.dataset; const g = ui.goal && goalById(ui.goal);
  if (d.glopen) { ui.goal = d.glopen; if (el.closest('#sr')) { const s = sheetStack[0]; if (s) { s.el.remove(); sheetStack.shift(); } } if (ui.view === 'book' && ui.book === 'goals') { render(); window.scrollTo(0, 0); } else { ui.book = 'goals'; go('book'); } }
  else if ('glnew' in d) newGoalSheet();
  else if ('glback' in d) { ui.goal = null; render(); window.scrollTo(0, 0); }
  else if (d.gledit) smartSheet(d.gledit);
  else if (d.gldone && g) { g.done = true; g.doneAt = now(); spark(el); await saveE('goals'); render(); toast(_t('Вітаю! Ціль досягнуто 🌳')); }
  else if ('gladdm' in d && g) msSheet(g, null);
  else if (d.glms && g) msSheet(g, d.glms);
  else if (d.gladds && g) stepSheet(g, d.gladds, null);
  else if (d.glst && g) { const [m, s] = d.glst.split(':'); stepSheet(g, m, s); }
  else if (d.gltask && g) { const [m, s] = d.gltask.split(':'); stepSheet(g, m, s, true); }
  else if (d.glstep && g) { const [m, s] = d.glstep.split(':'); toggleStep(g, m, s, el); }
});
{ const prevFab = $('#fab').onclick; $('#fab').onclick = () => { if (ui.view === 'book' && ui.book === 'goals') { const g = ui.goal && goalById(ui.goal); return g ? msSheet(g, null) : newGoalSheet(); } prevFab(); }; }
/* ---------- Швидкий список на сьогодні: справи + покупки ----------
   Справи «на сьогодні» це звичайні справи з датою сьогодні (ті самі, що у «Справах» і матриці, без копій);
   «до якої години» = поле time справи. Покупки = закладка «Покупки», when 'today'.
   Додавання: кілька пунктів за раз, поділ за новим рядком, «;», словами-роздільниками і паузою в диктуванні. */
const QK_SEPS_DEF = _t('далі, наступне, наступний, потім, новий пункт');
const qkSeps = () => lsGet('qkSeps', QK_SEPS_DEF).split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
const qkPause = () => lsGet('qkPause', '1') === '1';
const qkComma = () => lsGet('qkComma', '0') === '1';
const reEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function qkSplit(text, kind) {
  let parts = String(text || '').replace(/\r/g, '').split(/\n|;|•/);
  const seps = qkSeps();
  if (seps.length) { const re = new RegExp('(?<![\\p{L}\\p{N}ʼ\'])(?:' + seps.map(reEsc).join('|') + ')(?![\\p{L}\\p{N}ʼ\'])', 'giu'); parts = parts.flatMap(p => p.split(re)); }
  if (kind === 'shop' || qkComma()) parts = parts.flatMap(p => p.split(','));
  return parts.map(p => p.replace(/^[\s,.:\-–—*]+|[\s,.:\-–—]+$/g, '').replace(/^\d+[.)]\s+/, '').trim()).filter(Boolean)
    .map(p => p[0].toUpperCase() + p.slice(1));
}
function qkParseTask(s) {
  let time = ''; let m;
  // «до 15», «до 15:30», «до 15 години», «до 3 дня»
  if (m = s.match(/(?:^|\s)до\s(\d{1,2})(?:[:.\s](\d{2}))?(?:\s?(?:год\S*))?(?:\s(ранку|вечора|дня|ночі))?(?=[\s,.!?]|$)/i)) {
    let h = +m[1]; const mm = m[2] || '00'; if (/вечора|дня/i.test(m[3] || '') && h < 12) h += 12;
    if (h < 24 && +mm < 60) { time = pad(h) + ':' + mm; s = s.replace(m[0], ' '); }
  }
  const r = parseQuick(s); if (!r.time && time) r.time = time;
  if (!r.date) r.date = todayS();
  if (!r.title) r.title = s.trim();
  return r;
}
async function qkAdd(kind, text) {
  const items = qkSplit(text, kind); if (!items.length) return 0;
  if (kind === 'shop') { items.forEach(n => X('shopping').list.push({ id: uid(), name: n, done: false, when: 'today', created: now(), cat: shopGuess(n) })); await saveX('shopping'); }
  else {
    let later = 0;
    for (const it of items) { const r = qkParseTask(it); if (r.date !== todayS()) later++;
      await save('tasks', { id: uid(), title: r.title, notes: '', section: r.section || '', date: r.date, time: r.time, important: r.important, urgent: r.urgent, done: false, created: now(), quick: true }); }
    if (later) setTimeout(() => toast(later === 1 ? _t('1 справа пішла на інший день') : later + _t(' справ пішли на інші дні')), 2700);
  }
  return items.length;
}
const qkWord = (n, kind) => kind === 'shop' ? (n === 1 ? _t('покупку') : n < 5 ? _t('покупки') : _t('покупок')) : (n === 1 ? _t('пункт') : n < 5 ? _t('пункти') : _t('пунктів'));
const qkNowHM = () => { const d = new Date(); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
const qkTasks = () => S.tasks.filter(x => x.date === todayS()).sort((a, b) => a.done - b.done || rankOf(a) - rankOf(b) || (a.time || '99').localeCompare(b.time || '99') || (b.important - a.important) || (b.urgent - a.urgent) || String(a.created || '').localeCompare(String(b.created || '')));
const qkShop = () => { const t = todayS(); return X('shopping').list.filter(x => shopWhen(x) === 'today' && (!x.done || x.doneAt === t)).sort((a, b) => a.done - b.done); };
const qkOver = () => S.tasks.filter(x => !x.done && x.date && x.date < todayS()).sort(byTaskOrder);
function qkTaskRow(t) {
  const late = !t.done && t.time && t.time < qkNowHM();
  const flags = (t.important ? _t('<span class="flag f-i">важливо</span>') : '') + (t.urgent ? _t('<span class="flag f-u">терміново</span>') : '');
  return _t`<div class="row qkrow${t.done ? ' done' : ''}" data-qktap="t:${esc(t.id)}"${t.done ? '' : ` data-rid="${esc(t.id)}"`} role="button" tabindex="0" aria-label="${esc(t.title)}: ${t.done ? _t('виконано, торкнись, щоб повернути') : _t('торкнись, щоб закреслити')}">${t.done ? '<span class="grip off"></span>' : _t('<span class="grip" aria-label="Перетягни, щоб змінити чергу">⠿</span>')}
    <span class="main"><span class="t">${esc(t.title)}</span>${flags || t.date < todayS() ? `<span class="s">${t.date < todayS() ? `<span class="over">${esc(fmtDate(t.date))}</span>` : ''}${flags}</span>` : ''}</span>
    <button class="qktime${t.time ? ' set' : ''}${late ? ' late' : ''}" data-qktime="${esc(t.id)}" aria-label="${t.time ? _t('До ') + t.time + _t(', змінити') : _t('Додати час «до»')}">${t.time ? _t('до ') + esc(t.time) : _t('+ час')}</button>
    <button class="ib qkmore" data-qkedit="${esc(t.id)}" aria-label="Редагувати справу">⋯</button></div>`;
}
const qkShopRow = x => _t`<div class="row qkrow${x.done ? ' done' : ''}" data-qktap="s:${esc(x.id)}" data-rx="shopping:${esc(x.id)}" role="button" tabindex="0" aria-label="${esc(x.name)}: ${x.done ? _t('куплено, торкнись, щоб повернути') : _t('торкнись, щоб закреслити')}"><span class="grip" aria-label="Перетягни, щоб змінити порядок">⠿</span>${shopDot(x)}
    <span class="main"><span class="t">${esc(x.name)}</span></span><button class="ib qkmore" data-qkshopedit="${esc(x.id)}" aria-label="Змінити покупку">⋯</button></div>`;
const qkBar = (kind, ph) => _t`<div class="qkadd" data-qkbar="${kind}"><textarea class="in" id="qk-${kind}" rows="1" placeholder="${esc(ph)}" enterkeyhint="enter"></textarea>
    <button class="ib qkmic" data-qkmic="${kind}" aria-label="Надиктувати">${ICON.mic}</button><button class="btn pri qkgo" data-qkadd="${kind}">Додати</button>
    <div class="qkpv" id="qkpv-${kind}"></div></div>`;
function qkSection(kind, full) {
  if (kind === 'task') {
    const L = qkTasks(), left = L.filter(x => !x.done).length;
    const ov = full ? qkOver() : [];
    return `<section class="qksec"><h2>${full ? _t('Справи на сьогодні') : _t('<button class="qklink" data-qkopen="task">Справи на сьогодні ›</button>')}<small>${L.length ? (left ? _t`залишилось ${left} з ${L.length}` : _t('усе зроблено')) : ''}</small></h2>
      ${qkBar('task', _t('Що зробити сьогодні?'))}
      ${listOr(L.map(qkTaskRow), _t('Порожньо. Надиктуй кілька справ одразу: між ними скажи «далі» або зроби паузу.'))}
      ${ov.length ? _t`<h2 style="color:var(--acc)">Не встиг раніше<small>${ov.length}</small></h2>${listOr(ov.map(qkTaskRow), '')}<button class="btn" data-qkmoveall style="width:100%;margin-top:8px">Перенести всі на сьогодні</button>` : ''}</section>`;
  }
  const L = qkShop(), left = L.filter(x => !x.done).length;
  return `<section class="qksec"><h2>${full ? _t('Покупки на сьогодні') : _t('<button class="qklink" data-qkopen="shop">Купити сьогодні ›</button>')}<small>${L.length ? (left ? _t`ще ${left} з ${L.length}` : _t('усе куплено')) : ''}</small></h2>
    ${qkBar('shop', _t('Що купити? Хліб, молоко…'))}
    ${full && L.length ? shopBar(L) : ''}${shopList(L, qkShopRow, _t('Список покупок порожній.'), { filter: full })}
    ${full && L.some(x => x.done) ? _t`<div class="two" style="margin-top:8px"><button class="btn" data-shopspent>Записати витрату</button><button class="btn" data-qkshopclear>Прибрати куплене</button></div>` : ''}</section>`;
}
function vQuick() {
  return _t`<div class="qkhead"><p class="qhint" style="margin:0">Торкнись пункту, і перо його закреслить; ще раз, і він повернеться. Ці справи ті самі, що у «Справах» і матриці.</p>
    <button class="ib" data-qkset aria-label="Налаштування швидкого списку">⚙</button></div>
    ${qkSection('task', true)}<div id="qk-shop-anchor"></div>${qkSection('shop', true)}`;
}
const quickToday = () => qkSection('task', false) + (plugOn('shopping') ? qkSection('shop', false) : '');
function qkTimeSheet(id) {
  const t = S.tasks.find(x => x.id === id); if (!t) return;
  const h = new Date().getHours(); const rel = [1, 2, 3].map(n => [pad(Math.min(23, h + n)) + ':' + pad(new Date().getMinutes()), _t`+${n} год`]);
  const fixed = ['10:00', '12:00', '13:00', '15:00', '17:00', '18:00', '19:00', '21:00'].map(x => [x, x]);
  const sh = openSheet(_t`${sheetHead(_t('До якої години?'))}<div class="sb"><p class="qhint" style="margin:0">${esc(t.title)}</p>
    <div class="qkchips">${[...rel, ...fixed].map(([v, n]) => `<button class="chip${t.time === v ? ' on' : ''}" data-v="${v}">${n}</button>`).join('')}</div>
    <label class="fld"><span>Свій час</span><input class="in" type="time" id="qkt" value="${esc(t.time || '')}"></label></div>
    <div class="btns"><button class="btn" data-v="">Без часу</button><button class="btn pri" data-ok>Готово</button></div>`);
  bindClose(sh);
  const set = async v => { t.time = v; await save('tasks', t); closeSheet(); render(); if (t.gEvId) gPushTask(t, false); toast(v ? _t('До ') + v : _t('Без часу')); };
  sh.querySelectorAll('[data-v]').forEach(b => b.onclick = () => set(b.dataset.v));
  sh.querySelector('[data-ok]').onclick = () => set(sh.querySelector('#qkt').value);
}
function qkShopSheet(id) {
  const x = X('shopping').list.find(x => x.id === id); if (!x) return;
  const sh = openSheet(_t`${sheetHead(_t('Покупка'))}<div class="sb"><label class="fld"><span>Назва</span><input class="in" id="qkn" value="${esc(x.name)}" enterkeyhint="done"></label>
    <label class="fld"><span>Група</span><select class="in" id="qkg">${shopGroups().map(g => `<option value="${esc(g.k)}"${shopCat(x) === g.k ? ' selected' : ''}>${esc(g.name)}</option>`).join('')}</select></label></div>
    <div class="btns"><button class="btn del" data-del>Видалити</button><button class="btn" data-later>У довгострокові</button><button class="btn pri" data-ok>Зберегти</button></div>`);
  bindClose(sh);
  const fin = async msg => { await saveX('shopping'); closeSheet(); render(); if (msg) toast(msg); };
  sh.querySelector('[data-ok]').onclick = () => { const v = sh.querySelector('#qkn').value.trim(); if (v) x.name = v; const g = sh.querySelector('#qkg').value; if (g !== shopCat(x) || x.cat) shopLearn(x, g); fin(); };
  sh.querySelector('#qkn').onkeydown = e => { if (e.key === 'Enter') sh.querySelector('[data-ok]').click(); };
  sh.querySelector('[data-later]').onclick = () => { x.when = 'later'; fin(_t('Перенесено в довгострокові')); };
  sh.querySelector('[data-del]').onclick = () => { X('shopping').list = X('shopping').list.filter(y => y.id !== id); fin(_t('Видалено')); };
}
function qkSettings() {
  const sh = openSheet(_t`${sheetHead(_t('Швидкий список'))}<div class="sb">
    <label class="fld"><span>Слова, після яких починається новий пункт (через кому)</span><textarea class="in" id="qks" rows="2">${esc(qkSeps().join(', '))}</textarea></label>
    <p class="qhint" style="margin:-4px 0 0">Наприклад, кажеш: «купити ялинку <b>далі</b> побілити стелю <b>далі</b> зварити їсти до 18», і буде три справи. Новий рядок і «;» теж розділяють.</p>
    <label class="row" style="border:1px solid var(--line);border-radius:12px"><input type="checkbox" id="qkp" ${qkPause() ? 'checked' : ''} style="width:22px;height:22px"><span class="main"><span class="t">Пауза в диктуванні = новий пункт</span><span class="s"><span>мікрофон слухає далі, доки не натиснеш його ще раз</span></span></span></label>
    <label class="row" style="border:1px solid var(--line);border-radius:12px"><input type="checkbox" id="qkc" ${qkComma() ? 'checked' : ''} style="width:22px;height:22px"><span class="main"><span class="t">Кома теж розділяє справи</span><span class="s"><span>у покупках кома розділяє завжди</span></span></span></label>
    <p class="qhint" style="margin:0">Час «до»: скажи «до 15» чи «до 15:30», або торкнись ⏱ біля справи. Слова «завтра», «важливо», «терміново» теж розуміє.</p></div>
    <div class="btns"><button class="btn" data-def>Як було</button><button class="btn pri" data-ok>Зберегти</button></div>`);
  bindClose(sh);
  sh.querySelector('[data-def]').onclick = () => { sh.querySelector('#qks').value = QK_SEPS_DEF; };
  sh.querySelector('[data-ok]').onclick = () => { lsSet('qkSeps', sh.querySelector('#qks').value.split(',').map(s => s.trim()).filter(Boolean).join(', ')); lsSet('qkPause', sh.querySelector('#qkp').checked ? '1' : '0'); lsSet('qkComma', sh.querySelector('#qkc').checked ? '1' : '0'); closeSheet(); render(); toast(_t('Збережено')); };
}
// live preview of how the text will be split
function qkPreview(kind) {
  const ta = $('#qk-' + kind), pv = $('#qkpv-' + kind); if (!ta || !pv) return;
  const items = qkSplit(ta.value, kind);
  ta.style.height = 'auto'; ta.style.height = Math.min(160, ta.scrollHeight + 2) + 'px';
  pv.innerHTML = items.length > 1 || (items.length && kind === 'task') ? items.map(s => { if (kind !== 'task') return `<span>${esc(s)}</span>`; const r = qkParseTask(s); return `<span>${esc(r.title)}${r.time ? _t` <b>до ${esc(r.time)}</b>` : ''}${r.date !== todayS() ? ` <b>${esc(fmtDate(r.date))}</b>` : ''}</span>`; }).join('') : '';
  const go = document.querySelector(`[data-qkadd="${kind}"]`); if (go) go.textContent = items.length > 1 ? _t`Додати ${items.length}` : _t('Додати');
}
async function qkSubmit(kind) {
  const ta = $('#qk-' + kind); if (!ta) return;
  const n = await qkAdd(kind, ta.value); if (!n) { ta.focus(); toast(kind === 'shop' ? _t('Напиши, що купити') : _t('Напиши або надиктуй справу')); return; }
  ta.value = ''; QK.keep = null; render(); toast(_t`Додано ${n} ${qkWord(n, kind)}`);
}
// dictation: each pause ends a recognition session → one line → one item; listens again until the mic is tapped
const QK = { rec: null, kind: null, stop: false, empty: 0, keep: null };
function qkMic(kind, btn) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const ta = $('#qk-' + kind);
  if (QK.rec) { QK.stop = true; try { QK.rec.stop(); } catch (e) {} return; }
  if (!SR) { ta && ta.focus(); toast(_t('Натисни мікрофон на клавіатурі й диктуй')); return; }
  QK.kind = kind; QK.stop = false; QK.empty = 0;
  const startOne = () => {
    const r = new SR(); QK.rec = r; r.lang = LOC; r.interimResults = true; r.continuous = false;
    let got = '';
    r.onresult = ev => { const res = [...ev.results]; got = res.map(x => x[0].transcript).join(' ').trim(); const pv = $('#qkpv-' + kind); if (pv && !res[res.length - 1].isFinal) pv.innerHTML = `<span class="qklive">${esc(got)}…</span>`; };
    r.onerror = ev => { if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') { QK.stop = true; toast(_t('Немає доступу до мікрофона')); } };
    r.onend = async () => {
      const t = $('#qk-' + kind);
      if (got && t) { const pre = t.value.trim() ? '\n' : ''; t.value = t.value.replace(/\s+$/, '') + pre + got; inkFlash(t); qkPreview(kind); QK.empty = 0; } else QK.empty++;
      const b = document.querySelector(`[data-qkmic="${kind}"]`);
      if (!QK.stop && qkPause() && QK.empty < 2 && t) { try { startOne(); return; } catch (e) {} }
      QK.rec = null; if (b) b.classList.remove('live');
      if (t && t.value.trim()) qkSubmit(kind); else qkPreview(kind);
    };
    try { r.start(); } catch (e) { QK.rec = null; }
    const b = document.querySelector(`[data-qkmic="${kind}"]`); if (b) b.classList.add('live');
  };
  startOne(); toast(qkPause() ? _t('Слухаю. Пауза = новий пункт, ще раз мікрофон = готово') : _t('Слухаю'));
}
async function qkToggle(code, row) {
  const [k, id] = [code.slice(0, 1), code.slice(2)];
  if (k === 't') {
    const t = S.tasks.find(x => x.id === id); if (!t) return;
    t.done = !t.done;
    if (t.done) { spark(row); await penDone(row); }
    await save('tasks', t); render(); if (t.gEvId) gPushTask(t, false);
    if (typeof goalSyncTask === 'function') try { goalSyncTask(t); } catch (e) {}
  } else {
    const x = X('shopping').list.find(x => x.id === id); if (!x) return;
    x.done = !x.done; x.doneAt = x.done ? todayS() : '';
    if (x.done) await penDone(row);
    await saveX('shopping'); render();
  }
}
document.addEventListener('click', async e => {
  const el = e.target.closest('button,[role=button]'); if (!el) return;
  const d = el.dataset;
  if (d.qktap) { await qkToggle(d.qktap, el); }
  else if (d.qktime) qkTimeSheet(d.qktime);
  else if (d.qkedit) editTask(d.qkedit);
  else if (d.qkshopedit) qkShopSheet(d.qkshopedit);
  else if (d.qkadd) qkSubmit(d.qkadd);
  else if (d.qkmic) qkMic(d.qkmic, el);
  else if ('qkset' in d) qkSettings();
  else if (d.qkopen) { ui.qkFocus = d.qkopen === 'shop' ? 'shop' : ''; go('quick'); }
  else if ('qkmoveall' in d) { for (const t of qkOver()) { t.date = todayS(); await save('tasks', t); } render(); toast(_t('Перенесено на сьогодні')); }
  else if ('qkshopclear' in d) { X('shopping').list = X('shopping').list.filter(x => !(x.done && shopWhen(x) === 'today')); await saveX('shopping'); render(); }
});
document.addEventListener('keydown', e => {
  const r = e.target.closest && e.target.closest('[data-qktap]');
  if (r && e.target === r && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); r.click(); return; }
  const m = e.target.id && e.target.id.match(/^qk-(task|shop)$/);
  // Enter on a phone keyboard adds; Shift+Enter (or several lines pasted) keeps a new line
  if (m && e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); qkSubmit(m[1]); }
});
document.addEventListener('input', e => { const m = e.target.id && e.target.id.match(/^qk-(task|shop)$/); if (m) qkPreview(m[1]); });
// keep half-typed text when the page re-renders (weather, sync, minute tick)
function qkKeep() { const a = document.activeElement; QK.keep = ['task', 'shop'].map(k => { const t = $('#qk-' + k); return t && t.value ? [k, t.value, a === t ? [t.selectionStart, t.selectionEnd] : null] : null; }).filter(Boolean); }
function qkRestore() { if (!QK.keep) return; for (const [k, v, sel] of QK.keep) { const t = $('#qk-' + k); if (!t) continue; t.value = v; qkPreview(k); if (sel) { t.focus(); try { t.setSelectionRange(sel[0], sel[1]); } catch (e) {} } } QK.keep = null; }
function qkAfter(v) {
  qkRestore();
  if (v === 'quick' && ui.qkFocus === 'shop') { ui.qkFocus = ''; const a = $('#qk-shop-anchor'); if (a) setTimeout(() => a.scrollIntoView({ block: 'start', behavior: 'smooth' }), 80); }
}

/* ---------- own order: drag a task by its grip (matrix: up/down and into another square; quick list: up/down) ----------
   One global number t.rank per task, so the matrix, «Справи», «Сьогодні» and the quick list all show the same queue. */
const RD = (() => {
  let st = null;
  const scopeOf = row => row.closest('.mx') || row.closest('.sgwrap') || row.parentElement;
  function start(row, x, y) {
    if (st) cancel();
    const r = row.getBoundingClientRect(); const g = row.cloneNode(true);
    g.className = 'row ghost rdghost'; g.style.cssText = `position:fixed;left:0;top:0;margin:0;width:${r.width}px`; document.body.appendChild(g);
    st = { row, id: row.dataset.rid, rx: row.dataset.rx, g, ox: x - r.left, oy: y - r.top, scope: scopeOf(row), mx: !!row.closest('.mx'), moved: false };
    row.classList.add('rdhole'); try { buzz(15); } catch (e) {}
    move(x, y);
  }
  function move(x, y) {
    if (!st) return;
    st.g.style.transform = `translate(${x - st.ox}px,${y - st.oy}px)`;
    if (y < 90) window.scrollBy(0, -14); else if (y > innerHeight - 120) window.scrollBy(0, 14);
    const el = document.elementFromPoint(x, y); if (!el) return;
    const tr = el.closest(st.rx ? '[data-rx]' : '[data-rid]');
    const blk = !st.mx && st.rx && el.closest('.sgblk');
    if (tr && tr !== st.row && st.scope.contains(tr) && (!st.rx || tr.parentElement === st.row.parentElement || (blk && st.scope.contains(blk)))) {
      const b = tr.getBoundingClientRect(); const after = y > b.top + b.height / 2;
      if (after ? tr.nextElementSibling !== st.row : tr.previousElementSibling !== st.row) { tr.parentElement.insertBefore(st.row, after ? tr.nextSibling : tr); st.moved = true; }
    } else if (blk && st.scope.contains(blk) && blk !== st.row.closest('.sgblk')) { // в іншу групу покупок (на заголовок чи порожнє місце)
      const l = blk.querySelector('.sgl'); l.insertBefore(st.row, y < l.getBoundingClientRect().top + 10 ? l.firstChild : null); st.moved = true;
    } else if (st.mx) {
      const q = el.closest('.q');
      if (q && q !== st.row.parentElement) { const em = q.querySelector('.empty'); q.insertBefore(st.row, em || null); st.moved = true; }
    }
    if (st.mx) document.querySelectorAll('.q').forEach(z => z.classList.toggle('over', z === st.row.parentElement));
  }
  function cancel() { if (!st) return; st.g.remove(); st.row.classList.remove('rdhole'); document.querySelectorAll('.q.over').forEach(z => z.classList.remove('over')); st = null; render(); }
  async function end() {
    if (!st) return; const s = st; st = null; RD.last = Date.now();
    s.g.remove(); s.row.classList.remove('rdhole'); document.querySelectorAll('.q.over').forEach(z => z.classList.remove('over'));
    if (s.rx) { // bookmark lists (shopping, habits): the order is the array order
      const [k, id] = s.rx.split(':'); const L = X(k).list; const it = L.find(x => x.id === id); if (!it) return render();
      const nb = (el, dir) => { while ((el = el && el[dir]) && !el.dataset.rx); return el && el.dataset.rx.split(':')[1]; };
      const nx = nb(s.row, 'nextElementSibling'), pv = nb(s.row, 'previousElementSibling');
      L.splice(L.indexOf(it), 1);
      const at = nx ? L.findIndex(x => x.id === nx) : pv ? L.findIndex(x => x.id === pv) + 1 : -1;
      if (at >= 0) L.splice(at, 0, it); else L.push(it);
      const gb = k === 'shopping' && s.row.closest('.sgblk'); let gmsg = '';
      if (gb && gb.dataset.sg !== shopCat(it)) { shopLearn(it, gb.dataset.sg); gmsg = _t('Тепер у групі «') + shopGroup(gb.dataset.sg).name + '»'; }
      await saveX(k); render(); if (gmsg) toast(gmsg); else if (s.moved) toast(_t('Порядок змінено')); return;
    }
    const t = S.tasks.find(x => x.id === s.id); if (!t) return render();
    const box = s.row.parentElement; const ids = [...box.querySelectorAll(':scope > [data-rid]')].map(r => r.dataset.rid);
    const i = ids.indexOf(t.id);
    // tasks never moved get numbers now, in the order they are shown, after everything already ordered
    let max = Math.max(0, ...S.tasks.filter(x => typeof x.rank === 'number').map(x => x.rank));
    const changed = new Set();
    for (const id of ids) { if (id === t.id) continue; const x = S.tasks.find(y => y.id === id); if (x && typeof x.rank !== 'number') { max += 1000; x.rank = max; changed.add(x); } }
    const rk = id => { const x = S.tasks.find(y => y.id === id); return x ? x.rank : undefined; };
    const p = i > 0 ? rk(ids[i - 1]) : undefined, n = i < ids.length - 1 ? rk(ids[i + 1]) : undefined;
    t.rank = p != null && n != null ? (p + n) / 2 : p != null ? p + 1000 : n != null ? n - 1000 : (typeof t.rank === 'number' ? t.rank : 0);
    changed.add(t);
    let msg = '';
    if (s.mx) { const q = s.row.closest('.q'); const Q = q && QUADS.find(z => z.k === +q.dataset.q);
      if (Q && (!!t.important !== Q.i || !!t.urgent !== Q.u)) { t.important = Q.i; t.urgent = Q.u; msg = _t('Тепер: ') + Q.name; } }
    for (const x of changed) await save('tasks', x);
    render(); if (msg) toast(msg); else if (s.moved) toast(i === 0 ? _t('Першою в черзі') : _t('Черга змінена'));
  }
  // grip: drag at once, by mouse, pen or finger (touch-action:none on the grip keeps the page from scrolling)
  document.addEventListener('pointerdown', e => {
    const gp = e.target.closest && e.target.closest('.grip:not(.off)'); if (!gp || e.button > 0 || sheetStack.length) return;
    const row = gp.closest('[data-rid],[data-rx]'); if (!row) return;
    e.preventDefault(); try { gp.setPointerCapture(e.pointerId); } catch (er) {}
    start(row, e.clientX, e.clientY); st.pid = e.pointerId;
  });
  document.addEventListener('pointermove', e => { if (st && st.pid === e.pointerId) { e.preventDefault(); move(e.clientX, e.clientY); } });
  document.addEventListener('pointerup', e => { if (st && st.pid === e.pointerId) end(); });
  document.addEventListener('pointercancel', e => { if (st && st.pid === e.pointerId) cancel(); });
  // a tap on the grip, or the click that ends a drag, must not tick the task
  document.addEventListener('click', e => { if ((e.target.closest && e.target.closest('.grip')) || Date.now() - (RD.last || 0) < 400) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
  return { start, move, end, cancel, last: 0 };
})();

/* ---------- projects: a task that holds subtasks (t.proj, t.pcolor; subtask t.parent) ---------- */
const ICON_PROJ = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M8 13h8M8 16h5"/></svg>';
const projById = id => id ? S.tasks.find(x => x.id === id && x.proj) : null;
const projKids = id => S.tasks.filter(x => x.parent === id);
const projProg = id => { const k = projKids(id); return { n: k.length, d: k.filter(x => x.done).length }; };
const byProj = (a, b) => (a.date || '9999').localeCompare(b.date || '9999') || (b.important - a.important) || (b.urgent - a.urgent) || (a.created || '').localeCompare(b.created || '');
const projColor = p => p && p.pcolor || 'var(--q2)';
function projNextColor() { const used = new Set(S.tasks.filter(x => x.proj && !x.done).map(x => x.pcolor)); return SEC_COLORS.find(c => !used.has(c)) || SEC_COLORS[S.tasks.filter(x => x.proj).length % SEC_COLORS.length]; }
const projPill = id => { const p = projById(id); return p ? `<span class="projpill" style="--pc:${esc(projColor(p))}">${ICON_PROJ}${esc(p.title)}</span>` : ''; };
const projBar = (pg, c) => `<span class="pbar" style="--pc:${esc(c)}"><i style="width:${pg.n ? Math.round(pg.d / pg.n * 100) : 0}%"></i></span>`;
function projRow(t, opts = {}) {
  const pg = projProg(t.id); const c = projColor(t); const over = t.date && !t.done && t.date < todayS();
  const meta = [`<span class="pcount">${pg.d}/${pg.n}</span>`];
  if (t.date && !opts.noDate) meta.push(`<span class="${over ? 'over' : ''}">${esc(fmtDate(t.date))}${t.time ? ' ' + esc(t.time) : ''}</span>`);
  if (!opts.noSec && t.section) meta.push(secPill(t.section));
  if (!opts.noFlags) { if (t.important) meta.push(_t('<span class="flag f-i">важливо</span>')); if (t.urgent) meta.push(_t('<span class="flag f-u">терміново</span>')); }
  const next = projKids(t.id).filter(x => !x.done).sort(byTaskOrder);
  const exp = ui.pexp && ui.pexp.has(t.id);
  return `<div class="row prow${t.done ? ' done' : ''}" data-prow="${esc(t.id)}" style="--pc:${esc(c)}">
    <button class="chk" data-ptoggle="${esc(t.id)}" aria-label="${t.done ? _t('Відкрити проєкт знову') : _t('Закрити проєкт')}"><i></i></button>
    <div class="main" data-open-proj="${esc(t.id)}" role="button" tabindex="0"><span class="t">${ICON_PROJ}${esc(t.title)}</span>
    <span class="s">${meta.map(m => '<span>' + m + '</span>').join('')}</span>${projBar(pg, c)}${!exp && next[0] && !t.done ? _t`<span class="pnext">далі: ${esc(next[0].title)}</span>` : ''}</div>
    ${pg.n && !t.done ? _t`<button class="ib pexp${exp ? ' on' : ''}" data-pexp="${esc(t.id)}" aria-label="${exp ? _t('Згорнути') : _t('Розгорнути')} підсправи">${ICON.r}</button>` : ''}</div>` +
    (exp && !t.done ? `<div class="psub" style="--pc:${esc(c)}">${next.map(x => taskRow(x, { noProj: true, noSec: true })).join('') || _t('<div class="empty" style="padding:8px 12px">Усі підсправи виконано</div>')}</div>` : '');
}
function vProject() {
  const p = projById(ui.proj); if (!p) { ui.proj = null; return vTasks(); }
  const kids = projKids(p.id); const open = kids.filter(x => !x.done).sort(byTaskOrder); const done = kids.filter(x => x.done).sort((a, b) => (b.updated || '').localeCompare(a.updated || ''));
  const pg = { n: kids.length, d: done.length }; const c = projColor(p);
  const meta = [p.date ? esc(fmtDate(p.date)) + (p.time ? ' ' + esc(p.time) : '') : '', p.section ? secPill(p.section) : '', p.important ? _t('<span class="flag f-i">важливо</span>') : '', p.urgent ? _t('<span class="flag f-u">терміново</span>') : ''].filter(Boolean);
  const comma = lsGet('qkComma', '0') === '1';
  return _t`<div class="chips"><button class="chip" data-pback>${ICON.l.replace('<svg', '<svg width="18" height="18"')}Усі справи</button><button class="chip" data-pedit="${esc(p.id)}">Змінити</button><button class="chip" data-pshare="${esc(p.id)}">${IC.share.replace('<svg', '<svg width="16" height="16"')}Поділитися</button></div>
    <div class="phead${p.done ? ' done' : ''}" style="--pc:${esc(c)}"><button class="chk" data-ptoggle="${esc(p.id)}" aria-label="${p.done ? _t('Відкрити проєкт знову') : _t('Закрити проєкт')}"><i></i></button>
      <div class="main" data-pedit="${esc(p.id)}" role="button" tabindex="0"><b>${esc(p.title)}</b>${meta.length ? `<span class="s">${meta.map(m => '<span>' + m + '</span>').join('')}</span>` : ''}
      <span class="pline">${projBar(pg, c)}<span class="pcount">${pg.n ? _t`${pg.d} з ${pg.n}` : _t('ще без підсправ')}</span></span>${p.notes ? `<span class="pv">${esc(p.notes)}</span>` : ''}</div></div>
    <div class="padd"><textarea class="in" id="pq" rows="2" placeholder="Додай підсправи: кожна з нового рядка, або через ; чи слова «далі», «потім»"></textarea>
      <div class="padd-b"><button class="recbtn" id="pqmic" aria-label="Диктувати підсправи">${ICON.mic}</button><button class="btn pri" data-padd="${esc(p.id)}" style="flex:1">Додати</button></div>
      <div id="pqst" class="qhint" style="margin-top:6px">${SR_OK() ? _t('Мікрофон: диктуй, пауза = нова підсправа') : _t('Пиши або диктуй з клавіатури')}</div>
      <label class="pcomma"><input type="checkbox" id="pqcomma" ${comma ? 'checked' : ''}> кома теж розділяє</label><div id="pqpv"></div></div>
    <h2>Зробити · ${open.length}</h2>${listOr(open.map(x => taskRow(x, { noProj: true, noSec: true })), kids.length ? _t('Усе зроблено. Проєкт закрито.') : _t('Підсправ поки немає. Додай їх списком вище або кнопкою +.'))}
    ${done.length ? _t`<h2>Виконано · ${done.length}</h2>${listOr(done.map(x => taskRow(x, { noProj: true, noSec: true })), '')}` : ''}
    <p class="qhint">Кожна підсправа сама собі справа: дай їй дату, «важливо» чи «терміново», і вона з'явиться в «Сьогодні», календарі та матриці з міткою проєкту. Коли викреслиш усі, проєкт закриється сам.</p>`;
}
const SR_OK = () => !!(window.SpeechRecognition || window.webkitSpeechRecognition);
function projSplit(text, comma) {
  const sep = new RegExp(`\\n|;${comma ? '|,' : ''}|\\s+(?:далі|потім|наступна|наступне|наступний)\\s+`, 'i');
  return String(text || '').split(sep).map(x => x.replace(/^[\s\-–—•*·\d.)]+/, '').replace(/[\s.]+$/, '').trim()).filter(x => x.length > 1).map(x => x[0].toUpperCase() + x.slice(1)).slice(0, 60);
}
function projPreview() {
  const ta = $('#pq'), pv = $('#pqpv'); if (!ta || !pv) return;
  const L = projSplit(ta.value, $('#pqcomma')?.checked);
  pv.innerHTML = L.length > 1 ? _t`<div class="qhint" style="margin-top:6px">Буде ${L.length}: ${L.map(x => '«' + esc(x) + '»').join(', ')}</div>` : '';
}
async function projAddMany(pid) {
  const p = projById(pid); const ta = $('#pq'); if (!p || !ta) return;
  await inkQueue; const L = projSplit(ta.value, $('#pqcomma')?.checked);
  if (!L.length) { ta.focus(); toast(_t('Напиши хоча б одну підсправу')); return; }
  for (const title of L) await save('tasks', { id: uid(), title: title.slice(0, 300), notes: '', section: p.section || '', date: '', time: '', important: false, urgent: false, done: false, created: now(), parent: p.id });
  if (p.done) { p.done = false; await save('tasks', p); }
  PQ.stop(); render(); toast(L.length === 1 ? _t('Додано підсправу') : _t`Додано підсправ: ${L.length}`);
}
const PQ = { rec: null, stop() { try { PQ.rec && PQ.rec.stop(); } catch (e) {} PQ.rec = null; } };
function projDictate(btn) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition; const ta = $('#pq'), st = $('#pqst');
  if (!SR) { ta.focus(); return; }
  if (PQ.rec) { PQ.stop(); return; }
  const r = new SR(); PQ.rec = r; r.lang = LOC; r.interimResults = true; r.continuous = true;
  r.onresult = e => { let interim = ''; for (let i = e.resultIndex; i < e.results.length; i++) { const x = e.results[i]; if (x.isFinal) { const tx = x[0].transcript.trim(); if (tx) { if (ta.value.trim() && !/\n$/.test(ta.value)) ta.value += '\n'; inkType(ta, tx).then(projPreview); } } else interim += x[0].transcript; } st.textContent = interim ? '…' + interim : _t('Слухаю… пауза = нова підсправа'); };
  r.onerror = e => { st.textContent = e.error === 'not-allowed' ? _t('Немає доступу до мікрофона') : _t('Не почув, натисни ще раз'); };
  r.onend = () => { btn.classList.remove('live'); if (PQ.rec === r) PQ.rec = null; if (/Слухаю|…/.test(st.textContent)) st.textContent = _t('Натисни мікрофон, щоб продовжити, або «Додати»'); };
  try { r.start(); btn.classList.add('live'); st.textContent = _t('Слухаю… пауза = нова підсправа'); } catch (e) { PQ.rec = null; }
}
// after a task changed: a project closes itself when every subtask is done, and reopens when one is reopened
async function projAfter(t) {
  const p = t && projById(t.parent); if (!p) return;
  const pg = projProg(p.id);
  if (pg.n && pg.d === pg.n && !p.done) { p.done = true; await save('tasks', p); toast(_t`Проєкт «${p.title}» виконано`); }
  else if (pg.d < pg.n && p.done) { p.done = false; await save('tasks', p); }
}
async function projToggle(id, el) {
  const p = projById(id); if (!p) return;
  const open = projKids(id).filter(x => !x.done);
  if (!p.done && open.length && !await confirmBox(_t`Закрити проєкт і позначити виконаними ще ${open.length} ${open.length === 1 ? _t('підсправу') : open.length < 5 ? _t('підсправи') : _t('підсправ')}?`, _t('Закрити'), false)) return;
  p.done = !p.done;
  if (p.done) { spark(el); await penDone(el.closest('.row,.phead')); for (const k of open) { k.done = true; await save('tasks', k); if (k.gEvId) gPushTask(k, false); } }
  await save('tasks', p); render(); if (p.gEvId) gPushTask(p, false);
}
function projFields(t, kids) {
  const projs = S.tasks.filter(x => x.proj && x.id !== t.id && (!x.done || x.id === t.parent)).sort(byProj);
  return _t`<input type="hidden" name="pkind" value="${t.proj ? 'proj' : 'task'}"><input type="hidden" name="pcolor" value="${esc(t.pcolor || projNextColor())}">
    <div class="seg pkind"><button type="button" data-pk="task" class="${t.proj ? '' : 'on'}">Звичайна справа</button><button type="button" data-pk="proj" class="${t.proj ? 'on' : ''}">${ICON_PROJ.replace('<svg', '<svg width="16" height="16" style="vertical-align:-3px;margin-right:4px"')}Проєкт з підсправами</button></div>
    <div class="pk-proj"><div class="pcols">${SEC_COLORS.map(c => _t`<button type="button" class="pcol" data-pc="${c}" style="background:${c}" aria-label="Колір мітки"></button>`).join('')}</div>
      <div class="qhint">${kids.length ? _t`Підсправ: ${kids.length}. Якщо зробити звичайною справою, вони стануть окремими справами.` : _t('Підсправи додаси списком на екрані проєкту.')}</div></div>
    <label class="fld pk-task"><span>Входить у проєкт</span><select class="in" name="parent"><option value="">Ні, окрема справа</option>${projs.map(x => `<option value="${esc(x.id)}"${x.id === t.parent ? ' selected' : ''}>${esc(x.title)}</option>`).join('')}</select></label>`;
}
function projFieldsBind(sh, t) {
  const kind = sh.querySelector('[name=pkind]'), col = sh.querySelector('[name=pcolor]');
  const upd = () => { const pr = kind.value === 'proj'; sh.querySelector('.pk-proj').style.display = pr ? '' : 'none'; sh.querySelector('.pk-task').style.display = pr ? 'none' : ''; const qh = sh.querySelector('#qh'); if (qh) qh.style.display = pr ? 'none' : ''; sh.querySelectorAll('[data-pk]').forEach(b => b.classList.toggle('on', b.dataset.pk === kind.value)); sh.querySelectorAll('[data-pc]').forEach(b => b.classList.toggle('on', b.dataset.pc === col.value)); const h = sh.querySelector('.sh b'); if (h && !t.title) h.textContent = pr ? _t('Новий проєкт') : _t('Нова справа'); };
  sh.querySelectorAll('[data-pk]').forEach(b => b.onclick = () => { kind.value = b.dataset.pk; upd(); });
  sh.querySelectorAll('[data-pc]').forEach(b => b.onclick = () => { col.value = b.dataset.pc; upd(); });
  upd();
}
async function projFieldsSave(t, fd, kids) {
  if (fd.get('pkind') === 'proj') { t.proj = true; t.pcolor = fd.get('pcolor') || projNextColor(); delete t.parent; return true; }
  if (t.proj && kids.length) {
    if (!await confirmBox(_t`Зробити «${t.title}» звичайною справою? ${kids.length} ${kids.length === 1 ? _t('підсправа стане окремою справою') : _t('підсправ стануть окремими справами')}.`, _t('Так'), false)) return false;
    for (const k of kids) { delete k.parent; await save('tasks', k); }
  }
  delete t.proj; delete t.pcolor;
  const par = String(fd.get('parent') || ''); if (par && par !== t.id) t.parent = par; else delete t.parent;
  return true;
}
function projDelete(p) {
  const kids = projKids(p.id);
  const sh = openSheet(_t`${sheetHead(_t('Видалити проєкт'))}<div class="sb"><p style="margin:0">У проєкті «${esc(p.title)}» ${kids.length} ${kids.length === 1 ? _t('підсправа') : kids.length < 5 ? _t('підсправи') : _t('підсправ')}. Що з ними зробити?</p></div>
    <div class="menu"><button data-pd="keep">${ICON.task}Залишити як окремі справи</button><button data-pd="all" style="color:var(--acc)">${ICON.x}Видалити разом з підсправами</button></div>`);
  bindClose(sh);
  sh.querySelectorAll('[data-pd]').forEach(b => b.onclick = async () => {
    for (const k of kids) { if (b.dataset.pd === 'all') { await gTaskRemoved(k); await remove('tasks', k.id); } else { delete k.parent; await save('tasks', k); } }
    await gTaskRemoved(p); await remove('tasks', p.id); if (ui.proj === p.id) ui.proj = null;
    while (sheetStack.length) closeSheet(); render(); toast(_t('Проєкт видалено'));
  });
}
function projShare(id) {
  const p = projById(id); if (!p) return;
  const L = projKids(id).sort((a, b) => a.done - b.done || byTaskOrder(a, b));
  shareList({ kind: 'tasks', title: p.title, items: L.map(taskItem) });
}
document.addEventListener('click', async e => {
  const el = e.target.closest('button,[role=button]'); if (!el) return; const d = el.dataset;
  if (d.ptoggle) { e.stopPropagation(); await projToggle(d.ptoggle, el); }
  else if (d.openProj) { ui.proj = d.openProj; if (ui.view !== 'tasks') go('tasks'); else { render(); window.scrollTo(0, 0); } }
  else if (d.pexp) { ui.pexp = ui.pexp || new Set(); ui.pexp.has(d.pexp) ? ui.pexp.delete(d.pexp) : ui.pexp.add(d.pexp); render(); }
  else if ('pback' in d) { PQ.stop(); ui.proj = null; render(); window.scrollTo(0, 0); }
  else if (d.pedit) editTask(d.pedit);
  else if (d.pshare) projShare(d.pshare);
  else if (d.padd) projAddMany(d.padd);
  else if (el.id === 'pqmic') projDictate(el);
});
document.addEventListener('input', e => { if (e.target.id === 'pq') projPreview(); });
document.addEventListener('change', e => { if (e.target.id === 'pqcomma') { lsSet('qkComma', e.target.checked ? '1' : '0'); projPreview(); } });
document.addEventListener('keydown', e => { if (e.target.id === 'pq' && e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); projAddMany(ui.proj); } });



/* ---------- wave 8: wheel of balance, body, calm ----------
   extra.wheel = { set, names: {set: [8]}, skin: 'book'|'mandala', m: { 'YYYY-MM': { set, v: [8 × 1..10] } } }
   extra.body  = { days: { date: { g: [group], ex: {key: n}, run, km, walk, feel, note, water, sleep, weight, bp: [{s,d,p,t}] } }, my: [{k,n,step,g}], waterGoal }
   extra.calm  = { fills: {region: color}, log: [{s, b, a, at}] } (the before/after mark also goes to mood.days[date].calm) */
BK.wheel = { name: _t('Колесо балансу'), hint: _t('8 сфер життя: оцінка раз на місяць'), c: '#7a4f8f' };
BK.body = { name: _t('Тіло'), hint: _t('тренування, тиск, вода, сон, вага'), c: '#a8452f' };
BK.calm = { name: _t('Спокій'), hint: _t('дихання, мелодії, мандала, стани'), c: '#2f5f9a' };
ui.wheelM = ''; ui.bodyD = ''; ui.bodyM = '';
const XW = () => { const W = S.extra.wheel = S.extra.wheel || {}; W.set = W.set || 'life'; W.names = W.names || {}; W.m = W.m || {}; W.skin = W.skin || 'book'; return W; };
const XB = () => { const B = S.extra.body = S.extra.body || {}; B.days = B.days || {}; B.my = B.my || []; B.waterGoal = B.waterGoal || 8; return B; };
const XC = () => { const C = S.extra.calm = S.extra.calm || {}; C.fills = C.fills || {}; C.log = C.log || []; return C; };
const W_SETS = {
  life: { n: _t('Життя'), s: [_t('Здоровʼя'), _t('Сімʼя'), _t('Стосунки'), _t('Робота'), _t('Гроші'), _t('Розвиток'), _t('Відпочинок'), _t('Духовність')] },
  biz: { n: _t('Бізнес'), s: [_t('Продукт'), _t('Клієнти'), _t('Продажі'), _t('Фінанси'), _t('Команда'), _t('Маркетинг'), _t('Процеси'), _t('Я як власник')] },
  mind: { n: _t('Ментальне'), s: [_t('Сон'), _t('Енергія'), _t('Без тривоги'), _t('Радість'), _t('Спокій'), _t('Люди поруч'), _t('Сенс'), _t('Тіло')] }
};
const W_COL = ['#a8452f', '#b8652a', '#b0852a', '#4f7a3a', '#2f6f73', '#2f5f9a', '#5a4f9a', '#8a4a7a'];
const W_STEPS = {
  life: [[_t('Прогулянка 20 хвилин'), _t('Лягти спати до 23:00'), _t('Записатися на огляд до лікаря')], [_t('Подзвонити батькам'), _t('Вечеря разом без телефонів'), _t('Спільна прогулянка на вихідних')], [_t('Написати другові, з яким давно не говорив'), _t('Сказати близькій людині «дякую»'), _t('Запланувати зустріч')],
    [_t('Скласти 3 головні справи на тиждень'), _t('Закінчити одну відкладену справу'), _t('Навести лад на робочому місці')], [_t('Записати витрати за тиждень'), _t('Відкласти 10% з наступного доходу'), _t('Скасувати непотрібну підписку')], [_t('Прочитати 10 сторінок'), _t('Подивитися один корисний урок'), _t('Вивчити 10 нових слів')],
    [_t('Вечір без роботи'), _t('Година на хобі'), _t('Вихідний без планів')], [_t('10 хвилин тиші вранці'), _t('Записати 3 вдячності'), _t('Зробити добру справу')]]
};
const wNames = (W = XW()) => (W.names[W.set] && W.names[W.set].length === 8 ? W.names[W.set] : W_SETS[W.set].s);
const wVals = k => { const e = XW().m[k]; return e && e.set === XW().set ? e.v : null; };
const pp = (r, a) => [(r * Math.sin(a)).toFixed(1), (-r * Math.cos(a)).toFixed(1)];
function wheelSvg(v, prev, names, skin, big) {
  const R = 118, n = 8, step = Math.PI * 2 / n;
  const sector = (r, i) => { if (r <= 0) return ''; const a0 = i * step - step / 2, a1 = a0 + step; return `M0 0L${pp(r, a0)}A${r} ${r} 0 0 1 ${pp(r, a1)}Z`; };
  let h = _t`<svg class="wheel${skin === 'mandala' ? ' wm' : ''}" viewBox="-222 -160 444 320" role="img" aria-label="Колесо балансу">`;
  if (skin === 'mandala') {
    h += `<defs>${v.map((x, i) => `<clipPath id="wc${i}"><circle r="${(30 + (R - 30) * (x || 0) / 10).toFixed(1)}"/></clipPath>`).join('')}</defs><circle r="${R + 14}" class="wmbg"/>`;
    for (let i = 0; i < n; i++) { const a = i * step; const pet = (w, aa) => `M${pp(26, aa)}Q${pp(R * .62, aa - w)} ${pp(R, aa)}Q${pp(R * .62, aa + w)} ${pp(26, aa)}Z`;
      const d = pet(.32, a); h += `<path d="${d}" class="wmp"/><path d="${d}" class="wmf" clip-path="url(#wc${i})"/>`;
      const d2 = pet(.16, a + step / 2); h += `<path d="${d2}" class="wmp2"/>`; }
    for (let i = 0; i < 24; i++) { const [x, y] = pp(R + 8, i * Math.PI / 12); h += `<circle cx="${x}" cy="${y}" r="2" class="wmd"/>`; }
    h += `<circle r="24" class="wms"/>`;
  } else {
    for (let k = 2; k <= 10; k += 2) h += `<circle r="${R * k / 10}" class="wgl"/>`;
    v.forEach((x, i) => { h += `<path d="${sector(R * (x || 0) / 10, i)}" fill="${W_COL[i]}" class="wsec"/>`; });
    for (let i = 0; i < n; i++) h += `<line x1="0" y1="0" x2="${pp(R, i * step - step / 2)[0]}" y2="${pp(R, i * step - step / 2)[1]}" class="wgl"/>`;
    h += `<circle r="${R}" class="wgo"/>`;
  }
  if (prev) h += `<path d="${prev.map((x, i) => { const a0 = i * step - step / 2, a1 = a0 + step, r = R * x / 10; return `${i ? 'L' : 'M'}${pp(r, a0)}A${r} ${r} 0 0 1 ${pp(r, a1)}`; }).join('')}Z" class="wprev"/>`;
  names.forEach((nm, i) => { const a = i * step; const [x, y] = pp(R + (skin === 'mandala' ? 26 : 16), a); const anc = Math.abs(+x) < 8 ? 'middle' : +x > 0 ? 'start' : 'end';
    h += `<text x="${x}" y="${(+y + (+y > 8 ? 10 : +y < -8 ? -2 : 4)).toFixed(1)}" text-anchor="${anc}" class="wlab">${esc(nm.length > 12 ? nm.slice(0, 11) + '…' : nm)}${v[i] ? ` <tspan class="wnum">${v[i]}</tspan>` : ''}</text>`; });
  return h + '</svg>';
}
function vWheel() {
  const W = XW(), t = todayS(), k = ui.wheelM || monthKey(t), names = wNames();
  const cur = wVals(k), prevK = shiftMonth(k, -1), prev = wVals(prevK);
  const v = cur || Array(8).fill(0);
  let h = bkStrip('wheel');
  h += `<div class="chips">${Object.entries(W_SETS).map(([key, s]) => `<button class="chip${W.set === key ? ' on' : ''}" data-wset="${key}">${s.n}</button>`).join('')}<button class="chip" data-wskin>${W.skin === 'mandala' ? _t('Вигляд: мандала') : _t('Вигляд: книга')}</button></div>`;
  h += _t`<div class="calhead"><button class="ib" data-wmove="-1" aria-label="Попередній місяць">${ICON.l}</button><b style="text-align:center">${esc(monthName(k))}</b><button class="ib" data-wmove="1" aria-label="Наступний місяць"${k >= monthKey(t) ? ' disabled style="opacity:.3"' : ''}>${ICON.r}</button></div>`;
  h += `<div class="list wbox">${wheelSvg(v, prev, names, W.skin)}${prev ? _t('<p class="qhint" style="text-align:center;margin:0 0 8px">пунктир: минулий місяць</p>') : ''}</div>`;
  if (!cur) h += _t`<p class="qhint" style="margin:10px 2px">Оціни кожну сферу від 1 до 10: наскільки ти задоволений нею зараз. Чесно, без «як треба». Раз на місяць достатньо.</p>`;
  h += _t`<h2>Оцінка за ${esc(monthName(k))}</h2><div class="list wsl">${names.map((nm, i) => { const d = cur && prev ? cur[i] - prev[i] : 0;
    return `<label class="row"><i class="dot" style="background:${W_COL[i]};width:12px;height:12px;flex:none"></i><span class="wn">${esc(nm)}</span><input type="range" min="0" max="10" step="1" value="${v[i] || 0}" data-wv="${i}" aria-label="${esc(nm)}"><b class="wvv" id="wvv${i}">${v[i] || '–'}</b><small class="wdl">${d ? (d > 0 ? '↑' : '↓') + Math.abs(d) : ''}</small></label>`; }).join('')}</div>`;
  const filled = v.filter(x => x > 0);
  if (filled.length) {
    const avg = filled.reduce((s, x) => s + x, 0) / filled.length; const lo = v.indexOf(Math.min(...filled));
    h += _t`<h2>Від оцінки до дії</h2><div class="list" style="padding:14px"><p style="margin:0 0 6px">Середнє: <b>${String(Math.round(avg * 10) / 10).replace('.', ',')}</b> з 10. Найнижча сфера: <b>${esc(names[lo])}</b> (${v[lo]}).</p>
      <p class="qhint" style="margin:0 0 10px">Не треба виправляти все одразу. Один маленький крок у найслабшій сфері вже вирівнює колесо.</p>
      <div class="wsteps">${(W.set === 'life' ? W_STEPS.life[lo] : [_t`Один маленький крок для «${names[lo]}»`]).map(s => `<button class="btn" data-wstep="${esc(s)}">+ ${esc(s)}</button>`).join('')}<button class="btn" data-wown="${lo}">Свій крок…</button></div></div>`;
    const glist = (S.extra.goals?.list || []).filter(g => !g.done);
    if (typeof vGoals === 'function') h += _t`<p class="qhint" style="margin:8px 2px">${glist.length ? _t`Активних цілей: ${glist.length}. ` : ''}Більший крок можна зробити ціллю у закладці <button class="lnk" data-bk="goals">Цілі</button>.</p>`;
  }
  const hist = Object.keys(W.m).filter(x => W.m[x].set === W.set).sort();
  if (hist.length > 1) {
    const last = hist.slice(-6);
    h += _t`<h2>Зміни по місяцях</h2><div class="list" style="padding:12px 14px"><div class="whist">${names.map((nm, i) => `<div class="whr"><span>${esc(nm)}</span><span class="whb">${last.map(m => { const x = W.m[m].v[i] || 0; return `<i title="${esc(monthName(m))}: ${x}" style="height:${Math.max(2, x * 2.4)}px;background:${W_COL[i]}"></i>`; }).join('')}</span></div>`).join('')}</div><p class="qhint" style="margin:8px 0 0">стовпчики: ${esc(monthName(last[0]))} → ${esc(monthName(last[last.length - 1]))}</p></div>`;
  }
  h += _t`<div style="margin-top:12px"><button class="btn" data-wrename style="width:100%">Перейменувати сфери</button></div>`;
  return h;
}
async function wheelSet(i, x) {
  const W = XW(), k = ui.wheelM || monthKey(todayS());
  const e = W.m[k] && W.m[k].set === W.set ? W.m[k] : (W.m[k] = { set: W.set, v: Array(8).fill(0) });
  e.v[i] = x; e.at = now(); await saveE('wheel');
}
function wheelRename() {
  const W = XW(), names = wNames();
  const sh = openSheet(_t`${sheetHead(_t('Сфери: ') + W_SETS[W.set].n)}<div class="sb">${names.map((n, i) => _t`<label class="fld"><span>Сфера ${i + 1}</span><input class="in" data-wn="${i}" value="${esc(n)}" maxlength="24"></label>`).join('')}
    <button type="button" class="btn" data-wreset>Повернути стандартні назви</button></div><div class="btns"><button class="btn" data-close>Скасувати</button><button class="btn pri" data-wsave>Зберегти</button></div>`);
  bindClose(sh);
  sh.querySelector('[data-wreset]').onclick = async () => { delete W.names[W.set]; await saveE('wheel'); closeSheet(); render(); };
  sh.querySelector('[data-wsave]').onclick = async () => { W.names[W.set] = [...sh.querySelectorAll('[data-wn]')].map((x, i) => x.value.trim() || W_SETS[W.set].s[i]); await saveE('wheel'); closeSheet(); render(); toast(_t('Збережено')); };
}
function askText(title, label, val = '', mode = 'text') {
  return new Promise(res => {
    const sh = openSheet(_t`${sheetHead(title)}<div class="sb"><label class="fld"><span>${esc(label)}</span><input class="in" id="askx" value="${esc(val)}" inputmode="${mode}" autofocus enterkeyhint="done"></label></div><div class="btns"><button class="btn" data-close>Скасувати</button><button class="btn pri" data-askok>Готово</button></div>`, { onClose: () => res('') });
    bindClose(sh); const ok = () => { const v = sh.querySelector('#askx').value.trim(); sheetStack[sheetStack.length - 1].onClose = null; closeSheet(); res(v); };
    sh.querySelector('[data-askok]').onclick = ok; sh.querySelector('#askx').onkeydown = ev => { if (ev.key === 'Enter') { ev.preventDefault(); ok(); } };
  });
}
async function addStepTask(title, note) {
  await save('tasks', { id: uid(), title: title.slice(0, 300), notes: note || '', section: '', date: todayS(), time: '', important: false, urgent: false, done: false, created: now() });
  toast(_t('Додано в справи на сьогодні'));
}

/* body */
const MGRP = [['chest', _t('Груди'), '#c0583a'], ['back', _t('Спина'), '#3a6ea8'], ['legs', _t('Ноги'), '#4f7a3a'], ['shoulders', _t('Плечі'), '#b0852a'], ['arms', _t('Руки'), '#8a4a9a'], ['abs', _t('Прес'), '#2f8a8a'], ['full', _t('Все тіло'), '#6b4a2b'], ['cardio', _t('Кардіо'), '#c0396a']];
const grpOf = k => MGRP.find(g => g[0] === k);
const EXD = [{ k: 'push', n: _t('Віджимання'), step: 10, g: ['chest', 'arms'] }, { k: 'squat', n: _t('Присідання'), step: 20, g: ['legs'] }, { k: 'pull', n: _t('Підтягування'), step: 5, g: ['back', 'arms'] },
  { k: 'abs', n: _t('Прес'), step: 20, g: ['abs'] }, { k: 'plank', n: _t('Планка, с'), step: 30, g: ['abs', 'full'] }, { k: 'lunge', n: _t('Випади'), step: 10, g: ['legs'] }];
const exList = () => [...EXD, ...XB().my];
const exOf = k => exList().find(x => x.k === k) || { k, n: k, step: 1, g: [] };
const bDay = d => XB().days[d] || {};
const bEdit = d => { const B = XB(); return B.days[d] = B.days[d] || {}; };
const bTrained = e => !!(e && ((e.g && e.g.length) || (e.ex && Object.values(e.ex).some(x => x > 0)) || e.run || e.walk || e.km));
const bGroups = e => { const s = new Set(e.g || []); Object.entries(e.ex || {}).forEach(([k, n]) => { if (n > 0) exOf(k).g.forEach(g => s.add(g)); }); if (e.run || e.km) s.add('cardio'); return [...s]; };
const num = s => { const x = parseFloat(String(s).replace(',', '.')); return isFinite(x) ? x : 0; };
const fmtN = x => String(Math.round(x * 10) / 10).replace('.', ',');
const bpHigh = r => r.s >= 140 || r.d >= 90, bpLow = r => r.s < 90 || r.d < 60;
async function bodySave(d) { const B = XB(), e = B.days[d]; if (e && !Object.keys(e).some(k => { const v = e[k]; return Array.isArray(v) ? v.length : v && typeof v === 'object' ? Object.values(v).some(Boolean) : !!v; })) delete B.days[d]; await saveE('body'); }
function bodyTrend(key, k, unit) {
  const D = XB().days; const [y, m] = k.split('-').map(Number); const N = new Date(y, m, 0).getDate();
  const pts = []; for (let i = 1; i <= N; i++) { const e = D[k + '-' + pad(i)]; if (e && e[key]) pts.push([i, +e[key]]); }
  if (pts.length < 2) return '';
  const lo = Math.min(...pts.map(p => p[1])), hi = Math.max(...pts.map(p => p[1])), sp = hi - lo || 1;
  const X = i => 8 + (i - 1) * (284 / (N - 1)), Y = v => 52 - (v - lo) / sp * 40;
  return `<svg class="mchart btr" viewBox="0 0 300 64"><polyline class="ml" points="${pts.map(p => X(p[0]).toFixed(1) + ',' + Y(p[1]).toFixed(1)).join(' ')}"/>${pts.map(p => `<circle cx="${X(p[0]).toFixed(1)}" cy="${Y(p[1]).toFixed(1)}" r="2.6"/>`).join('')}
    <text x="2" y="10" font-size="10" class="ax">${fmtN(hi)} ${unit}</text><text x="2" y="63" font-size="10" class="ax">${fmtN(lo)} ${unit}</text></svg>`;
}
function bodyStats(from, to) {
  const D = XB().days; const ex = {}; let run = 0, km = 0, walk = 0, days = 0;
  Object.keys(D).filter(d => d >= from && d <= to).forEach(d => { const e = D[d]; if (bTrained(e)) days++; Object.entries(e.ex || {}).forEach(([k, n]) => ex[k] = (ex[k] || 0) + (+n || 0)); run += +e.run || 0; km += +e.km || 0; walk += +e.walk || 0; });
  return { ex, run, km, walk, days };
}
function vBody() {
  const t = todayS(), d = ui.bodyD || t, e = bDay(d), B = XB();
  let h = bkStrip('body');
  h += _t`<div class="calhead"><button class="ib" data-bmove="-1" aria-label="Попередній день">${ICON.l}</button><b style="text-align:center">${esc(fmtDate(d).replace(/^./, c => c.toUpperCase()))}</b>${d !== t ? _t('<button class="chip" data-bday="">Сьогодні</button>') : ''}<button class="ib" data-bmove="1" aria-label="Наступний день"${d >= t ? ' disabled style="opacity:.3"' : ''}>${ICON.r}</button></div>`;
  // workout
  const gs = bGroups(e);
  h += _t`<h2 style="margin-top:8px">Тренування</h2><div class="list bbox"><div class="bex">${exList().map(x => `<button class="bexb" data-bex="${esc(x.k)}"><b>+${x.step}</b><span>${esc(x.n)}</span>${e.ex && e.ex[x.k] ? `<i>${e.ex[x.k]}</i>` : ''}</button>`).join('')}<button class="bexb add" data-bexnew><b>+</b><span>Своя вправа</span></button></div>
    <div class="brun"><span>Біг</span><button class="chip" data-brun="5">+5 хв</button><button class="chip" data-brun="10">+10 хв</button><b>${e.run ? e.run + _t(' хв') : '—'}</b><span>Ходьба</span><button class="chip" data-bwalk="15">+15 хв</button><b>${e.walk ? e.walk + _t(' хв') : '—'}</b></div>
    <div class="qhint" style="margin:10px 0 4px">Групи мʼязів (позначаються й самі за вправами)</div><div class="bgr">${MGRP.map(([k, n, c]) => `<button class="emo${gs.includes(k) ? ' on' : ''}" data-bgrp="${k}" style="--mc:${c}">${n}</button>`).join('')}</div>
    <div class="qhint" style="margin:10px 0 4px">Як почуваюсь після тренування</div><div class="bfeel">${['😫', '😕', '🙂', '😊', '💪'].map((x, i) => `<button class="${e.feel === i + 1 ? 'on' : ''}" data-bfeel="${i + 1}">${x}</button>`).join('')}</div>
    <button class="btn" data-bmore style="width:100%;margin-top:10px">Точні числа, кілометри, нотатка…</button></div>`;
  // measures
  const wc = e.water || 0, wg = B.waterGoal;
  h += _t`<h2>Показники дня</h2><div class="list bbox">
    <div class="bline"><span>Вода</span><div class="bcups">${Array.from({ length: Math.max(wg, wc) }, (_, i) => _t`<button class="cup${i < wc ? ' on' : ''}" data-bwater="${i + 1}" aria-label="${i + 1} склянок"></button>`).join('')}</div><b>${wc}/${wg}</b></div>
    <div class="bline"><span>Сон</span><button class="ib" data-bsleep="-0.5" aria-label="Менше">−</button><b class="bbig">${e.sleep ? fmtN(e.sleep) + _t(' год') : '—'}</b><button class="ib" data-bsleep="0.5" aria-label="Більше">+</button></div>
    <div class="bline"><span>Вага</span><input class="in" id="bweight" inputmode="decimal" placeholder="кг" value="${e.weight ? fmtN(e.weight) : ''}" style="max-width:110px;min-height:42px"><button class="chip" data-bwsave>Записати</button></div>
    <div class="bline"><span>Тиск</span><span style="flex:1">${(e.bp || []).map((r, i) => _t`<button class="bpv${bpHigh(r) ? ' hi' : bpLow(r) ? ' lo' : ''}" data-bpdel="${i}" title="Торкнись, щоб видалити">${r.s}/${r.d}${r.p ? ' · ♥' + r.p : ''}<small>${esc(r.t || '')}</small></button>`).join('') || _t('<span class="qhint">не міряв</span>')}</span><button class="chip" data-bpadd>+ Виміряти</button></div></div>`;
  // calendar
  const k = ui.bodyM || monthKey(d); const [y, m] = k.split('-').map(Number); const N = new Date(y, m, 0).getDate(); const lead = (new Date(y, m - 1, 1).getDay() + 6) % 7;
  h += _t`<h2>Календар тренувань</h2><div class="calhead"><button class="ib" data-bmon="-1" aria-label="Попередній місяць">${ICON.l}</button><b style="text-align:center;font-size:21px">${esc(monthName(k))}</b><button class="ib" data-bmon="1" aria-label="Наступний місяць"${k >= monthKey(t) ? ' disabled style="opacity:.3"' : ''}>${ICON.r}</button></div>
    <div class="grid mgrid bgrid">${WD.map(w => `<div class="wd">${w}</div>`).join('')}${'<span></span>'.repeat(lead)}${Array.from({ length: N }, (_, i) => {
      const dd = k + '-' + pad(i + 1), x = B.days[dd], g = x ? bGroups(x) : [];
      return `<button class="mday${dd === t ? ' today' : ''}${dd === d ? ' sel' : ''}" data-bday="${dd}"${dd > t ? ' disabled' : ''}><span>${i + 1}</span><i class="bdots">${g.slice(0, 4).map(q => `<b style="background:${grpOf(q)[2]}"></b>`).join('')}${x && x.water >= B.waterGoal ? '<b class="wdot"></b>' : ''}</i></button>`; }).join('')}</div>
    <div class="blegend">${MGRP.map(([, n, c]) => `<span><b style="background:${c}"></b>${n}</span>`).join('')}<span><b class="wdot"></b>норма води</span></div>`;
  // summary
  const wk0 = addDays(t, -((new Date().getDay() + 6) % 7)), st = bodyStats(wk0, t), sm = bodyStats(k + '-01', k + '-31');
  const exLine = s => Object.entries(s.ex).filter(([, n]) => n > 0).map(([q, n]) => `${esc(exOf(q).n.replace(_t(', с'), ''))} ${n}${q === 'plank' ? _t(' с') : ''}`).concat(s.run ? [_t`біг ${s.run} хв`] : [], s.km ? [_t`${fmtN(s.km)} км`] : [], s.walk ? [_t`ходьба ${s.walk} хв`] : []).join(' · ') || _t('поки нічого');
  const lastG = MGRP.map(([q, n]) => { const dd = Object.keys(B.days).filter(x => x <= t && bGroups(B.days[x]).includes(q)).sort().pop(); return { n, dd }; }).filter(x => x.dd && x.dd <= addDays(t, -7)).sort((a, b) => a.dd.localeCompare(b.dd));
  const rec = {}; Object.values(B.days).forEach(x => Object.entries(x.ex || {}).forEach(([q, n]) => { if (n > (rec[q] || 0)) rec[q] = n; })); Object.values(B.days).forEach(x => { if (x.run > (rec._run || 0)) rec._run = x.run; });
  h += _t`<h2>Підсумки</h2><div class="list" style="padding:12px 14px"><p style="margin:0 0 6px"><b>Цей тиждень:</b> днів з тренуванням ${st.days}. ${exLine(st)}</p><p style="margin:0 0 6px"><b>${esc(monthName(k)).replace(/^./, c => c.toUpperCase())}:</b> днів ${sm.days}. ${exLine(sm)}</p>
    ${lastG.length ? _t`<p class="qhint" style="margin:0 0 6px">Давно не тренував: ${lastG.slice(0, 3).map(x => `${x.n} (${fmtDate(x.dd)})`).join(', ')}</p>` : ''}
    ${Object.keys(rec).length ? _t`<p class="qhint" style="margin:0">Рекорди за день: ${Object.entries(rec).map(([q, n]) => q === '_run' ? _t`біг ${n} хв` : `${esc(exOf(q).n.replace(_t(', с'), ''))} ${n}`).join(' · ')}</p>` : ''}</div>`;
  const tw = bodyTrend('weight', k, _t('кг')), ts = bodyTrend('sleep', k, _t('год'));
  if (tw || ts) h += _t`<h2>Вага й сон за місяць</h2><div class="list" style="padding:10px 14px">${tw ? _t`<div class="qhint" style="margin:0">Вага</div>${tw}` : ''}${ts ? _t`<div class="qhint" style="margin:6px 0 0">Сон</div>${ts}` : ''}</div>`;
  h += _t`<div class="two" style="margin-top:12px"><button class="btn" data-bpreport>Тиск для лікаря</button><button class="btn" data-bwgoal>Норма води: ${wg}</button></div>
    <p class="qhint" style="margin:12px 2px 0">Застосунок не ставить діагнозів. Позначки тиску (від 140/90 червоним, нижче 90/60 синім) лише нагадують показати записи лікарю.</p>`;
  return h;
}
function bpAdd(d) {
  const tm = new Date(); const sh = openSheet(_t`${sheetHead(_t('Тиск і пульс'))}<div class="sb"><div class="two"><label class="fld"><span>Верхній</span><input class="in" id="bps" type="number" inputmode="numeric" placeholder="120" autofocus></label><label class="fld"><span>Нижній</span><input class="in" id="bpd" type="number" inputmode="numeric" placeholder="80"></label></div>
    <div class="two"><label class="fld"><span>Пульс</span><input class="in" id="bpp" type="number" inputmode="numeric" placeholder="70"></label><label class="fld"><span>Час</span><input class="in" id="bpt" type="time" value="${pad(tm.getHours())}:${pad(tm.getMinutes())}"></label></div>
    <label class="fld"><span>Самопочуття, рука (необовʼязково)</span><input class="in" id="bpn" placeholder="ліва рука, після кави…"></label></div><div class="btns"><button class="btn" data-close>Скасувати</button><button class="btn pri" data-bpok>Записати</button></div>`);
  bindClose(sh); const q = s => sh.querySelector(s);
  q('[data-bpok]').onclick = async () => { const r = { s: +q('#bps').value, d: +q('#bpd').value, p: +q('#bpp').value || 0, t: q('#bpt').value, n: q('#bpn').value.trim() };
    if (!(r.s > 50 && r.s < 260 && r.d > 30 && r.d < 160)) { toast(_t('Перевір цифри тиску')); return; }
    const e = bEdit(d); e.bp = (e.bp || []).concat(r).sort((a, b) => (a.t || '').localeCompare(b.t || '')); await bodySave(d); closeSheet(); render();
    toast(bpHigh(r) ? _t('Записано. Тиск вищий за 140/90: варто показати лікарю') : _t('Записано')); };
}
function bodyMore(d) {
  const e = { ...bDay(d) }; e.ex = { ...(e.ex || {}) };
  const sh = openSheet(_t`${sheetHead(_t('Тренування: ') + fmtDate(d))}<div class="sb">${exList().map(x => `<label class="fld"><span>${esc(x.n)}</span><input class="in" type="number" inputmode="numeric" data-bx="${esc(x.k)}" value="${e.ex[x.k] || ''}" placeholder="0"></label>`).join('')}
    <div class="two"><label class="fld"><span>Біг, хв</span><input class="in" type="number" inputmode="numeric" id="brn" value="${e.run || ''}"></label><label class="fld"><span>Кілометри</span><input class="in" inputmode="decimal" id="bkm" value="${e.km ? fmtN(e.km) : ''}"></label></div>
    <label class="fld"><span>Ходьба, хв</span><input class="in" type="number" inputmode="numeric" id="bwk" value="${e.walk || ''}"></label>
    <label class="fld"><span>Нотатка</span><textarea class="in" id="bnt" rows="2" placeholder="Як пройшло, що болить, що наступного разу">${esc(e.note || '')}</textarea></label></div>
    <div class="btns"><button class="btn" data-close>Скасувати</button><button class="btn pri" data-bmok>Записати</button></div>`, { full: true, noFocus: true });
  bindClose(sh); const q = s => sh.querySelector(s);
  q('[data-bmok]').onclick = async () => { const x = bEdit(d); x.ex = {}; sh.querySelectorAll('[data-bx]').forEach(i => { const n = Math.max(0, Math.round(num(i.value))); if (n) x.ex[i.dataset.bx] = n; });
    x.run = Math.round(num(q('#brn').value)) || 0; x.km = num(q('#bkm').value) || 0; x.walk = Math.round(num(q('#bwk').value)) || 0; x.note = q('#bnt').value.trim(); await bodySave(d); closeSheet(); render(); toast(_t('Записано')); };
}
function bodyNewEx() {
  const sh = openSheet(_t`${sheetHead(_t('Своя вправа'))}<div class="sb"><label class="fld"><span>Назва</span><input class="in" id="bxn" placeholder="Скакалка, гантелі на біцепс…" autofocus></label>
    <label class="fld"><span>Скільки додавати одним дотиком</span><input class="in" id="bxs" type="number" inputmode="numeric" value="10"></label>
    <div class="fld"><span>Групи мʼязів</span><div class="bgr">${MGRP.map(([k, n, c]) => `<button type="button" class="emo" data-bxg="${k}" style="--mc:${c}">${n}</button>`).join('')}</div></div>
    ${XB().my.length ? _t`<div class="qhint">Мої вправи: ${XB().my.map(x => `<button class="chip" data-bxdel="${esc(x.k)}" style="display:inline-flex;margin:4px 4px 0 0">${esc(x.n)} ✕</button>`).join('')}</div>` : ''}</div>
    <div class="btns"><button class="btn" data-close>Скасувати</button><button class="btn pri" data-bxok>Додати</button></div>`);
  bindClose(sh); const g = new Set();
  sh.addEventListener('click', async ev => { const b = ev.target.closest('[data-bxg]'); if (b) { const k = b.dataset.bxg; g.has(k) ? g.delete(k) : g.add(k); b.classList.toggle('on'); }
    const del = ev.target.closest('[data-bxdel]'); if (del) { const B = XB(); B.my = B.my.filter(x => x.k !== del.dataset.bxdel); await saveE('body'); closeSheet(); render(); } });
  sh.querySelector('[data-bxok]').onclick = async () => { const n = sh.querySelector('#bxn').value.trim(); if (!n) return; XB().my.push({ k: 'my' + uid(), n: n.slice(0, 30), step: Math.max(1, +sh.querySelector('#bxs').value || 1), g: [...g] }); await saveE('body'); closeSheet(); render(); };
}
function bpReport() {
  const D = XB().days; const L = Object.keys(D).filter(d => (D[d].bp || []).length).sort().reverse().slice(0, 60);
  if (!L.length) { toast(_t('Записів тиску ще немає')); return; }
  const txt = _t('Тиск і пульс\n') + L.map(d => D[d].bp.map(r => `${d} ${r.t || ''}  ${r.s}/${r.d}${r.p ? _t('  пульс ') + r.p : ''}${r.n ? '  (' + r.n + ')' : ''}`).join('\n')).join('\n');
  shareTxt(txt, _t('Тиск і пульс'));
}
async function shareTxt(txt, title) {
  if (navigator.share) { try { await navigator.share({ title, text: txt }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(txt); toast(_t('Скопійовано: встав у месенджер чи лист')); } catch (e) { toast(_t('Не вдалося скопіювати')); }
}
function bodyToday() {
  const t = todayS(), e = bDay(t), wg = XB().waterGoal, wc = e.water || 0;
  return _t`<h2>Тіло й спокій</h2><div class="list"><div class="row htd"><span class="main"><span class="t">Вода ${wc}/${wg}${bTrained(e) ? _t(' · тренування ✓') : ''}${e.sleep ? _t(' · сон ') + fmtN(e.sleep) + _t(' год') : ''}</span><span class="s"><span>склянка одним дотиком</span></span></span>
    <button class="chip" data-bwater="${wc + 1}" data-btoday>+ 💧</button><button class="chip" data-bk="body">Тіло</button><button class="chip" data-bk="calm">Спокій</button></div></div>`;
}

/* calm: own Ukrainian blue-yellow mandala (generated SVG, every area is a colourable region) */
const MND = { blue: '#1F4FA0', yel: '#F2C230', red: '#9B2226', gold: '#C9A13B', dark: '#14213D', green: '#3F6B35', white: '#F6EEDC', sky: '#6F9BD6' };
function mandalaParts() {
  const P = []; const TAU = Math.PI * 2;
  const add = (id, el, fill) => P.push({ id, el, fill });
  const pet = (r0, r1, a, w) => `M${pp(r0, a)}Q${pp(r0 + (r1 - r0) * .55, a - w)} ${pp(r1, a)}Q${pp(r0 + (r1 - r0) * .55, a + w)} ${pp(r0, a)}Z`;
  const circ = (x, y, r) => `M${(+x - r).toFixed(1)} ${(+y).toFixed(1)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
  add('bg', `<circle r="198"/>`, MND.dark);
  add('ring', `<path d="${circ(0, 0, 192)}${circ(0, 0, 180)}" fill-rule="evenodd"/>`, MND.blue);
  for (let i = 0; i < 4; i++) { const a = i * TAU / 4; add('clasp' + i, `<path d="M${pp(200, a)}L${pp(186, a - .06)}L${pp(172, a)}L${pp(186, a + .06)}Z"/>`, MND.yel); }
  // wreath: sunflowers and cornflowers
  for (let i = 0; i < 16; i++) {
    const a = (i + .5) * TAU / 16; const [cx, cy] = pp(160, a);
    if (i % 2 === 0) {
      let d = ''; for (let j = 0; j < 12; j++) { const b = j * TAU / 12; const o = (r, bb) => [(+cx + r * Math.sin(bb)).toFixed(1), (+cy - r * Math.cos(bb)).toFixed(1)]; d += `M${o(6, b)}Q${o(12, b - .32)} ${o(17, b)}Q${o(12, b + .32)} ${o(6, b)}Z`; }
      add('sfp' + i, `<path d="${d}"/>`, MND.yel); add('sfc' + i, `<path d="${circ(cx, cy, 7)}"/>`, '#6b3d12');
    } else {
      let d = ''; for (let j = 0; j < 8; j++) { const b = j * TAU / 8; const o = (r, bb) => [(+cx + r * Math.sin(bb)).toFixed(1), (+cy - r * Math.cos(bb)).toFixed(1)]; d += `M${o(3, b - .4)}L${o(13, b - .22)}L${o(11, b)}L${o(13, b + .22)}L${o(3, b + .4)}Z`; }
      add('cfp' + i, `<path d="${d}"/>`, MND.sky); add('cfc' + i, `<path d="${circ(cx, cy, 3.5)}"/>`, MND.blue);
    }
    const [lx, ly] = pp(160, a + TAU / 32); add('leaf' + i, `<path d="M${pp(150, a + TAU / 32)}Q${(+lx + 7 * Math.cos(a)).toFixed(1)} ${(+ly + 7 * Math.sin(a)).toFixed(1)} ${pp(170, a + TAU / 32)}Q${(+lx - 7 * Math.cos(a)).toFixed(1)} ${(+ly - 7 * Math.sin(a)).toFixed(1)} ${pp(150, a + TAU / 32)}Z"/>`, MND.green);
  }
  add('band', `<path d="${circ(0, 0, 140)}${circ(0, 0, 134)}" fill-rule="evenodd"/>`, MND.gold);
  // 16 rays: outer petals with an inner petal (checker of blue and yellow)
  for (let i = 0; i < 16; i++) { const a = i * TAU / 16;
    add('ray' + i, `<path d="${pet(46, 132, a, .2)}"/>`, i % 2 ? MND.yel : MND.blue);
    add('rin' + i, `<path d="${pet(60, 112, a, .1)}"/>`, i % 2 ? MND.blue : MND.yel);
    add('rdot' + i, `<path d="${circ(...pp(122, a + TAU / 32), 4)}"/>`, MND.gold); }
  // 4 rhombi with an embroidered eight-point star
  for (let i = 0; i < 4; i++) { const a = (i + .5) * TAU / 4; const [cx, cy] = pp(96, a);
    const o = (dx, dy) => { const c = Math.cos(a), s = Math.sin(a); return [(+cx + dx * c - dy * s).toFixed(1), (+cy + dx * s + dy * c).toFixed(1)]; };
    add('rh' + i, `<path d="M${o(0, -30)}L${o(22, 0)}L${o(0, 30)}L${o(-22, 0)}Z"/>`, MND.white);
    let d = ''; for (let j = 0; j < 8; j++) { const b = j * TAU / 8; const q = (r, bb) => o(r * Math.sin(bb), -r * Math.cos(bb)); d += `${j ? 'L' : 'M'}${q(15, b)}L${q(6, b + TAU / 16)}`; }
    add('st' + i, `<path d="${d}Z"/>`, MND.red); add('stc' + i, `<path d="${circ(cx, cy, 3.5)}"/>`, MND.gold); }
  // the sun
  let rays = ''; for (let i = 0; i < 24; i++) { const a = i * TAU / 24; rays += `M${pp(30, a - .1)}L${pp(46, a)}L${pp(30, a + .1)}Z`; }
  add('sunr', `<path d="${rays}"/>`, MND.gold); add('sun', `<circle r="31"/>`, MND.yel); add('core', `<circle r="15"/>`, '#E8A317');
  return P;
}
let MPARTS = null;
function mandalaSvg(mode, fills = {}, cls = '') {
  MPARTS = MPARTS || mandalaParts();
  const col = mode === 'color';
  return _t`<svg class="mandala ${cls}" viewBox="-205 -205 410 410" role="img" aria-label="Українська мандала">${MPARTS.map(p => p.el.replace(/^<(\w+)/, `<$1 data-mr="${p.id}" fill="${esc(col ? (fills[p.id] || '#fffaf0') : p.fill)}"${col ? ' stroke="#3a2c1d" stroke-width="1.1"' : ' stroke="rgba(20,33,61,.55)" stroke-width=".6"'}`)).join('')}</svg>`;
}

/* generated ambient music (WebAudio, offline) */
const AMB_MOODS = { calm: { n: _t('Спокій'), root: 196, sc: [0, 2, 4, 7, 9], gap: 2.4, lp: 1700 }, warm: { n: _t('Тепло (від суму)'), root: 174.6, sc: [0, 2, 4, 7, 9, 11], gap: 2, lp: 2000 },
  ground: { n: _t('Опора (від тривоги)'), root: 130.8, sc: [0, 3, 5, 7, 10], gap: 3.2, lp: 1100 }, sleep: { n: _t('Сон'), root: 110, sc: [0, 4, 7, 11], gap: 4.2, lp: 800 }, light: { n: _t('Бадьорість'), root: 220, sc: [0, 2, 4, 7, 9], gap: 1, lp: 2600 } };
const AMB = { ctx: null, on: '', iv: null, pad: [], stopAt: 0 };
function ambCtx() { if (!AMB.ctx || AMB.ctx.state === 'closed') AMB.ctx = new (window.AudioContext || window.webkitAudioContext)(); if (AMB.ctx.state === 'suspended') AMB.ctx.resume(); return AMB.ctx; }
function ambStart(k, minutes = 0) {
  ambStop(true); const M = AMB_MOODS[k]; const c = ambCtx(); const t0 = c.currentTime;
  const out = c.createGain(); out.gain.setValueAtTime(0, t0); out.gain.linearRampToValueAtTime(.55, t0 + 3); out.connect(c.destination);
  const verb = c.createConvolver(); const L = c.sampleRate * 3.2; const ir = c.createBuffer(2, L, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const dt = ir.getChannelData(ch); for (let i = 0; i < L; i++) dt[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / L, 2.6); }
  verb.buffer = ir; const wet = c.createGain(); wet.gain.value = .55; verb.connect(wet); wet.connect(out);
  const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = M.lp; lp.connect(out); lp.connect(verb);
  const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = .05; lg.gain.value = M.lp * .3; lfo.connect(lg); lg.connect(lp.frequency); lfo.start();
  const f = semi => M.root * Math.pow(2, semi / 12);
  const pad = [0, 7, 12, 16].map((s, i) => { const o = c.createOscillator(); o.type = i % 2 ? 'triangle' : 'sine'; o.frequency.value = f(s) / 2; o.detune.value = (i - 1.5) * 4; const g = c.createGain(); g.gain.value = i === 3 ? .012 : .035; o.connect(g); g.connect(lp); o.start(); return o; });
  const prog = [0, 9, 5, 7]; let pi = 0, n = 0;
  const bell = (semi, at, vol = .07) => { const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = f(semi); const o2 = c.createOscillator(); o2.type = 'sine'; o2.frequency.value = f(semi) * 2.01;
    const g = c.createGain(), g2 = c.createGain(); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + .03); g.gain.exponentialRampToValueAtTime(.0008, at + M.gap * 1.8 + 1.2); g2.gain.value = .18;
    o.connect(g); o2.connect(g2); g2.connect(g); g.connect(lp); o.start(at); o2.start(at); o.stop(at + M.gap * 1.8 + 1.4); o2.stop(at + M.gap * 1.8 + 1.4); };
  const tick = () => { const now2 = c.currentTime; n++;
    if (n % Math.max(4, Math.round(16 / M.gap)) === 0) { pi = (pi + 1) % prog.length; pad.forEach((o, i) => o.frequency.linearRampToValueAtTime(f([0, 7, 12, 16][i] + prog[pi] - (prog[pi] > 6 ? 12 : 0)) / 2, now2 + 3)); }
    if (Math.random() < .85) { const deg = M.sc[Math.floor(Math.random() * M.sc.length)] + (Math.random() < .4 ? 12 : 0) + prog[pi] % 12 * 0; bell(deg, now2 + Math.random() * .3); if (Math.random() < .25) bell(deg + 7, now2 + M.gap / 2, .04); }
    if (AMB.stopAt && Date.now() > AMB.stopAt) ambStop(); };
  tick(); AMB.iv = setInterval(tick, M.gap * 1000); AMB.pad = [...pad, lfo]; AMB.out = out; AMB.on = k; AMB.stopAt = minutes ? Date.now() + minutes * 60000 : 0;
  ambUi();
}
function ambStop(quick) {
  clearInterval(AMB.iv); AMB.iv = null; const c = AMB.ctx; const out = AMB.out, pad = AMB.pad;
  if (c && out) { const t = c.currentTime; out.gain.cancelScheduledValues(t); out.gain.setValueAtTime(out.gain.value, t); out.gain.linearRampToValueAtTime(0, t + (quick ? .2 : 1.8)); setTimeout(() => pad.forEach(o => { try { o.stop(); } catch (e) {} }), quick ? 300 : 2000); }
  AMB.on = ''; AMB.out = null; AMB.pad = []; ambUi();
}
function ambUi() { document.querySelectorAll('[data-amb]').forEach(b => b.classList.toggle('on', b.dataset.amb === AMB.on)); const s = document.querySelector('[data-ambstop]'); if (s) s.disabled = !AMB.on; }
function chime(freq, dur = .5, vol = .06) { try { const c = ambCtx(), t = c.currentTime, o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.value = freq; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .05); g.gain.exponentialRampToValueAtTime(.0005, t + dur); o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + dur + .05); } catch (e) {} }

/* breathing */
const BREATH = { '478': { n: '4-7-8', hint: _t('перед сном і від тривоги'), ph: [['in', 4], ['hold', 7], ['out', 8]] }, box: { n: _t('Квадрат 4-4-4-4'), hint: _t('зібратися й зосередитися'), ph: [['in', 4], ['hold', 4], ['out', 4], ['hold', 4]] },
  '46': { n: _t('Довгий видих 4-6'), hint: _t('швидко заспокоїтися'), ph: [['in', 4], ['out', 6]] } };
const PH_N = { in: _t('Вдих'), hold: _t('Затримка'), out: _t('Видих') };
function breathe(k, minutes = 1, opt = {}) {
  const B = BREATH[k]; let snd = lsGet('brSnd', '1') === '1'; const vis = opt.mandala || lsGet('brVis', 'circle') === 'mandala';
  const sh = openSheet(_t`${sheetHead(opt.title || _t('Дихання ') + B.n)}<div class="sb brs"><div class="brst${vis ? ' mvs' : ''}">
    <div class="brc${vis ? ' mv' : ''}" id="brc">${vis ? mandalaSvg('show', {}, 'brm') : ''}</div><div class="brt"><b id="brp">Готуйся</b><span id="brn"></span></div></div>
    ${opt.lines ? '<p class="medl" id="medl"></p>' : ''}<p class="qhint" id="brleft" style="text-align:center"></p>
    <div class="chips" style="justify-content:center"><button class="chip${snd ? ' on' : ''}" data-brsnd>Звук</button>${opt.lines ? '' : `<button class="chip" data-brvis>${vis ? _t('Коло') : _t('Мандала')}</button>`}${opt.music ? _t`<button class="chip${AMB.on ? ' on' : ''}" data-brmus>Мелодія</button>` : ''}</div></div>
    <div class="btns"><button class="btn" data-close>Завершити</button></div>`, { full: true, noFocus: true, onClose: () => { st.stop = true; cancelAnimationFrame(st.raf); if (st.mus) ambStop(); try { st.wl && st.wl.release(); } catch (e) {} } });
  bindClose(sh);
  const st = { stop: false, raf: 0, mus: false }; try { navigator.wakeLock && navigator.wakeLock.request('screen').then(l => st.wl = l).catch(() => {}); } catch (e) {}
  const q = s => sh.querySelector(s); const circle = q('#brc'), pn = q('#brp'), nn = q('#brn'), left = q('#brleft');
  q('[data-brsnd]').onclick = ev => { snd = !snd; lsSet('brSnd', snd ? '1' : '0'); ev.target.classList.toggle('on', snd); };
  if (q('[data-brvis]')) q('[data-brvis]').onclick = () => { lsSet('brVis', vis ? 'circle' : 'mandala'); closeSheet(); breathe(k, minutes, opt); };
  if (q('[data-brmus]')) q('[data-brmus]').onclick = ev => { if (AMB.on) { ambStop(); st.mus = false; ev.target.classList.remove('on'); } else { ambStart(opt.music); st.mus = true; ev.target.classList.add('on'); } };
  if (opt.music && opt.autoMusic && !AMB.on) { ambStart(opt.music); st.mus = true; q('[data-brmus]').classList.add('on'); }
  const total = minutes * 60000; let start = performance.now() + 2500; const cyc = B.ph.reduce((s, p) => s + p[1], 0) * 1000;
  let lastPh = -1, scale = .45, lineI = -1;
  const frame = tnow => { if (st.stop) return;
    const el = tnow - start;
    if (el < 0) { nn.textContent = Math.ceil(-el / 1000); st.raf = requestAnimationFrame(frame); return; }
    if (el > total && lastPh === B.ph.length - 1 && (el % cyc) < 300) { pn.textContent = _t('Готово'); nn.textContent = ''; left.textContent = _t('Як ти зараз? Можна повторити або завершити.'); if (snd) chime(392, 1.2); buzz(80); if (opt.done) opt.done(); return; }
    let x = el % cyc, i = 0; while (x >= B.ph[i][1] * 1000) { x -= B.ph[i][1] * 1000; i++; }
    const [ph, sec] = B.ph[i], f = x / (sec * 1000);
    if (i !== lastPh) { lastPh = i; pn.textContent = PH_N[ph]; buzz(ph === 'hold' ? 15 : 35); if (snd) chime(ph === 'in' ? 330 : ph === 'out' ? 247 : 294, Math.min(sec, 3), .045); }
    const ease = .5 - Math.cos(Math.PI * f) / 2;
    scale = ph === 'in' ? .45 + .55 * ease : ph === 'out' ? 1 - .55 * ease : scale;
    circle.style.transform = `scale(${scale.toFixed(3)})${vis ? ` rotate(${(el / 1000 * 2).toFixed(1)}deg)` : ''}`;
    circle.style.setProperty('--glow', ((scale - .45) / .55).toFixed(2));
    nn.textContent = Math.ceil(sec - x / 1000);
    const rem = Math.max(0, total - el); left.textContent = rem > 0 ? _t`залишилось ${fmtDur(rem / 1000)}` : _t('останній подих…');
    if (opt.lines) { const li = Math.min(opt.lines.length - 1, Math.floor(el / (total / opt.lines.length))); if (li !== lineI) { lineI = li; const m = q('#medl'); m.style.opacity = 0; setTimeout(() => { m.textContent = opt.lines[li]; m.style.opacity = 1; }, 400); } }
    st.raf = requestAnimationFrame(frame); };
  st.raf = requestAnimationFrame(frame);
}

/* states → how to work with them */
const CALM_STATES = [
  { k: 'anx', e: '😰', n: _t('Тривога'), c: '#7b6aa8', steps: [[_t('Зупинись і назви: «Зараз я відчуваю тривогу». Почуття, яке назвали, стає трохи тихішим.')], [_t('Дихання з довгим видихом: вдих на 4, видих на 6, хоча б хвилину.'), '46', 1],
    [_t('Заземлення 5-4-3-2-1: назви 5 речей, які бачиш, 4, яких можеш торкнутися, 3 звуки, 2 запахи, 1 смак.'), '', 0, 90], [_t('Запитай себе: «Що одне маленьке я можу зробити зараз?» Якщо нічого, відклади думку до вечора: тривога вміє чекати.'), 'task']] },
  { k: 'panic', e: '😨', n: _t('Панічна атака'), c: '#5c4f7a', steps: [[_t('Це мине за кілька хвилин. Це дуже неприємно, але не небезпечно. Такий стан уже минав раніше.')], [_t('Не борись із відчуттями, дозволь їм бути. Видихай повільніше, ніж вдихаєш.'), '46', 2],
    [_t('Заземлення 5-4-3-2-1: 5 речей, які бачиш (або 5 кольорів довкола), 4, яких можеш торкнутися, 3 звуки, 2 запахи, 1 смак.'), '', 0, 90], [_t('Холодна вода на руки й обличчя або щось холодне в долоні.')],
    [_t('Якщо такий стан уперше, болить у грудях або задишка не минає, телефонуй 103. Якщо атаки повторюються, варто поговорити з лікарем: це добре лікується.')]] },
  { k: 'anger', e: '😠', n: _t('Злість'), c: '#b8443a', steps: [[_t('Пауза: 90 секунд нічого не відповідай і не пиши. Хвиля гніву в тілі зазвичай спадає за кілька хвилин.'), '', 0, 90], [_t('Пʼять повільних видихів, ніби задуваєш свічку.'), '46', 1],
    [_t('Випусти енергію: 20 присідань, швидка ходьба або стиснути й відпустити кулаки 10 разів.')], [_t('Назви, що саме зачепило і чого ти насправді хочеш. Відповідай, коли тіло заспокоїться.')]] },
  { k: 'sad', e: '😢', n: _t('Смуток'), c: '#5a73a8', steps: [[_t('Дозволь собі сум. Він нормальний і каже, що щось було для тебе важливим.')], [_t('Тепло для тіла: чай, плед, теплий душ.')],
    [_t('Лист собі як другові: що б ти сказав близькому в такій ситуації? Напиши три речення.'), 'diary'], [_t('Маленький крок назовні: вийти на 10 хвилин або написати комусь близькому.'), 'task']] },
  { k: 'tired', e: '😩', n: _t('Перевтома'), c: '#8a7f70', steps: [[_t('Зупинись на 3 хвилини: заплющ очі й подихай квадратом.'), 'box', 3], [_t('Вода, перекус, провітрити кімнату.')],
    [_t('Залиш на сьогодні 1–3 найважливіші справи, решту чесно перенеси.'), 'tasks'], [_t('Рух на 5 хвилин: розтяжка шиї й плечей або коротка прогулянка.')]] },
  { k: 'sleep', e: '🌙', n: _t('Безсоння'), c: '#3d4f8c', steps: [[_t('Відклади телефон екраном донизу одразу після цієї вправи. На годинник не дивись.')], [_t('Дихання 4-7-8, чотири цикли.'), '478', 1],
    [_t('Розслаблення мʼязів: від пальців ніг до обличчя по черзі напружуй мʼязи на 5 секунд і відпускай.')], [_t('Якщо за 20 хвилин сон не йде, встань, посидь у тьмяному світлі з нудною книжкою й повернись, коли захочеш спати.')], [_t('Тиха мелодія «Сон» вимкнеться сама.'), 'music']] }
];
const CALM_TECH = [
  { k: 'stop', e: '✋', n: _t('Пауза STOP'), c: '#2f6f73', steps: [[_t('S: зупинись, нічого не роби кілька секунд.')], [_t('T: зроби один повільний вдих і видих.'), '46', 1], [_t('O: поміть, що відчуває тіло, які думки, які почуття.')], [_t('P: продовжуй, але вже свідомо: що зараз справді важливо?')]] },
  { k: 'name', e: '🏷', n: _t('Назви почуття'), c: '#b8652a', steps: [[_t('Запитай: «Що я зараз відчуваю?» Спробуй знайти точне слово: не «погано», а «тривожно», «образливо», «втомлено».')], [_t('Де це почуття в тілі? Груди, живіт, плечі?')], [_t('Запиши його в «Настрій»: так видно, що повторюється.'), 'mood']] },
  { k: 'scan', e: '🧘', n: _t('Сканування тіла'), c: '#4f7a3a', steps: [[_t('Сядь або ляж зручно, заплющ очі.')], [_t('Повільно веди увагу: стопи, литки, коліна, стегна, живіт, груди, руки, плечі, шия, обличчя.'), '', 0, 120], [_t('Де напруга, там уявно видихни й відпусти.')]] },
  { k: 'pmr', e: '💪', n: _t('Розслаблення мʼязів'), c: '#a8452f', steps: [[_t('Стисни кулаки на 5 секунд, відпусти на 10. Поміть різницю.')], [_t('Так само плечі до вух, потім обличчя (зажмурся), живіт, стопи.'), '', 0, 120], [_t('Закінчи трьома спокійними подихами.'), '46', 1]] }
];
const MEDS = [
  { k: 'breath', n: _t('Спокійне дихання'), min: 3, br: '46', lines: [_t('Сядь зручно. Плечі вниз, щелепа розслаблена.'), _t('Просто дихай: вдих на чотири, видих на шість.'), _t('Дивись на мандалу. Сонце в центрі світлішає на вдиху.'), _t('Думки приходять і йдуть, як хмари. Повертайся до дихання.'), _t('Ще кілька подихів. Ти тут, і цього досить.')] },
  { k: 'oak', n: _t('Під дубом'), min: 5, br: '46', lines: [_t('Уяви старий дуб на пагорбі. Ти сідаєш, спиною до теплого стовбура.'), _t('Відчуй, як він тримає тебе: міцно, спокійно, без поспіху.'), _t('Над тобою шелестить листя. Сонце пробивається плямами світла.'), _t('Коріння дуба йде глибоко в землю. Відчуй опору під собою.'), _t('Дуб росте повільно, по кільцю на рік. Тобі теж не треба поспішати.'), _t('Зроби глибокий вдих і візьми з собою цей спокій.')] },
  { k: 'thanks', n: _t('Вдячність перед сном'), min: 5, br: '478', music: 'sleep', lines: [_t('Влаштуйся зручно. День уже позаду.'), _t('Згадай одну людину, якій ти сьогодні вдячний.'), _t('Згадай одну дрібницю, що була приємною: смак, звук, слово.'), _t('Згадай одну річ, яку ти сьогодні зробив добре.'), _t('Подякуй тілу за те, що несло тебе цілий день.'), _t('Хай ця вдячність залишиться з тобою уві сні.')] }
];
const stateOf = k => [...CALM_STATES, ...CALM_TECH].find(x => x.k === k);
function calmCard(k) {
  const s = stateOf(k); let before = 0, after = 0;
  const scale = (attr, cur) => `<div class="cscale">${Array.from({ length: 10 }, (_, i) => `<button type="button" class="${cur === i + 1 ? 'on' : ''}" ${attr}="${i + 1}">${i + 1}</button>`).join('')}</div>`;
  const act = ([, a, m, sec]) => a && BREATH[a] ? _t`<button class="chip" data-cbr="${a}" data-cmin="${m || 1}">▶ ${BREATH[a].n}, ${m || 1} хв</button>`
    : sec ? _t`<button class="chip" data-ctimer="${sec}">⏱ ${sec} с</button>` : a === 'task' ? _t('<button class="chip" data-ctask>+ Справа на сьогодні</button>') : a === 'diary' ? _t('<button class="chip" data-cdiary>Написати в щоденник</button>')
    : a === 'tasks' ? _t('<button class="chip" data-ctasks>Відкрити справи</button>') : a === 'mood' ? _t('<button class="chip" data-cmood>Записати в «Настрій»</button>') : a === 'music' ? _t('<button class="chip" data-cmusic>▶ Мелодія «Сон», 20 хв</button>') : '';
  const sh = openSheet(_t`${sheetHead(s.e + ' ' + s.n)}<div class="sb"><div class="fld"><span>Як ти зараз? 1 = дуже важко, 10 = спокійно</span>${scale('data-cb', 0)}</div>
    <ol class="csteps">${s.steps.map(x => `<li><p>${esc(x[0])}</p>${act(x)}</li>`).join('')}</ol>
    <div class="fld"><span>А тепер? Оціни ще раз</span>${scale('data-ca', 0)}</div><p class="qhint" id="cres"></p></div>
    <div class="btns"><button class="btn" data-close>Закрити</button><button class="btn pri" data-csave>Записати в «Настрій»</button></div>`, { full: true, noFocus: true });
  bindClose(sh);
  sh.addEventListener('click', async ev => { const b = ev.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.cb || d.ca) { const a = d.cb ? 'data-cb' : 'data-ca'; if (d.cb) before = +d.cb; else after = +d.ca; sh.querySelectorAll(`[${a}]`).forEach(x => x.classList.toggle('on', x === b));
      if (before && after) sh.querySelector('#cres').textContent = after > before ? _t`Стало легше на ${after - before}. Добре, що ти це зробив.` : after === before ? _t('Без змін, і це теж нормально. Можна спробувати іншу техніку або просто перепочити.') : _t('Стало важче. Будь до себе лагідним; якщо так триває, поговори з кимось близьким або фахівцем.'); }
    else if (d.cbr) breathe(d.cbr, +d.cmin);
    else if (d.ctimer) ctimer(b, +d.ctimer);
    else if ('ctask' in d) { const t = await askText(_t('Маленький крок'), _t('Що одне маленьке можна зробити сьогодні?')); if (t) await addStepTask(t.trim()); }
    else if ('cdiary' in d) { closeSheet(); if (typeof editDiary === 'function') editDiary(null, '', todayS()); else { ui.plug = 'diary'; go('bookmarks'); } }
    else if ('ctasks' in d) { closeSheet(); go('tasks'); }
    else if ('cmood' in d) { closeSheet(); editMood(todayS()); }
    else if ('cmusic' in d) { ambStart('sleep', 20); toast(_t('Мелодія вимкнеться через 20 хвилин')); }
    else if ('csave' in d) { if (!before && !after) { toast(_t('Познач, як ти до і після')); return; }
      const rec = { s: k, b: before, a: after, at: now() }; const C = XC(); C.log.unshift(rec); C.log = C.log.slice(0, 200); await saveE('calm');
      const D = XM().days, t = todayS(); D[t] = D[t] || {}; D[t].calm = (D[t].calm || []).concat({ s: k, b: before, a: after }); await saveE('mood');
      closeSheet(); render(); toast(_t('Записано')); } });
}
function ctimer(b, sec) {
  if (b._iv) { clearInterval(b._iv); b._iv = null; b.textContent = _t`⏱ ${sec} с`; return; }
  let left = sec; b.textContent = `⏱ ${left}`; b.classList.add('on');
  b._iv = setInterval(() => { left--; b.textContent = `⏱ ${left}`; if (left <= 0 || !b.isConnected) { clearInterval(b._iv); b._iv = null; b.classList.remove('on'); b.textContent = _t('✓ готово'); buzz(120); if (lsGet('brSnd', '1') === '1') chime(392, 1); } }, 1000);
}
function colorMandala() {
  const C = XC(); const hist = []; let cur = lsGet('mcol', MND.blue);
  const pal = [MND.blue, MND.sky, MND.yel, MND.gold, '#E8A317', MND.red, '#c0583a', MND.green, '#8fb05e', '#6b3d12', MND.dark, '#fffaf0'];
  const sh = openSheet(_t`${sheetHead(_t('Розфарбуй мандалу'))}<div class="sb mcb"><div class="mcwrap">${mandalaSvg('color', C.fills, 'mcol')}</div>
    <div class="mpal">${pal.map(c => _t`<button class="${c === cur ? 'on' : ''}" data-mpc="${c}" style="background:${c}" aria-label="Колір ${c}"></button>`).join('')}<label class="mcust" aria-label="Свій колір"><input type="color" id="mcc" value="${esc(cur)}"></label></div>
    <div class="chips" style="justify-content:center;flex-wrap:wrap"><button class="chip" data-mundo>↶ Скасувати</button><button class="chip" data-mfill>Як у зразку</button><button class="chip" data-mclear>Очистити</button><button class="chip" data-mpng>Зберегти картинку</button></div>
    <p class="qhint" style="text-align:center">Торкайся ділянок, щоб заливати їх кольором. Без поспіху: розфарбовування саме по собі заспокоює.</p></div>`, { full: true, noFocus: true });
  bindClose(sh);
  const svg = sh.querySelector('svg.mandala'); const persist = () => { clearTimeout(colorMandala.t); colorMandala.t = setTimeout(() => saveE('calm'), 400); };
  const setCur = c => { cur = c; lsSet('mcol', c); sh.querySelectorAll('[data-mpc]').forEach(b => b.classList.toggle('on', b.dataset.mpc === c)); };
  svg.addEventListener('click', ev => { const p = ev.target.closest('[data-mr]'); if (!p) return; const id = p.dataset.mr; hist.push([id, C.fills[id]]); C.fills[id] = cur; p.setAttribute('fill', cur); buzz(8); persist(); });
  sh.addEventListener('click', async ev => { const b = ev.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.mpc) setCur(d.mpc);
    else if ('mundo' in d) { const h = hist.pop(); if (!h) return; if (h[1]) C.fills[h[0]] = h[1]; else delete C.fills[h[0]]; svg.querySelector(`[data-mr="${h[0]}"]`).setAttribute('fill', h[1] || '#fffaf0'); persist(); }
    else if ('mfill' in d) { MPARTS.forEach(p => { C.fills[p.id] = p.fill; svg.querySelector(`[data-mr="${p.id}"]`).setAttribute('fill', p.fill); }); persist(); }
    else if ('mclear' in d) { if (!await confirmBox(_t('Очистити всю мандалу?'), _t('Очистити'))) return; C.fills = {}; svg.querySelectorAll('[data-mr]').forEach(p => p.setAttribute('fill', '#fffaf0')); persist(); }
    else if ('mpng' in d) mandalaPng(svg); });
  sh.querySelector('#mcc').oninput = ev => setCur(ev.target.value);
}
function mandalaPng(svg) {
  const s = new XMLSerializer().serializeToString(svg).replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1200"');
  const img = new Image(); img.onload = () => { const cv = document.createElement('canvas'); cv.width = cv.height = 1200; const g = cv.getContext('2d'); g.fillStyle = '#faf3e3'; g.fillRect(0, 0, 1200, 1200); g.drawImage(img, 0, 0, 1200, 1200);
    cv.toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = _t('мандала-') + todayS() + '.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast(_t('Картинку збережено')); }, 'image/png'); };
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s);
}
function vCalm() {
  const C = XC();
  let h = bkStrip('calm');
  h += _t`<p class="qhint" style="margin:0 0 10px">Техніки допомагають заспокоїтися тут і зараз. Це не лікування: якщо важко довго, варто поговорити з лікарем чи психологом.</p>`;
  h += _t`<h2 style="margin-top:6px">Як ти зараз?</h2><p class="qhint" style="margin:-2px 0 8px">Обери стан, і отримаєш покрокову картку.</p><div class="cst">${CALM_STATES.map(s => `<button class="cstb" data-cstate="${s.k}" style="--mc:${s.c}"><span>${s.e}</span>${s.n}</button>`).join('')}</div>`;
  h += _t`<h2>Дихання</h2><div class="list brl">${Object.entries(BREATH).map(([k, b]) => `<div class="row"><span class="main"><span class="t">${b.n}</span><span class="s"><span>${b.hint}</span></span></span>${[1, 3, 5].map(m => _t`<button class="chip" data-br="${k}" data-brmin="${m}">${m} хв</button>`).join('')}</div>`).join('')}</div>`;
  h += _t`<h2>Мандала</h2><div class="list mrow"><button class="mthumb" data-mcolor aria-label="Розфарбувати мандалу">${mandalaSvg(Object.keys(C.fills).length ? 'color' : 'show', C.fills)}</button><div class="mside">
    <button class="btn" data-mcolor style="width:100%">Розфарбувати</button><div class="qhint" style="margin:10px 0 4px">Медитація на мандалі</div>${MEDS.map(m => _t`<button class="chip" data-med="${m.k}" style="margin:0 6px 6px 0">${m.n} · ${m.min} хв</button>`).join('')}</div></div>`;
  h += _t`<h2>Мелодія спокою</h2><div class="list" style="padding:12px"><p class="qhint" style="margin:0 0 8px">Музика складається тут же, на телефоні, щоразу трохи інша. Працює без інтернету.</p><div class="chips" style="flex-wrap:wrap">${Object.entries(AMB_MOODS).map(([k, m]) => `<button class="chip${AMB.on === k ? ' on' : ''}" data-amb="${k}">${m.n}</button>`).join('')}</div>
    <div class="two"><button class="btn" data-ambstop${AMB.on ? '' : ' disabled'}>■ Зупинити</button><button class="btn" data-ambtimer>Вимкнути через 20 хв</button></div></div>`;
  h += _t`<h2>Короткі техніки</h2><div class="cst">${CALM_TECH.map(s => `<button class="cstb" data-cstate="${s.k}" style="--mc:${s.c}"><span>${s.e}</span>${s.n}</button>`).join('')}</div>`;
  if (C.log.length) h += _t`<h2>Мої практики</h2>${listOr(C.log.slice(0, 8).map(r => { const s = stateOf(r.s); return `<div class="row"><span class="main"><span class="t">${s ? s.e + ' ' + esc(s.n) : ''}</span><span class="s"><span>${esc(fmtDate(r.at.slice(0, 10)))}</span>${r.b && r.a ? `<span>${r.b} → ${r.a}${r.a > r.b ? ' ↑' : ''}</span>` : ''}</span></span></div>`; }), '')}`;
  h += _t`<h2>Якщо зовсім важко</h2><div class="list help"><p class="qhint" style="margin:10px 14px 2px">Ти не мусиш справлятися сам. Поговорити можна будь-коли.</p>
    <a class="row" href="tel:7333"><span class="main"><span class="t">7333 · Lifeline Ukraine</span><span class="s"><span>психологічна підтримка, безкоштовно з мобільного, цілодобово</span></span></span>${IC.phone.replace('<svg', '<svg width="24" height="24"')}</a>
    <a class="row" href="tel:103"><span class="main"><span class="t">103 · Швидка допомога</span><span class="s"><span>якщо є загроза життю чи здоровʼю</span></span></span>${IC.phone.replace('<svg', '<svg width="24" height="24"')}</a>
    <a class="row" href="tel:112"><span class="main"><span class="t">112 · Екстрена служба</span></span>${IC.phone.replace('<svg', '<svg width="24" height="24"')}</a></div>`;
  return h;
}

/* wiring */
document.addEventListener('click', async e => {
  const el = e.target.closest('button,[role=button]'); if (!el) return; const d = el.dataset;
  if (d.wset) { XW().set = d.wset; await saveE('wheel'); render(); }
  else if ('wskin' in d) { const W = XW(); W.skin = W.skin === 'mandala' ? 'book' : 'mandala'; await saveE('wheel'); render(); }
  else if (d.wmove) { const t = monthKey(todayS()); ui.wheelM = shiftMonth(ui.wheelM || t, +d.wmove); if (ui.wheelM > t) ui.wheelM = t; render(); }
  else if (d.wstep) { await addStepTask(d.wstep, _t('Колесо балансу')); }
  else if (d.wown) { const t = await askText(_t('Свій крок'), _t`Маленький крок для «${wNames()[+d.wown]}»`); if (t) await addStepTask(t, _t('Колесо балансу')); }
  else if ('wrename' in d) wheelRename();
  else if (d.bmove) { const t = todayS(); let x = addDays(ui.bodyD || t, +d.bmove); if (x > t) x = t; ui.bodyD = x; ui.bodyM = ''; render(); }
  else if ('bday' in d && ui.view === 'book') { ui.bodyD = d.bday; ui.bodyM = ''; render(); }
  else if (d.bmon) { const t = monthKey(todayS()); ui.bodyM = shiftMonth(ui.bodyM || monthKey(ui.bodyD || todayS()), +d.bmon); if (ui.bodyM > t) ui.bodyM = t; render(); }
  else if (d.bex) { const day = ui.bodyD || todayS(), x = bEdit(day), ex = exOf(d.bex); x.ex = x.ex || {}; x.ex[d.bex] = (x.ex[d.bex] || 0) + ex.step; await bodySave(day); buzz(15); render(); toast(_t`${ex.n}: ${x.ex[d.bex]} за день`); }
  else if ('bexnew' in d) bodyNewEx();
  else if (d.brun || d.bwalk) { const day = ui.bodyD || todayS(), x = bEdit(day); if (d.brun) x.run = (x.run || 0) + +d.brun; else x.walk = (x.walk || 0) + +d.bwalk; await bodySave(day); render(); }
  else if (d.bgrp) { const day = ui.bodyD || todayS(), x = bEdit(day); x.g = x.g || []; const i = x.g.indexOf(d.bgrp); if (i >= 0) x.g.splice(i, 1); else if (!bGroups(x).includes(d.bgrp)) x.g.push(d.bgrp); else toast(_t('Ця група позначена вправою')); await bodySave(day); render(); }
  else if (d.bfeel) { const day = ui.bodyD || todayS(), x = bEdit(day); x.feel = x.feel === +d.bfeel ? 0 : +d.bfeel; await bodySave(day); render(); }
  else if ('bmore' in d) bodyMore(ui.bodyD || todayS());
  else if (d.bwater) { const day = 'btoday' in d ? todayS() : ui.bodyD || todayS(), x = bEdit(day); const n = +d.bwater; x.water = !('btoday' in d) && x.water === n ? n - 1 : n; await bodySave(day); buzz(10); render(); }
  else if (d.bsleep) { const day = ui.bodyD || todayS(), x = bEdit(day); x.sleep = Math.max(0, Math.min(16, (x.sleep || (+d.bsleep > 0 ? 7 : .5)) + +d.bsleep)); await bodySave(day); render(); }
  else if ('bwsave' in d) { const day = ui.bodyD || todayS(), x = bEdit(day); const w = num($('#bweight').value); if (w && (w < 20 || w > 300)) { toast(_t('Перевір вагу')); return; } x.weight = w || 0; await bodySave(day); render(); toast(w ? _t('Вагу записано') : _t('Вагу стерто')); }
  else if ('bpadd' in d) bpAdd(ui.bodyD || todayS());
  else if (d.bpdel) { const day = ui.bodyD || todayS(), x = bEdit(day); const r = x.bp[+d.bpdel]; if (!await confirmBox(_t`Видалити запис ${r.s}/${r.d}?`, _t('Видалити'))) return; x.bp.splice(+d.bpdel, 1); await bodySave(day); render(); }
  else if ('bpreport' in d) bpReport();
  else if ('bwgoal' in d) { const n = parseInt(await askText(_t('Норма води'), _t('Скільки склянок на день?'), String(XB().waterGoal), 'numeric'), 10); if (n > 0 && n < 30) { XB().waterGoal = n; await saveE('body'); render(); } }
  else if (d.cstate) calmCard(d.cstate);
  else if (d.br) breathe(d.br, +d.brmin);
  else if ('mcolor' in d) colorMandala();
  else if (d.med) { const m = MEDS.find(x => x.k === d.med); breathe(m.br, m.min, { title: m.n, mandala: true, lines: m.lines, music: m.music || 'calm', autoMusic: true }); }
  else if (d.amb) { if (AMB.on === d.amb) ambStop(); else ambStart(d.amb); }
  else if ('ambstop' in d) ambStop();
  else if ('ambtimer' in d) { if (!AMB.on) ambStart('calm'); AMB.stopAt = Date.now() + 20 * 60000; toast(_t('Мелодія вимкнеться через 20 хвилин')); }
});
document.addEventListener('input', e => { const i = e.target.dataset && e.target.dataset.wv; if (i == null) return; const b = document.getElementById('wvv' + i); if (b) b.textContent = e.target.value === '0' ? '–' : e.target.value; });
document.addEventListener('change', async e => { const i = e.target.dataset && e.target.dataset.wv; if (i == null) return; await wheelSet(+i, +e.target.value); const y = window.scrollY; render(); window.scrollTo(0, y); });

/* ---------- Покупки за групами й кольорами ----------
   Покупка має поле cat (ключ групи). Без cat група вгадується за словником слів (старі покупки теж).
   Вибір групи вручну запамʼятовується для цієї назви (X('shopping').learn). Групи й кольори: X('shopping').groups. */
const SHOP_GROUPS = [
  { k: 'food', name: _t('Продукти'), c: '#4f8a2e' }, { k: 'house', name: _t('Побутові'), c: '#0f8fb5' }, { k: 'pharm', name: _t('Аптека'), c: '#d6404d' },
  { k: 'tech', name: _t('Електроніка'), c: '#3e63dd' }, { k: 'clothes', name: _t('Одяг'), c: '#8e4ec6' }, { k: 'home', name: _t('Для дому'), c: '#c07a12' },
  { k: 'other', name: _t('Інше'), c: '#857563' }
];
// початки слів (або фрази через пробіл); перемагає найдовший збіг
const SHOP_WORDS = {
  food: 'хліб батон булк булочк багет лаваш паляниц молок кефір ряжанк сметан вершк йогурт сир сирок творог масл маргарин яйц яєць мясо мяса мясн фарш курк курят курин індич свинин яловичин телятин ковбас сосиск сардельк шинк сало бекон риба риби рибн оселед скумбрі лосос тунц креветк кальмар крабов овоч фрукт ягід ягод яблук груш банан апельсин мандарин лимон грейпфрут виноград ківі ананас кавун диня дині хурм слив персик абрикос полуниц малин чорниц картопл картоп цибул морк капуст буряк помідор томат огір перець перц часник кабачк кабачок баклажан гарбуз зелен кріп петрушк салат шпинат гриб печериц круп гречк рис пшон вівсян геркулес манк булгур кускус макарон спагеті локшин борошн цукор сіль чай кава кави каву какао сік соку вода води воду мінералк лимонад кола пиво вино вина шампанськ горілк коньяк печив пряник вафл цукерк шоколад торт тістечк морозив мед варення джем кетчуп майонез гірчиц соус оцет олія олії олію дріжд тісто пельмен варени млинц піца піцу чіпс сухар горіх насінн ізюм курага чорнослив хумус консерв горошок кукурудз квасол сочевиц нут оливк маслин спеці лавров приправ кориц ваніл желатин крохмал розпушувач крекер мюслі пластівц кулич паск корм',
  house: 'порош пральн засіб засоб мийн миюч відбілювач кондиціонер ополіскувач губк серветк паперов туалетн мило мила шампун гель бальзам зубн паст щітк дезодорант антиперспірант бритв піна піну крем лосьйон ватн вата прокладк тампон підгузк памперс пакет смітт фольг плівк пергамент ганчір швабр віник совок рукавичк освіжувач доместос фейрі антинакип для посуду для посудомийки чистящ',
  pharm: 'аптек таблет пігулк ліки ліків вітамін пластир бинт йод зеленк перекис термометр градусник крапл сироп мазь мазі парацетамол ібупрофен нурофен аспірин цитрамон анальгін ношпа но-шпа смект активован мезим лоратадин супрастин антисептик медичн шприц презерватив тонометр інгалятор капсул від кашлю від болю від тиску',
  tech: 'зарядк зарядн навушник кабель кабел шнур батарейк акумулятор павербанк повербанк powerbank флешк флеш карту памяті картку памяті мишк клавіатур телефон смартфон ноутбук планшет монітор телевізор колонк роутер маршрутизатор адаптер перехідник подовжувач usb hdmi type-c світлодіод камер принтер картридж чохол захисне скло сім-карт сімкарт годинник розетк',
  clothes: 'шкарпет носк футболк сороч штан джинс брюк шорт куртк пальто пуховик шапк шарф рукавиц перчатк взутт кросівк черевик чобіт чоботи туфл тапк капці сандал білизн труси трусик бюстгальтер ліфчик майк светр кофт худі толстовк сукн плаття спідниц піжам халат колготк пасок ремін костюм жилет купальник плавк',
  home: 'посуд тарілк чашк кружк склянк келих каструл сковор ніж ножі виделк ложк ковдр подушк простирад постіл підковдр наволочк рушник штор тюль килим лампочк лампа світильник гачок цвях шуруп саморіз дюбел фарб клей скотч інструмент викрутк молоток вазон горщик ялинк гірлянд іграшк свічк контейнер вішалк полиц дзеркал рамк кошик відро тазик дошк скатертин сушарк праск чайник мікрохвильов'
};
const shopGroups = () => { const o = X('shopping'); if (!Array.isArray(o.groups) || !o.groups.length) o.groups = SHOP_GROUPS.map(g => ({ ...g })); if (!o.groups.some(g => g.k === 'other')) o.groups.push({ ...SHOP_GROUPS[SHOP_GROUPS.length - 1] }); return o.groups; };
const shopGroup = k => shopGroups().find(g => g.k === k) || shopGroups().find(g => g.k === 'other');
const shopNorm = s => String(s || '').toLowerCase().replace(/[ʼ'’`]/g, '').replace(/ё/g, 'е').replace(/\d+([.,]\d+)?\s*(кг|г|гр|л|мл|шт|уп|пач|пачк\S*|банк\S*|пляш\S*)?(?![\p{L}])/gu, ' ').replace(/\s+/g, ' ').trim();
let SHOP_DICT = null;
function shopDict() {
  if (SHOP_DICT && SHOP_DICT.v === shopGroups()) return SHOP_DICT.list;
  const list = [];
  for (const g of shopGroups()) {
    const words = (SHOP_WORDS[g.k] || '') + ' ' + (g.words || '');
    // фрази з двох слів записані через пробіл після «для», «від», «карту», «захисне» тощо
    const toks = words.toLowerCase().replace(/[ʼ'’]/g, '').split(/\s+/).filter(Boolean);
    for (let i = 0; i < toks.length; i++) {
      const t = toks[i];
      if (/^(для|від|карту|картку|захисне)$/.test(t) && toks[i + 1]) { list.push([t + ' ' + toks[i + 1], g.k]); i++; continue; }
      list.push([t, g.k]);
    }
    for (const w of String(g.words || '').split(',').map(s => s.trim().toLowerCase()).filter(s => s.includes(' '))) list.push([w, g.k]);
  }
  SHOP_DICT = { v: shopGroups(), list }; return list;
}
function shopGuess(name) {
  const n = shopNorm(name); if (!n) return 'other';
  const learn = X('shopping').learn || {};
  if (learn[n] && shopGroups().some(g => g.k === learn[n])) return learn[n];
  const words = n.split(/[^\p{L}\p{N}-]+/u).filter(Boolean);
  let best = 'other', len = 0;
  for (const [s, k] of shopDict()) {
    if (s.length <= len) continue;
    const hit = s.includes(' ') ? n.includes(s) : words.some(w => w.startsWith(s));
    if (hit) { best = k; len = s.length; }
  }
  return best;
}
const shopCat = x => x.cat && shopGroups().some(g => g.k === x.cat) ? x.cat : shopGuess(x.name || x.title);
function shopLearn(x, k) { const o = X('shopping'); o.learn = o.learn || {}; const n = shopNorm(x.name); if (n) o.learn[n] = k; x.cat = k; }
const shopByGroup = () => lsGet('shopGroup', '1') === '1';
const shopColl = () => { try { return new Set(JSON.parse(lsGet('shopColl', '[]'))); } catch (e) { return new Set(); } };
const shopDot = x => { const g = shopGroup(shopCat(x)); return _t`<button class="sgdot" data-shopcat="${esc(x.id)}" style="--gc:${esc(g.c)}" aria-label="Група: ${esc(g.name)}. Змінити групу" title="${esc(g.name)}"></button>`; };
// список покупок блоками за групами (або плоский, «мій порядок»); фільтр групи: ui.shopF
function shopList(items, rowFn, empty, opts = {}) {
  if (opts.filter && ui.shopF) items = items.filter(x => shopCat(x) === ui.shopF);
  if (!shopByGroup() || !items.length) return listOr(items.map(rowFn), empty);
  const coll = shopColl();
  const blocks = shopGroups().map(g => ({ g, L: items.filter(x => shopCat(x) === g.k) })).filter(b => b.L.length);
  return `<div class="sgwrap">${blocks.map(({ g, L }) => { const c = coll.has(g.k); const left = L.filter(x => !x.done).length;
    return `<div class="sgblk${c ? ' coll' : ''}" data-sg="${esc(g.k)}" style="--gc:${esc(g.c)}"><button class="sgh" data-sgtog="${esc(g.k)}" aria-expanded="${!c}"><i class="dot"></i><span>${esc(g.name)}</span><small>${left}${left !== L.length ? _t(' з ') + L.length : ''}</small>${ICON.r}</button><div class="list sgl">${L.map(rowFn).join('')}</div></div>`; }).join('')}</div>`;
}
function shopBar(items) {
  const present = shopGroups().filter(g => items.some(x => shopCat(x) === g.k));
  if (ui.shopF && !present.some(g => g.k === ui.shopF)) ui.shopF = '';
  return _t`<div class="sgbar"><div class="seg sgseg"><button class="${shopByGroup() ? 'on' : ''}" data-shopgrp="1">За групами</button><button class="${shopByGroup() ? '' : 'on'}" data-shopgrp="0">Мій порядок</button></div><button class="ib" data-shopset aria-label="Групи покупок">⚙</button></div>` +
    (present.length > 1 ? _t`<div class="chips sgf"><button class="chip${ui.shopF ? '' : ' on'}" data-shopf="">Усі</button>${present.map(g => `<button class="chip${ui.shopF === g.k ? ' on' : ''}" data-shopf="${esc(g.k)}" style="--gc:${esc(g.c)}"><i class="dot" style="background:${esc(g.c)}"></i>${esc(g.name)}</button>`).join('')}</div>` : '');
}
function shopCatSheet(id) {
  const x = X('shopping').list.find(y => y.id === id); if (!x) return;
  const cur = shopCat(x);
  const sh = openSheet(_t`${sheetHead(_t('Група покупки'))}<div class="sb"><p style="margin:0"><b>${esc(x.name)}</b></p><div class="sgpick">${shopGroups().map(g => `<button class="${g.k === cur ? 'on' : ''}" data-k="${esc(g.k)}" style="--gc:${esc(g.c)}"><i class="dot"></i>${esc(g.name)}</button>`).join('')}</div>
    <p class="qhint" style="margin:0">Запамʼятаю: наступного разу «${esc(x.name)}» одразу піде в цю групу.</p></div>`);
  bindClose(sh);
  sh.querySelectorAll('[data-k]').forEach(b => b.onclick = async () => { shopLearn(x, b.dataset.k); await saveX('shopping'); closeSheet(); render(); toast(_t('Група: ') + shopGroup(b.dataset.k).name); });
}
function shopSettings() {
  const G = shopGroups().map(g => ({ ...g }));
  const learnN = Object.keys(X('shopping').learn || {}).length;
  const sh = openSheet(_t`${sheetHead(_t('Групи покупок'))}<div class="sb"><p class="qhint" style="margin:0">Порядок груп тут = порядок у списку. Торкнись кольору, щоб змінити. «Свої слова» через кому: покупка з таким словом сама піде в групу.</p><div id="sgset"></div>
    <button class="btn" data-gadd>+ Нова група</button>
    ${learnN ? _t`<button class="btn" data-gforget>Забути вивчені назви (${learnN})</button>` : ''}</div>
    <div class="btns"><button class="btn" data-close>Скасувати</button><button class="btn pri" data-ok>Зберегти</button></div>`, { full: true });
  bindClose(sh);
  const box = sh.querySelector('#sgset');
  const pal = [...new Set([...SHOP_GROUPS.map(g => g.c), ...SEC_COLORS, ...CAT_COLORS])];
  const draw = () => { box.innerHTML = G.map((g, i) => _t`<div class="sgrow" style="--gc:${esc(g.c)}"><button class="sgcol" data-col="${i}" aria-label="Колір"></button>
      <div class="sgin"><input class="in" data-nm="${i}" value="${esc(g.name)}" aria-label="Назва групи"><input class="in" data-wd="${i}" value="${esc(g.words || '')}" placeholder="Свої слова: кава в зернах, корм…"></div>
      <div class="sgmv"><button class="ib" data-up="${i}" aria-label="Вище" ${i ? '' : 'disabled'}>↑</button><button class="ib" data-dn="${i}" aria-label="Нижче" ${i < G.length - 1 ? '' : 'disabled'}>↓</button>${g.k === 'other' ? '' : _t`<button class="ib" data-rm="${i}" aria-label="Видалити групу">${ICON.x}</button>`}</div></div>`).join(''); };
  const keep = () => { box.querySelectorAll('[data-nm]').forEach(el => G[+el.dataset.nm].name = el.value.trim() || G[+el.dataset.nm].name); box.querySelectorAll('[data-wd]').forEach(el => G[+el.dataset.wd].words = el.value.trim()); };
  draw();
  box.onclick = e => { const b = e.target.closest('button'); if (!b) return; keep(); const d = b.dataset;
    if (d.col) { const g = G[+d.col]; g.c = pal[(pal.indexOf(g.c) + 1) % pal.length]; }
    else if (d.up) { const i = +d.up; [G[i - 1], G[i]] = [G[i], G[i - 1]]; }
    else if (d.dn) { const i = +d.dn; [G[i + 1], G[i]] = [G[i], G[i + 1]]; }
    else if (d.rm) G.splice(+d.rm, 1);
    draw(); };
  sh.querySelector('[data-gadd]').onclick = () => { keep(); G.splice(Math.max(0, G.length - 1), 0, { k: 'g' + uid().slice(-6), name: _t('Нова група'), c: pal[G.length % pal.length], words: '' }); draw(); const ins = box.querySelectorAll('[data-nm]'); const el = ins[Math.max(0, G.length - 2)]; if (el) { el.focus(); el.select(); } };
  const fg = sh.querySelector('[data-gforget]'); if (fg) fg.onclick = async () => { X('shopping').learn = {}; await saveX('shopping'); fg.remove(); toast(_t('Забуто')); };
  sh.querySelector('[data-ok]').onclick = async () => {
    keep(); const o = X('shopping'); o.groups = G; SHOP_DICT = null;
    for (const x of o.list) if (x.cat && !G.some(g => g.k === x.cat)) x.cat = 'other';
    await saveX('shopping'); closeSheet(); render(); toast(_t('Збережено'));
  };
}
// група покупки → категорія витрати у «Фінансах»
const SHOP_FIN = { food: 'food', house: 'home', home: 'home', pharm: 'health', tech: 'other', clothes: 'other', other: 'other' };
function shopFinCat(items) { const n = {}; items.forEach(x => { const c = SHOP_FIN[shopCat(x)] || 'other'; n[c] = (n[c] || 0) + 1; }); return Object.entries(n).sort((a, b) => b[1] - a[1])[0]?.[0] || 'food'; }
document.addEventListener('click', async e => {
  const el = e.target.closest('button'); if (!el) return;
  const d = el.dataset;
  if (d.shopcat) { e.stopPropagation(); shopCatSheet(d.shopcat); }
  else if (d.sgtog) { const s = shopColl(); s.has(d.sgtog) ? s.delete(d.sgtog) : s.add(d.sgtog); lsSet('shopColl', JSON.stringify([...s])); const b = el.closest('.sgblk'); if (b) { b.classList.toggle('coll'); el.setAttribute('aria-expanded', String(!b.classList.contains('coll'))); } }
  else if (d.shopgrp) { lsSet('shopGroup', d.shopgrp); render(); }
  else if ('shopf' in d) { ui.shopF = d.shopf; render(); }
  else if ('shopset' in d) shopSettings();
});

/* ---------- Важливі дати: щорічні, щомісячні й разові, із завчасним попередженням ----------
   X('dates').list: {id, title, kind, date 'YYYY-MM-DD' (перша дата), rep 'year'|'month'|'once', lead [днів], time 'HH:MM', note}. */
const DATE_KINDS = [['anniv', _t('Річниця')], ['memory', _t('День памʼяті')], ['pay', _t('Оплата')], ['car', _t('Авто: техогляд, страховка')], ['doc', _t('Документи: паспорт, права')], ['health', _t('Здоровʼя: аналізи, щеплення')], ['holiday', _t('Свято')], ['other', _t('Інше')]];
const DATE_LEADS = [[30, _t('за місяць')], [14, _t('за 2 тижні')], [7, _t('за тиждень')], [3, _t('за 3 дні')], [1, _t('за день')], [0, _t('у день')]];
const DT = () => { const o = X('dates'); if (!Array.isArray(o.list)) o.list = []; return o; };
const kindName = k => (DATE_KINDS.find(x => x[0] === k) || DATE_KINDS[DATE_KINDS.length - 1])[1];
function dateOcc(x, from = todayS()) {
  const t = parseD(from), s = parseD(x.date);
  const clamp = (y, m, d) => new Date(y, m, Math.min(d, new Date(y, m + 1, 0).getDate()));
  let d;
  if (x.rep === 'once') d = s;
  else if (x.rep === 'month') { d = clamp(t.getFullYear(), t.getMonth(), s.getDate()); if (d < t) d = clamp(t.getFullYear(), t.getMonth() + 1, s.getDate()); if (d < s) d = s; }
  else { d = clamp(t.getFullYear(), s.getMonth(), s.getDate()); if (d < t) d = clamp(t.getFullYear() + 1, s.getMonth(), s.getDate()); if (d < s) d = s; }
  const days = Math.round((d - t) / 864e5);
  const years = x.rep === 'year' ? d.getFullYear() - s.getFullYear() : 0;
  return { date: ymd(d), days, years };
}
const daysWord = n => n < 0 ? _t`${-n} дн. тому` : n === 0 ? _t('сьогодні') : n === 1 ? _t('завтра') : n < 5 ? _t`через ${n} дні` : _t`через ${n} днів`;
const yearsWord = n => _plural(n, [_t('рік'), _t('роки'), _t('років')]);
function dateSub(x, o) {
  const parts = [`<span${o.days <= 1 && o.days >= 0 ? ' class="over"' : ''}>${daysWord(o.days)}</span>`];
  if (fmtDate(o.date) !== daysWord(o.days)) parts.push(`<span>${esc(fmtDate(o.date))}</span>`);
  if (o.years > 0 && ['anniv', 'memory'].includes(x.kind)) parts.push(`<span>${o.years} ${yearsWord(o.years)}</span>`);
  parts.push(`<span>${esc(kindName(x.kind))}</span>`);
  return parts.join('');
}
const dateRow = (x, o) => `<button class="row dtrow" data-dtopen="${esc(x.id)}" style="--dc:${esc(DATE_COL[x.kind] || DATE_COL.other)}"><i class="dot" style="background:var(--dc);width:12px;height:12px"></i><span class="main"><span class="t">${esc(x.title)}</span><span class="s">${dateSub(x, o)}</span>${x.note ? `<span class="s"><span>${esc(x.note)}</span></span>` : ''}</span><span class="dtday"><b>${parseD(o.date).getDate()}</b>${esc(MONTHS_G[parseD(o.date).getMonth()].slice(0, 3))}</span></button>`;
const DATE_COL = { anniv: '#c0392b', memory: '#6b6f76', pay: '#b07a12', car: '#35577a', doc: '#0f8fb5', health: '#2f9e5b', holiday: '#8e4ec6', other: '#857563' };
function datesView() {
  const L = DT().list.map(x => ({ x, o: dateOcc(x) }));
  const up = L.filter(({ x, o }) => !(x.rep === 'once' && o.days < 0)).sort((a, b) => a.o.days - b.o.days);
  const past = L.filter(({ x, o }) => x.rep === 'once' && o.days < 0).sort((a, b) => b.o.days - a.o.days);
  const month = up.filter(z => z.o.days <= 31);
  return _t`<p class="qhint" style="margin:0 0 10px">Річниці, дні памʼяті, оплати, техогляд, страховка, документи. Нагадаю завчасно (за місяць, тиждень, день) і щороку знову. Дні народження живуть у своїй закладці.</p>
    <button class="btn pri" data-dtnew style="width:100%;margin-bottom:10px">${ICON.plus}Важлива дата</button>` +
    (month.length ? _t`<h2>Найближчий місяць</h2>` + listOr(month.map(({ x, o }) => dateRow(x, o)), '') : '') +
    (up.some(z => z.o.days > 31) || !month.length ? `<h2>${month.length ? _t('Далі') : _t('Усі')}</h2>` + listOr(up.filter(z => z.o.days > 31).map(({ x, o }) => dateRow(x, o)), _t('Додай першу: річницю весілля, оплату страховки, техогляд…')) : '') +
    (past.length ? _t`<h2>Минули</h2>` + listOr(past.map(({ x, o }) => dateRow(x, o)), '') : '') +
    _t`<p class="qhint" style="margin:10px 0 0">Сповіщення приходять, коли застосунок відкритий або Android його будить (зазвичай раз на кілька годин). Для дуже важливого постав ще й нагадування в Google Календарі.</p>`;
}
function editDate(id) {
  const x = id ? DT().list.find(y => y.id === id) : { title: '', kind: 'anniv', date: todayS(), rep: 'year', lead: [7, 1, 0], time: '09:00', note: '' };
  if (!x) return;
  const sh = openSheet(_t`${sheetHead(id ? _t('Важлива дата') : _t('Нова важлива дата'))}<div class="sb">
    <label class="fld"><span>Що</span><input class="in" id="dtt" value="${esc(x.title)}" placeholder="Річниця весілля, оплата КАСКО, техогляд…" enterkeyhint="done"></label>
    <div class="two"><label class="fld"><span>Вид</span><select class="in" id="dtk">${DATE_KINDS.map(([k, n]) => `<option value="${k}"${x.kind === k ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
    <label class="fld"><span>Дата (перша)</span><input class="in" type="date" id="dtd" value="${esc(x.date)}"></label></div>
    <div class="fld"><span>Повтор</span><div class="chips" id="dtr">${[['year', _t('Щороку')], ['month', _t('Щомісяця')], ['once', _t('Один раз')]].map(([k, n]) => `<button class="chip${x.rep === k ? ' on' : ''}" data-r="${k}">${n}</button>`).join('')}</div></div>
    <div class="fld"><span>Нагадати</span><div class="chips" id="dtl">${DATE_LEADS.map(([n, w]) => `<button class="chip${(x.lead || []).includes(n) ? ' on' : ''}" data-l="${n}">${w}</button>`).join('')}</div></div>
    <label class="fld"><span>О котрій нагадувати</span><input class="in" type="time" id="dttm" value="${esc(x.time || '09:00')}"></label>
    <label class="fld"><span>Нотатка</span><input class="in" id="dtn" value="${esc(x.note || '')}" placeholder="Номер поліса, сума, кому подзвонити…"></label>
    <p class="qhint" style="margin:0" id="dtpv"></p></div>
    <div class="btns">${id ? _t('<button class="btn del" data-del>Видалити</button>') : ''}<button class="btn pri" data-ok>Зберегти</button></div>`);
  bindClose(sh);
  const q = s => sh.querySelector(s);
  let rep = x.rep || 'year'; const lead = new Set(x.lead || []);
  const pv = () => { const d = q('#dtd').value; if (!d) { q('#dtpv').textContent = ''; return; } const o = dateOcc({ date: d, rep }); q('#dtpv').textContent = _t`Найближче: ${fmtDate(o.date)}, ${daysWord(o.days)}.` + (lead.size ? _t(' Нагадаю ') + DATE_LEADS.filter(([n]) => lead.has(n)).map(([, w]) => w).join(', ') + '.' : _t(' Без нагадувань.')); };
  q('#dtr').onclick = e => { const b = e.target.closest('[data-r]'); if (!b) return; rep = b.dataset.r; q('#dtr').querySelectorAll('.chip').forEach(c => c.classList.toggle('on', c === b)); pv(); };
  q('#dtl').onclick = e => { const b = e.target.closest('[data-l]'); if (!b) return; const n = +b.dataset.l; lead.has(n) ? lead.delete(n) : lead.add(n); b.classList.toggle('on', lead.has(n)); pv(); };
  q('#dtd').onchange = pv; pv();
  q('[data-ok]').onclick = async () => {
    const title = q('#dtt').value.trim(); if (!title) { q('#dtt').focus(); toast(_t('Напиши, що за дата')); return; }
    if (!q('#dtd').value) { toast(_t('Вибери дату')); return; }
    Object.assign(x, { title, kind: q('#dtk').value, date: q('#dtd').value, rep, lead: [...lead].sort((a, b) => b - a), time: q('#dttm').value || '09:00', note: q('#dtn').value.trim() });
    if (!id) { x.id = uid(); x.created = now(); DT().list.push(x); }
    await saveX('dates'); closeSheet(); render(); syncSwState(); toast(_t('Збережено'));
    if (lead.size && 'Notification' in window && Notification.permission === 'default') askNotify();
  };
  const del = q('[data-del]'); if (del) del.onclick = async () => { if (!await confirmBox(_t('Видалити дату?'), _t('Видалити'))) return; DT().list = DT().list.filter(y => y.id !== id); await saveX('dates'); closeSheet(); render(); syncSwState(); };
}
// нагадування: для кожної дати і кожного «за N днів» до найближчого настання (+ дні народження: за день і в день)
function dateRems() {
  const out = [];
  let since = 0;
  const push = (id, title, occ, n, time, body) => { const d = parseD(occ); d.setDate(d.getDate() - n); const [h, m] = (time || '09:00').split(':'); d.setHours(+h, +m, 0, 0); out.push({ id, key: 'd:' + id + '@' + d.getTime(), at: d.getTime(), title, body, since }); };
  if (plugOn('dates')) for (const x of DT().list) {
    since = x.created ? Date.parse(x.created) || 0 : 0;
    const o = dateOcc(x, addDays(todayS(), -2)); // ще 2 дні бачимо вчорашні, щоб не загубити нагадування «у день»
    for (const n of x.lead || []) push(x.id, x.title, o.date, n, x.time, (n === 0 ? _t('Сьогодні') : n === 1 ? _t('Завтра') : _t`Через ${n} дн., ${fmtDate(o.date)}`) + (o.years > 0 && ['anniv', 'memory'].includes(x.kind) ? ` · ${o.years} ${yearsWord(o.years)}` : '') + (x.note ? ' · ' + x.note : ''));
  }
  since = 0;
  if (plugOn('bdays')) for (const b of X('bdays').list || []) {
    const n = nextBday(b); const age = n.age ? _t`, виповнюється ${n.age}` : '';
    push('b' + b.id, _t('День народження: ') + b.name, n.date, 1, '09:00', _t('Завтра') + age);
    push('b' + b.id, _t('День народження: ') + b.name, n.date, 0, '09:00', _t('Сьогодні') + age + _t('. Не забудь привітати!'));
  }
  return out;
}
function todayDates() {
  if (!plugOn('dates')) return '';
  const L = DT().list.map(x => ({ x, o: dateOcc(x) })).filter(({ x, o }) => o.days >= 0 && o.days <= Math.max(7, ...(x.lead || []))).sort((a, b) => a.o.days - b.o.days).slice(0, 5);
  return L.length ? _t`<h2><button class="qklink" data-plug="dates">Важливі дати ›</button></h2><div class="list">${L.map(({ x, o }) => dateRow(x, o)).join('')}</div>` : '';
}
document.addEventListener('click', e => {
  const el = e.target.closest('button'); if (!el) return;
  if ('dtnew' in el.dataset) editDate(null);
  else if (el.dataset.dtopen) editDate(el.dataset.dtopen);
});

/* ---------- Будильник: дуб струшується, листя сиплеться, сова прокидається ----------
   Браузер не може дзвонити з вимкненим екраном чи закритим застосунком, тому є кнопка «Поставити в будильник телефона»
   (APK: planner://alarm → системний годинник Android). Свій будильник спрацьовує, коли застосунок відкритий. */
const ALM = { a: null, ctx: null, timer: null, snd: null };
const almList = () => { try { const L = JSON.parse(lsGet('alarms', '[]')); return Array.isArray(L) ? L : []; } catch (e) { return []; } };
const almSave = L => { lsSet('alarms', JSON.stringify(L)); };
// щойно увімкнений будильник не дзвонить за час, що вже минув сьогодні
const almArm = a => { const d = new Date(); a.fired = a.time <= pad(d.getHours()) + ':' + pad(d.getMinutes()) ? todayS() + ' ' + a.time : ''; };
const WD_SHORT = [_t('Пн'), _t('Вт'), _t('Ср'), _t('Чт'), _t('Пт'), _t('Сб'), _t('Нд')];
const almDaysTxt = a => !a.days || !a.days.length ? _t('один раз') : a.days.length === 7 ? _t('щодня') : a.days.join() === '0,1,2,3,4' ? _t('у будні') : a.days.join() === '5,6' ? _t('у вихідні') : a.days.map(i => WD_SHORT[i]).join(', ');
function almNext(a, from = new Date()) {
  const [h, m] = a.time.split(':').map(Number);
  for (let i = 0; i < 8; i++) { const d = new Date(from); d.setDate(d.getDate() + i); d.setHours(h, m, 0, 0); if (d <= from) continue; if (!a.days || !a.days.length || a.days.includes((d.getDay() + 6) % 7)) return d; }
  return null;
}
function almNextTxt() {
  const n = almList().filter(a => a.on).map(a => almNext(a)).filter(Boolean).sort((a, b) => a - b)[0]; if (!n) return '';
  const mins = Math.round((n - Date.now()) / 60000); const hh = Math.floor(mins / 60), mm = mins % 60;
  return _t`${pad(n.getHours())}:${pad(n.getMinutes())}, через ${hh ? hh + _t(' год ') : ''}${mm} хв`;
}
// посилання на системний будильник Android через APK (planner://alarm); без APK Chrome відкриє сторінку завантаження
const ALM_APK = 'https://github.com/DymaStar/planner/releases/latest/download/planner.apk';
function almSysLink(a) {
  const [h, m] = a.time.split(':').map(Number);
  const days = (a.days || []).map(i => (i + 1) % 7 + 1); // Calendar.MONDAY=2 … SUNDAY=1
  const qs = `h=${h}&m=${m}&msg=${encodeURIComponent(a.label || _t('Планувальник'))}${days.length ? '&days=' + days.join(',') : ''}`;
  return `intent://alarm?${qs}#Intent;scheme=planner;package=io.github.dymastar.planner;S.browser_fallback_url=${encodeURIComponent(ALM_APK)};end`;
}
const isAndroid = () => /Android/i.test(navigator.userAgent);
function alarmSheet() {
  const L = almList(); const nx = almNextTxt();
  const sh = openSheet(_t`${sheetHead(_t('Будильник'))}<div class="sb">
    ${nx ? _t`<p style="margin:0;font:600 20px/1.3 var(--serif)">Наступний: ${esc(nx)}</p>` : ''}
    <div class="list">${L.length ? L.map(a => _t`<div class="row almrow${a.on ? '' : ' off'}"><button class="main" data-aedit="${esc(a.id)}" style="border:0;background:none;text-align:left;padding:0"><span class="t almt">${esc(a.time)}</span><span class="s"><span>${esc(almDaysTxt(a))}</span>${a.label ? `<span>${esc(a.label)}</span>` : ''}<span>${a.anim === 'owl' ? _t('сова') : a.anim === 'oak' ? _t('дуб') : _t('дуб і сова')}</span></span></button>
      <label class="sw-tog"><input type="checkbox" data-aon="${esc(a.id)}" ${a.on ? 'checked' : ''} aria-label="Увімкнути ${esc(a.time)}"><span></span></label></div>`).join('') : _t('<div class="empty">Будильників ще немає.</div>')}</div>
    <div class="warn">Чесно: браузер і застосунок-сайт не можуть дзвонити, коли екран вимкнено або застосунок закрито. Тут будильник спрацює, лише якщо планувальник відкритий (наприклад, телефон на зарядці з відкритою сторінкою). Для надійного підйому натисни <b>«У будильник телефона»</b> в картці будильника${isAndroid() ? _t(': відкриється системний Годинник з уже виставленим часом (потрібен встановлений APK)') : _t(' (працює на Android з APK; на iPhone постав будильник у Годиннику вручну)')}.</div>
  </div><div class="btns"><button class="btn" data-atest>Подивитися анімацію</button><button class="btn pri" data-aadd>+ Будильник</button></div>`);
  bindClose(sh);
  sh.querySelectorAll('[data-aon]').forEach(c => c.onchange = () => { const L2 = almList(); const a = L2.find(x => x.id === c.dataset.aon); if (a) { a.on = c.checked; almArm(a); almSave(L2); } c.closest('.row').classList.toggle('off', !c.checked); if (c.checked) toast(_t('Задзвонить ') + almNextTxt()); });
  sh.querySelectorAll('[data-aedit]').forEach(b => b.onclick = () => { closeSheet(); alarmEdit(b.dataset.aedit); });
  sh.querySelector('[data-aadd]').onclick = () => { closeSheet(); alarmEdit(null); };
  sh.querySelector('[data-atest]').onclick = () => { closeSheet(); almAudioUnlock(); alarmFire({ id: 'test', time: pad(new Date().getHours()) + ':' + pad(new Date().getMinutes()), label: _t('Перевірка'), anim: 'both', sound: 'bell' }, true); };
}
function alarmEdit(id) {
  const L = almList();
  const a = id ? L.find(x => x.id === id) : { time: '07:00', days: [0, 1, 2, 3, 4], label: '', anim: 'both', sound: 'bell', on: true };
  if (!a) return;
  const sh = openSheet(_t`${sheetHead(id ? _t('Будильник') : _t('Новий будильник'))}<div class="sb">
    <input class="in almtime" type="time" id="at" value="${esc(a.time)}" aria-label="Час">
    <div class="fld"><span>Дні</span><div class="chips" id="ad">${WD_SHORT.map((w, i) => `<button class="chip${(a.days || []).includes(i) ? ' on' : ''}" data-d="${i}">${w}</button>`).join('')}</div><span class="qhint" style="font-size:13px">Жоден день не вибрано = один раз.</span></div>
    <label class="fld"><span>Підпис</span><input class="in" id="al" value="${esc(a.label || '')}" placeholder="На роботу, тренування…"></label>
    <div class="fld"><span>Анімація</span><div class="chips" id="aa">${[['both', _t('Дуб і сова')], ['oak', _t('Дуб струшується')], ['owl', _t('Сова прокидається')]].map(([k, n]) => `<button class="chip${a.anim === k ? ' on' : ''}" data-k="${k}">${n}</button>`).join('')}</div></div>
    <div class="fld"><span>Мелодія</span><div class="chips" id="as">${[['bell', _t('Дзвіночки')], ['soft', _t('Тиха, наростає')], ['old', _t('Старий механічний')]].map(([k, n]) => `<button class="chip${a.sound === k ? ' on' : ''}" data-k="${k}">${n}</button>`).join('')}</div></div>
    <button class="btn" data-sys>${ICON.bell}У будильник телефона</button>
  </div><div class="btns">${id ? _t('<button class="btn del" data-del>Видалити</button>') : ''}<button class="btn pri" data-ok>Зберегти</button></div>`);
  bindClose(sh);
  const q = s => sh.querySelector(s);
  const pick = (sel, key) => { q(sel).onclick = e => { const b = e.target.closest('[data-k]'); if (!b) return; a[key] = b.dataset.k; q(sel).querySelectorAll('.chip').forEach(c => c.classList.toggle('on', c === b)); if (key === 'sound') { almAudioUnlock(); almSound(b.dataset.k, 2.2); } }; };
  pick('#aa', 'anim'); pick('#as', 'sound');
  q('#ad').onclick = e => { const b = e.target.closest('[data-d]'); if (b) b.classList.toggle('on'); };
  const collect = () => { a.time = q('#at').value || '07:00'; a.days = [...q('#ad').querySelectorAll('.chip.on')].map(b => +b.dataset.d); a.label = q('#al').value.trim(); };
  q('[data-sys]').onclick = () => {
    collect();
    if (!isAndroid()) { toast(_t('Це працює на Android з APK. Тут постав будильник у Годиннику телефона.')); return; }
    location.href = almSysLink(a);
  };
  q('[data-ok]').onclick = () => {
    collect(); a.on = true; almArm(a);
    if (!id) { a.id = uid(); L.push(a); } else Object.assign(L.find(x => x.id === id), a);
    L.sort((x, y) => x.time.localeCompare(y.time)); almSave(L); closeSheet(); almAudioUnlock(); toast(_t('Задзвонить ') + almNextTxt()); render();
  };
  const del = q('[data-del]'); if (del) del.onclick = () => { almSave(L.filter(x => x.id !== id)); closeSheet(); render(); toast(_t('Видалено')); };
}
// звук: Web Audio, без файлів. Браузер дозволяє звук лише після дотику до сторінки, тож «розблоковуємо» його першим дотиком.
function almAudioUnlock() {
  try { if (!ALM.ctx) ALM.ctx = new (window.AudioContext || window.webkitAudioContext)(); if (ALM.ctx.state === 'suspended') ALM.ctx.resume(); } catch (e) {}
}
document.addEventListener('pointerdown', () => { if (almList().some(a => a.on)) almAudioUnlock(); }, { passive: true });
function almSound(kind, dur = 0, vol = 1) {
  const ctx = ALM.ctx; if (!ctx) return;
  const t0 = ctx.currentTime + .05; const out = ctx.createGain(); out.gain.value = .9 * vol; out.connect(ctx.destination);
  const note = (f, t, len, type = 'sine', g = .25) => { const o = ctx.createOscillator(), e = ctx.createGain(); o.type = type; o.frequency.value = f; e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + .015); e.gain.exponentialRampToValueAtTime(.0008, t + len); o.connect(e); e.connect(out); o.start(t); o.stop(t + len + .05); };
  let span;
  if (kind === 'old') { for (let i = 0; i < 24; i++) { note(2100, t0 + i * .07, .06, 'square', .06); note(1580, t0 + i * .07 + .035, .05, 'square', .05); } span = 2.4; }
  else if (kind === 'soft') { [392, 494, 587, 784].forEach((f, i) => { note(f, t0 + i * .5, 1.6, 'sine', .18); note(f * 2, t0 + i * .5, .9, 'sine', .04); }); span = 3; }
  else { [1047, 1319, 1568, 2093, 1568, 1319].forEach((f, i) => { note(f, t0 + i * .18, 1.1, 'sine', .2); note(f * 2.76, t0 + i * .18, .4, 'sine', .03); }); span = 2.2; }
  if (dur) setTimeout(() => { try { out.disconnect(); } catch (e) {} }, dur * 1000 + 300);
  return span;
}
const OWL_SVG = `<g class="owl"><ellipse cx="0" cy="0" rx="17" ry="21" fill="#7a5a3a"/><ellipse cx="0" cy="5" rx="11" ry="13" fill="#d9c39a"/>
  <path class="owl-wl" d="M-16-6c-8 6-9 18-2 26 3-8 4-17 2-26z" fill="#5e4329"/><path class="owl-wr" d="M16-6c8 6 9 18 2 26-3-8-4-17-2-26z" fill="#5e4329"/>
  <path d="M-15-17l5 6M15-17l-5 6" stroke="#5e4329" stroke-width="5" stroke-linecap="round"/>
  <circle cx="-7" cy="-8" r="7" fill="#f6ecd2"/><circle cx="7" cy="-8" r="7" fill="#f6ecd2"/>
  <circle class="owl-p" cx="-7" cy="-8" r="3.4" fill="#2a1a0c"/><circle class="owl-p" cx="7" cy="-8" r="3.4" fill="#2a1a0c"/>
  <rect class="owl-lid" x="-15" y="-16" width="16" height="16" rx="8" fill="#7a5a3a"/><rect class="owl-lid" x="-1" y="-16" width="16" height="16" rx="8" fill="#7a5a3a"/>
  <path class="owl-bk" d="M-3-2l3 5 3-5z" fill="#e0a43a"/><ellipse class="owl-yawn" cx="0" cy="1" rx="3" ry="0" fill="#5a1f12"/>
  <path d="M-6 21l-2 4M-2 21v4M2 21v4M6 21l2 4" stroke="#e0a43a" stroke-width="2" stroke-linecap="round"/></g>`;
function alarmFire(a, test) {
  if (document.querySelector('.alarm')) return;
  ALM.a = a;
  const se = season(); const leafC = { spring: ['#9cc46a', '#f4c6d6'], summer: ['#5f8f35', '#7fae4a'], autumn: ['#d98a00', '#b5541d', '#e0b040'], winter: ['#ffffff', '#e8eef5'] }[se];
  const anim = a.anim || 'both';
  const leaves = Array.from({ length: 26 }, (_, i) => `<i style="left:${(8 + Math.random() * 84).toFixed(1)}%;--d:${(2.6 + Math.random() * 2.8).toFixed(2)}s;--w:${(Math.random() * 2.4).toFixed(2)}s;--x:${((Math.random() - .5) * 120).toFixed(0)}px;--r:${(Math.random() * 720 - 360).toFixed(0)}deg;background:${leafC[i % leafC.length]};${se === 'winter' ? 'border-radius:50%;width:7px;height:7px;' : ''}"></i>`).join('');
  const d = new Date();
  const el = document.createElement('div'); el.className = 'alarm' + (anim === 'owl' ? ' a-owl' : anim === 'oak' ? ' a-oak' : '');
  el.setAttribute('role', 'alertdialog'); el.setAttribute('aria-label', _t('Будильник ') + a.time);
  el.innerHTML = _t`<div class="al-top"><div class="al-time">${esc(a.time)}</div><div class="al-lbl">${esc(a.label || _t('Доброго ранку'))} · ${esc(WDL[d.getDay()])}, ${dayMon(d)}</div></div>
    <div class="al-scene"><svg viewBox="0 0 400 330" preserveAspectRatio="xMidYMax meet" aria-hidden="true"><defs><radialGradient id="alsun" cx="58%" cy="72%" r="50%"><stop offset="0" stop-color="#ffd98a" stop-opacity=".9"/><stop offset="1" stop-color="#ffd98a" stop-opacity="0"/></radialGradient><linearGradient id="alfade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".3" stop-color="#fff"/></linearGradient><mask id="almask"><rect width="400" height="330" fill="url(#alfade)"/></mask></defs>
      <rect class="al-glow" width="400" height="330" fill="url(#alsun)"/>
      <g class="al-oak" mask="url(#almask)"><image href="img/oak-morning.webp" x="0" y="8" width="400" height="321" preserveAspectRatio="xMidYMax slice"/></g>
      ${anim === 'oak' ? '' : `<g transform="translate(282 214) scale(1.35)"><g class="al-owl">${OWL_SVG}</g></g>`}
      <g class="al-zz"><text x="300" y="170">z</text><text x="312" y="152">z</text><text x="326" y="132">Z</text></g></svg>
      <div class="al-leaves">${anim === 'owl' ? '' : leaves}</div></div>
    <div class="al-btns"><button class="btn" data-snooze>Ще 5 хвилин</button><button class="btn pri" data-wake>Я прокинувся</button></div>`;
  document.body.appendChild(el);
  requestAnimationFrame(() => el.classList.add('on'));
  // звук повторюється й наростає; вібрація
  almAudioUnlock(); let n = 0;
  const ring = () => { if (!ALM.a) return; const sp = almSound(a.sound || 'bell', 0, Math.min(1, .35 + n * .12)) || 2.4; n++; try { navigator.vibrate && navigator.vibrate([400, 200, 400]); } catch (e) {} ALM.snd = setTimeout(ring, (sp + 1.2) * 1000); };
  ring();
  // дуб струшується хвилями
  const shake = () => { const o = el.querySelector('.al-oak'); if (!o) return; o.classList.remove('shk'); void el.offsetWidth; requestAnimationFrame(() => o.classList.add('shk')); el.querySelector('.al-leaves')?.classList.remove('go'); requestAnimationFrame(() => el.querySelector('.al-leaves')?.classList.add('go')); };
  if (anim !== 'owl') { shake(); ALM.timer = setInterval(shake, 6000); }
  if (!test && document.hidden) notify(_t('Будильник ') + a.time, a.label || _t('Час прокидатися'), 'alarm-' + a.id);
  const stop = () => { ALM.a = null; clearTimeout(ALM.snd); clearInterval(ALM.timer); try { navigator.vibrate && navigator.vibrate(0); } catch (e) {} el.classList.remove('on'); setTimeout(() => el.remove(), 350); };
  el.querySelector('[data-wake]').onclick = () => { el.classList.add('awake'); setTimeout(stop, test ? 900 : 700); if (!test) toast(_t('Доброго ранку! ') + (topThree()[0] ? _t('Перша справа: ') + topThree()[0].title : '')); };
  el.querySelector('[data-snooze]').onclick = () => { if (!test) lsSet('alarmSnooze', JSON.stringify({ id: a.id, at: Date.now() + 5 * 60000 })); stop(); toast(test ? _t('Це була перевірка') : _t('Задзвонить через 5 хвилин')); };
}
function alarmTick() {
  if (ALM.a) return;
  const d = new Date(); const hm = pad(d.getHours()) + ':' + pad(d.getMinutes()); const today = todayS(); const wd = (d.getDay() + 6) % 7;
  try { const sn = JSON.parse(lsGet('alarmSnooze', 'null')); if (sn && Date.now() >= sn.at) { lsSet('alarmSnooze', ''); if (Date.now() - sn.at < 10 * 60000) { const a = almList().find(x => x.id === sn.id); if (a) return alarmFire(a); } } } catch (e) {}
  const L = almList(); let fire = null;
  for (const a of L) {
    if (!a.on || a.fired === today + ' ' + a.time) continue;
    if (a.days && a.days.length && !a.days.includes(wd)) continue;
    const [h, m] = a.time.split(':').map(Number); const at = new Date(d); at.setHours(h, m, 0, 0);
    // спрацьовує в свою хвилину або до 3 хвилин пізніше (якщо вкладка спала)
    if (d >= at && d - at < 3 * 60000) { a.fired = today + ' ' + a.time; if (!a.days || !a.days.length) a.on = false; fire = a; break; }
  }
  if (fire) { almSave(L); alarmFire(fire); }
}
setInterval(alarmTick, 5000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) alarmTick(); });
/* ---------- хвиля 9: сцена місяця, тваринка на дубі, сцена під дубом, «Зміст» з перегортанням ---------- */
const sceneOn = () => lsGet('oakScene', '1') !== '0';
const underOn = () => lsGet('underOak', '1') !== '0';
const PETS = [['squirrel', _t('Білка')], ['owl', _t('Сова')], ['fox', _t('Лисиця')], ['none', _t('Без тваринки')]];
const petKind = () => { const p = lsGet('oakPet', 'squirrel'); return PETS.some(x => x[0] === p) ? p : 'squirrel'; };
const F1 = n => (+n).toFixed(1);

/* what each month looks like: leaves of the drawn oak, tone of the photo, what falls from the crown */
const MONTH_LOOK = [
  { n: _t('сніг і снігурі'), fall: 'snow', ph: 'grayscale(.8) brightness(1.1) contrast(.9)' },
  { n: _t('останній сніг'), fall: 'snow', ph: 'grayscale(.7) brightness(1.08) contrast(.92)' },
  { n: _t('проліски й перші бруньки'), leaf: ['#8a6a3a', '#9a7a4a', '#a3b46a', '#7a5a2c', '#6e4420', '#b2c477'], dens: .4, fall: 'leaf', cols: ['#a3b46a', '#9a8a4a'], every: 9000, ph: 'grayscale(.45) sepia(.15) brightness(1.04)' },
  { n: _t('цвіт'), leaf: ['#b9d77a', '#cfe39a', '#f3d6e0', '#f7e9ef', '#a6c862', '#e9b8c8'], dens: .9, fall: 'petal', cols: ['#f7e3ea', '#f3cfdc', '#fff6f8'], every: 2600, ph: 'hue-rotate(-14deg) saturate(1.1) brightness(1.06)' },
  { n: _t('молода зелень і кульбаби'), fall: 'petal', cols: ['#fff6f8', '#f3e3ea'], every: 5200, ph: 'hue-rotate(-10deg) saturate(1.2) brightness(1.04)' },
  { n: _t('зелень і ромашки'), fall: 'leaf', every: 8000, ph: '' },
  { n: _t('літо й маки'), fall: 'leaf', every: 8000, ph: 'saturate(1.08)' },
  { n: _t('стиглі жолуді'), leaf: ['#5d7a34', '#4f6b2e', '#7d9440', '#a89a3c', '#6f8a3c', '#b5a24a'], fall: 'leaf', every: 6000, ph: 'sepia(.15) saturate(1.1)' },
  { n: _t('перше жовте листя'), leaf: ['#6f8a3c', '#8f9a3c', '#c0a22a', '#d29a2a', '#7d8a3c', '#b5762a'], fall: 'leaf', cols: ['#c0a22a', '#d29a2a', '#b5762a', '#8f9a3c'], every: 3400, ph: 'sepia(.3) saturate(1.3) hue-rotate(-8deg)' },
  { n: _t('золотий листопад'), fall: 'leaf', cols: ['#d29a2a', '#c08a1e', '#a8622a', '#e0b040', '#b5762a'], every: 1700, ph: 'sepia(.55) saturate(1.55) hue-rotate(-18deg)' },
  { n: _t('голі гілки й журавлі'), leaf: ['#8f4a1e', '#a8622a', '#7a4a22', '#9c6b35', '#6e4420', '#b07a3a'], dens: .38, fall: 'leaf', cols: ['#8f4a1e', '#7a4a22', '#9c6b35'], every: 4200, ph: 'sepia(.35) grayscale(.35) brightness(.96)' },
  { n: _t('сніг і вогники'), fall: 'snow', ph: 'grayscale(.75) brightness(1.08) contrast(.92)' }
];
const monthLook = (d = new Date()) => sceneOn() ? MONTH_LOOK[d.getMonth()] : {};

/* where things stand in each kind of oak picture (svg units of that picture) */
function oakGeo(mode) {
  if (mode === 'drawn') return { x0: -10, x1: 410, gy: 244, tx: 200, fork: [200, 176], sky: 10, k: 1 };
  if (mode === 'photo') {
    const ev = !(new Date().getHours() >= 4 && new Date().getHours() < 12);
    return ev ? { x0: 0, x1: 400, gy: 256, tx: 202, fork: [196, 180], sky: 16, k: 1.15, perch: [[118, 178], [292, 160], [160, 128]] }
      : { x0: 0, x1: 400, gy: 317, tx: 202, fork: [196, 222], sky: 16, k: 1.15, perch: [[110, 182], [300, 190], [236, 150]] };
  }
  return { x0: 40, x1: 360, gy: 222, tx: 200, fork: [200, 160], sky: 30, k: .95, mono: true };
}

/* little drawings for the month scene, each standing on (x, y) */
const MS = {
  snowdrop: (x, y) => `<path d="M${F1(x)} ${F1(y)}q.6-6 3.4-8.4" stroke="#5d7a34" stroke-width="1.1" fill="none"/><path d="M${F1(x - 1)} ${F1(y)}q-2-4-4-5" stroke="#6f8a3c" stroke-width="1.6" fill="none" stroke-linecap="round"/><path d="M${F1(x + 1.6)} ${F1(y - 8.6)}q1.8-.6 2.6 1.6q.2 2.8-1.2 3.6q-1.8-.6-1.4-5.2z" fill="#fff" stroke="#c9d6c0" stroke-width=".4"/>`,
  bloom: (x, y, c) => `<path d="M${F1(x)} ${F1(y)}v-6" stroke="#6f8a3c" stroke-width="1"/>` + [0, 72, 144, 216, 288].map(a => `<circle cx="${F1(x + Math.cos(a * Math.PI / 180) * 1.8)}" cy="${F1(y - 7 + Math.sin(a * Math.PI / 180) * 1.8)}" r="1.5" fill="${c}"/>`).join('') + `<circle cx="${F1(x)}" cy="${F1(y - 7)}" r=".9" fill="#e8c34a"/>`,
  dandelion: (x, y, puff) => `<path d="M${F1(x)} ${F1(y)}q-1-5 0-8" stroke="#6f8a3c" stroke-width="1" fill="none"/>` + (puff ? `<circle cx="${F1(x)}" cy="${F1(y - 10)}" r="3.2" fill="#fff" fill-opacity=".8" stroke="#ddd" stroke-width=".4"/>` : `<circle cx="${F1(x)}" cy="${F1(y - 9.5)}" r="2.6" fill="#f2c14e"/><circle cx="${F1(x)}" cy="${F1(y - 9.5)}" r="1.3" fill="#e0a52a"/>`),
  chamomile: (x, y) => `<path d="M${F1(x)} ${F1(y)}v-8" stroke="#6f8a3c" stroke-width="1"/>` + Array.from({ length: 8 }, (_, i) => `<ellipse cx="${F1(x + Math.cos(i * Math.PI / 4) * 2.4)}" cy="${F1(y - 9 + Math.sin(i * Math.PI / 4) * 2.4)}" rx="1.5" ry=".8" transform="rotate(${i * 45} ${F1(x + Math.cos(i * Math.PI / 4) * 2.4)} ${F1(y - 9 + Math.sin(i * Math.PI / 4) * 2.4)})" fill="#fff"/>`).join('') + `<circle cx="${F1(x)}" cy="${F1(y - 9)}" r="1.3" fill="#e8b33a"/>`,
  poppy: (x, y) => `<path d="M${F1(x)} ${F1(y)}q1-6-.5-10" stroke="#6f8a3c" stroke-width="1" fill="none"/><path d="M${F1(x - 3.4)} ${F1(y - 11)}q0-3.6 3.4-3.6q3.4 0 3.4 3.6q-1.6 2.4-3.4 2.4q-1.8 0-3.4-2.4z" fill="#d8352a"/><circle cx="${F1(x)}" cy="${F1(y - 11.6)}" r="1" fill="#2a1a14"/>`,
  grass: (x, y, c) => `<path d="M${F1(x)} ${F1(y)}q-1-5-3-8M${F1(x + 1)} ${F1(y)}q0-6 1-10M${F1(x + 2)} ${F1(y)}q2-4 4-6" stroke="${c}" stroke-width="1" fill="none" stroke-linecap="round"/>`,
  shroom: (x, y, c) => `<path d="M${F1(x - 1.2)} ${F1(y)}v-4.5h2.4v4.5z" fill="#efe3c8"/><path d="M${F1(x - 4.4)} ${F1(y - 4)}q4.4-6 8.8 0z" fill="${c}"/>` + (c === '#c8372d' ? `<circle cx="${F1(x - 1.4)}" cy="${F1(y - 6)}" r=".6" fill="#fff"/><circle cx="${F1(x + 1.6)}" cy="${F1(y - 5.2)}" r=".5" fill="#fff"/>` : ''),
  acorn: (x, y) => `<ellipse cx="${F1(x)}" cy="${F1(y - 2.4)}" rx="2" ry="2.6" fill="#9a6a2a"/><path d="M${F1(x - 2.3)} ${F1(y - 3.6)}q2.3-2.6 4.6 0z" fill="#5a3a14"/>`,
  leaf: (x, y, c, r) => `<path d="M${F1(x)} ${F1(y)}c2-3 6-3 7 0c-1 3-5 3.6-7 0z" fill="${c}" transform="rotate(${r} ${F1(x)} ${F1(y)})"/>`,
  bullfinch: (x, y, s = 1) => `<g transform="translate(${F1(x)} ${F1(y)}) scale(${s})"><path d="M-5 -3l-4 1.4 4 .6z" fill="#3a3d44"/><ellipse cx="0" cy="-3.4" rx="5" ry="3.8" fill="#5b616c"/><path d="M-1.6 -3.2q3.4 4.4 6.4-.6q-.6 3.4-3.2 4q-2.4.2-3.2-3.4z" fill="#d9483b"/><circle cx="3.6" cy="-6.2" r="2.6" fill="#1d1f24"/><path d="M5.8 -6.4l1.6.5-1.6.7z" fill="#2a2a2a"/><circle cx="4.3" cy="-6.6" r=".45" fill="#fff"/><path d="M-1 0v1.4M1 0v1.4" stroke="#3a3d44" stroke-width=".6"/></g>`,
  bird: (x, y, s) => `<path d="M${F1(x - 4 * s)} ${F1(y - 1.4 * s)}q${F1(2 * s)} -${F1(1.6 * s)} ${F1(4 * s)} ${F1(1.4 * s)}q${F1(2 * s)} -${F1(3 * s)} ${F1(4 * s)} -${F1(1.4 * s)}" fill="none" stroke-width="${F1(.9 * s)}" stroke-linecap="round"/>`,
  bfly: (x, y, c, i) => `<g class="ff bfly" style="--t:${7 + i * 2}s;--x:${(i % 2 ? -1 : 1) * (30 + i * 8)}px;--y:${-14 - i * 4}px;animation-delay:${-i * 2.3}s"><g transform="translate(${F1(x)} ${F1(y)})"><g class="wing"><path d="M0 0c-4-5-8-3-6 0c-2 2 0 4 6 0z" fill="${c}"/><path d="M0 0c4-5 8-3 6 0c2 2 0 4-6 0z" fill="${c}"/></g><path d="M0 -2v4" stroke="#3a2a14" stroke-width=".8"/></g></g>`
};

function monthLayer(g) {
  const m = new Date().getMonth(), R = rng(9000 + m * 31 + new Date().getFullYear());
  const mono = !!g.mono, wx = weatherNow();
  const h = new Date().getHours(), night = wx ? !wx.day : h >= 21 || h < 6;
  const C = c => mono ? 'currentColor' : c;
  let back = '', front = '', ground = '';
  // spots along the ground, not on the trunk; deterministic within the month
  const spots = (n, gap = 26) => { const out = []; for (let i = 0; i < n * 4 && out.length < n; i++) { const x = g.x0 + 14 + R() * (g.x1 - g.x0 - 28); if (Math.abs(x - g.tx) < gap) continue; out.push([x, g.gy - 1 + R() * 2.5]); } return out.sort((a, b) => a[1] - b[1]); };
  const fs = mono ? 1.3 : 1.45 * g.k, at = (x, y, h) => `<g transform="translate(${F1(x)} ${F1(y)}) scale(${fs})">${h}</g>`;
  const T0 = OAK.tips || [], pick = n => Array.from({ length: Math.min(n, T0.length) }, (_, i) => T0[Math.floor((i + .5) * T0.length / Math.min(n, T0.length))]);
  if (mono) {
    // the schematic tree stays one-tone: a few quiet signs of the month only
    const sym = { 0: 'flake', 1: 'flake', 11: 'flake', 2: 'bud', 3: 'bloom', 4: 'bloom', 5: 'bloom', 6: 'bloom', 7: 'acorn', 8: 'leaf', 9: 'leaf', 10: 'bird' }[m];
    if (sym === 'bloom') ground += spots(7, 40).map(([x, y]) => `<circle cx="${F1(x)}" cy="${F1(y - 5)}" r="1.8"/><path d="M${F1(x)} ${F1(y)}v-4" stroke="currentColor" stroke-width=".9"/>`).join('');
    if (sym === 'bud') ground += spots(6, 40).map(([x, y]) => `<path d="M${F1(x)} ${F1(y)}q.6-5 2.6-6" stroke="currentColor" stroke-width=".9" fill="none"/><ellipse cx="${F1(x + 2.8)}" cy="${F1(y - 5)}" rx="1" ry="1.8"/>`).join('');
    if (sym === 'acorn') ground += spots(6, 40).map(([x, y]) => at(x, y, MS.acorn(0, 0)).replace(/fill="#[0-9a-f]+"/g, 'fill="currentColor"')).join('');
    if (sym === 'leaf') ground += spots(m === 9 ? 10 : 5, 30).map(([x, y]) => at(x, y, MS.leaf(0, 0, 'currentColor', (R() * 360) | 0))).join('');
    if (sym === 'bird') back += `<g class="mbirds" stroke="currentColor" opacity=".7">${[0, 1, 2, 3, 4].map(i => MS.bird(60 + i * 12, g.sky + 18 + Math.abs(i - 2) * 6, 1.3)).join('')}</g>`;
    return `<g class="mscene mono" fill="currentColor" opacity=".7">${back}${ground}</g>`;
  }
  const photo = g.k > 1;
  if (m === 11 || m <= 1) {
    // snowdrifts at the trunk and a light snowfall; bullfinches in January and February; warm lights in December
    const op = photo ? .5 : .9;
    if (!photo) ground += `<ellipse cx="${g.tx - 40}" cy="${g.gy + 1}" rx="46" ry="5" fill="#fbfbf7" opacity="${op}"/><ellipse cx="${g.tx + 52}" cy="${g.gy + 1.5}" rx="56" ry="5.5" fill="#fbfbf7" opacity="${op}"/>`;
    if (!(wx && wx.kind === 'snow')) front += `<g fill="#ffffff" opacity="${photo ? .85 : .95}">` + Array.from({ length: 16 }, () => `<circle class="flake" cx="${F1(g.x0 + R() * (g.x1 - g.x0))}" cy="-6" r="${F1(1.1 + R() * 1.6)}" style="--t:${F1(7 + R() * 6)}s;--x:${((R() - .5) * 40) | 0}px;animation-delay:${F1(-R() * 12)}s"/>`).join('') + `</g>`;
    if (m <= 1) { const P = g.perch || (T0.length ? pick(5).slice(1, 4).filter((_, i) => i !== 1) : []); front += P.slice(0, 2).map(([x, y], i) => at(x, y, MS.bullfinch(0, 0, g.k * (i ? .9 : 1)))).join(''); }
    if (m === 11 && !g.noLights) front += `<g>` + pick(24).map(([x, y], i) => `<circle class="tw lights" cx="${F1(x)}" cy="${F1(y + 4)}" r="${photo ? 2.8 : 2.6}" fill="${['#ffd75a', '#ffb347', '#fff2b0', '#ff8a5c'][i % 4]}" style="animation-delay:${F1(-R() * 3)}s"/>`).join('') + `</g>`;
  } else if (m === 2) {
    ground += spots(9).map(([x, y]) => at(x, y, MS.snowdrop(0, 0))).join('') + (photo ? '' : `<ellipse cx="${g.tx + 70}" cy="${g.gy + 1}" rx="26" ry="3" fill="#fbfbf7" opacity=".75"/>`);
    back += `<g class="mbirds" stroke="${night ? '#c9c2b0' : '#4a3a2a'}" opacity=".75">${[0, 1, 2, 3, 4, 5, 6].map(i => MS.bird(40 + i * 11, g.sky + 26 + Math.abs(i - 3) * 6, 1.2)).join('')}</g>`;
  } else if (m === 3) {
    ground += spots(12).map(([x, y], i) => at(x, y, MS.bloom(0, 0, i % 2 ? '#f3cfdc' : '#fff'))).join('');
    if (photo) front += pick(26).map(([x, y], i) => `<g opacity=".85">${MS.bloom(x, y + 7, i % 3 ? '#fbe3ec' : '#ffffff').replace(/<path[^>]*\/>/, '')}</g>`).join('');
  } else if (m === 4) {
    ground += spots(14).map(([x, y], i) => at(x, y, MS.dandelion(0, 0, i % 5 === 4))).join('') + spots(6).map(([x, y]) => at(x, y, MS.grass(0, 0, '#6f8a3c'))).join('');
    front += [0, 1].map(i => MS.bfly(g.tx + (i ? 90 : -110), g.gy - 50 - i * 30, i ? '#f2c14e' : '#fff', i)).join('');
  } else if (m === 5 || m === 6) {
    ground += spots(m === 5 ? 12 : 10).map(([x, y], i) => m === 5 ? at(x, y, MS.chamomile(0, 0)) : (i % 3 ? at(x, y, MS.poppy(0, 0)) : at(x, y, MS.chamomile(0, 0)))).join('') + spots(8).map(([x, y]) => at(x, y, MS.grass(0, 0, '#5d7a34'))).join('');
    if (!night) front += [0, 1, 2].map(i => MS.bfly(g.tx + [-120, 100, 40][i], g.gy - [60, 90, 130][i], ['#f2c14e', '#7fa8d8', '#e98a4a'][i], i)).join('');
  } else if (m === 7) {
    ground += spots(12).map(([x, y]) => at(x, y, MS.grass(0, 0, '#c9a54a'))).join('') + spots(8, 18).map(([x, y]) => at(x, y, MS.acorn(0, 0))).join('');
    if (night) back += [0, 1].map(i => `<path class="shoot" d="M${80 + i * 170} ${g.sky + 8 + i * 12}l-26 12" stroke="#fff2c0" stroke-width="1.4" stroke-linecap="round" style="animation-delay:${i * 3.7}s"/>`).join('');
  } else if (m === 8) {
    ground += spots(5, 30).map(([x, y], i) => at(x, y, MS.shroom(0, 0, i % 2 ? '#c8372d' : '#8a5a2c'))).join('') + spots(8).map(([x, y]) => at(x, y, MS.leaf(0, 0, ['#c0a22a', '#d29a2a', '#8f9a3c'][(R() * 3) | 0], (R() * 360) | 0))).join('');
    back += `<path d="M${g.x0 + 20} ${g.sky + 50}q60 18 120 4" stroke="#fff" stroke-opacity=".5" stroke-width=".6" fill="none"/>`;
  } else if (m === 9) {
    ground += spots(26, 8).map(([x, y]) => at(x, y, MS.leaf(0, 0, ['#d29a2a', '#c08a1e', '#a8622a', '#e0b040', '#b5762a'][(R() * 5) | 0], (R() * 360) | 0))).join('');
    ground += `<g>${Array.from({ length: 14 }, () => MS.leaf(g.tx + 34 + R() * 26, g.gy - R() * 5, ['#d29a2a', '#a8622a', '#e0b040'][(R() * 3) | 0], (R() * 360) | 0)).join('')}</g>`;
  } else if (m === 10) {
    ground += spots(18, 8).map(([x, y]) => at(x, y, MS.leaf(0, 0, ['#8f4a1e', '#7a4a22', '#9c6b35', '#6e4420'][(R() * 4) | 0], (R() * 360) | 0))).join('');
    back += `<g class="mbirds back" stroke="${night ? '#c9c2b0' : '#4a3a2a'}" opacity=".7">${[0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => MS.bird(260 + i * 10, g.sky + 20 + Math.abs(i - 4) * 5, 1.3)).join('')}</g>`;
  }
  return `<g class="mscene">${back}${ground}${front}</g>`;
}

/* the animal: local coordinates, feet at (0,0), facing right, about 36 units tall.
   Painted look: soft gradients (light from the upper right), fur tufts along the edges, a fine hair texture;
   flat one-tone version for the schematic tree («Коло», «Вузол»). */
const PET_ART = {};
function furEdge(pts, side, amp, every, seed) {
  // walk a polyline and push the outline out in small rounded tufts: a fur edge instead of a smooth one
  const R = rng(seed), out = [];
  for (let i = 0; i < pts.length; i++) {
    const [x, y] = pts[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    let nx = -(b[1] - a[1]), ny = b[0] - a[0]; const L = Math.hypot(nx, ny) || 1; nx = nx / L * side; ny = ny / L * side;
    const k = i % every === 0 ? amp * (.6 + R() * .6) : 0;
    out.push([x + nx * k, y + ny * k]);
  }
  return out;
}
const bez = (p0, p1, p2, p3, n) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, u = 1 - t; return [u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0], u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]]; });
const smoothD = (pts, close) => {
  // Catmull-Rom through the points → cubic path
  let d = `M${F1(pts[0][0])} ${F1(pts[0][1])}`;
  const n = pts.length, P = i => pts[close ? (i + n) % n : Math.max(0, Math.min(n - 1, i))];
  for (let i = 0; i < (close ? n : n - 1); i++) {
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
    d += `C${F1(p1[0] + (p2[0] - p0[0]) / 6)} ${F1(p1[1] + (p2[1] - p0[1]) / 6)} ${F1(p2[0] - (p3[0] - p1[0]) / 6)} ${F1(p2[1] - (p3[1] - p1[1]) / 6)} ${F1(p2[0])} ${F1(p2[1])}`;
  }
  return d + (close ? 'Z' : '');
};
// a plume (tail) around a spine: width profile w(t), tufted outer edge, hair strands inside
function plume(spine, w, seed, tuft = 1.3) {
  const n = spine.length - 1, L = [], Rr = [];
  spine.forEach(([x, y], i) => {
    const a = spine[Math.max(0, i - 1)], b = spine[Math.min(n, i + 1)];
    let nx = -(b[1] - a[1]), ny = b[0] - a[0]; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
    const ww = w(i / n); L.push([x + nx * ww, y + ny * ww]); Rr.push([x - nx * ww, y - ny * ww]);
  });
  const outer = furEdge(L, 1, tuft, 2, seed), inner = furEdge(Rr, -1, tuft * .12, 4, seed + 1);
  const ring = outer.concat(inner.reverse());
  const R = rng(seed + 7); let hair = '';
  for (let s = 0; s < 9; s++) {
    const off = (R() - .5) * 1.5, t0 = R() * .3, t1 = .55 + R() * .45, pts = [];
    for (let i = Math.round(t0 * n); i <= Math.round(t1 * n); i++) {
      const [x, y] = spine[i], a = spine[Math.max(0, i - 1)], b = spine[Math.min(n, i + 1)];
      let nx = -(b[1] - a[1]), ny = b[0] - a[0]; const l = Math.hypot(nx, ny) || 1;
      const ww = w(i / n) * off; pts.push([x + nx / l * ww, y + ny / l * ww]);
    }
    if (pts.length > 2) hair += `<path d="${smoothD(pts)}" stroke="${s % 3 ? 'var(--ph)' : 'var(--pd)'}" stroke-opacity="${s % 3 ? .35 : .3}" stroke-width="${F1(.35 + R() * .35)}" fill="none"/>`;
  }
  return { d: smoothD(ring, true), hair };
}
function petBody(kind, flat) {
  const key = kind + (flat ? ':f' : '');
  if (PET_ART[key]) return PET_ART[key];
  const id = 'pt' + kind[0];
  const F = (g, c) => flat ? c : `url(#${id}${g})`;
  // shared paint: body (radial, lit from the upper right), belly, deep shade; flat = theme colour only
  const defs = flat ? '' : `<defs>
    <radialGradient id="${id}b" cx=".68" cy=".28" r=".85"><stop offset="0" stop-color="var(--ph)"/><stop offset=".5" stop-color="var(--pf)"/><stop offset="1" stop-color="var(--pd)"/></radialGradient>
    <radialGradient id="${id}c" cx=".7" cy=".3" r=".9"><stop offset="0" stop-color="#fffaf0"/><stop offset=".65" stop-color="var(--pb)"/><stop offset="1" stop-color="var(--pc)"/></radialGradient>
    <linearGradient id="${id}t" x1="0" y1="1" x2=".4" y2="0"><stop offset="0" stop-color="var(--pd)"/><stop offset=".45" stop-color="var(--pf)"/><stop offset="1" stop-color="var(--ph)"/></linearGradient>
    <radialGradient id="${id}e" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#5a3a20"/><stop offset=".55" stop-color="#1b120a"/><stop offset="1" stop-color="#0a0604"/></radialGradient></defs>`;
  const eye = (x, y, r, look = .25) => `<g class="eo"><circle cx="${x}" cy="${y}" r="${r}" fill="${flat ? 'var(--pd)' : `url(#${id}e)`}"/>${flat ? '' : `<circle cx="${F1(x + r * look)}" cy="${F1(y - r * .38)}" r="${F1(r * .34)}" fill="#fff"/><circle cx="${F1(x - r * .35)}" cy="${F1(y + r * .4)}" r="${F1(r * .14)}" fill="#fff" opacity=".7"/>`}</g>`;
  const shut = (x, y, r) => `<path class="es" d="M${F1(x - r)} ${F1(y)}q${F1(r)} ${F1(r * .9)} ${F1(r * 2)} 0" stroke="${flat ? 'var(--pd)' : '#1b120a'}" stroke-width=".8" fill="none" stroke-linecap="round"/>`;
  let h = '';
  if (kind === 'squirrel') {
    // big S-shaped bushy tail with a curled tip, behind the back
    const sp = bez([0, -4], [-14, -5], [-16, -28], [-6, -37], 22).concat(bez([-6, -37], [-1, -41], [4.6, -37.6], [1.4, -33.6], 8).slice(1));
    const tail = plume(sp, t => t < .12 ? 2.4 + t * 30 : t < .7 ? 6 + Math.sin((t - .12) / .58 * Math.PI) * 1.6 : 6 * (1 - (t - .7) / .3) + 1.2, 41, 1.5);
    h = `${defs}<g class="pin">
    <g class="tail"><path d="${tail.d}" fill="${F('t', 'var(--pf)')}"/>${flat ? '' : tail.hair}</g>
    <path d="M-1 -1C-5 -4 -5 -12 -1 -16C2 -19 7 -18 9 -15C11 -11 10 -5 8 -1Z" fill="${F('b', 'var(--pf)')}"/>
    <path d="M-2 -1C-5 -3 -5 -8 -2 -10C1 -12 5 -11 6 -8C6 -5 5 -2 3 -1Z" fill="${F('b', 'var(--pf)')}" ${flat ? '' : 'stroke="var(--pd)" stroke-opacity=".35" stroke-width=".5"'}/>
    <path d="M6 -2C9 -5 10 -11 8 -16C10 -12 11.5 -6 9.5 -1.5Z" fill="${F('c', 'var(--pb)')}"/>
    <path d="M5.5 -16C8 -14 9.6 -9 8.6 -3C11 -7 11 -13 8.4 -17Z" fill="${F('c', 'var(--pb)')}" opacity=".95"/>
    <g class="head">
      <path d="M2.4 -22.6C2.4 -27.6 6 -30 10 -29.6C13.4 -29.2 15 -27 16.6 -24.2C17.8 -22 17.4 -20.2 15.6 -19.4C13.6 -18.6 11 -18.2 8.4 -18.4C5 -18.6 2.4 -19.8 2.4 -22.6Z" fill="${F('b', 'var(--pf)')}"/>
      <path d="M10.6 -18.7C12.6 -18.5 14.8 -18.9 15.8 -19.8C15.6 -20.8 14.9 -21.3 14 -21.1C12.8 -20.8 11.6 -20.3 10.6 -19.8Z" fill="${F('c', 'var(--pb)')}"/>
      <g class="ear"><path d="M5.2 -27.6C4.6 -31 5.4 -34 6.6 -35.6C8.6 -33.6 9.4 -30.6 8.8 -28.2Z" fill="${F('b', 'var(--pf)')}"/>
      <path d="M6 -28.6C5.8 -31 6.3 -32.8 6.9 -33.8C7.9 -32.4 8.4 -30.6 8.1 -28.8Z" fill="${flat ? 'var(--pb)' : '#d99a7a'}" opacity=".8"/>
      <path d="M6.6 -35.6l-.9-2.8M6.6 -35.6l.2-3.2M6.6 -35.6l1.2-2.6" stroke="var(--pd)" stroke-width=".7" stroke-linecap="round"/></g>
      <circle cx="17.1" cy="-23.4" r="1" fill="${flat ? 'var(--pd)' : '#3a2018'}"/>
      ${eye(11.2, -25, 1.75)}${shut(11.2, -25, 1.6)}
      ${flat ? '' : `<path d="M15.6 -21.6l4.2-1.2M15.6 -21l4.4.4M15.4 -20.4l3.8 1.4" stroke="#fff6e0" stroke-opacity=".7" stroke-width=".25"/><path d="M3.6 -24.6q1.6-3.6 5-4.2" stroke="var(--ph)" stroke-opacity=".7" stroke-width=".7" fill="none" stroke-linecap="round"/>`}
    </g>
    <g class="acorn"><ellipse cx="13" cy="-12.8" rx="2.3" ry="2.9" fill="${flat ? 'var(--pd)' : '#a8742e'}"/>${flat ? '' : '<ellipse cx="13.7" cy="-13.4" rx=".7" ry="1.2" fill="#e8c27a" opacity=".8"/>'}
      <path d="M10.4 -14.2q2.6-3 5.2 0q-2.6 .9-5.2 0z" fill="${flat ? 'var(--pd)' : '#5a3a14'}"/><path d="M13 -16.6v-1.2" stroke="#5a3a14" stroke-width=".7"/></g>
    <path d="M9.2 -15.4q2.4 1.6 4.4 .8M8.8 -12.4q2.4 1.6 4.4.6" stroke="${flat ? 'var(--pd)' : 'var(--pf)'}" stroke-width="1.8" stroke-linecap="round" fill="none"/>
    <path d="M2 -.4q3-1.6 7.6-.2" stroke="var(--pd)" stroke-width="2" stroke-linecap="round" fill="none"/></g>`;
  } else if (kind === 'owl') {
    // round tawny owl: layered wings, scalloped chest, facial disc, ear tufts
    let chest = '';
    if (!flat) for (let r = 0; r < 4; r++) for (let c = 0; c < 4 - (r === 3 ? 1 : 0); c++) { const x = -4.2 + c * 2.8 + (r % 2) * 1.4, y = -14 + r * 2.8; chest += `<path d="M${F1(x - 1.1)} ${F1(y)}q1.1 1.4 2.2 0" stroke="var(--pd)" stroke-opacity=".55" stroke-width=".55" fill="none"/>`; }
    const wing = s => `<g transform="scale(${s} 1)"><path d="M6 -22C11 -21 13 -14 12 -6C11.4 -2 9.4 0 7 -.4C8 -6 7.6 -14 6 -22Z" fill="${F('b', 'var(--pf)')}"/>
      ${flat ? '' : '<path d="M8.4 -16q2.4 2 2.6 6M8.6 -11q2 1.6 2 5M8.4 -6q1.4 1.2 1.4 3.6" stroke="var(--pd)" stroke-opacity=".5" stroke-width=".55" fill="none"/><path d="M7.6 -20q3 1 4 5" stroke="var(--ph)" stroke-opacity=".6" stroke-width=".6" fill="none"/>'}</g>`;
    h = `${defs}<g class="pin">
    
    <path d="M0 -33C9 -33 12 -24 11.6 -14C11.2 -5 7 0 0 0C-7 0 -11.2 -5 -11.6 -14C-12 -24 -9 -33 0 -33Z" fill="${F('b', 'var(--pf)')}"/>
    <path d="M0 -21C5 -21 7.4 -16 7 -10C6.6 -4 4 -1 0 -1C-4 -1 -6.6 -4 -7 -10C-7.4 -16 -5 -21 0 -21Z" fill="${F('c', 'var(--pb)')}"/>${chest}
    <g class="wingl">${wing(-1)}</g><g class="wingr">${wing(1)}</g>
    <path d="M-5 -.6l-1.2 1.6M-3.6 -.4v1.8M-2.2 -.6l1.2 1.6M2.2 -.6l-1.2 1.6M3.6 -.4v1.8M5 -.6l1.2 1.6" stroke="${flat ? 'var(--pd)' : '#c08a1e'}" stroke-width="1" stroke-linecap="round"/>
    <g class="head">
      <g class="ear"><path d="M-8.6 -29.4L-10.6 -37.4L-5 -31.6Z" fill="${F('b', 'var(--pf)')}"/><path d="M8.6 -29.4L10.6 -37.4L5 -31.6Z" fill="${F('b', 'var(--pf)')}"/></g>
      <path d="M0 -21.6C-3 -18.6 -9.4 -19.4 -9.6 -25.4C-9.8 -30.4 -4 -31.6 0 -28.4C4 -31.6 9.8 -30.4 9.6 -25.4C9.4 -19.4 3 -18.6 0 -21.6Z" fill="${F('c', 'var(--pb)')}" ${flat ? '' : 'stroke="var(--pd)" stroke-opacity=".45" stroke-width=".6"'}/>
      ${flat ? '' : '<path d="M-7.4 -25.4h-1.6M-7 -22.6l-1.4.8M-7 -28.2l-1.4-.8M7.4 -25.4h1.6M7 -22.6l1.4.8M7 -28.2l1.4-.8" stroke="var(--pd)" stroke-opacity=".35" stroke-width=".4"/>'}
      <g class="eo"><circle cx="-4.4" cy="-25.2" r="3.2" fill="${flat ? 'var(--pd)' : '#f2b833'}"/><circle cx="4.4" cy="-25.2" r="3.2" fill="${flat ? 'var(--pd)' : '#f2b833'}"/>
      ${flat ? '' : `<circle cx="-4.4" cy="-25.2" r="3.2" fill="none" stroke="#7a4a10" stroke-width=".5"/><circle cx="4.4" cy="-25.2" r="3.2" fill="none" stroke="#7a4a10" stroke-width=".5"/>
      <circle cx="-4.1" cy="-25" r="1.7" fill="#120c06"/><circle cx="4.7" cy="-25" r="1.7" fill="#120c06"/><circle cx="-3.4" cy="-25.8" r=".65" fill="#fff"/><circle cx="5.4" cy="-25.8" r=".65" fill="#fff"/>`}</g>
      ${shut(-4.4, -25.2, 2.8)}${shut(4.4, -25.2, 2.8)}
      <path d="M-1.3 -23.2L0 -19.6L1.3 -23.2Q0 -24 -1.3 -23.2Z" fill="${flat ? 'var(--pd)' : '#b8862a'}"/>
    </g></g>`;
  } else {
    // sitting fox: tail curled round the feet with a white tip, slim body, pointed head
    const sp = bez([-1, -3], [-10, -5], [-20, -3], [-18, 1.5], 14).concat(bez([-18, 1.5], [-16, 4], [-6, 3], [4, 1.4], 10).slice(1));
    const tail = plume(sp, t => 1.6 + Math.sin(Math.min(1, t * 1.25) * Math.PI) * 4.2 + (t > .85 ? -1 : 0), 77, 1.1);
    h = `${defs}<g class="pin">
    <g class="tail"><path d="${tail.d}" fill="${F('t', 'var(--pf)')}"/>${flat ? '' : tail.hair}
      <path d="M-1 1.6C3 3.4 6 1.6 5.6 .4C4.8 -.4 1.6 .4 -1 .2Z" fill="${F('c', 'var(--pb)')}"/></g>
    <path d="M-7 -.4C-9.4 -7 -6 -14 -.6 -18.6C2 -21 4 -23 6 -23.4C9.4 -18 11 -9 10 -.4Z" fill="${F('b', 'var(--pf)')}"/>
    <path d="M-7.4 -.6C-9 -6 -6 -11.4 -1 -11C3 -10.6 4.4 -5 3 -.6Z" fill="${F('b', 'var(--pf)')}" ${flat ? '' : 'stroke="var(--pd)" stroke-opacity=".3" stroke-width=".5"'}/>
    <path d="M4.4 -23C8.4 -18 9.6 -10 8.4 -3C6.4 -8 4.4 -15 4.4 -23Z" fill="${F('c', 'var(--pb)')}"/>
    <path d="M5.4 -.4v-8M8.6 -.4v-8" stroke="var(--pf)" stroke-width="2" stroke-linecap="round"/>
    <path d="M5.4 -.4v-3M8.6 -.4v-3" stroke="#2a160a" stroke-width="2.1" stroke-linecap="round"/>
    <path d="M-1.4 -27C-2.6 -23 -1.6 -19.6 .4 -17.6L7 -21.6L5 -27Z" fill="${F('b', 'var(--pf)')}"/>
    <g class="head"><path d="M-1 -27C-1.4 -32 2.6 -34.6 7 -34L17.6 -26.8C14 -23.4 7.6 -22.6 2.4 -24.2C.2 -24.8 -.8 -25.8 -1 -27Z" fill="${F('b', 'var(--pf)')}"/>
      <path d="M5.6 -25.4L17.6 -26.8C13.6 -23.2 8.2 -22.8 4 -24Z" fill="${F('c', 'var(--pb)')}"/>
      <path d="M-.4 -31.2L.4 -40 5.2 -33.8Z" fill="${F('b', 'var(--pf)')}"/><path d="M1 -32.6L1.4 -37.4 3.8 -33.8Z" fill="#2a160a" opacity=".75"/>
      <g class="ear"><path d="M4 -33.8L7 -41.2 9.8 -33Z" fill="${F('b', 'var(--pf)')}"/><path d="M5.6 -34.2L7 -38.4 8.4 -33.8Z" fill="#2a160a" opacity=".75"/></g>
      <ellipse cx="17.4" cy="-26.9" rx="1.2" ry="1" fill="#1b120a"/>
      <g class="eo"><path d="M7.2 -29.6q1.6-1.4 3 -.2q-1.4 1.2-3 .2z" fill="${flat ? 'var(--pd)' : '#c98a1a'}"/><circle cx="8.8" cy="-29.6" r=".7" fill="#120c06"/>${flat ? '' : '<circle cx="9.1" cy="-29.9" r=".3" fill="#fff"/>'}</g>
      ${shut(8.6, -29.4, 1.4)}
      ${flat ? '' : '<path d="M14 -25.6l4.4-.8M14 -25l4.6.6" stroke="#fff6e0" stroke-opacity=".6" stroke-width=".25"/><path d="M1 -29.4q2-3.4 6-3.6" stroke="var(--ph)" stroke-opacity=".7" stroke-width=".7" fill="none" stroke-linecap="round"/>'}
    </g></g>`;
  }
  return (PET_ART[key] = h);
}
const PET_COL = {
  //            fur        belly      shade      light      belly shade
  squirrel: ['#b5622a', '#f4e0bf', '#6e3513', '#e39556', '#d9b98c'],
  owl: ['#8a6644', '#efe2c6', '#4e3622', '#c49a68', '#c9b08a'],
  fox: ['#cf6e26', '#fbf1e2', '#7a3510', '#f0a05a', '#ddc7a8']
};
const PET_SAY = {
  sleep: [_t('Ш-ш… я сплю. Добраніч 🌙'), _t('Завтра буде нова сторінка.'), _t('Уже пізно. Відпочинь, справи почекають.')],
  joy: [_t('Усе зроблено! Ти молодець 🎉'), _t('Дуб тобою пишається 🌳'), _t('Сьогоднішня сторінка заповнена. Відпочинь!')],
  sad: [_t('Я поруч. Може, кілька спокійних вдихів?'), _t('Важкий день мине. Тримайся 🤍'), _t('Запиши в щоденник, що тяжить. Стане легше.')],
  worry: [_t('Є прострочені справи. Почнімо з однієї?'), _t('Одна маленька справа, і буде легше.'), _t('Переклади, що не встигаєш, на завтра.')],
  busy: [_t('Уже {d} зроблено, лишилось {l}. Вперед!'), _t('Ще {l}, і буде свято 🌰'), _t('Ти на правильному шляху.')],
  start: [_t('Справ на сьогодні: {l}. З якої почнемо?'), _t('Доброго дня! Я постережу твій список.'), _t('Почни з найменшої справи.')],
  idle: [_t('Тиха сторінка. Час для мрій?'), _t('Запиши справу, а я постережу.'), _t('Гарний день, щоб посидіти під дубом.')]
};
function petState() {
  const t = todayS(), h = new Date().getHours();
  const todays = S.tasks.filter(x => x.date === t), done = todays.filter(x => x.done).length;
  const overdue = S.tasks.filter(x => !x.done && x.date && x.date < t).length, left = todays.length - done;
  const md = (XM().days[t] || {}).m;
  const st = h >= 23 || h < 6 ? 'sleep' : md && md <= 2 ? 'sad' : todays.length && !left ? 'joy' : overdue ? 'worry' : done ? 'busy' : left ? 'start' : 'idle';
  return { st, done, left, md };
}
function petLayer(g) {
  const kind = petKind(); if (kind === 'none') return '';
  const { st, done } = petState();
  const seen = lsJ('petSeen', {}); const t = todayS(); const hop = seen.d === t && done > (seen.n || 0);
  lsSet('petSeen', JSON.stringify({ d: t, n: done }));
  let x, y, s = 1.25 * Math.min(g.k, 1.05);
  if (kind === 'fox' || g.mono) { x = g.tx + (g.mono ? 46 : 44 * g.k); y = g.gy + (g.mono ? 0 : 2); }
  else if (kind === 'owl') { x = g.fork[0] + 2; y = g.fork[1] + 2; s = 1.4 * Math.min(g.k, 1.05); }
  else { x = g.fork[0] + 4; y = g.fork[1] + 3; }
  const [pf, pb, pd, ph, pc] = g.mono ? ['currentColor', 'var(--card)', 'currentColor', 'currentColor', 'var(--card)'] : PET_COL[kind];
  const flip = kind === 'fox' || g.mono ? '' : '';
  return _t`<g class="pet ${st}${hop ? ' hop' : ''}${g.mono ? ' mono' : ''}" data-pet="${kind}" role="button" aria-label="${PETS.find(p => p[0] === kind)[1]} на дубі. Торкнись" style="--pf:${pf};--pb:${pb};--pd:${pd};--ph:${ph};--pc:${pc}" transform="translate(${F1(x)} ${F1(y)}) scale(${F1(s)})${flip}">
    <ellipse cx="2" cy="0" rx="11" ry="2.2" fill="#000" opacity="${g.mono ? 0 : .22}" style="filter:blur(.6px)"/>${petBody(kind, g.mono)}
    <g class="zz" fill="${g.mono ? 'currentColor' : '#8a7a60'}" font-family="Georgia,serif" font-style="italic"><text x="12" y="-34" font-size="7">z</text><text x="17" y="-40" font-size="9">z</text></g></g>`;
}
function oakDecor(svg) {
  const mode = oakMode(), g = oakGeo(mode);
  const ML = decorOn() ? monthLook() : {}; OAK.fallKind = ML.fall === 'snow' || ML.fall === 'petal' ? ML.fall : null; OAK.fallCols = ML.cols || null; OAK.fallEvery = ML.every || 0;
  if (treeKind() !== 'oak') { OAK.fallKind = 'snow'; OAK.fallCols = null; OAK.fallEvery = 0; }
  if (!decorOn()) return svg;
  const add = (sceneOn() ? monthLayer(g) : '') + petLayer(g);
  return add ? svg.replace('<g id="falls"></g>', add + '<g id="falls"></g>') : svg;
}
function petSay(el) {
  document.querySelectorAll('.petsay').forEach(x => x.remove());
  const { st, done, left } = petState(); const L = PET_SAY[st];
  const k = (PET_SAY.i = ((PET_SAY.i || 0) + 1)) % L.length;
  let txt = L[k].replace('{d}', done).replace('{l}', left);
  if (petKind() === 'squirrel' && season() === 'winter' && k === 0 && st !== 'sleep') txt = _t('Я сховала жолуді на зиму 🌰 ') + txt;
  const r = el.getBoundingClientRect(); const b = document.createElement('div'); b.className = 'petsay'; b.textContent = txt;
  b.style.left = Math.min(innerWidth - 120, Math.max(120, r.left + r.width / 2)) + 'px'; b.style.top = (r.top - 6) + 'px';
  document.body.appendChild(b); setTimeout(() => b.remove(), 4200);
  el.classList.remove('hop'); void el.getBBox(); el.classList.add('hop'); setTimeout(() => el.classList.remove('hop'), 1500);
  try { buzz(10); } catch (e) {}
}
document.addEventListener('click', e => {
  const p = e.target.closest && e.target.closest('[data-pet]'); if (!p) return;
  e.stopPropagation(); e.preventDefault(); petSay(p);
}, true);
document.addEventListener('pointerdown', e => { if (!(e.target.closest && e.target.closest('[data-pet]'))) document.querySelectorAll('.petsay').forEach(x => x.remove()); }, true);
window.addEventListener('scroll', () => document.querySelectorAll('.petsay').forEach(x => x.remove()), { passive: true });

/* ---------- сцена під дубом: предмети відкривають розділи ---------- */
const UNDER = [
  { k: 'money', n: _t('Фінанси'), ok: () => plugOn('money'), open: () => { ui.plug = 'money'; go('bookmarks'); },
    svg: `<g class="chest"><rect x="7" y="20" width="34" height="17" rx="2.5" fill="#7a4a22"/><path d="M7 26h34M7 32h34" stroke="#5a3416" stroke-width="1"/><path d="M13 20v17M35 20v17" stroke="#c9a54a" stroke-width="2.2"/>
      <g class="lid"><path d="M7 21v-5q0-8 17-8t17 8v5z" fill="#8a5a2c"/><path d="M13 21v-11M35 21v-11" stroke="#c9a54a" stroke-width="2.2"/><path d="M7 21h34" stroke="#5a3416" stroke-width="1.2"/></g>
      <rect x="21" y="18" width="6" height="7" rx="1.2" fill="#e0b040"/><circle cx="24" cy="21.2" r="1" fill="#5a3416"/><path class="glint" d="M38 9l1 2.4 2.4 1-2.4 1-1 2.4-1-2.4-2.4-1 2.4-1z" fill="#fff6c8"/></g>` },
  { k: 'diary', n: _t('Щоденник'), ok: () => plugOn('diary'), open: () => { ui.plug = 'diary'; go('bookmarks'); },
    svg: `<path d="M9 38l3-14h24l3 14z" fill="#6a4524"/><ellipse cx="24" cy="24" rx="12" ry="3.4" fill="#c9a06a"/><ellipse cx="24" cy="24" rx="7" ry="1.8" fill="none" stroke="#9a7044" stroke-width=".7"/>
      <g class="book"><path d="M24 22q-7-3-13-1l1 -9q6-2 12 1z" fill="#f6ecd6" stroke="#b49a72" stroke-width=".6"/><path d="M24 22q7-3 13-1l-1-9q-6-2-12 1z" fill="#fbf3e2" stroke="#b49a72" stroke-width=".6"/>
      <path class="pg" d="M24 22q5-2.4 10-1.4l-.8-7.4q-4.6-1-9.2 1z" fill="#f2e6cc"/><path d="M14 15.4q4-1 8 .4M14 18q4-1 8 .4M26 15.8q4-1.4 8-.4" stroke="#b49a72" stroke-width=".5" fill="none"/></g>` },
  { k: 'goals', n: _t('Цілі'), ok: () => true, open: () => { ui.book = 'goals'; ui.goal = null; go('book'); },
    svg: `<g class="scroll"><rect x="11" y="15" width="26" height="18" fill="#f3e4c2"/><path d="M15 21h18M15 25h14M15 29h16" stroke="#b49a72" stroke-width=".8"/>
      <rect x="7" y="12" width="6" height="24" rx="3" fill="#e2cfa4" stroke="#a98b5c" stroke-width=".7"/><rect x="35" y="12" width="6" height="24" rx="3" fill="#e2cfa4" stroke="#a98b5c" stroke-width=".7"/>
      <path d="M22 33v6l2-1.6 2 1.6v-6" fill="#a8322a"/></g>` },
  { k: 'trips', n: _t('Подорожі'), ok: () => true, open: () => { ui.book = 'trips'; go('book'); },
    svg: `<path d="M17 38h14l-3-4h-8z" fill="#6a4524"/><path d="M24 34v-3" stroke="#6a4524" stroke-width="2"/><path d="M10 20a14 14 0 0 0 28 0" fill="none" stroke="#a8791f" stroke-width="1.6"/>
      <g class="globe"><circle cx="24" cy="19" r="11" fill="#5f8fb0"/><path d="M18 12q4 2 3 6t3 5q-2 4-5 3M28 10q-1 4 3 5t2 6" fill="#8fb05e" stroke="none"/><path d="M13 19h22M24 8q-5 11 0 22M24 8q5 11 0 22" stroke="#fff" stroke-opacity=".35" stroke-width=".6" fill="none"/></g>` },
  { k: 'contacts', n: _t('Контакти'), ok: () => true, open: () => { ui.book = 'contacts'; go('book'); },
    svg: `<g class="letters"><rect x="15" y="9" width="16" height="11" rx="1" fill="#fbf3e2" stroke="#b49a72" stroke-width=".6" transform="rotate(-8 23 14)"/><rect x="19" y="11" width="16" height="11" rx="1" fill="#f3e4c2" stroke="#b49a72" stroke-width=".6" transform="rotate(7 27 16)"/><circle cx="27" cy="17" r="1.6" fill="#a8322a"/></g>
      <path d="M9 22h30v15H9z" fill="#2f6f73"/><path d="M9 22l15 9 15-9" fill="none" stroke="#1f4f52" stroke-width="1.2"/><rect x="20" y="26" width="8" height="2" rx="1" fill="#1f4f52"/>` },
  { k: 'mood', n: _t('Настрій'), ok: () => true, open: () => { ui.book = 'mood'; go('book'); },
    svg: `<ellipse cx="24" cy="37" rx="11" ry="2.6" fill="#8a5a2c"/><rect x="19" y="17" width="10" height="20" rx="1.5" fill="#f3e6c8"/><path d="M19 20q2 2 4 0t6 1" stroke="#d9c49a" stroke-width="1" fill="none"/><path d="M24 17v-3" stroke="#3a2a14" stroke-width="1"/>
      <path class="flame" d="M24 14c-3-3-2-7 0-10c2 3 3 7 0 10z" fill="#f2b33a"/><path class="flame" d="M24 13c-1.4-1.6-1-3.6 0-5c1 1.4 1.4 3.4 0 5z" fill="#fff2b0"/><circle class="halo" cx="24" cy="9" r="8" fill="#ffd75a" opacity=".18"/>` }
];
const underSet = () => { const v = lsGet('underSet', ''); return v ? v.split(',') : UNDER.map(u => u.k); };
function underOak() {
  if (!underOn() || !decorOn()) return '';
  const on = underSet(); const L = UNDER.filter(u => on.includes(u.k) && u.ok()); if (!L.length) return '';
  const t = todayS(), m0 = t.slice(0, 8) + '01';
  let sum = 0, fresh = false;
  try { for (const x of allExpenses()) { if (x.date >= m0 && x.date <= t) sum += +x.amount || 0; if (!x.car && x.date >= addDays(t, -1)) fresh = true; } } catch (e) {}
  const lbl = u => u.k === 'money' && sum ? Math.round(sum).toLocaleString(LOC) + ' ₴' : u.n;
  return _t`<div class="under" role="group" aria-label="Сцена під дубом">${L.map(u => `<button class="uo uo-${u.k}${u.k === 'money' && fresh ? ' new' : ''}" data-uo="${u.k}" aria-label="${u.n}${u.k === 'money' && sum ? _t(': за місяць ') + money(sum) : ''}"><svg viewBox="0 0 48 40" aria-hidden="true">${u.svg}</svg><small>${esc(lbl(u))}</small></button>`).join('')}</div>`;
}
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-uo]'); if (!b) return;
  e.stopPropagation(); const u = UNDER.find(x => x.k === b.dataset.uo); if (!u) return;
  try { buzz(8); } catch (er) {}
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { u.open(); return; }
  b.classList.add('open'); setTimeout(() => { b.classList.remove('open'); u.open(); window.scrollTo(0, 0); }, 420);
}, true);


/* ---------- «Зміст» книги: сторінки по порядку, номери, хлібні крихти, перегортання ---------- */
function bookPages() {
  if (ui.bgrp === 'all') return [{ k: '', n: _t('Зміст'), g: 'all' }, { k: 'g:all', n: _t('Усе підряд'), g: 'all' }, ...bkAll().map(k => ({ k, n: bkMeta(k).n, g: 'all' }))];
  const L = [{ k: '', n: _t('Зміст'), g: '' }];
  bkGroups().forEach(G => { L.push({ k: 'g:' + G.k, n: G.name, g: G.k }); G.list.forEach(k => L.push({ k, n: bkMeta(k).n, g: G.k })); });
  return L;
}
/* та сама сторінка може стояти в кількох розділах: шукаємо її в поточному */
const bookIdx = (P, k) => { const i = P.findIndex(p => p.k === k && p.g === (ui.bgrp || '')); return i >= 0 ? i : P.findIndex(p => p.k === k); };
function bookCur() {
  let c = null;
  if (ui.view === 'book') c = ui.book || '';
  else if (ui.view === 'notes') c = 'notes';
  else if (ui.view === 'bookmarks' && ui.plug) c = 'p:' + ui.plug;
  if (c !== null) bkCtx(c);
  return c;
}
function bookOpen(k) {
  ui.goal = null; ui.jtag = '';
  if (k === 'notes') { go('notes'); return; }
  if (k.startsWith('p:')) { ui.plug = k.slice(2); if (ui.view === 'bookmarks') render(); else go('bookmarks'); window.scrollTo(0, 0); return; }
  ui.book = k || null; if (ui.view === 'book') render(); else go('book'); window.scrollTo(0, 0);
}
/* the old page is copied onto a «leaf» that turns over, the new page is already underneath */
function leafTurn(dir) {
  if (!dir || matchMedia('(prefers-reduced-motion: reduce)').matches || lsGet('pageFlip', '1') === '0') return;
  const v = $('#view'), r = v.getBoundingClientRect(); if (!r.height) return;
  document.querySelectorAll('.leaf').forEach(x => x.remove());
  const leaf = v.cloneNode(true); leaf.removeAttribute('id'); leaf.querySelectorAll('[id]').forEach(x => x.removeAttribute('id'));
  const cs = getComputedStyle(v);
  leaf.className = 'leaf ' + (dir > 0 ? 'fwd' : 'bwd');
  Object.assign(leaf.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: Math.min(r.height, innerHeight - r.top) + 'px', padding: cs.padding });
  leaf.setAttribute('aria-hidden', 'true'); leaf.inert = true;
  document.body.appendChild(leaf); ui.flipAt = Date.now();
  leaf.addEventListener('animationend', e => { if (e.target === leaf) leaf.remove(); });
  setTimeout(() => leaf.remove(), 1200);
}
function bookStep(n) {
  const cur = bookCur(); if (cur === null) return false;
  const P = bookPages(), i = bookIdx(P, cur), j = i + n;
  if (i < 0 || j < 0 || j >= P.length) return false;
  leafTurn(n); ui.bgrp = P[j].g; bookOpen(P[j].k); return true;
}
function bookAfter(v) {
  const cur = bookCur(); if (cur === null || cur === '') return;
  const P = bookPages(), i = bookIdx(P, cur); if (i < 0) return;
  let sub = '';
  const G = !cur.startsWith('g:') && bkGroupOf(ui.bgrp), chap = G ? `<button data-bkgo="g:${G.k}" style="color:${G.c}">${esc(G.name)}</button><i>›</i>` : '';
  if (cur === 'goals' && ui.goal) { const g = (S.extra.goals?.list || []).find(x => x.id === ui.goal); if (g) sub = g.title; }
  $('#view').insertAdjacentHTML('afterbegin', _t`<div class="crumbs"><button data-bkgo="">Зміст</button><i>›</i>${chap}${sub ? `<button data-bkgo="${esc(cur)}">${esc(P[i].n)}</button><i>›</i><b>${esc(sub)}</b>` : `<b>${esc(P[i].n)}</b>`}
    <span class="pgn"><button data-bkstep="-1" aria-label="Попередня сторінка">‹</button><span>с. ${i + 1} з ${P.length}</span><button data-bkstep="1" aria-label="Наступна сторінка"${i + 1 >= P.length ? ' disabled' : ''}>›</button></span></div>`);
}
document.addEventListener('click', e => {
  const el = e.target.closest && e.target.closest('[data-bkgo],[data-bkstep],[data-bk],[data-plug]'); if (!el) return;
  const d = el.dataset, cur = bookCur();
  if (d.bkstep) { e.stopPropagation(); bookStep(Number(d.bkstep)); return; }
  const to0 = d.plug ? 'p:' + d.plug : d.bk;
  const P = bookPages(), idx = k => bookIdx(P, k);
  if (d.bkgo !== undefined) { e.stopPropagation(); if (cur !== null) leafTurn(Math.sign(idx(d.bkgo) - idx(cur)) || (d.bkgo === cur ? -1 : 0)); bookOpen(d.bkgo); return; }
  const turn = () => { if (to0 && to0.startsWith('g:')) ui.bgrp = to0.slice(2); };
  // ribbons and contents lines keep their own handlers; only add the page turn
  if (cur === null) { turn(); return; }
  const to = to0; const a = idx(cur), b = idx(to);
  if (a >= 0 && b >= 0 && a !== b) leafTurn(Math.sign(b - a));
  turn();
}, true);
/* swipe left / right inside the Book turns pages (outside the Book it still switches tabs) */
{ let bs = null;
  window.addEventListener('touchstart', e => { bs = sheetStack.length || e.touches.length > 1 ? null : { x: e.touches[0].clientX, y: e.touches[0].clientY, el: e.target, at: Date.now() }; }, { passive: true, capture: true });
  window.addEventListener('touchend', e => {
    const s = bs; bs = null; if (!s) return; const cur = bookCur(); if (cur === null) return;
    const t = e.changedTouches[0], dx = t.clientX - s.x, dy = t.clientY - s.y;
    if (Math.abs(dx) < 70 || Math.abs(dy) > Math.abs(dx) * .6 || Date.now() - s.at > 700) return;
    if (!s.el.closest('main') || s.el.closest('.chips,.scroll,.grid,.bkstrip,[data-task],input,textarea,select,audio,canvas,nav,.rd-on,.mcal,.tmap')) return;
    if (cur === '' && dx > 0) return; // from the contents a swipe right still goes back to the previous tab
    if (bookStep(dx < 0 ? 1 : -1) || cur !== '') tStart = null;
  }, { passive: true, capture: true });
}
GUIDE.push([_t('Дуб, тваринка й Книга'), _t`<p><b>Сцена місяця:</b> дуб щомісяця інший: сніг і снігурі взимку, проліски в березні, цвіт у квітні, ромашки й маки влітку, жолуді в серпні, листопад восени, вогники в грудні.</p>
  <p><b>Тваринка</b> (білка, сова чи лисиця) радіє зробленим справам, підстрибує, коли закреслиш справу, засинає вночі, підбадьорює, якщо настрій «важко». Торкнись її.</p>
  <p><b>Під дубом</b> стоять предмети: скринька → Фінанси (сума за місяць), книга на пні → Щоденник, сувій → Цілі, глобус → Подорожі, скринька з листами → Контакти, свічка → Настрій. Вибір: кнопка вигляду дуба ▾.</p>
  <p><b>Книга</b> поділена на розділи: Гроші й покупки, Здоровʼя і спокій, Цілі й розвиток, Життя й спогади, Люди. У кожного розділу своя сторінка-вступ із плитками. Одна сторінка може бути в кількох розділах (Настрій і в Здоровʼї, і в Житті). Вкладки над стрічками перемикають розділи, «Усе підряд» показує все одним списком, як раніше.</p>
  <p>«Зміст» з номерами сторінок. Торкнись розділу або свайпни вліво чи вправо, і сторінка перегорнеться. Зверху: «Зміст › розділ» і ‹ ›.</p>`]);


/* ---------- Порадник: чат зі штучним інтелектом за власним ключем ----------
   Ключ і листування живуть лише в localStorage цього телефона (aiKey_<провайдер>, aiChat) і не потрапляють у резервну копію.
   Запит іде прямо з браузера до провайдера, без нашого сервера. Порадник лише радить: нічого в застосунку не змінює.
   Новий провайдер = ще один запис в AI_PROV з полями name, free, keyUrl, steps, model, chat(key, model, system, msgs) і, за бажанням, models(key).
   Платний Claude (paid: true) зʼявляється у виборі лише тоді, коли в налаштуваннях вставлено ключ Anthropic; за замовчуванням працюють безкоштовні. */
BK.advisor = { name: _t('Порадник'), hint: _t('порада від ШІ з урахуванням справ, цілей і настрою'), c: '#3f6f5a' };
ui.aiBusy = false; ui.aiDraft = '';
const aiErr = (code, msg) => Object.assign(new Error(msg), { code });
async function aiFetch(url, opts) {
  let r; try { r = await fetch(url, opts); } catch (e) { throw aiErr('net', navigator.onLine ? _t('Не вдалося зʼєднатися з сервісом') : _t('Немає інтернету')); }
  let j = null; try { j = await r.json(); } catch (e) {}
  if (!r.ok) {
    const m = (j && (j.error?.message || j.message)) || r.statusText || '';
    if (r.status === 429) throw aiErr('limit', _t('Вичерпано безкоштовний ліміт запитів. Зачекай хвилину (або до завтра) і спробуй ще.'));
    if (r.status === 401 || r.status === 403 || /api key|API_KEY|invalid.*key/i.test(m)) throw aiErr('key', _t('Ключ не підходить. Перевір, що скопіював його повністю.'));
    if (r.status === 404 || /not found|does not exist|decommissioned|deprecated/i.test(m)) throw aiErr('model', _t('Ця модель більше недоступна.'));
    throw aiErr('http', _t`Помилка ${r.status}: ${m.slice(0, 160)}`);
  }
  return j;
}
// провайдери у форматі OpenAI (Groq; так само підійдуть OpenRouter, Mistral тощо)
const aiOpenAI = base => ({
  async chat(key, model, system, msgs) {
    const body = { model, messages: [{ role: 'system', content: system }, ...msgs.map(m => ({ role: m.r === 'u' ? 'user' : 'assistant', content: m.t }))], temperature: 0.6, max_tokens: 1200 };
    if (/gpt-oss/.test(model)) body.reasoning_effort = 'low';
    const j = await aiFetch(base + '/chat/completions', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key }, body: JSON.stringify(body) });
    return (j.choices?.[0]?.message?.content || '').trim();
  },
  async models(key) {
    const j = await aiFetch(base + '/models', { headers: { Authorization: 'Bearer ' + key } });
    return (j.data || []).filter(m => m.active !== false && !/whisper|guard|tts|orpheus|playai|distil/i.test(m.id)).map(m => m.id).sort();
  }
});
const GEM = 'https://generativelanguage.googleapis.com/v1beta';
const AI_PROV = {
  gemini: {
    name: 'Gemini (Google)', free: true, model: 'gemini-flash-latest', keyUrl: 'https://aistudio.google.com/apikey', keyLike: /^AIza[\w-]{20,}$/,
    note: _t('Безкоштовно, без картки. Найкраще знає українську. На безкоштовному рівні Google може використовувати запити для покращення своїх моделей, тому не пиши Пораднику паролів і номерів карток.'),
    steps: [_t('Відкрий <b>aistudio.google.com/apikey</b> (кнопка нижче) і ввійди своїм Google-акаунтом.'), _t('Якщо попросить, прийми умови використання.'), _t('Натисни <b>Create API key</b> («Створити ключ»). Проєкт можна вибрати будь-який, наприклад planner-oak.'), _t('Скопіюй ключ: він починається з <b>AIza…</b>'), _t('Повернись сюди, встав ключ у поле й натисни «Зберегти».'), _t('Не вмикай оплату (Billing) у цьому проєкті: тоді ключ лишається безкоштовним.')],
    async chat(key, model, system, msgs) {
      const body = { systemInstruction: { parts: [{ text: system }] }, contents: msgs.map(m => ({ role: m.r === 'u' ? 'user' : 'model', parts: [{ text: m.t }] })), generationConfig: { temperature: 0.6, maxOutputTokens: 4096 } };
      const j = await aiFetch(`${GEM}/models/${encodeURIComponent(model)}:generateContent`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify(body) });
      const c = j.candidates?.[0];
      if (!c) throw aiErr('block', _t('Модель не відповіла на це запитання. Спробуй сформулювати інакше.'));
      return (c.content?.parts || []).filter(p => !p.thought).map(p => p.text || '').join('').trim();
    },
    async models(key) {
      const j = await aiFetch(`${GEM}/models?pageSize=200`, { headers: { 'x-goog-api-key': key } });
      return (j.models || []).filter(m => (m.supportedGenerationMethods || []).includes('generateContent') && /gemini/.test(m.name) && !/image|tts|audio|live|embed|vision|computer|robotics/i.test(m.name))
        .map(m => m.name.replace(/^models\//, '')).sort((a, b) => (/flash/.test(b) - /flash/.test(a)) || b.localeCompare(a));
    }
  },
  groq: {
    name: 'Groq', free: true, model: 'openai/gpt-oss-120b', keyUrl: 'https://console.groq.com/keys', keyLike: /^gsk_\w{20,}$/,
    note: _t('Безкоштовно, без картки, відповідає дуже швидко. Українську знає трохи гірше за Gemini. Добрий запасний варіант, коли в Gemini закінчився денний ліміт.'),
    steps: [_t('Відкрий <b>console.groq.com/keys</b> (кнопка нижче) і ввійди через Google або пошту.'), _t('Натисни <b>Create API Key</b>, назви його, наприклад, «planner».'), _t('Скопіюй ключ одразу: він починається з <b>gsk_…</b> і показується лише один раз.'), _t('Повернись сюди, встав ключ і натисни «Зберегти».')],
    ...aiOpenAI('https://api.groq.com/openai/v1')
  },
  // Платний: активний лише з ключем. Ключ той самий, що й для розпізнавання фото (claudeKey).
  claude: {
    name: 'Claude (Anthropic)', free: false, paid: true, model: 'claude-haiku-5-5', keyUrl: 'https://console.anthropic.com/settings/keys', keyLike: /^sk-ant-/, keyLs: 'claudeKey',
    note: _t('Платний. Оплачується окремо від підписки Claude: ти поповнюєш баланс API в консолі Anthropic, і з нього списується кілька центів за десятки запитань. Без поповненого балансу ключ не працює. Цей самий ключ вмикає й розпізнавання фото через Claude.'),
    steps: [_t('Відкрий <b>console.anthropic.com</b> (кнопка нижче) і зареєструйся або ввійди.'), _t('Розділ <b>Billing</b> (Оплата): додай картку й поповни баланс, наприклад на 5 $. Можна вимкнути автопоповнення, тоді більше не спише.'), _t('Розділ <b>API Keys</b> → <b>Create Key</b>, назви «planner».'), _t('Скопіюй ключ: він починається з <b>sk-ant-…</b> і показується лише один раз.'), _t('Встав ключ нижче й натисни «Зберегти й перевірити». Claude зʼявиться у виборі сервісу.')],
    async chat(key, model, system, msgs) {
      const j = await aiFetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
        body: JSON.stringify({ model, max_tokens: 1200, system, messages: msgs.map(m => ({ role: m.r === 'u' ? 'user' : 'assistant', content: m.t })) }) });
      return (j.content || []).filter(b => b.type === 'text').map(b => b.text).join('').trim();
    }
  }
};
const aiKeyLs = k => AI_PROV[k].keyLs || 'aiKey_' + k;
const aiList = () => Object.entries(AI_PROV).filter(([k, p]) => !p.off && (!p.paid || lsGet(aiKeyLs(k))));
const aiProvK = () => { const k = lsGet('aiProv', 'gemini'); return aiList().some(x => x[0] === k) ? k : 'gemini'; };
const aiKey = (k = aiProvK()) => lsGet(aiKeyLs(k));
const aiModel = (k = aiProvK()) => lsGet('aiModel_' + k) || AI_PROV[k].model;
const aiChat = () => { try { const a = JSON.parse(lsGet('aiChat', '[]')); return Array.isArray(a) ? a : []; } catch (e) { return []; } };
const aiChatSave = a => lsSet('aiChat', JSON.stringify(a.slice(-60)));
const AI_CTX = [['tasks', _t('Справи')], ['goals', _t('Цілі')], ['mood', _t('Настрій')], ['body', _t('Тіло й сон')], ['diary', _t('Щоденник')]];
const aiCtxOn = () => { try { return JSON.parse(lsGet('aiCtx', '')) || {}; } catch (e) { return {}; } };
const aiCtxHas = k => { const o = aiCtxOn(); return k in o ? !!o[k] : k !== 'diary'; };

// коротке зведення, яке бачить модель (лише текст, без фото, контактів і ключів)
function aiContext() {
  const t = todayS(), L = [];
  const cut = (s, n = 90) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
  L.push(_t`Сьогодні: ${new Date().toLocaleDateString(LOC, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} (${t}), ${pad(new Date().getHours())}:${pad(new Date().getMinutes())}.`);
  if (aiCtxHas('tasks')) {
    const open = S.tasks.filter(x => !x.done), qn = x => (x.important ? _t('важливо') : '') + (x.important && x.urgent ? ', ' : '') + (x.urgent ? _t('терміново') : '');
    const row = x => `- ${cut(x.title)}${x.date ? ' [' + x.date + (x.time ? ' ' + x.time : '') + ']' : ''}${qn(x) ? ' (' + qn(x) + ')' : ''}${x.proj ? _t(' (проєкт)') : ''}`;
    const over = open.filter(x => x.date && x.date < t), tod = open.filter(x => x.date === t), wk = open.filter(x => x.date > t && x.date <= addDays(t, 7)), nod = open.filter(x => !x.date);
    const doneW = S.tasks.filter(x => x.done && x.date && x.date >= addDays(t, -7) && x.date <= t).length;
    L.push(_t`\nСПРАВИ: відкритих ${open.length}, прострочених ${over.length}, на сьогодні ${tod.length}, на 7 днів ${wk.length}, без дати ${nod.length}; зроблено за тиждень ${doneW}.`);
    if (over.length) L.push(_t('Прострочені:\n') + over.slice(0, 8).map(row).join('\n'));
    if (tod.length) L.push(_t('На сьогодні:\n') + tod.slice(0, 12).map(row).join('\n'));
    if (wk.length) L.push(_t('Найближчі 7 днів:\n') + wk.sort((a, b) => a.date.localeCompare(b.date)).slice(0, 10).map(row).join('\n'));
    const imp = nod.filter(x => x.important).slice(0, 6); if (imp.length) L.push(_t('Важливі без дати:\n') + imp.map(row).join('\n'));
    const ev = S.events.filter(e => e.date >= t && e.date <= addDays(t, 3)).sort(byEvent).slice(0, 6);
    if (ev.length) L.push(_t('Події календаря (3 дні):\n') + ev.map(e => `- ${cut(e.title, 60)} [${e.date}${e.start ? ' ' + e.start : ''}]`).join('\n'));
  }
  if (aiCtxHas('goals')) {
    const G = (S.extra.goals?.list || []).filter(g => !g.done).slice(0, 6);
    if (G.length) L.push(_t('\nЦІЛІ:\n') + G.map(g => { const st = (g.ms || []).flatMap(m => m.steps || []), dn = st.filter(s => s.done).length, nx = st.find(s => !s.done);
      return _t`- ${cut(g.title, 80)}${g.deadline ? _t(' до ') + g.deadline : ''}: кроків ${dn}/${st.length}${nx ? _t('; наступний: ') + cut(nx.title, 60) : ''}${g.why ? _t('; навіщо: ') + cut(g.why, 60) : ''}`; }).join('\n'));
  }
  if (aiCtxHas('mood')) {
    const D = XM().days, ds = Array.from({ length: 14 }, (_, i) => addDays(t, -13 + i)).filter(d => D[d] && D[d].m);
    if (ds.length) {
      const avg = ds.reduce((s, d) => s + D[d].m, 0) / ds.length;
      L.push(_t`\nНАСТРІЙ за 14 днів (1 важко … 5 чудово), середній ${fmtN(avg)}:\n` + ds.slice(-7).map(d => { const e = D[d], em = (e.emo || []).map(k => (EMOS.find(x => x[0] === k) || [])[2]).filter(Boolean);
        return `- ${d}: ${e.m} (${moodOf(e.m).n})${em.length ? ', ' + em.slice(0, 4).join(', ') : ''}${e.thanks ? _t('; вдячний за: ') + cut(e.thanks, 60) : ''}`; }).join('\n'));
    }
  }
  if (aiCtxHas('body') && S.extra.body) {
    const B = XB(), ds = Array.from({ length: 7 }, (_, i) => addDays(t, -6 + i)), es = ds.map(d => B.days[d]).filter(Boolean);
    if (es.length) {
      const tr = es.filter(bTrained).length, sl = es.filter(e => e.sleep).map(e => +e.sleep), bp = es.flatMap(e => e.bp || []).slice(-3);
      L.push(_t`\nТІЛО за 7 днів: тренувань ${tr}${sl.length ? _t`, сон у середньому ${fmtN(sl.reduce((a, b) => a + b, 0) / sl.length)} год` : ''}${bp.length ? _t(', тиск ') + bp.map(r => r.s + '/' + r.d).join(', ') : ''}.`);
    }
  }
  if (aiCtxHas('diary')) {
    const dl = (S.extra.diary?.list || []).filter(x => x.text && x.date >= addDays(t, -7)).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
    if (dl.length) L.push(_t('\nЩОДЕННИК (останні записи):\n') + dl.map(x => `- ${x.date}: ${cut(x.text, 140)}`).join('\n'));
  }
  return L.join('\n');
}
const AI_SYS = ctx => _t`Ти Порадник у застосунку-планувальнику «книга з дубом». Говориш українською, на «ти», тепло й по суті, як мудрий друг-коуч.
Допомагаєш вирішити, що робити першим, розбити ціль на маленькі кроки, впоратися з перевантаженням і підтримати, коли важко.
Правила: відповідай коротко (до 150 слів), якщо не просять докладніше; давай 1-3 конкретні кроки; спирайся на зведення нижче, називай справи й цілі їхніми назвами; не вигадуй справ, яких немає.
Ти нічого не змінюєш у застосунку: якщо радиш нову справу, напиши її окремим рядком, щоб людина могла додати сама.
Не став діагнозів. Якщо людина пише про думки нашкодити собі, мʼяко порадь звернутися по допомогу: в Україні лінія Lifeline Ukraine 7333 (безкоштовно, цілодобово), або 112.
Зведення з планувальника:
${ctx}`;

const aiMd = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/^#{1,4}\s*(.+)$/gm, '<b>$1</b>').replace(/^\s*[-*•]\s+/gm, '• ').replace(/\n/g, '<br>');
function vAdvisor() {
  const pk = aiProvK(), P = AI_PROV[pk], key = aiKey(pk);
  let h = bkStrip('advisor');
  if (!key) return h + aiSetupHtml(pk);
  const C = aiChat();
  h += _t`<div class="aitop"><span class="qhint">${esc(P.name)} · ${P.paid ? _t('платно') : _t('безкоштовно')}</span><button class="chip" data-aiset>Налаштування</button></div>`;
  h += `<div class="list aichat" id="aichat">`;
  if (!C.length) h += _t`<div class="aimsg a"><p>Привіт! Я бачу коротке зведення твоїх справ, цілей і настрою (що саме, можна подивитися в налаштуваннях). Запитай, з чого почати день, як рухатися до цілі чи що робити, коли важко.</p></div>`;
  h += C.map((m, i) => `<div class="aimsg ${m.r === 'u' ? 'u' : 'a'}${m.err ? ' err' : ''}"><p>${m.r === 'u' ? esc(m.t).replace(/\n/g, '<br>') : aiMd(m.t)}</p>${m.r === 'a' && !m.err ? _t`<button class="aicopy" data-aicopy="${i}" aria-label="Скопіювати">⧉</button>` : ''}</div>`).join('');
  if (ui.aiBusy) h += `<div class="aimsg a busy"><p><i></i><i></i><i></i></p></div>`;
  h += `</div>`;
  const Q = [_t('Що зробити сьогодні першим?'), _t('Як мені рухатися до цілі?'), _t('Підсумуй мій тиждень'), _t('Мені важко, що робити?')];
  h += `<div class="chips aiq">${Q.map(q => `<button class="chip" data-aiq="${esc(q)}">${esc(q)}</button>`).join('')}</div>`;
  h += _t`<div class="aiin"><textarea class="in" id="aiIn" rows="2" placeholder="Напиши запитання…" enterkeyhint="send">${esc(ui.aiDraft)}</textarea>
    ${SR_OK() ? _t`<button class="ib" data-aimic aria-label="Сказати голосом">${ICON.mic || '🎤'}</button>` : ''}<button class="btn pri" data-aisend${ui.aiBusy ? ' disabled' : ''}>Надіслати</button></div>`;
  if (C.length) h += _t`<p style="text-align:center;margin:10px 0 0"><button class="lnk" data-aiclear>Почати розмову заново</button></p>`;
  return h;
}
function aiSetupHtml(pk) {
  const P = AI_PROV[pk];
  return _t`<div class="list" style="padding:14px"><b style="font:700 21px var(--serif)">Порадник</b>
    <p style="margin:6px 0 10px">Чат зі штучним інтелектом, який знає твої справи, цілі й настрій і підказує, що робити. Безкоштовний: потрібен лише твій особистий ключ, він зберігається тільки на цьому телефоні.</p>
    <div class="chips">${aiList().map(([k, p]) => `<button class="chip${k === pk ? ' on' : ''}" data-aiprov="${k}">${esc(p.name)}</button>`).join('')}</div>
    <p class="qhint" style="margin:8px 0">${esc(P.note)}</p>
    <h2 style="margin:12px 0 6px">Як отримати ключ (2 хвилини)</h2><ol class="aisteps">${P.steps.map(s => `<li>${s}</li>`).join('')}</ol>
    <a class="btn" href="${P.keyUrl}" target="_blank" rel="noopener" style="display:flex;justify-content:center;margin:8px 0 12px">Відкрити сторінку ключів ↗</a>
    <label class="fld"><span>Ключ ${esc(P.name)}</span><input class="in" id="aiKeyIn" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="встав сюди"></label>
    <button class="btn pri" data-aikey="${pk}" style="width:100%;margin-top:8px">Зберегти й перевірити</button></div>
    <p style="text-align:center;margin:12px 0 0"><button class="lnk" data-aiclaude>Маю платний ключ Claude</button></p>`;
}
// окреме вікно для платного Claude: він зʼявляється у виборі лише після збереження ключа
function aiClaudeSheet() {
  const P = AI_PROV.claude, has = !!aiKey('claude');
  const sh = openSheet(_t`${sheetHead(_t('Платний Claude'))}<div class="sb"><p class="qhint" style="margin:0 0 8px">${esc(P.note)}</p>
    ${has ? _t('<p style="margin:0 0 8px"><b>Ключ уже збережено.</b> Claude є у виборі сервісу.</p>') : ''}
    <ol class="aisteps">${P.steps.map(x => `<li>${x}</li>`).join('')}</ol>
    <a class="btn" href="${P.keyUrl}" target="_blank" rel="noopener" style="display:flex;justify-content:center;margin:8px 0 12px">Відкрити консоль Anthropic ↗</a>
    <label class="fld"><span>Ключ Anthropic</span><input class="in" id="aiClKey" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${has ? _t('вставити новий ключ') : 'sk-ant-…'}"></label>
    ${has ? _t('<button type="button" class="btn" data-aicldel style="color:var(--acc);margin-top:8px">Видалити ключ Claude</button>') : ''}</div>
    <div class="btns"><button class="btn" data-close>Закрити</button><button class="btn pri" data-aiclok>Зберегти й перевірити</button></div>`, { full: true, noFocus: true, onClose: () => render() });
  bindClose(sh);
  sh.querySelector('[data-aiclok]').onclick = async ev => { ev.target.disabled = true; const ok = await aiSaveKey('claude', sh.querySelector('#aiClKey').value); ev.target.disabled = false; if (ok) closeSheet(); };
  const del = sh.querySelector('[data-aicldel]');
  if (del) del.onclick = async () => { if (!await confirmBox(_t('Видалити ключ Claude? Розпізнавання фото теж перейде на телефон.'), _t('Видалити'))) return; lsSet('claudeKey', null); if (lsGet('ocrMode') === 'claude') lsSet('ocrMode', 'local'); if (lsGet('aiProv') === 'claude') lsSet('aiProv', 'gemini'); closeSheet(); toast(_t('Ключ видалено')); };
}
async function aiSaveKey(pk, v) {
  v = String(v || '').trim().replace(/\s+/g, '');
  if (!v) { toast(_t('Встав ключ')); return false; }
  if (AI_PROV[pk].keyLike && !AI_PROV[pk].keyLike.test(v) && !await confirmBox(_t('Ключ не схожий на ключ ') + AI_PROV[pk].name + _t('. Все одно зберегти?'), _t('Зберегти'), false)) return false;
  toast(_t('Перевіряю ключ…'));
  try { await AI_PROV[pk].chat(v, aiModel(pk), _t('Відповідай одним словом.'), [{ r: 'u', t: _t('Скажи «так».') }]); }
  catch (e) {
    if (e.code === 'model' && AI_PROV[pk].models) { const ok = await aiPickModel(pk, v); if (!ok) { toast(e.message); return false; } }
    else if (e.code !== 'limit') { toast(e.message); return false; }
  }
  lsSet(aiKeyLs(pk), v);
  if (AI_PROV[pk].paid) { toast(_t('Claude додано. Обери його в «Налаштування → Сервіс», коли захочеш')); return true; }
  lsSet('aiProv', pk); toast(_t('Ключ збережено. Можна питати!')); return true;
}
// якщо стандартна модель зникла, беремо першу придатну зі списку провайдера
async function aiPickModel(pk, key) {
  try { const L = await AI_PROV[pk].models(key); const m = L.find(x => /flash/.test(x) && !/lite|preview|exp/.test(x)) || L[0]; if (m) { lsSet('aiModel_' + pk, m); return m; } } catch (e) {}
  return '';
}
async function aiAsk(q) {
  q = String(q || '').trim(); if (!q || ui.aiBusy) return;
  const pk = aiProvK(), key = aiKey(pk); if (!key) { render(); return; }
  const C = aiChat().filter(m => !m.err); C.push({ r: 'u', t: q.slice(0, 2000), at: now() }); aiChatSave(C);
  ui.aiBusy = true; ui.aiDraft = ''; render(); aiScroll();
  const hist = C.slice(-12);
  let ans = '', err = '';
  try { ans = await AI_PROV[pk].chat(key, aiModel(pk), AI_SYS(aiContext()), hist); }
  catch (e) {
    if (e.code === 'model' && AI_PROV[pk].models && await aiPickModel(pk, key)) { try { ans = await AI_PROV[pk].chat(key, aiModel(pk), AI_SYS(aiContext()), hist); } catch (e2) { err = e2.message; } }
    else err = e.message + (e.code === 'limit' && aiList().some(([k]) => k !== pk && aiKey(k)) ? _t(' Або перемкнися на інший сервіс у налаштуваннях.') : '');
  }
  const A = aiChat(); A.push(err || !ans ? { r: 'a', t: err || _t('Відповідь порожня. Спробуй ще раз.'), err: 1, at: now() } : { r: 'a', t: ans, p: pk, at: now() }); aiChatSave(A);
  ui.aiBusy = false; if (ui.view === 'book' && ui.book === 'advisor') { render(); aiScroll(); }
}
function aiScroll() { const c = $('#aichat'); if (c && c.lastElementChild) c.lastElementChild.scrollIntoView({ block: 'end', behavior: 'smooth' }); }
function aiSettings() {
  const pk = aiProvK(), on = aiCtxOn();
  const sh = openSheet(_t`${sheetHead(_t('Порадник: налаштування'))}<div class="sb">
    <div class="fld"><span>Сервіс</span><div class="chips">${aiList().map(([k, p]) => `<button type="button" class="chip${k === pk ? ' on' : ''}" data-aip="${k}">${esc(p.name)}${aiKey(k) ? ' ✓' : ''}</button>`).join('')}</div></div>
    <label class="fld"><span>Модель (${esc(AI_PROV[pk].name)})</span><select class="in" id="aiMod"><option>${esc(aiModel(pk))}</option></select></label>
    ${AI_PROV[pk].models ? _t('<button type="button" class="btn" data-aimods>Завантажити список моделей</button>') : ''}
    <div class="fld"><span>Що бачить Порадник</span><div class="chips" style="flex-wrap:wrap">${AI_CTX.map(([k, n]) => `<button type="button" class="chip${aiCtxHas(k) ? ' on' : ''}" data-aictx="${k}">${n}</button>`).join('')}</div></div>
    <button type="button" class="btn" data-aipeek>Показати, що надсилається</button>
    <p class="qhint" style="margin:6px 0">Надсилається лише коротке текстове зведення й твоє запитання. Фото, контакти, «Мої дані» й ключі не надсилаються ніколи.</p>
    <button type="button" class="btn" data-aiclaude>${aiKey('claude') ? _t('Платний Claude: ключ, видалення') : _t('Підключити платний Claude (необовʼязково)')}</button>
    ${AI_PROV[pk].paid ? '' : _t`<button type="button" class="btn" data-aidelkey style="color:var(--acc)">Видалити ключ ${esc(AI_PROV[pk].name)}</button>`}</div>
    <div class="btns"><button class="btn pri" data-close>Готово</button></div>`, { onClose: () => render() });
  bindClose(sh);
  const sel = sh.querySelector('#aiMod'); sel.onchange = () => lsSet('aiModel_' + pk, sel.value);
  sh.addEventListener('click', async ev => {
    const b = ev.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.aip) { lsSet('aiProv', d.aip); closeSheet(); if (aiKey(d.aip)) aiSettings(); }
    else if (d.aictx) { const o = aiCtxOn(); o[d.aictx] = !aiCtxHas(d.aictx); lsSet('aiCtx', JSON.stringify(o)); b.classList.toggle('on'); }
    else if ('aimods' in d) { b.disabled = true; b.textContent = _t('Завантажую…'); try { const L = await AI_PROV[pk].models(aiKey(pk)); const cur = aiModel(pk); sel.innerHTML = [...new Set([cur, ...L])].map(m => `<option${m === cur ? ' selected' : ''}>${esc(m)}</option>`).join(''); b.textContent = _t`Моделей: ${L.length}. Обери вище`; } catch (e) { toast(e.message); b.textContent = _t('Завантажити список моделей'); b.disabled = false; } }
    else if ('aipeek' in d) { const s2 = openSheet(_t`${sheetHead(_t('Що бачить Порадник'))}<div class="sb"><pre class="aipeek">${esc(aiContext())}</pre></div><div class="btns"><button class="btn pri" data-close>Закрити</button></div>`, { full: true }); bindClose(s2); }
    else if ('aiclaude' in d) { closeSheet(); aiClaudeSheet(); }
    else if ('aidelkey' in d) { if (await confirmBox(_t('Видалити ключ з цього телефона?'), _t('Видалити'))) { lsSet(aiKeyLs(pk), null); closeSheet(); toast(_t('Ключ видалено')); } }
  });
}
document.addEventListener('click', async e => {
  const el = e.target.closest('button'); if (!el || !el.closest('#view')) return;
  const d = el.dataset;
  if (d.aiprov) { lsSet('aiProv', d.aiprov); render(); }
  else if (d.aikey) { el.disabled = true; const ok = await aiSaveKey(d.aikey, $('#aiKeyIn')?.value); el.disabled = false; if (ok) render(); }
  else if ('aiset' in d) aiSettings();
  else if ('aiclaude' in d) aiClaudeSheet();
  else if (d.aiq) aiAsk(d.aiq);
  else if ('aisend' in d) aiAsk($('#aiIn')?.value);
  else if ('aiclear' in d) { if (await confirmBox(_t('Стерти розмову з Порадником?'), _t('Стерти'))) { lsSet('aiChat', null); render(); } }
  else if (d.aicopy) { const m = aiChat()[+d.aicopy]; if (m) { try { await navigator.clipboard.writeText(m.t); toast(_t('Скопійовано')); } catch (er) { toast(_t('Не вдалося скопіювати')); } } }
  else if ('aimic' in d) {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition, i = $('#aiIn'); if (!SR || !i) return;
    const r = new SR(); r.lang = LOC; r.interimResults = false; el.classList.add('live');
    r.onresult = ev => { i.value = (i.value ? i.value.trim() + ' ' : '') + ev.results[0][0].transcript.trim(); ui.aiDraft = i.value; };
    r.onend = () => el.classList.remove('live'); r.onerror = ev => { el.classList.remove('live'); toast(ev.error === 'not-allowed' ? _t('Немає доступу до мікрофона') : _t('Не почув, спробуй ще')); };
    try { r.start(); } catch (er) { el.classList.remove('live'); }
  }
});
document.addEventListener('input', e => { if (e.target.id === 'aiIn') ui.aiDraft = e.target.value; });
document.addEventListener('keydown', e => { if (e.target.id === 'aiIn' && e.key === 'Enter' && !e.shiftKey && matchMedia('(hover:hover)').matches) { e.preventDefault(); aiAsk(e.target.value); } });
GUIDE.push([_t('Порадник'), _t`<p>У Книзі стрічка <b>Порадник</b>: чат зі штучним інтелектом. Він бачить коротке зведення справ, цілей, настрою (і, якщо дозволиш, щоденника) та радить, що робити.</p>
  <p>Безкоштовно з твоїм особистим ключем <b>Gemini</b> (aistudio.google.com/apikey) або <b>Groq</b> (console.groq.com/keys). Покрокова інструкція є на самій сторінці. Ключ зберігається лише на цьому телефоні й не потрапляє в резервну копію.</p>
  <p>За бажанням можна підключити платний <b>Claude</b>: Порадник → «Маю платний ключ Claude». Його оплата окрема від підписки, з балансу в консолі Anthropic. Без ключа Claude неактивний.</p>
  <p>Порадник нічого не змінює сам: якщо порадить справу, додай її звичайним способом.</p>`]);

/* ---------- дерево на «Сьогодні»: яке дерево і чи з прикрасами ----------
   TREES is the registry: a new tree = one entry with draw() (svg string, sets OAK.tips/ground like oakSvg)
   and geo() (where the animal sits, see oakGeo). Entries with soon:true are shown in the picker as «скоро». */
const decorOn = () => lsGet('treeDecor', '1') !== '0';
const festive = (d = new Date()) => d.getMonth() === 11 || d.getMonth() === 0;
const TREES = [
  { k: 'oak', n: _t('Дуб'), h: _t('фото, малюнок або «дерево життя»'),
    icon: `<path d="M30 54v-14" stroke="#6a4524" stroke-width="5" stroke-linecap="round"/><path d="M14 34c-6-8 0-18 9-17c3-7 15-8 19-1c9-1 13 10 7 17c3 7-5 12-12 9c-4 4-13 4-16-1c-7 2-12-4-7-7z" fill="#5d7a34"/><path d="M22 22c4-2 8-2 11 1M36 28c3-1 6 0 8 2" stroke="#7d9a44" stroke-width="2" fill="none" stroke-linecap="round"/>` },
  { k: 'spruce', n: _t('Ялинка'), h: _t('зимова, на Новий рік з іграшками'), draw: () => spruceSvg(), geo: () => OAK.sprGeo,
    icon: `<path d="M30 6l-9 13h5l-11 14h6l-13 15h44l-13-15h6l-11-14h5z" fill="#2f6b3a"/><path d="M30 6l9 13h-5l11 14h-6l13 15h-22z" fill="#4f8a4a" opacity=".6"/><path d="M30 48v8" stroke="#6a4524" stroke-width="5"/><circle cx="24" cy="30" r="2.4" fill="#c8372d"/><circle cx="36" cy="40" r="2.4" fill="#e0b040"/><path d="M30 1l1.6 3.4 3.6.4-2.7 2.4.8 3.6-3.3-1.9-3.3 1.9.8-3.6-2.7-2.4 3.6-.4z" fill="#e0b040"/>` },
  { k: 'sakura', n: _t('Сакура'), soon: true, icon: `<path d="M30 56v-16q-2-6-8-9M30 40q3-5 9-7" stroke="#5a3a2c" stroke-width="4" fill="none" stroke-linecap="round"/><circle cx="18" cy="26" r="10" fill="#f3c6d6"/><circle cx="32" cy="20" r="12" fill="#f7d6e2"/><circle cx="44" cy="28" r="9" fill="#efb8cc"/>` },
  { k: 'baobab', n: _t('Баобаб'), soon: true, icon: `<path d="M22 56q2-16 0-30h16q-2 14 0 30z" fill="#9a7458"/><path d="M22 26q-8-6-14-4M24 24q-2-8 2-12M36 24q4-7 2-12M38 26q8-6 14-4" stroke="#9a7458" stroke-width="3" fill="none" stroke-linecap="round"/><ellipse cx="30" cy="14" rx="22" ry="5" fill="#6f8a3c"/>` },
  { k: 'sequoia', n: _t('Секвоя'), soon: true, icon: `<path d="M28 56V20h4v36z" fill="#8a4a2a"/><path d="M30 4c-5 10-8 22-9 40h18c-1-18-4-30-9-40z" fill="#3f5a25"/><path d="M30 4c3 10 6 22 9 40h-7z" fill="#5d7a34" opacity=".7"/>` }
];
const treeKind = () => { const t = lsGet('treeKind', 'oak'); const e = TREES.find(x => x.k === t && !x.soon); return e ? e.k : 'oak'; };
const TREE = () => TREES.find(x => x.k === treeKind());
const treeLabel = () => treeKind() === 'oak' ? (OAK_MODES.find(x => x[0] === oakMode()) || [])[1] : TREE().n;
{ const oakOnly = oakSvg; oakSvg = function () { OAK.noFall = false; const t = TREE(); return t.draw ? t.draw() : oakOnly(); }; }
{ const oakOnlyGeo = oakGeo; oakGeo = function (mode) { const t = TREE(); return t.geo ? t.geo() : oakOnlyGeo(mode); }; }

/* spruce: stacked drooping tiers with needle texture, snow caps in winter;
   with decorations in December/January: star, garland lights, baubles, gifts; the rest of the year cones */
function spruceSvg() {
  OAK.ground = 244; OAK.mono = false;
  const R = rng(20261224), cx = 200, top = 22, base = 232, N = 8;
  const se = season(), wx = weatherNow(), dark = isDark(), night = wx ? !wx.day : dark;
  const snowy = wx && (wx.kind === 'snow' || wx.temp <= 0) || se === 'winter' && !wx;
  const deco = decorOn(), fest = deco && festive();
  const grow = Math.min(1, S.tasks.filter(t => t.done).length / 120);
  const P = n => n.toFixed(1);
  const tiers = [];
  for (let i = 0; i < N; i++) {
    const by = top + 30 + i * (base - top - 30) / (N - 1), w = 18 + (by - top) * .56 + grow * 6 * (i / N);
    const ay = i ? by - 22 - (by - top) * .32 : top;
    tiers.push({ i, by, w, ay });
  }
  const tips = [], spots = [];
  const tierSvg = ({ by, w, ay, i }) => {
    // outline: apex → right tip → scalloped needle edge → left tip → apex
    const n = Math.max(4, Math.round(w / 9)), edge = [];
    for (let k = 0; k <= n; k++) {
      const t = k / n, x = cx + w - t * 2 * w, sag = Math.sin(t * Math.PI) * 5;
      edge.push([x, by + sag + (R() - .5) * 2]);
      if (k < n) edge.push([x - w / n, by + sag - 5 - R() * 3]);
    }
    const rx = cx + w, lx = cx - w;
    let d = `M${cx} ${P(ay)}C${P(cx + w * .25)} ${P(ay + (by - ay) * .35)} ${P(cx + w * .7)} ${P(by - 6)} ${P(rx + 3)} ${P(by + 2)}`;
    edge.forEach(([x, y], k) => { d += k % 2 ? `Q${P(x + w / n * .5)} ${P(y + 1)} ${P(x)} ${P(y)}` : `L${P(x)} ${P(y)}`; });
    d += `Q${P(lx - 3)} ${P(by + 2)} ${P(lx - 3)} ${P(by + 2)}C${P(cx - w * .7)} ${P(by - 6)} ${P(cx - w * .25)} ${P(ay + (by - ay) * .35)} ${cx} ${P(ay)}Z`;
    edge.forEach(([x, y], k) => { if (!(k % 2)) tips.push([x, y]); });
    // needles: short strokes from inside toward the edge, light on the right, dark on the left
    let nd = '';
    for (let k = 0; k < w / 2.4; k++) {
      const t = R(), x = cx - w * .9 + t * w * 1.8, y = by - 3 - R() * (by - ay) * .55, lx2 = x + (x - cx) * .08, ly2 = y + 4 + R() * 3;
      if (Math.abs(x - cx) > (y - ay) / (by - ay + 1) * w * .95) continue;
      nd += `<path d="M${P(x)} ${P(y)}L${P(lx2 - 1.6)} ${P(ly2)}M${P(x)} ${P(y)}L${P(lx2 + 1.6)} ${P(ly2)}" stroke="${x > cx ? '#8fc07a' : '#123222'}" stroke-opacity="${x > cx ? .45 : .4}"/>`;
    }
    // snow cap along the upper slopes, drooping between branches
    let cap = '';
    if (snowy) {
      const f = .62, sx = w * f, sy = ay + (by - ay) * f;
      let c = `M${cx} ${P(ay - 1)}C${P(cx + sx * .4)} ${P(ay + (sy - ay) * .4)} ${P(cx + sx * .8)} ${P(sy - 3)} ${P(cx + sx + 2)} ${P(sy)}`;
      const m = 5;
      for (let k = 1; k <= m; k++) { const x = cx + sx - k * 2 * sx / m, y = sy - 2 - Math.sin(k / m * Math.PI) * (sy - ay) * .28; c += `Q${P(x + sx / m)} ${P(y + 5 + R() * 2)} ${P(x)} ${P(y + (k === m ? 2 : 0))}`; }
      c += `C${P(cx - sx * .8)} ${P(sy - 3)} ${P(cx - sx * .4)} ${P(ay + (sy - ay) * .4)} ${cx} ${P(ay - 1)}Z`;
      cap = `<path d="${c}" fill="url(#spsn)"/>` + Array.from({ length: Math.round(w / 14) }, () => { const [x, y] = edge[(R() * edge.length) & ~1]; return `<ellipse cx="${P(x)}" cy="${P(y - 1.6)}" rx="${P(2.6 + R() * 2.6)}" ry="1.7" fill="#f7f9fb"/>`; }).join('');
    }
    // spring: bright new growth on the tips
    const fresh = se === 'spring' ? edge.filter((_, k) => !(k % 2) && R() < .6).map(([x, y]) => `<ellipse cx="${P(x)}" cy="${P(y - 1.4)}" rx="2.2" ry="1.4" fill="#a8d46a" opacity=".9"/>`).join('') : '';
    // a place for decorations: tips of this tier
    edge.forEach(([x, y], k) => { if (!(k % 2) && k > 0 && k < edge.length - 1) spots.push([x, y, i]); });
    const sw = ` class="sw" style="transform-origin:${cx}px 244px;--a:${(.4 + i * .1).toFixed(2)}deg;--d:${(5 + R() * 3).toFixed(1)}s;--dl:${(-R() * 6).toFixed(1)}s"`;
    return `<g${sw}><ellipse cx="${cx}" cy="${P(by + 3)}" rx="${P(w * .82)}" ry="5" fill="#0b1f14" opacity=".2"/><path d="${d}" fill="url(#spg)"/><path d="${d}" fill="url(#sps)"/><g stroke-width=".8" stroke-linecap="round" fill="none">${nd}</g>${cap}${fresh}</g>`;
  };
  // bottom tier first, then upward: each next tier overlaps the one below
  const tree = tiers.slice().reverse().map(tierSvg).join('');
  OAK.tips = tips; OAK.season = se; OAK.noFall = !snowy;
  // where the animal sits: on the right slope of the 5th tier from the top
  const T = tiers[3], sq = [cx + T.w * .4, T.ay + (T.by - T.ay) * .62];
  OAK.sprGeo = { x0: -10, x1: 410, gy: 244, tx: 200, fork: [sq[0] - 4, sq[1] - 2], sky: 10, k: .78, noLights: true,
    perch: [[cx - tiers[3].w * .55, tiers[3].ay + (tiers[3].by - tiers[3].ay) * .6], [cx + tiers[2].w * .45, tiers[2].ay + (tiers[2].by - tiers[2].ay) * .55]] };
  // decorations
  let deco1 = '', deco2 = '';
  if (fest) {
    const cols = [['#d8352a', '#7a1410'], ['#e0b040', '#8a5a10'], ['#3a6fb0', '#16305a'], ['#e9e4dc', '#8a8a96'], ['#9a3a8a', '#4a1240']];
    // garland: sagging arcs of small lights across every second tier
    tiers.forEach((t, i) => {
      if (i < 1 || i % 2 === 0) return;
      const y0 = t.ay + (t.by - t.ay) * .7, half = t.w * .62;
      for (let k = 0; k <= 9; k++) {
        const u = k / 9, x = cx - half + u * 2 * half, y = y0 + Math.sin(u * Math.PI) * 7 + (u - .5) * 6;
        deco1 += `<circle class="tw lights" cx="${P(x)}" cy="${P(y)}" r="2" fill="${['#ffd75a', '#ff8a5c', '#fff2b0', '#8ad0ff', '#ff6a8a'][(k + i) % 5]}" style="animation-delay:${(-R() * 3).toFixed(1)}s"/>`;
      }
      deco1 = `<path d="M${P(cx - half)} ${P(y0 - 3)}Q${cx} ${P(y0 + 14)} ${P(cx + half)} ${P(y0 + 3)}" stroke="#2a1a10" stroke-opacity=".5" stroke-width=".6" fill="none"/>` + deco1;
    });
    // baubles hanging from tips, each with its own gradient and a glint
    const used = spots.filter((_, k) => k % 3 === 1).slice(0, 16);
    deco1 += `<defs>${cols.map(([a, b], i) => `<radialGradient id="bb${i}" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".25" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></radialGradient>`).join('')}</defs>`;
    used.forEach(([x, y], k) => {
      const r = 3.6 + R() * 1.6, c = k % cols.length;
      deco1 += `<g class="bb" style="transform-origin:${P(x)}px ${P(y - 4)}px;animation-delay:${(-R() * 4).toFixed(1)}s"><path d="M${P(x)} ${P(y - 4)}v4" stroke="#c9a54a" stroke-width=".5"/><rect x="${P(x - 1.2)}" y="${P(y - .4)}" width="2.4" height="1.6" rx=".4" fill="#c9a54a"/><circle cx="${P(x)}" cy="${P(y + 1.2 + r)}" r="${P(r)}" fill="url(#bb${c})"/></g>`;
    });
    // star with a soft glow on the top
    const st = Array.from({ length: 10 }, (_, k) => { const a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? 4.6 : 11; return `${P(cx + Math.cos(a) * rr)} ${P(top - 7 + Math.sin(a) * rr)}`; }).join('L');
    deco2 += `<circle class="starglow" cx="${cx}" cy="${top - 7}" r="22" fill="url(#spglow)"/><path d="M${st}Z" fill="url(#spstar)" stroke="#8a5a10" stroke-width=".6" stroke-linejoin="round"/><path d="M${cx} ${top - 18}L${cx + 2} ${top - 9}L${cx} ${top - 7}Z" fill="#fff6c8" opacity=".8"/>`;
    // gifts by the trunk
    const gift = (x, w, h, c, rb) => `<g><rect x="${x}" y="${244 - h}" width="${w}" height="${h}" rx="1.2" fill="${c}"/><rect x="${x}" y="${244 - h}" width="${w}" height="${h}" rx="1.2" fill="url(#spgift)"/><path d="M${x + w / 2} ${244 - h}v${h}M${x} ${244 - h * .6}h${w}" stroke="${rb}" stroke-width="2"/><path d="M${x + w / 2} ${244 - h}c-4-5-8-1-4 1M${x + w / 2} ${244 - h}c4-5 8-1 4 1" stroke="${rb}" stroke-width="1.6" fill="none"/></g>`;
    deco2 += gift(150, 22, 16, '#a8322a', '#e0b040') + gift(168, 14, 10, '#2f6f73', '#f3e6c8') + gift(220, 18, 13, '#e0b040', '#a8322a') + gift(236, 12, 9, '#6b4a8a', '#f3e6c8');
  } else if (deco) {
    // cones the rest of the year
    spots.filter((_, k) => k % 4 === 2).slice(0, 10).forEach(([x, y]) => { deco1 += `<g transform="translate(${P(x)} ${P(y + 1)})"><path d="M0 0v1.6" stroke="#4a2e14" stroke-width=".8"/><ellipse cx="0" cy="5" rx="2.4" ry="4" fill="#8a5a2c"/><path d="M-2 3.4h4M-2.2 5.4h4.4M-1.6 7.4h3.2" stroke="#5a3416" stroke-width=".6"/></g>`; });
  }
  const [back, front] = weatherLayers(wx, night, R);
  const ground = snowy ? `<path d="M20 246q90-10 180-6t180 4v8H20z" fill="#fbfbf7" opacity=".9"/>` : `<path d="M30 244q60-8 120-3t120 2 100-1" stroke="var(--leaf)" stroke-width="2" fill="none" opacity=".5"/>`;
  return _t`<svg class="oak spruce" id="oak" viewBox="-20 -6 440 266" preserveAspectRatio="xMidYMax meet" role="button" aria-label="Ялинка. Торкнись, щоб подув вітер">
    <defs><linearGradient id="spg" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#173a24"/><stop offset=".45" stop-color="#2a5e36"/><stop offset="1" stop-color="#4f8a4a"/></linearGradient>
    <linearGradient id="sps" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".08"/><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".28"/></linearGradient>
    <linearGradient id="spsn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#dfe8f0"/></linearGradient>
    <linearGradient id="sptr" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#3e2614"/><stop offset=".6" stop-color="#6a4524"/><stop offset="1" stop-color="#8a5f38"/></linearGradient>
    <radialGradient id="spglow"><stop offset="0" stop-color="#ffe9a8" stop-opacity=".9"/><stop offset="1" stop-color="#ffe9a8" stop-opacity="0"/></radialGradient>
    <linearGradient id="spstar" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff2b0"/><stop offset=".5" stop-color="#f2c14e"/><stop offset="1" stop-color="#c08a1e"/></linearGradient>
    <linearGradient id="spgift" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></linearGradient></defs>
    ${back}<ellipse cx="200" cy="244" rx="120" ry="10" fill="#1a2a14" opacity=".2"/>${ground}
    <path d="M193 246L195 ${base - 6}H205L207 246Z" fill="url(#sptr)"/>
    ${tree}${deco1}${deco2}<g id="falls"></g>${front}</svg>`;
}

/* «Вигляд дерева»: which tree, its look, clean or decorated (animal, month scene, things under the tree) */
function oakPicker() {
  const sh = openSheet(`${sheetHead(_t('Вигляд дерева'))}<div class="sb"><div class="treepick"></div></div>`);
  sh.querySelector('[data-close]').onclick = closeSheet;
  const box = sh.querySelector('.treepick');
  const draw = () => {
    const tk = treeKind(), cur = oakMode(), dec = decorOn(), pk = petKind(), on = underSet();
    const prev = k => k === 'photo' ? `<img src="img/oak-morning.webp" alt="">` : k === 'drawn' ? `<span class="pvtxt">🌳</span>` : oakSchema(k, { mini: true, grow: .7 });
    box.innerHTML = _t`<h3>Дерево</h3><div class="treekinds">${TREES.map(t => `<button class="tk${t.k === tk ? ' on' : ''}${t.soon ? ' soon' : ''}" data-tk="${t.k}"${t.soon ? ' disabled' : ''}><svg viewBox="0 0 60 60" aria-hidden="true">${t.icon}</svg><b>${t.n}</b>${t.soon ? _t('<small>скоро</small>') : ''}</button>`).join('')}</div>
      ${tk === 'oak' ? _t`<h3>Вигляд дуба</h3><div class="oakpick">${OAK_MODES.map(([k, n, h]) => `<button class="opk${k === cur ? ' on' : ''}" data-opk="${k}"><span class="pv">${prev(k)}</span><b>${n}${k === 'ring' ? _t(' <i>раджу</i>') : ''}</b><small>${h}</small></button>`).join('')}</div>` : `<p class="qhint">${esc(TREE().h || '')}</p>`}
      <h3>Прикраси</h3><div class="decsw">
        <button class="dcs${dec ? '' : ' on'}" data-dec="0"><b>Чисте дерево</b><small>лише дерево і погода, без тваринки й предметів</small></button>
        <button class="dcs${dec ? ' on' : ''}" data-dec="1"><b>З прикрасами</b><small>${tk === 'spruce' ? _t('іграшки й гірлянда на свята, ') : ''}тваринка, сцена місяця, предмети під деревом</small></button></div>
      ${dec ? _t`<h3>Тваринка</h3><div class="chips" style="flex-wrap:wrap">${PETS.map(([k, n]) => `<button class="chip${k === pk ? ' on' : ''}" data-opet="${k}">${n}</button>`).join('')}</div>
      <p class="qhint">Тваринка радіє зробленим справам, засинає вночі, підбадьорює, коли настрій важкий. Торкнись її, і вона щось скаже.</p>
      <label class="oset"><input type="checkbox" data-oscene ${sceneOn() ? 'checked' : ''}> Сцена місяця: ${esc(MONTH_LOOK[new Date().getMonth()].n)}</label>
      <label class="oset"><input type="checkbox" data-ounder ${underOn() ? 'checked' : ''}> Предмети під деревом (відкривають розділи)</label>
      ${underOn() ? `<div class="chips" style="flex-wrap:wrap">${UNDER.filter(u => u.ok()).map(u => `<button class="chip${on.includes(u.k) ? ' on' : ''}" data-ouo="${u.k}">${u.n}</button>`).join('')}</div>` : ''}` : ''}
      <p style="color:var(--mute);font-size:14px;margin:14px 2px 0">Дерево росте від виконаних справ і змінюється з порою року. Інші дерева (сакура, баобаб, секвоя) додамо згодом.</p>`;
    if (TREE().plain) plainPick(box);
  };
  const upd = () => { draw(); render(); startOak(); };
  draw();
  box.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    if (b.dataset.tk) lsSet('treeKind', b.dataset.tk);
    else if (b.dataset.opk) lsSet('oakMode', b.dataset.opk);
    else if (b.dataset.dec) lsSet('treeDecor', b.dataset.dec);
    else if (b.dataset.opet) lsSet('oakPet', b.dataset.opet);
    else if (b.dataset.ouo) { const s = new Set(underSet()); s.has(b.dataset.ouo) ? s.delete(b.dataset.ouo) : s.add(b.dataset.ouo); lsSet('underSet', UNDER.map(u => u.k).filter(k => s.has(k)).join(',') || 'none'); }
    else return;
    upd();
  });
  box.addEventListener('change', e => {
    if (e.target.matches('[data-oscene]')) lsSet('oakScene', e.target.checked ? '1' : '0');
    if (e.target.matches('[data-ounder]')) lsSet('underOak', e.target.checked ? '1' : '0');
    upd();
  });
}

/* ---------- Стилі застосунку: казковий / кіберпанк / діловий ----------
   html[data-style] (немає = казковий). Кольори, шрифти й рамки в CSS (index.html, блок «Стилі застосунку»),
   тут: реєстр, іконки нижньої панелі, лінійні іконки під деревом, свої дерева (нейромережа, графік росту). */
const STYLES = [
  { k: 'fairy', n: _t('Казковий'), h: _t('дуб, стара книга, пергамент'), tree: 'oak',
    pv: _t`<rect width="120" height="64" fill="#efe4cb"/><rect x="6" y="6" width="108" height="52" rx="8" fill="#faf3e3" stroke="#dccbab"/><path d="M60 54V38" stroke="#5a3a1c" stroke-width="4" stroke-linecap="round"/><path d="M40 34c-8-6-2-16 7-14c2-7 14-9 18-2c9-2 14 8 8 14c3 7-6 10-12 7c-5 4-13 3-15-1c-6 2-10-1-6-4z" fill="#5d7a34"/><text x="12" y="20" font-family="Georgia,serif" font-weight="700" font-size="11" fill="#2b1d12">Аа</text>` },
  { k: 'cyber', n: _t('Кіберпанк'), h: _t('неон, ШІ, роботи'), tree: 'neural',
    pv: `<rect width="120" height="64" fill="#060a13"/><path d="M0 16h120M0 32h120M0 48h120M24 0v64M48 0v64M72 0v64M96 0v64" stroke="#00e5ff" stroke-opacity=".08"/><path d="M60 56V40l-14-12v-8M60 40l14-12v-10M46 28l-10-6M74 28l10-4" stroke="#00e5ff" stroke-width="1.6" fill="none" style="filter:drop-shadow(0 0 3px #00e5ff)"/><g fill="#ff3ddb" style="filter:drop-shadow(0 0 3px #ff3ddb)"><circle cx="46" cy="20" r="2.6"/><circle cx="74" cy="18" r="2.6"/><circle cx="36" cy="22" r="2"/><circle cx="84" cy="24" r="2"/></g><circle cx="60" cy="40" r="3" fill="#39ff9c"/><text x="8" y="16" font-family="Tektur,sans-serif" font-weight="600" font-size="10" fill="#00e5ff">AI_</text>` },
  { k: 'biz', n: _t('Діловий'), h: _t('стримано, чисто, по суті'), tree: 'growth',
    pv: _t`<rect width="120" height="64" fill="#f3f5f8"/><rect x="6" y="6" width="108" height="52" rx="7" fill="#fff" stroke="#e0e4eb"/><g fill="#1e3a5f"><rect x="18" y="38" width="9" height="12" rx="1.5" opacity=".3"/><rect x="32" y="32" width="9" height="18" rx="1.5" opacity=".3"/><rect x="46" y="34" width="9" height="16" rx="1.5" opacity=".3"/><rect x="60" y="26" width="9" height="24" rx="1.5" opacity=".3"/><rect x="74" y="20" width="9" height="30" rx="1.5" opacity=".3"/><rect x="88" y="14" width="9" height="36" rx="1.5"/></g><path d="M20 36L36 30L50 31L64 23L78 17L96 10" stroke="#2e7d5b" stroke-width="2" fill="none"/><text x="12" y="18" font-family="Manrope,sans-serif" font-weight="700" font-size="10" fill="#18212e">Аа</text>` }
];
const appStyle = () => { const s = lsGet('appStyle', 'fairy'); return STYLES.some(x => x.k === s) ? s : 'fairy'; };
const lineSvg = (p, w = 2) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
const NAV_IC = {
  cyber: {
    today: '<path d="M12 2.5l8.2 4.75v9.5L12 21.5l-8.2-4.75v-9.5z"/><circle cx="12" cy="12" r="3.2"/><path d="M12 2.5v5.3M12 16.2v5.3"/>',
    calendar: '<path d="M3 7.5 6 4.5h15v13l-3 3H3z"/><path d="M3 10h18M8 2.5v4M16 2.5v4M7.5 14h2.5M13.5 14h3M7.5 17.5h2.5"/>',
    tasks: '<path d="M3 4h18v16H3z"/><path d="m6.5 9 3 3-3 3M12 15h5.5"/>',
    book: '<rect x="6.5" y="6.5" width="11" height="11"/><path d="M9.5 2.5v4M14.5 2.5v4M9.5 17.5v4M14.5 17.5v4M2.5 9.5h4M2.5 14.5h4M17.5 9.5h4M17.5 14.5h4M10 10h4v4h-4z"/>'
  },
  biz: {
    today: '<rect x="3" y="3" width="8" height="10" rx="1.5"/><rect x="13" y="3" width="8" height="6" rx="1.5"/><rect x="13" y="11" width="8" height="10" rx="1.5"/><rect x="3" y="15" width="8" height="6" rx="1.5"/>',
    calendar: '<rect x="3" y="4.5" width="18" height="16.5" rx="2"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4M7 13.5h2M11 13.5h2M15 13.5h2M7 17h2M11 17h2"/>',
    tasks: '<path d="M10 6h10M10 12h10M10 18h10"/><path d="m3.5 6 1.5 1.5L8 4.5M3.5 12l1.5 1.5L8 10.5M3.5 18l1.5 1.5L8 16.5"/>',
    book: '<rect x="3" y="6.5" width="18" height="13.5" rx="1.8"/><path d="M8.5 6.5V5a1.5 1.5 0 0 1 1.5-1.5h4A1.5 1.5 0 0 1 15.5 5v1.5M3 12.5h18M10.5 12.5v2h3v-2"/>'
  }
};
const UNDER_LINE = {
  money: '<path d="M4 7.5h14a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H5a1 1 0 0 1-1-1z"/><path d="M4 7.5 15 4v3.5M15.5 13.8h2"/>',
  diary: '<path d="M5 3h11l3 3v15H5z"/><path d="M8.5 8.5h7M8.5 12h7M8.5 15.5h4"/>',
  goals: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r=".8" fill="currentColor"/>',
  trips: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.4 2.5 3.4 5.5 3.4 8.5s-1 6-3.4 8.5c-2.4-2.5-3.4-5.5-3.4-8.5s1-6 3.4-8.5z"/>',
  contacts: '<circle cx="12" cy="8.5" r="3.8"/><path d="M4.5 20c.8-4 3.8-6 7.5-6s6.7 2 7.5 6"/>',
  mood: '<circle cx="12" cy="12" r="8.5"/><path d="M8.5 14.3c1.8 2 5.2 2 7 0M9 9.6v.2M15 9.6v.2"/>'
};
const CYBER_UNDER = { money: _t('Кошти'), diary: _t('Лог'), goals: _t('Цілі'), trips: _t('Маршрути'), contacts: _t('Контакти'), mood: _t('Стан') };
let navFairy = null;
function applyStyle() {
  const s = appStyle(), root = document.documentElement;
  if (s === 'fairy') delete root.dataset.style; else root.dataset.style = s;
  const tabs = document.querySelectorAll('#tabs a[data-v]');
  if (!navFairy) { navFairy = {}; tabs.forEach(a => { const g = a.querySelector('svg'); if (g) navFairy[a.dataset.v] = g.outerHTML; }); }
  tabs.forEach(a => { const g = a.querySelector('svg'), v = a.dataset.v; if (!g) return;
    const html = s === 'fairy' ? navFairy[v] : NAV_IC[s] && NAV_IC[s][v] ? lineSvg(NAV_IC[s][v], s === 'biz' ? 1.7 : 1.9) : null;
    if (html) g.outerHTML = html; });
  requestAnimationFrame(() => { const c = getComputedStyle(document.body).backgroundColor; document.querySelectorAll('meta[name=theme-color]').forEach(m => m.content = c); });
}
{ const at = applyTheme; applyTheme = function () { at(); applyStyle(); }; }
function setStyle(k) {
  lsSet('appStyle', k === 'fairy' ? null : k);
  const st = STYLES.find(x => x.k === k); if (st) lsSet('treeKind', st.tree === 'oak' ? null : st.tree);
  applyTheme(); render();
}
const stylePickHtml = () => _t`<div class="fld"><span>Стиль застосунку</span><div class="stpick">${STYLES.map(s => `<button data-style-k="${s.k}" class="${appStyle() === s.k ? 'on' : ''}"><span class="sv"><svg viewBox="0 0 120 64" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${s.pv}</svg></span>${s.n}<small>${s.h}</small></button>`).join('')}</div></div>`;
{ const mm = moreMenu; moreMenu = function () {
  mm();
  const th = document.querySelector('.sheet [data-th]'); const fld = th && th.closest('.fld'); if (!fld) return;
  fld.insertAdjacentHTML('beforebegin', stylePickHtml());
  document.querySelectorAll('.sheet [data-style-k]').forEach(b => b.onclick = () => {
    setStyle(b.dataset.styleK);
    document.querySelectorAll('.sheet [data-style-k]').forEach(x => x.classList.toggle('on', x === b));
    toast(_t`Стиль: ${STYLES.find(x => x.k === b.dataset.styleK).n}`);
  });
}; }
/* мова інтерфейсу: вибір у меню, над стилем; зміна перезавантажує застосунок */
const LANG_LIST = [['uk', 'Українська'], ['ru', 'Русский'], ['en', 'English'], ['de', 'Deutsch']];
{ const mm = moreMenu; moreMenu = function () {
  mm();
  const st = document.querySelector('.sheet .stpick'); const fld = st ? st.closest('.fld') : (document.querySelector('.sheet [data-th]') || {}).closest?.('.fld'); if (!fld) return;
  fld.insertAdjacentHTML('beforebegin', `<div class="fld"><span>${LANG === 'en' ? 'Language' : _t('Мова') + ' · Language'}</span><div class="chips" style="flex-wrap:wrap">${LANG_LIST.map(([k, n]) => `<button class="chip${LANG === k ? ' on' : ''}" data-lang-k="${k}">${n}</button>`).join('')}</div></div>`);
  document.querySelectorAll('.sheet [data-lang-k]').forEach(b => b.onclick = () => {
    if (b.dataset.langK === LANG) return;
    lsSet('lang', b.dataset.langK); location.reload();
  });
}; }
$('#moreBtn').onclick = moreMenu;
/* предмети під деревом у нових стилях: лінійні плитки */
{ const uo = underOak; underOak = function () {
  const h = uo(); const s = appStyle(); if (!h || s === 'fairy') return h;
  return h.replace('class="under"', 'class="under line"')
    .replace(/(data-uo="(\w+)"[^>]*>)<svg viewBox="0 0 48 40" aria-hidden="true">[\s\S]*?<\/svg><small>([^<]*)<\/small>/g,
      (m, a, k, lbl) => `${a}${lineSvg(UNDER_LINE[k] || '<circle cx="12" cy="12" r="6"/>', 1.8)}<small>${s === 'cyber' && CYBER_UNDER[k] && !/₴/.test(lbl) ? CYBER_UNDER[k] : lbl}</small>`);
}; }
function plainPick(box) {
  box.querySelectorAll('[data-opet]').forEach(b => { const c = b.closest('.chips'); const h = c.previousElementSibling, n = c.nextElementSibling; if (h && h.tagName === 'H3') h.remove(); if (n && n.matches('.qhint')) n.remove(); c.remove(); });
  const sc = box.querySelector('[data-oscene]'); if (sc) sc.closest('label').remove();
  box.querySelectorAll('.dcs small').forEach((x, i) => x.textContent = i ? _t('з плитками розділів під деревом') : _t('лише дерево'));
}
/* у деревах стилів немає тваринки й сцени місяця: вони «чисті» за задумом */
{ const od = oakDecor; oakDecor = function (svg) { if (TREE().plain) { OAK.fallKind = null; OAK.fallCols = null; OAK.fallEvery = 0; return svg; } return od(svg); }; }

/* кіберпанк: світляна нейромережа у формі дерева. Вузли загоряються від виконаних справ (усього),
   сьогоднішні виконані = яскраві рожеві вузли; по «гілках» біжать імпульси до верхівок. Торкнись = сплеск імпульсів. */
function neuralSvg() {
  OAK.ground = 244; OAK.mono = false; OAK.noFall = true;
  const R = rng(20261215), P = n => n.toFixed(1);
  const doneAll = S.tasks.filter(t => t.done).length, grow = Math.min(1, doneAll / 120);
  const today = Math.min(14, S.tasks.filter(t => t.done && t.date === todayS()).length);
  const depth = grow < .2 ? 4 : 5;
  const edges = [], nodes = [], tips = [];
  // гілка: вертикальний відрізок, потім діагональ під 45° (як доріжки на платі)
  const br = (x, y, ang, len, d, path) => {
    const a = ang * Math.PI / 180, dx = Math.cos(a) * len, dy = Math.sin(a) * len;
    const x2 = x + dx, y2 = y + dy, mx = x, my = Math.min(y, y2 + Math.abs(dx));
    const seg = `L${P(mx)} ${P(my)}L${P(x2)} ${P(y2)}`;
    edges.push({ d: `M${P(x)} ${P(y)}${seg}`, w: 1 + d * .55 });
    const full = path + seg;
    nodes.push({ x: x2, y: y2, d });
    if (d <= 0) { tips.push([x2, y2]); return [full]; }
    const n = d >= 3 ? 3 : 2; let out = [];
    for (let i = 0; i < n; i++) {
      let na = ang + (n === 3 ? [-1, 0, 1][i] * (34 + R() * 10) : (i ? 1 : -1) * (26 + R() * 14));
      na += (-90 - na) * .2; if (na > -14) na = -14 - R() * 8; if (na < -166) na = -166 + R() * 8;
      out = out.concat(br(x2, y2, na, len * (.72 + R() * .1), d - 1, full));
    }
    return out;
  };
  const paths = br(200, 236, -90, 58, depth, 'M200 236');
  OAK.tips = tips;
  // які вузли «горять»: від кореня вгору, частка = ріст
  const lit = Math.round(nodes.length * (.25 + .75 * grow));
  const order = nodes.map((n, i) => [n.y, i]).sort((a, b) => b[0] - a[0]).map(x => x[1]);
  const on = new Set(order.slice(0, lit));
  const hot = new Set(order.slice().reverse().filter((_, k) => k % 3 === 1).slice(0, today));
  const col = ['var(--leather)', 'var(--gold)', 'var(--leaf)'];
  const nodeSvg = nodes.map((n, i) => {
    const r = 1.8 + n.d * .65;
    if (hot.has(i)) return `<circle class="nn-n" cx="${P(n.x)}" cy="${P(n.y)}" r="${P(r + 1.4)}" fill="var(--gold)" style="--d:${P(1.6 + R() * 1.6)}s;--dl:${P(-R() * 3)}s"/>`;
    if (on.has(i)) return `<circle class="nn-n" cx="${P(n.x)}" cy="${P(n.y)}" r="${P(r)}" fill="${col[(R() * 3.2) | 0] || col[0]}" style="--d:${P(2.4 + R() * 3)}s;--dl:${P(-R() * 5)}s"/>`;
    return `<circle cx="${P(n.x)}" cy="${P(n.y)}" r="${P(r)}" fill="var(--card)" stroke="var(--leather)" stroke-opacity=".5" stroke-width="1"/>`;
  }).join('');
  // імпульси: від кореня до кількох верхівок
  const pulses = Array.from({ length: Math.min(paths.length, 5 + Math.round(grow * 5)) }, (_, k) => paths[Math.floor((k + .5) * paths.length / Math.min(paths.length, 5 + Math.round(grow * 5)))])
    .map((d, k) => `<path class="nn-p" d="${d}" stroke="${k % 2 ? 'var(--gold)' : 'var(--leather)'}" stroke-width="2.2" style="--d:${P(2.4 + R() * 2.2)}s;--dl:${P(-R() * 4)}s"/>`).join('');
  // коріння = доріжки плати
  const roots = [[-1, 60, 10], [1, 70, 6], [-1, 110, 16], [1, 120, 14], [-1, 30, 4], [1, 34, 3]].map(([s, len, dy]) =>
    `<path d="M${200 + s * 4} 236v${4 + dy * .3}h${s * len * .4}l${s * 6} ${P(dy * .4)}h${s * len * .6}" /><circle cx="${P(200 + s * (4 + len + 6))}" cy="${P(240 + dy * .7)}" r="2.2" fill="var(--card)"/>`).join('');
  const dark = isDark();
  return _t`<svg class="oak neural" id="oak" viewBox="-20 -6 440 266" preserveAspectRatio="xMidYMax meet" role="button" aria-label="Нейромережа. Торкнись, щоб пробіг імпульс">
    <defs><filter id="nng" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${dark ? 2.4 : 1.2}" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    <radialGradient id="nnbg"><stop offset="0" stop-color="var(--leather)" stop-opacity="${dark ? .16 : .08}"/><stop offset="1" stop-color="var(--leather)" stop-opacity="0"/></radialGradient></defs>
    <circle cx="200" cy="120" r="150" fill="url(#nnbg)"/>
    <g fill="none" stroke="var(--leather)" stroke-opacity=".14" stroke-dasharray="2 6"><circle cx="200" cy="124" r="112"/><circle cx="200" cy="124" r="76"/></g>
    <path d="M60 244H340" stroke="var(--leather)" stroke-opacity=".35" stroke-width="1"/>
    <g class="nn-e" stroke="var(--leather)" stroke-width="1.4" stroke-opacity=".8" fill="none">${roots}</g>
    <g class="nn-e" stroke="var(--leather)" stroke-opacity="${dark ? .55 : .6}">${edges.map(e => `<path d="${e.d}" stroke-width="${P(e.w)}"/>`).join('')}</g>
    <g filter="url(#nng)">${pulses}</g>
    <g filter="url(#nng)">${nodeSvg}</g>
    <rect x="186" y="230" width="28" height="12" rx="2" fill="var(--card)" stroke="var(--leather)" stroke-width="1.4"/><path d="M191 236h18" stroke="var(--leaf)" stroke-width="2" stroke-dasharray="2 2"/>
    <g id="falls"></g></svg>`;
}

/* діловий: графік росту. Стовпчики = виконані справи за останні 14 днів (за датою справи),
   лінія = наростаючий підсумок, угорі підсумок і зміна до попередніх 14 днів. */
function growthSvg() {
  OAK.ground = 232; OAK.mono = false; OAK.noFall = true; OAK.tips = [];
  const P = n => n.toFixed(1), t = todayS(), N = 14;
  const days = Array.from({ length: N }, (_, i) => addDays(t, i - N + 1));
  const cnt = {}; let prev = 0;
  const p0 = addDays(t, -2 * N + 1), p1 = addDays(t, -N);
  S.tasks.forEach(x => { if (!x.done || !x.date) return; if (x.date > addDays(t, -N) && x.date <= t) cnt[x.date] = (cnt[x.date] || 0) + 1; else if (x.date >= p0 && x.date <= p1) prev++; });
  const v = days.map(d => cnt[d] || 0), sum = v.reduce((a, b) => a + b, 0), mx = Math.max(4, ...v);
  const x0 = 26, x1 = 374, base = 226, top = 84, bw = (x1 - x0) / N;
  const grid = [0, .25, .5, .75, 1].map(f => `<path d="M${x0} ${P(base - f * (base - top))}H${x1}" stroke="var(--line)" stroke-width="1"${f ? ' stroke-dasharray="3 4"' : ''}/>`).join('');
  const bars = v.map((n, i) => { const h = Math.max(2, n / mx * (base - top)), x = x0 + i * bw + bw * .18, last = i === N - 1;
    return `<rect class="gr-b" x="${P(x)}" y="${P(base - h)}" width="${P(bw * .64)}" height="${P(h)}" rx="3" fill="${last ? 'var(--leather)' : 'color-mix(in srgb,var(--leather) 28%,var(--card))'}" style="--dl:${(i * .04).toFixed(2)}s"/>${n ? `<text x="${P(x + bw * .32)}" y="${P(base - h - 5)}" text-anchor="middle" font-size="10" font-weight="600" fill="var(--mute)">${n}</text>` : ''}`; }).join('');
  let acc = 0; const pts = v.map((n, i) => { acc += n; return [x0 + i * bw + bw / 2, base - (sum ? acc / sum : (i + 1) / N * .15) * (base - top) * .92]; });
  const line = pts.map(([x, y], i) => (i ? 'L' : 'M') + P(x) + ' ' + P(y)).join('');
  const [lx, ly] = pts[pts.length - 1];
  const ch = prev ? Math.round((sum - prev) / prev * 100) : sum ? 100 : 0;
  const lbl = d => { const dd = parseD(d); return dd.getDate() + '.' + pad(dd.getMonth() + 1); };
  return _t`<svg class="oak growth" id="oak" viewBox="0 -6 400 266" preserveAspectRatio="xMidYMax meet" role="button" aria-label="Графік росту: виконано ${sum} справ за 14 днів">
    <defs><linearGradient id="grA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--leaf)" stop-opacity=".22"/><stop offset="1" stop-color="var(--leaf)" stop-opacity="0"/></linearGradient></defs>
    <text x="${x0}" y="22" font-size="12" font-weight="600" fill="var(--mute)" letter-spacing=".06em">ВИКОНАНО ЗА 14 ДНІВ</text>
    <text x="${x0}" y="52" font-family="var(--serif)" font-size="30" font-weight="700" fill="var(--ink)">${sum}</text>
    <text x="${x0 + 18 + String(sum).length * 18}" y="50" font-size="13" font-weight="700" fill="${ch >= 0 ? 'var(--ok)' : 'var(--acc)'}">${ch >= 0 ? '▲' : '▼'} ${Math.abs(ch)}%<tspan fill="var(--mute)" font-weight="500"> до попередніх 14</tspan></text>
    ${grid}${bars}
    <path d="${line}L${P(lx)} ${base}L${P(pts[0][0])} ${base}Z" fill="url(#grA)"/>
    <path class="gr-l" d="${line}" fill="none" stroke="var(--leaf)" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>
    <circle cx="${P(lx)}" cy="${P(ly)}" r="4.5" fill="var(--card)" stroke="var(--leaf)" stroke-width="2.4"/>
    <text x="${x0}" y="${base + 18}" font-size="11" fill="var(--mute)">${lbl(days[0])}</text><text x="${x1}" y="${base + 18}" font-size="11" fill="var(--mute)" text-anchor="end">сьогодні</text>
    <g id="falls"></g></svg>`;
}
TREES.splice(2, 0,
  { k: 'neural', n: _t('Нейромережа'), h: _t('світляна мережа: вузли загоряються від зроблених справ, імпульси біжать до верхівок'), plain: true, draw: () => neuralSvg(), geo: () => ({ x0: 0, x1: 400, gy: 244, tx: 200, fork: [200, 170], sky: 10, k: 1 }),
    icon: `<rect width="60" height="60" rx="8" fill="#0c1322"/><path d="M30 52V36l-10-8v-8M30 36l10-8V18M20 28l-8-4M40 28l8-6" stroke="#00e5ff" stroke-width="2" fill="none"/><g fill="#ff3ddb"><circle cx="20" cy="18" r="3"/><circle cx="40" cy="16" r="3"/><circle cx="12" cy="24" r="2.4"/><circle cx="48" cy="22" r="2.4"/></g><circle cx="30" cy="36" r="3.2" fill="#39ff9c"/>` },
  { k: 'growth', n: _t('Графік росту'), h: _t('стовпчики виконаних справ за 14 днів і лінія наростаючого підсумку'), plain: true, draw: () => growthSvg(), geo: () => ({ x0: 0, x1: 400, gy: 232, tx: 200, fork: [200, 170], sky: 10, k: 1 }),
    icon: `<rect width="60" height="60" rx="8" fill="#fff" stroke="#e0e4eb"/><g fill="#1e3a5f"><rect x="10" y="38" width="7" height="12" rx="1.5" opacity=".3"/><rect x="21" y="32" width="7" height="18" rx="1.5" opacity=".3"/><rect x="32" y="26" width="7" height="24" rx="1.5" opacity=".3"/><rect x="43" y="16" width="7" height="34" rx="1.5"/></g><path d="M12 34L24 28L36 22L48 11" stroke="#2e7d5b" stroke-width="2.4" fill="none" stroke-linecap="round"/>` });

boot();
}
