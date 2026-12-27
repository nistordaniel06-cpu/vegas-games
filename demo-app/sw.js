// Vegas Games service worker: installable app, offline shell, push notifications.
const CACHE = 'vg-shell-v76', IMG = 'vg-img-v44';   // r36.65: centred promotions card, event cards
const SHELL = ['/', '/index.html', '/css/app.css', '/img/logo-sm.webp', '/img/icon-192.png', '/manifest.webmanifest'];
// Everything the lobby needs to start, so the app opens offline even if the person only visited once (the first visit's own downloads do not pass through the worker).
// tests/perf9.mjs checks that this list covers every module app.js imports.
const LOBBY = ["/js/legal.js", "/js/instant-cards.js", "/js/news.js", "/js/newspics.js", "/js/lite.js", "/js/errors.js", "/js/maint.js", "/js/applock.js", "/js/entry.js", "/js/album.js", "/js/a11y.js", "/js/app.js", "/js/badges.js", "/js/build.js", "/js/cal.js", "/js/collections.js", "/js/search.js", "/js/dailytour.js", "/js/data.js", "/js/diag.js", "/js/engine5/assets.js", "/js/engine5/audio/audio-manager.js", "/js/engine5/audio/lobby.js", "/js/engine5/audio/slot-themes.js", "/js/engine5/audio/synth.js", "/js/engine5/audio/themes.js", "/js/fxdiag.js", "/js/i18n.js", "/js/icons.js", "/js/levels.js", "/js/pwa.js", "/js/reco.js", "/js/registry.js", "/js/rg.js", "/js/rounds.js", "/js/sound.js", "/js/store.js", "/js/tables/tt.js", "/js/ui.js", "/js/uisize.js", "/js/v2/meta.js", "/js/welcome.js"].concat(['/css/tables.css', '/css/tables2.css', '/assets/slots/manifest.json', '/assets/games/manifest.json']);
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(async c => { await c.addAll(SHELL).catch(() => {}); await Promise.allSettled(LOBBY.map(u => c.add(u))); }).catch(() => {}));   // one missing file never blocks the rest
  self.skipWaiting();
});
// The page reports the pictures and files it has loaded; they are stored so the lobby also looks complete offline.
self.addEventListener('message', e => {
  if (e.data?.type !== 'warm' || !Array.isArray(e.data.urls)) return;
  e.waitUntil(Promise.allSettled(e.data.urls.slice(0, 200).map(async raw => {
    const u = new URL(raw, location.origin); if (u.origin !== location.origin || u.pathname.startsWith('/api/')) return;
    const img = /^\/(assets|img)\/.*\.(webp|png|jpg)$/.test(u.pathname), cache = await caches.open(img ? IMG : CACHE);
    if (await cache.match(u.pathname + u.search)) return;
    const r = await fetch(u.pathname + u.search); if (r.ok) await cache.put(u.pathname + u.search, r);
  })));
});
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== IMG).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
// network first (always fresh code); the cached shell is only used offline. API calls are never cached.
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return;
  // game art (symbols, frames, backgrounds): shown from the phone's cache at once, refreshed in the background
  if (/^\/(assets|img)\/.*\.(webp|png|jpg)$/.test(u.pathname)) {
    e.respondWith(caches.open(IMG).then(c => c.match(r).then(hit => {
      const net = fetch(r).then(res => { if (res.ok) c.put(r, res.clone()); return res; }).catch(() => hit || Response.error());
      return hit || net;
    })));
    return;
  }
  e.respondWith(fetch(r).then(res => {
    if (res.ok && (r.mode === 'navigate' || SHELL.includes(u.pathname) || /\.(js|css|json|webmanifest)$/.test(u.pathname))) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(r.mode === 'navigate' ? '/' : r, copy)); }
    return res;
  }).catch(() => caches.match(r.mode === 'navigate' ? '/' : r).then(m => m || Response.error())));
});
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data?.text() }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Vegas Games', {
    body: d.body || '', icon: '/img/icon-192.png', badge: '/img/badge-96.png', tag: d.tag || 'vg', renotify: !!d.tag, data: { url: d.url || '/#/' }
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || '/#/', location.origin).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) if (new URL(c.url).origin === location.origin) { c.focus(); return c.navigate ? c.navigate(url) : c.postMessage({ go: url }); }
    return self.clients.openWindow(url);
  }));
});
