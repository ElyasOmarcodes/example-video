"""Pakistan provinces (Natural Earth 10 m admin-1) → web/pak.json: SVG paths in poster pixels, Balochistan
separate, the Reko Diq pin (29.13 N, 62.07 E, Chagai). usage: python3 tools/map.py <ne_10m_admin_1.shp>"""
import sys, json, math, shapefile
sf = shapefile.Reader(sys.argv[1])
F = [f[0] for f in sf.fields[1:]]
ia, iname = F.index('adm0_a3'), F.index('name')
L0, L1, B0, B1 = 60.4, 78.2, 23.4, 37.4
X0, Y0, W = 470, 120, 920
k = W / ((L1 - L0) * math.cos(math.radians(30)))
P = lambda lon, lat: ((lon - L0) * math.cos(math.radians(30)) * k + X0, (B1 - lat) * k + Y0)
out = {'prov': [], 'bal': '', 'name': {}}
for sr in sf.iterShapeRecords():
    if sr.record[ia] != 'PAK': continue
    pts, parts = sr.shape.points, list(sr.shape.parts) + [len(sr.shape.points)]
    d = ''
    for a, b in zip(parts, parts[1:]):
        ring = [P(*p) for p in pts[a:b]][::2] or [P(*pts[a])]
        d += 'M' + 'L'.join(f'{x:.1f},{y:.1f}' for x, y in ring) + 'Z'
    nm = sr.record[iname]
    if 'Balochistan' in nm or 'Baluchistan' in nm: out['bal'] = d
    else: out['prov'].append(d)
    out['name'][nm] = 1
out['pin'] = [round(v, 1) for v in P(62.07, 29.13)]
out['balLabel'] = [round(v, 1) for v in P(65.6, 28.0)]
out['h'] = round((B1 - B0) * k + Y0, 1)
json.dump(out, open('web/pak.json', 'w'))
print(list(out['name']), out['pin'], out['h'], len(out['bal']))
