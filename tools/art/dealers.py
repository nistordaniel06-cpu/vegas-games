# r37.20 the six drawn dealers (own Canva characters on a flat colour, invented, no real people) cut out, and the Omaha cover:
# python3 tools/art/dealers.py <folder with d1..d6.png, om.png>
import sys, numpy as np, cv2, os
from PIL import Image, ImageDraw, ImageFont
s = sys.argv[1]; out = 'demo-app/assets/tables/dealers/'; os.makedirs(out, exist_ok=True)
for i, n in enumerate(['roulette', 'blackjack', 'baccarat', 'holdem', 'wheel', 'poker'], 1):
    im = cv2.imread(f'{s}/d{i}.png'); im = cv2.resize(im, (1000, 1000), interpolation=cv2.INTER_AREA); key = np.median(np.concatenate([im[:60, :60].reshape(-1, 3), im[:60, -60:].reshape(-1, 3)]), 0)
    L = cv2.cvtColor(im, cv2.COLOR_BGR2LAB).astype(np.float32); K = cv2.cvtColor(np.uint8([[key]]), cv2.COLOR_BGR2LAB)[0, 0].astype(np.float32)
    d = np.linalg.norm((L - K)[..., 1:], axis=2) + np.abs(L[..., 0] - K[0]) * .25
    a = np.clip((d - 22) / 26, 0, 1); bg = (a < .5).astype(np.uint8)
    # only the background that touches the border (and closed gaps of the pure key colour) is removed
    n_, lab, st, _ = cv2.connectedComponentsWithStats(bg); edge = set(lab[0]) | set(lab[:, 0]) | set(lab[:, -1]); keep = np.isin(lab, [k for k in range(1, n_) if k not in edge and st[k, 4] < 250]); a[keep] = 1
    a = cv2.GaussianBlur(cv2.erode(a, np.ones((3, 3), np.uint8)), (0, 0), .9)
    f = im.astype(np.float32); b, g, r = f[..., 0], f[..., 1], f[..., 2]; rim = cv2.dilate((a < .98).astype(np.uint8), np.ones((9, 9), np.uint8)) > 0
    if key[1] > key[0] and key[1] > key[2]: g[rim] = np.minimum(g, np.maximum(b, r))[rim]            # green light on the edge
    else: m = np.maximum(g, np.minimum(b, r) * .55); b[rim] = np.minimum(b, m + 18)[rim]; r[rim] = np.minimum(r, np.maximum(m * 1.5, g + 40))[rim]
    o = np.dstack([b, g, r, a * 255]).clip(0, 255).astype(np.uint8); ys, xs = np.where(a > .3); o = o[ys.min():, max(0, xs.min() - 2):xs.max() + 3]
    o = cv2.resize(o, (round(o.shape[1] * 420 / o.shape[0]), 420), interpolation=cv2.INTER_AREA); cv2.imwrite(out + n + '.webp', o, [cv2.IMWRITE_WEBP_QUALITY, 82]); print(n, o.shape, os.path.getsize(out + n + '.webp'))
c = Image.open(f'{s}/om.png').convert('RGB').resize((900, 1200), Image.LANCZOS)
F = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf', 34)
for x, y, rot, col in [(317, 214, 5, (150, 20, 28)), (485, 208, -9, (150, 20, 28))]:   # two corner letters were drawn wrong: aces
    d = ImageDraw.Draw(c); bgc = c.getpixel((x + 34, y + 6)); d.ellipse((x - 19, y - 20, x + 19, y + 17), fill=bgc)
    t = Image.new('RGBA', (60, 60)); ImageDraw.Draw(t).text((30, 30), 'A', font=F, fill=col + (255,), anchor='mm'); t = t.rotate(rot, resample=Image.BICUBIC); c.paste(t, (x - 30, y - 32), t)
c = c.resize((420, 560), Image.LANCZOS); c.save('demo-app/assets/tables/omaha-cover.webp', quality=84)
# the felt alone of the poker table, so a colour chosen by the player never tints the gold studs and the leather rail
t = cv2.imread('demo-app/assets/tables/pk-table2.webp', cv2.IMREAD_UNCHANGED); H, W = t.shape[:2]; b, g, r = [t[..., i].astype(int) for i in range(3)]
m = ((r - np.maximum(b, g) > 14) & (g < 70)).astype(np.uint8); m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8)); n, lab, st, _ = cv2.connectedComponentsWithStats(m); m = (lab == lab[H // 2, W // 2]).astype(np.uint8)
c, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE); hull = cv2.convexHull(max(c, key=len)); m = cv2.fillConvexPoly(np.zeros_like(m), hull, 1); m = cv2.erode(m, np.ones((3, 3), np.uint8), iterations=2)
f = t.copy(); f[..., 3] = cv2.GaussianBlur(m * 255, (0, 0), 1); cv2.imwrite('demo-app/assets/tables/pk-felt2.webp', f, [cv2.IMWRITE_WEBP_QUALITY, 80]); print('felt', m.mean())
