// r36.87: "drops by" jackpot. One small level (MINI or MINOR) of a jackpot group surely falls every day by the hour the
// owner sets in the admin panel (off by default). Shared by the server, which decides, and the game, which shows the hour.
// Until the last hour the chance is small; in the last hour it grows; from the set hour on, the next qualifying spin wins it.
export const mustOn = j => !!(j && j.enabled !== false && j.must?.on);
const parts = t => Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Bucharest', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(t)).map(p => [p.type, p.value]));
/** today's state for one group: { day, open: not fallen yet today, left: minutes to the hour (0 or less = overdue) } */
export function mustState(M, meters, t = Date.now()) { const p = parts(t), day = `${p.year}-${p.month}-${p.day}`; return { day, open: meters?.mustDay !== day, left: M.hour * 60 - (+p.hour * 60 + +p.minute) }; }
export const mustChance = left => left <= 0 ? 1 : left >= 60 ? 0.0008 : 0.0008 + 0.12 * ((60 - left) / 60) ** 3;
/** short text for the meter: "BY 21:00" while it is still to fall today, otherwise '' */
export const mustTag = (j, meters, t) => { if (!mustOn(j)) return null; const s = mustState(j.must, meters, t); return s.open ? { tier: j.must.tier, text: s.left > 0 ? `BY ${String(j.must.hour).padStart(2, '0')}:00` : 'ANY SPIN' } : null; };
