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
