// Installable app + push notifications (wheel ready, bonuses, promotions).
import * as st from './store.js';
import { toast, modal } from './ui.js';

let deferred = null;
export const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
export const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const key = s => { const p = '='.repeat((4 - s.length % 4) % 4), b = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(b, c => c.charCodeAt(0)); };

export function initPWA() {
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; document.dispatchEvent(new Event('vg-app')); });
  addEventListener('appinstalled', () => { deferred = null; toast('Vegas Games is installed.'); document.dispatchEvent(new Event('vg-app')); });
  navigator.serviceWorker?.addEventListener('message', e => { if (e.data?.go) location.href = e.data.go; });
  warmOffline();
}
// Once the lobby has settled, tell the worker which pictures and files it used, so it can show the lobby offline.
function warmOffline() {
  if (!('serviceWorker' in navigator)) return;
  const send = async () => {
    try {
      const reg = await navigator.serviceWorker.ready; const sw = reg.active; if (!sw) return;
      const urls = [...new Set(performance.getEntriesByType('resource').map(e => e.name).filter(u => u.startsWith(location.origin) && !u.includes('/api/')))];
      sw.postMessage({ type: 'warm', urls: urls.map(u => new URL(u).pathname + new URL(u).search) });
    } catch {}
  };
  const idle = () => (window.requestIdleCallback || (f => setTimeout(f, 1)))(send, { timeout: 4000 });
  if (document.readyState === 'complete') setTimeout(idle, 4000); else addEventListener('load', () => setTimeout(idle, 4000), { once: true });
}
export const canInstall = () => !isStandalone() && (!!deferred || isIOS());
export const canInstallAny = () => !isStandalone();   // r36.48: every browser can at least add it to the home screen
export async function install(platform) {   // r36.48: platform 'ios' | 'android' from the Home buttons, else this device
  const ios = platform ? platform === 'ios' : isIOS();
  if (ios && platform === 'ios' && !isIOS()) { modal('Install on iPhone', `<ol class="steps"><li>Open this page in <b>Safari</b> on the iPhone.</li><li>Tap <b>Share</b> (the square with the arrow), then <b>Add to Home Screen</b> and <b>Add</b>.</li><li>Open Vegas Games from the home screen: it runs full screen, like an app.</li></ol>`); return; }
  if (!ios && !deferred) {   // r36.48: Android/desktop browsers that give no install prompt: how to add it by hand
    modal('Install Vegas Games', `<ol class="steps"><li>Open the browser menu (<b>⋮</b> at the top right in Chrome, <b>≡</b> in Samsung Internet).</li><li>Tap <b>Install app</b> or <b>Add to Home screen</b>, then <b>Install</b>.</li><li>Open Vegas Games from your home screen: it runs full screen, like an app.</li></ol>`);
    return;
  }
  if (deferred && !ios) { deferred.prompt(); await deferred.userChoice.catch(() => {}); deferred = null; document.dispatchEvent(new Event('vg-app')); return; }
  modal('Install Vegas Games', `<ol class="steps"><li>Tap <b>Share</b> in Safari (the square with the arrow).</li><li>Choose <b>Add to Home Screen</b>, then <b>Add</b>.</li><li>Open Vegas Games from your home screen and turn on notifications there.</li></ol><p class="muted" style="font-size:13px">On iPhone, notifications work in the installed app (iOS 16.4 or newer).</p>`, null, null, { center: true });
}
// 'on' | 'off' | 'blocked' | 'install-first' | 'unsupported'
export async function pushState() {
  if (!pushSupported()) return isIOS() && !isStandalone() ? 'install-first' : 'unsupported';
  if (Notification.permission === 'denied') return 'blocked';
  if (Notification.permission !== 'granted') return 'off';
  const reg = await navigator.serviceWorker.getRegistration(); return (await reg?.pushManager.getSubscription()) ? 'on' : 'off';
}
export async function enablePush() {
  const s = await pushState();
  if (s === 'install-first') return install();
  if (s === 'unsupported') { toast('This browser does not support notifications.', 'red'); return false; }
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') { toast('Notifications are blocked. Allow them for this site in your browser settings.', 'red'); return false; }
  try {
    const reg = await navigator.serviceWorker.ready, { key: k } = await st.api('pushKey');
    if (!k) { toast('Notifications are not available right now.', 'red'); return false; }
    const sub = (await reg.pushManager.getSubscription()) || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key(k) });
    await st.api('pushSub', { sub: sub.toJSON() });
    toast(st.me() ? 'Notifications are on. We will tell you when your wheel spin is ready.' : 'Notifications are on. Sign in to also get your wheel reminders.');
    document.dispatchEvent(new Event('vg-app')); return true;
  } catch (e) { toast(e.message || 'Could not turn on notifications.', 'red'); return false; }
}
export async function disablePush() {
  const reg = await navigator.serviceWorker.getRegistration(), sub = await reg?.pushManager.getSubscription();
  if (sub) { st.api('pushUnsub', { endpoint: sub.endpoint }).catch(() => {}); await sub.unsubscribe().catch(() => {}); }
  toast('Notifications are off.'); document.dispatchEvent(new Event('vg-app'));
}
// link this device's subscription to the account that just signed in
let linkedFor = null;
export async function relinkPush() {
  const a = st.me(); if (!a || linkedFor === a.username || !pushSupported() || Notification.permission !== 'granted') return;
  linkedFor = a.username;
  const reg = await navigator.serviceWorker.getRegistration(), sub = await reg?.pushManager.getSubscription();
  if (sub) st.api('pushSub', { sub: sub.toJSON() }).catch(() => {});
}
// Card shown on Home and Menu
export function appCard(where = 'home') {
  if (where === 'home' && localStorage.getItem('vg-appcard') === 'hide') return '';
  return `<section class="sec appcard" data-appcard="${where}"><div class="appcard-in"><img src="/img/icon-192.png" alt="" class="appicon"><div class="appcard-t"><b>${where === 'home' ? 'Notifications' : 'Vegas Games app'}</b><span>Get a reminder when your free wheel spin is ready, plus bonuses and promotions.</span></div>${where === 'home' ? '<button class="x" data-appx aria-label="Hide">✕</button>' : ''}</div><div class="appcard-b" data-appbtns></div></section>`;
}
export async function wireAppCard(root) {
  const card = root.querySelector('[data-appcard]'); if (!card) return;
  const paint = async () => {
    const s = await pushState(), b = card.querySelector('[data-appbtns]'); if (!b) return;
    const inst = canInstall() && card.dataset.appcard !== 'home' ? '<button class="btn btn-gold" data-appinst>Install app</button>' : '';   // r36.50: on Home the install bar and the app section already offer it
    const nb = s === 'on' ? '<button class="btn btn-dark" data-appoff>Notifications on ✓</button>'
      : s === 'blocked' ? '<button class="btn btn-dark" disabled>Notifications blocked</button>'
      : s === 'unsupported' ? '' : `<button class="btn ${inst ? 'btn-dark' : 'btn-gold'}" data-appon>${s === 'install-first' ? 'Install to get notifications' : 'Turn on notifications'}</button>`;
    b.innerHTML = inst + (s === 'install-first' && inst ? '' : nb);
    if (!b.innerHTML && card.dataset.appcard === 'home') card.remove();
  };
  card.addEventListener('click', e => {
    if (e.target.closest('[data-appinst]')) install();
    else if (e.target.closest('[data-appon]')) enablePush();
    else if (e.target.closest('[data-appoff]')) disablePush();
    else if (e.target.closest('[data-appx]')) { localStorage.setItem('vg-appcard', 'hide'); card.remove(); }
  });
  document.addEventListener('vg-app', paint);
  paint();
}
