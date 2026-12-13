// GambleModule: the double-or-nothing card game shared by golden-book, blazing-fruits, regal-crown and crown-bell-link-40.
// Logic and UI are separate:
//   GambleModule     pure state machine (serializable). The server owns the card draw (RNGService); the client only renders.
//   mountGambleUI    DOM component: flipped card, RED / BLACK buttons, history of the last 5 cards, Collect.
// Rules: a win can be gambled on a card colour (red/black, 50%). Right = the amount doubles; wrong = it is lost.
// At most `maxSteps` rounds in a row, and the amount can not go over `maxAmount` (it is collected automatically).
import { round2 } from './evaluators/base.js';

export const SUITS = { hearts: 'red', diamonds: 'red', spades: 'black', clubs: 'black' };
export const SUIT_SYMBOL = { hearts: '♥', diamonds: '♦', spades: '♠', clubs: '♣' };
export const DEFAULTS = { maxSteps: 5, maxAmount: 1000, historySize: 5 };

export class GambleModule {
  constructor(state) { this.s = state; }

  /** begin a gamble on a won amount (EUR) */
  static start(amount, opts = {}) {
    const o = { ...DEFAULTS, ...opts };
    if (!(amount > 0)) throw new Error('There is nothing to gamble.');
    return new GambleModule({ amount: round2(amount), stake: round2(amount), step: 0, history: opts.history || [], status: 'open', maxSteps: o.maxSteps, maxAmount: o.maxAmount, historySize: o.historySize });
  }
  static from(json) { return new GambleModule(typeof json === 'string' ? JSON.parse(json) : json); }
  toJSON() { return { ...this.s, history: [...this.s.history] }; }

  get amount() { return this.s.amount; }
  get open() { return this.s.status === 'open'; }
  get history() { return this.s.history; }
  /** what the player would win with a right guess */
  get potential() { return round2(this.s.amount * 2); }
  get canPick() { return this.open && this.s.step < this.s.maxSteps && this.potential <= this.s.maxAmount; }

  /** draw the card with the server RNG: { suit, color } */
  static draw(rng) { const suit = ['hearts', 'diamonds', 'spades', 'clubs'][rng.int(4)]; return { suit, color: SUITS[suit] }; }

  /** apply a pick ('red' | 'black') with a card the server drew. Returns { card, won, amount, status } */
  pick(colour, card) {
    if (!this.canPick) throw new Error('This gamble is closed.');
    if (colour !== 'red' && colour !== 'black') throw new Error('Pick red or black.');
    if (!card || SUITS[card.suit] !== card.color) throw new Error('Invalid card.');
    const s = this.s, won = card.color === colour;
    s.step++; s.history = [card, ...s.history].slice(0, s.historySize);
    if (won) { s.amount = this.potential; s.status = s.step >= s.maxSteps || this.potential > s.maxAmount ? 'maxed' : 'open'; }
    else { s.amount = 0; s.status = 'lost'; }
    return { card, won, amount: s.amount, status: s.status, step: s.step };
  }
  /** end the gamble and take the amount: returns the EUR to credit (0 after a loss) */
  collect() {
    if (this.s.status === 'collected') throw new Error('Already collected.');
    const a = this.s.status === 'lost' ? 0 : this.s.amount; this.s.status = 'collected'; return a;
  }
  /** server helper: draw + apply in one go */
  play(colour, rng) { return this.pick(colour, GambleModule.draw(rng)); }
}

// ---------------- UI ----------------
const CSS = `
.gm{font-family:system-ui,sans-serif;color:#fff;background:rgba(10,10,20,.92);border:2px solid #c9a24a;border-radius:16px;padding:14px;max-width:360px;margin:auto;text-align:center}
.gm h3{margin:0 0 6px;font-size:18px;letter-spacing:.08em;color:#ffd36b}
.gm .row{display:flex;justify-content:space-between;gap:8px;font-size:14px;margin:4px 0}
.gm .row b{color:#ffd36b;font-size:17px}
.gm .card{perspective:600px;width:96px;height:136px;margin:10px auto}
.gm .card i{display:block;position:relative;width:100%;height:100%;transition:transform .5s;transform-style:preserve-3d}
.gm .card.up i{transform:rotateY(180deg)}
.gm .card u{position:absolute;inset:0;border-radius:10px;backface-visibility:hidden;display:flex;align-items:center;justify-content:center;text-decoration:none;font-size:52px;border:2px solid #c9a24a}
.gm .card .back{background:repeating-linear-gradient(45deg,#7a1020,#7a1020 6px,#5a0c18 6px,#5a0c18 12px)}
.gm .card .back:after{content:'?';font-size:44px;color:#ffd36b}
.gm .card .face{background:#fff;transform:rotateY(180deg)}
.gm .card .face.red{color:#d11a2a}.gm .card .face.black{color:#111}
.gm .btns{display:flex;gap:10px;margin:8px 0}
.gm button{flex:1;border:0;border-radius:12px;padding:12px 6px;font-weight:700;font-size:16px;color:#fff;cursor:pointer}
.gm button[disabled]{opacity:.4;cursor:default}
.gm .red{background:#c4152a}.gm .black{background:#222;border:1px solid #888}.gm .take{background:#2f8f3c}
.gm .hist{display:flex;gap:6px;justify-content:center;margin-top:8px;min-height:30px}
.gm .hist span{width:24px;height:32px;border-radius:5px;background:#fff;font-size:18px;display:flex;align-items:center;justify-content:center}
.gm .hist .red{color:#d11a2a;background:#fff}.gm .hist .black{color:#111;background:#fff}
.gm .msg{min-height:20px;font-size:14px;margin-top:6px}
`;
const eur = n => '€' + Number(n).toFixed(2);

/**
 * mountGambleUI(root, { module, pick, collect, audio })
 *   module   a GambleModule (its state is what is shown)
 *   pick     async (colour) => { card, won, amount, status }  (the server call; in Practice a local RNGService draw)
 *   collect  async () => amount credited
 *   audio    optional AudioManager: onGambleWin / onGambleLose are called on the result
 * Returns { destroy(), el }.
 */
export function mountGambleUI(root, { module, pick, collect, audio, onClose }) {
  if (!document.getElementById('gm-css')) { const st = document.createElement('style'); st.id = 'gm-css'; st.textContent = CSS; document.head.appendChild(st); }
  const el = document.createElement('div'); el.className = 'gm'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Gamble');
  el.innerHTML = `<h3>GAMBLE</h3>
    <div class="row"><span>Gamble amount</span><b data-a>-</b></div>
    <div class="row"><span>Gamble to win</span><b data-p>-</b></div>
    <div class="card"><i><u class="back"></u><u class="face"></u></i></div>
    <div class="btns"><button class="red" data-c="red">RED</button><button class="black" data-c="black">BLACK</button></div>
    <button class="take" data-take style="width:100%">COLLECT</button>
    <div class="msg" data-m aria-live="polite"></div>
    <div class="hist" data-h aria-label="Last cards"></div>`;
  root.appendChild(el);
  const $ = q => el.querySelector(q), card = $('.card'), face = $('.face');
  let busy = false;
  const render = () => {
    $('[data-a]').textContent = eur(module.amount); $('[data-p]').textContent = module.open ? eur(module.potential) : eur(0);
    el.querySelectorAll('[data-c]').forEach(b => b.disabled = busy || !module.canPick);
    $('[data-take]').disabled = busy;
    $('[data-h]').innerHTML = module.history.map(c => `<span class="${c.color}" title="${c.suit}">${SUIT_SYMBOL[c.suit]}</span>`).join('');
  };
  const say = t => { $('[data-m]').textContent = t; };
  el.querySelectorAll('[data-c]').forEach(b => b.addEventListener('click', async () => {
    if (busy || !module.canPick) return; busy = true; card.classList.remove('up'); render(); say('');
    try {
      const r = await pick(b.dataset.c);
      face.className = 'face ' + r.card.color; face.textContent = SUIT_SYMBOL[r.card.suit]; card.classList.add('up');
      if (r.won) { audio?.onGambleWin?.(); say('You win ' + eur(r.amount) + '!'); } else { audio?.onGambleLose?.(); say('You lose.'); }
      if (r.status === 'lost' || r.status === 'maxed') setTimeout(() => finish(r.status === 'maxed'), 900);
    } catch (e) { say(e.message || 'Something went wrong.'); }
    busy = false; render();
  }));
  const finish = async () => { busy = true; render(); try { const a = await collect(); say(a > 0 ? 'Collected ' + eur(a) : 'Better luck next time.'); onClose?.(a); } catch (e) { say(e.message); busy = false; render(); } };
  $('[data-take]').addEventListener('click', () => finish());
  render();
  return { el, destroy: () => el.remove() };
}
