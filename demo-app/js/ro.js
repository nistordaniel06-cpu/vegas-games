// r37.14 Romanian everywhere. The pages write some texts straight in English; when the player chose Romanian this swaps every known text
// (js/ro-texts.js) as it appears. Loaded only for Romanian, so nobody else pays for it. Unknown texts and names stay as they are.
import { TX, RX } from './ro-texts.js';
const M = new Map(TX.split('\n').filter(l => l.includes('|')).map(l => { const i = l.indexOf('|'); return [l.slice(0, i), l.slice(i + 1)]; })), miss = new Set(), OUT = new Set(M.values());
export function ro(s) {
  const k = s.replace(/\s+/g, ' ').trim(); if (k.length < 2 || miss.has(k) || !/[A-Za-z]{2}/.test(k)) return null; const v = M.get(k); if (v !== undefined) return v === k ? null : v; if (OUT.has(k)) return null;
  for (const [r, f] of RX) { const m = r.exec(k); if (m) return f(m); } if (miss.size > 4000) miss.clear(); miss.add(k); return null;
}
const SKIP = 'SCRIPT,STYLE,TEXTAREA,[data-noro],[data-reels],.cm.me .cb,.cm.agent .cb,.lb-chatl,.lb-name,.who';
const was = new WeakMap();   // what a text was before, so another language can be chosen again
const text = n => { const v = n.nodeValue; if (!v || v.length > 700) return; const e = n.parentElement; if (!e || e.closest(SKIP) || (/^\s*Wheel\s*$/i.test(v) && /^\s*Champion/i.test(e.parentElement?.textContent)) || (/^\s*Instant\s*$/.test(v) && !n.nextElementSibling)) return; const r = ro(v); if (r !== null) { const o = v.match(/^\s*/)[0] + r + v.match(/\s*$/)[0]; was.set(n, [v, o]); n.nodeValue = o; } };
const attrs = e => { for (const a of ['placeholder', 'aria-label', 'title', 'alt']) { const v = e.getAttribute?.(a); if (v) { const r = ro(v); if (r !== null) { was.set(e, { ...was.get(e), [a]: [v, r] }); e.setAttribute(a, r); } } } };
function walk(root) { if (root.nodeType === 3) return text(root); if (root.nodeType !== 1 || root.matches(SKIP)) return; attrs(root); const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, { acceptNode: n => n.nodeType === 1 && n.matches(SKIP) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT }); let n; while ((n = w.nextNode())) n.nodeType === 3 ? text(n) : attrs(n); }
let ob = null;
export function startRo() { if (ob) return; walk(document.body); ob = new MutationObserver(L => { for (const m of L) if (m.type === 'characterData') text(m.target); else m.addedNodes.forEach(walk); }); ob.observe(document.body, { childList: true, subtree: true, characterData: true }); }
export function stopRo() {
  if (!ob) return; ob.disconnect(); ob = null;
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT); let n;
  while ((n = w.nextNode())) { const o = was.get(n); if (!o) continue; if (n.nodeType === 3) { if (n.nodeValue === o[1]) n.nodeValue = o[0]; } else for (const a in o) if (n.getAttribute(a) === o[a][1]) n.setAttribute(a, o[a][0]); }
}
