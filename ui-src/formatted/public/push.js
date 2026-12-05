let e = null, o = null;
const u = (t, a = document) => a.querySelector(t), b = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true, f = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1, d = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
let h = null;
function P(t) {
  e = t, "serviceWorker" in navigator && navigator.serviceWorker.register("/sw.js").then((a) => {
    h = a, c();
  }).catch(() => {
  }), addEventListener("beforeinstallprompt", (a) => {
    a.preventDefault(), o = a, c();
  }), addEventListener("appinstalled", () => {
    o = null, e.toast("Aplicația CrX a fost instalată."), c();
  });
}
const v = (t) => {
  const a = "=".repeat((4 - t.length % 4) % 4), n = atob((t + a).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(n, (i) => i.charCodeAt(0));
};
async function g() {
  return d() ? (h || await navigator.serviceWorker.ready).pushManager.getSubscription() : null;
}
async function w() {
  const t = e.state().vapid;
  if (!d() || !t) throw Error(f() && !b() ? "Pe iPhone, instalează mai întâi aplicația pe ecran, apoi activează notificările din ea." : "Browserul acesta nu suportă notificări.");
  const a = await Notification.requestPermission();
  if (a !== "granted") throw Error(a === "denied" ? "Notificările sunt blocate. Permite-le din setările browserului pentru CrX Casino." : "Nu ai permis notificările.");
  const n = h || await navigator.serviceWorker.ready;
  let i = await n.pushManager.getSubscription();
  i || (i = await n.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: v(t) })), await e.api({ action: "pushSubscribe", sub: i.toJSON() });
}
async function y() {
  const t = await g();
  t && (await e.api({ action: "pushUnsubscribe", endpoint: t.endpoint }).catch(() => {
  }), await t.unsubscribe().catch(() => {
  }));
}
async function N(t) {
  if (!e?.state().user || !e.state().vapid || !d() || Notification.permission === "denied" || await g().catch(() => null)) return;
  const a = document.createElement("button");
  a.type = "button", a.className = "btn outline wide", a.textContent = "Anunță-mă mâine când e gata", a.onclick = async () => {
    a.disabled = true;
    try {
      await w(), a.textContent = "Gata, te anunțăm mâine", e.toast("Notificările sunt active.");
    } catch (n) {
      a.disabled = false, e.toast(n.message);
    }
  }, t.after(a);
}
async function c() {
  const t = u("#appCard");
  if (!t || !e?.state().user) return;
  const a = await g().catch(() => null), n = !!a && Notification.permission === "granted";
  let i;
  b() ? i = '<p class="appLine ok">✓ Aplicația este instalată pe acest dispozitiv.</p>' : o ? i = '<button type="button" class="btn gold wide" data-app-install>Instalează aplicația CrX</button>' : f() ? i = '<p class="appLine">Pe iPhone: apasă <b>Partajează</b> <span aria-hidden="true">⎙</span> în Safari, apoi <b>Adaugă pe ecranul principal</b>.</p>' : i = '<p class="appLine">Din meniul browserului <span aria-hidden="true">⋮</span> alege <b>Instalează aplicația</b> sau <b>Adaugă pe ecranul de pornire</b>.</p>';
  let r;
  e.state().vapid ? d() ? Notification.permission === "denied" ? r = '<p class="appLine">Notificările sunt blocate pentru CrX. Permite-le din setările browserului sau ale telefonului.</p>' : r = '<div class="switchRow"><span id="pushLabel">Anunță-mă când bonusul zilnic e gata</span><button type="button" role="switch" class="switch" data-push-toggle aria-checked="' + n + '" aria-labelledby="pushLabel"><span></span></button></div>' + (n ? '<button type="button" class="btn ghost small" data-push-test>Trimite o notificare de test</button>' : "") : r = '<p class="appLine">' + (f() && !b() ? "Pe iPhone, notificările merg după ce instalezi aplicația pe ecran și o deschizi de acolo." : "Browserul acesta nu suportă notificări.") + "</p>" : r = '<p class="appLine">Notificările vor fi disponibile în curând.</p>', t.innerHTML = '<section class="panel appCard" aria-labelledby="appTitle"><h2 class="panelTitle" id="appTitle">Aplicație și notificări</h2>' + i + r + "</section>";
  const m = u("[data-app-install]", t);
  m && (m.onclick = async () => {
    const s = o;
    s && (o = null, s.prompt(), await s.userChoice.catch(() => {
    }), c());
  });
  const l = u("[data-push-toggle]", t);
  l && (l.onclick = async () => {
    l.disabled = true;
    try {
      l.getAttribute("aria-checked") === "true" ? (await y(), e.toast("Notificările au fost oprite.")) : (await w(), e.toast("Notificările sunt active. Te anunțăm când bonusul e gata."));
    } catch (s) {
      e.toast(s.message);
    }
    await c();
  });
  const p = u("[data-push-test]", t);
  p && (p.onclick = async () => {
    p.disabled = true;
    try {
      await e.api({ action: "pushTest" }), e.toast("Notificare trimisă. Ar trebui să apară în câteva secunde.");
    } catch (s) {
      e.toast(s.message);
    } finally {
      p.disabled = false;
    }
  });
}
export { N as bonusOffer, w as enablePush, P as initPush, c as refresh };
