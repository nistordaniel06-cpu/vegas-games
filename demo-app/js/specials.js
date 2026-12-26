// r37.14 The seven specials of the 28 older slots (maths: js/v2/special.js). The result is already decided; this only plays it.
import { lang } from './i18n.js';
import { DEFS } from './v2/special-data.js';
const t = (en, ro) => lang() === 'ro' ? ro : en;
export function loadCss() { if (document.getElementById('spcss')) return; const l = document.createElement('link'); l.id = 'spcss'; l.rel = 'stylesheet'; l.href = '/css/specials.css'; document.head.append(l); }
/** o: { root, step, name, syms (picture addresses, best first), fmt, stake, k (win per ×1), sfx, fast, calm, auto, wait, alive } */
export async function playSpecial(o) {
  const { step: s, syms, fmt, sfx } = o, D = DEFS[s.mode], T = ms => o.wait(o.calm ? Math.min(ms, 60) : o.fast ? ms * .55 : ms), money = m => fmt(Math.round(s.total / s.mult * m * 100) / 100);
  const box = document.createElement('div'); box.className = `spx sp-${s.mode}` + (o.calm ? ' calm' : ''); box.innerHTML = `<h2>${o.name}</h2><div class="sp-a"></div><div class="sp-n num" aria-live="polite">&nbsp;</div>`; o.root.append(box);
  const A = box.querySelector('.sp-a'), N = box.querySelector('.sp-n'), say = x => { N.innerHTML = x; }, img = (i, c = '') => `<img class="${c}" src="${syms[i % syms.length]}" alt="" draggable="false">`, gone = () => !o.alive() || !box.isConnected;
  const M = {
    async rings() {
      const seg = (a, r, c) => a.map((v, i) => `<b class="${c}" style="--a:${i * 45}deg;--r:${r}">${c === 'in' ? '×' + v : v}</b>`).join(''); A.innerHTML = `<div class="rg"><div class="rg-o">${seg(D.a, 41, 'out')}</div><div class="rg-i">${seg(D.b, 23.5, 'in')}</div>${img(0)}<span></span></div>`; const O = A.querySelector('.rg-o'), I = A.querySelector('.rg-i'), ms = o.calm ? 0 : o.fast ? 1800 : 3600; await o.wait(60);
      const spin = (e, i, n, m) => { e.style.transition = `transform ${m}ms cubic-bezier(.12,.7,.15,1)`; e.style.setProperty('--turn', `${360 * n - i * 45}deg`); }; spin(O, s.i, 4, ms); for (let i = 0; i < 9 && !o.calm; i++) setTimeout(() => sfx.special(s.mode, i), ms * (i / 9) ** 1.7); await o.wait(ms + 80); if (gone()) return; O.children[s.i].classList.add('on'); sfx.coin(); say(`${D.a[s.i]}×`); await T(350);
      spin(I, s.j, -3, ms * .8); await o.wait(ms * .8 + 80); if (gone()) return; I.children[s.j].classList.add('on'); say(`${D.a[s.i]} × ${D.b[s.j]}`);
    },
    async ladder() {
      A.innerHTML = `<div class="ld">${D.v.map((v, i) => `<div data-s="${i}"><b>${v}×</b><span>${money(v)}</span></div>`).reverse().join('')}${img(0, 'who')}</div>`; const who = A.querySelector('.who'), go = i => who.style.setProperty('--s', i); go(0);
      for (let i = 0; i < s.n; i++) { go(i); await T(i > 3 ? 620 : 460); if (gone()) return; A.querySelector(`[data-s="${i}"]`).classList.add('on'); sfx.special(s.mode, i); say(money(D.v[i])); }
      if (s.n < D.v.length) { who.classList.add('slip'); await T(420); who.classList.remove('slip'); }
    },
    async drop() {
      const W = 9; A.innerHTML = `<div class="dp"><div class="dp-p">${Array.from({ length: 8 }, (_, r) => Array.from({ length: r + 2 }, (_, c) => `<i style="left:${50 + (c - (r + 1) / 2) * 100 / W}%;top:${(r + 1) * 11}%"></i>`).join('')).join('')}</div><div class="dp-b">${D.v.map(v => `<b>${v}×</b>`).join('')}</div></div>`; const P = A.querySelector('.dp-p'), B = [...A.querySelectorAll('.dp-b b')]; let sum = 0;
      for (const b of s.balls) { const e = document.createElement('u'); e.innerHTML = img(0); P.append(e); let x = 0; e.style.left = '50%'; e.style.top = '0%'; await o.wait(30); for (let r = 0; r < 8; r++) { x += b[r] ? .5 : -.5; e.style.left = 50 + x * 100 / W + '%'; e.style.top = (r + 1) * 11 + 6 + '%'; sfx.special(s.mode, r); await T(130); if (gone()) return; } const k = b.reduce((p, q) => p + q, 0); sum += D.v[k]; B[k].classList.remove('on'); void B[k].offsetWidth; B[k].classList.add('on'); sfx.coin(); say(money(sum)); e.classList.add('end'); await T(260); }
    },
    async drums() {
      A.innerHTML = `<div class="dr">${s.s.map(() => `<div><p>${Array.from({ length: 25 }, (_, i) => `<b>${D.v[i % 8]}</b>`).join('')}</p></div>`).join('')}</div><div class="dr-l">${img(0)}${img(1)}${img(2)}</div>`; const L = [...A.querySelectorAll('.dr p')]; await o.wait(60);
      L.forEach((p, i) => { const ix = 16 + D.v.indexOf(s.s[i]); p.style.transition = o.calm ? 'none' : `transform ${(o.fast ? 700 : 1400) + i * (o.fast ? 350 : 800)}ms cubic-bezier(.15,.75,.2,1)`; p.style.transform = `translateY(${-ix * 4}%)`; });
      for (let i = 0; i < 3; i++) { await o.wait(o.calm ? 60 : i ? (o.fast ? 350 : 800) : (o.fast ? 720 : 1430)); if (gone()) return; A.querySelectorAll('.dr>div')[i].classList.add('on'); sfx.special('drums', i * 2); say(s.s.slice(0, i + 1).join(' + ')); }
      if (s.by > 1) { await T(350); s.s.forEach((v, i) => { if (s.s.filter(x => x === v).length > 1) A.querySelectorAll('.dr>div')[i].classList.add('eq'); }); sfx.bonus(); say(`(${s.s.join(' + ')}) × ${s.by}`); }
    },
    async match() {
      A.innerHTML = `<div class="mt">${Array.from({ length: 12 }, (_, i) => `<button data-c="${i}" aria-label="${t('Card', 'Cartea')} ${i + 1}"><i>${img(0)}</i><b></b></button>`).join('')}</div>`; say(t('Open the cards', 'Deschide cărțile')); const G = A.querySelector('.mt'); let n = 0, wake; const cnt = {};
      const open = c => { const v = s.order[n++]; c.disabled = true; c.classList.add('up'); c.dataset.v = v; c.querySelector('b').textContent = v + '×'; cnt[v] = (cnt[v] || 0) + 1; sfx.special('match', cnt[v] * 2); say(`${v}× · ${cnt[v]}/3`); wake?.(); };
      G.onclick = e => { const c = e.target.closest('[data-c]'); if (c && !c.disabled && n < s.n && !o.auto) open(c); };
      while (n < s.n) { const last = n; await Promise.race([new Promise(r => { wake = r; }), o.wait(o.auto ? (o.fast ? 260 : 480) : 6000)]); if (gone()) return; if (n === last) open(G.querySelector('button:not(.up)')); }   // left alone, the cards open by themselves
      await T(450); G.classList.add('done'); G.querySelectorAll(`[data-v="${s.mult}"]`).forEach(c => c.classList.add('on')); sfx.bonus();
    },
    async race() {
      let q = s.seed || 1; const R = () => (q = q * 16807 % 2147483647) / 2147483647, n = 11, end = D.v.map((_, i) => i === s.win ? 100 : 74 + R() * 18), path = end.map(e => { const w = Array.from({ length: n }, () => .3 + R()); const S = w.reduce((a, b) => a + b, 0); let x = 0; return w.map(v => (x += v / S * e)); });
      A.innerHTML = `<div class="rc">${D.v.map((v, i) => `<div><em></em><u>${img(i)}</u><b>${v}×</b></div>`).join('')}</div>`; const U = [...A.querySelectorAll('u')], ms = o.calm ? 0 : o.fast ? 170 : 360; await o.wait(200);
      for (let k = 0; k < n; k++) { U.forEach((u, i) => { u.style.transition = `left ${ms}ms linear`; u.style.setProperty('--x', path[i][k] / 100); }); sfx.special(s.mode, k); await o.wait(ms); if (gone()) return; } U[s.win].parentElement.classList.add('on'); sfx.bonus();
    },
    async pump() {
      A.innerHTML = `<div class="pm"><u>${img(0)}</u><div class="pm-l"></div></div>`; const U = A.querySelector('u'), L = A.querySelector('.pm-l'); let sum = 0; for (let i = 0; i < s.n; i++) { sum += D.v[i]; U.style.setProperty('--z', .34 + .066 * (i + 1)); U.classList.remove('puff'); void U.offsetWidth; U.classList.add('puff'); L.insertAdjacentHTML('beforeend', `<b>+${D.v[i]}</b>`); sfx.special(s.mode, i); say(money(sum)); await T(620); if (gone()) return; }
      U.classList.add(s.n === D.v.length ? 'max' : 'stop'); sfx.coin(); await T(300);
    }
  };
  await M[s.mode](); if (gone()) return box.remove(); await T(s.mode === 'race' ? 500 : 250); say(`<strong>${s.mult}× = ${fmt(s.total)}</strong>`); N.classList.add('fin'); sfx.win(true, s.mult); await o.wait(o.fast ? 900 : 1700); box.classList.add('out'); setTimeout(() => box.remove(), 300);
}
