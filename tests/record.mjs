// Record spins: node rec.mjs <label> <port>
import {chromium} from 'playwright-core';
import './age-patch.mjs';
const [label, port] = process.argv.slice(2), U = `http://localhost:${port}/`;
const b = await chromium.launch({executablePath:'/usr/bin/google-chrome'});
for (const [w,h] of [[360,800],[393,873]]) {
  const ctx = await b.newContext({viewport:{width:w,height:h}, deviceScaleFactor:2, recordVideo:{dir:`/tmp/rec/${label}-${w}`, size:{width:w,height:h}}});
  const p = await ctx.newPage();
  // practice (demo)
  await p.goto(U+'#/game/super-hot-20?demo'); await p.waitForTimeout(1200);
  for (let i=0;i<3;i++){ await p.click('[data-spin]'); await p.waitForTimeout(2600); }
  // account with 2 s server delay
  await p.route('**/api/play', async r => { const body = r.request().postData()||''; if (body.includes('"spin"')) await new Promise(x=>setTimeout(x,2000)); r.continue(); });
  await p.goto(U+'#/auth?tab=register'); await p.waitForTimeout(500);
  const u='rec'+w+label.replace(/\W/g,''); await p.fill('[name=username]',u); await p.fill('[name=email]',u+'@x.io'); await p.fill('#pw','Secret123'); await p.fill('#pw2','Secret123'); await p.fill('[name=dob]', '1990-01-01'); await p.check('[name=adult]'); await p.click('[type=submit]'); await p.waitForTimeout(1200);
  await p.goto(U+'#/game/super-hot-20'); await p.waitForTimeout(1200);
  for (let i=0;i<2;i++){ await p.click('[data-spin]'); await p.waitForTimeout(4200); }
  await ctx.close();
}
await b.close(); console.log('ok');
