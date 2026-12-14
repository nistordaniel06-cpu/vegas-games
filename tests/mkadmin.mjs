// Creates the local test admin (e2eowner / Owner123x, role owner) in the VGD_LOCAL_FILE store. Stop the dev server first.
// VGD_LOCAL_FILE=/tmp/s30/db.json node tests/mkadmin.mjs
import { getDoc, putDoc } from '../demo-app/api/_db.js';
import { hashPw, randHex } from '../demo-app/api/_core.js';
if (!(await getDoc('admin', 'e2eowner'))) {
  const salt = randHex(16);
  await putDoc('admin', 'e2eowner', { username: 'e2eowner', role: 'owner', salt, pass: await hashPw('Owner123x', salt), created: Date.now(), disabled: false, mustChange: false });
  console.log('created e2eowner');
} else console.log('e2eowner exists');
