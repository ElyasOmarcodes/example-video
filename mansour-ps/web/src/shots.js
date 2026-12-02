// Shots and the camera moves between them, after the reference: pan (with the kashida stretch), tilt
// (with the swoosh), zoom into a detail (frame in frame), paper drop, cross-blur, pillars, and the diamond
// iris into / out of a dark scene. Moves carry a directional motion blur measured from their velocity.
import {E, clamp, prog, lerp, h, css, spring, cue} from './util.js';

const NS = 'http://www.w3.org/2000/svg';
let defs = null, SID = 0;
const mbFilter = () => {
  if (!defs) {
    const s = document.createElementNS(NS, 'svg');
    s.setAttribute('width', 0); s.setAttribute('height', 0);
    s.style.position = 'absolute';
    defs = document.createElementNS(NS, 'defs');
    s.appendChild(defs);
    document.body.appendChild(s);
  }
  const id = 'mb' + SID++;
  const f = document.createElementNS(NS, 'filter');
  f.setAttribute('id', id);
  f.setAttribute('x', '-20%'); f.setAttribute('y', '-20%'); f.setAttribute('width', '140%'); f.setAttribute('height', '140%');
  f.setAttribute('color-interpolation-filters', 'sRGB');
  const g = document.createElementNS(NS, 'feGaussianBlur');
  g.setAttribute('stdDeviation', '0 0');
  f.appendChild(g);
  defs.appendChild(f);
  return {id, g};
};

// durations of each move (seconds); a move at T starts at T + PRE
const D = {pan: 0.62, tilt: 0.72, zoom: 0.75, drop: 0.6, blur: 0.5, iris: 0.3, light: 0.4, pillars: 0.3, cut: 0, zoomout: 0.8, shrink: 0.6};
const PRE = {pan: -0.12, tilt: -0.12, zoom: -0.1, drop: -0.05, blur: -0.1, iris: 0, light: 0, pillars: 0, cut: 0, zoomout: -0.1, shrink: -0.1};

// o: {t0, t1, in, out, focusIn:[x,y], focusOut:[x,y], push}
export function shot(world, o) {
  const el = h('div', 'shot');
  world.appendChild(el);
  const mb = mbFilter();
  const items = [];
  const IN = o.in || 'cut', OUT = o.out || 'cut';
  const ti = o.t0 + PRE[IN], to = o.t1 + PRE[OUT];
  const di = D[IN], dout = D[OUT];
  if (IN !== 'cut' && IN !== 'iris' && IN !== 'light' && !o.quiet) cue('move_' + IN, ti);
  const pose = (t) => {
    let x = 0, y = 0, s = 1, r = 0, op = 1, bl = 0;
    let fx = 540, fy = 1060;
    // entrance
    const ki = di ? prog(t, ti, ti + di) : 1;
    if (IN === 'pan') x = -1140 * (1 - E.io(ki));
    else if (IN === 'tilt') y = 1960 * (1 - E.io(ki));
    else if (IN === 'zoom') {
      // the camera has just dived into a detail of the last shot: the new one grows out of the centre
      const k = E.io(ki);
      s = lerp(0.12, 1, k);
      op = clamp(ki * 2.5);
    } else if (IN === 'zoomout') {
      const k = E.io(ki);
      s = lerp(2.6, 1, k); op = clamp(ki * 3); bl = (1 - k) * 6;
    } else if (IN === 'drop') {
      const k = spring(ki * 1.35, 8, 0.62);
      x = -520 * (1 - k); y = -1100 * (1 - k); r = -16 * (1 - k); s = 1 + 0.25 * (1 - k);
      op = clamp(ki * 4); bl = (1 - clamp(ki * 1.6)) * 8;
    } else if (IN === 'blur') {
      const k = E.out(ki);
      op = k; bl = (1 - k) * 12; s = 1.05 - 0.05 * k;
    } else if (IN === 'light') {
      const k = E.out(prog(t, ti + 0.06, ti + 0.5));
      op = k; bl = (1 - k) * 12; s = 1.04 - 0.04 * k;
    } else if (IN === 'iris') {
      const k = E.out(prog(t, ti + 0.3, ti + 0.75));
      op = k; y = (1 - k) * 60;
    } else if (IN === 'pillars') {
      const k = E.out(prog(t, ti + 0.22, ti + 0.7));
      op = k; s = 0.94 + 0.06 * k;
    }
    // exit
    const ko = dout ? prog(t, to, to + dout) : t >= to ? 1 : 0;
    if (OUT === 'pan') x += 1140 * E.io(ko);
    else if (OUT === 'tilt') y -= 1960 * E.io(ko);
    else if (OUT === 'zoom') {
      const k = E.in(ko);
      const [px, py] = o.focusOut || [540, 1060];
      fx = px; fy = py;
      s *= lerp(1, 7, k); x += (540 - px) * k; y += (1060 - py) * k;
      op *= 1 - clamp((ko - 0.45) * 2.2); bl += k * 4;
    } else if (OUT === 'zoomout') {
      const k = E.io(ko);
      s *= lerp(1, 0.3, k); op *= 1 - clamp((ko - 0.4) * 2.5);
    } else if (OUT === 'shrink') {
      const k = E.io(ko);
      s *= lerp(1, 0.84, k); op *= 1 - E.in(ko); bl += k * 6;
    } else if (OUT === 'drop' || OUT === 'blur' || OUT === 'pillars') {
      const k = E.out(ko);
      op *= 1 - k; bl += k * (OUT === 'drop' ? 6 : 10); s *= 1 - 0.04 * k;
    } else if (OUT === 'iris') op *= t < to + 0.3 ? 1 : 0;
    else if (OUT === 'light') op *= 1 - E.out(prog(t, to, to + 0.14));
    else if (OUT === 'cut') op *= t < to ? 1 : 0;
    // the camera never rests: a slow push-in over the shot plus a gentle drift
    const life = prog(t, o.t0, o.t1);
    s *= 1 + (o.push ?? 0.035) * E.soft(life);
    r += 0.18 * Math.sin(t * 0.21 + o.t0);
    x += 6 * Math.sin(t * 0.31 + o.t0 * 2);
    y += 6 * Math.cos(t * 0.27 + o.t0);
    return {x, y, s, r, op, bl, fx, fy};
  };
  const S = {
    el, items, o, ti, to,
    add(...its) { for (const it of its) { el.appendChild(it.root); items.push(it); } return its[0]; },
    pose,
    render(t) {
      const lo = ti - (o.pre ?? 0.05), hi = to + (dout || 0) + (OUT === 'iris' ? 0.35 : 0.05);
      if (t < lo || t > hi) { el.style.display = 'none'; return; }
      const p = pose(t);
      if (p.op <= 0.002) { el.style.display = 'none'; return; }
      el.style.display = '';
      el.style.opacity = p.op.toFixed(3);
      el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(${p.fx}px, ${p.fy}px) rotate(${p.r.toFixed(3)}deg) scale(${p.s.toFixed(4)}) translate(${-p.fx}px, ${-p.fy}px)`;
      // directional motion blur from the frame-to-frame velocity
      const q = pose(t - 1 / 30);
      const vx = Math.abs(p.x - q.x), vy = Math.abs(p.y - q.y);
      const vs = Math.abs(p.s - q.s) / Math.max(0.2, p.s) * 900;
      const bx = Math.min(36, vx * 0.32 + vs * 0.1), by = Math.min(36, vy * 0.32 + vs * 0.1);
      if (bx > 0.6 || by > 0.6) {
        mb.g.setAttribute('stdDeviation', `${bx.toFixed(1)} ${by.toFixed(1)}`);
        el.style.filter = `url(#${mb.id})` + (p.bl > 0.3 ? ` blur(${p.bl.toFixed(1)}px)` : '');
      } else el.style.filter = p.bl > 0.3 ? `blur(${p.bl.toFixed(1)}px)` : 'none';
      for (const it of items) it.render(t);
    },
  };
  return S;
}

// the diamond iris: light → dark (a navy diamond swallows the frame from the centre) and dark → light
// (a light diamond eats the navy away). spans: [{t0, t1, at:[x,y]}]
export function iris(base, over, spans) {
  const dk = h('div', 'darkb');
  base.appendChild(dk);
  const ov = h('div', 'irisov');
  over.appendChild(ov);
  for (const s of spans) { cue('iris', s.t0); cue('irisOut', s.t1); }
  const R = 1560;
  const dia = (cx, cy, r) => `${cx}px ${cy - r}px, ${cx + r}px ${cy}px, ${cx}px ${cy + r}px, ${cx - r}px ${cy}px`;
  return {
    dark(t) {
      for (const s of spans) {
        if (t < s.t0 || t > s.t1 + 0.2) continue;
        return E.io(prog(t, s.t0 + 0.1, s.t0 + 0.26)) * (1 - E.io(prog(t, s.t1, s.t1 + 0.1)));
      }
      return 0;
    },
    render(t) {
      let a = null;
      for (const s of spans) if (t >= s.t0 - 0.01 && t <= s.t1 + 0.2) a = s;
      if (!a) { dk.style.display = ov.style.display = 'none'; return; }
      const [cx, cy] = a.at || [540, 1000];
      // cover: small diamond first (a beat), then it swells with an ease-in
      const kc = prog(t, a.t0, a.t0 + 0.32);
      if (kc < 1) {
        ov.style.display = '';
        const r = kc < 0.2 ? 40 * E.out(kc / 0.2) : 40 + (R - 40) * E.in((kc - 0.2) / 0.8);
        ov.style.clipPath = `polygon(${dia(cx, cy, r)})`;
      } else ov.style.display = 'none';
      if (t >= a.t0 + 0.3) {
        dk.style.display = '';
        const ko = prog(t, a.t1, a.t1 + 0.14);
        if (ko > 0) {
          const r = 30 + (R - 30) * E.in(ko);
          // a hole without a seam: walk down to the diamond, round it the other way, walk back, then the frame
          const cy = 1000;
          dk.style.clipPath = `polygon(540px 0px, 540px ${cy - r}px, ${540 - r}px ${cy}px, 540px ${cy + r}px, ${540 + r}px ${cy}px, 540px ${cy - r}px, 540px 0px, 1080px 0px, 1080px 1920px, 0px 1920px, 0px 0px)`;
          dk.style.display = ko >= 1 ? 'none' : '';
        } else dk.style.clipPath = 'none';
      } else dk.style.display = 'none';
    },
  };
}

// ------------------------------------------------------------------------------------------------
// carried subjects: an object of one shot travels (and changes shape) to become an object of the next.
// screenAt maps a point of a shot to the frame at time t (the shot's camera pose applied).
export function screenAt(S, t, x, y) {
  const p = S.pose(t);
  const a = (p.r * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  const dx = (x - p.fx) * p.s, dy = (y - p.fy) * p.s;
  return {x: p.x + p.fx + dx * c - dy * s, y: p.y + p.fy + dx * s + dy * c, s: p.s, r: p.r};
}
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const mixHex = (a, b, k) => { const A = hex(a), B = hex(b); return `rgb(${A.map((v, i) => Math.round(lerp(v, B[i], k))).join(',')})`; };

// a morphing box: keys [[t, {x, y, w, h, r, c, o, rot}], ...]; html0 fades out early, html1 fades in late
export function bridge(layer, o) {
  const e = h('div', 'abs');
  css(e, {overflow: 'hidden', boxShadow: o.shadow ?? '0 26px 54px rgba(13,31,79,.22)', transformOrigin: '50% 50%'});
  const L0 = h('div', ''), L1 = h('div', '');
  for (const L of [L0, L1]) css(L, {position: 'absolute', inset: '0', display: 'flex', alignItems: 'center', justifyContent: 'center'});
  if (o.html) L0.innerHTML = o.html; // constant content (no crossfade)
  else if (o.html0) L0.innerHTML = o.html0;
  if (o.html1) L1.innerHTML = o.html1;
  e.append(L0, L1);
  layer.appendChild(e);
  const K = o.keys, T0 = K[0][0], T1 = K[K.length - 1][0];
  const ease = o.ease || E.io;
  if (o.snd !== false) cue(o.snd || 'carry', T0, {dur: T1 - T0});
  return {
    render(t) {
      if (t < T0 || t > T1 + (o.hold ?? 0.12)) { e.style.display = 'none'; return; }
      e.style.display = '';
      let i = 0;
      while (i < K.length - 2 && t > K[i + 1][0]) i++;
      const [ta, A] = K[i], [tb, Bk] = K[Math.min(i + 1, K.length - 1)];
      const u = tb > ta ? ease(prog(t, ta, tb)) : 1;
      const v = (k, d) => lerp(A[k] ?? d, Bk[k] ?? A[k] ?? d, u);
      let x = v('x', 540), y = v('y', 960);
      if (Bk.arc) y -= Math.sin(Math.PI * u) * Bk.arc;
      const w = v('w', 100), hh = v('h', 100), r = v('r', 10), rot = v('rot', 0), op = v('o', 1);
      const P = prog(t, T0, T1);
      const hold = t > T1 ? 1 - prog(t, T1, T1 + (o.hold ?? 0.12)) : 1;
      css(e, {width: w.toFixed(1) + 'px', height: hh.toFixed(1) + 'px', borderRadius: Math.min(r, w / 2, hh / 2).toFixed(1) + 'px',
        background: A.c && Bk.c ? mixHex(A.c, Bk.c, u) : A.c || '', opacity: (op * hold).toFixed(3),
        transform: `translate(${(x - w / 2).toFixed(1)}px, ${(y - hh / 2).toFixed(1)}px) rotate(${rot.toFixed(2)}deg)`});
      L0.style.opacity = (o.html ? 1 : 1 - clamp(P * 2.6)).toFixed(3);
      L1.style.opacity = clamp((P - 0.55) * 2.4).toFixed(3);
    },
  };
}

// a morphing line: a polyline whose points travel from `from` to `to` (same count), colour and width blend
export function bridgeLine(layer, o) {
  const NSs = 'http://www.w3.org/2000/svg';
  const s = document.createElementNS(NSs, 'svg');
  s.setAttribute('width', 1080); s.setAttribute('height', 1920);
  s.style.cssText = 'position:absolute;left:0;top:0;overflow:visible';
  const pl = document.createElementNS(NSs, 'polyline');
  pl.setAttribute('fill', 'none'); pl.setAttribute('stroke-linecap', 'round'); pl.setAttribute('stroke-linejoin', 'round');
  s.appendChild(pl);
  layer.appendChild(s);
  if (o.snd !== false) cue(o.snd || 'carry', o.t0, {dur: o.t1 - o.t0});
  return {
    render(t) {
      if (t < o.t0 || t > o.t1 + (o.hold ?? 0.12)) { s.style.display = 'none'; return; }
      s.style.display = '';
      const u = (o.ease || E.io)(prog(t, o.t0, o.t1));
      pl.setAttribute('points', o.from.map(([x, y], i) => `${lerp(x, o.to[i][0], u).toFixed(1)},${lerp(y, o.to[i][1], u).toFixed(1)}`).join(' '));
      pl.setAttribute('stroke', mixHex(o.c0, o.c1, u));
      pl.setAttribute('stroke-width', lerp(o.w0, o.w1, u).toFixed(1));
      s.style.opacity = (t > o.t1 ? 1 - prog(t, o.t1, o.t1 + (o.hold ?? 0.12)) : 1).toFixed(3);
    },
  };
}
