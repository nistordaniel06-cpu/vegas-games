// r37.25 A picture for support: chosen or taken on the phone, made small here (at most 1280 px, about 300 KB) and drawn again,
// so the place, the time and the camera written in the file never leave the phone.
import * as st from './store.js';
import { esc, toast } from './ui.js';
const cache = new Map(), asked = new Set();
export function css() { if (document.getElementById('cpcss')) return; const l = document.createElement('link'); l.id = 'cpcss'; l.rel = 'stylesheet'; l.href = '/css/chatpic.css'; document.head.append(l); }
export async function shrink(file) {
  if (!/^image\//.test(file.type || 'image/')) throw new Error('Choose a picture.');
  const url = URL.createObjectURL(file), im = new Image();
  try { im.src = url; await im.decode(); } catch { throw new Error('This picture can\'t be opened. Try a screenshot.'); } finally { setTimeout(() => URL.revokeObjectURL(url), 5000); }
  const c = document.createElement('canvas'), x = c.getContext('2d');
  for (const [side, q] of [[1280, .8], [1280, .62], [1000, .6], [800, .5]]) {
    const k = Math.min(1, side / Math.max(im.naturalWidth, im.naturalHeight)); c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k));
    x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height); const s = c.toDataURL('image/jpeg', q); if (s.length < 420e3) return s;
  }
  throw new Error('This picture is too big or not a photo.');
}
/** the picture inside a message */
export const html = m => m.pic || m.src ? `<button type="button" class="cp-b" data-cp="${esc(m.pic || '')}" aria-label="Open the picture">${m.src || cache.get(m.pic) ? `<img src="${m.src || cache.get(m.pic)}" alt="Picture sent to support">` : '<span class="cp-w" aria-hidden="true"></span>'}</button>` : m.gone ? '<i class="cp-g">Picture no longer kept</i>' : '';
/** asks for the pictures that are not here yet; done() paints them */
export function fill(msgs, args, done) {
  for (const m of msgs) if (m.pic && !cache.has(m.pic) && !asked.has(m.pic)) { asked.add(m.pic); st.api('chat', { ...args, step: 'pic', pic: m.pic }, { timeout: 20000 }).then(j => { cache.set(m.pic, j.src); done(); }).catch(() => setTimeout(() => asked.delete(m.pic), 8000)); }
}
export function open(src) {
  if (!src) return; const w = document.createElement('div'); w.className = 'cp-full'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-label', 'Picture'); w.innerHTML = '<img alt="Picture sent to support"><button type="button" aria-label="Close">✕</button>'; w.querySelector('img').src = src;
  const back = document.activeElement, off = () => { w.remove(); removeEventListener('keydown', key, true); back?.focus?.(); }, key = e => { if (e.key === 'Escape') { e.stopPropagation(); off(); } }; w.onclick = off; addEventListener('keydown', key, true); document.body.append(w); w.querySelector('button').focus();
}
/** the camera button and the small preview above the text box; get() gives the chosen picture and forgets it */
export function picker(form, onChange) {
  css(); let src = null; const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.hidden = true;
  const b = document.createElement('button'); b.type = 'button'; b.className = 'cp-add'; b.setAttribute('aria-label', 'Add a picture'); b.innerHTML = '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 7h3l2-3h6l2 3h3v13H4z"/><circle cx="12" cy="13" r="3.6"/></svg>';
  const pv = document.createElement('div'); pv.className = 'cp-pv'; pv.hidden = true; form.prepend(b); form.append(inp); form.before(pv);
  const set = s => { src = s; pv.hidden = !s; pv.innerHTML = s ? '<img alt="The picture to send"><span>Tap Send to send this picture.</span><button type="button" aria-label="Remove the picture">✕</button>' : ''; if (s) { pv.querySelector('img').src = s; pv.querySelector('button').onclick = () => set(null); } onChange?.(!!s); };
  b.onclick = () => inp.click(); inp.onchange = async () => { const f = inp.files?.[0]; inp.value = ''; if (!f) return; b.disabled = true; try { set(await shrink(f)); } catch (e) { toast(e.message, 'red'); } b.disabled = false; };
  return { get: () => { const s = src; if (s) set(null); return s; } };
}
