"""Kashida (tatweel) justification after the calligraphic rules (port of hindukush/web/src/kashida.js),
measured with HarfBuzz shaping (PIL raqm) on the real Al-Quds files.
    python3 tools/kashida.py '<json: [{"lines":[...],"w":950,"size":140,"to":null}]>'"""
import sys, json, os
from PIL import ImageFont
FONTS = {700: 'quds_bold.ttf', 800: 'quds_extrabold.ttf', 900: 'quds_black.ttf', 950: 'quds_extrablack.ttf'}
DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'film/assets/fonts')
_f = {}
def font(w, size):
    k = (w, size)
    if k not in _f: _f[k] = ImageFont.truetype(os.path.join(DIR, FONTS[w]), size, layout_engine=ImageFont.Layout.RAQM)
    return _f[k]
def measure(s, size, w): return font(w, size).getlength(s, direction='rtl', language='ps')
T = 'ـ'
RIGHT_ONLY = set('اآأإٱدذرزژوؤةۀډړږۍےۓ')
def is_letter(c): return ('ؠ' <= c <= 'ي') or ('ٮ' <= c <= 'ۓ') or c == 'ە' or ('ۺ' <= c <= 'ۿ')
def joins_left(c): return is_letter(c) and c not in RIGHT_ONLY
def is_mark(c): return 'ً' <= c <= 'ٰ' or c == 'ٟ'
def slot(word):
    ch = list(word); L = [i for i, c in enumerate(ch) if not is_mark(c)]; cand = []
    for k in range(len(L) - 1):
        a, b = ch[L[k]], ch[L[k + 1]]
        if not joins_left(a) or not is_letter(b): continue
        if a == 'ل' and b in 'اآأإ': continue
        at = L[k + 1] - 1; last = (k + 1 == len(L) - 1); p = 6
        if a in 'سشصض': p = 1
        elif last and b in 'هۀة': p = 2
        elif last and b in 'یيېئۍىروزړ': p = 3
        elif last and b in 'نڼلک': p = 4
        elif last: p = 5
        cand.append([at, p, k])
    if not cand: return None
    if len(L) <= 2:
        for c in cand: c[1] += 4
    cand.sort(key=lambda c: (c[1], -c[2]))
    return cand[0]
def insert(word, at, n):
    ch = list(word); return ''.join(ch[:at + 1]) + T * n + ''.join(ch[at + 1:])
def stretch(line, target, size, w, maxper=6):
    words = line.split(' '); slots = [slot(x) for x in words]
    order = [i for i in range(len(words)) if slots[i]]
    order.sort(key=lambda i: (slots[i][1], -len(words[i])))
    if not order: return line
    n = [0] * len(words)
    build = lambda: ' '.join(insert(x, slots[i][0], n[i]) if n[i] else x for i, x in enumerate(words))
    cur = measure(line, size, w); tw = measure(T, size, w); guard = 0
    while target - cur > tw * 0.55 and guard < 200:
        guard += 1
        i = sorted(order, key=lambda a: (n[a] + (1 if slots[a][1] > 5 else 0), slots[a][1]))[0]
        if n[i] >= maxper: break
        n[i] += 1; cur = measure(build(), size, w)
    return build()
def justify(lines, size, w, to=None):
    ws = [measure(l, size, w) for l in lines]
    target = to if to is not None else max(ws)
    return [stretch(l, target, size, w) if target - ws[i] > 2 else l for i, l in enumerate(lines)]
if __name__ == '__main__':
    for job in json.loads(sys.argv[1]):
        out = justify(job['lines'], job['size'], job['w'], job.get('to'))
        print(json.dumps({'lines': out, 'widths': [round(measure(l, job['size'], job['w'])) for l in out]}, ensure_ascii=False))
