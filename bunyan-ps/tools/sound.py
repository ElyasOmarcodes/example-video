"""Soundtrack -> film/assets/audio/mix.wav (48 kHz stereo, -14 LUFS).
No narration: Mixkit "House Vibes" (120 BPM, from 8.0 s so its drops land on the film's beats) carries the film, and every action
logged in data/cues.json (tools/cues.mjs) gets a ready-made Mixkit recording, aligned by its loudest moment."""
import json, os, subprocess
import numpy as np

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
SR = 48000
DUR = json.load(open(f'{ROOT}/data/timeline.json'))['duration']
CUES = json.load(open(f'{ROOT}/data/cues.json'))
N = int(DUR * SR); T = np.arange(N) / SR
db = lambda x: 10 ** (x / 20)


def load(p):
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    return np.frombuffer(r, np.float32).reshape(-1, 2).copy()


def movavg(x, k):
    c = np.cumsum(np.concatenate([[0.0], x.astype(np.float64)])); y = (c[k:] - c[:-k]) / k; p = len(x) - len(y)
    return np.concatenate([np.full(p // 2, y[0]), y, np.full(p - p // 2, y[-1])]).astype(np.float32)


S, PEAK = {}, {}
for f in sorted(os.listdir(f'{ROOT}/audio/sfx')):
    if not f.endswith('.mp3'): continue
    x = load(f'{ROOT}/audio/sfx/{f}'); k = f[:-4]
    x = x / (np.abs(x).max() + 1e-9) * .9
    S[k] = x; PEAK[k] = int(np.argmax(movavg(np.abs(x).mean(1), 480))) / SR
fx = np.zeros((N, 2), np.float32); duck = np.zeros(N, np.float32)


def put(n, t, g, pan=0.0, length=None, start=0.0, align=True, dip=0.0):
    x = S[n]; t0 = t - (PEAK[n] if align else start)
    s = int(round(t0 * SR)); a = 0
    if not align: s = int(round(t * SR)); a = int(start * SR)
    x = x[a: None if length is None else a + int(length * SR)].copy()
    if length is not None:
        n_ = min(len(x), int(.12 * SR)); x[-n_:] *= np.linspace(1, 0, n_)[:, None]
    x *= db(g)
    if pan: x[:, 0] *= np.sqrt(1 - pan); x[:, 1] *= np.sqrt(1 + pan)
    if s < 0: x = x[-s:]; s = 0
    e = min(N, s + len(x))
    if e > s: fx[s:e] += x[: e - s]
    if dip:
        i = int(t * SR); w = int(.9 * SR); seg = duck[i:i + w]; seg[:] = np.maximum(seg, dip * np.linspace(1, 0, w)[: len(seg)])


def keys(x):
    e = movavg(np.abs(x).mean(1), 192); th = np.percentile(e, 97) * .35; on, last = [], -SR
    for i in np.where((e[1:] > th) & (e[:-1] <= th))[0]:
        if i - last > .09 * SR: on.append(i); last = i
    out = []
    for i in on:
        k = x[max(0, i - 240): i + int(.075 * SR)].copy()
        if len(k) > .06 * SR: k[-960:] *= np.linspace(1, 0, 960)[:, None]; out.append(k / np.abs(k).max() * .9)
    return out


KEYS = keys(S['type_kb']) + keys(S['type_laptop'])


def key(j, t, g):
    k = KEYS[(j * 7) % len(KEYS)] * db(g + (j * 37 % 5 - 2) * .6); s = int(t * SR); e = min(N, s + len(k)); fx[s:e] += k[: e - s]


# cue -> variants (file, delay after the cue, gain dB); variants rotate so no action repeats the same recording back to back
MAP = {
    'click': [('m1109', .02, -15), ('m1111', .02, -17), ('m2568', .02, -16)], 'grab': [('m2857', .02, -17)], 'select': [('m2573', .02, -16)],
    'open': [('m2574', .05, -18), ('m2578', .1, -17)], 'window': [('m2621', .15, -19), ('m2618', .1, -18), ('m2619', .12, -19)],
    'whoosh': [('wh_air', .3, -20), ('m164', .25, -21), ('m3114', .25, -21), ('wh_fast', .3, -21)], 'whip': [('wh_cine', .3, -15), ('wh_trans', .3, -16), ('whoosh_fast', .3, -16)],
    'push': [('m3120', .1, -19), ('m2636', .25, -19)], 'cap': [('m2622', .35, -21)], 'point': [('m1120', .03, -20)], 'word': [('pop_light', .04, -24)],
    'card': [('m2358', .03, -22), ('m2354', .04, -24)], 'pop': [('m2358', .04, -21), ('m2357', .06, -21)], 'node': [('m2585', .03, -19), ('m2582', .03, -19)],
    'link': [('m3120', .1, -22), ('m2636', .2, -22)], 'check': [('check', .05, -18), ('m2867', .1, -21)], 'draw': [('m167', .3, -24)], 'reveal': [('m2633', .5, -20)],
    'snap': [('m2857', .05, -14), ('m2853', .05, -14)], 'block': [('wood_hit', .05, -13)], 'drag': [('tech_slide', .1, -20)], 'cart': [('m2358', .05, -18)],
    'db': [('m3117', .1, -19)], 'data': [('m3205', .15, -20), ('m2529', .4, -24)], 'paint': [('m2586', .5, -17)], 'split': [('m2636', .2, -17)],
    'pay': [('m2870', .05, -18)], 'notify': [('m2354', .05, -16)], 'send': [('m2626', .3, -18)], 'plug': [('m2857', .03, -12), ('m2853', .03, -12)],
    'tunnel': [('m2636', .25, -16)], 'alert': [('m2569', .05, -19)], 'fix': [('m859', .1, -17)], 'shield': [('m3180', .5, -14)], 'hit': [('m2150', .02, -20), ('m2544', .04, -23)],
    'brain': [('m2600', .4, -13)], 'chat': [('m2357', .05, -17), ('m2358', .03, -17)], 'scan': [('m2529', .2, -23)], 'slot': [('m2853', .03, -12)], 'cloud': [('m2596', .4, -15)],
    'stage': [('m2585', .02, -16), ('m3124', .02, -17)], 'restore': [('m2596', .4, -17)], 'wrench': [('m859', .1, -16)], 'install': [('m3117', .1, -18)],
    'paper': [('paper_slide', .2, -15)], 'sign': [('sign_paper', None, -12)], 'stamp': [('stamp_hit', .05, -11)], 'brick': [('m2182', .04, -14), ('wood_hit', .04, -13)],
    'lamp': [('m2585', .02, -15), ('m2582', .02, -16)], 'holy': [('m2586', .9, -15)], 'glass': [('m3108', .1, -17)], 'riser': [('riser_short', None, -14)],
}
last, cnt = {}, {}
for c in sorted(CUES, key=lambda c: c['t']):
    k, t = c['k'], c['t']
    if t - last.get(k, -9) < {'word': .14, 'card': .1, 'node': .09, 'whoosh': .3, 'hit': .12, 'check': .1, 'link': .25}.get(k, .06): continue
    last[k] = t; i = cnt[k] = cnt.get(k, -1) + 1; pan = ((i * 5) % 7 - 3) * .07
    if k == 'type':
        n, d = int(c.get('n', 10)), c.get('d', 1.0); n = max(3, min(n, int(d / .06)))
        for j in range(n): key(i * 11 + j, t + j * d / n, -19)
        continue
    if k == 'door':        # the gate opens: the heavy slab slides, then the cinematic low hit
        put('m1528', t + .9, -10); put('m183', t + .4, -14); put('m1143', t + .5, -9, dip=.5); continue
    if k == 'logo': put('m2908', t, -10, dip=.55); put('m2586', t + .6, -17); continue
    if k == 'final': put('m2901', t + .05, -9, dip=.6); put('m2586', t + .8, -17); continue
    if k == 'riser': put('riser_short', t + c.get('d', 1.0), -13); continue
    if k == 'sign': put('sign_paper', t, -11, align=False, start=1.6, length=1.0); continue
    if k not in MAP: print('no sound for', k); continue
    f, dt, g = MAP[k][i % len(MAP[k])]
    if c.get('hard'): put('m772', t + .02, -15)
    put(f, t + dt, g, pan=pan, dip=.18 if k in ('whip', 'stamp', 'brain', 'shield', 'cloud', 'paint') else 0)
    if k == 'whip': put('impact_deep', t + .34, -19)
    if k == 'shield': put('m2980', t + .3, -17); put('impact_deep', t + .3, -13, dip=.4)
    if k in ('brick', 'stamp'): put('impact_deep', t + .05, -23)

# the music: verse under the bismillah, first drop on the gates, break on the network scene, second drop after it, soft outro
m = load(f'{ROOT}/audio/music/129.mp3')[8 * SR:][:N]
m = np.vstack([m, np.zeros((N - len(m), 2), np.float32)])
m *= db(-17.5) / np.sqrt(np.mean(m[10 * SR:90 * SR] ** 2))
g = np.clip(T / 1.0, 0, 1) * np.clip((DUR - T) / 2.4, 0, 1) * (1 - movavg(duck, int(.03 * SR)))
m *= g[:, None].astype(np.float32)
fx *= db(4.5)
mix = m + fx
raw, out = f'{ROOT}/audio/mix_raw.wav', f'{ROOT}/film/assets/audio/mix.wav'
os.makedirs(os.path.dirname(out), exist_ok=True)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'pcm_f32le', raw], input=mix.astype(np.float32).tobytes(), check=True)
p = subprocess.run(['ffmpeg', '-hide_banner', '-i', raw, '-af', 'alimiter=limit=0.8:attack=3:release=60:level=0,loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json', '-f', 'null', '-'], capture_output=True, text=True).stderr
j = json.loads(p[p.rindex('{'):p.rindex('}') + 1])
af = ('alimiter=limit=0.8:attack=3:release=60:level=0,loudnorm=I=-14:TP=-1.5:LRA=11:linear=true:' + ':'.join(f'measured_{a}={j[b]}' for a, b in (('I', 'input_i'), ('TP', 'input_tp'), ('LRA', 'input_lra'), ('thresh', 'input_thresh')))
      + f":offset={j['target_offset']}")
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', raw, '-af', af, '-ar', str(SR), '-t', str(DUR), '-c:a', 'pcm_s16le', out], check=True)
os.remove(raw)
q = subprocess.run(['ffmpeg', '-hide_banner', '-i', out, '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr
print(q[q.rindex('Summary'):])
r = lambda x, a, b: 20 * np.log10(np.sqrt(np.mean(x[int(a * SR):int(b * SR)] ** 2)) + 1e-9)
print('sec: music / effects dB', ' '.join(f'{a}:{r(m,a,a+6):.0f}/{r(fx,a,a+6):.0f}' for a in range(0, int(DUR) - 5, 6)))
