// Opens a downloaded backup and rebuilds it in a separate local store file; it never writes to the live database.
//   BACKUP_PASSWORD='...' node tools/restore-backup.mjs vegas-backup-202612260215.vgbak restored.json
import fs from 'node:fs'; import crypto from 'node:crypto'; import zlib from 'node:zlib';
const [, , file, out] = process.argv; if (!file || !out || !process.env.BACKUP_PASSWORD) { console.error('Usage: BACKUP_PASSWORD=... node tools/restore-backup.mjs <file.vgbak> <restored.json>'); process.exit(2); }
const [head, ...lines] = fs.readFileSync(file, 'utf8').trim().split('\n'), H = JSON.parse(head), key = crypto.scryptSync(process.env.BACKUP_PASSWORD, 'vegas-games-backup:' + H.id, 32);
const z = Buffer.concat(lines.map(s => { const b = Buffer.from(s, 'base64'), d = crypto.createDecipheriv('aes-256-gcm', key, b.subarray(0, 12)); d.setAuthTag(b.subarray(12, 28)); return Buffer.concat([d.update(b.subarray(28)), d.final()]); }));
if (crypto.createHash('sha256').update(z).digest('hex') !== H.sha) throw new Error('The file is damaged.');
const { at, cols } = JSON.parse(zlib.gunzipSync(z)), docs = {}, iso = new Date(at).toISOString(); let n = 0;
for (const [col, rows] of Object.entries(cols)) for (const r of rows) { docs[col + '\u0000' + r.id] = { col, id: r.id, data: r.data, version: 1, created_at: iso, updated_at: iso }; n++; }
const c = v => Math.round((Number(v) || 0) * 100), m = cols.player.reduce((t, r) => ({ cash: t.cash + c(r.data.cash), bonus: t.bonus + c(r.data.bonus), reserved: t.reserved + c(r.data.reserved), players: t.players + 1 }), { cash: 0, bonus: 0, reserved: 0, players: 0 });
if (JSON.stringify(m) !== JSON.stringify(H.money)) throw new Error('The money does not add up: ' + JSON.stringify([m, H.money]));
fs.writeFileSync(out, JSON.stringify({ docs, events: [], audit: [], seq: 0 })); console.log(`Restored ${n} records, ${m.players} players. Cash €${(m.cash / 100).toFixed(2)}, bonus €${(m.bonus / 100).toFixed(2)}, reserved €${(m.reserved / 100).toFixed(2)}: equal to the original.`);
