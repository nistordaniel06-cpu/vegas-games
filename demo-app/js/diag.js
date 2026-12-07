// Temporary on-device diagnostic for visual jitter. Turn on by opening the site with ?diag=1 (stays on
// until ?diag=0). It shows the build and viewport, follows the landmarks every frame (logo, reel frame,
// Spin, gamble card), and keeps a log of what moved or changed: position/size changes, animations and
// transitions that start, image loads, viewport resizes. "Copy" puts the log on the clipboard to send.
import { BUILD } from './build.js';
const on = (() => { try { const q = new URLSearchParams(location.search); if (q.has('diag')) localStorage.setItem('vg-diag', q.get('diag') === '1' ? '1' : '0'); return localStorage.getItem('vg-diag') === '1'; } catch { return false; } })();
if (on) start();
function start() {
  const t0 = performance.now(), log = [], MAX = 4000;
  const add = (kind, what, extra = {}) => { log.push({ t: Math.round(performance.now() - t0), kind, what, ...extra }); if (log.length > MAX) log.splice(0, log.length - MAX); };
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const box = document.createElement('div'); box.className = 'vgdiag';
  box.innerHTML = `<b>DIAG ${BUILD}</b> <span data-d-env></span><br><span data-d-live></span><br><button type="button" data-d-copy>Copy</button> <button type="button" data-d-mark>Mark</button> <button type="button" data-d-off>Off</button>`;
  document.addEventListener('DOMContentLoaded', () => document.body.append(box)); if (document.body) document.body.append(box);
  const env = () => `${standalone ? 'home-screen app' : 'browser'} · ${innerWidth}×${innerHeight} · vv ${Math.round(visualViewport?.height || 0)} · dpr ${devicePixelRatio}`;
  const L = { logo: '.g-logo img, .gl-logo, .boot img', frame: '.machine', spin: '[data-spin]', card: '.gcard' };
  const last = {}; let frames = 0, fpsT = performance.now(), fps = 0;
  const desc = e => (e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : e.tagName.toLowerCase());
  (function tick() {
    frames++; const now = performance.now(); if (now - fpsT > 1000) { fps = frames; frames = 0; fpsT = now; }
    const live = [];
    for (const [k, sel] of Object.entries(L)) {
      const e = [...document.querySelectorAll(sel)].find(x => x.offsetParent || x.getClientRects().length); if (!e) { last[k] = null; continue; }
      const r = e.getBoundingClientRect(), v = [r.left + r.width / 2, r.top + r.height / 2, r.width, r.height].map(n => Math.round(n * 10) / 10);
      const p = last[k]; if (p && v.some((n, i) => Math.abs(n - p[i]) >= .5)) add('move', k, { from: p, to: v });
      last[k] = v; live.push(`${k} ${v[0]},${v[1]} ${v[2]}×${v[3]}`);
    }
    box.querySelector('[data-d-env]').textContent = env() + ' · ' + fps + ' fps';
    box.querySelector('[data-d-live]').textContent = live.join(' | ');
    requestAnimationFrame(tick);
  })();
  addEventListener('animationstart', e => add('anim', e.animationName, { on: desc(e.target) }), true);
  addEventListener('transitionstart', e => add('trans', e.propertyName, { on: desc(e.target) }), true);
  addEventListener('load', e => { if (e.target.tagName === 'IMG') add('img', e.target.getAttribute('src')); }, true);
  addEventListener('resize', () => add('resize', env()));
  visualViewport?.addEventListener('resize', () => add('vv', env()));
  document.fonts?.addEventListener?.('loadingdone', () => add('font', 'loaded'));
  addEventListener('hashchange', () => add('route', location.hash));
  new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1 && /gamble|gload|bigwin2|modal/.test(n.className || '')) add('open', desc(n)); }))).observe(document.documentElement, { childList: true, subtree: true });
  box.addEventListener('click', async e => {
    if (e.target.closest('[data-d-mark]')) { add('mark', 'user'); e.target.textContent = 'Marked'; setTimeout(() => e.target.textContent = 'Mark', 700); }
    if (e.target.closest('[data-d-off]')) { localStorage.setItem('vg-diag', '0'); location.reload(); }
    if (e.target.closest('[data-d-copy]')) {
      const txt = JSON.stringify({ build: BUILD, env: env(), ua: navigator.userAgent, log }, null, 0);
      try { await navigator.clipboard.writeText(txt); e.target.textContent = 'Copied'; } catch { if (navigator.share) navigator.share({ title: 'Vegas Games diagnostic', text: txt }).catch(() => {}); }
      setTimeout(() => e.target.textContent = 'Copy', 1200);
    }
  });
  window.__vgDiag = { log, add };
}
