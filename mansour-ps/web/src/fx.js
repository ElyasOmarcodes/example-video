// Motion vocabulary of the reference (Khulasa) rebuilt in the Hindukush palette: self-drawing dashed
// lines with a diamond tip, brush strokes, pointer strokes, rubber stamps, diamond irises, dropping
// pillars, falling boxes with bounce, checkbox ticks, fracturing blocks, particle bursts, a balance
// scale, flip cards and flat icons. Every block is {root, render(t)} — a pure function of t.
import {E, clamp, prog, lerp, h, css, spring, cue} from './util.js';
import {item} from './kit.js';

const NS = 'http://www.w3.org/2000/svg';
let UID = 0;
export const C = {ink: '#0b1a3c', navy: '#0d1f4f', navy2: '#13296b', blue: '#2a62e8', blue2: '#5b8cff', sky: '#9fc0ff', pale: '#dfe8fb', card: '#fbfcff', mute: '#9aa6bd'};

const svgEl = (w, hh, vb) => {
  const s = document.createElementNS(NS, 'svg');
  s.setAttribute('width', w); s.setAttribute('height', hh);
  s.setAttribute('viewBox', vb || `0 0 ${w} ${hh}`);
  s.style.overflow = 'visible';
  return s;
};
const pathEl = (d, attrs = {}) => {
  const p = document.createElementNS(NS, 'path');
  p.setAttribute('d', d);
  p.setAttribute('fill', 'none');
  for (const k in attrs) p.setAttribute(k, attrs[k]);
  return p;
};

// ---------------------------------------------------------------------------------------------
// self-drawing line along an SVG path (dashed or solid), with a diamond riding the tip and a dot
// at its root; can erase itself from the root later (the reference's red construction lines)
// o: {x, y, w, h, t0, dur, color, width, dash, tip, dot, erase:[t, dur], ease, snd}
export function draw(d, o) {
  const w = o.w, hh = o.h, id = 'm' + (UID++);
  const user = o.tick;
  const s = svgEl(w, hh);
  const defs = document.createElementNS(NS, 'defs');
  const mask = document.createElementNS(NS, 'mask');
  mask.setAttribute('id', id);
  mask.setAttribute('maskUnits', 'userSpaceOnUse');
  mask.setAttribute('x', -200); mask.setAttribute('y', -200); mask.setAttribute('width', w + 400); mask.setAttribute('height', hh + 400);
  const mp = pathEl(d, {stroke: '#fff', 'stroke-width': (o.width || 8) + 10, 'stroke-linecap': 'round', 'stroke-linejoin': 'round'});
  mask.appendChild(mp); defs.appendChild(mask); s.appendChild(defs);
  const p = pathEl(d, {stroke: o.color || C.blue, 'stroke-width': o.width || 8, 'stroke-linecap': o.dash ? 'butt' : 'round', 'stroke-linejoin': 'round', mask: `url(#${id})`});
  if (o.dash) p.setAttribute('stroke-dasharray', o.dash.join(' '));
  s.appendChild(p);
  const tip = document.createElementNS(NS, 'rect');
  const ts = o.tipSize || 22;
  tip.setAttribute('width', ts); tip.setAttribute('height', ts); tip.setAttribute('fill', o.tipColor || o.color || C.blue);
  const dot = document.createElementNS(NS, 'circle');
  dot.setAttribute('r', o.dotR || 14); dot.setAttribute('fill', o.dotColor || C.ink);
  if (o.dot !== false) s.appendChild(dot);
  if (o.tip !== false) s.appendChild(tip);
  const wrap = h('div', '');
  css(wrap, {width: w + 'px', height: hh + 'px'});
  wrap.appendChild(s);
  let L = 0;
  if (o.snd !== false) cue(o.snd || 'draw', o.t0, {dur: o.dur});
  const ease = o.ease || E.io;
  return item(wrap, {in: 'fade', din: 0.05, dout: 0.3, ...o, snd: false, blurIn: 0, tick: (t) => {
    if (!L) L = p.getTotalLength();
    const k = ease(prog(t, o.t0, o.t0 + o.dur));
    const e = o.erase ? E.io(prog(t, o.erase[0], o.erase[0] + o.erase[1])) * (o.erase[2] ?? 1) : 0;
    mp.setAttribute('stroke-dasharray', `${(L * (k - e)).toFixed(1)} ${L * 2}`);
    mp.setAttribute('stroke-dashoffset', (-L * e).toFixed(1));
    const pt = p.getPointAtLength(L * clamp(k));
    const pt2 = p.getPointAtLength(Math.max(0, L * clamp(k) - 2));
    const ang = Math.atan2(pt.y - pt2.y, pt.x - pt2.x) * 180 / Math.PI;
    tip.setAttribute('x', pt.x - ts / 2); tip.setAttribute('y', pt.y - ts / 2);
    tip.setAttribute('transform', `rotate(${45 + ang} ${pt.x} ${pt.y})`);
    tip.style.opacity = k > 0.001 && e < 0.99 ? '1' : '0';
    const p0 = p.getPointAtLength(L * e);
    dot.setAttribute('cx', p0.x); dot.setAttribute('cy', p0.y);
    dot.style.opacity = k > 0.001 && e < 0.99 ? '1' : '0';
    if (user) user(t, wrap);
  }});
}

// a quick pointer stroke: a thin comet line shoots from A to B, then leaves a small arrow at B
export function pointer(a, b, o) {
  const s = svgEl(1080, 1920);
  const ln = document.createElementNS(NS, 'line');
  ln.setAttribute('stroke', o.color || C.blue); ln.setAttribute('stroke-width', o.width || 6); ln.setAttribute('stroke-linecap', 'round');
  const head = document.createElementNS(NS, 'path');
  head.setAttribute('d', 'M0,0 L-26,-12 L-20,0 L-26,12 Z');
  head.setAttribute('fill', o.color || C.blue);
  s.append(ln, head);
  const wrap = h('div', '');
  css(wrap, {width: '1080px', height: '1920px'});
  wrap.appendChild(s);
  cue('pointer', o.t0);
  const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
  return item(wrap, {x: 540, y: 960, in: 'fade', din: 0.01, dout: 0.3, ...o, snd: false, blurIn: 0, tick: (t) => {
    const k = E.out(prog(t, o.t0, o.t0 + (o.dur || 0.45)));
    const tail = E.io(prog(t, o.t0 + 0.08, o.t0 + (o.dur || 0.45) + 0.25));
    const hx = lerp(a[0], b[0], k), hy = lerp(a[1], b[1], k);
    const keep = o.keep ?? 70; // remaining arrow length at rest
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const tl = Math.min(L * tail, Math.max(0, L * k - keep));
    const tx = lerp(a[0], b[0], tl / L), ty = lerp(a[1], b[1], tl / L);
    ln.setAttribute('x1', tx); ln.setAttribute('y1', ty); ln.setAttribute('x2', hx); ln.setAttribute('y2', hy);
    head.setAttribute('transform', `translate(${hx},${hy}) rotate(${ang * 180 / Math.PI})`);
  }});
}

// rubber stamp: flies in large and blurred, hits with a squash, leaves a faint impression band
export function stamp(text, o) {
  const e = h('div', '');
  const band = h('div', '');
  css(band, {position: 'absolute', left: '-260px', right: '-260px', top: '30%', height: '40%', background: 'rgba(13,31,79,.10)', transform: 'rotate(0deg)'});
  const st = h('div', 'stamp', text);
  if (o.color) css(st, {borderColor: o.color, color: o.color});
  if (o.size) css(st, {fontSize: o.size + 'px', borderWidth: Math.max(4, Math.round(o.size / 11)) + 'px', padding: `${Math.round(o.size * 0.09)}px ${Math.round(o.size * 0.36)}px 0`});
  e.append(band, st);
  cue('stamp', o.t0 + 0.2);
  const rot = o.rot ?? -8;
  return item(e, {in: 'fade', din: 0.01, dout: 0.4, ...o, snd: false, blurIn: 0, tick: (t, el) => {
    const f = prog(t, o.t0, o.t0 + 0.2);
    const hit = prog(t, o.t0 + 0.2, o.t0 + 0.55);
    const sq = f < 1 ? lerp(2.4, 1, E.in(f)) : 1 - 0.07 * Math.sin(hit * Math.PI) * (1 - hit);
    const y = f < 1 ? lerp(-260, 0, E.in(f)) : 0;
    st.style.transform = `translateY(${y.toFixed(1)}px) rotate(${(rot + (1 - E.in(f)) * -18).toFixed(2)}deg) scale(${sq.toFixed(3)})`;
    st.style.filter = f < 1 ? `blur(${((1 - f) * 10).toFixed(1)}px)` : 'none';
    st.style.opacity = clamp(f * 3).toFixed(2);
    band.style.opacity = (E.out(hit) * 0.9).toFixed(3);
    band.style.transform = `rotate(${rot}deg) scaleX(${E.out(hit).toFixed(3)})`;
  }});
}

// diamond iris (screen space): a navy diamond swells from a point to swallow the frame; at t1 a
// light diamond swells back. Returns {root, render(t), dark(t)} where dark(t) ∈ [0,1].
export function iris(root, spans) {
  const d = h('div', 'abs');
  css(d, {width: '1080px', height: '1920px', zIndex: '1', pointerEvents: 'none'});
  const dark = h('div', 'dark');
  d.appendChild(dark);
  root.appendChild(d);
  for (const s of spans) { cue('iris', s.t0); cue('irisOut', s.t1); }
  const level = (t) => {
    for (const s of spans) {
      if (t < s.t0 || t > s.t1 + 0.3) continue;
      const kin = E.in(prog(t, s.t0, s.t0 + 0.32));
      const kout = E.in(prog(t, s.t1, s.t1 + 0.3));
      return {s, kin, kout};
    }
    return null;
  };
  return {
    root: d,
    dark(t) { const l = level(t); return l ? clamp(l.kin * 1.0) * (1 - (l.kout >= 1 ? 1 : 0)) : 0; },
    render(t) {
      const l = level(t);
      if (!l) { d.style.display = 'none'; return; }
      d.style.display = '';
      const [cx, cy] = l.s.at || [540, 960];
      const R = 2400 * l.kin;
      const R2 = 2400 * l.kout; // light diamond eating the dark from the centre
      const dia = (r) => `${cx}px ${cy - r}px, ${cx + r}px ${cy}px, ${cx}px ${cy + r}px, ${cx - r}px ${cy}px`;
      if (l.kout <= 0) dark.style.clipPath = `polygon(${dia(R)})`;
      else dark.style.clipPath = `polygon(evenodd, 0 0, 1080px 0, 1080px 1920px, 0 1920px, 0 0, ${dia(R2)})`;
      dark.style.opacity = l.kout >= 1 ? '0' : '1';
    },
  };
}

// navy pillars dropping from the top with motion blur and a small bounce on a baseline
export function pillars(o) {
  const e = h('div', '');
  css(e, {width: '1080px', height: '1920px'});
  const P = (o.cols || [[150, 260], [930, 260]]).map(([x, w], i) => {
    const b = h('div', '');
    css(b, {position: 'absolute', left: x - w / 2 + 'px', width: w + 'px', height: (o.h || 520) + 'px', background: C.navy, borderRadius: '10px', boxShadow: '0 30px 50px rgba(13,31,79,.25)'});
    e.appendChild(b);
    cue('thud', o.t0 + 0.28 + i * (o.stagger ?? 0.07));
    return {b, i};
  });
  return item(e, {x: 540, y: 960, in: 'fade', din: 0.01, ...o, tick: (t) => {
    for (const {b, i} of P) {
      const t0 = o.t0 + i * (o.stagger ?? 0.07);
      const f = prog(t, t0, t0 + 0.28);
      const yb = (o.base || 1520) - (o.h || 520);
      const bounce = t > t0 + 0.28 ? Math.exp(-(t - t0 - 0.28) * 14) * Math.sin((t - t0 - 0.28) * 40) * 14 : 0;
      const y = f < 1 ? lerp(-700, yb, E.in(f)) : yb - Math.abs(bounce);
      b.style.top = y.toFixed(1) + 'px';
      b.style.filter = f > 0 && f < 1 ? `blur(${(4 + 8 * f).toFixed(1)}px)` : 'none';
      b.style.transform = f > 0 && f < 1 ? `scaleY(${(1 + 0.25 * f).toFixed(3)})` : 'none';
    }
  }});
}

// falling boxes (navy with a blue band) that land with a bounce and a small tilt
export function boxes(o) {
  const e = h('div', '');
  css(e, {width: '1080px', height: '1920px'});
  const B = o.items.map((it, i) => {
    const b = h('div', 'box');
    css(b, {width: (it.w || 110) + 'px', height: (it.h || 90) + 'px'});
    if (it.label) { const l = h('div', '', it.label); css(l, {position: 'absolute', left: '0', right: '0', top: '100%', marginTop: '10px', font: '700 30px Quds', color: C.ink, textAlign: 'center', whiteSpace: 'nowrap'}); b.appendChild(l); }
    e.appendChild(b);
    const t0 = o.t0 + i * (o.stagger ?? 0.1);
    cue('box', t0 + 0.32);
    return {b, it, t0};
  });
  return item(e, {x: 540, y: 960, in: 'fade', din: 0.01, ...o, tick: (t) => {
    for (const {b, it, t0} of B) {
      const ground = it.y - (it.h || 90) / 2;
      const T = Math.max(0, t - t0);
      const g = 7200, H0 = ground + 900;
      // free fall from ~900px above, then two damped bounces
      const tf = Math.sqrt(2 * 900 / g);
      let y;
      if (t < t0) y = -400;
      else if (T < tf) y = ground - 900 + 0.5 * g * T * T;
      else {
        const u = T - tf, v = g * tf * 0.28;
        const tb = 2 * v / g;
        y = u < tb ? ground - (v * u - 0.5 * g * u * u) : ground;
      }
      const rot = (it.rot ?? 0) * clamp((T - tf) / 0.3) + (T < tf ? (it.spin ?? 14) * (1 - T / tf) : 0);
      css(b, {left: (it.x - (it.w || 110) / 2) + 'px', top: y.toFixed(1) + 'px', transform: `rotate(${rot.toFixed(2)}deg)`, opacity: t < t0 ? '0' : '1'});
    }
  }});
}

// checkbox: the box frames itself, then a tick is written in with a pen-like stroke
export function check(o) {
  const s = svgEl(84, 84, '0 0 84 84');
  const r = document.createElementNS(NS, 'rect');
  r.setAttribute('x', 4); r.setAttribute('y', 4); r.setAttribute('width', 76); r.setAttribute('height', 76); r.setAttribute('rx', 12);
  r.setAttribute('fill', '#fff'); r.setAttribute('stroke', o.box || C.ink); r.setAttribute('stroke-width', 6);
  const tk = pathEl(o.cross ? 'M22,22 L62,62 M62,22 L22,62' : 'M20,44 L36,60 L66,24', {stroke: o.color || C.blue, 'stroke-width': 10, 'stroke-linecap': 'round', 'stroke-linejoin': 'round'});
  s.append(r, tk);
  const e = h('div', ''); e.appendChild(s);
  cue('tick', o.tick);
  return item(e, {in: 'pop', ...o, snd: false, tick: (t) => {
    const k = E.out(prog(t, o.tick, o.tick + 0.28));
    tk.setAttribute('stroke-dasharray', `${(130 * k).toFixed(1)} 200`);
    tk.style.opacity = k > 0.01 ? '1' : '0';
  }});
}

// a card that cracks along drawn lines and breaks into drifting pieces
export function fracture(o) {
  const W = o.w, H = o.h;
  const e = h('div', '');
  css(e, {width: W + 'px', height: H + 'px'});
  const polys = o.pieces; // arrays of [x%, y%]
  const P = polys.map((poly, i) => {
    const pc = h('div', o.cls || 'card');
    css(pc, {position: 'absolute', inset: '0', clipPath: `polygon(${poly.map(([x, y]) => `${x}% ${y}%`).join(',')})`, borderRadius: '22px'});
    if (o.html) pc.innerHTML = o.html;
    e.appendChild(pc);
    const cx = poly.reduce((a, p) => a + p[0], 0) / poly.length - 50, cy = poly.reduce((a, p) => a + p[1], 0) / poly.length - 50;
    return {pc, dx: cx, dy: cy, r: (i % 2 ? 1 : -1) * (6 + i * 3)};
  });
  const crack = svgEl(W, H);
  const cp = pathEl(o.crack, {stroke: C.ink, 'stroke-width': 5, 'stroke-linejoin': 'round'});
  crack.appendChild(cp);
  css(crack, {position: 'absolute', left: '0', top: '0'});
  e.appendChild(crack);
  let L = 0;
  cue('crack', o.crackAt); cue('split', o.splitAt);
  return item(e, {in: 'up', ...o, tick: (t) => {
    if (!L) L = cp.getTotalLength();
    const kc = E.out(prog(t, o.crackAt, o.crackAt + 0.35));
    cp.setAttribute('stroke-dasharray', `${(L * kc).toFixed(1)} ${L}`);
    const ks = E.out(prog(t, o.splitAt, o.splitAt + 0.9));
    crack.style.opacity = (1 - ks).toFixed(3);
    for (const p of P) p.pc.style.transform = `translate(${(p.dx * ks * (o.spread || 4)).toFixed(1)}px, ${(p.dy * ks * (o.spread || 4)).toFixed(1)}px) rotate(${(p.r * ks).toFixed(2)}deg)`;
  }});
}

// particle burst of small blue diamonds
export function burst(o) {
  const e = h('div', '');
  css(e, {width: '0', height: '0'});
  const N = o.n || 26;
  const P = [];
  for (let i = 0; i < N; i++) {
    const r = (k) => { const v = Math.sin((i * 12.9898 + k * 78.233) * 437.585) * 43758.5453; return v - Math.floor(v); };
    const d = h('div', '');
    const sz = 8 + r(1) * 14;
    css(d, {position: 'absolute', width: sz + 'px', height: sz + 'px', background: r(2) > 0.35 ? C.blue : C.ink, transform: 'rotate(45deg)'});
    e.appendChild(d);
    P.push({d, a: r(3) * 6.283, v: 380 + r(4) * 520, sz, spin: (r(5) - 0.5) * 720});
  }
  cue('burst', o.t0);
  return item(e, {in: 'fade', din: 0.01, dout: 0.5, ...o, snd: false, blurIn: 0, tick: (t) => {
    const T = Math.max(0, t - o.t0);
    for (const p of P) {
      const dist = p.v * (1 - Math.exp(-T * 3.2)) / 3.2 * 3;
      const x = Math.cos(p.a) * dist, y = Math.sin(p.a) * dist + 120 * T * T;
      p.d.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${(45 + p.spin * T).toFixed(1)}deg) scale(${(1 - clamp(T / 1.6)).toFixed(3)})`;
    }
  }});
}

// balance scale; tilt keyed over time ([[t, deg], ...]); pans carry html
export function scale(o) {
  const e = h('div', '');
  css(e, {width: '900px', height: '640px'});
  e.innerHTML = `<svg width="900" height="640" viewBox="0 0 900 640" style="position:absolute;left:0;top:0;overflow:visible">
    <path d="M450 210 L450 560" stroke="${C.ink}" stroke-width="16" stroke-linecap="round"/>
    <path d="M330 600 L570 600 L520 560 L380 560 Z" fill="${C.ink}"/>
    <path d="M410 160 L490 160 L450 110 Z" fill="${C.blue}"/></svg>`;
  const beam = h('div', '');
  css(beam, {position: 'absolute', left: '90px', top: '180px', width: '720px', height: '16px', borderRadius: '8px', background: C.ink, transformOrigin: '50% 50%'});
  const pan = (side) => {
    const p = h('div', '');
    css(p, {position: 'absolute', width: '250px', height: '0', left: side ? '-125px' : 'calc(100% - 125px)', top: '8px'});
    p.innerHTML = `<svg width="250" height="190" style="position:absolute;left:0;top:0;overflow:visible"><path d="M125 0 L20 150 M125 0 L230 150" stroke="${C.mute}" stroke-width="4"/>
      <path d="M0 150 L250 150 L220 186 L30 186 Z" fill="${C.blue}"/></svg>`;
    const cont = h('div', '');
    css(cont, {position: 'absolute', left: '0', width: '250px', bottom: '-150px', display: 'flex', justifyContent: 'center', alignItems: 'flex-end', gap: '6px', flexWrap: 'wrap-reverse'});
    p.appendChild(cont);
    beam.appendChild(p);
    return {p, cont};
  };
  const L = pan(true), R = pan(false);
  if (o.left) L.cont.innerHTML = o.left;
  if (o.right) R.cont.innerHTML = o.right;
  const drops = (o.drops || []).map(([side, t0, w, hh], i) => {
    const b = h('div', '');
    css(b, {position: 'relative', width: (w || 64) + 'px', height: (hh || 54) + 'px', borderRadius: '7px', flex: 'none',
      background: i % 3 === 1 ? C.blue : C.navy, boxShadow: 'inset 0 -6px 0 rgba(0,0,0,.18)'});
    (side === 'L' ? L : R).cont.appendChild(b);
    cue('box', t0 + 0.3);
    return {b, t0};
  });
  e.appendChild(beam);
  const lab = (txt, side) => { const l = h('div', 'lbl md', txt); css(l, {position: 'absolute', top: '445px', width: '320px', [side ? 'left' : 'right']: '-20px'}); e.appendChild(l); return l; };
  const ll = o.lLabel ? lab(o.lLabel, true) : null, rl = o.rLabel ? lab(o.rLabel, false) : null;
  return item(e, {in: 'up', ...o, tick: (t) => {
    let a = o.tilt[0][1];
    for (let i = 1; i < o.tilt.length; i++) {
      const [tk, v] = o.tilt[i];
      if (t >= tk) a = lerp(a, v, spring(prog(t, tk, tk + 1.1) * 1.6, 7, 0.45));
    }
    beam.style.transform = `rotate(${a.toFixed(2)}deg)`;
    // pans stay level and follow the beam ends
    const rad = a * Math.PI / 180, half = 360;
    L.p.style.transform = `translate(${(-half * (Math.cos(rad) - 1)).toFixed(1)}px, ${(-half * Math.sin(rad)).toFixed(1)}px) rotate(${-a}deg)`;
    R.p.style.transform = `translate(${(half * (Math.cos(rad) - 1)).toFixed(1)}px, ${(half * Math.sin(rad)).toFixed(1)}px) rotate(${-a}deg)`;
    if (ll) ll.style.transform = `translateY(${(-half * Math.sin(rad)).toFixed(1)}px)`;
    if (rl) rl.style.transform = `translateY(${(half * Math.sin(rad)).toFixed(1)}px)`;
    for (const d of drops) {
      const f = prog(t, d.t0, d.t0 + 0.3);
      const y = f < 1 ? -620 * (1 - E.in(f)) : -Math.abs(Math.sin((t - d.t0 - 0.3) * 18)) * 18 * Math.exp(-(t - d.t0 - 0.3) * 8);
      d.b.style.transform = `translateY(${y.toFixed(1)}px) rotate(${(f < 1 ? 12 * (1 - f) : 0).toFixed(1)}deg)`;
      d.b.style.opacity = t < d.t0 ? '0' : '1';
    }
  }});
}

// flip card: rotateX flip at each key time, faces cycle through html strings
export function flip(faces, o) {
  const e = h('div', o.cls ?? '');
  css(e, {width: o.w + 'px', height: o.hh + 'px', display: 'grid', placeItems: 'center', borderRadius: '16px', boxShadow: '0 14px 30px rgba(13,31,79,.18)'});
  const inner = h('div', '');
  css(inner, {width: '100%', textAlign: 'center'});
  e.appendChild(inner);
  let cur = -1;
  for (const k of o.keys) cue('flip', k);
  return item(e, {in: 'up', ...o, tick: (t) => {
    let i = 0, f = 1;
    o.keys.forEach((k, j) => { if (t >= k) { i = j + 1; f = prog(t, k, k + 0.4); } });
    const idx = f < 0.5 && i > 0 ? i - 1 : i;
    if (idx !== cur) { inner.innerHTML = faces[Math.min(idx, faces.length - 1)]; cur = idx; }
    const ang = i > 0 && f < 1 ? (f < 0.5 ? f * 180 : (f - 1) * 180) : 0;
    e.style.transform = `perspective(1400px) rotateX(${ang.toFixed(1)}deg)`;
  }});
}

// ---------------------------------------------------------------------------------------------
// flat icons (navy / blue), drawn as inline SVG
const I = (vb, body) => `<svg viewBox="${vb}" width="100%" height="100%" style="overflow:visible">${body}</svg>`;
export const ICONS = {
  person: (c = C.ink) => I('0 0 100 120', `<circle cx="50" cy="32" r="24" fill="${c}"/><path d="M8 118 C10 78 30 64 50 64 C70 64 90 78 92 118 Z" fill="${c}"/>`),
  people: () => I('0 0 160 120', `<circle cx="48" cy="38" r="20" fill="${C.mute}"/><path d="M14 116 C16 84 30 74 48 74 C66 74 80 84 82 116Z" fill="${C.mute}"/><circle cx="104" cy="32" r="24" fill="${C.ink}"/><path d="M62 118 C64 80 82 66 104 66 C126 66 144 80 146 118Z" fill="${C.ink}"/>`),
  chair: () => I('0 0 100 120', `<path d="M26 10 h48 v56 h-48z" fill="${C.ink}"/><path d="M16 62 h68 v14 h-68z" fill="${C.blue}"/><path d="M22 76 v40 M78 76 v40" stroke="${C.ink}" stroke-width="8"/><path d="M40 26 l10 -8 l10 8 l-4 12 h-12z" fill="${C.sky}"/>`),
  coins: () => I('0 0 120 110', [0, 1, 2, 3].map((i) => `<ellipse cx="60" cy="${88 - i * 18}" rx="44" ry="14" fill="${i % 2 ? C.blue : C.navy}"/><rect x="16" y="${74 - i * 18}" width="88" height="14" fill="${i % 2 ? C.blue : C.navy}"/><ellipse cx="60" cy="${74 - i * 18}" rx="44" ry="14" fill="${i % 2 ? C.blue2 : C.navy2}"/>`).join('')),
  link: () => I('0 0 140 80', `<rect x="6" y="18" width="70" height="44" rx="22" fill="none" stroke="${C.ink}" stroke-width="12"/><rect x="64" y="18" width="70" height="44" rx="22" fill="none" stroke="${C.blue}" stroke-width="12"/>`),
  globe: () => I('0 0 100 100', `<circle cx="50" cy="50" r="42" fill="none" stroke="${C.ink}" stroke-width="8"/><ellipse cx="50" cy="50" rx="18" ry="42" fill="none" stroke="${C.blue}" stroke-width="6"/><path d="M10 50 h80 M18 28 h64 M18 72 h64" stroke="${C.blue}" stroke-width="6"/>`),
  doc: () => I('0 0 90 110', `<path d="M8 4 h56 l20 20 v82 h-76z" fill="#fff" stroke="${C.ink}" stroke-width="6"/><path d="M20 40 h50 M20 56 h50 M20 72 h36" stroke="${C.blue}" stroke-width="6" stroke-linecap="round"/>`),
  mega: () => I('0 0 120 100', `<path d="M14 38 h20 l50 -26 v76 l-50 -26 h-20z" fill="${C.ink}"/><path d="M34 64 l8 30 h14 l-6 -30" fill="${C.blue}"/><path d="M96 34 q12 16 0 32" stroke="${C.blue}" stroke-width="7" fill="none" stroke-linecap="round"/>`),
  table: () => I('0 0 140 140', `<circle cx="70" cy="70" r="38" fill="${C.ink}"/>` + [0, 1, 2, 3, 4, 5].map((i) => { const a = i * Math.PI / 3; return `<rect x="${70 + Math.cos(a) * 58 - 12}" y="${70 + Math.sin(a) * 58 - 12}" width="24" height="24" rx="6" fill="${C.blue}" transform="rotate(${i * 60} ${70 + Math.cos(a) * 58} ${70 + Math.sin(a) * 58})"/>`; }).join('')),
  mag: () => I('0 0 110 110', `<circle cx="44" cy="44" r="32" fill="#fff" stroke="${C.ink}" stroke-width="10"/><path d="M68 68 L100 100" stroke="${C.ink}" stroke-width="14" stroke-linecap="round"/><path d="M30 38 q14 -14 28 0" stroke="${C.blue}" stroke-width="6" fill="none"/>`),
  loop: () => I('0 0 110 110', `<path d="M20 55 a35 35 0 0 1 64 -20" stroke="${C.ink}" stroke-width="10" fill="none" stroke-linecap="round"/><path d="M90 55 a35 35 0 0 1 -64 20" stroke="${C.blue}" stroke-width="10" fill="none" stroke-linecap="round"/><path d="M86 18 l2 22 l-22 -2z" fill="${C.ink}"/><path d="M24 92 l-2 -22 l22 2z" fill="${C.blue}"/>`),
  strings: () => I('0 0 140 120', `<rect x="10" y="4" width="120" height="14" rx="7" fill="${C.ink}"/><path d="M30 18 v70 M70 18 v52 M110 18 v80" stroke="${C.mute}" stroke-width="3"/><rect x="16" y="88" width="28" height="24" rx="4" fill="${C.blue}"/><rect x="56" y="70" width="28" height="24" rx="4" fill="${C.navy}"/><rect x="96" y="96" width="28" height="20" rx="4" fill="${C.blue}"/>`),
  shield: () => I('0 0 100 120', `<path d="M50 4 L92 20 V58 C92 88 72 106 50 116 C28 106 8 88 8 58 V20 Z" fill="${C.navy}"/><path d="M50 22 L76 32 V58 C76 78 64 90 50 98 Z" fill="${C.blue}"/>`),
  vote: () => I('0 0 110 110', `<rect x="10" y="44" width="90" height="60" rx="8" fill="${C.ink}"/><rect x="34" y="40" width="42" height="8" fill="${C.blue2}"/><path d="M40 10 h30 v34 h-30z" fill="#fff" stroke="${C.blue}" stroke-width="5"/>`),
};
