"""Tighten data/words.json (char-aligned) onto whisper's own word starts, so captions and headline words land
exactly when they are spoken. Each script word snaps to the nearest unused whisper start within 0.6 s, keeping
order; a few spots where whisper fused two words are set by hand. Source alignment stays in words_align.json."""
import json, bisect
W = json.load(open('data/words_align.json')); w = W['words']
ws = sorted(x[1] for s in json.load(open('data/whisper_large-v3-turbo.json')) for x in s['words'])
HAND = {85: 34.26, 86: 34.70, 87: 35.18, 376: 146.88, 377: 146.97, 378: 147.06, 379: 147.88, 380: 148.22, 381: 148.42}
used, prev, moved = set(), -1.0, 0
for i, x in enumerate(w):
    t = HAND.get(i)
    if t is None:
        j = bisect.bisect_left(ws, x[1])
        c = [k for k in (j - 1, j) if 0 <= k < len(ws) and k not in used and ws[k] > prev + 0.04 and abs(ws[k] - x[1]) < 0.6]
        if c:
            k = min(c, key=lambda k: abs(ws[k] - x[1])); used.add(k); t = ws[k]
        else:
            t = max(x[1], prev + 0.05)
    if abs(t - x[1]) > 0.01: moved += 1
    x[1] = round(t, 3); prev = t
for i, x in enumerate(w):   # end: just before the next word, never past its own whisper span by much
    nx = w[i + 1][1] if i + 1 < len(w) else x[2]
    x[2] = round(max(x[1] + 0.08, min(x[2], nx - 0.01) if nx > x[1] + 0.08 else x[1] + 0.08), 3)
json.dump(W, open('data/words.json', 'w'), ensure_ascii=False)
print('moved', moved, 'of', len(w))
