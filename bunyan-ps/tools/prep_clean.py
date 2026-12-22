"""Clean originals (owner's Higgsfield account) -> film/assets/img. python prep_clean.py <download dir> <out dir>"""
import cv2, numpy as np, sys
I, O = sys.argv[1] + '/', sys.argv[2] + '/'; J = [cv2.IMWRITE_JPEG_QUALITY, 92]
for n, k, w in [('software', '12', 2200), ('web', '11', 2200), ('mobile', '10', 2200), ('network', '03', 2200), ('security', '09', 2200), ('ai', '08', 2200), ('cloud', '07', 2200), ('support', '06', 2200), ('glass', '04', 2000), ('glass2', '05', 2000), ('wall', '13', 2200)]:
    im = cv2.imread(I + k + '.png'); im = cv2.resize(im, (w, round(im.shape[0] * w / im.shape[1])), interpolation=cv2.INTER_AREA); cv2.imwrite(f'{O}h_{n}.jpg', im, J)
    b = np.concatenate([im[:40, :40].reshape(-1, 3), im[:40, -40:].reshape(-1, 3)]).mean(0)[::-1].astype(int); print(n, im.shape, 'corner rgb', b)
# the wide door poster plate: find the lit bricks, make an unlit plate and one sprite per brick
im = cv2.imread(I + '01.png'); W = 4320; im = cv2.resize(im, (W, 2430), interpolation=cv2.INTER_AREA); q = W / 1920
hsv = cv2.cvtColor(cv2.GaussianBlur(im, (0, 0), 3), cv2.COLOR_BGR2HSV); m = ((hsv[..., 0] > 60) & (hsv[..., 0] < 95) & (hsv[..., 1] > 120) & (hsv[..., 2] > 62)).astype(np.uint8)
m[int(215 * q):, int(1215 * q):int(1700 * q)] = 0; m[:, int(1230 * q):int(1590 * q)] = 0; m[int(795 * q):] = 0
m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((15, 15), np.uint8)); n, _, st, _ = cv2.connectedComponentsWithStats(m); B = [s for s in st[1:] if s[4] > 1200 and s[2] < 200 and s[3] < 110]
print('bricks', [[round(v / q) for v in s[:4]] for s in B])
un = im.astype(np.float32); meta = []; yy, xx = np.mgrid[0:im.shape[0], 0:im.shape[1]].astype(np.float32)
for i, (x, y, w, h, _) in enumerate(sorted(B, key=lambda s: s[0])):
    pad = 70; x1, y1, x2, y2 = max(0, x - pad * 2), max(0, y - pad * 2), min(W, x + w + pad * 2), min(2430, y + h + pad * 2)
    X, Y = xx[y1:y2, x1:x2], yy[y1:y2, x1:x2]; dx = np.maximum(np.maximum(x + 6 - X, X - (x + w - 6)), 0); dy = np.maximum(np.maximum(y + 6 - Y, Y - (y + h - 6)), 0); g = np.exp(-(dx ** 2 + dy ** 2) / (2 * 34 ** 2))
    r = un[y1:y2, x1:x2]; ring = r[(g > .02) & (g < .12)].mean(0); lum = r.mean(2, keepdims=True); lum = lum / max(1, lum[g > .9].mean())
    inner = np.clip(lum * .8 + .2, 0, 1.3) * ring; cv2.imwrite(f'{O}lit{i}.png', np.dstack([im[y1:y2, x1:x2], (g * 255).astype(np.uint8)])); un[y1:y2, x1:x2] = r * (1 - g[..., None]) + inner * g[..., None]
    meta.append([round(float(v) / q, 1) for v in (x1, y1, x2 - x1, y2 - y1)] + [round((x + w / 2) / q), round((y + h / 2) / q)])
print('LIT', meta); cv2.imwrite(O + 'door.jpg', np.clip(un, 0, 255).astype(np.uint8), J)
cv2.imwrite(sys.argv[3], cv2.resize(np.clip(un, 0, 255).astype(np.uint8), (1920, 1080), interpolation=cv2.INTER_AREA)[:, 0:1920]); cv2.imwrite(sys.argv[3].replace('.', '_c.'), im[int(230 * q):int(830 * q), int(1160 * q):int(1760 * q)])
