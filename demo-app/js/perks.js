// r37.14 Level and birthday rewards on the VIP page (server: api/_perks.js). Shown only when the owner has turned them on.
import * as st from './store.js';
import { esc, toast, confetti } from './ui.js';
import { lang } from './i18n.js';
const t = (en, ro) => lang() === 'ro' ? ro : en;
export async function perksCard(box) {
  if (!box) return; let P; try { P = await st.api('perks'); } catch { return; }
  const row = (id, name, sub, x) => `<div class="pk-r"><span><b>${esc(name)}</b><small>${esc(sub)}</small></span>${x.state === 'ready' ? `<button class="btn btn-gold btn-sm" data-pk="${id}">${t('Collect', 'Încasează')} ${st.fmt(x.amount)}</button>` : `<i class="${x.state === 'paid' ? 'ok' : ''}">${x.state === 'paid' ? t('Collected', 'Încasat') + ' ✓' : st.fmt(x.amount) + ' Bonus'}</i>`}</div>`;
  const BD = { nodob: t('Add your date of birth in My Account.', 'Adaugă data nașterii în Contul meu.'), young: t('For accounts older than 30 days.', 'Pentru conturi mai vechi de 30 de zile.'), wait: t('Come back on your birthday; you have 7 days.', 'Revino de ziua ta; ai 7 zile la dispoziție.'), ready: t('Happy birthday!', 'La mulți ani!'), paid: t('See you next year.', 'Ne vedem la anul.') };
  const paint = () => { if (!box.isConnected) return; box.innerHTML = P.levels.length || P.bd ? `<div class="card pk-c"><h2>${t('Your rewards', 'Recompensele tale')}</h2>${P.levels.map(l => row(l.id, l.name, `${l.at.toLocaleString(lang() === 'ro' ? 'ro-RO' : 'en-GB')} ${t('VIP points', 'puncte VIP')}`, l)).join('')}${P.bd ? row('birthday', t('Birthday', 'Ziua ta de naștere'), BD[P.bd.state], P.bd) : ''}</div>` : ''; };
  paint(); box.onclick = async e => { const b = e.target.closest('[data-pk]'); if (!b) return; b.disabled = true; try { P = await st.api('perkClaim', { id: b.dataset.pk }); confetti(); toast(`+${st.fmt(P.amount)} Bonus`); paint(); } catch (x) { toast(x.message, 'red'); b.disabled = false; } };
}
