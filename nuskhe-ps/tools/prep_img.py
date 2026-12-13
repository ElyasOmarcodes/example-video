"""Two-ink print treatment for the Higgsfield cut-outs and plates.
Usage: python3 -I prep_img.py <raw_dir> <out_dir>
 - cut-outs (RGBA): gradient-mapped to navy or orange ink with a soft dot screen,
   a clean white paper edge (scissor cut) and a baked contact shadow.
 - plates (RGB): navy ink + dot screen, and an orange version.
"""
import sys, os
import numpy as np
from PIL import Image, ImageFilter

RAW, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)

def hexrgb(h):
    h = h.lstrip('#'); return np.array([int(h[i:i+2], 16) for i in (0, 2, 4)], np.float32) / 255

RAMPS = {
    # ink coverage k: 0 = paper, 1 = full ink
    'navy':   [(0.00, '#FFFFFF'), (0.18, '#E9EEF6'), (0.50, '#5C77A3'), (0.78, '#1B3463'), (1.00, '#06132E')],
    'orange': [(0.00, '#FFFFFF'), (0.18, '#FFF0D6'), (0.50, '#F6A21C'), (0.78, '#D9700A'), (1.00, '#5E2A02')],
}

def gradient_map(k, ramp):
    stops = [s for s, _ in ramp]; cols = [hexrgb(c) for _, c in ramp]
    out = np.zeros(k.shape + (3,), np.float32)
    for i in range(len(stops) - 1):
        a, b = stops[i], stops[i + 1]
        m = (k >= a) & (k <= b)
        t = ((k - a) / (b - a))[m][:, None]
        out[m] = cols[i] * (1 - t) + cols[i + 1] * t
    return out

def dot_screen(k, cell, angle_deg=45.0):
    """AM halftone coverage for ink k (0..1), anti-aliased."""
    h, w = k.shape
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    a = np.deg2rad(angle_deg)
    u = (xx * np.cos(a) + yy * np.sin(a)) / cell
    v = (-xx * np.sin(a) + yy * np.cos(a)) / cell
    du = (u - np.floor(u) - 0.5); dv = (v - np.floor(v) - 0.5)
    d = np.sqrt(du * du + dv * dv) * cell          # px from the cell centre
    r = cell * np.sqrt(np.clip(k, 0, 1) / np.pi)  # dot radius for coverage k
    return np.clip(r - d + 0.5, 0, 1)

def ink_from_rgb(rgb):
    L = rgb[..., 0] * 0.299 + rgb[..., 1] * 0.587 + rgb[..., 2] * 0.114
    L = np.clip((L - 0.04) / (0.96 - 0.04), 0, 1) ** 0.92
    return 1 - L

def treat(rgb, ink, cell, mix):
    k = ink_from_rgb(rgb)
    kd = dot_screen(k, cell)
    k2 = np.clip(k * (1 - mix) + kd * mix, 0, 1)
    return gradient_map(k2, RAMPS[ink])

def cutout(name, ink, edge=9, cell=5.0, mix=0.42, shadow=True):
    im = Image.open(os.path.join(RAW, name + '.png')).convert('RGBA')
    bb = im.getchannel('A').point(lambda a: 255 if a > 8 else 0).getbbox()
    im = im.crop(bb)
    pad = edge * 2 + 40
    W, H = im.width + 2 * pad, im.height + 2 * pad
    base = Image.new('RGBA', (W, H), (0, 0, 0, 0)); base.paste(im, (pad, pad))
    arr = np.asarray(base).astype(np.float32) / 255
    rgb, a = arr[..., :3], arr[..., 3]
    col = treat(rgb, ink, cell, mix)
    # white paper edge: dilate alpha, smooth, re-threshold for a clean scissor line
    A = Image.fromarray((a * 255).astype(np.uint8))
    dil = A.filter(ImageFilter.MaxFilter(edge * 2 + 1)).filter(ImageFilter.GaussianBlur(edge * 0.45))
    dil = np.asarray(dil).astype(np.float32) / 255
    paper = np.clip((dil - 0.35) * 6, 0, 1)
    out_rgb = col * a[..., None] + np.array([1, 1, 1], np.float32) * (1 - a[..., None])
    out_a = np.maximum(paper, a)
    layer = np.dstack([out_rgb, out_a])
    res = Image.fromarray((layer * 255).astype(np.uint8), 'RGBA')
    if shadow:
        sh = Image.fromarray((out_a * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(14))
        sh_arr = np.asarray(sh).astype(np.float32) / 255 * 0.30
        shadow_img = np.zeros((H, W, 4), np.float32)
        shadow_img[..., :3] = hexrgb('#0A1A3A')
        shadow_img[..., 3] = sh_arr
        S = Image.fromarray((shadow_img * 255).astype(np.uint8), 'RGBA')
        canvas = Image.new('RGBA', (W, H + 16), (0, 0, 0, 0))
        canvas.alpha_composite(S, (0, 14))
        canvas.alpha_composite(res, (0, 0))
        res = canvas
    bb = res.getchannel('A').point(lambda v: 255 if v > 2 else 0).getbbox()
    res = res.crop(bb)
    suffix = '' if ink == 'navy' else '_o'
    res.save(os.path.join(OUT, name + suffix + '.png'), optimize=True)
    return res.size

def plate(name, ink, cell=6.0, mix=0.5, max_h=2300):
    im = Image.open(os.path.join(RAW, name + '.png')).convert('RGB')
    if im.height > max_h:
        im = im.resize((round(im.width * max_h / im.height), max_h), Image.LANCZOS)
    arr = np.asarray(im).astype(np.float32) / 255
    col = treat(arr, ink, cell, mix)
    suffix = '' if ink == 'navy' else '_o'
    Image.fromarray((col * 255).astype(np.uint8)).save(os.path.join(OUT, name + suffix + '.jpg'), quality=90)

CUT = ['building', 'dollars', 'helicopter', 'podium', 'figures', 'chess', 'glove', 'docs', 'chair',
       'vane', 'marionette', 'crutches', 'scaffold', 'rx']
ORANGE = ['dollars', 'chair', 'rx', 'building', 'podium', 'helicopter', 'figures', 'docs', 'scaffold', 'crutches', 'vane', 'marionette', 'chess', 'glove']
for n in CUT:
    print(n, cutout(n, 'navy'))
for n in ORANGE:
    print(n, 'orange', cutout(n, 'orange'))
for n in ['kabul', 'hall', 'crowd', 'road']:
    plate(n, 'navy'); plate(n, 'orange'); print('plate', n)
