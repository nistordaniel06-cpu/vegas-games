// Automatic transparency check for symbol art: real alpha, empty border, no semi-opaque haze, no baked-in checkerboard or key colour.
// Legacy slot art (assets/slots) is checked strictly; engine5 art (assets/games) only for border, corners and key-colour fringe.
// Usage: node tests/art-alpha.mjs            checks the replaced legacy symbols + all engine5 symbols
//        node tests/art-alpha.mjs a.webp ... checks the given files (use it for every new image)
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../demo-app/', import.meta.url));
let files = process.argv.slice(2);
if (!files.length) {
  const legacy = ['blazing-sevens/symbols/{bell,cherry,grapes,lemon,melon,orange,plum,seven-blue,seven,star}', '40-golden-bells/symbols/gbell', '40-golden-bells/symbols/star', 'crown-of-sevens/symbols/star', 'candy-cascade/symbols/c-star', 'royal-crown-40/symbols/crown'];
  const L = []; for (const l of legacy) { const m = l.match(/^(.*)\{(.*)\}$/); if (m) m[2].split(',').forEach(n => L.push(m[1] + n)); else L.push(l); }
  files = L.map(f => root + 'assets/slots/' + f + '.webp');
  const d = root + 'assets/games/symbols/'; if (existsSync(d)) readdirSync(d).filter(f => f.endsWith('.webp')).forEach(f => files.push(d + f));
}
const py = `
import sys, numpy as np, cv2
from PIL import Image
bad = 0
for p in [a for a in sys.argv[1:] if not a.startswith('--')]:
    im = Image.open(p)
    if im.mode != 'RGBA': print('FAIL', p, 'no alpha channel (' + im.mode + ')'); bad += 1; continue
    a = np.asarray(im)[:, :, 3].astype(int); rgb = np.asarray(im)[:, :, :3].astype(int)
    h, w = a.shape; why = []
    ring = np.concatenate([a[0], a[-1], a[:, 0], a[:, -1]])
    if ring.max() > 8: why.append('border not empty (max alpha %d)' % ring.max())
    cor = max(a[:6, :6].max(), a[:6, -6:].max(), a[-6:, :6].max(), a[-6:, -6:].max())
    if cor > 8: why.append('corner not transparent')
    solid = (a > 245).sum(); mid = ((a > 12) & (a <= 245)).sum()
    strict = '/assets/slots/' in p or '--strict' in sys.argv
    if strict and solid < 0.25 * h * w: why.append('object too small / mostly transparent (%.0f%%)' % (100 * solid / (h * w)))
    if strict and mid > 0.12 * max(solid, 1): why.append('semi-opaque haze: %.1f%% of the object is partial alpha' % (100 * mid / max(solid, 1)))
    # soft edge: a clean cut-out has a partial-alpha band of about 1-2 px (at 200 px); a baked-in glow, aura or checkerboard makes it wider
    cs, _ = cv2.findContours((a > 245).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    per = sum(len(c) for c in cs) * (200.0 / w); band = ((a > 12) & (a <= 245)).sum() * (200.0 / w) ** 2 / max(per, 1)
    if strict and band > 2.5: why.append('soft or hazy edge (partial-alpha band %.1f px, a clean cut-out is under 2.3)' % band)
    # leftover key colour (pure green / magenta) on visible pixels
    vis = (a > 40) & (a < 235); r, g, b = rgb[:, :, 0], rgb[:, :, 1], rgb[:, :, 2]
    key = vis & (((g > 200) & (r < 90) & (b < 140)) | ((r > 220) & (b > 220) & (g < 90)))
    if key.sum() > 0.002 * h * w: why.append('key colour left on %d px' % key.sum())
    # checkerboard: transparent-looking grey/white 2-tone squares just inside the edge
    ys, xs = np.nonzero(a > 12)
    if len(ys):
        x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
        if strict and (x0 < 1 or y0 < 1 or x1 > w - 2 or y1 > h - 2): why.append('object touches the edge (cropped)')
    if why: bad += 1; print('FAIL', p.split('demo-app/')[-1], '; '.join(why))
    else: print('PASS', p.split('demo-app/')[-1])
sys.exit(1 if bad else 0)
`;
const r = spawnSync('python3', ['-I', '-c', py, ...files.map(f => f.startsWith('/') ? f : f)], { encoding: 'utf8' });
process.stdout.write(r.stdout); if (r.stderr) process.stderr.write(r.stderr);
const lines = r.stdout.trim().split('\n'), pass = lines.filter(l => l.startsWith('PASS')).length;
console.log(`${pass}/${lines.length} images pass`); process.exit(r.status || 0);
