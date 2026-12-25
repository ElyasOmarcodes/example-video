"""Kabul province districts (geoBoundaries ADM2, CC BY 4.0) -> web/map.js. usage: python3 -I tools/map.py <adm2.geojson> <out.js>"""
import json, sys, math
D = ['Qarabagh','Istalif','Farza','Guldara','Kalakan','Mir Bacha Kot','Shakardara','Paghman','Dih Sabz','Kabul','Bagrami','Surobi','Khaki Jabbar','Musayi','Chahar Asyab']
out = []
for f in json.load(open(sys.argv[1]))['features']:
    g, n = f['geometry'], f['properties']['shapeName']
    P = [g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']
    r = max(P, key=lambda p: len(p[0]))[0]
    cx = sum(p[0] for p in r) / len(r)
    if n in D and 68.6 < cx < 70 and 34.2 < sum(p[1] for p in r) / len(r) < 35:
        out.append({'n': n, 'p': [[round((x - 69.3) * math.cos(math.radians(34.6)), 4), round(y - 34.6, 4)] for x, y in r]})
print(sorted(o['n'] for o in out))
open(sys.argv[2], 'w').write('window.MAP=' + json.dumps(out, separators=(',', ':')) + ';')
