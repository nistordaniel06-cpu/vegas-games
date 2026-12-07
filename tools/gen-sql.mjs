// Writes the data function for production (vgd / vgd_call) and for the preview (vgd_pv / vgd_pv_call).
// node tools/gen-sql.mjs → supabase/migrations/20261210_vgd_tables.sql and supabase/preview/vgd_pv.sql
import fs from 'node:fs';
const tpl = fs.readFileSync('supabase/templates/vgd_call.sql.tpl', 'utf8');
const out = (s, f) => tpl.replaceAll('__S__', s).replaceAll('__F__', f);
fs.mkdirSync('supabase/preview', { recursive: true });
// 20261209 (cashier v2) is applied in production; this version adds put_many for the table games
fs.writeFileSync('supabase/migrations/20261210_vgd_tables.sql', '-- PRODUCTION (apply when the table games are published; replaces 20261209_vgd_cashier2): schema vgd, function public.vgd_call.\n' + out('vgd', 'vgd_call'));
fs.writeFileSync('supabase/preview/vgd_pv.sql', '-- PREVIEW ONLY (test data): schema vgd_pv, function public.vgd_pv_call. Its secret hash is set separately.\n' + out('vgd_pv', 'vgd_pv_call'));
console.log('ok');
