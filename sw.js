const CACHE = 'planner-v29';
const FILES = ['./', './app.js', './wisdom.js', './android.js', './manifest.webmanifest', './favicon-64.png', './icon-180.png', './icon-192.png', './icon-512.png', './icon-maskable-512.png', './img/oak-morning.webp', './img/oak-evening.webp', './fonts/cormorant-cyr.woff2', './fonts/cormorant-lat.woff2', './vendor/world.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== 'planner-state').map(k => caches.delete(k)))).then(() => self.clients.claim())); });
// network-first (revalidated) so updates arrive; cache fallback offline
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin || req.url.includes('__state')) return;
  // behind a login gate (Cloudflare Access) an expired session turns file requests into redirects to the login page:
  // pages go to the login, files fall back to the cached copy
  e.respondWith(fetch(req, { cache: 'no-cache' }).then(r => { if (r.ok) { const cp = r.clone(); caches.open(CACHE).then(c => c.put(req, cp)); return r; }
    if (req.mode !== 'navigate' && (r.redirected || r.type === 'opaque' || r.type === 'opaqueredirect')) return caches.match(req, { ignoreSearch: true }).then(c => c || r);
    return r; })
    .catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match('./'))));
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
    if (x.at <= now && now - x.at < 6 * 3600e3 && !shown[key]) { shown[key] = now; await self.registration.showNotification(x.t, { body: x.b || (x.when ? 'о ' + x.when : 'нагадування'), tag: key, icon: 'icon-192.png', data: { url: './#today' } }); }
  }
  if (s.morning && s.mornShown !== today && shown.morning !== today && s.top && s.top.length) {
    const [h, m] = s.morning.split(':'); const mins = d.getHours() * 60 + d.getMinutes();
    if (mins >= +h * 60 + +m && d.getHours() < 12) { shown.morning = today; await self.registration.showNotification('Ранковий сувій', { body: s.top.map((t, i) => (i + 1) + '. ' + t).join('\n'), tag: 'morning', icon: 'icon-192.png', data: { url: './#today' } }); }
  }
  await c.put('./__shown', new Response(JSON.stringify(shown)));
}
self.addEventListener('periodicsync', e => { if (e.tag === 'planner-check') e.waitUntil(check()); });
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => { for (const c of cs) { if ('focus' in c) return c.focus(); } return self.clients.openWindow(e.notification.data && e.notification.data.url || './'); }));
});
