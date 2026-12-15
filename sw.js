const CACHE = 'planner-v34';
// long-lived caches survive version bumps: runtime copies of big vendor files (OCR, Claude SDK) and the app state
// bump VENDOR only when files in vendor/ocr or vendor/anthropic.min.js change
const VENDOR = 'planner-vendor-1';
const KEEP = [CACHE, 'planner-state', VENDOR];
const FILES = ['./', './app.js', './wisdom.js', './android.js', './i18n/i18n.js', './i18n/ru.js', './i18n/en.js', './i18n/de.js', './manifest.webmanifest', './favicon-64.png', './icon-180.png', './icon-192.png', './icon-512.png', './icon-maskable-512.png', './img/oak-morning.webp', './img/oak-evening.webp', './fonts/cormorant-cyr.woff2', './fonts/cormorant-lat.woff2', './fonts/tektur-cyr.woff2', './fonts/tektur-lat.woff2', './fonts/manrope-cyr.woff2', './fonts/manrope-lat.woff2', './vendor/world.js'];
// cache:'reload' so a new version is stored fresh, not from the browser's HTTP cache
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => !KEEP.includes(k)).map(k => caches.delete(k)))).then(() => self.clients.claim())); });

/* Network-first so updates arrive, but the app must start without internet:
   - no network at all → the fetch fails at once → cached copy;
   - weak signal / Wi-Fi without internet (the fetch just hangs) → after a short wait the cached copy is served,
     and for the next 30 s everything goes straight to the cache;
   - server error or a foreign page (captive Wi-Fi portal) → cached copy; such pages are never stored.
   Behind a login gate (Cloudflare Access) an expired session turns requests into redirects to the login page:
   an online app launch goes to the login (so it can be renewed), file requests fall back to the cached copy. */
const WAIT_PAGE = 3500, WAIT_FILE = 5000, SLOW_MS = 30000;
let slowUntil = 0;
const vendorReq = u => /\/vendor\/(ocr\/|anthropic)/.test(u.pathname);
const good = r => r && r.ok && r.type === 'basic' && !r.redirected;
function store(req, r, name) { const cp = r.clone(); caches.open(name).then(c => c.put(req, cp)).catch(() => {}); }
function fromCache(req, nav) {
  return caches.match(req, { ignoreSearch: true }).then(r => r || (nav ? caches.match('./') : undefined));
}
function timeout(ms) { return new Promise(res => setTimeout(res, ms, 'timeout')); }
async function handle(req, nav) {
  const u = new URL(req.url);
  // OCR/SDK files: large and versioned by name → cache-first, kept across updates, so photo→tasks also works offline
  if (vendorReq(u)) {
    const c = await caches.match(req, { ignoreSearch: true });
    if (c) return c;
    const r = await fetch(req);
    if (good(r)) store(req, r, VENDOR);
    return r;
  }
  const net = fetch(req, { cache: 'no-cache' }).then(r => { if (good(r)) store(req, r, CACHE); return r; });
  net.catch(() => {});
  if (Date.now() < slowUntil) { const c = await fromCache(req, nav); if (c) return c; }
  let r;
  try { r = await Promise.race([net, timeout(nav ? WAIT_PAGE : WAIT_FILE)]); }
  catch (err) { const c = await fromCache(req, nav); if (c) return c; throw err; }
  if (r === 'timeout') {
    slowUntil = Date.now() + SLOW_MS;
    const c = await fromCache(req, nav);
    return c || net;
  }
  if (good(r)) return r;
  // a redirect on an app launch = login page (or a Wi-Fi portal): let the browser follow it
  if (nav && (r.type === 'opaqueredirect' || (r.status >= 300 && r.status < 400))) return r;
  // 5xx, a foreign page, a redirected file → the cached copy if there is one
  const c = await fromCache(req, nav);
  return c || r;
}
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin || req.url.includes('__state') || req.url.includes('__shown')) return;
  e.respondWith(handle(req, req.mode === 'navigate'));
});
// background check (Chrome on Android, installed app): reminders + morning scroll
async function check() {
  const c = await caches.open('planner-state');
  const r = await c.match('./__state'); if (!r) return;
  const s = await r.json();
  const shownR = await c.match('./__shown'); const shown = shownR ? await shownR.json() : {};
  const now = Date.now(); const d = new Date(); const today = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  for (const x of s.rem || []) {
    const key = x.id + '@' + x.at;
    if (x.at <= now && now - x.at < 6 * 3600e3 && !shown[key]) { shown[key] = now; await self.registration.showNotification(x.t, { body: x.b || (x.when ? ((s.tx && s.tx.at) || 'о ') + x.when : ((s.tx && s.tx.rem) || 'нагадування')), tag: key, icon: 'icon-192.png', data: { url: './#today' } }); }
  }
  if (s.morning && s.mornShown !== today && shown.morning !== today && s.top && s.top.length) {
    const [h, m] = s.morning.split(':'); const mins = d.getHours() * 60 + d.getMinutes();
    if (mins >= +h * 60 + +m && d.getHours() < 12) { shown.morning = today; await self.registration.showNotification((s.tx && s.tx.morning) || 'Ранковий сувій', { body: s.top.map((t, i) => (i + 1) + '. ' + t).join('\n'), tag: 'morning', icon: 'icon-192.png', data: { url: './#today' } }); }
  }
  await c.put('./__shown', new Response(JSON.stringify(shown)));
}
self.addEventListener('periodicsync', e => { if (e.tag === 'planner-check') e.waitUntil(check()); });
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => { for (const c of cs) { if ('focus' in c) return c.focus(); } return self.clients.openWindow(e.notification.data && e.notification.data.url || './'); }));
});
