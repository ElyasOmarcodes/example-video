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
const D = {pan: 0.62, tilt: 0.72, zoom: 0.75, drop: 0.6, blur: 0.5, iris: 0.3, light: 0.4, pillars: 0.3, cut: 0, zoomout: 0.8};
const PRE = {pan: -0.12, tilt: -0.12, zoom: -0.1, drop: -0.05, blur: -0.1, iris: 0, light: 0, pillars: 0, cut: 0, zoomout: -0.1};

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
          dk.style.clipPath = `polygon(evenodd, 0px 0px, 1080px 0px, 1080px 1920px, 0px 1920px, 0px 0px, ${dia(540, 1000, r)})`;
          dk.style.display = ko >= 1 ? 'none' : '';
        } else dk.style.clipPath = 'none';
      } else dk.style.display = 'none';
    },
  };
}
