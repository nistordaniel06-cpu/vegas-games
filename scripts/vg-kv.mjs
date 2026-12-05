// Storage: api/club.js keeps its storage calls, but they now go through api/_kv.js (Supabase,
// with the old Vercel Blob store as a fallback for records not moved yet).
import {readFileSync,writeFileSync} from 'node:fs';
const f='api/club.js';let s=readFileSync(f,'utf8');
if(!s.includes('from"./_kv.js"')){
 const n=s.split('from"@vercel/blob"').length-1;
 if(n!==1)throw Error('vg-kv: '+f+' storage import matches '+n);
 s=s.replace('from"@vercel/blob"','from"./_kv.js"');writeFileSync(f,s);
}
console.log('Storage: Supabase, with the old Blob store as fallback.');
