// Frame furniture for the Mansour film: background + giant keyword, HUD, headlines (with the reference's
// kashida stretch / shrink-to-kicker exits), the narration caption bar, the logo intro and the Hindukush
// end card. Every render(t) is a pure function of t.
import {E, clamp, prog, lerp, h, css, spring, noise, cue} from './util.js';
import {slot, measure} from './kashida.js';

const ZWJ = '‍', TAT = 'ـ';
const mixc = (a, b, k) => {
  const p = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const A = p(a), B = p(b);
  return `rgb(${A.map((v, i) => Math.round(lerp(v, B[i], k))).join(',')})`;
};

// ------------------------------------------------------------------------------------------------
export function background(root) {
  const bg = h('div', 'bg');
  // a broad, very soft light that wanders — no visible shapes, just a living gradient
  const lt = h('div', 'abs');
  css(lt, {width: '2200px', height: '2200px', background: 'radial-gradient(closest-side, rgba(255,255,255,.95), rgba(255,255,255,0))'});
  const tint = h('div', 'abs');
  css(tint, {width: '2400px', height: '2400px', background: 'radial-gradient(closest-side, rgba(120,160,255,.16), rgba(120,160,255,0))'});
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d'), d = x.createImageData(256, 256);
  let s = 4242;
  for (let i = 0; i < d.data.length; i += 4) {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    const v = 128 + ((s >> 8) % 90) - 45;
    d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255;
  }
  x.putImageData(d, 0, 0);
  const gr = h('div', 'grain');
  gr.style.backgroundImage = `url(${c.toDataURL()})`;
  const grid = h('div', 'grid');
  const vig = h('div', 'vig');
  bg.append(tint, lt, grid, vig, gr);
  root.appendChild(bg);
  return {
    render(t) {
      grid.style.backgroundPosition = `${(t * 5) % 72}px ${(t * 7.5) % 72}px`;
      grid.style.opacity = (0.8 + 0.2 * Math.sin(t * 0.27)).toFixed(3);
      lt.style.transform = `translate(${(-560 + 220 * Math.sin(t * 0.043)).toFixed(1)}px, ${(-700 + 260 * Math.cos(t * 0.031)).toFixed(1)}px)`;
      tint.style.transform = `translate(${(-700 + 300 * Math.cos(t * 0.037 + 1)).toFixed(1)}px, ${(-60 + 280 * Math.sin(t * 0.029)).toFixed(1)}px)`;
    },
  };
}

// giant faded keyword behind the scene — the accent word of the current headline, drifting slowly
export function bigWord(root, beats) {
  const lay = h('div', 'abs');
  css(lay, {width: '1080px', height: '1920px', overflow: 'hidden'});
  root.appendChild(lay);
  const L = [];
  for (const b of beats) {
    if (!b.head) continue;
    const m = b.head.match(/\{([^}]+)\}/);
    const wd = m ? m[1].split(' ').sort((p, q) => q.length - p.length)[0] : null;
    if (!wd) continue;
    if (L.length && L[L.length - 1].w === wd) continue;
    const sl = slot(wd);
    const txt = sl ? [...wd].slice(0, sl[0] + 1).join('') + TAT.repeat(2) + [...wd].slice(sl[0] + 1).join('') : wd;
    const e = h('div', 'bigw', txt);
    lay.appendChild(e);
    L.push({w: wd, e, t0: b.t, wdt: measure(txt, 600, 950)});
  }
  L.forEach((x, i) => { x.t1 = i + 1 < L.length ? L[i + 1].t0 : 1e9; });
  return {
    render(t, dark = 0) {
      for (const x of L) {
        const on = t > x.t0 - 0.6 && t < x.t1 + 0.7;
        x.e.style.display = on ? '' : 'none';
        if (!on) continue;
        const a = E.soft(prog(t, x.t0 - 0.2, x.t0 + 0.7)), b = E.soft(prog(t, x.t1 - 0.2, x.t1 + 0.6));
        // enters from the left edge, drifts right-to-left slowly (the reading direction), leaves with a lift
        const life = t - x.t0;
        const X = 1150 - x.wdt - life * 14 + (1 - a) * -60;
        x.e.style.transform = `translate(${X.toFixed(1)}px, ${(820 + (1 - a) * 40 - b * 40).toFixed(1)}px)`;
        x.e.style.opacity = (a * (1 - b) * (dark > 0.5 ? 0.06 : 0.055)).toFixed(4);
      }
    },
  };
}

// ------------------------------------------------------------------------------------------------
// HUD: top rule, section diamonds (left), film progress track (centre), section tag (right), bottom rule
export function hud(root, sections, LEAD, VE) {
  const el = h('div', 'hud');
  const rule = h('div', 'rule');
  const dots = h('div', 'dots');
  const D = sections.filter((s) => s.n).map(() => { const i = h('i'); dots.appendChild(i); return i; });
  const trk = h('div', 'trk'), tdm = h('i');
  trk.appendChild(tdm);
  const tag = h('div', 'tag2');
  const bar = h('b');
  tag.appendChild(bar);
  const T = sections.map((s) => { const sp = h('span', '', s.name); tag.appendChild(sp); return {s, sp, w: measure(s.name, 29, 800) + 48 + 14}; });
  el.append(rule, dots, trk, tag);
  const br = h('div', 'brule'), bi = h('i');
  br.appendChild(bi);
  root.append(el, br);
  sections.forEach((s, i) => { if (i) cue('section', s.t0); });
  return {
    render(t) {
      const k = E.io(prog(t, LEAD - 1.6, LEAD - 0.7));
      const fin = 1 - E.io(prog(t, VE + 0.1, VE + 0.5));
      rule.style.transform = `scaleX(${k.toFixed(3)})`;
      br.style.transform = `scaleX(${k.toFixed(3)})`;
      el.style.opacity = br.style.opacity = fin.toFixed(3);
      let cur = 0;
      sections.forEach((s, i) => { if (t >= s.t0) cur = i; });
      let di = 0;
      sections.forEach((s, i) => {
        if (!s.n) return;
        const d = D[di++];
        const on = t >= s.t0;
        const pk = on ? spring(prog(t, s.t0, s.t0 + 0.7) * 1.5, 9, 0.5) : 0;
        const ap = E.out(prog(t, LEAD - 1.3 + di * 0.06, LEAD - 0.9 + di * 0.06));
        d.style.background = on ? (i === cur ? 'var(--blue)' : 'var(--hud)') : 'transparent';
        d.style.borderColor = on && i === cur ? 'var(--blue)' : '';
        d.style.transform = `rotate(45deg) scale(${(ap * (on ? 0.7 + 0.3 * pk : 1)).toFixed(3)})`;
      });
      const pr = clamp((t - LEAD) / (VE - LEAD));
      tdm.style.left = (pr * 220).toFixed(1) + 'px';
      trk.style.opacity = E.out(prog(t, LEAD - 1.0, LEAD - 0.4)).toFixed(3);
      // tag: width glides to the current name; names roll vertically
      const ta = E.out(prog(t, LEAD - 1.0, LEAD - 0.3));
      let w = T[0].w;
      T.forEach((x, i) => {
        if (i === 0) return;
        const kk = E.io(prog(t, x.s.t0, x.s.t0 + 0.5));
        w = lerp(w, x.w, kk);
      });
      tag.style.width = (w * ta).toFixed(1) + 'px';
      tag.style.opacity = ta.toFixed(3);
      T.forEach((x, i) => {
        const a = i === 0 ? 1 : E.io(prog(t, x.s.t0, x.s.t0 + 0.5));
        const b = i + 1 < T.length ? E.io(prog(t, T[i + 1].s.t0, T[i + 1].s.t0 + 0.5)) : 0;
        x.sp.style.transform = `translateY(${((1 - a) * 52 - b * 52).toFixed(1)}px)`;
        x.sp.style.opacity = (a * (1 - b)).toFixed(3);
      });
      bar.style.transform = `scaleY(${(0.4 + 0.6 * Math.abs(Math.sin((t - T[cur].s.t0) * 1.4 + 1.2))).toFixed(3)})`;
    },
  };
}

// ------------------------------------------------------------------------------------------------
// headlines: per beat a small lead line + a big key line (the line that carries the accent). The accent
// word is blue and carries a live kashida strip (a clipped run of tatweels, joined with ZWJ so the
// letters keep their connected forms) whose width animates continuously.
// exits: 'blur' | 'shrink' (becomes the small kicker above the next) | 'stretch' (kashida runs out of the
// frame while the camera pans, then returns as the kicker) | 'up' (scrolls away with a tilt)
let strokeC = null;
const tatweelCentre = () => {
  if (strokeC != null) return strokeC;
  const cv = document.createElement('canvas');
  cv.width = 400; cv.height = 400;
  const x = cv.getContext('2d');
  x.font = '950 200px Quds'; x.fillStyle = '#000'; x.textBaseline = 'alphabetic';
  x.fillText(TAT.repeat(3), 20, 300);
  const d = x.getImageData(0, 0, 400, 400).data;
  let top = -1, bot = -1;
  for (let y = 0; y < 400; y++) {
    let on = false;
    for (let xx = 40; xx < 120; xx++) if (d[(y * 400 + xx) * 4 + 3] > 128) { on = true; break; }
    if (on) { if (top < 0) top = y; bot = y; }
  }
  strokeC = top < 0 ? 0.08 : (300 - (top + bot) / 2) / 200; // above the baseline, in em
  return strokeC;
};

export function headlines(root, beats, opt = {}) {
  const EXIT = opt.exit || {};
  const MAXW = 960;
  const HS = beats.filter((b) => b.head && b.head !== '-');
  const list = [];
  const tc = tatweelCentre();
  HS.forEach((b, i) => {
    const parts = b.head.split('/').map((s) => s.trim());
    let bigI = parts.findIndex((p) => p.includes('{'));
    if (bigI < 0) bigI = parts.length - 1;
    const el = h('div', 'hl');
    const words = [];
    let strip = null;
    let H = 0, bigPx = 0;
    parts.forEach((p, li) => {
      const big = li === bigI;
      const plain = p.replace(/[{}]/g, '');
      const toks = [];
      for (const q of p.split(/(\{[^}]+\})/).filter(Boolean)) {
        const acc = q.startsWith('{');
        for (const w of q.replace(/[{}]/g, '').split(' ').filter(Boolean)) toks.push([w, acc]);
      }
      let px;
      if (big) {
        const solo = parts.length === 1;
        px = solo ? 190 : toks.length <= 1 ? 150 : 128;
        while (measure(plain, px, 950) + px * 0.5 > MAXW && px > 60) px -= 2;
        bigPx = px;
      } else {
        px = 58;
        while (measure(plain, px, 800) > MAXW && px > 36) px -= 2;
      }
      const ln = h('div', 'ln ' + (big ? 'big' : 'sub'));
      ln.style.fontSize = px + 'px';
      // the strip goes into the longest accented word of the big line
      let host = -1;
      if (big) {
        let best = -1;
        toks.forEach(([w, acc], k) => { if (acc && slot(w) && [...w].length > best) { best = [...w].length; host = k; } });
      }
      toks.forEach(([w, acc], k) => {
        const sp = h('span', 'w' + (acc ? ' a' : ''));
        const tail = k < toks.length - 1 ? ' ' : '';
        if (k === host) {
          const sl = slot(w), ch = [...w];
          const pre = ch.slice(0, sl[0] + 1).join(''), post = ch.slice(sl[0] + 1).join('');
          const k_ = h('span', 'k');
          const pb = h('i', 'pb');
          k_.append(pb, document.createTextNode(TAT.repeat(140)));
          const dm = h('i', 'dm');
          k_.appendChild(dm);
          sp.append(document.createTextNode(pre + ZWJ), k_, document.createTextNode(ZWJ + post + tail));
          strip = {k: k_, pb, dm, px, rest: px * 0.62};
        } else sp.textContent = w + tail;
        ln.appendChild(sp);
        words.push(sp);
      });
      el.appendChild(ln);
      H += px * (big ? 1.16 : 1.3);
    });
    root.appendChild(el);
    list.push({b, el, words, strip, H, bigPx, t0: b.t, exit: EXIT[b.id] || 'blur', parts});
  });
  list.forEach((x, i) => {
    const nx = list[i + 1];
    x.t1 = nx ? nx.t0 : (opt.end ?? 1e9);
    x.next = nx;
    x.kick = i > 0 && (list[i - 1].exit === 'shrink' || list[i - 1].exit === 'stretch') ? list[i - 1] : null;
    const pv = list[i - 1];
    const d0 = pv && pv.exit === 'stretch' ? 0.42 : pv && (pv.exit === 'blur' || pv.exit === 'up') ? 0.12 : 0;
    cue('head', x.t0 + d0, {n: x.words.length});
    if (x.exit === 'stretch') cue('stretch', x.t1 - 0.1);
    if (x.exit === 'shrink') cue('shrink', x.t1 - 0.05);
  });
  // the kicker scale makes the old key line ~46px tall
  const KY = 252;
  const Y = (x) => (x.kick ? 452 : 408) - x.H / 2;
  return {
    render(t, dark = 0) {
      for (const x of list) {
        const kickEnd = x.next ? x.next.t1 : x.t1;
        const isK = x.exit === 'shrink' || x.exit === 'stretch';
        const on = t >= x.t0 - 0.05 && t < (isK ? kickEnd + 0.5 : x.t1 + 0.6);
        x.el.style.display = on ? '' : 'none';
        if (!on) continue;
        // entrance: words rise in from a blur, staggered
        const pv = list[list.indexOf(x) - 1];
        const d0 = x.kick && x.kick.exit === 'stretch' ? 0.42 : pv && (pv.exit === 'blur' || pv.exit === 'up') ? 0.12 : 0;
        x.words.forEach((w, k) => {
          const a = E.out(prog(t, x.t0 + d0 + k * 0.06, x.t0 + d0 + 0.5 + k * 0.06));
          w.style.opacity = a.toFixed(3);
          w.style.transform = `translateY(${((1 - a) * 40).toFixed(1)}px)`;
          w.style.filter = a < 0.995 ? `blur(${((1 - a) * 9).toFixed(1)}px)` : 'none';
        });
        let sw = 0;
        if (x.strip) sw = x.strip.rest * E.out(prog(t, x.t0 + d0 + 0.3, x.t0 + d0 + 1.1));
        let ty = Y(x), tx = 0, sc = 1, op = 1, bl = 0;
        const ks = 46 / x.bigPx;
        if (x.exit === 'blur') {
          const k = E.in(prog(t, x.t1 - 0.2, x.t1 + 0.14));
          ty -= k * 46; op = 1 - k; bl = k * 10;
        } else if (x.exit === 'up') {
          const k = E.io(prog(t, x.t1 - 0.1, x.t1 + 0.5));
          ty -= k * 900; op = 1 - E.in(prog(t, x.t1 + 0.1, x.t1 + 0.45)); bl = k * 6;
        } else if (x.exit === 'shrink' || x.exit === 'stretch') {
          let k;
          if (x.exit === 'shrink') k = E.io(prog(t, x.t1 - 0.05, x.t1 + 0.45));
          else {
            // kashida runs: the strip grows by ~1.5 frame widths, the line drifts right with the camera
            const s = E.in(prog(t, x.t1 - 0.12, x.t1 + 0.38));
            if (x.strip) sw += s * 1700;
            tx = s * 760;
            op = t < x.t1 + 0.38 ? 1 : 0;
            k = t < x.t1 + 0.38 ? 0 : 1;
            if (t >= x.t1 + 0.38) {
              sw = x.strip ? x.strip.rest : 0; tx = 0;
              const r = E.out(prog(t, x.t1 + 0.38, x.t1 + 0.8));
              op = r; bl = (1 - r) * 8;
            }
          }
          // settle as the kicker above the next headline
          ty = lerp(ty, KY - (x.H * ks) / 2 + (x.parts.length > 1 ? 0 : 6), k);
          sc = lerp(1, ks * 1.0, k);
          if (k > 0 && x.exit === 'shrink') op = lerp(1, 0.62, k);
          else if (k > 0) op *= 0.62;
          const ke = E.in(prog(t, kickEnd - 0.12, kickEnd + 0.3));
          op *= 1 - ke; bl += ke * 8; ty -= ke * 40;
        }
        if (x.strip) {
          x.strip.k.style.width = sw.toFixed(1) + 'px';
          const pbY = x.strip.pb.offsetTop;
          x.strip.dm.style.top = (pbY - tc * x.strip.px).toFixed(1) + 'px';
          const dk = E.out(prog(t, x.t0 + 0.75, x.t0 + 1.1));
          x.strip.dm.style.opacity = (sw > x.strip.px * 0.3 ? dk : 0).toFixed(3);
          x.strip.dm.style.left = x.exit === 'stretch' && t > x.t1 - 0.12 && t < x.t1 + 0.38 ? `${(50 + 30 * E.in(prog(t, x.t1 - 0.12, x.t1 + 0.38))).toFixed(1)}%` : '50%';
        }
        x.el.style.transform = `translate(${tx.toFixed(1)}px, ${ty.toFixed(1)}px) scale(${sc.toFixed(4)})`;
        x.el.style.opacity = clamp(op).toFixed(3);
        x.el.style.filter = bl > 0.2 ? `blur(${bl.toFixed(1)}px)` : 'none';
      }
    },
  };
}

// ------------------------------------------------------------------------------------------------
// narration caption bar: each phrase is written word by word as it is read; a soft highlight glides from
// word to word; a round voice icon pulses with the voice; a thin line measures the phrase
export function captions(root, words, env, LEAD, t0, t1, Y = 1700) {
  const bar = h('div', 'cap2');
  const clip = h('div', 'clip');
  const sh = h('div', 'sh'), pr = h('div', 'pr');
  const tx = h('div', 'tx');
  const wh = h('div', 'wh');
  tx.appendChild(wh);
  clip.append(sh, tx, pr);
  const ring = h('div', 'ring'), ic = h('div', 'ic');
  const bars = [0, 1, 2, 3, 4].map(() => { const i = h('i'); ic.appendChild(i); return i; });
  bar.append(clip, ring, ic);
  root.appendChild(bar);
  const FS = 41, MAXW = 770;
  const chunks = [];
  let cur = [];
  const flush = () => { if (cur.length) chunks.push(cur); cur = []; };
  const WEAK = new Set(['د', 'او', 'په', 'له', 'تر', 'چې', 'یې', 'هم', 'کې', 'پر', 'سره', 'ته', 'څخه', 'هغه', 'یو', 'یوه', 'خو', 'بلکې']);
  words.forEach((w) => {
    if (w[0] === '-' ) { flush(); return; }
    if (cur.length && w[3] !== cur[cur.length - 1][3]) flush();
    const tryW = measure([...cur, w].map((x) => x[0]).join(' '), FS, 700);
    if (cur.length && tryW > MAXW) {
      const carry = [];
      while (cur.length > 2 && WEAK.has(cur[cur.length - 1][0])) carry.unshift(cur.pop());
      flush(); cur = carry;
    }
    cur.push(w);
    if (/[.؟!؛:]$/.test(w[0]) || (/،$/.test(w[0]) && cur.length >= 4)) flush();
  });
  flush();
  const C = chunks.map((ws) => {
    const e = h('div', 'ch');
    const sp = ws.map((w, k) => { const s_ = h('span', '', w[0].replace(/^-+|-+$/g, '') + (k < ws.length - 1 ? ' ' : '')); e.appendChild(s_); return s_; });
    tx.appendChild(e);
    return {e, sp, ws, a: ws[0][1] + LEAD, b: ws[ws.length - 1][2] + LEAD, box: null};
  });
  for (let i = 0; i < C.length; i++) C[i].end = i < C.length - 1 ? Math.max(C[i].b + 0.12, C[i + 1].a - 0.3) : C[i].b + 0.7;
  for (let i = 0; i < C.length; i++) C[i].in = i ? Math.max(C[i].a - 0.22, C[i - 1].end + 0.2) : C[i].a - 0.22;
  return {
    render(t) {
      const k = E.out(prog(t, t0, t0 + 0.8)) * (1 - E.in(prog(t, t1 - 0.4, t1)));
      bar.style.display = k > 0.001 ? '' : 'none';
      if (k <= 0.001) return;
      bar.style.opacity = k.toFixed(3);
      bar.style.transform = `translateY(${(Y - 60 + (1 - k) * 70).toFixed(1)}px) scale(${(0.92 + 0.08 * k).toFixed(4)})`;
      sh.style.transform = `translateX(${(-340 + ((t * 110) % 1700)).toFixed(1)}px) skewX(-20deg)`;
      const fi = Math.max(0, Math.min(env.length - 1, Math.round((t - LEAD) * 30)));
      const lv = t >= LEAD ? env[fi] : 0;
      bars.forEach((b, j) => {
        const hh = 12 + 40 * clamp(lv * (0.6 + 0.4 * Math.abs(Math.sin(t * 8.5 + j * 1.9))) * [0.55, 0.85, 1, 0.8, 0.5][j] * 1.7);
        b.style.height = hh.toFixed(1) + 'px';
      });
      const rp = (t * 0.9) % 1;
      ring.style.transform = `scale(${(1 + rp * 0.42).toFixed(3)})`;
      ring.style.opacity = ((1 - rp) * 0.75 * clamp(lv * 2.2)).toFixed(3);
      let hlOn = 0, hx = 0, hw = 0;
      for (const c of C) {
        const on = t >= c.in - 0.02 && t < c.end + 0.25;
        c.e.style.display = on ? '' : 'none';
        if (!on) continue;
        if (!c.box) c.box = c.sp.map((s_) => [s_.offsetLeft, s_.offsetWidth]);
        const ki = E.out(prog(t, c.in, c.in + 0.3)), ko = E.in(prog(t, c.end, c.end + 0.22));
        c.e.style.opacity = (1 - ko).toFixed(3);
        c.e.style.transform = `translateY(${(-ko * 36).toFixed(1)}px)`;
        c.e.style.filter = ko > 0.01 ? `blur(${(ko * 7).toFixed(1)}px)` : 'none';
        // words are written as they are read
        let last = -1;
        c.sp.forEach((s_, j) => {
          const w = c.ws[j];
          const ws = w[1] + LEAD;
          const r = E.out(prog(t, ws - 0.08, ws + 0.16));
          s_.style.opacity = (j === 0 ? Math.max(r, ki * 0) : r).toFixed(3);
          s_.style.transform = `translateY(${((1 - r) * 10).toFixed(1)}px)`;
          s_.style.filter = r < 0.99 ? `blur(${((1 - r) * 5).toFixed(1)}px)` : 'none';
          if (t >= ws - 0.08) last = j;
        });
        if (last >= 0 && ko < 1) {
          // highlight glides from the previous word to the current one
          const w = c.ws[last], ws = w[1] + LEAD;
          const g = E.io(prog(t, ws - 0.08, ws + 0.14));
          const [x1, w1] = c.box[last];
          const [x0, w0] = last > 0 ? c.box[last - 1] : [x1 + w1, 0];
          hx = lerp(x0, x1, g); hw = lerp(w0, w1, g);
          const hold = t < w[2] + LEAD + 0.25 ? 1 : 1 - E.io(prog(t, w[2] + LEAD + 0.25, w[2] + LEAD + 0.6));
          hlOn = Math.max(hlOn, (1 - ko) * hold * (last === 0 ? g : 1));
          const pk = prog(t, c.a, c.b);
          pr.style.width = '740px';
          pr.style.transform = `scaleX(${(pk * (1 - ko)).toFixed(4)})`;
        }
      }
      wh.style.opacity = (hlOn * 0.95).toFixed(3);
      wh.style.left = (hx - 12).toFixed(1) + 'px';
      wh.style.width = Math.max(0, hw + 14).toFixed(1) + 'px';
    },
  };
}

// ------------------------------------------------------------------------------------------------
// intro sting (the reference's logo reveal in Hindukush colours): a blue diamond drops and springs into
// the mark, the word unblurs in from the right, an underline draws; then the logo glides down to the
// bottom watermark under the caption bar
export function intro(root, LEAD, VE, D = 0) {
  const wrap = h('div', 'abs');
  css(wrap, {width: '1080px', height: '1920px', zIndex: '40', pointerEvents: 'none'});
  const LW = 700, LH = (LW * 559) / 1699;
  const full = h('div', 'wm');
  css(full, {width: LW + 'px', height: LH + 'px', transformOrigin: '50% 50%'});
  const word = h('img', 'wm'); word.src = 'assets/brand/logo_word.png';
  const wordL = h('img', 'wm'); wordL.src = 'assets/brand/logo_word.png';
  const markI = h('img', 'wm'); markI.src = 'assets/brand/logo_mark.png';
  const MW = (LH * 361) / 559, WW = (LH * 1338) / 559;
  css(word, {height: LH + 'px', width: WW + 'px', left: '0px'});
  css(wordL, {height: LH + 'px', width: WW + 'px', left: '0px', filter: 'brightness(0) invert(1)', opacity: '0'});
  css(markI, {height: LH + 'px', width: MW + 'px', left: LW - MW + 'px', transformOrigin: '50% 60%'});
  full.append(word, wordL, markI);
  const dm = h('div', 'wm');
  css(dm, {width: '54px', height: '54px', background: 'linear-gradient(135deg,#5b8cff,#2a62e8)', boxShadow: '0 16px 30px rgba(42,98,232,.35)'});
  const ul = h('div', 'wm');
  css(ul, {width: '300px', height: '8px', borderRadius: '4px', background: 'linear-gradient(90deg,#9fc0ff,#2a62e8)', transformOrigin: '100% 50%'});
  const tick = h('div', 'wm');
  css(tick, {width: '16px', height: '16px', background: '#0b1a3c', transform: 'rotate(45deg)'});
  wrap.append(full, ul, tick, dm);
  root.appendChild(wrap);
  cue('introDrop', D + 0.12); cue('introLand', D + 0.62); cue('introMark', D + 0.92); cue('introWord', D + 1.3); cue('introGlide', LEAD - 1.25);
  const WM = {y: 1852, h: 50};
  const mx = 540 - LW / 2 + LW - MW / 2, my = 880; // mark centre while big
  return {
    render(T, dark = 0) {
      wordL.style.opacity = dark.toFixed(3);
      word.style.opacity = (1 - dark).toFixed(3);
      const t = T - D; // the build runs D seconds later (the thumbnail opens the film); the glide keeps its time
      // logo: big at the centre, then glides to the watermark
      const g = E.io(prog(T, LEAD - 1.25, LEAD - 0.35));
      const fin = 1 - E.io(prog(T, VE + 0.05, VE + 0.45));
      const s = lerp(1, WM.h / LH, g);
      const cy = lerp(880, WM.y, g);
      full.style.transform = `translate(${(540 - LW / 2).toFixed(1)}px, ${(cy - LH / 2).toFixed(1)}px) scale(${s.toFixed(4)})`;
      full.style.opacity = (t < 0.8 ? 0 : fin).toFixed(3);
      // the diamond: falls with a motion stretch, lands with a squash, then springs into the mark
      const f = prog(t, 0.12, 0.62);
      const dy = t < 0.62 ? lerp(-120, my, E.in(f)) : my;
      const sy = t < 0.62 ? 1 + 0.9 * E.in(f) : 1 - 0.28 * Math.exp(-(t - 0.62) * 9) * Math.cos((t - 0.62) * 22);
      const sw = E.out(prog(t, 0.9, 1.15));
      const dsz = lerp(1, 2.6, sw);
      css(dm, {display: t > 0.1 && t < 1.2 ? '' : 'none', opacity: (1 - E.io(prog(t, 1.0, 1.18))).toFixed(3),
        transform: `translate(${(mx - 27).toFixed(1)}px, ${(dy - 27).toFixed(1)}px) scale(${(dsz / Math.sqrt(sy)).toFixed(3)}, ${(dsz * sy).toFixed(3)}) rotate(${(45 + 45 * sw).toFixed(1)}deg)`,
        filter: t < 0.62 && f > 0.2 ? `blur(${(f * 3).toFixed(1)}px)` : 'none'});
      const mk = spring(prog(t, 0.92, 1.8) * 1.5, 8, 0.5);
      markI.style.opacity = (T < LEAD ? E.out(prog(t, 0.92, 1.1)) : 1).toFixed(3);
      markI.style.transform = `scale(${(T < LEAD ? 0.4 + 0.6 * mk : 1).toFixed(3)}) rotate(${(T < LEAD ? (1 - mk) * -25 : 0).toFixed(2)}deg)`;
      // word: unblurs in from the right (the reading direction) with a short slide
      const wk = E.out(prog(t, 1.3, 2.1));
      word.style.clipPath = wordL.style.clipPath = T < LEAD ? `inset(0 0 0 ${((1 - wk) * 100).toFixed(1)}%)` : 'none';
      word.style.filter = T < LEAD && wk < 0.99 ? `blur(${((1 - wk) * 12).toFixed(1)}px)` : 'none';
      word.style.transform = `translateX(${((1 - wk) * 60).toFixed(1)}px)`;
      // underline + tick under the big logo; they fold away before the glide
      const away = 1 - E.in(prog(T, LEAD - 1.45, LEAD - 1.1));
      const lk = E.out(prog(t, 1.85, 2.4)) * away;
      css(ul, {transform: `translate(${(540 - 150).toFixed(1)}px, ${(880 + LH / 2 + 50).toFixed(1)}px) scaleX(${lk.toFixed(3)})`, opacity: lk.toFixed(3)});
      const tk = E.out(prog(t, 2.2, 2.5)) * (T < LEAD - 1.45 ? 1 : 0); // at LEAD-1.45 the tick drops away as the tree's root (scenes.js)
      css(tick, {transform: `translate(${(540 - 150 - 30).toFixed(1)}px, ${(880 + LH / 2 + 46).toFixed(1)}px) rotate(45deg) scale(${tk.toFixed(3)})`});
    },
  };
}

// ------------------------------------------------------------------------------------------------
// the Hindukush end card: three discs cover the frame, the light logo glitches in, the handle fades in
export function endCard(root, t0) {
  const el = h('div', 'abs');
  css(el, {width: '1080px', height: '1920px', overflow: 'hidden', zIndex: '60'});
  const discs = ['#EAA500', '#ffffff', '#051449'].map((c) => { const d = h('div', 'odisc'); d.style.background = c; el.appendChild(d); return d; });
  const LW = 800, LH = (LW * 559) / 1699;
  const box = h('div', 'ologo');
  css(box, {left: 540 - LW / 2 + 'px', top: 900 - LH / 2 + 'px', width: LW + 'px', height: LH + 'px'});
  box.innerHTML = `<img class="lg" src="assets/brand/logo_full_light.png"><img class="gh g1" src="assets/brand/logo_ghost.png"><img class="gh g2" src="assets/brand/logo_ghost.png">`;
  const handle = h('div', 'ohandle', '@hindukush');
  el.append(box, handle);
  root.appendChild(el);
  const lg = box.querySelector('.lg'), g1 = box.querySelector('.g1'), g2 = box.querySelector('.g2');
  const P3 = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  const T = t0 + 1.65;
  [0.05, 0.5, 0.95].forEach((d) => cue('disc', t0 + d));
  cue('glitch', T + 0.05);
  const gx = [0, -14, 9, -6, 12, 0], bx = [0, 12, -10, 7, -12, 0];
  const clips = ['inset(10% 0% 55% 0%)', 'inset(60% 0% 8% 0%)', 'inset(30% 0% 40% 0%)'];
  return {
    render(t) {
      if (t < t0) { el.style.display = 'none'; return; }
      el.style.display = '';
      [0.05, 0.5, 0.95].forEach((d, i) => { discs[i].style.transform = `scale(${P3(prog(t, t0 + d, t0 + d + 0.7))})`; });
      const lk = E.out(prog(t, T, T + 0.6));
      box.style.opacity = String(lk);
      box.style.transform = `translateY(${-E.out(prog(t, T + 0.8, t0 + 5.0)) * 10}px) scale(${lerp(0.9, 1, lk)})`;
      const g = t >= T + 0.05 && t < T + 0.55;
      const step = Math.floor((t - T - 0.05) / 0.1);
      const flick = g && Math.floor((t - T - 0.05) / 0.06) % 2 === 0;
      const ci = Math.floor((t - T - 0.1) / (0.45 / 4));
      lg.style.clipPath = t >= T + 0.1 && ci >= 0 && ci < 3 ? clips[ci] : 'none';
      const on = g && step >= 0 && step < 6;
      g1.style.opacity = on && flick ? '0.55' : '0';
      g2.style.opacity = on && flick ? '0.55' : '0';
      g1.style.left = (on ? gx[step] : 0) + 'px'; g2.style.left = (on ? bx[step] : 0) + 'px';
      const sk = E.out(prog(t, T + 0.7, T + 1.4));
      handle.style.opacity = String(sk);
      handle.style.transform = `translateY(${(1 - sk) * 20}px)`;
    },
  };
}

// dark-mode colours for the furniture (headline, HUD, giant word)
export function setDark(app, k) {
  css(app, {
    '--hi': mixc('#0b1a3c', '#ffffff', k), '--hs': mixc('#3d4a66', '#c3d2f2', k), '--ha': mixc('#2a62e8', '#7fa8ff', k),
    '--hd': mixc('#0b1a3c', '#ffffff', k), '--hud': mixc('#0b1a3c', '#c3d2f2', k), '--tagbg': mixc('#0d1f4f', '#2a62e8', k), '--capring': `rgba(159,192,255,${(0.2 + 0.35 * k).toFixed(3)})`,
    '--bw': k > 0.5 ? '#ffffff' : '#0b1a3c',
  });
}

// ------------------------------------------------------------------------------------------------
// the thumbnail: the film's opening frame (held, then it dissolves into the logo sting) and the cover
// image. The split tree with the two men, the title below in kashida-justified Al-Quds, the logo.
import {justify} from './kashida.js';
export function thumb(root, tOut = 0.9) {
  const el = h('div', 'abs');
  css(el, {width: '1080px', height: '1920px', zIndex: '45', overflow: 'hidden'});
  const NSv = (w, hh, body) => `<svg width="${w}" height="${hh}" viewBox="0 0 ${w} ${hh}" style="position:absolute;left:0;top:0;overflow:visible">${body}</svg>`;
  const P = (c) => `<svg viewBox="0 0 100 120" width="100%" height="100%"><circle cx="50" cy="32" r="24" fill="${c}"/><path d="M8 118 C10 78 30 64 50 64 C70 64 90 78 92 118 Z" fill="${c}"/></svg>`;
  const card = (x, y, r, name, ring, fill) => `<div class="card" style="position:absolute;left:${x - 175}px;top:${y - 215}px;width:350px;height:430px;transform:rotate(${r}deg)">
      <div style="position:absolute;left:50%;top:44px;width:230px;height:230px;margin-left:-115px;border-radius:50%;background:${ring};overflow:hidden;box-shadow:0 0 0 8px #fff, 0 0 0 13px ${fill}">
        <div style="position:absolute;left:43px;top:44px;width:144px;height:192px">${P(fill)}</div></div>
      <div style="position:absolute;left:0;right:0;top:304px;text-align:center;font:900 ${name.length > 11 ? 42 : 50}px Quds;color:#0b1a3c;white-space:nowrap">${name}</div>
      <div style="position:absolute;left:50%;top:382px;width:110px;height:9px;margin-left:-55px;border-radius:5px;background:${fill}"></div></div>`;
  // title: two lines justified to one width with kashida; the key word in blue
  // the lead line smaller, the key line large; both brought to one width with kashida (never wider gaps)
  const A = 'په مقاومت جبهه کې', Bt = 'تازه انشعاب';
  const p1 = Math.min(104, (100 * 880) / measure(A, 100, 950)), p2 = Math.min(178, (100 * 880) / measure(Bt, 100, 950));
  const TW = Math.max(measure(A, p1, 950), measure(Bt, p2, 950));
  const [J1] = justify([A], p1, 950, TW, 3), [J2] = justify([Bt], p2, 950, TW, 3);
  const l2 = J2.split(' ');
  const title = `<div style="position:absolute;left:0;right:0;bottom:262px;text-align:center;font-family:Quds;font-weight:950;color:#0b1a3c;white-space:nowrap">
      <div style="font-size:${p1.toFixed(1)}px;line-height:1.4;color:#13296b">${J1}</div>
      <div style="font-size:${p2.toFixed(1)}px;line-height:1.1">${l2.slice(0, -1).join(' ')} <span style="color:#2a62e8">${l2[l2.length - 1]}</span></div></div>`;
  const sub = `<div style="position:absolute;left:50%;top:1688px;transform:translateX(-50%);height:96px;padding:0 44px;border-radius:48px;display:flex;align-items:center;gap:18px;
      background:linear-gradient(100deg,#1a3a9a,#0b1a46);color:#fff;font:800 46px Quds;white-space:nowrap;box-shadow:0 18px 40px rgba(13,31,79,.3)">
      <i style="width:16px;height:16px;background:#9fc0ff;transform:rotate(45deg);display:block"></i>عبدالحفیظ منصور هم لار جلا کړه</div>`;
  const tree = NSv(1080, 1920, `
      <path d="M540 1290 L540 1010" stroke="#0b1a3c" stroke-width="16" stroke-linecap="round"/>
      <circle cx="540" cy="1292" r="20" fill="#0b1a3c"/>
      <path d="M540 1010 C 540 880, 260 900, 250 790" stroke="#2a62e8" stroke-width="14" stroke-dasharray="34 20" fill="none"/>
      <path d="M598 930 C 680 880, 830 880, 838 762" stroke="#2a62e8" stroke-width="14" stroke-dasharray="34 20" fill="none"/>
      <path d="M560 962 L606 924 M578 980 L624 942" stroke="#0b1a3c" stroke-width="8" stroke-linecap="round"/>
      <rect x="523" y="993" width="34" height="34" fill="#0b1a3c" transform="rotate(45 540 1010)"/>
      <rect x="490" y="960" width="100" height="100" fill="none" stroke="#2a62e8" stroke-width="4" opacity=".5" transform="rotate(45 540 1010)"/>
      <rect x="465" y="935" width="150" height="150" fill="none" stroke="#2a62e8" stroke-width="3" opacity=".25" transform="rotate(45 540 1010)"/>`);
  el.innerHTML = `<div class="bg"><div class="grid"></div><div class="vig"></div></div>
    <div class="bigw" style="opacity:.06;transform:translate(-560px, 760px)">انشــعاب</div>
    ${tree}
    ${card(250, 560, -6, 'احمد مسعود', '#dfe8fb', '#13296b')}
    ${card(838, 528, 7, 'عبدالحفیظ منصور', '#d4e2ff', '#2a62e8')}
    <div class="tagp" style="position:absolute;left:220px;top:1150px">مقاومت جبهه</div>
    <img src="assets/brand/logo_full.png" style="position:absolute;right:56px;top:70px;height:96px">
    <div style="position:absolute;left:70px;top:112px;display:flex;gap:10px">${'<i style="width:16px;height:16px;transform:rotate(45deg);border:2.5px solid #0b1a3c;display:block"></i>'.repeat(3)}</div>
    ${title}${sub}`;
  root.appendChild(el);
  return {
    el,
    render(t) {
      const k = E.io(prog(t, 0.45, tOut));
      el.style.display = k >= 1 ? 'none' : '';
      el.style.opacity = (1 - k).toFixed(3);
      el.style.transform = `scale(${(1 + 0.06 * k).toFixed(4)})`;
      el.style.filter = k > 0.01 ? `blur(${(k * 14).toFixed(1)}px)` : 'none';
    },
  };
}
