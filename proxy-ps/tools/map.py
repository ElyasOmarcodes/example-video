"""Afghanistan provinces + neighbours from Natural Earth admin-1 (10m) -> assets/js/map.js
Projection: equirectangular scaled by cos(34deg), fitted to a 1000 px wide box for Afghanistan."""
import sys, json, math
import shapefile
SHP = sys.argv[1]; OUT = sys.argv[2]
r = shapefile.Reader(SHP, encoding='utf-8')
F = [f[0] for f in r.fields[1:]]
iA3 = F.index('adm0_a3'); iN = F.index('name'); iNen = F.index('name_en') if 'name_en' in F else iN
LAT0 = math.radians(34.0); K = math.cos(LAT0)
LON0, LON1, LAT_S, LAT_N = 60.4, 75.1, 29.3, 38.6
W = 1000.0; S = W / ((LON1 - LON0) * K); H = (LAT_N - LAT_S) * S
def P(lon, lat): return ((lon - LON0) * K * S, (LAT_N - lat) * S)
def dp(pts, eps):
    if len(pts) < 3: return pts
    a, b = pts[0], pts[-1]; dmax, idx = 0, 0
    ax, ay = a; bx, by = b; L = math.hypot(bx - ax, by - ay) or 1e-9
    for i in range(1, len(pts) - 1):
        px, py = pts[i]
        d = abs((bx - ax) * (ay - py) - (ax - px) * (by - ay)) / L
        if d > dmax: dmax, idx = d, i
    if dmax > eps: return dp(pts[:idx + 1], eps)[:-1] + dp(pts[idx:], eps)
    return [a, b]
def path(shape, eps=0.6, minlen=4):
    d = []; parts = list(shape.parts) + [len(shape.points)]
    for k in range(len(parts) - 1):
        ring = [P(*p) for p in shape.points[parts[k]:parts[k + 1]]]
        if len(ring) < 4: continue
        mid = len(ring) // 2  # closed ring: simplify the two halves (start == end breaks the chord test)
        ring = dp(ring[:mid + 1], eps)[:-1] + dp(ring[mid:], eps)
        if len(ring) < minlen: continue
        d.append('M' + 'L'.join(f'{x:.1f},{y:.1f}' for x, y in ring) + 'Z')
    return ''.join(d)
NB = set()  # Afghanistan alone: a printed cut-out, no neighbour borders
prov = []; nb = {}
for sr in r.iterShapeRecords():
    rec = sr.record; a3 = rec[iA3]
    if a3 != 'AFG' and a3 not in NB: continue
    bx = sr.shape.bbox
    if bx[2] < 52 or bx[0] > 82 or bx[3] < 24 or bx[1] > 44: continue
    if a3 == 'AFG':
        d = path(sr.shape)
        xs = [P(*p)[0] for p in sr.shape.points]; ys = [P(*p)[1] for p in sr.shape.points]
        # area-weighted centroid of the largest ring
        pts = [P(*p) for p in sr.shape.points[sr.shape.parts[0]:(list(sr.shape.parts)+[len(sr.shape.points)])[1]]]
        A = cx = cy = 0
        for i in range(len(pts) - 1):
            x0, y0 = pts[i]; x1, y1 = pts[i + 1]; c = x0 * y1 - x1 * y0
            A += c; cx += (x0 + x1) * c; cy += (y0 + y1) * c
        A *= 0.5; cx /= (6 * A); cy /= (6 * A)
        prov.append({'n': rec[iNen], 'd': d, 'c': [round(cx, 1), round(cy, 1)]})
    else:
        nb.setdefault(a3, []).append(path(sr.shape, eps=1.2))
prov.sort(key=lambda p: p['n'])
kab = [round(v, 1) for v in P(69.2075, 34.5553)]
data = {'w': round(W, 1), 'h': round(H, 1), 'prov': prov, 'nb': {k: ''.join(v) for k, v in nb.items()}, 'kabul': kab}
open(OUT, 'w').write('window.HKMAP=' + json.dumps(data, separators=(',', ':')) + ';\n')
print(len(prov), 'provinces', {k: len(v) for k, v in data['nb'].items()}, 'size', round(W), round(H), 'kabul', kab)
