# r37.21 Vegas Derby, Reel Bingo, Red Dog, Vegas Stud: covers, scenes and the six horses (one own Canva drawing, recoloured):
# python3 tools/art/instant5.py <folder with c1..c4, s1..s4, horse .png>
import sys, cv2, numpy as np, os
s = sys.argv[1]; q = lambda n: [cv2.IMWRITE_WEBP_QUALITY, n]; T = 'demo-app/assets/tables/'; I = 'demo-app/assets/instant/'
for i, n in enumerate(['derby', 'rbingo', 'reddog', 'stud'], 1):
    c = cv2.resize(cv2.imread(f'{s}/c{i}.png'), (420, 560), interpolation=cv2.INTER_AREA); cv2.imwrite(T + n + '-cover.webp', c, q(82))
    b = cv2.resize(cv2.imread(f'{s}/s{i}.png'), (720, 1280), interpolation=cv2.INTER_AREA); cv2.imwrite(I + n + '-scene.webp', b, q(76)); print(n, os.path.getsize(T + n + '-cover.webp'), os.path.getsize(I + n + '-scene.webp'))
im = cv2.imread(f'{s}/horse.png').astype(np.float32); b, g, r = [im[..., i] for i in range(3)]
ex = g - np.maximum(r, b); a = np.clip(1 - (ex - 30) / 70, 0, 1); a = cv2.GaussianBlur(a, (0, 0), 1); g2 = np.minimum(g, np.maximum(r, b) * 1.02); im = np.dstack([b, g2, r])
hsv = cv2.cvtColor(im.clip(0, 255).astype(np.uint8), cv2.COLOR_BGR2HSV).astype(np.float32); h, sa, v = [hsv[..., i] for i in range(3)]; H = im.shape[0]
red = ((h < 5) | (h > 172)) & (sa > 130) & (np.arange(H)[:, None] < H * .5); red = cv2.GaussianBlur(cv2.morphologyEx(red.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8)).astype(np.float32), (0, 0), 1.5)
coat = ((h >= 4) & (h < 24) & (sa > 70)); coat = cv2.GaussianBlur(cv2.morphologyEx(coat.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8)).astype(np.float32), (0, 0), 1.5) * (1 - red)
def tint(m, col, k=1.0, base=None):   # keeps light and shade, takes the colour
    L = im.mean(2) / 255; L = (L / (np.percentile(L[m > .5], 80) + 1e-6)).clip(0, 1.5)[..., None]; c = np.array(col, np.float32)[None, None]; return np.where(L < 1, c * L, c + (255 - c) * (L - 1)) * k
S = [(40, 30, 225), (225, 105, 25), (25, 200, 250), (70, 170, 30), (200, 50, 150), (235, 235, 235)]; C = [None, (45, 52, 70), (150, 150, 158), (60, 95, 165), (38, 36, 42), (120, 175, 225)]
ys, xs = np.where(a > .3); y0, y1, x0, x1 = ys.min() - 4, ys.max() + 4, xs.min() - 4, xs.max() + 4
for i in range(6):
    o = im * (1 - red[..., None]) + tint(red, S[i]) * red[..., None]
    if C[i]: o = o * (1 - coat[..., None]) + tint(coat, C[i]) * coat[..., None]
    o = np.dstack([o, a * 255]).clip(0, 255).astype(np.uint8)[max(0, y0):y1, max(0, x0):x1]; o = cv2.resize(o, (300, round(300 * o.shape[0] / o.shape[1])), interpolation=cv2.INTER_AREA); cv2.imwrite(f'{I}horse{i + 1}.webp', o, q(80)); print(i + 1, o.shape, os.path.getsize(f'{I}horse{i + 1}.webp'))
