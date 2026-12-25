// Reel controller: continuous strip travel in fixed windows, staggered monotonic stops.
//
// Each reel shows `rows` cells plus one buffer row above. Its content is an endless sequence
// S[k]; at integer position p the window shows S[p+rows-1] (top) … S[p] (bottom), and the
// position grows while spinning, so symbols travel downwards and new ones enter from the top.
// The authoritative result is written into indices the player has not seen yet, and each
// reel decelerates onto exactly that integer position at a planned time: the curve starts at
// the travel speed and its position never goes backwards (no overshoot, no bounce).
//
// Timing profiles are tuning targets, not values measured from the reference footage.
export const PROFILES = {
  1: { v: 16, minTravel: 560, gap: 150, decel: 340 },   // normal: ~1.5 s for five reels
  2: { v: 22, minTravel: 300, gap: 100, decel: 240 },   // fast
  3: { v: 28, minTravel: 150, gap: 55, decel: 170 }     // turbo
};
const QUICK = { gap: 35, decel: 160 };                  // after Stop
// Reduced Motion keeps the bands travelling vertically (a spin must read as a spin) but slower,
// without motion blur; stop order and stop times are the same as Standard.
const CALM = .6;

export function createReels(container, { strips, rows = 3, symbol, onStop, reduced, log }) {
  const R = strips.map((strip, r) => {
    const el = container.querySelector(`[data-strip="${r}"]`);
    el.style.height = `calc(100% * ${rows + 1} / ${rows})`; el.style.gridTemplateRows = `repeat(${rows + 1},1fr)`;
    el.innerHTML = Array.from({ length: rows + 1 }, () => '<div class="sym"><img alt="" draggable="false"></div>').join('');
    return { r, el, reel: el.parentElement, strip, seq: new Map(), pos: 0, v: 0, mode: 'idle', lastP: null, dec: null, to: null, base: Math.floor(Math.random() * strip.length), done: null };
  });
  let raf = 0, last = 0, startAt = 0, alive = true, profile = PROFILES[1], plan = null, hurried = false, held = new Set(), calm = false;
  let out = null;   // r37.05: symbols that do not pass by in the free spins (Vegas Amazon Drum 20)
  const cell = () => R[0].reel.clientHeight / rows;

  const sym = (x, k) => {
    if (!x.seq.has(k)) { const L = x.strip.length; let i = ((x.base + k) % L + L) % L; for (let n = 0; out && n < L && out.includes(x.strip[i]); n++) i = (i + 7) % L; x.seq.set(k, x.strip[i]); }
    return x.seq.get(k);
  };
  function paint(x, force) {
    const p = Math.floor(x.pos + 1e-9), f = x.pos - p, h = cell(), fx = window.__vgFx || {};
    if (force || p !== x.lastP) {
      // One step down = the cell that just left the window at the bottom is moved up into the hidden buffer row and
      // only that cell gets a new picture. The cells in view keep their own <img> and source, so when the strip
      // lands nothing in view changes picture. (Rewriting every cell's source on each step let iPhone show the old
      // pictures at the new position for a few frames at the stop: the top cell briefly showed the middle symbol.)
      const step = p - x.lastP;
      if (!force && !fx.oldSwap && step > 0 && step <= rows) for (let j = 0; j < step; j++) x.el.insertBefore(x.el.lastElementChild, x.el.firstElementChild);
      x.lastP = p;
      [...x.el.children].forEach((c, i) => {           // child 0 = buffer row above the window
        const s = sym(x, p + rows - i);
        if (c.dataset.s !== s) { c.dataset.s = s; const img = c.firstChild, d = symbol(s); img.src = d.src; img.alt = d.alt; }
      });
      for (const k of x.seq.keys()) if (k < p - 2) x.seq.delete(k);
    }
    // at rest the strip sits on a whole device pixel, so the symbol is not resampled between two pixels
    const dpr = window.devicePixelRatio || 1, ty = x.mode === 'idle' ? Math.round((f - 1) * h * dpr) / dpr : (f - 1) * h;
    x.el.style.transform = `translate3d(0,${ty.toFixed(2)}px,0)`;
    // Motion look (stretch/blur) only while travelling at full speed. It used to follow the speed during the
    // stop (on above 6 cells/s), and the per-frame speed crossed that line back and forth, so the symbol
    // changed size from frame to frame just before it landed. ?fx=1 → "old stop" brings that back to compare.
    const moving = !calm && (x.mode === 'run' || (!!fx.oldStop && x.mode === 'decel' && x.v > 6));   // strictly boolean: toggle(name, undefined) flips
    if (x.reel.classList.contains('moving') !== moving) x.reel.classList.toggle('moving', moving);
  }

  // Show a column set without motion (top..bottom per reel).
  function draw(grid) {
    R.forEach((x, i) => {
      x.seq.clear(); x.pos = 0; x.v = 0; x.mode = 'idle'; x.to = null;
      grid[i].forEach((s, row) => x.seq.set(rows - 1 - row, s));
      x.reel.classList.remove('moving', 'reveal');
      paint(x, true);
    });
  }

  function tick(now) {
    if (!alive) return;
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    let active = false;
    for (const x of R) {
      if (x.mode === 'run') {
        if (plan && (now >= plan.at[x.r] || x.pos > x.to - 1)) {
          const at = Math.min(now, plan.at[x.r]), late = Math.min(dt, (now - at) / 1000);   // begin at the planned time
          x.pos += x.v * (dt - late);
          beginStop(x, at);
        } else {
          x.v = Math.min(profile.v, x.v + profile.v * dt * 8);       // full speed in ~0.12 s
          x.pos += x.v * dt;
        }
      }
      if (x.mode === 'decel') {
        const d = x.dec, u = Math.min(1, Math.max(0, (now - d.t0) / d.T)), k = d.k;
        // cubic Hermite: f(0)=0, f(1)=1, f'(0)=k (travel speed), f'(1)=0; monotonic for 0≤k≤3
        const f = k * u + (3 - 2 * k) * u * u + (k - 2) * u * u * u;
        const prev = x.pos;
        x.pos = d.from + (d.to - d.from) * f;
        x.v = dt ? (x.pos - prev) / dt : 0;
        if (u >= 1) { x.pos = d.to; x.v = 0; x.mode = 'idle'; paint(x); log?.('stop', x.r, plan.grid[x.r]); onStop?.(x.r); x.done(); continue; }
      }
      if (x.mode !== 'idle') { active = true; paint(x); }
    }
    raf = active ? requestAnimationFrame(tick) : 0;
  }
  function loop() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } }

  // Choose where reel x lands and write the result into rows the player has not seen yet.
  function target(x, at, decelMs) {
    // travel until `at` at full speed (reels reach it within ~0.12 s), then the stop curve
    const v = Math.max(x.v, profile.v), p = Math.floor(x.pos);
    const predicted = x.pos + v * Math.max(0, at - performance.now()) / 1000;
    const to = Math.max(Math.round(predicted + v * decelMs / 2000), p + rows + 1);
    if (x.to != null) for (let k = x.to; k < x.to + rows; k++) x.seq.delete(k);   // re-target after Stop
    for (let k = p + rows + 1; k < to; k++) sym(x, k);
    plan.grid[x.r].forEach((s, row) => x.seq.set(to + rows - 1 - row, s));
    x.to = to;
  }
  function beginStop(x, t0) {
    const pr = hurried ? QUICK : profile, v = Math.max(x.v, 1), D = Math.max(.01, x.to - x.pos);
    let T = pr.decel / 1000;
    const kMin = hurried ? 1 : 1.5;                          // 1.5–3: speed only falls; 1: brisk slam stop
    if (v * T / D > 3) T = 3 * D / v;
    if (v * T / D < kMin) T = kMin * D / v;
    x.dec = { from: x.pos, to: x.to, t0, T: T * 1000, k: v * T / D };
    x.mode = 'decel';
    log?.('brake', x.r);
  }

  return { without: list => { out = list || null; },
    draw,
    get running() { return R.some(x => x.mode !== 'idle'); },
    // Start travel at once (same frame), before any server answer.
    // held: reels that stay still (locked wilds, held reels during a respin)
    start(speed, heldReels = []) {
      profile = PROFILES[speed] || PROFILES[1]; plan = null; hurried = false; held = new Set(heldReels);
      startAt = performance.now();
      log?.('start');
      calm = !!reduced?.();
      if (calm) profile = { ...profile, v: profile.v * CALM };   // Reduced Motion: same travel and stop timing, slower bands, no blur
      R.forEach(x => { if (held.has(x.r)) return; x.mode = 'run'; x.v = profile.v * .45; x.dec = null; x.to = null; x.pos += .08; paint(x); });
      loop();
    },
    // Settle on an authoritative grid (or on the previous grid after an error).
    // r36.87 tease = { from, ms }: reels from `from` on stop later, one by one (4 Bells are already on the screen)
    land(grid, tease = null) {
      const now = performance.now();
      // r36.57: when the answer came late (slow connection), the player has already watched the reels travel: stop
      // them with short gaps instead of adding the full staggered stop on top of the wait
      const late = !hurried && now - startAt > profile.minTravel + 500;
      const pr = hurried ? QUICK : late ? { gap: Math.min(profile.gap, 70), decel: Math.min(profile.decel, 220) } : profile;
      const first = Math.max(now, hurried ? now : startAt + profile.minTravel);
      const moving = R.filter(x => !held.has(x.r));
      plan = { grid, at: R.map(() => 0) };
      moving.forEach((x, i) => { plan.at[x.r] = first + i * pr.gap + (tease && !hurried && x.r >= tease.from ? (x.r - tease.from + 1) * tease.ms : 0); });
      const all = moving.map(x => new Promise(res => { x.done = res; }));
      moving.forEach(x => { if (x.mode === 'idle') { x.mode = 'run'; x.v = profile.v * .45; x.to = null; } target(x, plan.at[x.r], pr.decel); });
      loop();
      return Promise.all(all);
    },
    // Stop button: shorten the presentation of the same round.
    hurry() {
      if (hurried) return; hurried = true;
      if (!plan) return;                                   // result not here yet: applied when it lands
      const now = performance.now();
      let i = 0;
      R.forEach(x => { if (x.mode === 'run') { plan.at[x.r] = Math.min(plan.at[x.r], now + i++ * QUICK.gap); target(x, plan.at[x.r], QUICK.decel); } });
    },
    destroy() { alive = false; cancelAnimationFrame(raf); raf = 0; }
  };
}
