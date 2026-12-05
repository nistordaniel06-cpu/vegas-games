const a = "crx-offline-1", o = '<!doctype html><html lang="ro"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>CrX Casino</title><body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#0B0A0C;color:#f4ede4;font:16px system-ui,sans-serif;text-align:center;padding:24px"><div><p style="font-size:22px;margin:0 0 8px">Ești offline</p><p style="color:#a89f97;margin:0 0 18px">CrX Casino are nevoie de internet. Verifică conexiunea și încearcă din nou.</p><button onclick="location.reload()" style="min-height:48px;padding:0 22px;border-radius:14px;border:0;background:#e0364f;color:#fff;font-weight:700;font-size:16px">Reîncearcă</button></div></body></html>';
self.addEventListener("install", (t) => {
  t.waitUntil(caches.open(a).then((e) => e.put("/__offline", new Response(o, { headers: { "Content-Type": "text/html; charset=utf-8" } }))).then(() => self.skipWaiting()));
}), self.addEventListener("activate", (t) => {
  t.waitUntil(caches.keys().then((e) => Promise.all(e.filter((n) => n !== a).map((n) => caches.delete(n)))).then(() => self.clients.claim()));
}), self.addEventListener("fetch", (t) => {
  t.request.mode === "navigate" && t.respondWith(fetch(t.request).catch(() => caches.match("/__offline")));
}), self.addEventListener("push", (t) => {
  let e = {};
  try {
    e = t.data ? t.data.json() : {};
  } catch {
    e = { body: t.data && t.data.text() };
  }
  t.waitUntil(self.registration.showNotification(e.title || "CrX Casino", { body: e.body || "", icon: "/brand/app-192.png", badge: "/brand/badge.png", tag: e.tag || "crx", renotify: true, data: { url: e.url || "/#/" } }));
}), self.addEventListener("notificationclick", (t) => {
  t.notification.close();
  const e = new URL(t.notification.data?.url || "/#/", self.location.origin).href;
  t.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((n) => {
    for (const i of n) if (new URL(i.url).origin === self.location.origin && "focus" in i) return i.navigate?.(e)?.catch(() => {
    }), i.focus();
    return self.clients.openWindow(e);
  }));
});
