// r37.24 "Do you like this game?": thumbs up or down, kept in the account. Likes lead the recommendations, disliked games are left out of them.
import * as st from './store.js';
import { toast } from './ui.js';
const T = '<path d="M7 11v9H4a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1h3zm0 0 4-8c1.700 0 2.600 1.200 2.300 2.800L12.700 9H19a2 2 0 0 1 2 2.300l-1.200 7A2 2 0 0 1 17.800 20H7"/>', svg = d => `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"${d ? ' style="transform:rotate(180deg)"' : ''}>${T}</svg>`;
export const likeOf = id => st.me()?.likes?.[id] || 0;
export const likeRow = id => st.me() ? `<div class="likes" data-like="${id}"><span>Do you like this game?</span><button type="button" data-v="1" aria-pressed="${likeOf(id) === 1}" aria-label="I like it">${svg()}</button><button type="button" data-v="-1" aria-pressed="${likeOf(id) === -1}" aria-label="I do not like it">${svg(1)}</button></div>` : '';
export function likeWire(root) {
  root.querySelectorAll('[data-like]').forEach(box => { box.onclick = async e => { const b = e.target.closest('[data-v]'); if (!b || box.dataset.busy) return; e.stopPropagation(); const id = box.dataset.like, v = likeOf(id) === +b.dataset.v ? 0 : +b.dataset.v; box.dataset.busy = 1; try { await st.api('like', { id, v }); box.querySelectorAll('[data-v]').forEach(x => x.setAttribute('aria-pressed', String(+x.dataset.v === v))); toast(v ? 'Thank you. Your recommendations will follow it.' : 'Removed.'); } catch (x) { toast(x.message, 'red'); } finally { delete box.dataset.busy; } }; });
}
