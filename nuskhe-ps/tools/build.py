"""Generates the HyperFrames root (film/index.html), the shared data file (film/assets/js/data.js)
and the caption composition (film/compositions/cap.html) from data/words.json.
Scene compositions (film/compositions/sNN.html) are hand-written; a scene is mounted only when its file exists.

    python3 tools/build.py
"""
import json, os, re, wave
import numpy as np
from PIL import ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FILM = os.path.join(ROOT, 'film')
LEAD = 3.2          # film time = voice time + LEAD
OVL = 0.9           # every scene stays under the next one for its entrance
END_CARD = 5.6

D = json.load(open(os.path.join(ROOT, 'data/words.json')))
WORDS = D['words']                       # [text, start, end, para, sent] in voice time
VOICE_DUR = D['duration']

# scene starts (film seconds). Voice-time anchors are the pauses between sentences (see SPEC.md).
V = lambda t: round(LEAD + t, 3)
STARTS = [
    ('s00', 0.0), ('s01', 1.2), ('s02', V(-0.75)), ('s04', V(12.75)), ('s05', V(24.20)),
    ('s07', V(50.45)), ('s08', V(55.65)), ('s09', V(67.15)), ('s10', V(78.85)), ('s11', V(85.90)),
    ('s12', V(98.70)), ('s13', V(103.80)), ('s14', V(120.65)), ('s15', V(134.75)), ('s16', V(139.85)),
    ('s17', V(150.30)), ('s18', V(162.40)), ('s19', V(173.45)), ('s20', V(187.20)), ('s21', V(192.50)),
    ('s22', V(209.10)), ('s23', V(218.75)), ('s24', V(230.80)), ('s25', V(232.30)), ('s26', V(243.25)),
    ('s27', V(259.60)),
]
FILM_END = round(STARTS[-1][1] + END_CARD, 3)
SC = {}
for i, (sid, s) in enumerate(STARTS):
    nxt = STARTS[i + 1][1] if i + 1 < len(STARTS) else FILM_END
    dur = (nxt - s + OVL) if i + 1 < len(STARTS) else (FILM_END - s)
    dur = min(dur, FILM_END - s)
    SC[sid] = [round(s, 3), round(dur, 3), round(min(nxt, FILM_END) - s, 3)]

# ---------- voice envelope (30 fps, 0..1) for the caption bar's voice icon ----------
def envelope(path, fps=30):
    with wave.open(path) as w:
        sr = w.getframerate(); n = w.getnframes(); raw = w.readframes(n); sw = w.getsampwidth()
    x = np.frombuffer(raw, dtype=np.int16 if sw == 2 else np.int32).astype(np.float32)
    x /= np.abs(x).max() + 1e-9
    hop = sr // fps
    m = len(x) // hop
    rms = np.sqrt((x[:m * hop].reshape(m, hop) ** 2).mean(axis=1))
    db = 20 * np.log10(rms + 1e-6)
    v = np.clip((db + 46) / 30, 0, 1)                       # -46 dB .. -16 dB -> 0..1
    k = np.array([0.25, 0.5, 0.25]); v = np.convolve(v, k, mode='same')
    return [round(float(a), 2) for a in v]

ENV = envelope(os.path.join(ROOT, 'audio/voice16.wav'))

# ---------- caption phrases (one line each, written as they are read) ----------
FONT = ImageFont.truetype(os.path.join(FILM, 'assets/fonts/quds_bold.ttf'), 42, layout_engine=ImageFont.Layout.RAQM)
def width(s):
    return FONT.getlength(s, direction='rtl', language='ps')
MAXW = 790
WEAK = set('د او په له تر چې یې هم کې پر سره ته څخه هغه هغو یو یوه نو خو که بیا'.split())
phr, cur = [], []
def flush():
    global cur
    if cur: phr.append(cur)
    cur = []
for i, w in enumerate(WORDS):
    if cur and w[3] != cur[-1][3]:
        flush()
    if cur and width(' '.join(x[0] for x in cur + [w])) > MAXW:
        carry = []
        while len(cur) > 2 and cur[-1][0] in WEAK:
            carry.insert(0, cur.pop())
        flush(); cur = carry
    cur.append(w)
    t = w[0]
    if re.search(r'[.؟!؛:]$', t) or (t.endswith('،') and len(cur) >= 4):
        flush()
flush()

CAP_START = V(-0.35)             # the panel slides up as the title is read
CAP_END = SC['s27'][0] + 0.15    # and leaves under the end card's first disc
groups = []
for k, ws in enumerate(phr):
    a = ws[0][1] + LEAD; b = ws[-1][2] + LEAD
    groups.append({'ws': ws, 'a': a, 'b': b})
for k, g in enumerate(groups):
    g['end'] = max(g['b'] + 0.1, groups[k + 1]['a'] - 0.25) if k + 1 < len(groups) else g['b'] + 1.2
for k, g in enumerate(groups):
    g['in'] = max(g['a'] - 0.3, groups[k - 1]['end'] + 0.22) if k else g['a'] - 0.3

def esc(s):
    return s.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')

cap_html = []
for k, g in enumerate(groups):
    s = round(g['in'] - CAP_START, 3); d = round(g['end'] + 0.25 - g['in'], 3)
    spans = []
    for j, w in enumerate(g['ws']):
        st = round(w[1] + LEAD - CAP_START, 3)
        spans.append(f'<span class="cw" data-t="{st}">{esc(w[0])}</span>')
    cap_html.append(
        f'      <div id="cg{k:03d}" class="cg clip" data-start="{s}" data-duration="{d}" data-track-index="4">'
        f'<div class="cgi"><span class="cgl">' + ' '.join(spans) + '</span></div></div>')

CAP = f'''<template>
  <style>
    #root {{ position: absolute; inset: 0; overflow: hidden; pointer-events: none; }}
    #cap-panel {{ position: absolute; left: 50px; top: 1566px; width: 980px; height: 124px; border-radius: 34px;
      background: linear-gradient(135deg, #F8A008 0%, #F28A06 55%, #F07800 100%);
      box-shadow: 0 12px 26px rgba(240, 120, 0, 0.22), 0 2px 0 rgba(255, 255, 255, 0.35) inset; overflow: hidden; }}
    #cap-sheen {{ position: absolute; inset: 0; background-image: linear-gradient(105deg, rgba(255,255,255,0) 0px,
      rgba(255,255,255,0) 360px, rgba(255,255,255,0.20) 470px, rgba(255,255,255,0) 580px, rgba(255,255,255,0) 1500px);
      background-size: 1500px 124px; background-repeat: repeat-x; }}
    #cap-ic {{ position: absolute; right: 18px; top: 18px; width: 88px; height: 88px; border-radius: 50%; background: #FFFFFF;
      display: flex; align-items: center; justify-content: center; gap: 6px; box-shadow: 0 4px 10px rgba(122, 56, 0, 0.18); }}
    #cap-ic i {{ display: block; width: 7px; height: 12px; border-radius: 4px; background: #0B1B3F; }}
    #cap-ring {{ position: absolute; right: 18px; top: 18px; width: 88px; height: 88px; border-radius: 50%;
      border: 3px solid rgba(255, 255, 255, 0.8); }}
    #cap-tx {{ position: absolute; right: 128px; left: 30px; top: 0; height: 124px; direction: rtl; }}
    .cg {{ position: absolute; right: 0; left: 0; top: 0; height: 124px; }}
    .cgi {{ position: absolute; inset: 0; display: flex; align-items: center; justify-content: flex-start;
      white-space: nowrap; font: 700 43px/1.2 Quds; color: #0B1B3F; direction: rtl; }}
    .cgl {{ white-space: pre; }}
    .cg .cw {{ display: inline-block; white-space: pre; }}
  </style>
  <div id="root" data-composition-id="cap" data-width="1080" data-height="1920">
    <div id="cap-panel" data-layout-allow-caption-zone>
      <div id="cap-sheen"></div>
      <div id="cap-tx" data-layout-allow-caption-zone>
{chr(10).join(cap_html)}
      </div>
      <div id="cap-ring"></div>
      <div id="cap-ic"><i></i><i></i><i></i><i></i><i></i></div>
    </div>
  </div>
  <script>
    (function () {{
      const S0 = HKD.sc_cap[0], DUR = HKD.sc_cap[1];
      const tl = gsap.timeline({{ paused: true }});
      // the panel rises in with the title and leaves under the end card
      tl.fromTo("#cap-panel", {{ y: 70, opacity: 0, scale: 0.94 }}, {{ y: 0, opacity: 1, scale: 1, duration: 0.8, ease: "expo.out" }}, 0);
      tl.to("#cap-panel", {{ y: 80, opacity: 0, duration: 0.45, ease: "power3.in" }}, DUR - 0.5);
      tl.fromTo("#cap-sheen", {{ backgroundPosition: "-1500px 0px" }}, {{ backgroundPosition: (DUR * 110 - 1500).toFixed(0) + "px 0px", duration: DUR, ease: "none" }}, 0);
      // phrases: each is written as it is read
      document.querySelectorAll("#cap-tx .cg").forEach((cg) => {{
        const a = parseFloat(cg.dataset.start), d = parseFloat(cg.dataset.duration), end = a + d - 0.25;
        const g = cg.querySelector(".cgi");
        tl.fromTo(g, {{ opacity: 0, y: 30, filter: "blur(8px)" }}, {{ opacity: 1, y: 0, filter: "blur(0px)", duration: 0.32, ease: "expo.out" }}, a);
        g.querySelectorAll(".cw").forEach((s) => {{
          const t = parseFloat(s.dataset.t);
          tl.fromTo(s, {{ opacity: 0.16, filter: "blur(5px)" }}, {{ opacity: 1, filter: "blur(0px)", duration: 0.16, ease: "power2.out" }}, Math.max(a, t - 0.05));
        }});
        tl.to(g, {{ opacity: 0, y: -26, filter: "blur(8px)", duration: 0.22, ease: "power3.in" }}, end);
        tl.set(g, {{ opacity: 0 }}, end + 0.23);
      }});
      // the voice icon follows the narration's loudness
      const bars = Array.from(document.querySelectorAll("#cap-ic i"));
      const ring = document.getElementById("cap-ring");
      const SH = [0.6, 0.9, 1.0, 0.85, 0.55];
      const paint = (lt) => {{
        const T = S0 + lt, vt = T - HKD.lead;
        const fi = Math.round(vt * 30);
        const lv = vt >= 0 && fi < HKD.env.length ? HKD.env[fi] : 0;
        bars.forEach((b, j) => {{
          const wob = 0.62 + 0.38 * Math.abs(Math.sin(T * 9 + j * 1.7));
          b.style.height = (10 + 40 * Math.min(1, lv * wob * SH[j] * 1.45)).toFixed(1) + "px";
        }});
        const rp = (T * 0.8) % 1;
        ring.style.transform = "scale(" + (1 + rp * 0.34 * Math.min(1, lv * 1.6)).toFixed(3) + ")";
        ring.style.opacity = ((1 - rp) * 0.85 * Math.min(1, lv * 2)).toFixed(3);
      }};
      const pv = {{ t: 0 }};
      tl.fromTo(pv, {{ t: 0 }}, {{ t: DUR, duration: DUR, ease: "none", onUpdate: () => paint(pv.t) }}, 0);
      paint(0);
      window.__timelines["cap"] = tl;
    }})();
  </script>
</template>
'''
SC_CAP = [CAP_START, round(CAP_END - CAP_START, 3)]

# ---------- shared data ----------
WF = [[w[0], round(w[1] + LEAD, 3), round(w[2] + LEAD, 3)] for w in WORDS]
data = {'lead': LEAD, 'end': FILM_END, 'sc': SC, 'sc_cap': SC_CAP, 'w': WF, 'env': ENV}
open(os.path.join(FILM, 'assets/js/data.js'), 'w').write(
    'window.HKD=' + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + ';\n')
open(os.path.join(FILM, 'compositions/cap.html'), 'w').write(CAP)

# ---------- sound cues (written by tools/sound_cues.py when present) ----------
AUDIO = ''
cues_path = os.path.join(FILM, 'assets/audio/cues.html')
if os.path.exists(cues_path):
    AUDIO = open(cues_path).read()

# ---------- root ----------
hosts = []
z = 10
for i, (sid, s) in enumerate(STARTS):
    if not os.path.exists(os.path.join(FILM, f'compositions/{sid}.html')):
        continue
    st, du = SC[sid][:2]
    zi = {'s27': 1000}.get(sid, z)
    z += 1
    hosts.append(
        f'      <div id="{sid}" data-composition-id="{sid}" data-composition-src="compositions/{sid}.html" '
        f'data-start="{st}" data-duration="{du}" data-track-index="{1 + i % 2}" data-track-kind="graphics" '
        f'data-width="1080" data-height="1920" style="z-index:{zi}"></div>')

FRAME_START = SC['s02'][0]
INDEX = f'''<!doctype html>
<html lang="ps" dir="rtl">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=1080, height=1920" />
    <title>له بهرنیو نسخو تر تاریخي ماتې — هندوکش غږ</title>
    <script src="assets/js/gsap.min.js"></script>
    <script src="assets/js/data.js"></script>
    <script src="assets/js/map.js"></script>
    <script src="assets/js/kit.js"></script>
    <link rel="stylesheet" href="assets/css/hk.css" />
    <style>
      html, body {{ margin: 0; width: 1080px; height: 1920px; overflow: hidden; background: #FBFAF7; }}
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="{FILM_END}" data-width="1080" data-height="1920">
      <div id="bg" data-composition-id="bg" data-composition-src="compositions/bg.html" data-start="0" data-duration="{FILM_END}" data-track-index="0" data-track-kind="graphics" data-width="1080" data-height="1920" style="z-index:1"></div>
{chr(10).join(hosts)}
      <div id="frame" data-composition-id="frame" data-composition-src="compositions/frame.html" data-start="{FRAME_START}" data-duration="{round(CAP_END - FRAME_START, 3)}" data-track-index="3" data-track-kind="graphics" data-width="1080" data-height="1920" style="z-index:900"></div>
      <div id="cap" data-composition-id="cap" data-composition-src="compositions/cap.html" data-start="{SC_CAP[0]}" data-duration="{SC_CAP[1]}" data-track-index="4" data-track-kind="captions" data-width="1080" data-height="1920" style="z-index:910"></div>
{AUDIO}
    </div>
    <script>
      window.__timelines = window.__timelines || {{}};
      window.__timelines["main"] = gsap.timeline({{ paused: true }});
    </script>
  </body>
</html>
'''
open(os.path.join(FILM, 'index.html'), 'w').write(INDEX)
print('film', FILM_END, 's; scenes mounted', len(hosts), '; caption phrases', len(groups),
      '; longest phrase px', round(max(width(' '.join(x[0] for x in g['ws'])) for g in groups)))
