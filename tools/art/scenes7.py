# r37.19 scenes of baccarat, casino hold'em and the poker room, and the poker table cut from its green background (own Canva art):
# python3 tools/art/scenes7.py <folder with t1..t4.png>
import sys, numpy as np, cv2
s = sys.argv[1]; A = 'demo-app/assets/tables/'
for i, n in enumerate(['ba-scene', 'ch-scene', 'pk-scene'], 1): cv2.imwrite(A + n + '.webp', cv2.resize(cv2.imread(f'{s}/t{i}.png'), (810, 1440), interpolation=cv2.INTER_AREA), [cv2.IMWRITE_WEBP_QUALITY, 78])
im = cv2.imread(f'{s}/t4.png'); b, g, r = [im[..., i].astype(np.int16) for i in range(3)]
k = ((g - np.maximum(b, r)) > 45).astype(np.uint8); n, lab, st, _ = cv2.connectedComponentsWithStats(1 - k); m = (lab == 1 + st[1:, 4].argmax()).astype(np.uint8)
c, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE); m = cv2.drawContours(np.zeros_like(m), c, -1, 1, -1)
m = cv2.erode(m, np.ones((3, 3), np.uint8), iterations=2); a = cv2.GaussianBlur(m * 255, (0, 0), 1.2); g = np.minimum(g, np.maximum(b, r) + 4)
ys, xs = np.where(m); o = np.dstack([b, g, r, a]).astype(np.uint8)[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
o = cv2.resize(o, (720, round(o.shape[0] * 720 / o.shape[1])), interpolation=cv2.INTER_AREA); cv2.imwrite(A + 'pk-table2.webp', o, [cv2.IMWRITE_WEBP_QUALITY, 84]); print(o.shape)
