// r37.04 Winning symbols break into pieces, what stood above them falls down and new symbols drop in from the top.
// The pieces are cut once from the symbol's own picture and drawn on one canvas over the reels, so a phone moves only that.
const N = 9, cache = new Map();
function shards(img, size) {
  const key = img.src + '|' + size; if (cache.has(key)) return cache.get(key); if (cache.size > 40) cache.clear();
  const c = size / 2, ox = c + (Math.random() - .5) * size * .22, oy = c + (Math.random() - .5) * size * .22, a0 = Math.random() * 6.28, out = [];
  for (let i = 0; i < N; i++) {
    const a = a0 + i / N * 6.283, b = a0 + (i + 1) / N * 6.283, m = (a + b) / 2, far = size, cut = size * (.2 + Math.random() * .14);
    for (const inner of [true, false]) {
      const cv = document.createElement('canvas'); cv.width = cv.height = size; const x = cv.getContext('2d'); x.beginPath();
      if (inner) { x.moveTo(ox, oy); x.lineTo(ox + Math.cos(a) * cut, oy + Math.sin(a) * cut); x.lineTo(ox + Math.cos(b) * cut, oy + Math.sin(b) * cut); }
      else { x.moveTo(ox + Math.cos(a) * cut, oy + Math.sin(a) * cut); x.lineTo(ox + Math.cos(a) * far, oy + Math.sin(a) * far); x.lineTo(ox + Math.cos(b) * far, oy + Math.sin(b) * far); x.lineTo(ox + Math.cos(b) * cut, oy + Math.sin(b) * cut); }
      x.closePath(); x.clip(); x.drawImage(img, 0, 0, size, size);
      const d = size * (inner ? .12 : .32); out.push({ cv, a: m, px: ox + Math.cos(m) * d, py: oy + Math.sin(m) * d, inner });
    }
  }
  cache.set(key, out); return out;
}
/** cells: the .sym elements that won. Hides them, plays the burst and resolves when the board may start to fall */
export function shatter(box, cells, { rate = 1, lite = false } = {}) {
  const b = box.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1), pad = 40, cv = document.createElement('canvas'); cv.className = 'brk'; cv.setAttribute('aria-hidden', 'true');
  cv.width = (b.width + pad * 2) * dpr; cv.height = (b.height + pad * 2) * dpr; cv.style.cssText = `left:${-pad}px;top:${-pad}px;width:${b.width + pad * 2}px;height:${b.height + pad * 2}px`;
  const x = cv.getContext('2d'), P = [], S = [], W = []; const HIT = 130 / rate, LIFE = 620 / rate;
  for (const c of cells) {
    const im = c.querySelector('img'); if (!im || !im.naturalWidth) { c.classList.add('broke'); continue; }
    const r = im.getBoundingClientRect(), w = Math.min(r.width, r.height), L = r.left - b.left + pad + (r.width - w) / 2, T = r.top - b.top + pad + (r.height - w) / 2, late = Math.random() * 45 / rate;
    W.push({ im, L, T, w, late, c });
    for (const s of shards(im, Math.round(w * dpr))) { if (lite && s.inner) continue; const v = w * (s.inner ? 1.5 : 2.5) * (.75 + Math.random() * .6); P.push({ s, late, x: L + s.px / dpr, y: T + s.py / dpr, w, vx: Math.cos(s.a) * v, vy: Math.sin(s.a) * v - w * 1.5, r: 0, vr: (Math.random() - .5) * 14 }); }
    if (!lite) for (let i = 0; i < 6; i++) { const a = Math.random() * 6.28, v = w * (2 + Math.random() * 3); S.push({ late, x: L + w / 2, y: T + w / 2, vx: Math.cos(a) * v, vy: Math.sin(a) * v - w, z: 1.2 + Math.random() * 2 }); }
  }
  box.append(cv); cells.forEach(c => c.classList.add('broke')); const t0 = performance.now(), g = (W[0]?.w || 50) * 13;
  const frame = now => {
    const t = now - t0; x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, cv.width, cv.height); let live = false;
    for (const q of W) { const u = (t - q.late) / HIT; if (u >= 1) { if (u < 1.9) { const e = (u - 1) / .9, R = q.w * (.35 + e * .5); x.globalAlpha = (1 - e) * .8; x.lineWidth = 3 * (1 - e) + .5; x.strokeStyle = '#fff3c0'; x.beginPath(); x.arc(q.L + q.w / 2, q.T + q.w / 2, R, 0, 6.283); x.stroke(); } continue; }
      live = true; const k = 1 + Math.sin(Math.max(0, u) * 1.57) * .16, d = q.w * (k - 1) / 2, sh = Math.sin(u * 22) * q.w * .02; x.globalAlpha = 1; x.drawImage(q.im, q.L - d + sh, q.T - d, q.w * k, q.w * k); x.globalCompositeOperation = 'lighter'; x.globalAlpha = Math.max(0, u) * .6; x.drawImage(q.im, q.L - d + sh, q.T - d, q.w * k, q.w * k); x.globalCompositeOperation = 'source-over'; }
    for (const p of P) { const u = t - p.late - HIT; if (u < 0) { live = true; continue; } if (u > LIFE) continue; live = true; const s = u / 1000 * rate, e = u / LIFE, z = 1 - e * .35, w = p.s.cv.width / dpr; x.globalAlpha = e < .45 ? 1 : 1 - (e - .45) / .55; x.save(); x.translate(p.x + p.vx * s, p.y + p.vy * s + g * s * s / 2); x.rotate(p.vr * s); x.scale(z, z); x.drawImage(p.s.cv, -p.s.px / dpr, -p.s.py / dpr, w, w); x.restore(); }
    x.fillStyle = '#ffe08a'; for (const q of S) { const u = t - q.late - HIT; if (u < 0 || u > LIFE * .8) continue; const s = u / 1000 * rate; x.globalAlpha = 1 - u / (LIFE * .8); x.beginPath(); x.arc(q.x + q.vx * s, q.y + q.vy * s + g * s * s / 2, q.z, 0, 6.283); x.fill(); }
    if (live && cv.isConnected) requestAnimationFrame(frame); else cv.remove();
  };
  frame(t0); setTimeout(() => cv.remove(), HIT + LIFE + 400);
  return new Promise(r => setTimeout(r, HIT + 190 / rate));
}
/** where each place of a column comes from: >0 rows it falls. gone = the rows that broke, rows = height of the board */
export function falls(gone, rows) { const keep = []; for (let y = 0; y < rows; y++) if (!gone.includes(y)) keep.push(y); const n = rows - keep.length; return Array.from({ length: rows }, (_, y) => y < n ? n : y - keep[y - n]); }
/** moves: [{ el, dist, r, row }] → every symbol falls as if by its weight, lower ones first, column after column, with a small bounce */
export function drop(moves, rows, { rate = 1, onLand } = {}) {
  const ends = {}, all = moves.map(({ el, dist, r, row }) => {
    const ms = (135 + 105 * Math.sqrt(dist)) / rate, late = (r * 28 + (rows - 1 - row) * 20) / rate, h = el.getBoundingClientRect().height || 50, from = `translateY(${-dist * h}px)`;
    ends[r] = Math.max(ends[r] || 0, late + ms);
    return el.animate([{ transform: from, easing: 'cubic-bezier(.45,0,.85,.55)' }, { transform: 'none', offset: .76, easing: 'cubic-bezier(.2,.7,.5,1)' }, { transform: `translateY(${-h * .07}px)`, offset: .88, easing: 'cubic-bezier(.5,0,.8,.5)' }, { transform: 'none' }], { duration: ms / .76, delay: late, fill: 'backwards' }).finished.catch(() => {});
  });
  if (onLand) Object.values(ends).sort((a, b) => a - b).forEach((t, i) => setTimeout(() => onLand(i), t));
  return Promise.all(all);
}
