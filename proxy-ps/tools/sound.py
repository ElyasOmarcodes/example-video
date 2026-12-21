"""Soundtrack -> audio/mix.wav (48 kHz stereo, -14 LUFS) and film/assets/audio/{mix.wav,cues.html}.
Narration: the studio-processed voice, starting at LEAD. Music: Mixkit "Echoes" (dark, steady ambient; reused from the Nuskhe film), looped with
equal-power seams, levelled, ducked under speech and lifted on the intro and end card. Effects: ready-made Mixkit
recordings placed from data/cues.json (every motion-kit call in film time, dumped by tools/cues.mjs), plus a few
hand-placed semantic sounds (cracks, collapse, the puzzle clicks, the danger beat, the end card)."""
import json, os, re, subprocess, shutil
import numpy as np

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
FILM = f'{ROOT}/film'
SR = 48000
HKD = json.loads(re.search(r'window\.HKD=(.*);\s*$', open(f'{FILM}/assets/js/data.js').read(), re.S).group(1))
LEAD, DUR, SC, W = HKD['lead'], HKD['end'], HKD['sc'], HKD['w']
CUES = json.load(open(f'{ROOT}/data/cues.json'))
N = int(DUR * SR) + SR
T = np.arange(N) / SR
wt = lambda i: W[i][1]          # word start, film time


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


# ---------------------------------------------------------------- narration
voice = np.zeros((N, 2), np.float32)
place(voice, load(f'{ROOT}/audio/voice.wav'), LEAD)
sp = voice[np.abs(voice[:, 0]) > 0.01]
voice *= db(-16.5 - rms_db(sp))

# ---------------------------------------------------------------- music bed
sc = load(f'{ROOT}/audio/music/188.mp3')
XF = int(4.0 * SR)
out = sc[: int(214 * SR)].copy()            # leave the tail fade of the file out of the loop
starts = [30, 60]
i = 0
while len(out) < N + SR:
    seg = sc[int(starts[i % len(starts)] * SR): int(214 * SR)].copy(); i += 1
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
lift[T < LEAD] = db(3)
lift[T > SC['end'][0]] = db(4)
lift = movavg(lift, int(0.8 * SR))
fade = np.clip(T / 1.2, 0, 1) * np.clip((DUR - T) / 2.0, 0, 1)
mus *= (duck * lift * fade)[:, None]
mus *= db(-31 - rms_db(mus[int(10 * SR):int(250 * SR)]))

# ---------------------------------------------------------------- effects
S = {f.rsplit('.', 1)[0]: load(f'{ROOT}/audio/sfx/{f}') for f in os.listdir(f'{ROOT}/audio/sfx') if f.endswith(('.mp3', '.wav'))}
for k, x in S.items():
    S[k] = x / (np.max(np.abs(x)) + 1e-9) * 0.9
S['heartbeat'] = S['heartbeat'][: int(1.15 * SR)]
PEAK = {k: int(np.argmax(movavg(np.abs(x).mean(1), int(0.01 * SR)))) / SR for k, x in S.items()}
fx = np.zeros((N, 2), np.float32)
hit = lambda name, t, g, **kw: place(fx, S[name], t - PEAK[name], g, **kw)
at = lambda name, t, g, **kw: place(fx, S[name], t, g, **kw)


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
kc = [0]


def key(t, g):
    kc[0] += 1
    place(fx, KEYS[(kc[0] * 7) % len(KEYS)], t, g + ((kc[0] * 37) % 5 - 2) * 0.6, pan=((kc[0] * 13) % 7 - 3) * 0.04)


last = {}


def ok(kind, t, gap):
    if t - last.get(kind, -9) < gap:
        return False
    last[kind] = t
    return True


# every cue the motion kit logged gets its own recorded sound; each reveal kind sounds different
REV = {'circle': ('wh_cine', 0.3, -25), 'diamond': ('wh_trans', 0.25, -24), 'diag': ('wh_fast', 0.2, -26), 'blinds': ('papers_move', 0.1, -26),
       'band': ('sweep_long', 0.15, -27), 'grow': ('tech_slide', 0.25, -25), 'zoom': ('wh_fast', 0.15, -25), 'flip': ('page_big', 0.1, -24),
       'push': ('wh_air', 0.2, -24), 'drop': ('wood_hit', 0.75, -26), 'glitch': ('glitch_ui', 0.0, -24), 'pix': ('news_trans', 0.0, -23),
       'pillars': ('wh_trans', 0.0, -24), 'flash': ('impact_present', 0.15, -23)}
pan_i = 0
for c in sorted(CUES, key=lambda c: c['t']):
    k, t = c['k'], c['t']
    if t >= SC['end'][0] or t < 0:
        continue
    pan_i += 1
    pn = ((pan_i * 5) % 7 - 3) * 0.05
    if k.startswith('rv_'):
        f, dt, g = REV[k[3:]]
        if ok('rv', t, 0.6): hit(f, t + dt, g)
    elif k == 'whoosh' and ok(k, t, 0.3):
        hit('tech_slide' if pan_i % 2 else 'wh_air', t + 0.25, -28, pan=pn)
    elif k == 'flip' and ok(k, t, 0.25):
        hit('paper_quick', t + 0.1, -27, pan=pn)
    elif k == 'page' and ok(k, t, 0.3):
        hit('page_turn', t + 0.05, -26, pan=pn)
    elif k == 'drop' and ok(k, t, 0.18):
        hit('wood_hit', t + 0.32, -30, pan=pn)
    elif k == 'pop' and ok(k, t, 0.12):
        hit('pop_light', t + 0.06, -29, pan=pn)
    elif k == 'click' and ok(k, t, 0.12):
        hit('select', t + 0.04, -30, pan=pn)
    elif k == 'head' and ok(k, t, 0.4):
        hit('sweep_small', t + 0.05, -32, pan=pn)
    elif k == 'word' and ok(k, t, 0.08):
        key(t + 0.02, -36)
    elif k == 'stretch' and ok(k, t, 0.5):
        hit('sweep_short', t + 0.05, -31)
    elif k == 'type' and ok(k, t, 0.3):
        for j in range(max(2, int(c.get('d', 0.6) / 0.09))): key(t + j * 0.09, -33)
    elif k == 'stamp' and ok(k, t, 0.11):
        hit('stamp_hit', t + 0.05, -22, pan=pn)
        if c.get('red'): hit('impact_deep', t + 0.06, -29)
    elif k == 'lock' and ok(k, t, 0.3):
        at('glitch_ui', t + 0.05, -30, pan=pn); hit('impact_deep', t + 0.62, -27)
    elif k == 'draw' and ok(k, t, 0.35):
        hit('pencil' if pan_i % 3 == 0 else 'sweep_short', t + 0.1, -32, pan=pn)
    elif k == 'crack' and ok(k, t, 0.5):
        hit('crack', t + 0.02, -22); hit('collapse', t + 0.35, -29)
    elif k == 'impact' and ok(k, t, 0.5):
        hit('impact_deep', t, -23)
    elif k == 'heart':
        at('heartbeat', t, -25, fade_out=0.3)
    elif k == 'sweep' and ok(k, t, 0.5):
        hit('sweep_long', t, -29)
    elif k in ('glitch', 'flash', 'pix'):
        pass  # carried by the reveal sound

# the opening: a cinematic hit under the title
at('intro_trans', 0.0, -24)
hit('impact_logo', 0.25, -27)
# the end card: three discs, then the glitching logo
e0 = SC['end'][0]
for k_, d in enumerate((0.05, 0.5, 0.95)):
    hit('wh_cine', e0 + d + 0.35, -22 - k_)
at('glitch_ui', e0 + 1.7, -21); hit('impact_logo', e0 + 1.75, -22)

# ---------------------------------------------------------------- master
mix = voice + mus + fx
peak = np.max(np.abs(mix))
if peak > 0.98:
    mix *= 0.98 / peak
tmp = f'{ROOT}/audio/mix_raw.wav'
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'pcm_f32le', tmp], input=mix.astype(np.float32).tobytes(), check=True)
m = subprocess.run(['ffmpeg', '-hide_banner', '-i', tmp, '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json', '-f', 'null', '-'], capture_output=True, text=True).stderr
j = json.loads(m[m.rindex('{'):m.rindex('}') + 1])
af = f"loudnorm=I=-14:TP=-1.5:LRA=11:measured_I={j['input_i']}:measured_TP={j['input_tp']}:measured_LRA={j['input_lra']}:measured_thresh={j['input_thresh']}:offset={j['target_offset']}:linear=true"
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', tmp, '-af', af, '-t', str(DUR), '-ar', str(SR), '-c:a', 'pcm_s24le', f'{ROOT}/audio/mix.wav'], check=True)
os.remove(tmp)
os.makedirs(f'{FILM}/assets/audio', exist_ok=True)
shutil.copy(f'{ROOT}/audio/mix.wav', f'{FILM}/assets/audio/mix.wav')
open(f'{FILM}/assets/audio/cues.html', 'w').write(
    f'      <audio id="mix" class="clip" src="assets/audio/mix.wav" data-start="0" data-duration="{DUR}" data-track-index="8" data-volume="1"></audio>\n')
print('mix ok', DUR, 'measured', j['input_i'], 'music rms', round(rms_db(mus[int(10 * SR):int(250 * SR)]), 1), 'fx rms', round(rms_db(fx), 1), 'voice rms', round(rms_db(voice[int(10 * SR):int(250 * SR)]), 1))
