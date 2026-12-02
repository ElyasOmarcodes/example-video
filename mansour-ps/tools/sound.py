"""Soundtrack → audio/mix.wav (48 kHz stereo, −14 LUFS).
The edited narration starts after the thumbnail frame and the logo sting (LEAD). A calm ambient bed from
Mixkit ("Vastness") runs low under the voice: levelled, ducked while the narrator speaks and lifted a little
on the intro and the end card. Every effect is a ready-made Mixkit recording, placed from data/cues.json
(the page's own cue registry) so each sound lands on the frame of its action — hits are aligned on their
peak, whooshes on the middle of the move, typing on each headline word."""
import json, os, subprocess
import numpy as np

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
SR = 48000
C = json.load(open(f'{ROOT}/data/cues.json'))
LEAD, DUR, VE = C['lead'], C['duration'], C['ve']
N = int(DUR * SR) + SR
T = np.arange(N) / SR


def load(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2).copy()


db = lambda x: 10 ** (x / 20)
rms_db = lambda x: 20 * np.log10(np.sqrt(np.mean(x ** 2)) + 1e-12)


def movavg(x, k):
    c = np.cumsum(np.concatenate([[0.0], x.astype(np.float64)]))
    y = (c[k:] - c[:-k]) / k
    pad = len(x) - len(y)
    return np.concatenate([np.full(pad // 2, y[0]), y, np.full(pad - pad // 2, y[-1])]).astype(np.float32)


def place(bus, clip, t, gain_db=0.0, fade_in=0.0, fade_out=0.0, pan=0.0, length=None):
    s = int(round(t * SR))
    c = (clip if length is None else clip[: int(length * SR)]).copy()
    if fade_in > 0:
        n = min(len(c), int(fade_in * SR)); c[:n] *= np.linspace(0, 1, n)[:, None]
    if fade_out > 0:
        n = min(len(c), int(fade_out * SR)); c[-n:] *= np.linspace(1, 0, n)[:, None]
    c *= db(gain_db)
    if pan:
        c[:, 0] *= np.sqrt(1 - pan); c[:, 1] *= np.sqrt(1 + pan)
    if s < 0:
        c = c[-s:]; s = 0
    e = min(len(bus), s + len(c))
    if e > s:
        bus[s:e] += c[: e - s]


# ------------------------------------------------------------------ narration (edited: duplicated reads removed)
voice = np.zeros((N, 2), np.float32)
_vw = f'{ROOT}/audio/voice.wav'  # the edited narration (voice.mp3 is a 320k copy of it for the repo)
place(voice, load(_vw if os.path.exists(_vw) else f'{ROOT}/audio/voice.mp3'), LEAD)
sp = voice[np.abs(voice[:, 0]) > 0.01]
voice *= db(-16.5 - rms_db(sp))

# ------------------------------------------------------------------ music bed: Mixkit "Vastness", looped with an equal-power seam
sc = load(f'{ROOT}/audio/music/184.mp3')
XF = int(4.0 * SR)
out = sc.copy()
starts = [40, 70, 25]
i = 0
while len(out) < N + SR:
    seg = sc[int(starts[i % len(starts)] * SR):].copy()
    i += 1
    r = np.linspace(0, 1, XF)[:, None]
    out[-XF:] = out[-XF:] * np.cos(r * np.pi / 2) + seg[:XF] * np.sin(r * np.pi / 2)
    out = np.concatenate([out, seg[XF:]])
mus = out[:N].copy()
_m = mus.mean(1) ** 2; _w = int(3 * SR)
_r = np.sqrt(np.maximum(movavg(_m, _w), 0)) + 1e-6
_ref = np.median(_r[int(10 * SR):int(200 * SR)])
mus *= movavg(np.minimum(1.0, _ref / _r), int(1.5 * SR))[:, None]
env = movavg(np.abs(voice[:, 0]), int(0.25 * SR))
speech = movavg(np.clip(env / 0.02, 0, 1), int(0.7 * SR))
duck = db(-8) * speech + (1 - speech)
lift = np.ones(N)
lift[T < LEAD] = db(-3)
lift[T > VE + 0.2] = db(-1)
lift = movavg(lift, int(0.8 * SR))
fade = np.clip(T / 1.5, 0, 1) * np.clip((DUR - T) / 2.5, 0, 1)
mus *= (duck * lift * fade)[:, None]
mus *= db(-31 - rms_db(mus[int(10 * SR):int(250 * SR)]))

# ------------------------------------------------------------------ effects (Mixkit)
S = {f[:-4]: load(f'{ROOT}/audio/sfx/{f}') for f in os.listdir(f'{ROOT}/audio/sfx') if f.endswith('.mp3')}
for k, x in S.items():
    S[k] = x / (np.max(np.abs(x)) + 1e-9) * 0.9
PEAK = {}
for k, x in S.items():
    e = movavg(np.abs(x).mean(1), int(0.01 * SR))
    PEAK[k] = int(np.argmax(e)) / SR
fx = np.zeros((N, 2), np.float32)


def hit(name, t, g, **kw):
    """place a sound so that its loudest moment lands on t"""
    place(fx, S[name], t - PEAK[name], g, **kw)


def at(name, t, g, **kw):
    place(fx, S[name], t, g, **kw)


# real key presses cut from the two typing recordings (onset detection), for the headline words
def cut_keys(x):
    m = np.abs(x).mean(1); e = movavg(m, int(0.004 * SR)); thr = np.percentile(e, 97) * 0.35
    on, last = [], -SR
    for i_ in np.where((e[1:] > thr) & (e[:-1] <= thr))[0]:
        if i_ - last > int(0.09 * SR): on.append(i_); last = i_
    res = []
    for i_ in on:
        k_ = x[max(0, i_ - int(0.005 * SR)): i_ + int(0.075 * SR)].copy()
        if len(k_) < int(0.06 * SR): continue
        n = int(0.02 * SR); k_[-n:] *= np.linspace(1, 0, n)[:, None]
        res.append(k_ / (np.max(np.abs(k_)) + 1e-9) * 0.9)
    return res


KEYS = cut_keys(S['type_kb']) + cut_keys(S['type_laptop'])
print('keys cut', len(KEYS))
kc = [0]


def keyclick(t, g):
    kc[0] += 1
    place(fx, KEYS[(kc[0] * 7) % len(KEYS)], t, g + ((kc[0] * 37) % 5 - 2) * 0.6, pan=((kc[0] * 13) % 7 - 3) * 0.04)


last = {}


def ok(kind, t, gap):
    if t - last.get(kind, -9) < gap:
        return False
    last[kind] = t
    return True


S['heartbeat'] = S['heartbeat'][: int(1.15 * SR)]  # one beat pair, not the whole loop
thud_n = 0
for c in sorted(C['cues'], key=lambda c: c['t']):
    k, t = c['kind'], c['t']
    if k == 'head':
        for j in range(c.get('n', 3)):
            keyclick(t + 0.02 + j * 0.06, -29)
    elif k == 'carry':                       # an object travels from one scene into the next
        hit('sweep_small', t + c.get('dur', 0.6) * 0.5, -26)
    elif k == 'lift':                        # the two members lift out of their cards
        hit('paper_slide', t + 0.3, -24); hit('sweep_small', t + 0.45, -28)
    elif k == 'gather':                      # three cards gather into one sheet
        hit('paper_slide', t + 0.35, -24); hit('page_turn', t + c.get('dur', 0.6), -27)
    elif k == 'fall':                        # the kashida falls and lays down as a line
        hit('sweep_short', t + c.get('dur', 0.5) * 0.6, -25); hit('wood_hit', t + c.get('dur', 0.5), -30)
    elif k == 'hop':                         # the logo tick hops down to the root of the tree
        hit('sweep_small', t + c.get('dur', 1) * 0.5, -29); hit('wood_hit', t + c.get('dur', 1), -27)
    elif k == 'shrink':
        hit('sweep_short', t + 0.25, -30)
    elif k == 'stretch':
        hit('wh_cine', t + 0.3, -21)
    elif k == 'swoosh':
        hit('wh_air', t + 0.62, -21)
    elif k == 'move_zoom':
        hit('wh_fast', t + 0.42, -24)
    elif k == 'move_zoomout':
        hit('sweep_small', t + 0.42, -23)
    elif k == 'move_blur':
        hit('sweep_small', t + 0.22, -28)
    elif k == 'move_drop':
        hit('paper_slide', t + 0.35, -22); hit('wood_hit', t + 0.47, -30)
    elif k == 'thud':
        if thud_n == 0: hit('impact_deep', t, -21)
        else: hit('wood_hit', t, -25)
        thud_n += 1
    elif k == 'iris':
        hit('impact_deep', t + 0.3, -20); hit('wh_air', t + 0.24, -27)
    elif k == 'irisOut':
        hit('sweep_short', t + 0.1, -25)
    elif k == 'section':
        hit('tech_slide', t + 0.12, -28)
    elif k == 'draw' and ok(k, t, 0.5):
        d = min(1.2, max(0.35, c.get('dur', 0.6)))
        at('pencil', t, -33, length=d, fade_out=0.15)
    elif k == 'pop' and ok(k, t, 0.12):
        hit('pop_light', t + 0.06, -29)
    elif k == 'soft' and ok(k, t, 0.25):
        hit('paper_move', t + 0.3, -30)
    elif k == 'card' and ok(k, t, 0.25):
        hit('paper_slide', t + 0.3, -27)
    elif k == 'paper':
        hit('page_turn', t + 0.15, -24)
    elif k == 'flip' and ok(k, t, 0.6):
        hit('page_turn', t + 0.2, -33)
    elif k == 'tick':
        hit('check', t + 0.1, -23)
    elif k == 'box' and ok(k, t, 0.08):
        hit('wood_hit', t, -27)
    elif k == 'burst':
        hit('sweep_small', t + 0.15, -31)
    elif k == 'stamp':
        hit('stamp_hit', t, -17); hit('wood_hit', t + 0.01, -27)
    elif k == 'crack':
        at('scribble', t, -27); hit('impact_deep', t + 0.3, -30)
    elif k in ('split', 'snap'):
        hit('wood_hit', t + 0.05, -24)
    elif k == 'topple':
        hit('wood_hit', t + 0.35, -25); hit('wood_hit', t + 0.52, -27)
    elif k in ('cut', 'strike'):
        at('scribble', t, -26)
    elif k == 'morph':
        hit('sweep_short', t + 0.3, -27)
    elif k == 'alert':
        at('heartbeat', t, -26, fade_out=0.3)
    elif k == 'pointer':
        hit('sweep_small', t + 0.25, -30)
    elif k == 'recap':
        hit('sweep_long', t + 0.8, -25)
    elif k == 'disc':
        hit('wh_cine', t + 0.35, -21)
    elif k == 'glitch':
        at('glitch_ui', t, -20); hit('impact_logo', t + 0.05, -22)
    elif k == 'introDrop':
        hit('wh_fast', t + 0.5, -27)
    elif k == 'introLand':
        hit('impact_deep', t, -28)
    elif k == 'introMark':
        hit('impact_logo', t + 0.08, -26)
    elif k == 'introWord':
        hit('sweep_short', t + 0.35, -27)
    elif k == 'introGlide':
        hit('wh_air', t + 0.45, -26)
# the thumbnail frame dissolves into the sting
hit('sweep_small', 0.7, -28)

# ------------------------------------------------------------------ master
mix = voice + mus + fx
if os.environ.get('STEMS'):
    for nm_, b_ in (('voice', voice), ('mus', mus), ('fx', fx)):
        r_ = [20 * np.log10(np.sqrt(np.mean(b_[i_:i_ + int(0.4 * SR)] ** 2)) + 1e-9) for i_ in range(0, int(4.2 * SR), int(0.2 * SR))]
        print(nm_, ' '.join(f'{v:.0f}' for v in r_))
peak = np.max(np.abs(mix))
if peak > 0.98:
    mix *= 0.98 / peak
tmp = f'{ROOT}/audio/mix_raw.wav'
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'pcm_f32le', tmp], input=mix.astype(np.float32).tobytes(), check=True)
m = subprocess.run(['ffmpeg', '-hide_banner', '-i', tmp, '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json', '-f', 'null', '-'], capture_output=True, text=True).stderr
j = json.loads(m[m.rindex('{'):m.rindex('}') + 1])
af = f"loudnorm=I=-14:TP=-1.5:LRA=11:measured_I={j['input_i']}:measured_TP={j['input_tp']}:measured_LRA={j['input_lra']}:measured_thresh={j['input_thresh']}:offset={j['target_offset']}:linear=true"
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', tmp, '-af', af, '-ar', str(SR), '-c:a', 'pcm_s24le', f'{ROOT}/audio/mix.wav'], check=True)
os.remove(tmp)
print('mix ok', round(DUR, 2), 'measured', j['input_i'], 'music rms', round(rms_db(mus[int(10 * SR):int(250 * SR)]), 1), 'fx rms', round(rms_db(fx), 1))
