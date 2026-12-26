# r37.17 the buttons of all games (Canva art): cuts b0..b4.png into assets/ui/btn/<gold|red|dark|green>{,-s}.webp and round.webp.
# -s = without the diamond, for small buttons. Used as border-image with 0 vertical slice: the caps keep their shape, the middle stretches.
import sys, os, numpy as np, cv2
src, out = sys.argv[1], 'demo-app/assets/ui/btn'; os.makedirs(out, exist_ok=True)
def cut(p, mag):
    im = cv2.imread(p).astype(np.int16); h, w = im.shape[:2]; bg = np.median(im[:12].reshape(-1, 3), 0)
    d = np.abs(im - bg).sum(2); hue = (np.minimum(im[..., 0], im[..., 2]) - im[..., 1]) if mag else (im[..., 1] - np.maximum(im[..., 0], im[..., 2]))
    k = ((d < 150) | (hue > 60)).astype(np.uint8); n, lab = cv2.connectedComponents(k); m = (lab != lab[2, 2]).astype(np.uint8)
    n, lab, st, _ = cv2.connectedComponentsWithStats(m); m = (lab == 1 + st[1:, 4].argmax()).astype(np.uint8)
    m = cv2.erode(m, np.ones((3, 3), np.uint8), iterations=2); a = cv2.GaussianBlur(m.astype(np.float32), (0, 0), 1.1)
    b, g, r = [im[..., i].astype(np.float32) for i in range(3)]
    if mag: b = np.minimum(b, np.maximum(g, 0))
    else: g = np.minimum(g, np.maximum(r, b))
    ys, xs = np.where(m); y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    return np.dstack([b, g, r, a * 255]).clip(0, 255).astype(np.uint8)[y0:y1, x0:x1]
def save(im, name, H):
    w = round(im.shape[1] * H / im.shape[0]); p = im.astype(np.float32); p[..., :3] *= p[..., 3:] / 255
    p = cv2.resize(p, (w, H), interpolation=cv2.INTER_AREA); a = np.maximum(p[..., 3:], 1); p[..., :3] = p[..., :3] * 255 / a
    cv2.imwrite(f'{out}/{name}.webp', p.clip(0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 88]); print(name, w, H, os.path.getsize(f'{out}/{name}.webp'))
for i, (n, mag) in enumerate([('gold', 1), ('red', 0), ('dark', 0), ('green', 1)]):
    im = cut(f'{src}/b{i}.png', mag)
    if n == 'red': im[..., 1] = (im[..., 1] * .86).astype(np.uint8); hsv = cv2.cvtColor(im[..., :3], cv2.COLOR_BGR2HSV).astype(np.int16); f = (hsv[..., 1] > 150) & ((hsv[..., 0] < 9) | (hsv[..., 0] > 172)); hsv[..., 0][f] = 178; hsv[..., 2][f] = hsv[..., 2][f] * 80 // 100; im[..., :3] = cv2.cvtColor(hsv.astype(np.uint8), cv2.COLOR_HSV2BGR)
    save(im, n, 128)
    # small one: the rows of the diamond are taken out, the two parts melt into each other
    h = im.shape[0]; c = {'gold': .47, 'red': .49, 'dark': .48, 'green': .5}[n]; q = {'dark': .17}.get(n, .1); t, b = int(h * (c - q)), int(h * (c + q)); f = 10
    A, Bb = im[:t + f].astype(np.float32), im[b - f:].astype(np.float32); w = np.linspace(0, 1, 2 * f)[:, None, None]
    o = np.vstack([A[:-2 * f], A[-2 * f:] * (1 - w) + Bb[:2 * f] * w, Bb[2 * f:]]); 
    if n == 'dark': xs = np.where(o[o.shape[0] // 2, :, 3] > 128)[0]; xs2 = np.where(o[:, :, 3].max(0) > 128)[0]; o = o[:, xs2.min():xs2.max() + 1]
    save(o.astype(np.uint8), n + '-s', 96)
save(cut(f'{src}/b4.png', 0), 'round', 160)
