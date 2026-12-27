// r37.27 What's new, written in the admin (Promotions → What's new). Document cfg/news = { auto, list }; own pictures are cover/n:<id>.
import crypto from 'node:crypto';
import { Fail, getDoc, update, now, bannerLink } from './_core.js';
import { putDoc, delDoc } from './_db.js';
import { dims } from './_covers.js';
import { NEWS_PICS, NEWS_LINKS } from '../js/newspics.js';
const MAX = 30, clean = (x, n) => String(x ?? '').replace(/[<>\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n), two = (v, n) => ({ ro: clean(v?.ro, n), en: clean(v?.en, n) }), any = v => v.ro || v.en;
let memo = { at: 0, v: null };
const load = async fresh => { if (!fresh && memo.v && now() - memo.at < 10000) return memo.v; const v = (await getDoc('cfg', 'news'))?.data || {}; memo = { at: now(), v: { auto: v.auto !== false, list: v.list || [] } }; return memo.v; };
/** what the players' app gets: the newest 10 that are published */
export async function pub() { const v = await load(); return { auto: v.auto, list: v.list.filter(e => e.live).sort((a, b) => b.at - a.at).slice(0, 10).map(({ id, at, title, items, cta }) => ({ id, at, title, items, cta })) }; }
export async function admin() { const v = await load(true); return { pics: NEWS_PICS, links: NEWS_LINKS, auto: v.auto, list: [...v.list].sort((a, b) => b.at - a.at) }; }
function entry(b) {
  const title = two(b.title, 34); if (!any(title)) throw new Fail('Write a title.');
  const items = (Array.isArray(b.items) ? b.items : []).slice(0, 4).map(x => ({ pic: String(x?.pic || ''), h: two(x?.h, 34), p: two(x?.p, 110) })).filter(x => any(x.h) || any(x.p)); if (!items.length) throw new Fail('Write at least one change.');
  for (const x of items) { if (!any(x.h)) throw new Fail('Every change needs a short name.'); if (!Object.hasOwn(NEWS_PICS, x.pic) && !/^up:[a-f0-9]{16}$/.test(x.pic)) throw new Fail('Choose a picture for every change.'); }
  const c = { ...two(b.cta, 22), link: String(b.cta?.link || '') }; let cta = null; if (any(c)) { if (!NEWS_LINKS.includes(c.link) && !bannerLink(c.link)) throw new Fail('Choose where the button leads.'); cta = c; } return { title, items, cta };
}
const ups = l => l.flatMap(e => e.items).map(x => x.pic).filter(p => p.startsWith('up:'));
/** save: b.live = players see it; b.again = show it once more to everybody */
export async function save(b, by) {
  const e = entry(b); for (const p of ups([e])) if (!await getDoc('cover', 'n:' + p.slice(3))) throw new Fail('This picture is no longer kept. Choose it again.');
  let old = [], id = String(b.id || ''), first = false; await update('cfg', 'news', d => {
    d.list ||= []; const was = d.list.find(x => x.id === id); if (id && !was) throw new Fail('This entry no longer exists.', 404); if (!was && d.list.length >= MAX) throw new Fail('At most 30 entries. Delete an old one first.');
    old = was ? ups([was]) : []; first = !!b.live && (!was?.live || !!b.again); const x = { id: id || (id = crypto.randomBytes(6).toString('hex')), ...e, live: !!b.live, at: first || !was ? Math.max(now(), ...d.list.map(y => y.at + 1)) : was.at, by };
    d.list = was ? d.list.map(y => y === was ? x : y) : [x, ...d.list];
  }, { create: () => ({ auto: true, list: [] }) }); await sweep(old); return { ...await admin(), id, first };
}
export async function remove(id) { let old = []; await update('cfg', 'news', d => { const x = (d.list || []).find(y => y.id === id); if (!x) throw new Fail('This entry no longer exists.', 404); old = ups([x]); d.list = d.list.filter(y => y !== x); }, { create: () => ({}) }); await sweep(old); return admin(); }
export async function setAuto(on) { await update('cfg', 'news', d => { d.auto = !!on; }, { create: () => ({ auto: true, list: [] }) }); return admin(); }
async function sweep(old) { const v = await load(true), used = new Set(ups(v.list)); for (const p of new Set(old)) if (!used.has(p)) await delDoc('cover', 'n:' + p.slice(3)).catch(() => {}); }
/** an own square picture, at most 90 KB */
export async function picture(data, by) {
  data = String(data || ''); if (data.length > 130e3) throw new Fail('The picture is too big.', 413); const b = Buffer.from(data.replace(/^data:image\/(webp|jpeg);base64,/, ''), 'base64'), d = dims(b); if (!d || b.length > 92160 || d.w !== d.h || d.w < 100 || d.w > 400) throw new Fail('Choose a JPG, PNG or WebP picture.', 400);
  const id = crypto.randomBytes(8).toString('hex'); await putDoc('cover', 'n:' + id, { type: d.type, b64: b.toString('base64'), at: now(), by }, { create: true }); return { pic: 'up:' + id };
}
