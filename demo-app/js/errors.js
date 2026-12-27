// r36.99: an error on this phone is reported to the admin panel: its text, where in our code it happened, the game, the version
// and the type of phone. Never a password, a code, a message or an amount: the text is cleaned here and again on the server.
// Each different error once per visit, at most eight.
import { BUILD } from './build.js';
import * as st from './store.js';
const sent = new Set(), SKIP = /^Script error|ResizeObserver loop|AbortError|NotAllowedError|No connection\.|Load failed|Failed to fetch|NetworkError|The play\(\) request|Importing a module script failed|error loading dynamically/i;
const trail = []; const here = () => { const [p, id] = location.hash.slice(2).split('?')[0].split('/'); return (p || 'home') + (['game', 'table', 'instant'].includes(p) && id ? ' ' + id : ''); }, step = () => { const h = here(); if (trail[trail.length - 1] !== h) trail.push(h); if (trail.length > 6) trail.shift(); }; addEventListener('hashchange', step); step();   // r37.25: the last pages before it
let phone = ''; try { navigator.userAgentData?.getHighEntropyValues?.(['model']).then(v => { phone = String(v.model || '').slice(0, 40); }).catch(() => {}); } catch {}   // Android tells its model, an iPhone does not
export function report(err, at = '', kind = 'error') {
  try {
    const msg = String(err?.message || err || '').slice(0, 300), name = err?.name && !msg.includes(err.name) ? err.name + ': ' : ''; if (!msg || err instanceof st.ApiError || SKIP.test(name + msg)) return;
    const own = String(err?.stack || '').split('\n').map(l => (l.match(/\/(?:js|assets)\/[\w./-]+:\d+/) || [])[0]).find(Boolean) || String(at).replace(/^https?:\/\/[^/]+/, ''); if (!own) return;   // an extension of the browser, not our code
    const key = msg + own; if (sent.has(key) || sent.size >= 8) return; sent.add(key);
    const [page, id] = location.hash.slice(2).split('?')[0].split('/'); st.api('err', { msg: name + msg, at: own, build: BUILD, page: page || 'home', game: ['game', 'table', 'instant'].includes(page) ? id || '' : '', did: st.deviceId(), kind, phone, steps: trail.join(' > ') }, { timeout: 8000 }).catch(() => {});
  } catch {}
}
addEventListener('error', e => { if (e.error || e.message) report(e.error || e.message, `${e.filename || ''}:${e.lineno || 0}`); });
addEventListener('unhandledrejection', e => report(e.reason));
// r37.25: a picture, a style or a code file that is really missing on the server (asked for a second time, so a weak connection does not count)
addEventListener('error', e => { const u = e.target?.src || e.target?.href; if (!u || e.target === window || !String(u).startsWith(location.origin + '/')) return; const path = new URL(u).pathname; setTimeout(() => { if (navigator.onLine) fetch(path, { method: 'HEAD', cache: 'no-store' }).then(r => { if (r.status === 404 || r.status === 410) report('Missing file: ' + path.split('/').pop(), path, 'file'); }).catch(() => {}); }, 2000); }, true);
// the screen did not answer for more than 2.5 seconds while the player was looking at it (Android and computers; iPhones do not measure it)
try { let first = performance.now() + 6000; new PerformanceObserver(l => { for (const x of l.getEntries()) if (x.duration > 2500 && x.startTime > first && !document.hidden) { first = x.startTime + 60000; report(`The screen froze for ${Math.round(x.duration / 1000)} seconds`, '/' + here(), 'freeze'); } }).observe({ type: 'longtask' }); } catch {}
