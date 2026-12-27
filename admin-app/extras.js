// r37.20 Admin extras, loaded only when used: the cover editor (Games) and the busy hours chart (Reports).
const W = 600, H = 800, MAX = 200 * 1024;
const toBlob = (c, type, q) => new Promise(r => c.toBlob(r, type, q));
/** a picture from the phone → a 3:4 cover: drag to move, slider (or two fingers) to zoom, then save */
export function coverEditor({ id, name, url, own, x: { modal, api, toast, busy, esc, LR, $ }, done }) {
  let im = null, z = 1, px = 0, py = 0, base = 1;
  const close = modal(`${LR('Picture', 'Poza')} · ${name}`, `<div class="cv-ed"><img data-now src="${esc(url)}" alt="${LR('The picture players see now', 'Poza pe care o văd acum jucătorii')}"><canvas hidden width="${W}" height="${H}" data-cv role="img" aria-label="${LR('Preview of the picture', 'Previzualizarea pozei')}"></canvas>
    <p class="muted" data-tip>${LR('This is the picture players see now.', 'Aceasta e poza pe care o văd acum jucătorii.')}</p>
    <label class="cv-z" data-zw hidden>${LR('Zoom', 'Mărește')} <input type="range" min="1" max="4" step="0.01" value="1" data-z></label>
    <label class="btn btn-dark btn-block cv-f">${LR('Choose a picture', 'Alege o poză')}<input type="file" accept="image/jpeg,image/png,image/webp" data-f></label>
    <p class="muted">${LR('Use only pictures that are yours or that you may use. The name of the game is written over your picture by the site.', 'Folosește doar poze ale tale sau pe care ai voie să le folosești. Numele jocului îl scrie site-ul peste poza ta.')}</p>
    <div class="row" style="justify-content:flex-end;gap:8px">${own ? `<button class="btn btn-dark" data-drop>${LR('Back to the original', 'Înapoi la original')}</button>` : ''}<button class="btn btn-gold" data-save disabled>${LR('Save picture', 'Salvează poza')}</button></div></div>`, b => {
    const cv = $('[data-cv]', b), g = cv.getContext('2d'), save = $('[data-save]', b), zi = $('[data-z]', b);
    const draw = () => { if (!im) return; const s = base * z, w = im.width * s, h = im.height * s; px = Math.min(0, Math.max(W - w, px)); py = Math.min(0, Math.max(H - h, py)); g.clearRect(0, 0, W, H); g.imageSmoothingQuality = 'high'; g.drawImage(im, px, py, w, h); };
    const zoom = (v, cx = W / 2, cy = H / 2) => { v = Math.min(4, Math.max(1, v)); px = cx - (cx - px) * v / z; py = cy - (cy - py) * v / z; z = v; zi.value = v; draw(); };
    $('[data-f]', b).onchange = async e => { const f = e.target.files[0]; if (!f) return;
      try { im = await createImageBitmap(f, { imageOrientation: 'from-image' }); } catch { return toast(LR('This file is not a picture I can open. Choose a JPG, PNG or WebP.', 'Fișierul acesta nu se poate deschide ca poză. Alege JPG, PNG sau WebP.'), 'red'); }
      base = Math.max(W / im.width, H / im.height); z = 1; zi.value = 1; px = (W - im.width * base) / 2; py = (H - im.height * base) / 2; draw(); save.disabled = false; $('[data-zw]', b).hidden = false; cv.classList.add('mv'); cv.hidden = false; $('[data-now]', b).hidden = true;   /* the picture of the site is shown as an <img>: drawn in the canvas it would block saving */
     
      $('[data-tip]', b).textContent = LR('Drag the picture to move it. Zoom with the slider or with two fingers.', 'Trage de poză ca s-o muți. Mărești din bară sau cu două degete.'); };
    zi.oninput = () => zoom(+zi.value);
    const P = new Map(), at = e => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height }; };
    cv.onpointerdown = e => { if (!im) return; cv.setPointerCapture(e.pointerId); P.set(e.pointerId, at(e)); };
    cv.onpointermove = e => { const a = P.get(e.pointerId); if (!a) return; const n = at(e), o = [...P].find(([k]) => k !== e.pointerId)?.[1];
      if (o) { const d = (p, q) => Math.hypot(p.x - q.x, p.y - q.y) || 1; zoom(z * d(n, o) / d(a, o), (n.x + o.x) / 2, (n.y + o.y) / 2); } else { px += n.x - a.x; py += n.y - a.y; draw(); } P.set(e.pointerId, n); };
    cv.onpointerup = cv.onpointercancel = e => P.delete(e.pointerId);
    save.onclick = () => busy(save, async () => {
      let bl = null; for (const [ty, q] of [['image/webp', .86], ['image/webp', .72], ['image/jpeg', .86], ['image/jpeg', .72], ['image/jpeg', .55]]) { bl = await toBlob(cv, ty, q); if (bl && bl.type === ty && bl.size <= MAX) break; bl = null; }
      if (!bl) throw new Error(LR('The picture could not be made small enough. Try another one.', 'Poza nu a putut fi micșorată destul. Încearcă alta.'));
      const data = await new Promise((r, x) => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.onerror = x; fr.readAsDataURL(bl); });
      const j = await api('coverSave', { id, data }); toast(LR('Saved. Players see it within a minute.', 'Salvat. Jucătorii o văd într-un minut.')); close(); done(j.covers);
    });
    $('[data-drop]', b)?.addEventListener('click', e => busy(e.currentTarget, async () => { const j = await api('coverDrop', { id }); toast(LR('The original picture is back.', 'Poza originală e la loc.')); close(); done(j.covers); }));
  });
}
/** busy hours: average number of players for every hour of the week (last 28 days, Romanian time), one colour from dark to bright */
export async function hoursCard(box, { api, LR, $, $$, busy }) {
  const D = [LR('Mon', 'Lun'), LR('Tue', 'Mar'), LR('Wed', 'Mie'), LR('Thu', 'Joi'), LR('Fri', 'Vin'), LR('Sat', 'Sâm'), LR('Sun', 'Dum')], F = [LR('Monday', 'luni'), LR('Tuesday', 'marți'), LR('Wednesday', 'miercuri'), LR('Thursday', 'joi'), LR('Friday', 'vineri'), LR('Saturday', 'sâmbătă'), LR('Sunday', 'duminică')];
  const hh = h => String(h).padStart(2, '0'), span = h => `${hh(h)}:00–${hh((h + 1) % 24)}:00`, fmt = v => v.toLocaleString(LR('en-GB', 'ro-RO'), { maximumFractionDigits: 1 });
  const head = `<div class="row"><h2 class="grow">${LR('Busy hours', 'Orele aglomerate')}</h2><button class="btn btn-dark btn-sm" data-hr>${LR('Refresh', 'Actualizează')}</button></div>`;
  const paint = v => {
    const cells = v.grid.flatMap((r, d) => r.map((n, h) => ({ d, h, n, r: v.rounds[d][h] }))), top = [...cells].filter(c => c.n > 0).sort((a, b) => b.n - a.n || b.r - a.r), mx = top[0]?.n || 0;
    const days = v.grid.map((r, d) => ({ d, n: v.rounds[d].reduce((a, b) => a + b, 0) })).sort((a, b) => b.n - a.n);
    if (!mx) { box.innerHTML = head + `<div class="empty">${LR('Nobody has played in the last 28 days.', 'Nu a jucat nimeni în ultimele 28 de zile.')}</div>`; return wire(); }
    box.innerHTML = `${head}<p>${LR(`Busiest: <b>${F[top[0].d]}, ${span(top[0].h)}</b>, about ${fmt(top[0].n)} players in that hour.`, `Cel mai aglomerat: <b>${F[top[0].d]}, ${span(top[0].h)}</b>, cam ${fmt(top[0].n)} jucători în ora aceea.`)} ${LR(`Most rounds are played on ${F[days[0].d]}, the fewest on ${F[days[6].d]}.`, `Cele mai multe runde se joacă ${F[days[0].d]}, cele mai puține ${F[days[6].d]}.`)}</p>
    <p class="hr-sel" data-hs role="status">${LR('Tap a square for its numbers.', 'Apasă pe un pătrat ca să-i vezi cifrele.')}</p>
    <table class="hrs"><thead><tr><th><span class="sr">${LR('Hour', 'Ora')}</span></th>${D.map(d => `<th>${d}</th>`).join('')}</tr></thead><tbody>${Array.from({ length: 24 }, (_, h) => `<tr><th>${hh(h)}</th>${D.map((_, d) => { const n = v.grid[d][h], q = n / mx; return `<td><button type="button" data-c="${d},${h}" style="--q:${n ? Math.max(.12, q).toFixed(3) : 0}" class="${q > .55 ? 'hi' : ''}" aria-label="${F[d]} ${span(h)}: ${fmt(n)}">${n ? fmt(n) : ''}</button></td>`; }).join('')}</tr>`).join('')}</tbody></table>
    <div class="hr-lg" aria-hidden="true"><span>0</span><i></i><span>${fmt(mx)} ${LR('players', 'jucători')}</span></div>
    <p class="muted">${LR(`Average players in each hour, last ${v.days} days, Romanian time. ${v.players} players, ${v.total.toLocaleString('en-GB')} rounds (slots, tables, instant games).`, `Media jucătorilor pe fiecare oră, ultimele ${v.days} zile, ora României. ${v.players} jucători, ${v.total.toLocaleString('ro-RO')} runde (sloturi, mese, jocuri instant).`)}</p>`;
    $$('[data-c]', box).forEach(b => b.onclick = () => { const [d, h] = b.dataset.c.split(',').map(Number); $$('.sel', box).forEach(x => x.classList.remove('sel')); b.classList.add('sel');
      $('[data-hs]', box).innerHTML = `<b>${F[d]}, ${span(h)}</b>: ${LR(`${fmt(v.grid[d][h])} players on average, ${v.rounds[d][h]} rounds in ${v.days} days`, `în medie ${fmt(v.grid[d][h])} jucători, ${v.rounds[d][h]} runde în ${v.days} zile`)}`; });
    wire();
  };
  const wire = () => { $('[data-hr]', box).onclick = e => busy(e.currentTarget, async () => paint(await api('hours', { fresh: true }))); };
  box.innerHTML = head + `<div class="empty">${LR('Loading…', 'Se încarcă…')}</div>`;
  try { paint(await api('hours')); } catch (e) { box.innerHTML = head + `<div class="empty"></div>`; $('.empty', box).textContent = e.message; wire(); }
}
// ---------- r37.21 ----------
/** Risk now: the most the casino could pay in the open round of every live table; asked every 3 seconds while the page is open */
export async function riskPage(box, { api, LR, $, busy, esc, eur, toast, can }) {
  const c = v => eur(v / 100), PH = { bet: LR('betting', 'se pariază'), ins: LR('insurance', 'asigurare'), play: LR('playing', 'în joc'), spin: LR('running', 'în mișcare'), deal: LR('dealing', 'se împart cărți'), bonus: 'bonus', decide: LR('deciding', 'se decide') }; let J = await api('risk'), stop = false;
  const ON = r => !r.on ? '' : r.game === 'roulette' ? LR(`number ${r.on}`, `numărul ${r.on}`) : r.game === 'derby' ? LR(`horses ${r.on.replace('-', ' then ')}`, `caii ${r.on.replace('-', ' apoi ')}`) : r.game === 'baccarat' ? { player: LR('Player', 'Jucător'), banker: LR('Banker', 'Bancher'), tie: LR('Tie', 'Egal') }[r.on] : r.on;
  box.innerHTML = `<div class="card"><h2>${LR('Risk now', 'Risc acum')}</h2><p class="muted">${LR('The most the casino could pay in the round that is open now, whatever comes out. Multipliers drawn after the bets close (struck numbers, lightning cards) are counted once they are known. Poker is not here: the pot belongs to the players.', 'Cel mai mult ce ar putea plăti cazinoul în runda deschisă acum, orice ar ieși. Multiplicatorii trași după închiderea pariurilor (numere lovite, cărți fulger) se pun la socoteală după ce sunt cunoscuți. Pokerul nu apare: potul e al jucătorilor.')}</p>
    <div class="kpis" data-k></div><div data-r></div></div>
    <div class="card" style="margin-top:12px"><h2>${LR('Alert me', 'Anunță-mă')}</h2><p class="muted">${LR('When the casino could lose more than this in one round, you get one alert for that round. The bet is not stopped. 0 = off.', 'Când cazinoul ar putea pierde mai mult de atât într-o rundă, primești o alertă pentru runda aceea. Pariul nu e oprit. 0 = oprit.')}</p>
    <div class="row" style="gap:8px;flex-wrap:wrap"><label>${LR('Limit in EUR', 'Limita în EUR')} <input class="inp" type="number" min="0" step="50" inputmode="numeric" data-l value="${J.limit / 100}" style="width:140px"></label>${can('admin') ? `<button class="btn btn-gold" data-s>${LR('Save', 'Salvează')}</button>` : ''}</div></div>`;
  const paint = () => {
    const L = [...J.rows].sort((a, b) => (b.pay - b.staked) - (a.pay - a.staked) || b.staked - a.staked), act = L.filter(r => r.staked), mx = Math.max(1, ...act.map(r => r.pay));
    $('[data-k]', box).innerHTML = [[LR('Staked now', 'Mizat acum'), c(J.staked)], [LR('Could be paid', 'S-ar putea plăti'), c(J.pay)], [LR('Largest loss, one table', 'Cea mai mare pierdere, o masă'), c(Math.max(0, ...act.map(r => r.pay - r.staked)))]].map(([n, v]) => `<div class="kpi"><small>${n}</small><b class="num">${v}</b></div>`).join('');
    $('[data-r]', box).innerHTML = act.length ? act.map(r => { const loss = r.pay - r.staked, hot = J.limit && loss > J.limit; return `<div class="rk${hot ? ' hot' : ''}"><div class="row"><b class="grow">${esc(r.name)}</b><span class="muted">${PH[r.phase] || ''} · ${r.players} ${r.players === 1 ? LR('player', 'jucător') : LR('players', 'jucători')}</span></div><div class="rk-b"><i style="width:${Math.max(2, r.pay / mx * 100).toFixed(1)}%"></i><u style="width:${Math.max(1, r.staked / mx * 100).toFixed(1)}%"></u></div><div class="row rk-n"><span>${LR('Staked', 'Mizat')} <b>${c(r.staked)}</b></span><span>${LR('At most paid', 'Cel mult plătit')} <b>${c(r.pay)}</b></span><span>${loss > 0 ? `${LR('Casino loses up to', 'Cazinoul pierde cel mult')} <b class="bad">${c(loss)}</b>` : `<b class="ok">${LR('No loss possible', 'Nu poate pierde')}</b>`}${ON(r) && loss > 0 ? ` (${LR('if', 'dacă iese')} ${esc(ON(r))})` : ''}${hot ? ` · <b class="bad">${LR('over your limit', 'peste limita ta')}</b>` : ''}</span></div></div>`; }).join('') : `<div class="empty">${LR('No bets are on the live tables right now.', 'Acum nu e niciun pariu la mesele live.')}</div>`;
  };
  $('[data-s]', box)?.addEventListener('click', e => busy(e.currentTarget, async () => { const r = await api('riskLimit', { limit: +$('[data-l]', box).value || 0 }); J.limit = r.limit; $('[data-l]', box).value = r.limit / 100; toast(r.limit ? LR('Saved. You will be alerted.', 'Salvat. Vei fi anunțat.') : LR('Alerts are off.', 'Alertele sunt oprite.')); paint(); }));
  paint(); const tick = async () => { if (stop || !document.contains(box)) return; if (!document.hidden) try { const l = J.limit; J = await api('risk'); void l; if (document.contains(box)) paint(); } catch {} setTimeout(tick, 3000); }; setTimeout(tick, 3000); return () => { stop = true; };
}
/** the four sample players */
export function viewCard(box, { api, LR, $$, toast, CASINO }) {
  box.innerHTML = `<h2>${LR('See the casino as a player', 'Vezi cazinoul ca jucător')}</h2><p class="muted">${LR('Opens the site with a sample account. Nothing is played, paid or saved, and no real player is opened. The link works for 15 minutes.', 'Deschide site-ul cu un cont de exemplu. Nu se joacă, nu se plătește și nu se salvează nimic, și nu se deschide contul niciunui jucător real. Linkul merge 15 minute.')}</p><div class="vw-g">${[['guest', LR('Visitor', 'Vizitator')], ['new', LR('New player', 'Jucător nou')], ['regular', LR('Regular player', 'Jucător obișnuit')], ['vip', 'VIP']].map(([k, l]) => `<button class="btn btn-dark" data-v="${k}">${l}</button>`).join('')}</div>`;
  $$('[data-v]', box).forEach(b => b.onclick = async () => { const w = window.open('about:blank'); b.disabled = true; try { const j = await api('viewLink', { kind: b.dataset.v }), u = `${CASINO}?viewas=${encodeURIComponent(j.key)}&l=${LR('en', 'ro')}`; if (w) { w.opener = null; w.location.replace(u); } else location.href = u; } catch (e) { w?.close(); toast(e.message, 'red'); } finally { b.disabled = false; } });
}
/** the report as a PDF file */
export function pdfCard(box, { api, LR, $$, busy, toast, range }) {
  const day = (o = 0) => new Date(Date.now() - o * 864e5).toLocaleDateString('sv-SE', { timeZone: 'Europe/Bucharest' }), t = day(), m0 = t.slice(0, 8) + '01', pe = new Date(Date.parse(m0 + 'T12:00:00Z') - 864e5).toISOString().slice(0, 10), P = { today: [t, t], yest: [day(1), day(1)], month: [m0, t], prev: [pe.slice(0, 8) + '01', pe] };
  box.innerHTML = `<h2>${LR('PDF report', 'Raport PDF')}</h2><p class="muted">${LR('Money, players and every game, ready to send or keep. For the dates chosen above, use the last button.', 'Banii, jucătorii și fiecare joc, bun de trimis sau de păstrat. Pentru datele alese mai sus, folosește ultimul buton.')}</p><div class="vw-g">${[['today', LR('Today', 'Azi')], ['yest', LR('Yesterday', 'Ieri')], ['month', LR('This month', 'Luna asta')], ['prev', LR('Last month', 'Luna trecută')], ['own', LR('Chosen dates', 'Datele alese')]].map(([k, l]) => `<button class="btn ${k === 'own' ? 'btn-gold' : 'btn-dark'}" data-d="${k}">${l}</button>`).join('')}</div>`;
  $$('[data-d]', box).forEach(b => b.onclick = () => busy(b, async () => { const [from, to] = P[b.dataset.d] || range(), [r, M] = await Promise.all([api('pdfData', { from, to }), import('./pdf.js')]), bl = M.reportPdf(r, LR), a = document.createElement('a'); a.href = URL.createObjectURL(bl); a.download = `Vegas-Games-${from}${to !== from ? '_' + to : ''}.pdf`; document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000); toast(LR('The report is ready.', 'Raportul e gata.')); }));
}
