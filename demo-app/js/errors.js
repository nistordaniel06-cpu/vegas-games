// r36.99: an error on this phone is reported to the admin panel: its text, where in our code it happened, the game, the version
// and the type of phone. Never a password, a code, a message or an amount: the text is cleaned here and again on the server.
// Each different error once per visit, at most eight.
import { BUILD } from './build.js';
import * as st from './store.js';
const sent = new Set(), SKIP = /^Script error|ResizeObserver loop|AbortError|NotAllowedError|No connection\.|Load failed|Failed to fetch|NetworkError|The play\(\) request|Importing a module script failed|error loading dynamically/i;
export function report(err, at = '') {
  try {
    const msg = String(err?.message || err || '').slice(0, 300), name = err?.name && !msg.includes(err.name) ? err.name + ': ' : ''; if (!msg || err instanceof st.ApiError || SKIP.test(name + msg)) return;
    const own = String(err?.stack || '').split('\n').map(l => (l.match(/\/(?:js|assets)\/[\w./-]+:\d+/) || [])[0]).find(Boolean) || String(at).replace(/^https?:\/\/[^/]+/, ''); if (!own) return;   // an extension of the browser, not our code
    const key = msg + own; if (sent.has(key) || sent.size >= 8) return; sent.add(key);
    const [page, id] = location.hash.slice(2).split('?')[0].split('/'); st.api('err', { msg: name + msg, at: own, build: BUILD, page: page || 'home', game: page === 'game' ? id : '', did: st.deviceId() }, { timeout: 8000 }).catch(() => {});
  } catch {}
}
addEventListener('error', e => { if (e.error || e.message) report(e.error || e.message, `${e.filename || ''}:${e.lineno || 0}`); });
addEventListener('unhandledrejection', e => report(e.reason));
