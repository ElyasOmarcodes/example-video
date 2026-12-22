"""Clean plates and mattes from the owner's BunyanCode posters -> film/assets/img. Run: python prep_art.py <uploads dir> <out dir>"""
import cv2, numpy as np, sys
U, O = sys.argv[1] + '/', sys.argv[2] + '/'
rd = lambda n: cv2.imread(U + n)
# ---- door plate from the 9:16 poster (4K): rows between the bismillah and the headline
v = rd('916753f1-image.webp'); f = v.shape[1] / 1125; print('vertical', v.shape)
y0 = int(345 * f); d = v[y0:int(1290 * f)].copy(); P = lambda x, y: (int(x * f), int(y * f) - y0)
# remove the centre mark: every column is refilled from just above and below it, so door stiles stay straight
xa, ya = P(481, 880); xb, yb = P(645, 1100)
top = d[ya - 12:ya].astype(np.float32).mean(0)[xa:xb]; bot = d[yb:yb + 12].astype(np.float32).mean(0)[xa:xb]
k = np.linspace(0, 1, yb - ya)[:, None, None]; k = k * k * (3 - 2 * k)
fill = top[None] * (1 - k) + bot[None] * k
rng = np.random.default_rng(3); fill += cv2.GaussianBlur(rng.normal(0, 1, fill.shape).astype(np.float32), (0, 0), 1.2) * 2
m = np.zeros(d.shape[:2], np.float32); m[ya + 14:yb - 14, xa + 10:xb - 10] = 1; m = cv2.GaussianBlur(m, (0, 0), 6)[ya:yb, xa:xb, None]
d[ya:yb, xa:xb] = np.clip(d[ya:yb, xa:xb] * (1 - m) + fill * m, 0, 255).astype(np.uint8)
S = 1920 / 1125
plate = cv2.resize(d, (2160, int(d.shape[0] * 2160 / d.shape[1])), interpolation=cv2.INTER_AREA)
# glowing bricks (poster coordinates of their centres)
B = [(227, 528), (831, 528), (126, 807), (931, 807), (92, 982), (1033, 932), (227, 1132), (931, 1206)]
q = 2160 / 1125; unlit = plate.astype(np.float32); meta = []
for i, (cx, cy) in enumerate(B):
    X, Y = cx * q, (cy - 345) * q; w, h = 40 * q, 22 * q
    yy, xx = np.mgrid[0:plate.shape[0], 0:plate.shape[1]]
    g = np.exp(-(np.maximum(np.abs(xx - X) - w * .85, 0) ** 2 + np.maximum(np.abs(yy - Y) - h * .7, 0) ** 2) / (2 * (13 * q) ** 2))
    wall = unlit * [.55, .30, .55] * .42 + np.array([14, 9, 5])
    unlit = unlit * (1 - g[..., None]) + wall * g[..., None]
    px, py = int(100 * q / 1), int(70 * q)
    x1, y1 = max(0, int(X - px)), max(0, int(Y - py)); x2, y2 = min(2160, int(X + px)), min(plate.shape[0], int(Y + py))
    a = (g[y1:y2, x1:x2] * 255).astype(np.uint8)
    cv2.imwrite(f'{O}lit{i}.png', np.dstack([plate[y1:y2, x1:x2], a])); meta.append([round(x1 * 1920 / 2160, 1), round(y1 * 1920 / 2160, 1), round((x2 - x1) * 1920 / 2160, 1), round((y2 - y1) * 1920 / 2160, 1)])
cv2.imwrite(O + 'door.jpg', np.clip(unlit, 0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 93])
print('plate', plate.shape, 'world h', plate.shape[0] * 1920 / 2160, 'lit', meta)
# ---- bismillah matte
w = rd('4d66d244-image.webp'); f = w.shape[1] / 2000
b = w[int(300 * f):int(392 * f), int(870 * f):int(1165 * f)].astype(np.float32); b[int(80 * f):, int(160 * f):int(230 * f)] = 0
al = np.clip((b.min(2) - 75) / 120, 0, 1); b2 = cv2.resize(al, None, fx=2, fy=2, interpolation=cv2.INTER_CUBIC)
b2 = np.clip((b2 - .3) / .4, 0, 1); o = np.zeros(b2.shape + (4,), np.uint8); o[..., :3] = (236, 250, 212); o[..., 3] = (b2 * 255).astype(np.uint8); cv2.imwrite(O + 'bism.png', o); print('bism', o.shape)
# ---- wordmark matte (white "Bunyan", mint "Code") from the brand card
c = rd('9fc290cd-image.png').astype(np.float32); s = 2184 / 2000
r = c[int(745 * s):int(890 * s), int(618 * s):int(1385 * s)]
al = np.clip((r[..., 1] - 85) / 130, 0, 1); al = np.clip(al * 1.12 - .06, 0, 1)
split = int((1053 - 618) * s); o = np.zeros(al.shape + (4,), np.uint8); o[..., :3] = (255, 255, 255); o[:, split:, :3] = (179, 232, 15); o[..., 3] = (al * 255).astype(np.uint8)
cv2.imwrite(O + 'word.png', o); print('word', o.shape, split)
# ---- hero art crops of the eight services (area without poster lettering)
q = 2160 / 1600
for n, k_, (x0, y0_, x1, y1_) in [('software', '9c645ebe', (260, 178, 1340, 800)), ('web', '18786981', (110, 178, 1300, 800)), ('mobile', 'b2b92e77', (270, 178, 1290, 800)), ('network', '4261b5b1', (60, 178, 1560, 800)),
                              ('security', '94bd7148', (180, 178, 1420, 800)), ('ai', '2762617f', (340, 178, 1300, 800)), ('cloud', '233d479d', (240, 178, 1340, 800)), ('support', '66a05d73', (260, 178, 1440, 800))]:
    im = rd(k_ + '-image.png')[int(y0_ * q):int(y1_ * q), int(x0 * q):int(x1 * q)]; cv2.imwrite(f'{O}art_{n}.jpg', im, [cv2.IMWRITE_JPEG_QUALITY, 92]); print(n, im.shape)
