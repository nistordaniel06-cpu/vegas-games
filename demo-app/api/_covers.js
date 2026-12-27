// r37.20 covers uploaded by the owner: cfg/covers = { game: time of the picture }, cover/<game> = the picture (at most 220 KB, 3:4)
import { Fail, getDoc, update, now } from './_core.js';
import { putDoc, delDoc } from './_db.js';
import { GAMES } from '../js/data.js';
export const TABLE_COVERS = ['roulette', 'blackjack', 'poker', 'omaha', 'baccarat', 'choldem', 'wheelshow', 'crash', 'mines', 'plinko', 'jacks', 'deuces', 'keno', 'hilo', 'dice', 'dice3', 'dt', 'tcp', 'scratch', 'bingo', 'derby', 'rbingo', 'reddog', 'stud', 'kenolive'];
const known = id => GAMES.some(g => g.id === id) || (/^t:/.test(id) && TABLE_COVERS.includes(id.slice(2))), MAX = 220 * 1024;
let memo = { at: 0, v: {} };
export async function covers(fresh) { if (!fresh && now() - memo.at < 10000) return memo.v; const v = (await getDoc('cfg', 'covers'))?.data || {}; memo = { at: now(), v }; return v; }
// width and height from the file itself (JPEG frame header, WebP VP8 / VP8L / VP8X), so nothing but a real picture is stored
export function dims(b) {
  if (b.length > 30 && b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') { const k = b.toString('latin1', 12, 16);
    if (k === 'VP8 ' && b[23] === 0x9d && b[24] === 1 && b[25] === 0x2a) return { type: 'image/webp', w: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff };
    if (k === 'VP8L' && b[20] === 0x2f) { const n = b.readUInt32LE(21); return { type: 'image/webp', w: (n & 0x3fff) + 1, h: ((n >> 14) & 0x3fff) + 1 }; }
    if (k === 'VP8X') return { type: 'image/webp', w: b.readUIntLE(24, 3) + 1, h: b.readUIntLE(27, 3) + 1 }; return null; }
  if (b.length > 4 && b[0] === 0xff && b[1] === 0xd8) for (let i = 2; i + 9 < b.length;) { if (b[i] !== 0xff) return null; const m = b[i + 1]; if (m >= 0xc0 && m <= 0xc3) return { type: 'image/jpeg', w: b.readUInt16BE(i + 7), h: b.readUInt16BE(i + 5) }; i += 2 + b.readUInt16BE(i + 2); }
  return null;
}
export async function save(id, data, by) {
  id = String(id || ''); if (!known(id)) throw new Fail('Unknown game.', 404); data = String(data || ''); if (data.length > MAX * 1.4) throw new Fail('The picture is too big.', 413);
  const b = Buffer.from(data.replace(/^data:image\/(webp|jpeg);base64,/, ''), 'base64'), d = dims(b); if (!d) throw new Fail('Choose a JPG, PNG or WebP picture.', 400); if (b.length > MAX) throw new Fail('The picture is too big.', 413);
  if (d.w < 240 || d.w > 1200 || Math.abs(d.w / d.h - .75) > .02) throw new Fail('The cover must be 3:4.', 400);
  const at = now(), doc = { type: d.type, b64: b.toString('base64'), at, by }, old = await getDoc('cover', id); await putDoc('cover', id, doc, old ? { if_version: old.version } : { create: true });
  await update('cfg', 'covers', x => { x[id] = at; }, { create: () => ({}) }); return covers(true);
}
export async function drop(id) { id = String(id || ''); if (!known(id)) throw new Fail('Unknown game.', 404); await update('cfg', 'covers', x => { delete x[id]; }, { create: () => ({}) }); await delDoc('cover', id).catch(() => {}); return covers(true); }
