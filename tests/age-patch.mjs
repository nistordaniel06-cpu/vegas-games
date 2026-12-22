// Older UI tests were written before the 18+ entry check: this makes every browser context they open start as "confirmed 18+".
import { chromium } from 'playwright-core';
const launch = chromium.launch.bind(chromium);
chromium.launch = async o => {
  const b = await launch(o), nc = b.newContext.bind(b);
  b.newContext = async o2 => { const c = await nc(o2); await c.addInitScript(() => { try { localStorage.setItem('vg-age', 'true'); localStorage.setItem('vg-terms', '"9999"'); localStorage.setItem('vg-news', '9999'); } catch {} }); return c; };
  return b;
};
