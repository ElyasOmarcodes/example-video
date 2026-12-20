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
STARTS = [   # (id, film start, overlap with the next scene)
    ('c00', 0.0, 0.9), ('c01', 1.2, 0.9), ('s02', V(-0.75), 0.9), ('s03', V(6.75), 0.9), ('s04', V(10.35), 0.9),
    ('s05', V(16.85), 0.9), ('s06', V(25.75), 0.62), ('s07', V(40.62), 0.9), ('s08', V(53.30), 0.9),
    ('s09', V(64.10), 0.9), ('s10', V(74.12), 0.9), ('s11', V(87.20), 0.62), ('s12', V(94.12), 0.9),
    ('s13', V(105.30), 0.9), ('s14', V(122.95), 0.62), ('s15', V(132.00), 0.62), ('s16', V(152.10), 0.9),
    ('s17', V(165.45), 0.9), ('end', V(190.30), 0),
]
FILM_END = round(STARTS[-1][1] + END_CARD, 3)
SC = {}
for i, (sid, s, ov) in enumerate(STARTS):
    nxt = STARTS[i + 1][1] if i + 1 < len(STARTS) else FILM_END
    dur = (nxt - s + ov) if i + 1 < len(STARTS) else (FILM_END - s)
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
FONT = ImageFont.truetype(os.path.join(FILM, 'assets/fonts/quds_bold.ttf'), 41, layout_engine=ImageFont.Layout.RAQM)
def width(s):
    return FONT.getlength(s, direction='rtl', language='ps')
MAXW = 740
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
CAP_END = SC['end'][0] + 0.15    # and leaves under the end card's first disc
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
        nx = round(g['ws'][j + 1][1] + LEAD - CAP_START, 3) if j + 1 < len(g['ws']) else round(w[2] + LEAD - CAP_START + 0.15, 3)
        spans.append(f'<span class="cw" data-t="{st}" data-n="{nx}"><i></i><em>{esc(w[0])}</em></span>')
    a0 = round(g['ws'][0][1] + LEAD - CAP_START, 3); b0 = round(g['ws'][-1][2] + LEAD - CAP_START, 3)
    cap_html.append(
        f'      <div id="cg{k:03d}" class="cg clip" data-start="{s}" data-duration="{d}" data-a="{a0}" data-b="{b0}" data-track-index="4">'
        f'<div class="cgi"><span class="cgl">' + ' '.join(spans) + '</span><div class="cpr"></div></div></div>')

CAP = f'''<template>
  <style>
    #root {{ position: absolute; inset: 0; overflow: hidden; pointer-events: none; }}
    #cap-card {{ position: absolute; left: 44px; top: 1552px; width: 992px; height: 136px; border-radius: 30px; background: #FFFFFF;
      box-shadow: 0 0 0 2px #F3E3CC, 0 16px 34px rgba(90, 55, 10, 0.14), 0 3px 0 rgba(255,255,255,0.9) inset; overflow: hidden; }}
    #cap-glint {{ position: absolute; inset: 0; background-image: linear-gradient(100deg, rgba(248,160,8,0) 0px, rgba(248,160,8,0) 420px,
      rgba(248,160,8,0.07) 520px, rgba(248,160,8,0) 620px, rgba(248,160,8,0) 1600px); background-size: 1600px 136px; background-repeat: repeat-x; }}
    #cap-ic {{ position: absolute; right: 20px; top: 20px; width: 96px; height: 96px; border-radius: 30px;
      background: linear-gradient(135deg, #F8A008 0%, #F28A06 55%, #F07800 100%); box-shadow: 0 8px 18px rgba(240, 120, 0, 0.32); }}
    #cap-ic svg {{ position: absolute; left: 0; top: 0; width: 96px; height: 96px; overflow: visible; }}
    #cap-tx {{ position: absolute; right: 136px; left: 34px; top: 0; height: 136px; direction: rtl; }}
    .cg {{ position: absolute; right: 0; left: 0; top: 0; height: 136px; }}
    .cgi {{ position: absolute; inset: 0; display: flex; align-items: center; justify-content: flex-start;
      white-space: nowrap; font: 700 41px/1.2 Quds; direction: rtl; }}
    .cgl {{ white-space: pre; }}
    .cw {{ position: relative; display: inline-block; white-space: pre; }}
    .cw em {{ position: relative; font-style: normal; color: #A8A095; z-index: 1; }}
    .cw i {{ position: absolute; left: -9px; right: -9px; top: 2px; bottom: -2px; border-radius: 14px; background: #FDE3B4; transform-origin: 100% 50%; }}
    .cpr {{ position: absolute; right: 0; left: 0; bottom: 22px; height: 4px; border-radius: 2px; background: linear-gradient(270deg, #F8A008, #F07800);
      transform-origin: 100% 50%; opacity: 0.85; }}
  </style>
  <div id="root" data-composition-id="cap" data-width="1080" data-height="1920">
    <div id="cap-card" data-layout-allow-caption-zone>
      <div id="cap-glint"></div>
      <div id="cap-tx" data-layout-allow-caption-zone>
{chr(10).join(cap_html)}
      </div>
      <div id="cap-ic"><svg viewBox="0 0 96 96">
        <rect x="38" y="22" width="20" height="34" rx="10" fill="#FFFFFF"/>
        <path d="M31 46a17 17 0 0 0 34 0" fill="none" stroke="#FFFFFF" stroke-width="4.5" stroke-linecap="round"/>
        <path d="M48 63v10M40 74h16" stroke="#FFFFFF" stroke-width="4.5" stroke-linecap="round"/>
        <path id="cap-a1" d="M22 34a30 30 0 0 0 0 26" fill="none" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round"/>
        <path id="cap-a2" d="M74 34a30 30 0 0 1 0 26" fill="none" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round"/>
      </svg></div>
    </div>
  </div>
  <script>
    (function () {{
      const S0 = HKD.sc_cap[0], DUR = HKD.sc_cap[1];
      const tl = gsap.timeline({{ paused: true }});
      tl.fromTo("#cap-card", {{ y: 90, opacity: 0, rotationX: -40, transformPerspective: 900 }}, {{ y: 0, opacity: 1, rotationX: 0, transformPerspective: 900, duration: 0.9, ease: "expo.out" }}, 0);
      tl.to("#cap-card", {{ y: 90, opacity: 0, duration: 0.45, ease: "power3.in" }}, DUR - 0.5);
      tl.fromTo("#cap-glint", {{ backgroundPosition: "-1600px 0px" }}, {{ backgroundPosition: (DUR * 120 - 1600).toFixed(0) + "px 0px", duration: DUR, ease: "none" }}, 0);
      document.querySelectorAll("#cap-tx .cg").forEach((cg) => {{
        const a = parseFloat(cg.dataset.start), d = parseFloat(cg.dataset.duration), end = a + d - 0.25;
        const pa = parseFloat(cg.dataset.a), pb = parseFloat(cg.dataset.b);
        const g = cg.querySelector(".cgi");
        tl.fromTo(g, {{ opacity: 0, y: 34, rotationX: -55, transformPerspective: 700, filter: "blur(6px)" }},
          {{ opacity: 1, y: 0, rotationX: 0, transformPerspective: 700, filter: "blur(0px)", duration: 0.4, ease: "expo.out" }}, a);
        tl.fromTo(g.querySelector(".cpr"), {{ scaleX: 0 }}, {{ scaleX: 1, duration: Math.max(0.3, pb - pa), ease: "none" }}, Math.max(a, pa - 0.05));
        g.querySelectorAll(".cw").forEach((s) => {{
          const t = Math.max(a, parseFloat(s.dataset.t) - 0.05), n = Math.max(t + 0.12, parseFloat(s.dataset.n) - 0.05);
          tl.fromTo(s.querySelector("em"), {{ color: "#A8A095" }}, {{ color: "#1A1A1D", duration: 0.14, ease: "power1.out" }}, t);
          const hl = s.querySelector("i");
          tl.fromTo(hl, {{ opacity: 0, scaleX: 0.3 }}, {{ opacity: 1, scaleX: 1, duration: 0.16, ease: "power3.out" }}, t);
          tl.to(hl, {{ opacity: 0, duration: 0.14, ease: "power1.in" }}, n);
        }});
        tl.to(g, {{ opacity: 0, y: -30, rotationX: 50, transformPerspective: 700, filter: "blur(6px)", duration: 0.24, ease: "power3.in" }}, end);
        tl.set(g, {{ opacity: 0 }}, end + 0.25);
      }});
      // the microphone's two arcs breathe with the narration's loudness
      const a1 = document.getElementById("cap-a1"), a2 = document.getElementById("cap-a2");
      const paint = (lt) => {{
        const T = S0 + lt, vt = T - HKD.lead, fi = Math.round(vt * 30);
        const lv = vt >= 0 && fi < HKD.env.length ? HKD.env[fi] : 0;
        const o = (0.25 + 0.75 * Math.min(1, lv * 1.5)).toFixed(3), dx = (2 + 5 * Math.min(1, lv * 1.4)).toFixed(2);
        a1.setAttribute("opacity", o); a2.setAttribute("opacity", o);
        a1.setAttribute("transform", "translate(" + (-dx) + " 0)"); a2.setAttribute("transform", "translate(" + dx + " 0)");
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
for i, (sid, s, ov) in enumerate(STARTS):
    if not os.path.exists(os.path.join(FILM, f'compositions/{sid}.html')):
        continue
    st, du = SC[sid][:2]
    zi = {'end': 1000, 'c00': 30, 'c01': 31}.get(sid, z)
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
    <title>له آی‌ایس‌آی سره د ملګرتیا پایله — هندوکش غږ</title>
    <script src="assets/js/gsap.min.js"></script>
    <script src="assets/js/data.js"></script>
    <script src="assets/js/kit.js"></script>
    <link rel="stylesheet" href="assets/css/hk.css" />
    <style>
      html, body {{ margin: 0; width: 1080px; height: 1920px; overflow: hidden; background: #F7F5F1; }}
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
