"""data/timeline.json -> film/index.html, assets/js/data.js, assets/js/icons.js (only the Lucide icons the scenes use)."""
import json, re, os, sys, glob
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); F = R + '/film'
T = json.load(open(R + '/data/timeline.json')); W, H, D = 1920, 1080, T['duration']
sc = {**T['under'], **T['scenes'], **T['over']}
open(F + '/assets/js/data.js', 'w').write('window.BKD=' + json.dumps({'sc': sc, 'dur': D}) + ';\n')
src = ''.join(open(f, encoding='utf8').read() for f in glob.glob(F + '/compositions/*.html'))
names = {n for n in re.findall(r'"([a-z][a-z0-9-]+)"', src) if len(sys.argv) > 1 and os.path.exists(f'{sys.argv[1]}/{n}.svg')}
if len(sys.argv) > 1:
    ic = {}
    for n in sorted(names):
        s = open(f'{sys.argv[1]}/{n}.svg').read(); ic[n] = re.sub(r'\s+', ' ', re.sub(r'<!--.*?-->|class="[^"]*"|width="24"|height="24"', '', s, count=0, flags=re.S)).replace('> <', '><').strip()
    open(F + '/assets/js/icons.js', 'w').write('/* Lucide icons, ISC licence */\nwindow.BKI=' + json.dumps(ic) + ';\n')
ln = []
for i, (k, (a, d)) in enumerate(sc.items()):
    if os.path.exists(f'{F}/compositions/{k}.html'):
        ln.append(f'      <div id="{k}" data-composition-id="{k}" data-composition-src="compositions/{k}.html" data-start="{a}" data-duration="{d}" data-track-index="{0 if k in T["under"] else 3 if k in T["over"] else 1 + i % 2}" data-track-kind="graphics" data-width="{W}" data-height="{H}"></div>')
aud = f'      <audio id="mix" class="clip" src="assets/audio/mix.wav" data-start="0" data-duration="{D}" data-track-index="8" data-volume="1"></audio>' if os.path.exists(F + '/assets/audio/mix.wav') else ''
open(F + '/index.html', 'w', encoding='utf8').write(f'''<!doctype html>
<html lang="ps">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width={W}, height={H}" />
    <title>BunyanCode — Grand opening</title>
    <script src="assets/js/gsap.min.js"></script>
    <script src="assets/js/data.js"></script>
    <script src="assets/js/icons.js"></script>
    <script src="assets/js/kit.js"></script>
    <link rel="stylesheet" href="assets/css/bk.css" />
    <style>
      html, body {{ margin: 0; width: {W}px; height: {H}px; overflow: hidden; background: #02131a; }}
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="{D}" data-width="{W}" data-height="{H}">
{chr(10).join(ln)}
{aud}
    </div>
    <script>
      window.__timelines = window.__timelines || {{}};
      window.__timelines["main"] = gsap.timeline({{ paused: true }});
    </script>
  </body>
</html>
''')
print(len(ln), 'scenes', len(names), 'icons')
