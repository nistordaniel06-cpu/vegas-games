// Writes the data function for production (vgd / vgd_call) and for the preview (vgd_pv / vgd_pv_call).
// node tools/gen-sql.mjs → supabase/migrations/20261209_vgd_cashier2.sql and supabase/preview/vgd_pv.sql
import fs from 'node:fs';
const tpl = fs.readFileSync('supabase/templates/vgd_call.sql.tpl', 'utf8');
const out = (s, f) => tpl.replaceAll('__S__', s).replaceAll('__F__', f);
fs.mkdirSync('supabase/preview', { recursive: true });
fs.writeFileSync('supabase/migrations/20261209_vgd_cashier2.sql', '-- PRODUCTION (apply when cashier v2 is published; replaces 20261208_vgd_cashier): schema vgd, function public.vgd_call.\n' + out('vgd', 'vgd_call'));
fs.writeFileSync('supabase/preview/vgd_pv.sql', '-- PREVIEW ONLY (test data): schema vgd_pv, function public.vgd_pv_call. Its secret hash is set separately.\n' + out('vgd_pv', 'vgd_pv_call'));
console.log('ok');
