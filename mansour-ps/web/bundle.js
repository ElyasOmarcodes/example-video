// web/src/util.js
var clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
var lerp = (a, b, k) => a + (b - a) * k;
var prog = (t, a, b) => clamp((t - a) / (b - a));
var bez = (p1x, p1y, p2x, p2y) => {
  const cx = 3 * p1x, bx = 3 * (p2x - p1x) - cx, ax = 1 - cx - bx;
  const cy = 3 * p1y, by = 3 * (p2y - p1y) - cy, ay = 1 - cy - by;
  const sx = (u) => ((ax * u + bx) * u + cx) * u, sy = (u) => ((ay * u + by) * u + cy) * u;
  const dx = (u) => (3 * ax * u + 2 * bx) * u + cx;
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let u = x;
    for (let i = 0; i < 8; i++) {
      const e = sx(u) - x, d = dx(u);
      if (Math.abs(e) < 1e-5 || Math.abs(d) < 1e-6) break;
      u -= e / d;
    }
    return sy(clamp(u));
  };
};
var E = {
  out: bez(0.16, 1, 0.3, 1),
  // expo-ish out: entrances
  io: bez(0.83, 0, 0.17, 1),
  // quint in-out: moves
  soft: bez(0.45, 0, 0.2, 1),
  // gentle in-out
  in: bez(0.7, 0, 0.84, 0),
  // exits
  back: (x) => {
    const c1 = 1.5, c3 = c1 + 1;
    return x <= 0 ? 0 : x >= 1 ? 1 : 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
  },
  lin: (x) => x
};
var spring = (x, k = 7, z = 0.62) => x <= 0 ? 0 : x >= 1.6 ? 1 : 1 - Math.exp(-z * k * x) * Math.cos(k * Math.sqrt(1 - z * z) * x);
var h = (tag, cls, html) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html != null) e.innerHTML = html;
  return e;
};
var css = (el, o) => {
  for (const k in o) {
    if (k.startsWith("--")) el.style.setProperty(k, o[k]);
    else el.style[k] = o[k];
  }
};
var CUES = [];
var cue = (kind, t, o = {}) => {
  CUES.push({ kind, t: Math.round(t * 1e3) / 1e3, ...o });
};

// web/src/kit.js
function keyed(keys, t, d = 0.8, ease = E.io) {
  let v = keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [tk, vk] = keys[i];
    if (t < tk) break;
    const k = ease(prog(t, tk, tk + (keys[i][2] ?? d)));
    v = typeof v === "number" ? lerp(v, vk, k) : mix(v, vk, k);
  }
  return v;
}
var mix = (a, b, k) => {
  const o = {};
  for (const key in b) o[key] = typeof b[key] === "number" && typeof a[key] === "number" ? lerp(a[key], b[key], k) : k < 0.5 ? a[key] ?? b[key] : b[key];
  for (const key in a) if (!(key in o)) o[key] = a[key];
  return o;
};
var SEQ = 0;
function item(el, o) {
  const root = h("div", "abs");
  root.appendChild(el);
  el.style.position = "relative";
  const id = SEQ++;
  const din = o.din ?? 0.75, dout = o.dout ?? 0.55;
  const t0 = o.t0, t1 = o.t1 ?? 1e9;
  if (o.z != null) root.style.zIndex = String(o.z);
  if (o.snd !== false) cue(o.snd || (o.in === "pop" || o.in === "zoom" ? "pop" : "soft"), t0, { id });
  const ph = id * 1.37 % 6.28;
  const self = {
    el,
    root,
    o,
    render(t) {
      if (t < t0 - 0.02 || t > t1 + dout + 0.02) {
        root.style.display = "none";
        return false;
      }
      root.style.display = "";
      const p = o.path ? keyed([[0, { x: o.x, y: o.y, s: o.s ?? 1, o: 1 }], ...o.path], t, o.pd ?? 0.9) : { x: o.x, y: o.y, s: o.s ?? 1, o: 1 };
      const ki = prog(t, t0, t0 + din), ko = prog(t, t1, t1 + dout);
      const a = E.out(ki), b = E.in(ko);
      let x = p.x, y = p.y, s = p.s, r = 0;
      const mode = o.in || "up";
      if (mode === "pop") s *= 0.35 + 0.65 * spring(ki * 1.5, 8, 0.55);
      else if (mode === "zoom") s *= 1.25 - 0.25 * a;
      else if (mode === "up") y += (1 - a) * 70;
      else if (mode === "down") y -= (1 - a) * 70;
      else if (mode === "side") x += (1 - a) * (o.from ?? -120);
      const om = o.out || "fade";
      if (om === "up") y -= b * 60;
      else if (om === "down") y += b * 60;
      else if (om === "shrink") s *= 1 - 0.4 * b;
      if (o.float) {
        y += Math.sin(t * 1.25 + ph) * o.float;
        r += Math.sin(t * 0.8 + ph) * (o.rock ?? 0);
      }
      if (o.grow) s *= 1 + o.grow * (1 - Math.exp(-Math.max(0, t - t0) / 5));
      const op = (mode === "pop" ? clamp(ki * 3) : a) * (1 - b) * (p.o ?? 1);
      const blur = (1 - a) * (o.blurIn ?? 14) + b * 12 + (p.blur || 0);
      root.style.opacity = op.toFixed(3);
      root.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%) rotate(${r.toFixed(2)}deg) scale(${s.toFixed(4)})`;
      root.style.filter = blur > 0.3 ? `blur(${blur.toFixed(1)}px)` : "none";
      if (o.tick) o.tick(t, el, { a, b, ki, ko });
      return true;
    }
  };
  return self;
}
function shape(keys, o = {}) {
  const e = h("div", "abs shape");
  if (o.z != null) e.style.zIndex = String(o.z);
  const d = o.d ?? 0.9;
  return {
    el: e,
    root: e,
    render(t) {
      if (t < keys[0][0] - 0.01 || o.t1 != null && t > o.t1) {
        e.style.display = "none";
        return false;
      }
      const g = keyed(keys.map(([kt, v, kd]) => [kt, v, kd]), t, d, E.io);
      if (g.o <= 1e-3) {
        e.style.display = "none";
        return false;
      }
      e.style.display = "";
      const s = g.s ?? 1;
      e.style.width = g.w.toFixed(1) + "px";
      e.style.height = g.h.toFixed(1) + "px";
      e.style.borderRadius = Math.min(g.r, g.w / 2, g.h / 2).toFixed(1) + "px";
      e.style.transform = `translate(${(g.x - g.w / 2).toFixed(1)}px,${(g.y - g.h / 2).toFixed(1)}px) scale(${s})`;
      e.style.opacity = (g.o ?? 1).toFixed(3);
      e.style.background = g.c || "";
      return true;
    }
  };
}
function typing(o) {
  const e = h("div", "bubble", '<div class="dots3"><i></i><i></i><i></i></div>');
  const it2 = item(e, { in: "pop", ...o });
  const base = it2.render;
  const dots = [...e.querySelectorAll("i")];
  it2.render = (t) => {
    if (!base(t)) return false;
    dots.forEach((d, i) => {
      const k = Math.max(0, Math.sin(t * 5.2 - i * 0.7));
      d.style.transform = `translateY(${(-k * 8).toFixed(1)}px)`;
      d.style.opacity = (0.45 + 0.55 * k).toFixed(2);
    });
    return true;
  };
  return it2;
}

// web/src/fx.js
var NS = "http://www.w3.org/2000/svg";
var UID = 0;
var C = { ink: "#0b1a3c", navy: "#0d1f4f", navy2: "#13296b", blue: "#2a62e8", blue2: "#5b8cff", sky: "#9fc0ff", pale: "#dfe8fb", card: "#fbfcff", mute: "#9aa6bd" };
var svgEl = (w, hh, vb) => {
  const s = document.createElementNS(NS, "svg");
  s.setAttribute("width", w);
  s.setAttribute("height", hh);
  s.setAttribute("viewBox", vb || `0 0 ${w} ${hh}`);
  s.style.overflow = "visible";
  return s;
};
var pathEl = (d, attrs = {}) => {
  const p = document.createElementNS(NS, "path");
  p.setAttribute("d", d);
  p.setAttribute("fill", "none");
  for (const k in attrs) p.setAttribute(k, attrs[k]);
  return p;
};
function draw(d, o) {
  const w = o.w, hh = o.h, id = "m" + UID++;
  const user = o.tick;
  const s = svgEl(w, hh);
  const defs2 = document.createElementNS(NS, "defs");
  const mask = document.createElementNS(NS, "mask");
  mask.setAttribute("id", id);
  mask.setAttribute("maskUnits", "userSpaceOnUse");
  mask.setAttribute("x", -200);
  mask.setAttribute("y", -200);
  mask.setAttribute("width", w + 400);
  mask.setAttribute("height", hh + 400);
  const mp = pathEl(d, { stroke: "#fff", "stroke-width": (o.width || 8) + 10, "stroke-linecap": "round", "stroke-linejoin": "round" });
  mask.appendChild(mp);
  defs2.appendChild(mask);
  s.appendChild(defs2);
  const p = pathEl(d, { stroke: o.color || C.blue, "stroke-width": o.width || 8, "stroke-linecap": o.dash ? "butt" : "round", "stroke-linejoin": "round", mask: `url(#${id})` });
  if (o.dash) p.setAttribute("stroke-dasharray", o.dash.join(" "));
  s.appendChild(p);
  const tip = document.createElementNS(NS, "rect");
  const ts = o.tipSize || 22;
  tip.setAttribute("width", ts);
  tip.setAttribute("height", ts);
  tip.setAttribute("fill", o.tipColor || o.color || C.blue);
  const dot = document.createElementNS(NS, "circle");
  dot.setAttribute("r", o.dotR || 14);
  dot.setAttribute("fill", o.dotColor || C.ink);
  if (o.dot !== false) s.appendChild(dot);
  if (o.tip !== false) s.appendChild(tip);
  const wrap = h("div", "");
  css(wrap, { width: w + "px", height: hh + "px" });
  wrap.appendChild(s);
  let L = 0;
  if (o.snd !== false) cue(o.snd || "draw", o.t0, { dur: o.dur });
  const ease = o.ease || E.io;
  return item(wrap, { in: "fade", din: 0.05, dout: 0.3, ...o, snd: false, blurIn: 0, tick: (t) => {
    if (!L) L = p.getTotalLength();
    const k = ease(prog(t, o.t0, o.t0 + o.dur));
    const e = o.erase ? E.io(prog(t, o.erase[0], o.erase[0] + o.erase[1])) * (o.erase[2] ?? 1) : 0;
    mp.setAttribute("stroke-dasharray", `${(L * (k - e)).toFixed(1)} ${L * 2}`);
    mp.setAttribute("stroke-dashoffset", (-L * e).toFixed(1));
    const pt = p.getPointAtLength(L * clamp(k));
    const pt2 = p.getPointAtLength(Math.max(0, L * clamp(k) - 2));
    const ang = Math.atan2(pt.y - pt2.y, pt.x - pt2.x) * 180 / Math.PI;
    tip.setAttribute("x", pt.x - ts / 2);
    tip.setAttribute("y", pt.y - ts / 2);
    tip.setAttribute("transform", `rotate(${45 + ang} ${pt.x} ${pt.y})`);
    tip.style.opacity = k > 1e-3 && e < 0.99 ? "1" : "0";
    const p0 = p.getPointAtLength(L * e);
    dot.setAttribute("cx", p0.x);
    dot.setAttribute("cy", p0.y);
    dot.style.opacity = k > 1e-3 && e < 0.99 ? "1" : "0";
    if (user) user(t, wrap);
  } });
}
function pointer(a, b, o) {
  const s = svgEl(1080, 1920);
  const ln = document.createElementNS(NS, "line");
  ln.setAttribute("stroke", o.color || C.blue);
  ln.setAttribute("stroke-width", o.width || 6);
  ln.setAttribute("stroke-linecap", "round");
  const head = document.createElementNS(NS, "path");
  head.setAttribute("d", "M0,0 L-26,-12 L-20,0 L-26,12 Z");
  head.setAttribute("fill", o.color || C.blue);
  s.append(ln, head);
  const wrap = h("div", "");
  css(wrap, { width: "1080px", height: "1920px" });
  wrap.appendChild(s);
  cue("pointer", o.t0);
  const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
  return item(wrap, { x: 540, y: 960, in: "fade", din: 0.01, dout: 0.3, ...o, snd: false, blurIn: 0, tick: (t) => {
    const k = E.out(prog(t, o.t0, o.t0 + (o.dur || 0.45)));
    const tail = E.io(prog(t, o.t0 + 0.08, o.t0 + (o.dur || 0.45) + 0.25));
    const hx = lerp(a[0], b[0], k), hy = lerp(a[1], b[1], k);
    const keep = o.keep ?? 70;
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const tl = Math.min(L * tail, Math.max(0, L * k - keep));
    const tx = lerp(a[0], b[0], tl / L), ty = lerp(a[1], b[1], tl / L);
    ln.setAttribute("x1", tx);
    ln.setAttribute("y1", ty);
    ln.setAttribute("x2", hx);
    ln.setAttribute("y2", hy);
    head.setAttribute("transform", `translate(${hx},${hy}) rotate(${ang * 180 / Math.PI})`);
  } });
}
function stamp(text, o) {
  const e = h("div", "");
  const band = h("div", "");
  css(band, { position: "absolute", left: "-260px", right: "-260px", top: "30%", height: "40%", background: "rgba(13,31,79,.10)", transform: "rotate(0deg)" });
  const st = h("div", "stamp", text);
  if (o.color) css(st, { borderColor: o.color, color: o.color });
  if (o.size) css(st, { fontSize: o.size + "px", borderWidth: Math.max(4, Math.round(o.size / 11)) + "px", padding: `${Math.round(o.size * 0.09)}px ${Math.round(o.size * 0.36)}px 0` });
  e.append(band, st);
  cue("stamp", o.t0 + 0.2);
  const rot = o.rot ?? -8;
  return item(e, { in: "fade", din: 0.01, dout: 0.4, ...o, snd: false, blurIn: 0, tick: (t, el) => {
    const f = prog(t, o.t0, o.t0 + 0.2);
    const hit = prog(t, o.t0 + 0.2, o.t0 + 0.55);
    const sq = f < 1 ? lerp(2.4, 1, E.in(f)) : 1 - 0.07 * Math.sin(hit * Math.PI) * (1 - hit);
    const y = f < 1 ? lerp(-260, 0, E.in(f)) : 0;
    st.style.transform = `translateY(${y.toFixed(1)}px) rotate(${(rot + (1 - E.in(f)) * -18).toFixed(2)}deg) scale(${sq.toFixed(3)})`;
    st.style.filter = f < 1 ? `blur(${((1 - f) * 10).toFixed(1)}px)` : "none";
    st.style.opacity = clamp(f * 3).toFixed(2);
    band.style.opacity = (E.out(hit) * 0.9).toFixed(3);
    band.style.transform = `rotate(${rot}deg) scaleX(${E.out(hit).toFixed(3)})`;
  } });
}
function pillars(o) {
  const e = h("div", "");
  css(e, { width: "1080px", height: "1920px" });
  const P = (o.cols || [[150, 260], [930, 260]]).map(([x, w], i) => {
    const b = h("div", "");
    css(b, { position: "absolute", left: x - w / 2 + "px", width: w + "px", height: (o.h || 520) + "px", background: C.navy, borderRadius: "10px", boxShadow: "0 30px 50px rgba(13,31,79,.25)" });
    e.appendChild(b);
    cue("thud", o.t0 + 0.28 + i * (o.stagger ?? 0.07));
    return { b, i };
  });
  return item(e, { x: 540, y: 960, in: "fade", din: 0.01, ...o, tick: (t) => {
    for (const { b, i } of P) {
      const t0 = o.t0 + i * (o.stagger ?? 0.07);
      const f = prog(t, t0, t0 + 0.28);
      const yb = (o.base || 1520) - (o.h || 520);
      const bounce = t > t0 + 0.28 ? Math.exp(-(t - t0 - 0.28) * 14) * Math.sin((t - t0 - 0.28) * 40) * 14 : 0;
      const y = f < 1 ? lerp(-700, yb, E.in(f)) : yb - Math.abs(bounce);
      b.style.top = y.toFixed(1) + "px";
      b.style.filter = f > 0 && f < 1 ? `blur(${(4 + 8 * f).toFixed(1)}px)` : "none";
      b.style.transform = f > 0 && f < 1 ? `scaleY(${(1 + 0.25 * f).toFixed(3)})` : "none";
    }
  } });
}
function check(o) {
  const s = svgEl(84, 84, "0 0 84 84");
  const r = document.createElementNS(NS, "rect");
  r.setAttribute("x", 4);
  r.setAttribute("y", 4);
  r.setAttribute("width", 76);
  r.setAttribute("height", 76);
  r.setAttribute("rx", 12);
  r.setAttribute("fill", "#fff");
  r.setAttribute("stroke", o.box || C.ink);
  r.setAttribute("stroke-width", 6);
  const tk = pathEl(o.cross ? "M22,22 L62,62 M62,22 L22,62" : "M20,44 L36,60 L66,24", { stroke: o.color || C.blue, "stroke-width": 10, "stroke-linecap": "round", "stroke-linejoin": "round" });
  s.append(r, tk);
  const e = h("div", "");
  e.appendChild(s);
  cue("tick", o.tick);
  return item(e, { in: "pop", ...o, snd: false, tick: (t) => {
    const k = E.out(prog(t, o.tick, o.tick + 0.28));
    tk.setAttribute("stroke-dasharray", `${(130 * k).toFixed(1)} 200`);
    tk.style.opacity = k > 0.01 ? "1" : "0";
  } });
}
function fracture(o) {
  const W = o.w, H = o.h;
  const e = h("div", "");
  css(e, { width: W + "px", height: H + "px" });
  const polys = o.pieces;
  const P = polys.map((poly, i) => {
    const pc = h("div", o.cls || "card");
    css(pc, { position: "absolute", inset: "0", clipPath: `polygon(${poly.map(([x, y]) => `${x}% ${y}%`).join(",")})`, borderRadius: "22px" });
    if (o.html) pc.innerHTML = o.html;
    e.appendChild(pc);
    const cx = poly.reduce((a, p) => a + p[0], 0) / poly.length - 50, cy = poly.reduce((a, p) => a + p[1], 0) / poly.length - 50;
    return { pc, dx: cx, dy: cy, r: (i % 2 ? 1 : -1) * (6 + i * 3) };
  });
  const crack = svgEl(W, H);
  const cp = pathEl(o.crack, { stroke: C.ink, "stroke-width": 5, "stroke-linejoin": "round" });
  crack.appendChild(cp);
  css(crack, { position: "absolute", left: "0", top: "0" });
  e.appendChild(crack);
  let L = 0;
  cue("crack", o.crackAt);
  cue("split", o.splitAt);
  return item(e, { in: "up", ...o, tick: (t) => {
    if (!L) L = cp.getTotalLength();
    const kc = E.out(prog(t, o.crackAt, o.crackAt + 0.35));
    cp.setAttribute("stroke-dasharray", `${(L * kc).toFixed(1)} ${L}`);
    const ks = E.out(prog(t, o.splitAt, o.splitAt + 0.9));
    crack.style.opacity = (1 - ks).toFixed(3);
    for (const p of P) p.pc.style.transform = `translate(${(p.dx * ks * (o.spread || 4)).toFixed(1)}px, ${(p.dy * ks * (o.spread || 4)).toFixed(1)}px) rotate(${(p.r * ks).toFixed(2)}deg)`;
  } });
}
function burst(o) {
  const e = h("div", "");
  css(e, { width: "0", height: "0" });
  const N = o.n || 26;
  const P = [];
  for (let i = 0; i < N; i++) {
    const r = (k) => {
      const v = Math.sin((i * 12.9898 + k * 78.233) * 437.585) * 43758.5453;
      return v - Math.floor(v);
    };
    const d = h("div", "");
    const sz = 8 + r(1) * 14;
    css(d, { position: "absolute", width: sz + "px", height: sz + "px", background: r(2) > 0.35 ? C.blue : C.ink, transform: "rotate(45deg)" });
    e.appendChild(d);
    P.push({ d, a: r(3) * 6.283, v: 380 + r(4) * 520, sz, spin: (r(5) - 0.5) * 720 });
  }
  cue("burst", o.t0);
  return item(e, { in: "fade", din: 0.01, dout: 0.5, ...o, snd: false, blurIn: 0, tick: (t) => {
    const T = Math.max(0, t - o.t0);
    for (const p of P) {
      const dist = p.v * (1 - Math.exp(-T * 3.2)) / 3.2 * 3;
      const x = Math.cos(p.a) * dist, y = Math.sin(p.a) * dist + 120 * T * T;
      p.d.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${(45 + p.spin * T).toFixed(1)}deg) scale(${(1 - clamp(T / 1.6)).toFixed(3)})`;
    }
  } });
}
function scale(o) {
  const e = h("div", "");
  css(e, { width: "900px", height: "640px" });
  e.innerHTML = `<svg width="900" height="640" viewBox="0 0 900 640" style="position:absolute;left:0;top:0;overflow:visible">
    <path d="M450 210 L450 560" stroke="${C.ink}" stroke-width="16" stroke-linecap="round"/>
    <path d="M330 600 L570 600 L520 560 L380 560 Z" fill="${C.ink}"/>
    <path d="M410 160 L490 160 L450 110 Z" fill="${C.blue}"/></svg>`;
  const beam = h("div", "");
  css(beam, { position: "absolute", left: "90px", top: "180px", width: "720px", height: "16px", borderRadius: "8px", background: C.ink, transformOrigin: "50% 50%" });
  const pan = (side) => {
    const p = h("div", "");
    css(p, { position: "absolute", width: "250px", height: "0", left: side ? "-125px" : "calc(100% - 125px)", top: "8px" });
    p.innerHTML = `<svg width="250" height="190" style="position:absolute;left:0;top:0;overflow:visible"><path d="M125 0 L20 150 M125 0 L230 150" stroke="${C.mute}" stroke-width="4"/>
      <path d="M0 150 L250 150 L220 186 L30 186 Z" fill="${C.blue}"/></svg>`;
    const cont = h("div", "");
    css(cont, { position: "absolute", left: "0", width: "250px", bottom: "-150px", display: "flex", justifyContent: "center", alignItems: "flex-end", gap: "6px", flexWrap: "wrap-reverse" });
    p.appendChild(cont);
    beam.appendChild(p);
    return { p, cont };
  };
  const L = pan(true), R = pan(false);
  if (o.left) L.cont.innerHTML = o.left;
  if (o.right) R.cont.innerHTML = o.right;
  const drops = (o.drops || []).map(([side, t0, w, hh], i) => {
    const b = h("div", "");
    css(b, {
      position: "relative",
      width: (w || 64) + "px",
      height: (hh || 54) + "px",
      borderRadius: "7px",
      flex: "none",
      background: i % 3 === 1 ? C.blue : C.navy,
      boxShadow: "inset 0 -6px 0 rgba(0,0,0,.18)"
    });
    (side === "L" ? L : R).cont.appendChild(b);
    cue("box", t0 + 0.3);
    return { b, t0 };
  });
  e.appendChild(beam);
  const lab = (txt, side) => {
    const l = h("div", "lbl md", txt);
    css(l, { position: "absolute", top: "445px", width: "320px", [side ? "left" : "right"]: "-20px" });
    e.appendChild(l);
    return l;
  };
  const ll = o.lLabel ? lab(o.lLabel, true) : null, rl = o.rLabel ? lab(o.rLabel, false) : null;
  return item(e, { in: "up", ...o, tick: (t) => {
    let a = o.tilt[0][1];
    for (let i = 1; i < o.tilt.length; i++) {
      const [tk, v] = o.tilt[i];
      if (t >= tk) a = lerp(a, v, spring(prog(t, tk, tk + 1.1) * 1.6, 7, 0.45));
    }
    beam.style.transform = `rotate(${a.toFixed(2)}deg)`;
    const rad = a * Math.PI / 180, half = 360;
    L.p.style.transform = `translate(${(-half * (Math.cos(rad) - 1)).toFixed(1)}px, ${(-half * Math.sin(rad)).toFixed(1)}px) rotate(${-a}deg)`;
    R.p.style.transform = `translate(${(half * (Math.cos(rad) - 1)).toFixed(1)}px, ${(half * Math.sin(rad)).toFixed(1)}px) rotate(${-a}deg)`;
    if (ll) ll.style.transform = `translateY(${(-half * Math.sin(rad)).toFixed(1)}px)`;
    if (rl) rl.style.transform = `translateY(${(half * Math.sin(rad)).toFixed(1)}px)`;
    for (const d of drops) {
      const f = prog(t, d.t0, d.t0 + 0.3);
      const y = f < 1 ? -620 * (1 - E.in(f)) : -Math.abs(Math.sin((t - d.t0 - 0.3) * 18)) * 18 * Math.exp(-(t - d.t0 - 0.3) * 8);
      d.b.style.transform = `translateY(${y.toFixed(1)}px) rotate(${(f < 1 ? 12 * (1 - f) : 0).toFixed(1)}deg)`;
      d.b.style.opacity = t < d.t0 ? "0" : "1";
    }
  } });
}
function flip(faces, o) {
  const e = h("div", o.cls ?? "");
  css(e, { width: o.w + "px", height: o.hh + "px", display: "grid", placeItems: "center", borderRadius: "16px", boxShadow: "0 14px 30px rgba(13,31,79,.18)" });
  const inner = h("div", "");
  css(inner, { width: "100%", textAlign: "center" });
  e.appendChild(inner);
  let cur = -1;
  for (const k of o.keys) cue("flip", k);
  return item(e, { in: "up", ...o, tick: (t) => {
    let i = 0, f = 1;
    o.keys.forEach((k, j) => {
      if (t >= k) {
        i = j + 1;
        f = prog(t, k, k + 0.4);
      }
    });
    const idx = f < 0.5 && i > 0 ? i - 1 : i;
    if (idx !== cur) {
      inner.innerHTML = faces[Math.min(idx, faces.length - 1)];
      cur = idx;
    }
    const ang = i > 0 && f < 1 ? f < 0.5 ? f * 180 : (f - 1) * 180 : 0;
    e.style.transform = `perspective(1400px) rotateX(${ang.toFixed(1)}deg)`;
  } });
}
var I = (vb, body) => `<svg viewBox="${vb}" width="100%" height="100%" style="overflow:visible">${body}</svg>`;
var ICONS = {
  person: (c = C.ink) => I("0 0 100 120", `<circle cx="50" cy="32" r="24" fill="${c}"/><path d="M8 118 C10 78 30 64 50 64 C70 64 90 78 92 118 Z" fill="${c}"/>`),
  people: () => I("0 0 160 120", `<circle cx="48" cy="38" r="20" fill="${C.mute}"/><path d="M14 116 C16 84 30 74 48 74 C66 74 80 84 82 116Z" fill="${C.mute}"/><circle cx="104" cy="32" r="24" fill="${C.ink}"/><path d="M62 118 C64 80 82 66 104 66 C126 66 144 80 146 118Z" fill="${C.ink}"/>`),
  chair: () => I("0 0 100 120", `<path d="M26 10 h48 v56 h-48z" fill="${C.ink}"/><path d="M16 62 h68 v14 h-68z" fill="${C.blue}"/><path d="M22 76 v40 M78 76 v40" stroke="${C.ink}" stroke-width="8"/><path d="M40 26 l10 -8 l10 8 l-4 12 h-12z" fill="${C.sky}"/>`),
  coins: () => I("0 0 120 110", [0, 1, 2, 3].map((i) => `<ellipse cx="60" cy="${88 - i * 18}" rx="44" ry="14" fill="${i % 2 ? C.blue : C.navy}"/><rect x="16" y="${74 - i * 18}" width="88" height="14" fill="${i % 2 ? C.blue : C.navy}"/><ellipse cx="60" cy="${74 - i * 18}" rx="44" ry="14" fill="${i % 2 ? C.blue2 : C.navy2}"/>`).join("")),
  link: () => I("0 0 140 80", `<rect x="6" y="18" width="70" height="44" rx="22" fill="none" stroke="${C.ink}" stroke-width="12"/><rect x="64" y="18" width="70" height="44" rx="22" fill="none" stroke="${C.blue}" stroke-width="12"/>`),
  globe: () => I("0 0 100 100", `<circle cx="50" cy="50" r="42" fill="none" stroke="${C.ink}" stroke-width="8"/><ellipse cx="50" cy="50" rx="18" ry="42" fill="none" stroke="${C.blue}" stroke-width="6"/><path d="M10 50 h80 M18 28 h64 M18 72 h64" stroke="${C.blue}" stroke-width="6"/>`),
  doc: () => I("0 0 90 110", `<path d="M8 4 h56 l20 20 v82 h-76z" fill="#fff" stroke="${C.ink}" stroke-width="6"/><path d="M20 40 h50 M20 56 h50 M20 72 h36" stroke="${C.blue}" stroke-width="6" stroke-linecap="round"/>`),
  mega: () => I("0 0 120 100", `<path d="M14 38 h20 l50 -26 v76 l-50 -26 h-20z" fill="${C.ink}"/><path d="M34 64 l8 30 h14 l-6 -30" fill="${C.blue}"/><path d="M96 34 q12 16 0 32" stroke="${C.blue}" stroke-width="7" fill="none" stroke-linecap="round"/>`),
  table: () => I("0 0 140 140", `<circle cx="70" cy="70" r="38" fill="${C.ink}"/>` + [0, 1, 2, 3, 4, 5].map((i) => {
    const a = i * Math.PI / 3;
    return `<rect x="${70 + Math.cos(a) * 58 - 12}" y="${70 + Math.sin(a) * 58 - 12}" width="24" height="24" rx="6" fill="${C.blue}" transform="rotate(${i * 60} ${70 + Math.cos(a) * 58} ${70 + Math.sin(a) * 58})"/>`;
  }).join("")),
  mag: () => I("0 0 110 110", `<circle cx="44" cy="44" r="32" fill="#fff" stroke="${C.ink}" stroke-width="10"/><path d="M68 68 L100 100" stroke="${C.ink}" stroke-width="14" stroke-linecap="round"/><path d="M30 38 q14 -14 28 0" stroke="${C.blue}" stroke-width="6" fill="none"/>`),
  loop: () => I("0 0 110 110", `<path d="M20 55 a35 35 0 0 1 64 -20" stroke="${C.ink}" stroke-width="10" fill="none" stroke-linecap="round"/><path d="M90 55 a35 35 0 0 1 -64 20" stroke="${C.blue}" stroke-width="10" fill="none" stroke-linecap="round"/><path d="M86 18 l2 22 l-22 -2z" fill="${C.ink}"/><path d="M24 92 l-2 -22 l22 2z" fill="${C.blue}"/>`),
  strings: () => I("0 0 140 120", `<rect x="10" y="4" width="120" height="14" rx="7" fill="${C.ink}"/><path d="M30 18 v70 M70 18 v52 M110 18 v80" stroke="${C.mute}" stroke-width="3"/><rect x="16" y="88" width="28" height="24" rx="4" fill="${C.blue}"/><rect x="56" y="70" width="28" height="24" rx="4" fill="${C.navy}"/><rect x="96" y="96" width="28" height="20" rx="4" fill="${C.blue}"/>`),
  shield: () => I("0 0 100 120", `<path d="M50 4 L92 20 V58 C92 88 72 106 50 116 C28 106 8 88 8 58 V20 Z" fill="${C.navy}"/><path d="M50 22 L76 32 V58 C76 78 64 90 50 98 Z" fill="${C.blue}"/>`),
  vote: () => I("0 0 110 110", `<rect x="10" y="44" width="90" height="60" rx="8" fill="${C.ink}"/><rect x="34" y="40" width="42" height="8" fill="${C.blue2}"/><path d="M40 10 h30 v34 h-30z" fill="#fff" stroke="${C.blue}" stroke-width="5"/>`)
};

// web/src/shots.js
var NS2 = "http://www.w3.org/2000/svg";
var defs = null;
var SID = 0;
var mbFilter = () => {
  if (!defs) {
    const s = document.createElementNS(NS2, "svg");
    s.setAttribute("width", 0);
    s.setAttribute("height", 0);
    s.style.position = "absolute";
    defs = document.createElementNS(NS2, "defs");
    s.appendChild(defs);
    document.body.appendChild(s);
  }
  const id = "mb" + SID++;
  const f = document.createElementNS(NS2, "filter");
  f.setAttribute("id", id);
  f.setAttribute("x", "-20%");
  f.setAttribute("y", "-20%");
  f.setAttribute("width", "140%");
  f.setAttribute("height", "140%");
  f.setAttribute("color-interpolation-filters", "sRGB");
  const g = document.createElementNS(NS2, "feGaussianBlur");
  g.setAttribute("stdDeviation", "0 0");
  f.appendChild(g);
  defs.appendChild(f);
  return { id, g };
};
var D = { pan: 0.62, tilt: 0.72, zoom: 0.75, drop: 0.6, blur: 0.5, iris: 0.3, light: 0.4, pillars: 0.3, cut: 0, zoomout: 0.8, shrink: 0.6 };
var PRE = { pan: -0.12, tilt: -0.12, zoom: -0.1, drop: -0.05, blur: -0.1, iris: 0, light: 0, pillars: 0, cut: 0, zoomout: -0.1, shrink: -0.1 };
function shot(world, o) {
  const el = h("div", "shot");
  world.appendChild(el);
  const mb = mbFilter();
  const items = [];
  const IN = o.in || "cut", OUT = o.out || "cut";
  const ti = o.t0 + PRE[IN], to = o.t1 + PRE[OUT];
  const di = D[IN], dout = D[OUT];
  if (IN !== "cut" && IN !== "iris" && IN !== "light" && !o.quiet) cue("move_" + IN, ti);
  const pose = (t) => {
    let x = 0, y = 0, s = 1, r = 0, op = 1, bl = 0;
    let fx = 540, fy = 1060;
    const ki = di ? prog(t, ti, ti + di) : 1;
    if (IN === "pan") x = -1140 * (1 - E.io(ki));
    else if (IN === "tilt") y = 1960 * (1 - E.io(ki));
    else if (IN === "zoom") {
      const k = E.io(ki);
      s = lerp(0.12, 1, k);
      op = clamp(ki * 2.5);
    } else if (IN === "zoomout") {
      const k = E.io(ki);
      s = lerp(2.6, 1, k);
      op = clamp(ki * 3);
      bl = (1 - k) * 6;
    } else if (IN === "drop") {
      const k = spring(ki * 1.35, 8, 0.62);
      x = -520 * (1 - k);
      y = -1100 * (1 - k);
      r = -16 * (1 - k);
      s = 1 + 0.25 * (1 - k);
      op = clamp(ki * 4);
      bl = (1 - clamp(ki * 1.6)) * 8;
    } else if (IN === "blur") {
      const k = E.out(ki);
      op = k;
      bl = (1 - k) * 12;
      s = 1.05 - 0.05 * k;
    } else if (IN === "light") {
      const k = E.out(prog(t, ti + 0.06, ti + 0.5));
      op = k;
      bl = (1 - k) * 12;
      s = 1.04 - 0.04 * k;
    } else if (IN === "iris") {
      const k = E.out(prog(t, ti + 0.3, ti + 0.75));
      op = k;
      y = (1 - k) * 60;
    } else if (IN === "pillars") {
      const k = E.out(prog(t, ti + 0.22, ti + 0.7));
      op = k;
      s = 0.94 + 0.06 * k;
    }
    const ko = dout ? prog(t, to, to + dout) : t >= to ? 1 : 0;
    if (OUT === "pan") x += 1140 * E.io(ko);
    else if (OUT === "tilt") y -= 1960 * E.io(ko);
    else if (OUT === "zoom") {
      const k = E.in(ko);
      const [px, py] = o.focusOut || [540, 1060];
      fx = px;
      fy = py;
      s *= lerp(1, 7, k);
      x += (540 - px) * k;
      y += (1060 - py) * k;
      op *= 1 - clamp((ko - 0.45) * 2.2);
      bl += k * 4;
    } else if (OUT === "zoomout") {
      const k = E.io(ko);
      s *= lerp(1, 0.3, k);
      op *= 1 - clamp((ko - 0.4) * 2.5);
    } else if (OUT === "shrink") {
      const k = E.io(ko);
      s *= lerp(1, 0.84, k);
      op *= 1 - E.in(ko);
      bl += k * 6;
    } else if (OUT === "drop" || OUT === "blur" || OUT === "pillars") {
      const k = E.out(ko);
      op *= 1 - k;
      bl += k * (OUT === "drop" ? 6 : 10);
      s *= 1 - 0.04 * k;
    } else if (OUT === "iris") op *= t < to + 0.3 ? 1 : 0;
    else if (OUT === "light") op *= 1 - E.out(prog(t, to, to + 0.14));
    else if (OUT === "cut") op *= t < to ? 1 : 0;
    const life = prog(t, o.t0, o.t1);
    s *= 1 + (o.push ?? 0.035) * E.soft(life);
    r += 0.18 * Math.sin(t * 0.21 + o.t0);
    x += 6 * Math.sin(t * 0.31 + o.t0 * 2);
    y += 6 * Math.cos(t * 0.27 + o.t0);
    return { x, y, s, r, op, bl, fx, fy };
  };
  const S = {
    el,
    items,
    o,
    ti,
    to,
    add(...its) {
      for (const it2 of its) {
        el.appendChild(it2.root);
        items.push(it2);
      }
      return its[0];
    },
    pose,
    render(t) {
      const lo = ti - (o.pre ?? 0.05), hi = to + (dout || 0) + (OUT === "iris" ? 0.35 : 0.05);
      if (t < lo || t > hi) {
        el.style.display = "none";
        return;
      }
      const p = pose(t);
      if (p.op <= 2e-3) {
        el.style.display = "none";
        return;
      }
      el.style.display = "";
      el.style.opacity = p.op.toFixed(3);
      el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(${p.fx}px, ${p.fy}px) rotate(${p.r.toFixed(3)}deg) scale(${p.s.toFixed(4)}) translate(${-p.fx}px, ${-p.fy}px)`;
      const q = pose(t - 1 / 30);
      const vx = Math.abs(p.x - q.x), vy = Math.abs(p.y - q.y);
      const vs = Math.abs(p.s - q.s) / Math.max(0.2, p.s) * 900;
      const bx = Math.min(36, vx * 0.32 + vs * 0.1), by = Math.min(36, vy * 0.32 + vs * 0.1);
      if (bx > 0.6 || by > 0.6) {
        mb.g.setAttribute("stdDeviation", `${bx.toFixed(1)} ${by.toFixed(1)}`);
        el.style.filter = `url(#${mb.id})` + (p.bl > 0.3 ? ` blur(${p.bl.toFixed(1)}px)` : "");
      } else el.style.filter = p.bl > 0.3 ? `blur(${p.bl.toFixed(1)}px)` : "none";
      for (const it2 of items) it2.render(t);
    }
  };
  return S;
}
function iris(base, over, spans) {
  const dk = h("div", "darkb");
  base.appendChild(dk);
  const ov = h("div", "irisov");
  over.appendChild(ov);
  for (const s of spans) {
    cue("iris", s.t0);
    cue("irisOut", s.t1);
  }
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
      if (!a) {
        dk.style.display = ov.style.display = "none";
        return;
      }
      const [cx, cy] = a.at || [540, 1e3];
      const kc = prog(t, a.t0, a.t0 + 0.32);
      if (kc < 1) {
        ov.style.display = "";
        const r = kc < 0.2 ? 40 * E.out(kc / 0.2) : 40 + (R - 40) * E.in((kc - 0.2) / 0.8);
        ov.style.clipPath = `polygon(${dia(cx, cy, r)})`;
      } else ov.style.display = "none";
      if (t >= a.t0 + 0.3) {
        dk.style.display = "";
        const ko = prog(t, a.t1, a.t1 + 0.14);
        if (ko > 0) {
          const r = 30 + (R - 30) * E.in(ko);
          const cy2 = 1e3;
          dk.style.clipPath = `polygon(540px 0px, 540px ${cy2 - r}px, ${540 - r}px ${cy2}px, 540px ${cy2 + r}px, ${540 + r}px ${cy2}px, 540px ${cy2 - r}px, 540px 0px, 1080px 0px, 1080px 1920px, 0px 1920px, 0px 0px)`;
          dk.style.display = ko >= 1 ? "none" : "";
        } else dk.style.clipPath = "none";
      } else dk.style.display = "none";
    }
  };
}
function screenAt(S, t, x, y) {
  const p = S.pose(t);
  const a = p.r * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  const dx = (x - p.fx) * p.s, dy = (y - p.fy) * p.s;
  return { x: p.x + p.fx + dx * c - dy * s, y: p.y + p.fy + dx * s + dy * c, s: p.s, r: p.r };
}
var hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
var mixHex = (a, b, k) => {
  const A = hex(a), B = hex(b);
  return `rgb(${A.map((v, i) => Math.round(lerp(v, B[i], k))).join(",")})`;
};
function bridge(layer, o) {
  const e = h("div", "abs");
  css(e, { overflow: "hidden", boxShadow: o.shadow ?? "0 26px 54px rgba(13,31,79,.22)", transformOrigin: "50% 50%" });
  const L0 = h("div", ""), L1 = h("div", "");
  for (const L of [L0, L1]) css(L, { position: "absolute", inset: "0", display: "flex", alignItems: "center", justifyContent: "center" });
  if (o.html) L0.innerHTML = o.html;
  else if (o.html0) L0.innerHTML = o.html0;
  if (o.html1) L1.innerHTML = o.html1;
  e.append(L0, L1);
  layer.appendChild(e);
  const K = o.keys, T0 = K[0][0], T1 = K[K.length - 1][0];
  const ease = o.ease || E.io;
  if (o.snd !== false) cue(o.snd || "carry", T0, { dur: T1 - T0 });
  return {
    render(t) {
      if (t < T0 || t > T1 + (o.hold ?? 0.12)) {
        e.style.display = "none";
        return;
      }
      e.style.display = "";
      let i = 0;
      while (i < K.length - 2 && t > K[i + 1][0]) i++;
      const [ta, A] = K[i], [tb, Bk] = K[Math.min(i + 1, K.length - 1)];
      const u = tb > ta ? ease(prog(t, ta, tb)) : 1;
      const v = (k, d) => lerp(A[k] ?? d, Bk[k] ?? A[k] ?? d, u);
      let x = v("x", 540), y = v("y", 960);
      if (Bk.arc) y -= Math.sin(Math.PI * u) * Bk.arc;
      const w = v("w", 100), hh = v("h", 100), r = v("r", 10), rot = v("rot", 0), op = v("o", 1);
      const P = prog(t, T0, T1);
      const hold = t > T1 ? 1 - prog(t, T1, T1 + (o.hold ?? 0.12)) : 1;
      css(e, {
        width: w.toFixed(1) + "px",
        height: hh.toFixed(1) + "px",
        borderRadius: Math.min(r, w / 2, hh / 2).toFixed(1) + "px",
        background: A.c && Bk.c ? mixHex(A.c, Bk.c, u) : A.c || "",
        opacity: (op * hold).toFixed(3),
        transform: `translate(${(x - w / 2).toFixed(1)}px, ${(y - hh / 2).toFixed(1)}px) rotate(${rot.toFixed(2)}deg)`
      });
      L0.style.opacity = (o.html ? 1 : 1 - clamp(P * 2.6)).toFixed(3);
      L1.style.opacity = clamp((P - 0.55) * 2.4).toFixed(3);
    }
  };
}
function bridgeLine(layer, o) {
  const NSs = "http://www.w3.org/2000/svg";
  const s = document.createElementNS(NSs, "svg");
  s.setAttribute("width", 1080);
  s.setAttribute("height", 1920);
  s.style.cssText = "position:absolute;left:0;top:0;overflow:visible";
  const pl = document.createElementNS(NSs, "polyline");
  pl.setAttribute("fill", "none");
  pl.setAttribute("stroke-linecap", "round");
  pl.setAttribute("stroke-linejoin", "round");
  s.appendChild(pl);
  layer.appendChild(s);
  if (o.snd !== false) cue(o.snd || "carry", o.t0, { dur: o.t1 - o.t0 });
  return {
    render(t) {
      if (t < o.t0 || t > o.t1 + (o.hold ?? 0.12)) {
        s.style.display = "none";
        return;
      }
      s.style.display = "";
      const u = (o.ease || E.io)(prog(t, o.t0, o.t1));
      pl.setAttribute("points", o.from.map(([x, y], i) => `${lerp(x, o.to[i][0], u).toFixed(1)},${lerp(y, o.to[i][1], u).toFixed(1)}`).join(" "));
      pl.setAttribute("stroke", mixHex(o.c0, o.c1, u));
      pl.setAttribute("stroke-width", lerp(o.w0, o.w1, u).toFixed(1));
      s.style.opacity = (t > o.t1 ? 1 - prog(t, o.t1, o.t1 + (o.hold ?? 0.12)) : 1).toFixed(3);
    }
  };
}

// web/src/scenes.js
var I2 = (vb, body) => `<svg viewBox="${vb}" width="100%" height="100%" style="overflow:visible">${body}</svg>`;
var IC = {
  ...ICONS,
  build: () => I2("0 0 120 110", `<path d="M60 6 L112 34 H8 Z" fill="${C.navy}"/><rect x="14" y="40" width="92" height="8" fill="${C.blue}"/>${[24, 46, 68, 90].map((x) => `<rect x="${x - 6}" y="52" width="12" height="40" rx="3" fill="${C.ink}"/>`).join("")}<rect x="6" y="94" width="108" height="12" rx="3" fill="${C.navy}"/>`),
  office: () => I2("0 0 120 120", `<rect x="18" y="20" width="62" height="94" rx="6" fill="${C.navy}"/>${[0, 1, 2, 3].map((r) => [0, 1].map((c) => `<rect x="${30 + c * 24}" y="${32 + r * 20}" width="14" height="11" rx="2" fill="${C.sky}"/>`).join("")).join("")}<circle cx="88" cy="40" r="26" fill="#fff" stroke="${C.blue}" stroke-width="6"/><path d="M62 40 h52 M88 14 c-12 14 -12 38 0 52 M88 14 c12 14 12 38 0 52" stroke="${C.blue}" stroke-width="4" fill="none"/>`),
  cal: () => I2("0 0 100 100", `<rect x="6" y="14" width="88" height="80" rx="10" fill="${C.navy}"/><rect x="6" y="14" width="88" height="22" rx="10" fill="${C.blue}"/><rect x="6" y="28" width="88" height="8" fill="${C.blue}"/><rect x="24" y="4" width="10" height="20" rx="5" fill="${C.ink}"/><rect x="66" y="4" width="10" height="20" rx="5" fill="${C.ink}"/>${[0, 1, 2].map((r) => [0, 1, 2, 3].map((c) => `<rect x="${16 + c * 19}" y="${46 + r * 15}" width="11" height="8" rx="2" fill="${C.sky}" opacity=".55"/>`).join("")).join("")}`),
  swap: () => I2("0 0 100 100", `<path d="M18 36 H74 L60 22 M82 64 H26 L40 78" stroke="${C.blue}" stroke-width="10" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`),
  warn: () => I2("0 0 100 100", `<path d="M50 30 V58" stroke="#fff" stroke-width="12" stroke-linecap="round"/><circle cx="50" cy="76" r="7" fill="#fff"/>`),
  meet: () => I2("0 0 140 120", `<circle cx="34" cy="34" r="16" fill="${C.mute}"/><circle cx="106" cy="34" r="16" fill="${C.mute}"/><circle cx="70" cy="26" r="19" fill="${C.navy2}"/><path d="M12 76 C14 56 24 50 34 50 C44 50 54 56 56 76Z M84 76 C86 56 96 50 106 50 C116 50 126 56 128 76Z" fill="${C.mute}"/><path d="M42 74 C44 50 56 44 70 44 C84 44 96 50 98 74Z" fill="${C.navy2}"/><rect x="4" y="74" width="132" height="16" rx="5" fill="${C.blue}"/><path d="M22 90 V116 M118 90 V116" stroke="${C.ink}" stroke-width="8" stroke-linecap="round"/>`),
  brokenLoop: () => I2("0 0 110 110", `<path d="M20 55 a35 35 0 0 1 58 -26" stroke="${C.ink}" stroke-width="10" fill="none" stroke-linecap="round"/><path d="M90 55 a35 35 0 0 1 -58 26" stroke="${C.blue}" stroke-width="10" fill="none" stroke-linecap="round"/><path d="M84 18 l4 18 M96 30 l-18 2" stroke="${C.ink}" stroke-width="6" stroke-linecap="round"/>`)
};
var rotAt = (keys, t) => {
  let a = keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [tk, v] = keys[i];
    if (t >= tk) a = lerp(a, v, spring(prog(t, tk, tk + 1) * 1.6, 8, 0.5));
  }
  return a;
};
function it(el, o) {
  const user = o.tick;
  return item(el, { float: 4, ...o, tick: (t, e, k) => {
    if (o.rk) e.style.transform = `rotate(${rotAt(o.rk, t).toFixed(2)}deg)`;
    if (user) user(t, e, k);
  } });
}
var box = (w, hh, html, cls = "card") => {
  const e = h("div", cls, html || "");
  css(e, { width: w + "px", height: hh + "px" });
  return e;
};
var icon = (svg, s) => `<div style="width:${s}px;height:${s}px;flex:none">${svg}</div>`;
var nm = (text, o) => it(h("div", "nm " + (o.cls || ""), `<span class="av">${ICONS.person(o.cls ? "#ffffff" : C.navy2)}</span><span>${text}</span>`), { in: "pop", ...o });
var tagp = (text, o) => it(h("div", "tagp " + (o.cls || ""), text), { in: "pop", float: 3, ...o });
var lbl = (text, o) => it(h("div", "lbl " + (o.cls || ""), text), { in: "up", snd: false, float: 2, ...o });
var diamond = (o) => {
  const e = h("div", "");
  css(e, { width: (o.d || 34) + "px", height: (o.d || 34) + "px", background: o.color || C.ink, transform: "rotate(45deg)", boxShadow: "0 6px 14px rgba(13,31,79,.25)" });
  return it(e, { in: "pop", float: 0, ...o, tick: (t, el) => {
    el.style.transform = `rotate(45deg) scale(${(1 + 0.08 * Math.sin((t - o.t0) * 3)).toFixed(3)})`;
  } });
};
var pulse = (o) => {
  const e = h("div", "");
  css(e, { width: "0px", height: "0px" });
  const R = [0, 1].map(() => {
    const r = h("div", "");
    css(r, { position: "absolute", width: "100px", height: "100px", left: "-50px", top: "-50px", border: `${o.bw || 4}px solid ${o.color || C.blue}`, borderRadius: "6px" });
    e.appendChild(r);
    return r;
  });
  return item(e, { in: "fade", din: 0.01, snd: false, blurIn: 0, ...o, tick: (t) => {
    R.forEach((r, j) => {
      const u = ((t - o.t0) / (o.per || 1.5) + j * 0.5) % 1;
      r.style.transform = `rotate(45deg) scale(${((o.r0 || 0.5) + u * (o.r1 || 2)).toFixed(3)})`;
      r.style.opacity = ((1 - u) * 0.85 * clamp((t - o.t0) * 3)).toFixed(3);
    });
  } });
};
function link(a, b, o) {
  const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  s.setAttribute("width", 1080);
  s.setAttribute("height", 1920);
  s.style.overflow = "visible";
  const mk = () => {
    const l = document.createElementNS("http://www.w3.org/2000/svg", "line");
    l.setAttribute("stroke", o.color || C.ink);
    l.setAttribute("stroke-width", o.width || 9);
    l.setAttribute("stroke-linecap", "round");
    if (o.dash) l.setAttribute("stroke-dasharray", o.dash.join(" "));
    s.appendChild(l);
    return l;
  };
  const l1 = mk(), l2 = mk();
  const wrap = h("div", "");
  css(wrap, { width: "1080px", height: "1920px" });
  wrap.appendChild(s);
  cue("draw", o.t0, { dur: o.dur || 0.6 });
  if (o.brk) {
    cue("snap", o.brk);
  }
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L;
  return item(wrap, { x: 540, y: 960, in: "fade", din: 0.01, snd: false, blurIn: 0, ...o, tick: (t) => {
    const k = E.io(prog(t, o.t0, o.t0 + (o.dur || 0.6)));
    const g = o.brk ? E.out(prog(t, o.brk, o.brk + 0.5)) : 0;
    const m = L / 2, gap = g * 70;
    const e1 = Math.min(L * k, m - gap / 2), s2 = m + gap / 2, e2 = L * k;
    const sag = g * 7 * Math.PI / 180;
    const rot = (px, py, cx, cy, an) => [cx + (px - cx) * Math.cos(an) - (py - cy) * Math.sin(an), cy + (px - cx) * Math.sin(an) + (py - cy) * Math.cos(an)];
    const P = (d) => [a[0] + ux * d, a[1] + uy * d];
    const [x1, y1] = P(0), [x2, y2] = rot(...P(e1), a[0], a[1], sag);
    l1.setAttribute("x1", x1);
    l1.setAttribute("y1", y1);
    l1.setAttribute("x2", x2);
    l1.setAttribute("y2", y2);
    if (e2 > s2) {
      const [x3, y3] = rot(...P(s2), b[0], b[1], -sag), [x4, y4] = rot(...P(e2), b[0], b[1], -sag);
      l2.setAttribute("x1", x3);
      l2.setAttribute("y1", y3);
      l2.setAttribute("x2", x4);
      l2.setAttribute("y2", y4);
      l2.style.display = "";
    } else l2.style.display = "none";
  } });
}
function tower(o) {
  const e = h("div", "");
  css(e, { width: "0px", height: "0px" });
  const B = o.blocks.map((bk, i) => {
    const b = h("div", "");
    css(b, {
      position: "absolute",
      width: bk.w + "px",
      height: o.bh + "px",
      left: -bk.w / 2 + "px",
      borderRadius: "10px",
      background: i % 2 ? `linear-gradient(180deg, ${C.blue2}, ${C.blue})` : `linear-gradient(180deg, ${C.navy2}, ${C.navy})`,
      boxShadow: "0 10px 18px rgba(13,31,79,.22), inset 0 -8px 0 rgba(0,0,0,.14)"
    });
    b.innerHTML = `<div style="position:absolute;left:50%;top:50%;width:${o.bh * 0.5}px;height:${o.bh * 0.5}px;margin:${-o.bh * 0.25}px;border-radius:50%;border:5px solid rgba(255,255,255,.75)"></div>`;
    e.appendChild(b);
    const t0 = o.t0 + i * (o.stagger || 0.16);
    cue("box", t0 + 0.3);
    return { b, i, t0, ...bk };
  });
  if (o.topple) cue("topple", o.topple);
  return item(e, { in: "fade", din: 0.01, snd: false, blurIn: 0, ...o, tick: (t) => {
    for (const k of B) {
      const yl = -(k.i + 1) * o.bh;
      const T = t - k.t0;
      let y, x = 0, r = 0;
      if (T < 0) y = yl - 1200;
      else if (T < 0.3) y = yl - 1200 * (1 - E.in(T / 0.3)) ** 1;
      else y = yl - Math.abs(Math.sin((T - 0.3) * 16)) * 16 * Math.exp(-(T - 0.3) * 9);
      if (o.topple && k.fall && t > o.topple) {
        const u = t - o.topple - (k.delay || 0);
        if (u > 0) {
          x = k.fall * (u * 420);
          y += 0.5 * 5200 * Math.max(0, u - 0.12) ** 2;
          r = k.fall * u * 160;
        }
      } else if (o.topple && t > o.topple) {
        x = Math.sin((t - o.topple) * 40) * 6 * Math.exp(-(t - o.topple) * 3);
      }
      css(k.b, { top: y.toFixed(1) + "px", transform: `translateX(${x.toFixed(1)}px) rotate(${r.toFixed(1)}deg)`, opacity: T < 0 ? "0" : "1" });
    }
  } });
}
function buildScenes(world, TL, LEAD2, VE, CL) {
  const beats = TL.beats, words = TL.words;
  const BI = {};
  beats.forEach((b, i) => {
    BI[b.id] = { ...b, we: i + 1 < beats.length ? beats[i + 1].w : words.length };
  });
  const B = (id) => BI[id].t;
  const WT = (id, s, n = 0) => {
    const b = BI[id];
    let c = 0;
    for (let i = b.w; i < b.we; i++) if (words[i][0].includes(s) && c++ === n) return words[i][1] + LEAD2;
    console.warn("WT miss", id, s);
    return b.t;
  };
  const S = [], SH = {}, BR = [];
  const mkShot = (o) => {
    const s = shot(world, o);
    S.push(s);
    return s;
  };
  const FULL = { x: 540, y: 960, w: 1080, h: 1920 };
  {
    const s = mkShot({ t0: LEAD2 - 0.6, t1: B("T.d"), in: "cut", out: "pan", push: 0.05 });
    SH.tree = s;
    const a = B("T.a"), tb = WT("T.a", "\u0627\u0646\u0634\u0639\u0627\u0628");
    s.add(draw("M540 1530 L540 1172", { ...FULL, t0: a - 0.3, dur: 0.85, color: C.ink, width: 12, tipColor: C.ink, dotR: 17 }));
    s.add(tagp("\u0645\u0642\u0627\u0648\u0645\u062A \u062C\u0628\u0647\u0647", { x: 360, y: 1452, t0: a + 0.45, cls: "" }));
    s.add(draw("M540 1172 C 540 1040, 300 1010, 292 806", { ...FULL, t0: tb - 0.05, dur: 0.85, dash: [30, 18], width: 11, dot: false }));
    const right = s.add(draw("M540 1172 C 540 1040, 780 1010, 788 806", {
      ...FULL,
      t0: tb - 0.05,
      dur: 0.85,
      dash: [30, 18],
      width: 11,
      dot: false,
      erase: [WT("T.b", "\u062C\u0644\u0627") + 0.05, 0.5, 0.3],
      path: [[WT("T.b", "\u062C\u0644\u0627") + 0.1, { x: 600, y: 925 }]],
      pd: 1.2
    }));
    void right;
    s.add(diamond({ x: 540, y: 1172, d: 34, t0: tb + 0.05, snd: false }));
    s.add(pulse({ x: 540, y: 1172, t0: tb + 0.1, t1: B("T.b") + 0.3 }));
    const tJ = WT("T.b", "\u062C\u0644\u0627");
    s.add(nm("\u0639\u0628\u062F\u0627\u0644\u062D\u0641\u06CC\u0638 \u0645\u0646\u0635\u0648\u0631", { x: 790, y: 712, t0: B("T.b") + 0.05, cls: "b", path: [[tJ + 0.1, { x: 850, y: 677 }]], pd: 1.2 }));
    s.add(draw("M556 1086 L600 1050 M572 1104 L616 1068", { ...FULL, t0: tJ, dur: 0.22, color: C.ink, width: 7, tip: false, dot: false, snd: "cut" }));
    s.add(burst({ x: 586, y: 1080, t0: tJ + 0.05, t1: tJ + 1.6, n: 18 }));
    s.add(nm("\u0627\u062D\u0645\u062F \u0645\u0633\u0639\u0648\u062F", { x: 292, y: 712, t0: B("T.c") + 0.05, cls: "n" }));
    s.add(pulse({ x: 292, y: 806, t0: B("T.c") + 0.3, t1: B("T.d"), color: C.ink, bw: 3 }));
    s.add(pulse({ x: 850, y: 770, t0: WT("T.c", "\u0628\u06D0\u0644\u062A\u0648\u0646"), t1: B("T.d") }));
  }
  {
    const t0 = B("T.d"), t1 = B("I1");
    const s = mkShot({ t0, t1, in: "pan", out: "tilt", push: 0.04, quiet: true });
    SH.forks = s;
    const y0 = 1150, X0 = 1010, X1 = 90, d0 = t0 + 0.95, dd = 1.6;
    const at = (x) => d0 + dd * ((X0 - x) / (X0 - X1));
    s.add(draw(`M${X0} ${y0} L${X1} ${y0}`, { ...FULL, t0: t0 + 0.84, dur: 0.1, ease: E.lin, dash: [26, 16], width: 10, color: C.ink, tipColor: C.blue, dotR: 15, snd: false }));
    s.add(lbl("\u062F \u0645\u062E\u0627\u0644\u0641\u06CC\u0646\u0648 \u0644\u06CC\u06A9\u06D0", { x: 880, y: y0 + 78, t0: d0 + 0.2, cls: "sm" }));
    const forks = [[850, -1], [650, 1], [455, -1]];
    forks.forEach(([x, dir], i) => {
      const t = at(x);
      s.add(draw(`M${x} ${y0} C ${x} ${y0 + dir * 120}, ${x - 70} ${y0 + dir * 150}, ${x - 110} ${y0 + dir * 230}`, { ...FULL, t0: t, dur: 0.5, dash: [14, 10], width: 7, color: C.mute, tipColor: C.mute, dot: false, snd: i ? false : "draw" }));
      s.add(diamond({ x, y: y0, d: 24, color: C.mute, t0: t, snd: false }));
    });
    const tn = Math.max(at(250), WT("T.d", "\u0646\u0648\u06CC") - 0.2);
    s.add(draw(`M250 ${y0} C 250 ${y0 - 170}, 190 ${y0 - 220}, 160 ${y0 - 330}`, { ...FULL, t0: tn, dur: 0.6, dash: [22, 14], width: 11, dot: false }));
    s.add(diamond({ x: 250, y: y0, d: 38, color: C.blue, t0: tn, snd: false }));
    s.add(pulse({ x: 250, y: y0, t0: tn + 0.1, t1 }));
    s.add(tagp("\u0646\u0648\u06CC \u067E\u0693\u0627\u0648", { x: 190, y: y0 - 410, t0: tn + 0.45, cls: "b" }));
  }
  {
    const t0 = B("I1"), t1 = B("I6");
    const s = mkShot({ t0, t1, in: "tilt", out: "iris", push: 0.03, pre: 0.6 });
    SH.org = s;
    s.add(draw(
      "M1230 140 C 880 150, 560 340, 470 760 C 400 1100, 560 1280, 760 1420 C 900 1520, 1000 1640, 1240 1700",
      { x: 540, y: -1280 + 1600, w: 1080, h: 3200, t0: t0 - 0.45, dur: 0.95, ease: E.io, color: C.navy, width: 66, tip: false, dot: false, snd: "swoosh", erase: [t0 + 0.55, 0.55] }
    ));
    const tCard = t0 + 0.32;
    const tLead = WT("I1", "\u0645\u0634\u0631\u06CD");
    const tJ = WT("I3", "\u062C\u0644\u0627");
    const cardA = box(840, 480, `<div class="hdr">${icon(ICONS.shield(), 56)}<span>\u0645\u0642\u0627\u0648\u0645\u062A \u062C\u0628\u0647\u0647</span></div>
      <div class="nm n" style="position:absolute;left:40px;right:40px;top:150px;height:104px"><span class="av">${ICONS.person("#ffffff")}</span><span>\u0627\u062D\u0645\u062F \u0645\u0633\u0639\u0648\u062F</span><span style="flex:1"></span><span class="tagp l" style="height:56px;font-size:30px">\u0645\u0634\u0631</span></div>
      <div class="ghost" style="position:absolute;left:40px;right:40px;top:290px;height:104px;border-radius:18px;outline:3px dashed #b9c6dc;opacity:0"></div>`);
    const ghost = cardA.querySelector(".ghost");
    const row1 = cardA.querySelector(".nm");
    s.add(it(cardA, { x: 540, y: 1060, t0: tCard, in: "up", path: [[tJ + 0.15, { x: 540, y: 888, s: 0.82 }]], pd: 0.9, tick: (t) => {
      ghost.style.opacity = (0.9 * E.out(prog(t, tJ + 0.3, tJ + 0.8))).toFixed(3);
      row1.style.opacity = (0.35 + 0.65 * E.out(prog(t, tLead - 0.1, tLead + 0.4))).toFixed(3);
      row1.style.transform = `translateX(${(-30 * (1 - E.out(prog(t, tLead - 0.1, tLead + 0.4)))).toFixed(1)}px)`;
      row1.style.visibility = t >= t1 - 0.15 ? "hidden" : "";
    } }));
    const tI2 = WT("I2", "\u0639\u0628\u062F\u0627\u0644\u062D\u0641\u06CC\u0638");
    const row2 = h("div", "nm b", `<span class="av">${ICONS.person("#ffffff")}</span><span>\u0639\u0628\u062F\u0627\u0644\u062D\u0641\u06CC\u0638 \u0645\u0646\u0635\u0648\u0631</span><span style="flex:1"></span><span class="tagp" style="height:56px;font-size:30px;background:rgba(255,255,255,.2)">\u0645\u062E\u06A9\u069A \u063A\u0693\u06CC</span>`);
    css(row2, { width: "760px", height: "104px" });
    const tI4 = B("I4");
    s.add(it(row2, {
      x: 540,
      y: 1210,
      t0: B("I2") + 0.05,
      t1: tI4 + 0.12,
      dout: 0.15,
      in: "side",
      from: 140,
      float: 0,
      path: [[tJ - 0.1, { x: 540, y: 1196, s: 1.05 }], [tJ + 0.35, { x: 540, y: 1388, s: 1 }]],
      pd: 0.8
    }));
    s.add(pointer([1060, 1560], [960, 1236], { t0: tI2 + 0.1, t1: tJ - 0.2 }));
    s.add(draw("M540 1290 L540 1330", { ...FULL, t0: tJ + 0.4, dur: 0.3, dash: [10, 8], width: 6, color: C.mute, tip: false, dot: false, snd: false, t1: tI4 }));
    s.add(shape([[tI4, { x: 540, y: 1388, w: 760, h: 104, r: 18, o: 1, c: "#2a62e8" }], [tI4 + 0.05, { x: 540, y: 1340, w: 840, h: 330, r: 26, o: 1, c: "#fbfcff" }, 0.6], [tI4 + 0.75, { x: 540, y: 1340, w: 840, h: 330, r: 26, o: 0, c: "#fbfcff" }, 0.2]], { t1: tI4 + 1 }));
    cue("morph", tI4);
    const cardB = box(840, 330, `<div class="hdr b">${icon(ICONS.shield(), 56)}<span>\u0645\u0642\u0627\u0648\u0645\u062A \u0627\u0633\u0644\u0627\u0645\u064A \u062C\u0628\u0647\u0647</span></div>
      <div class="nm" style="position:absolute;left:40px;right:40px;top:170px;height:104px;box-shadow:none;background:#eef3fd"><span class="av">${ICONS.person(C.navy2)}</span><span>\u0639\u0628\u062F\u0627\u0644\u062D\u0641\u06CC\u0638 \u0645\u0646\u0635\u0648\u0631</span></div>`);
    const rowB = cardB.querySelector(".nm");
    s.add(it(cardB, { x: 540, y: 1340, t0: tI4 + 0.5, in: "fade", din: 0.3, snd: false, tick: (t) => {
      rowB.style.visibility = t >= t1 - 0.15 ? "hidden" : "";
    } }));
    s.add(tagp("\u0646\u0648\u06CC \u062C\u0631\u06CC\u0627\u0646", { x: 860, y: 1172, t0: WT("I5", "\u0646\u0648\u064A"), cls: "b" }));
    s.add(stamp("\u0627\u0639\u0644\u0627\u0646", { x: 286, y: 1424, t0: WT("I5", "\u0627\u0639\u0644\u0627\u0646") - 0.2, size: 76, rot: -9 }));
  }
  {
    const t0 = B("I6"), t1 = B("I7");
    const s = mkShot({ t0, t1, in: "iris", out: "light", push: 0.04 });
    SH.dark = s;
    const person = (name, c, txt) => box(390, 500, `<div style="position:absolute;left:50%;top:56px;width:220px;height:220px;margin-left:-110px;border-radius:50%;background:${c};overflow:hidden">
        <div style="position:absolute;left:35px;top:40px;width:150px;height:190px">${ICONS.person(txt)}</div></div>
      <div class="lbl md" style="position:absolute;left:0;right:0;top:330px;font-size:${name.length > 11 ? 40 : 46}px">${name}</div>
      <div style="position:absolute;left:50%;top:420px;width:120px;height:8px;margin-left:-60px;border-radius:4px;background:${c === C.pale ? C.navy : C.blue}"></div>`);
    const tc = WT("I6", "\u0698\u0648\u0631\u0648");
    s.add(it(person("\u0627\u062D\u0645\u062F \u0645\u0633\u0639\u0648\u062F", C.pale, C.navy2), { x: 300, y: 1070, t0: t0 + 0.6, in: "fade", din: 0.12, snd: false, float: 0, rk: [[0, -4]], path: [[tc + 0.35, { x: 262, y: 1070 }]], pd: 1.2 }));
    s.add(it(person("\u0639\u0628\u062F\u0627\u0644\u062D\u0641\u06CC\u0638 \u0645\u0646\u0635\u0648\u0631", "#c9d9ff", C.blue), { x: 780, y: 1070, t0: t0 + 0.6, in: "fade", din: 0.12, snd: false, float: 0, rk: [[0, 4]], path: [[tc + 0.35, { x: 818, y: 1070 }]], pd: 1.2 }));
    s.add(draw("M540 690 L516 784 L566 872 L508 968 L562 1066 L516 1168 L572 1276 L526 1372 L548 1480", { ...FULL, t0: tc, dur: 0.55, color: "#8fb3ff", width: 9, tip: false, dot: false, snd: "crack", ease: E.out, t1: t1 - 0.02, dout: 0.02 }));
    s.add(burst({ x: 540, y: 1070, t0: tc + 0.45, t1: tc + 2, n: 22 }));
    s.add(tagp("\u0627\u062E\u062A\u0644\u0627\u0641\u0627\u062A", { x: 540, y: 632, t0: tc + 0.1, cls: "b" }));
  }
  {
    const t0 = B("I7"), t1 = B("S1");
    const s = mkShot({ t0, t1, in: "light", out: "pan", push: 0.05 });
    SH.tree2 = s;
    const g = { ...FULL, t0: t0 + 0.02, dur: 0.01, snd: false, tip: false };
    s.add(draw("M540 1530 L540 1172", { ...g, color: C.mute, width: 10, dotColor: C.mute }));
    s.add(draw("M540 1172 C 540 1040, 300 1010, 292 806", { ...g, dash: [30, 18], width: 9, color: "#b6c2d8", dot: false }));
    s.add(draw("M600 1097 C 600 965, 840 935, 848 731", { ...g, dash: [30, 18], width: 9, color: "#b6c2d8", dot: false }));
    const tn = WT("I7", "\u0627\u0646\u0634\u0639\u0627\u0628") - 0.25;
    const tb_ = t0 + 0.55;
    s.add(draw("M540 1390 C 560 1300, 760 1290, 905 1120", { ...FULL, t0: tb_, dur: 0.01, dash: [30, 18], width: 12, dot: false, tip: false, snd: false }));
    s.add(diamond({ x: 540, y: 1390, d: 36, color: C.blue, t0: tb_, snd: false }));
    s.add(pulse({ x: 540, y: 1390, t0: tb_ + 0.05, t1 }));
    s.add(burst({ x: 905, y: 1120, t0: tb_ + 0.05, t1: tb_ + 1.6, n: 16 }));
    s.add(tagp("\u0628\u0644 \u0627\u0646\u0634\u0639\u0627\u0628", { x: 905, y: 1040, t0: Math.max(tb_ + 0.4, tn + 0.25), cls: "b" }));
  }
  {
    const t0 = B("S1"), t1 = B("S1.c");
    const s = mkShot({ t0, t1, in: "pan", out: "blur", push: 0.03 });
    SH.behind = s;
    const X = [852, 540, 228], Y = 1090;
    const fills = [
      [WT("S1.a", "\u0645\u0634\u0631\u062A\u0627\u0628\u0647"), IC.chair(), "\u0645\u0634\u0631\u062A\u0627\u0628\u0647"],
      [WT("S1.b", "\u0627\u0693\u06CC\u06A9\u0648"), IC.globe(), "\u0628\u0647\u0631\u0646\u06CD \u0627\u0693\u06CC\u06A9\u06D0"],
      [WT("S1.b", "\u062A\u06AB\u0644\u0627\u0631\u0648"), IC.doc(), "\u0633\u06CC\u0627\u0633\u064A \u062A\u06AB\u0644\u0627\u0631\u06D0"]
    ];
    X.forEach((x, i) => {
      const [tf, svg, name] = fills[i];
      const e = h("div", "");
      css(e, { width: "286px", height: "360px" });
      const ph = h("div", "", `<svg viewBox="0 0 100 120" width="110" height="132"><path d="M72 34 C72 12, 28 10, 28 34 C28 52, 50 54, 50 74 V80" stroke="#a9badb" stroke-width="13" fill="none" stroke-linecap="round" transform="translate(100 0) scale(-1 1)"/><circle cx="50" cy="104" r="8.5" fill="#a9badb"/></svg>`);
      css(ph, { position: "absolute", inset: "0", borderRadius: "24px", outline: "4px dashed #a9badb", outlineOffset: "-4px", display: "grid", placeItems: "center", background: "rgba(255,255,255,.35)" });
      const cd = h("div", "card", `<div style="position:absolute;left:58px;top:46px;width:170px;height:170px">${svg}</div><div class="lbl md" style="position:absolute;left:0;right:0;top:250px;font-size:${name.length > 9 ? 38 : 44}px">${name}</div>`);
      css(cd, { position: "absolute", inset: "0" });
      e.append(ph, cd);
      cue("flip", tf);
      s.add(it(e, { x, y: Y, t0: t0 + 0.35 + i * 0.12, t1: t1 - 0.1, dout: 0.05, in: "pop", float: 3, tick: (t) => {
        const f = prog(t, tf - 0.1, tf + 0.35);
        const ang = f < 0.5 ? f * 180 : (f - 1) * 180;
        ph.style.display = f < 0.5 ? "" : "none";
        cd.style.display = f < 0.5 ? "none" : "";
        e.style.transform = `perspective(1200px) rotateY(${ang.toFixed(1)}deg)`;
      } }));
    });
    const tn = WT("S1.b", "\u0646\u0627\u0646\u062F\u0631\u06CC\u0648");
    X.forEach((x, i) => s.add(draw(`M${x} 1272 C ${x} 1360, 540 1330, 540 1410`, { ...FULL, t0: tn - 0.1 + i * 0.08, dur: 0.6, dash: [16, 11], width: 7, color: C.blue, tip: false, dot: false, snd: i ? false : "draw" })));
    s.add(diamond({ x: 540, y: 1414, d: 36, color: C.navy, t0: tn + 0.4, snd: "pop" }));
    s.add(tagp("\u062F \u0646\u0627\u0646\u062F\u0631\u06CC\u0648 \u0628\u0631\u062E\u0647", { x: 540, y: 1492, t0: tn + 0.5, cls: "b" }));
  }
  {
    const t0 = B("S1.c"), t1 = B("S1.d");
    const s = mkShot({ t0, t1, in: "cut", out: "zoom", focusOut: [540, 1180], push: 0.03 });
    SH.paper = s;
    const lines = [0, 1, 2, 3, 4, 5].map((i) => `<div class="ph${i === 3 ? " b" : ""}" style="position:absolute;right:60px;top:${300 + i * 62}px;width:${[520, 470, 540, 430, 500, 300][i]}px;transform-origin:100% 50%"></div>`).join("");
    const pp = box(680, 800, `<div style="position:absolute;right:60px;top:64px;display:flex;align-items:center;gap:16px;font:950 60px Quds;color:${C.blue}"><i style="width:20px;height:20px;background:${C.ink};transform:rotate(45deg);display:block"></i>\u0647\u0646\u062F\u0648\u06A9\u0634\u200C\u063A\u0696</div>
      <div style="position:absolute;right:60px;top:170px;width:560px;height:3px;background:#e1e7f2"></div>${lines}
      <div class="tagp b" style="position:absolute;left:60px;bottom:60px">\u0645\u0639\u0644\u0648\u0645\u0627\u062A</div>`, "paper");
    const ph = [...pp.querySelectorAll(".ph")];
    s.add(it(pp, { x: 540, y: 1080, t0: t0 + 0.48, in: "fade", din: 0.12, snd: false, float: 0, rk: [[0, -3]], tick: (t) => {
      ph.forEach((p, i) => {
        p.style.transform = `scaleX(${E.out(prog(t, t0 + 0.75 + i * 0.12, t0 + 1.25 + i * 0.12)).toFixed(3)})`;
      });
    } }));
    s.add(pointer([120, 1560], [300, 1300], { t0: WT("S1.c", "\u0645\u0639\u0644\u0648\u0645\u0627\u062A\u0648"), t1 }));
  }
  {
    const t0 = B("S1.d"), t1 = B("S1.g");
    const s = mkShot({ t0, t1, in: "zoom", focusIn: [540, 1180], out: "blur", push: 0.04 });
    SH.nodes = s;
    const node = (svg, name, o) => {
      const e = h("div", "", `<div class="node">${svg}</div><div class="nodel" style="margin-top:22px">${name}</div>`);
      css(e, { display: "flex", flexDirection: "column", alignItems: "center" });
      return it(e, { in: "pop", float: 5, ...o });
    };
    s.add(node(IC.person(C.navy2), "\u0627\u062D\u0645\u062F \u0645\u0633\u0639\u0648\u062F", { x: 540, y: 850, t0: t0 + 0.35, t1: t1 - 0.1, dout: 0.05, float: 0 }));
    const tI = WT("S1.d", "\u0627\u06CC\u0631\u0627\u0646"), tX = WT("S1.d", "\u062E\u0631\u0627\u0628\u06D0\u062F\u0644");
    s.add(link([606, 1040], [790, 1215], { t0: tI + 0.15, dur: 0.5, brk: tX + 0.1, width: 10 }));
    s.add(node(IC.globe(), "\u0627\u06CC\u0631\u0627\u0646", { x: 846, y: 1330, t0: tI, t1: t1 - 0.1, dout: 0.05, float: 0 }));
    const xm = h("div", "x", '<svg viewBox="0 0 24 24" fill="none" stroke="#2a62e8" stroke-width="3" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>');
    s.add(it(xm, { x: 698, y: 1128, t0: tX + 0.25, in: "pop", snd: false }));
    s.add(burst({ x: 698, y: 1128, t0: tX + 0.12, t1: tX + 1.6, n: 16 }));
    const tP = WT("S1.e", "\u067E\u0627\u06A9\u0633\u062A\u0627\u0646");
    s.add(node(IC.globe(), "\u067E\u0627\u06A9\u0633\u062A\u0627\u0646", { x: 234, y: 1330, t0: tP - 0.1 }));
    s.add(link([474, 1040], [290, 1215], { t0: tP + 0.15, dur: 0.5, dash: [18, 12], width: 10, color: C.blue }));
    const sw = box(100, 100, `<div style="width:62px;height:62px">${IC.swap()}</div>`, "x");
    css(sw, { width: "100px", height: "100px", borderRadius: "50%" });
    const tD = WT("S1.e", "\u0627\u062E\u062A\u0644\u0627\u0641\u0627\u062A");
    s.add(it(sw, { x: 382, y: 1128, t0: tD - 0.1, in: "pop", tick: (t, el) => {
      el.style.transform = `rotate(${(8 * Math.sin((t - tD) * 4)).toFixed(2)}deg)`;
    } }));
    s.add(pulse({ x: 382, y: 1128, t0: tD, t1, per: 1.2 }));
    const tF = WT("S1.f", "\u0628\u062D\u0631\u0627\u0646\u064A");
    const bd = h("div", "badge", `<span style="width:70px;height:70px;padding:0">${IC.warn()}</span>`);
    s.add(it(bd, { x: 540, y: 1250, t0: tF - 0.1, in: "pop", snd: "alert", float: 3 }));
    s.add(pulse({ x: 540, y: 1250, t0: tF, t1, color: C.navy, r0: 1, r1: 2.4 }));
    s.add(lbl("\u0628\u062D\u0631\u0627\u0646\u064A \u0648\u0636\u0639\u06CC\u062A", { x: 540, y: 1430, t0: tF + 0.2, cls: "md" }));
  }
  {
    const t0 = B("S1.g"), t1 = B("S1.i");
    const s = mkShot({ t0, t1, in: "blur", out: "blur", push: 0.03 });
    SH.money = s;
    const tH = B("S1.h");
    const docs = h("div", "");
    css(docs, { width: "360px", height: "330px" });
    [-12, 4, 14].forEach((r, i) => {
      const d = h("div", "paper", [0, 1, 2, 3].map((k) => `<div class="ph${k === 1 ? " b" : ""}" style="position:absolute;right:26px;top:${60 + k * 42}px;width:${[150, 120, 160, 100][k]}px;height:14px"></div>`).join(""));
      css(d, { position: "absolute", width: "210px", height: "270px", left: 60 + i * 34 + "px", top: 20 + i * 8 + "px", transform: `rotate(${r}deg)` });
      docs.appendChild(d);
    });
    s.add(it(docs, {
      x: 760,
      y: 980,
      t0: t0 + 0.2,
      in: "down",
      snd: "paper",
      float: 0,
      path: [[tH, { x: 800, y: 760, s: 0.72 }]],
      pd: 0.8,
      tick: (t) => {
        docs.lastChild.style.visibility = t >= t1 - 0.15 ? "hidden" : "";
      }
    }));
    s.add(lbl("\u0631\u0627\u067E\u0648\u0631\u0648\u0646\u0647", { x: 760, y: 1190, t0: t0 + 0.5, cls: "md", path: [[tH, { x: 800, y: 905, s: 0.85 }]], pd: 0.8 }));
    const pair = h("div", "", `<div class="node" style="position:absolute;right:0;top:0;width:150px;height:150px;box-shadow:0 14px 30px rgba(13,31,79,.16), inset 0 0 0 6px #dfe8fb"><div style="width:80px;height:80px">${IC.person(C.navy2)}</div></div>
      <div class="node" style="position:absolute;left:0;top:0;width:150px;height:150px;box-shadow:0 14px 30px rgba(13,31,79,.16), inset 0 0 0 6px #dfe8fb"><div style="width:84px;height:84px">${IC.globe()}</div></div>
      <div style="position:absolute;left:160px;top:71px;width:40px;height:9px;border-radius:5px;background:${C.ink};transform:rotate(-8deg)"></div>
      <div style="position:absolute;right:160px;top:71px;width:40px;height:9px;border-radius:5px;background:${C.ink};transform:rotate(8deg)"></div>
      <div class="lbl sm" style="position:absolute;left:0;width:150px;top:166px">\u0627\u06CC\u0631\u0627\u0646</div><div class="lbl sm" style="position:absolute;right:0;width:150px;top:166px">\u0627\u062D\u0645\u062F \u0645\u0633\u0639\u0648\u062F</div>`);
    css(pair, { width: "420px", height: "220px" });
    s.add(it(pair, { x: 290, y: 990, t0: t0 + 0.5, in: "fade", din: 0.12, snd: false, float: 0, path: [[tH, { x: 270, y: 760, s: 0.78 }]], pd: 0.8 }));
    const tS = WT("S1.h", "\u0633\u062A\u0648\u0646\u0632\u0648");
    s.add(tower({
      x: 540,
      y: 1540,
      t0: tH + 0.25,
      stagger: 0.17,
      bh: 92,
      topple: tS,
      blocks: [{ w: 420 }, { w: 380 }, { w: 400, fall: 0, delay: 0 }, { w: 350, fall: -1, delay: 0.08 }, { w: 330, fall: 1, delay: 0 }]
    }));
    s.add(tagp("\u0645\u0627\u0644\u064A \u0645\u0644\u0627\u062A\u0693", { x: 540, y: 1030, t0: WT("S1.h", "\u0645\u0627\u0644\u064A"), cls: "b", path: [[tS + 0.2, { x: 540, y: 1196 }]], pd: 0.8 }));
    s.add(burst({ x: 540, y: 1150, t0: tS + 0.15, t1: tS + 1.8, n: 20 }));
    s.add(lbl("\u0644\u0647 \u0633\u062A\u0648\u0646\u0632\u0648 \u0633\u0631\u0647 \u0645\u062E", { x: 205, y: 1330, t0: tS + 0.5, cls: "sm" }));
  }
  {
    const t0 = B("S1.i"), t1 = B("S2");
    const s = mkShot({ t0, t1, in: "cut", out: "blur", push: 0.03 });
    SH.shura = s;
    const cd = box(880, 820, `<div class="hdr b">${icon(ICONS.shield(), 56)}<span>\u0645\u0642\u0627\u0648\u0645\u062A \u0627\u0633\u0644\u0627\u0645\u064A \u062C\u0628\u0647\u0647</span></div>
      <div class="nm n" style="position:absolute;left:44px;right:44px;top:148px;height:104px"><span class="av">${ICONS.person("#ffffff")}</span><span>\u0639\u0628\u062F\u0627\u0644\u062D\u0641\u06CC\u0638 \u0645\u0646\u0635\u0648\u0631</span></div>
      <div style="position:absolute;right:44px;top:288px;display:flex;align-items:center;gap:14px;font:900 46px Quds;color:${C.ink}"><i style="width:16px;height:16px;background:${C.blue};transform:rotate(45deg);display:block"></i>\u0634\u0648\u0631\u0627</div>
      <div style="position:absolute;left:44px;right:190px;top:318px;height:3px;background:#dfe6f2"></div>`);
    const leadRow = cd.querySelector(".nm");
    s.add(it(cd, { x: 540, y: 1070, t0: t0 + 0.52, in: "fade", din: 0.12, snd: false, float: 0, tick: (t) => {
      leadRow.style.visibility = t >= t1 - 0.05 ? "hidden" : "";
    } }));
    const names = [["S1.j", "\u063A\u0644\u0627\u0645", "\u063A\u0644\u0627\u0645\u200C\u0627\u0644\u062F\u06CC\u0646 \u06A9\u0644\u0627\u0646\u062A\u0631\u064A"], ["S1.k", "\u0642\u0648\u0645\u0627\u0646\u062F\u0627\u0646", "\u0642\u0648\u0645\u0627\u0646\u062F\u0627\u0646 \u0645\u062D\u0645\u062F \u0646\u0628\u064A \u0628\u06CC\u0627\u0646"], ["S1.l", "\u062C\u0646\u0631\u0627\u0644", "\u062C\u0646\u0631\u0627\u0644 \u0627\u062D\u0645\u062F \u062E\u0627\u0646 \u063A\u0648\u0631\u064A"]];
    names.forEach(([id, w, name], i) => {
      const tt = WT(id, w);
      const y = 1080 + i * 122;
      const r = h("div", "", `<span>${name}</span>`);
      css(r, { width: "600px", height: "100px", display: "flex", alignItems: "center", font: "800 44px Quds", color: C.ink, whiteSpace: "nowrap" });
      s.add(it(r, { x: 556, y, t0: tt - 0.12, in: "side", from: 90, float: 2, snd: false }));
      s.add(check({ x: 920, y, t0: tt - 0.2, tick: tt + 0.15, float: 2 }));
      s.add(draw(`M860 ${y + 56} L180 ${y + 56}`, { ...FULL, t0: tt, dur: 0.5, width: 3, color: "#dfe6f2", tip: false, dot: false, snd: false }));
    });
    s.add(stamp("\u062A\u0634 \u067E\u0647 \u0646\u0648\u0645", { x: 300, y: 1240, t0: WT("S1.m", "\u0646\u0648\u0645") - 0.2, size: 66, rot: -10 }));
  }
  {
    const t0 = B("S2"), t1 = B("S3");
    const s = mkShot({ t0, t1, in: "pillars", out: "tilt", push: 0.02 });
    SH.bio = s;
    s.add(pillars({ t0: t0 - 0.02, cols: [[78, 108], [1002, 108]], h: 980, base: 1562, stagger: 0.08 }));
    const LX = 862;
    const av = h("div", "node", `<div style="width:84px;height:100px;margin-top:20px">${IC.person(C.navy2)}</div>`);
    css(av, { width: "150px", height: "150px", overflow: "hidden" });
    s.add(it(av, { x: LX, y: 690, t0: t0 + 0.55, t1: t1 - 0.1, dout: 0.05, in: "fade", din: 0.12, snd: false, float: 0 }));
    s.add(lbl("\u0639\u0628\u062F\u0627\u0644\u062D\u0641\u06CC\u0638 \u0645\u0646\u0635\u0648\u0631", { x: 560, y: 690, t0: t0 + 0.65, cls: "md" }));
    const Ys = [920, 1150, 1380];
    const segs = [[765, Ys[0]], [Ys[0], Ys[1]], [Ys[1], Ys[2]]];
    const items = [
      ["S2.a", "\u0627\u062D\u0645\u062F", IC.people(), "\u062F \u0627\u062D\u0645\u062F \u0634\u0627\u0647 \u0645\u0633\u0639\u0648\u062F", "\u0646\u0696\u062F\u06D0 \u0645\u0644\u06AB\u0631\u06CC"],
      ["S2.b", "\u0628\u0646\u0633\u067C", IC.build(), "\u062F \u0645\u0633\u0639\u0648\u062F \u0628\u0646\u0633\u067C \u0645\u0634\u0631\u064A", "\u062F \u0627\u0648\u0696\u062F\u06D0 \u0645\u0648\u062F\u06D0 \u0644\u067E\u0627\u0631\u0647"],
      ["S2.c", "\u062F\u0641\u062A\u0631\u0648\u0646\u0648", IC.office(), "\u062F \u0627\u06CC\u0631\u0627\u0646 \u0645\u06D0\u0634\u062A\u0648 \u062F\u0641\u062A\u0631\u0648\u0646\u0648", "\u0641\u0639\u0627\u0644 \u063A\u0693\u06CC"]
    ];
    items.forEach(([id, w, svg, l1, l2], i) => {
      const tt = B(id) + 0.1, tw = WT(id, w);
      s.add(draw(`M${LX} ${segs[i][0]} L${LX} ${segs[i][1]}`, { ...FULL, t0: tt, dur: 0.55, dash: [18, 12], width: 8, dot: false, snd: "draw" }));
      s.add(diamond({ x: LX, y: Ys[i], d: 30, color: C.blue, t0: tt + 0.5, snd: false }));
      s.add(draw(`M${LX - 30} ${Ys[i]} L770 ${Ys[i]}`, { ...FULL, t0: tw - 0.05, dur: 0.25, width: 5, color: C.blue, tip: false, dot: false, snd: false }));
      const c = box(590, 176, `<div style="position:absolute;right:30px;top:33px;width:110px;height:110px">${svg}</div>
        <div style="position:absolute;right:166px;top:30px;font:900 40px/1.25 Quds;color:${C.ink};white-space:nowrap">${l1}</div>
        <div style="position:absolute;right:166px;top:92px;font:800 34px/1.25 Quds;color:${C.blue};white-space:nowrap">${l2}</div>`);
      s.add(it(c, { x: 470, y: Ys[i], t0: tw, in: "side", from: -120, float: 3, snd: "card", path: [[B("S2.d") + 0.2, { x: 470, y: Ys[i], o: 0.7 }]], pd: 0.6 }));
    });
    const tD = B("S2.d") + 0.1;
    s.add(draw(`M${LX} ${Ys[2]} L${LX} 1470 C ${LX} 1510, 800 1530, 740 1540`, { ...FULL, t0: tD, dur: 0.6, dash: [18, 12], width: 8, dot: false }));
    s.add(burst({ x: 750, y: 1535, t0: tD + 0.6, t1: tD + 2, n: 14 }));
    s.add(stamp("\u069A\u06A9\u0627\u0631\u0647 \u0628\u06D0\u0644\u06AB\u0647", { x: 470, y: 1150, t0: WT("S2.d", "\u069A\u06A9\u0627\u0631\u0647") - 0.2, size: 74, rot: -8 }));
  }
  {
    const t0 = B("S3"), t1 = B("S3.a");
    const s = mkShot({ t0, t1, in: "tilt", out: "blur", push: 0.04, pre: 0.6 });
    SH.face = s;
    s.add(draw(
      "M-160 120 C 260 160, 720 420, 640 820 C 580 1100, 380 1300, 520 1560 C 600 1700, 820 1800, 1240 1760",
      { x: 540, y: -1280 + 1600, w: 1080, h: 3200, t0: t0 - 0.45, dur: 0.95, color: C.navy, width: 66, tip: false, dot: false, snd: "swoosh", erase: [t0 + 0.55, 0.55] }
    ));
    const c = box(660, 760, `<div style="position:absolute;left:50%;top:210px;width:300px;height:300px;margin-left:-150px;border-radius:50%;background:${C.pale};overflow:hidden;box-shadow:0 0 0 10px #fff, 0 0 0 16px ${C.blue}">
      <div style="position:absolute;left:58px;top:58px;width:184px;height:245px">${IC.person(C.navy2)}</div></div>
      <div class="lbl md" style="position:absolute;left:0;right:0;top:580px;font-size:54px">\u067E\u062E\u0648\u0627\u0646\u06CD \u0685\u06D0\u0631\u0647</div>`);
    s.add(it(c, { x: 540, y: 1100, t0: t0 + 0.6, t1: t1 - 0.05, dout: 0.05, in: "fade", din: 0.15, snd: false, float: 0 }));
    const faces = ["#2a62e8", "#0d1f4f", "#5b8cff"].map((bg) => `<div style="height:100px;display:flex;align-items:center;justify-content:center;gap:16px;background:${bg};color:#fff;font:900 46px Quds;border-radius:18px">\u0646\u0648\u06D0 \u062C\u0628\u0647\u0647</div>`);
    s.add(flip(faces, { x: 540, y: 812, t0: t0 + 0.75, t1: t1 - 0.05, dout: 0.1, w: 500, hh: 100, keys: [t0 + 1.35, t0 + 2.2], in: "pop", float: 0 }));
  }
  {
    const t0 = B("S3.a"), t1 = B("S3.c");
    const s = mkShot({ t0, t1, in: "blur", out: "blur", push: 0.035 });
    SH.years = s;
    const tP = WT("S3.a", "\u067E\u0646\u0681\u0648");
    const XS = [880, 710, 540, 370, 200], Y = 1240;
    s.add(draw("M990 1352 L90 1352", { ...FULL, t0: t0 + 0.3, dur: 1.2, dash: [20, 13], width: 7, color: C.ink, dotR: 12, tipColor: C.blue }));
    const fallAt = [tP, tP + 0.14, null, tP + 0.28, tP + 0.42];
    XS.forEach((x, i) => {
      const e = box(150, 150, IC.cal(), "");
      const tf = fallAt[i], mid = i >= 1 && i <= 3;
      s.add(it(e, { x, y: Y, t0: tf ?? t0 + 0.5, t1: mid ? t1 - 0.1 : void 0, dout: 0.05, in: "fade", din: tf ? 0.01 : 0.1, snd: tf ? "box" : false, float: 0, tick: (t, el) => {
        if (tf == null) return;
        const T = t - tf;
        const y = T < 0.32 ? -520 * (1 - E.in(clamp(T / 0.32))) : -Math.abs(Math.sin((T - 0.32) * 15)) * 22 * Math.exp(-(T - 0.32) * 8);
        el.style.opacity = clamp(T / 0.1).toFixed(3);
        el.style.transform = `translateY(${y.toFixed(1)}px) rotate(${(T < 0.32 ? (i % 2 ? 9 : -9) * (1 - T / 0.32) : 0).toFixed(1)}deg)`;
      } }));
    });
    s.add(lbl("\u062A\u06D0\u0631 \u067E\u0646\u0681\u0647 \u06A9\u0627\u0644\u0647", { x: 540, y: 1440, t0: tP + 0.7, cls: "md" }));
    XS.forEach((x, i) => {
      const tm = B("S3.b") + 0.3 + i * 0.42;
      const m = box(112, 112, `<div style="width:70px;height:60px">${IC.mega()}</div>`, "x");
      css(m, { width: "112px", height: "112px", borderRadius: "50%" });
      s.add(it(m, { x, y: 1062, t0: tm, in: "pop", snd: i % 2 ? false : "pop", float: 6 }));
      s.add(pulse({ x, y: 1062, t0: tm + 0.1, t1, per: 1.8, r0: 0.9, r1: 1.8, bw: 3 }));
    });
    s.add(tagp("\u0633\u06CC\u0627\u0633\u064A \u062C\u0648\u0693\u069A\u062A\u0648\u0646\u0647", { x: 730, y: 800, t0: WT("S3.b", "\u0633\u06CC\u0627\u0633\u064A"), cls: "b" }));
    s.add(tagp("\u067E\u0648\u0681\u064A \u062C\u0648\u0693\u069A\u062A\u0648\u0646\u0647", { x: 330, y: 800, t0: WT("S3.b", "\u067E\u0648\u0681\u064A"), cls: "" }));
    s.add(lbl("\u06AB\u06BC \u0627\u0639\u0644\u0627\u0646\u0648\u0646\u0647", { x: 540, y: 922, t0: WT("S3.b", "\u06AB\u06BC"), cls: "md" }));
  }
  {
    const t0 = B("S3.c"), t1 = B("S3.e");
    const s = mkShot({ t0, t1, in: "cut", out: "blur", push: 0.035 });
    SH.names = s;
    const XS = [870, 540, 210], Y = 1080;
    const tF = WT("S3.d", "\u0645\u0634\u0631\u064A"), tC = WT("S3.d", "\u0685\u06D0\u0631\u06D0");
    const keys = (i) => Array.from({ length: 7 }, (_, k) => t0 + 1.2 + i * 0.25 + k * 1.45).filter((x) => x < t1);
    XS.forEach((x, i) => {
      s.add(it(box(300, 540, ""), { x, y: Y, t0: t0 + 0.52, in: "fade", din: 0.12, snd: false, float: 0 }));
      const nf = ["#2a62e8", "#0d1f4f", "#5b8cff", "#13296b"].map((bg) => `<div style="height:84px;display:flex;align-items:center;justify-content:center;background:${bg};color:#fff;font:900 40px Quds;border-radius:14px">\u0646\u0648\u0645</div>`);
      const sf = ["#dfe8fb", "#c9d9ff", "#eef3fd", "#b9c6dc"].map((bg) => `<div style="height:84px;display:flex;align-items:center;justify-content:center;background:${bg};color:${C.navy};font:900 40px Quds;border-radius:14px">\u0634\u0639\u0627\u0631</div>`);
      s.add(flip(nf, { x, y: Y - 180, t0: t0 + 0.7 + i * 0.1, w: 240, hh: 84, keys: keys(i), in: "pop", float: 0 }));
      s.add(flip(sf, { x, y: Y + 180, t0: t0 + 0.8 + i * 0.1, w: 240, hh: 84, keys: keys(i).map((k) => k + 0.6), in: "pop", float: 0 }));
      const av = h("div", "", `<div style="position:absolute;left:28px;top:26px;width:104px;height:140px">${IC.person(C.navy2)}</div>`);
      css(av, { width: "160px", height: "160px", borderRadius: "50%", background: C.pale, overflow: "hidden", boxShadow: `0 0 0 6px #fff, 0 0 0 10px ${C.blue}` });
      s.add(it(av, { x, y: Y, t0: tF + i * 0.12, t1: t1 - 0.1, dout: 0.05, in: "pop", float: 0, snd: i ? false : "pop" }));
    });
    s.add(draw("M790 1080 L620 1080 M460 1080 L290 1080", { ...FULL, t0: tC, dur: 0.5, dash: [12, 9], width: 6, color: C.blue, tip: false, dot: false }));
    s.add(tagp("\u0647\u0645\u0627\u063A\u0647 \u067E\u062E\u0648\u0627\u0646\u06CD \u0685\u06D0\u0631\u06D0", { x: 540, y: 1430, t0: tC + 0.2, cls: "b" }));
  }
  {
    const t0 = B("S3.e"), t1 = B("S3.f");
    const s = mkShot({ t0, t1, in: "cut", out: "blur", push: 0.04 });
    SH.tug = s;
    const C0 = [540, 1090];
    const core = box(340, 340, `<div style="position:absolute;left:44px;top:40px;width:170px;height:200px">${IC.chair()}</div><div style="position:absolute;right:30px;bottom:40px;width:130px;height:120px">${IC.coins()}</div>`, "card");
    css(core, { borderRadius: "50%" });
    const tW = WT("S3.e", "\u0648\u0627\u06A9");
    s.add(it(core, { x: C0[0], y: C0[1], t0: t0 + 0.3, t1: t1 - 0.1, dout: 0.05, in: "pop", float: 0, tick: (t, el) => {
      el.style.transform = `translate(${(t > tW ? 5 * Math.sin(t * 23) * Math.exp(-((t - tW) % 1.5) * 2) : 0).toFixed(1)}px, 0)`;
    } }));
    s.add(tagp("\u0648\u0627\u06A9 \u0627\u0648 \u0645\u0627\u0644\u064A \u0627\u0645\u06A9\u0627\u0646\u0627\u062A", { x: 540, y: 850, t0: tW, cls: "b" }));
    const P = [[170, 1010], [910, 1010], [540, 1480]];
    P.forEach(([x, y], i) => {
      const tp = t0 + 0.5 + i * 0.15;
      const e = box(160, 185, IC.person(i === 1 ? C.blue : C.navy2), "");
      s.add(it(e, { x, y, t0: Math.max(t0 + 0.55, tp), in: "fade", din: 0.15, snd: false, float: 0 }));
      const dx = x - C0[0], dy = y - C0[1], L = Math.hypot(dx, dy);
      const ax = C0[0] + dx / L * 190, ay = C0[1] + dy / L * 190, bx = x - dx / L * 115, by = y - dy / L * 115;
      s.add(draw(`M${ax.toFixed(0)} ${ay.toFixed(0)} L${bx.toFixed(0)} ${by.toFixed(0)}`, {
        ...FULL,
        t0: tW - 0.2 + i * 0.12,
        dur: 0.4,
        width: 7,
        color: C.ink,
        dot: false,
        tipColor: C.blue,
        snd: i ? false : "draw",
        float: 0,
        tick: (t, el) => {
          el.style.transform = `translate(${(dx / L * 6 * Math.sin(t * 9 + i)).toFixed(1)}px, ${(dy / L * 6 * Math.sin(t * 9 + i)).toFixed(1)}px)`;
        }
      }));
    });
    const tg = WT("S3.e", "\u062A\u06AB\u0644\u0627\u0631\u06D0");
    const br = box(120, 120, `<div style="width:76px;height:76px">${IC.brokenLoop()}</div>`, "x");
    css(br, { width: "120px", height: "120px", borderRadius: "50%" });
    s.add(it(br, { x: 860, y: 1330, t0: tg, in: "pop" }));
    s.add(lbl("\u06AB\u0689\u0647 \u062A\u06AB\u0644\u0627\u0631\u0647 \u0646\u0634\u062A\u0647", { x: 860, y: 1440, t0: tg + 0.15, cls: "sm" }));
  }
  {
    const t0 = B("S3.f"), t1 = B("S4");
    const s = mkShot({ t0, t1, in: "cut", out: "pan", push: 0.04 });
    SH.split = s;
    const tv = WT("S3.f", "\u0648\u06D0\u0634\u0644");
    s.add(fracture({
      x: 540,
      y: 1080,
      t0: t0 + 0.5,
      in: "fade",
      din: 0.1,
      snd: false,
      w: 640,
      h: 330,
      cls: "blk",
      crackAt: WT("S3.f", "\u0628\u0631\u062E\u0648") - 0.1,
      splitAt: tv,
      spread: 6,
      html: `<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;gap:30px;font:950 110px Quds;color:#fff"><div style="width:130px;height:110px">${IC.people()}</div>\u0689\u0644\u0647</div>`,
      crack: "M330 0 L300 90 L360 170 L310 250 L340 330 M0 150 L120 170 L210 140 L310 170 M340 175 L460 200 L560 160 L640 190",
      pieces: [[[0, 0], [51, 0], [47, 27], [48, 51], [33, 51], [19, 42], [0, 45]], [[51, 0], [100, 0], [100, 58], [87, 48], [72, 61], [53, 53], [56, 51], [47, 27]], [[0, 45], [19, 42], [33, 51], [48, 51], [56, 51], [48, 76], [53, 100], [0, 100]], [[56, 51], [53, 53], [72, 61], [87, 48], [100, 58], [100, 100], [53, 100], [48, 76]]]
    }));
    s.add(burst({ x: 540, y: 1080, t0: tv + 0.05, t1: tv + 1.8, n: 24 }));
  }
  {
    const t0 = B("S4"), t1 = B("S4.b");
    const s = mkShot({ t0, t1, in: "pan", out: "blur", push: 0.02 });
    SH.list = s;
    const tA = B("S4.a");
    s.add(draw("M650 900 C 650 760, 430 740, 420 880 C 410 990, 540 1010, 540 1120 L540 1190", { ...FULL, t0: t0 + 0.3, dur: 0.9, width: 30, color: C.ink, tipColor: C.blue, tipSize: 34, dotR: 0, t1: tA, dout: 0.3 }));
    s.add(diamond({ x: 540, y: 1290, d: 46, color: C.blue, t0: t0 + 1.15, t1: tA, snd: false, in: "fade", din: 0.06 }));
    s.add(pulse({ x: 540, y: 1050, t0: t0 + 1.2, t1: tA, per: 1.6, r0: 2, r1: 4, color: C.blue }));
    const rows = [
      ["S4.1", IC.chair(), "\u062F \u0645\u0634\u0631\u062A\u0627\u0628\u0647 \u0627\u0648 \u0648\u0627\u06A9 \u067E\u0631 \u0633\u0631 \u0633\u06CC\u0627\u0644\u064A"],
      ["S4.2", IC.coins(), "\u0645\u0627\u0644\u064A \u0627\u0645\u06A9\u0627\u0646\u0627\u062A \u0627\u0648 \u0628\u0647\u0631\u0646\u06CD \u0645\u0631\u0633\u062A\u06D0"],
      ["S4.3", IC.strings(), "\u0634\u062E\u0635\u064A \u06AB\u067C\u06D0 \u0627\u0648 \u0633\u06CC\u0627\u0633\u064A \u0646\u0641\u0648\u0630"],
      ["S4.4", IC.globe(), "\u0644\u0647 \u0628\u0647\u0631\u0646\u06CC\u0648 \u0647\u06D0\u0648\u0627\u062F\u0648\u0646\u0648 \u0633\u0631\u0647 \u0627\u0693\u06CC\u06A9\u06D0"],
      ["S4.5", IC.brokenLoop(), "\u06AB\u0689\u0647 \u062A\u06AB\u0644\u0627\u0631\u0647 \u0627\u0648 \u0645\u062A\u0642\u0627\u0628\u0644 \u0628\u0627\u0648\u0631"]
    ];
    const PY = 1110, top = PY - 430, RH = 150;
    const pp = box(920, 860, `<div class="hlrow" style="position:absolute;left:14px;right:14px;height:${RH - 16}px;border-radius:16px;background:linear-gradient(270deg,#dfe8fb,rgba(223,232,251,0));opacity:0"></div>` + rows.map((r, i) => `<div style="position:absolute;left:40px;right:40px;top:${42 + i * RH + RH}px;height:2px;background:${i < 4 ? "#e3e9f4" : "transparent"}"></div>`).join(""), "paper");
    const hl = pp.querySelector(".hlrow");
    const ts = rows.map(([id]) => B(id));
    s.add(it(pp, {
      x: 40,
      y: 300,
      s: 1.25,
      t0: tA - 0.1,
      t1: t1 - 0.1,
      dout: 0.05,
      in: "fade",
      din: 0.05,
      snd: "paper",
      float: 0,
      rk: [[0, -14], [tA, -1.5]],
      path: [[tA - 0.1, { x: 540, y: PY, s: 1 }, 0.6]],
      tick: (t) => {
        let yk = -1;
        ts.forEach((tt, i) => {
          if (t >= tt) yk = yk < 0 ? i : lerp(yk, i, E.io(prog(t, tt, tt + 0.45)));
        });
        hl.style.opacity = yk < 0 ? "0" : "1";
        hl.style.top = (42 + 8 + Math.max(0, yk) * RH).toFixed(1) + "px";
      }
    }));
    rows.forEach(([id, svg, text], i) => {
      const y = top + 42 + i * RH + RH / 2 - 10;
      const tt = B(id);
      const ph = h("div", "", `<div class="ph" style="width:${[460, 420, 380, 440, 400][i]}px"></div>`);
      s.add(it(ph, { x: 520, y, t0: tA + 0.4 + i * 0.1, t1: tt - 0.05, dout: 0.25, in: "fade", float: 0, snd: false, rk: [[0, -1.5]] }));
      s.add(check({ x: 920, y, t0: tA + 0.35 + i * 0.1, t1: t1 - 0.1, dout: 0.08, tick: tt + 0.55, float: 0 }));
      const ic = box(80, 80, svg, "");
      s.add(it(ic, { x: 810, y, t0: tt + 0.05, t1: t1 - 0.1, dout: 0.08, in: "pop", float: 0, snd: false }));
      const tx = h("div", "", text);
      css(tx, { font: "800 40px Quds", color: C.ink, whiteSpace: "nowrap", width: "600px", textAlign: "right" });
      s.add(it(tx, { x: 430, y, t0: tt, t1: t1 - 0.1, dout: 0.08, in: "side", from: 70, float: 0, snd: false }));
    });
  }
  {
    const t0 = B("S4.b"), t1 = B("S5");
    const s = mkShot({ t0, t1, in: "cut", out: "tilt", push: 0.03 });
    SH.unity = s;
    const tZ = WT("S4.b", "\u0681\u0627\u06CC"), tK = WT("S4.c", "\u06A9\u0648\u0686\u0646\u064A");
    s.add(fracture({
      x: 540,
      y: 1e3,
      t0: t0 + 0.5,
      in: "fade",
      din: 0.1,
      snd: false,
      w: 760,
      h: 320,
      cls: "blk",
      crackAt: tZ + 0.35,
      splitAt: tK,
      spread: 7,
      html: `<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;gap:34px;font:950 84px Quds;color:#fff"><div style="width:110px;height:130px">${IC.shield()}</div>\u0648\u0627\u062D\u062F\u0647 \u062C\u0628\u0647\u0647</div>`,
      crack: "M250 0 L280 110 L230 200 L260 320 M520 0 L490 120 L540 210 L500 320 M0 160 L250 160 M260 170 L500 175 M510 165 L760 150",
      pieces: [[[0, 0], [33, 0], [37, 34], [30, 50], [0, 50]], [[33, 0], [68, 0], [64, 37], [71, 54], [34, 53], [30, 50], [37, 34]], [[68, 0], [100, 0], [100, 47], [71, 54], [64, 37]], [[0, 50], [30, 50], [34, 53], [30, 62], [34, 100], [0, 100]], [[34, 53], [71, 54], [66, 100], [34, 100], [30, 62]], [[71, 54], [100, 47], [100, 100], [66, 100]]]
    }));
    s.add(draw("M110 1090 L970 900", { ...FULL, t0: tZ, dur: 0.4, width: 12, color: C.blue, tip: false, dot: false, snd: "strike", t1: tK, dout: 0.3 }));
    const ends = [[150, 1470], [340, 1520], [540, 1540], [740, 1520], [930, 1470]];
    ends.forEach(([x, y], i) => {
      s.add(draw(`M540 1120 C ${540 + (x - 540) * 0.2} 1300, ${x} ${y - 200}, ${x} ${y}`, { ...FULL, t0: tK + 0.35 + i * 0.07, dur: 0.7, dash: [14, 10], width: 7, color: C.blue, dot: false, tipSize: 26, snd: i ? false : "draw" }));
    });
  }
  {
    const t0 = B("S5"), t1 = B("S5.a");
    const s = mkShot({ t0, t1, in: "tilt", out: "zoom", focusOut: [880, 1160], push: 0.03, pre: 0.6 });
    s.add(draw(
      "M1240 260 C 900 230, 520 380, 420 760 C 340 1060, 520 1300, 700 1470 C 840 1600, 980 1700, 1240 1720",
      { x: 540, y: -1280 + 1600, w: 1080, h: 3200, t0: t0 - 0.45, dur: 0.95, color: C.navy, width: 66, tip: false, dot: false, snd: "swoosh", erase: [t0 + 0.55, 0.55] }
    ));
    s.add(scale({ x: 540, y: 1180, t0: t0 + 0.3, tilt: [[0, 0], [t0 + 1.2, 3], [t0 + 2.4, -2], [t0 + 3.4, 0]], lLabel: "\u067E\u0627\u06CC\u0644\u06D0", rLabel: "\u0641\u0639\u0627\u0644\u06CC\u062A\u0648\u0646\u0647" }));
  }
  {
    const t0 = B("S5.a"), t1 = B("S5.d");
    const s = mkShot({ t0, t1, in: "zoom", focusIn: [880, 1160], out: "zoomout", push: 0.03 });
    const tc = WT("S5.c", "\u0698\u0648\u0631");
    const card2 = (svg, name) => box(380, 360, `<div style="position:absolute;left:95px;top:40px;width:190px;height:190px">${svg}</div><div class="lbl md" style="position:absolute;left:0;right:0;top:262px">${name}</div>`);
    s.add(it(card2(IC.doc(), "\u0627\u0639\u0644\u0627\u0645\u06CC\u06D0"), { x: 770, y: 1250, t0: WT("S5.a", "\u0627\u0639\u0644\u0627\u0645\u06CC\u0648") - 0.1, in: "up", snd: "card", path: [[tc + 0.3, { x: 800, y: 1250 }]], pd: 1, rk: [[0, 0], [tc + 0.3, 2.5]] }));
    s.add(it(card2(IC.meet(), "\u063A\u0648\u0646\u0689\u06D0"), { x: 310, y: 1250, t0: WT("S5.a", "\u063A\u0648\u0646\u0689\u0648") - 0.1, in: "up", snd: "card", path: [[tc + 0.3, { x: 280, y: 1250 }]], pd: 1, rk: [[0, 0], [tc + 0.3, -2.5]] }));
    const tb = B("S5.b");
    s.add(typing({ x: 770, y: 880, t0: tb, t1: WT("S5.b", "\u0628\u062F\u0644\u0648\u0646") - 0.1, dout: 0.2 }));
    s.add(typing({ x: 310, y: 880, t0: tb + 0.3, t1: WT("S5.b", "\u062D\u0644") - 0.1, dout: 0.2 }));
    const bub = (txt) => {
      const e = h("div", "bubble", txt);
      css(e, { whiteSpace: "nowrap", fontSize: "44px", fontWeight: "800" });
      return e;
    };
    s.add(it(bub("\u0633\u06CC\u0627\u0633\u064A \u0628\u062F\u0644\u0648\u0646"), { x: 770, y: 880, t0: WT("S5.b", "\u0628\u062F\u0644\u0648\u0646"), in: "pop", path: [[tc + 0.3, { x: 805, y: 870, o: 0.55 }]], pd: 1 }));
    s.add(it(bub("\u062F \u0645\u0633\u0627\u06CC\u0644\u0648 \u062D\u0644"), { x: 310, y: 880, t0: WT("S5.b", "\u062D\u0644"), in: "pop", path: [[tc + 0.3, { x: 275, y: 870, o: 0.55 }]], pd: 1 }));
    s.add(draw("M540 660 L518 760 L566 860 L512 960 L560 1060 L514 1160 L568 1270 L524 1370 L548 1500", { ...FULL, t0: tc, dur: 0.6, color: C.blue, width: 10, tip: false, dot: false, snd: "crack", ease: E.out }));
    s.add(pulse({ x: 540, y: 1080, t0: tc + 0.6, t1, per: 1.4, r0: 0.6, r1: 2.2 }));
    s.add(tagp("\u0627\u062E\u062A\u0644\u0627\u0641\u0627\u062A \u062F\u0648\u0627\u0645 \u0644\u0631\u064A", { x: 540, y: 1520, t0: WT("S5.c", "\u062F\u0648\u0627\u0645"), cls: "b" }));
  }
  {
    const t0 = B("S5.d"), t1 = B("S6");
    const s = mkShot({ t0, t1, in: "zoomout", out: "iris", push: 0.03 });
    SH.scale = s;
    const tE = WT("S5.e", "\u0646\u0648\u06CC\u0648");
    const drops = [0, 1, 2, 3, 4, 5].map((i) => ["L", tE + 0.1 + i * 0.45, i % 2 ? 70 : 84, 56]);
    const tilt = [[0, 0], [t0 + 1, 4], [t0 + 2, 1], ...drops.map(([, tt], i) => [tt + 0.32, -3 - i * 2.4])];
    s.add(scale({ x: 540, y: 1220, t0: t0 + 0.05, tilt, rLabel: "\u0639\u0645\u0644\u064A \u067E\u0627\u06CC\u0644\u06D0", lLabel: "\u0646\u0648\u06D0 \u0689\u0644\u06D0", drops }));
    s.add(tagp("\u062C\u0644\u0627 \u06A9\u06D0\u062F\u0644", { x: 200, y: 905, t0: WT("S5.e", "\u062C\u0644\u0627"), cls: "" }));
    const tS = WT("S5.f", "\u0645\u0644\u0627\u062A\u0693");
    const gl = box(150, 150, `<div style="width:96px;height:96px">${IC.globe()}</div>`, "node");
    css(gl, { width: "150px", height: "150px" });
    s.add(it(gl, { x: 540, y: 700, t0: WT("S5.f", "\u0628\u0647\u0631\u0646\u06CC\u0648") - 0.1, in: "down", float: 4 }));
    s.add(tagp("\u0645\u0644\u0627\u062A\u0693 \u0627\u0648 \u0646\u0641\u0648\u0630", { x: 800, y: 700, t0: tS, cls: "b" }));
    [[200, 1180], [540, 1170], [880, 1180]].forEach(([x, y], i) => {
      s.add(draw(`M540 780 C ${540 + (x - 540) * 0.3} 900, ${x} ${y - 260}, ${x} ${y - 120}`, {
        ...FULL,
        t0: tS + 0.1 + i * 0.1,
        dur: 0.7,
        dash: [10, 9],
        width: 5,
        color: C.mute,
        dot: false,
        tipSize: 18,
        tipColor: C.blue,
        snd: i ? false : "draw",
        tick: (t, el) => {
          el.style.transform = `rotate(${(0.6 * Math.sin(t * 1.3 + i)).toFixed(2)}deg)`;
        }
      }));
    });
  }
  {
    const t0 = B("S6"), t1 = B("S6.b");
    const s = mkShot({ t0, t1, in: "iris", out: "light", push: 0.05 });
    SH.dark2 = s;
    const L1 = B("S6.a") + 0.1, L2 = WT("S6.a", "\u0646\u0648\u06D0"), L3 = WT("S6.a", "\u0627\u0646\u0634\u0639\u0627\u0628\u0648\u0646\u0648"), L4 = WT("S6.a", "\u062F\u0648\u0627\u0645");
    const g = { ...FULL, dot: false, tipColor: "#ffffff" };
    void L1;
    s.add(draw("M540 1540 L540 1300", { ...g, t0: t0 + 0.55, dur: 0.01, color: "#ffffff", width: 12, dot: true, dotColor: "#9fc0ff", tip: false, snd: false }));
    const lv = [
      [L2, [[540, 1300, 360, 1110], [540, 1300, 720, 1110]]],
      [L3, [[360, 1110, 250, 930], [360, 1110, 450, 930], [720, 1110, 630, 930], [720, 1110, 830, 930]]],
      [L4, [[250, 930, 190, 780], [250, 930, 300, 780], [450, 930, 410, 780], [450, 930, 500, 780], [630, 930, 590, 780], [630, 930, 690, 780], [830, 930, 790, 780], [830, 930, 900, 760]]]
    ];
    lv.forEach(([tt, segs], li) => segs.forEach(([x0, y0, x1, y1], k) => {
      s.add(draw(`M${x0} ${y0} C ${x0} ${(y0 + y1) / 2}, ${x1} ${(y0 + y1) / 2 + 30}, ${x1} ${y1}`, { ...g, t0: tt + k * 0.05, dur: 0.55, dash: [18, 12], width: 10 - li * 2, color: li === 2 && k === 7 ? "#ffffff" : "#7fa8ff", tipSize: 18 - li * 3, snd: k ? false : "draw" }));
    }));
    const tN = WT("S6.a", "\u0628\u06D0\u0644\u06AB\u0647");
    s.add(tagp("\u0646\u0648\u06D0 \u062C\u0628\u0647\u0647", { x: 900, y: 690, t0: tN, t1: t1 - 0.05, dout: 0.05, cls: "l", float: 0 }));
    s.add(pulse({ x: 900, y: 760, t0: tN, t1, color: "#ffffff", bw: 3 }));
  }
  {
    const t0 = B("S6.b"), t1 = B("S6.e");
    const s = mkShot({ t0, t1, in: "light", out: "shrink", push: 0.03 });
    SH.stamps = s;
    const tc = WT("S6.c", "\u0627\u062E\u062A\u0644\u0627\u0641\u0627\u062A");
    const P = [[810, 1050, 6, "\u0646\u0648\u0645\u0648\u0646\u0647", "\u0646\u0648\u064A \u0646\u0648\u0645\u0648\u0646\u0647"], [540, 1020, -2, "\u062C\u0628\u0647\u06D0", "\u0646\u0648\u06D0 \u062C\u0628\u0647\u06D0"], [270, 1050, -7, "\u0634\u0639\u0627\u0631\u0648\u0646\u0647", "\u062A\u06A9\u0631\u0627\u0631\u064A \u0634\u0639\u0627\u0631\u0648\u0646\u0647"]];
    P.forEach(([x, y, r, w, st], i) => {
      const lines = [0, 1, 2, 3, 4, 5].map((k) => `<div class="ph" style="position:absolute;right:34px;top:${74 + k * 56}px;width:${[250, 200, 262, 180, 230, 140][k]}px;height:15px"></div>`).join("");
      const mid = i === 1;
      s.add(it(box(330, 470, lines, "paper"), { x, y, t0: mid ? t0 + 0.55 : t0 + 0.15 + i * 0.12, in: mid ? "fade" : "down", din: mid ? 0.12 : void 0, snd: mid ? false : "paper", float: mid ? 0 : 4, rk: mid ? [[0, r]] : [[0, r * 2.5], [t0 + 0.2 + i * 0.12, r]], path: [[tc + 0.35, { x, y: y + (i === 1 ? -26 : 26) }]], pd: 0.8 }));
      s.add(stamp(st, { x, y: y + 30, t0: WT("S6.b", w) - 0.15, size: st.length > 10 ? 46 : 58, rot: r - 6, path: [[tc + 0.35, { x, y: y + 20 + (i === 1 ? -26 : 26) }]], pd: 0.8 }));
    });
    s.add(draw("M40 1110 L170 1080 L260 1124 L380 1082 L480 1128 L600 1080 L700 1124 L820 1084 L930 1120 L1040 1090", { ...FULL, t0: tc, dur: 0.5, color: C.blue, width: 9, tip: false, dot: false, snd: "crack", ease: E.out }));
    const tD = B("S6.d");
    const chip = (svg, text) => {
      const e = h("div", "chip", `<div style="width:64px;height:64px">${svg}</div><span>${text}</span>`);
      css(e, { fontSize: "38px", height: "96px" });
      return e;
    };
    s.add(it(chip(IC.strings(), "\u062F \u0646\u0641\u0648\u0630 \u0633\u06CC\u0627\u0644\u06CD"), { x: 770, y: 1420, t0: WT("S6.d", "\u0646\u0641\u0648\u0630") - 0.1, in: "up", snd: "card" }));
    s.add(it(chip(IC.brokenLoop(), "\u062F \u06AB\u0689\u06D0 \u062A\u06AB\u0644\u0627\u0631\u06D0 \u0646\u0634\u062A\u0648\u0627\u0644\u06CC"), { x: 310, y: 1420, t0: WT("S6.d", "\u062A\u06AB\u0644\u0627\u0631\u06D0") - 0.1, in: "up", snd: "card" }));
    void tD;
  }
  {
    const t0 = B("S6.e"), t1 = VE + 0.8;
    const s = mkShot({ t0, t1, in: "cut", out: "cut", push: 0 });
    const mini = {
      tree: I2("0 0 200 200", `<path d="M100 186 V110" stroke="${C.ink}" stroke-width="8"/><path d="M100 110 C100 80 50 80 48 40 M100 110 C100 80 150 80 152 40 M100 150 C110 130 150 130 170 100" stroke="${C.blue}" stroke-width="7" stroke-dasharray="12 8" fill="none"/>`),
      cards: I2("0 0 200 200", `<rect x="18" y="40" width="74" height="110" rx="10" fill="${C.pale}" transform="rotate(-5 55 95)"/><rect x="108" y="40" width="74" height="110" rx="10" fill="#c9d9ff" transform="rotate(5 145 95)"/><path d="M100 30 L92 70 L106 100 L94 130 L102 170" stroke="${C.blue}" stroke-width="5" fill="none"/>`),
      nodes: I2("0 0 200 200", `<circle cx="100" cy="50" r="28" fill="${C.navy}"/><circle cx="40" cy="150" r="24" fill="${C.blue}"/><circle cx="160" cy="150" r="24" fill="${C.blue}"/><path d="M84 72 L58 126" stroke="${C.ink}" stroke-width="6" stroke-dasharray="10 7"/><path d="M116 72 L128 96 M136 110 L146 128" stroke="${C.ink}" stroke-width="6"/>`),
      list: I2("0 0 200 200", [0, 1, 2, 3, 4].map((k) => `<rect x="146" y="${22 + k * 34}" width="26" height="26" rx="5" fill="#fff" stroke="${C.ink}" stroke-width="4"/><path d="M151 ${36 + k * 34} l6 6 l11 -13" stroke="${C.blue}" stroke-width="5" fill="none"/><rect x="28" y="${29 + k * 34}" width="${[104, 90, 98, 80, 94][k]}" height="10" rx="5" fill="#cdd7ea"/>`).join("")),
      tower: I2("0 0 200 200", `${[0, 1, 2].map((k) => `<rect x="${50 + k * 4}" y="${150 - k * 34}" width="${100 - k * 8}" height="30" rx="6" fill="${k % 2 ? C.blue : C.navy}"/>`).join("")}<rect x="120" y="40" width="70" height="30" rx="6" fill="${C.navy}" transform="rotate(35 155 55)"/>`),
      stamps: I2("0 0 200 200", `<rect x="30" y="40" width="140" height="120" rx="8" fill="#fff" stroke="#e3e9f4" stroke-width="3"/><rect x="48" y="78" width="104" height="44" rx="6" fill="none" stroke="${C.blue}" stroke-width="6" transform="rotate(-9 100 100)"/>`),
      cal: I2("0 0 200 200", [0, 1, 2, 3, 4].map((k) => `<rect x="${12 + k * 36}" y="88" width="30" height="30" rx="5" fill="${C.navy}"/><rect x="${12 + k * 36}" y="88" width="30" height="9" rx="4" fill="${C.blue}"/>`).join("") + `<path d="M10 138 H190" stroke="${C.ink}" stroke-width="4" stroke-dasharray="9 6"/>`),
      scale: I2("0 0 200 200", `<path d="M100 60 V170" stroke="${C.ink}" stroke-width="7"/><path d="M30 70 L170 50" stroke="${C.ink}" stroke-width="7" stroke-linecap="round"/><path d="M14 108 h46 l-6 10 h-34z" fill="${C.blue}"/><path d="M140 88 h46 l-6 10 h-34z" fill="${C.blue}"/><rect x="22" y="88" width="16" height="18" fill="${C.navy}"/><rect x="40" y="90" width="14" height="16" fill="${C.navy}"/><path d="M70 180 h60 l-10 -12 h-40z" fill="${C.ink}"/>`),
      strings: ICONS.strings()
    };
    const order = ["tree", "cards", "nodes", "cal", "list", "scale", "tower", "stamps", "strings"];
    const grid = h("div", "");
    css(grid, { width: "1020px", height: "1020px" });
    order.forEach((k, i) => {
      const c = box(300, 300, `<div style="position:absolute;inset:40px">${mini[k]}</div>`, "card");
      css(c, { position: "absolute", left: i % 3 * 360 + "px", top: Math.floor(i / 3) * 360 + "px" });
      grid.appendChild(c);
    });
    const tz = t0 + 0.1;
    s.add(it(grid, { x: 540, y: 1080, t0: t0 - 0.1, in: "fade", din: 0.35, float: 0, snd: false, tick: (t, el) => {
      const k = E.io(prog(t, tz, tz + 4.2)), ke = E.in(prog(t, VE + 0.2, VE + 0.85));
      el.style.transform = `translateY(${(-360 * lerp(3, 0, k)).toFixed(1)}px) scale(${(lerp(3, 0.92, k) * (1 - ke)).toFixed(4)}) rotate(${lerp(-3, 0, k).toFixed(2)}deg)`;
      [...el.children].forEach((c, i) => {
        const a = E.out(prog(t, tz + 0.6 + i * 0.07, tz + 1.4 + i * 0.07));
        c.style.opacity = (i === 7 ? 1 : a).toFixed(3);
        c.style.transform = `translateY(${(Math.sin(t * 1.1 + i) * 5).toFixed(1)}px)`;
      });
    } }));
    cue("recap", tz);
    const pf = h("div", "");
    css(pf, { width: "1080px", height: "1920px" });
    const parts = Array.from({ length: 34 }, (_, i) => {
      const r = (k) => {
        const v = Math.sin((i * 9.13 + k * 3.7) * 91.7) * 43758.5;
        return v - Math.floor(v);
      };
      const d = h("div", "");
      const sz = 8 + r(1) * 16;
      css(d, { position: "absolute", width: sz + "px", height: sz + "px", background: r(2) > 0.4 ? C.blue : C.ink, opacity: (0.25 + r(3) * 0.5).toFixed(2) });
      pf.appendChild(d);
      return { d, x: r(4) * 1080, y: 600 + r(5) * 1e3, v: 20 + r(6) * 50, ph: r(7) * 6 };
    });
    s.add(item(pf, { x: 540, y: 960, t0: tz + 0.8, in: "fade", din: 0.8, snd: false, blurIn: 0, tick: (t) => {
      for (const p of parts) {
        const T = t - tz;
        p.d.style.transform = `translate(${(p.x + Math.sin(T * 0.8 + p.ph) * 30).toFixed(1)}px, ${(p.y - T * p.v).toFixed(1)}px) rotate(${(45 + T * 40).toFixed(1)}deg)`;
      }
    } }));
    const tB = WT("S6.e", "\u0627\u0633\u0627\u0633\u064A");
    s.add(draw("M540 588 L1008 588 Q1030 588 1030 610 L1030 1550 Q1030 1572 1008 1572 L72 1572 Q50 1572 50 1550 L50 610 Q50 588 72 588 Z", { ...FULL, t0: tB, dur: 1.1, width: 8, color: C.blue, tip: false, dot: false, snd: "draw" }));
  }
  const scr = (S_, t, x, y, w, hh, rot = 0) => {
    const p = screenAt(S_, t, x, y);
    return { x: p.x, y: p.y, w: w * p.s, h: hh * p.s, rot: rot + p.r };
  };
  const carry = (o) => BR.push(bridge(CL, o));
  const carryLine = (o) => BR.push(bridgeLine(CL, o));
  const avatar = (c) => `<span style="width:54px;height:54px;border-radius:50%;background:${c === "#ffffff" ? "rgba(255,255,255,.18)" : C.pale};overflow:hidden;display:grid;place-items:center;flex:none"><span style="width:38px;height:46px;margin-top:12px;display:block">${ICONS.person(c)}</span></span>`;
  const rowHTML = (name, c, txt) => `<div style="display:flex;align-items:center;gap:16px;font:800 40px Quds;color:${txt};white-space:nowrap">${avatar(c)}<span>${name}</span></div>`;
  const personHTML = (name, ring, fill, line) => `<div style="position:relative;width:390px;height:500px;flex:none">
      <div style="position:absolute;left:50%;top:56px;width:220px;height:220px;margin-left:-110px;border-radius:50%;background:${ring};overflow:hidden"><div style="position:absolute;left:35px;top:40px;width:150px;height:190px">${ICONS.person(fill)}</div></div>
      <div class="lbl md" style="position:absolute;left:0;right:0;top:330px;font-size:${name.length > 11 ? 40 : 46}px">${name}</div>
      <div style="position:absolute;left:50%;top:420px;width:120px;height:8px;margin-left:-60px;border-radius:4px;background:${line}"></div></div>`;
  const icn = (svg, pc = 52, dy = 0) => `<div style="width:${pc}%;height:${pc}%;margin-top:${dy}%">${svg}</div>`;
  const RING = "0 22px 46px rgba(13,31,79,.18), inset 0 0 0 8px #dfe8fb";
  {
    const a = B("T.a"), end = scr(SH.tree, a - 0.32, 540, 1530, 34, 34);
    carry({ keys: [[LEAD2 - 1.45, { x: 368, y: 1049, w: 16, h: 16, r: 1, c: "#0b1a3c", rot: 45 }], [a - 0.32, { ...end, r: 17, c: "#0b1a3c", rot: 45, arc: 170 }]], shadow: "none", snd: "hop", hold: 0.06 });
  }
  {
    const T = B("T.d"), end = scr(SH.forks, T + 0.9, 550, 1150, 920, 10);
    carry({ keys: [[T + 0.36, { x: 540, y: 501, w: 1120, h: 17, r: 8, c: "#2a62e8" }], [T + 0.9, { ...end, r: 5, c: "#0b1a3c" }]], shadow: "none", snd: "fall", hold: 0.1 });
  }
  {
    const T = B("I6"), ta = T - 0.15, tb = T + 0.62;
    const r1 = scr(SH.org, ta, 540, 888 - 38 * 0.82, 760 * 0.82, 104 * 0.82), r2 = scr(SH.org, ta, 540, 1397, 760, 104);
    const c1 = scr(SH.dark, tb, 300, 1070, 390, 500, -4), c2 = scr(SH.dark, tb, 780, 1070, 390, 500, 4);
    carry({
      keys: [[ta, { ...r1, r: 15, c: "#13296b" }], [T + 0.2, { x: r1.x - 60, y: r1.y + 40, w: 420, h: 300, r: 22, c: "#fbfcff", rot: -8 }], [tb, { ...c1, r: 26, c: "#fbfcff" }]],
      html0: rowHTML("\u0627\u062D\u0645\u062F \u0645\u0633\u0639\u0648\u062F", "#ffffff", "#ffffff"),
      html1: personHTML("\u0627\u062D\u0645\u062F \u0645\u0633\u0639\u0648\u062F", C.pale, C.navy2, C.navy),
      snd: "lift"
    });
    carry({
      keys: [[ta, { ...r2, r: 18, c: "#eef3fd" }], [T + 0.2, { x: r2.x + 60, y: r2.y - 60, w: 420, h: 300, r: 22, c: "#fbfcff", rot: 8 }], [tb, { ...c2, r: 26, c: "#fbfcff" }]],
      html0: rowHTML("\u0639\u0628\u062F\u0627\u0644\u062D\u0641\u06CC\u0638 \u0645\u0646\u0635\u0648\u0631", C.navy2, C.ink),
      html1: personHTML("\u0639\u0628\u062F\u0627\u0644\u062D\u0641\u06CC\u0638 \u0645\u0646\u0635\u0648\u0631", "#c9d9ff", C.blue, C.blue),
      snd: false
    });
  }
  {
    const T = B("I7"), ta = T - 0.02, tb = T + 0.55;
    const crack = [[540, 690], [516, 784], [566, 872], [508, 968], [562, 1066], [516, 1168], [572, 1276], [526, 1372], [548, 1480]].reverse();
    const from = crack.map(([x, y]) => {
      const p = screenAt(SH.dark, ta, x, y);
      return [p.x, p.y];
    });
    const bz = (u) => {
      const P = [[540, 1390], [560, 1300], [760, 1290], [905, 1120]], m = 1 - u;
      return [0, 1].map((k) => m * m * m * P[0][k] + 3 * m * m * u * P[1][k] + 3 * m * u * u * P[2][k] + u * u * u * P[3][k]);
    };
    const to = crack.map((_, i) => {
      const [x, y] = bz(i / 8);
      const p = screenAt(SH.tree2, tb, x, y);
      return [p.x, p.y];
    });
    carryLine({ t0: ta, t1: tb, from, to, c0: "#8fb3ff", c1: "#2a62e8", w0: 9, w1: 12, snd: "carry" });
  }
  {
    const T = B("S1"), mg = `<div style="width:100%;height:100%">${IC.mag()}</div>`;
    carry({
      keys: [
        [T - 1.05, { x: 790, y: 1240, w: 30, h: 30, o: 0, rot: -25 }],
        [T - 0.75, { x: 780, y: 1240, w: 210, h: 210, o: 1, rot: 0 }],
        [T - 0.15, { x: 735, y: 1222, w: 210, h: 210, rot: 6 }],
        [T + 0.5, { x: 870, y: 1120, w: 210, h: 210, rot: 0 }],
        [T + 1.2, { x: 560, y: 1120, w: 210, h: 210, rot: -5 }],
        [T + 2, { x: 250, y: 1120, w: 210, h: 210, rot: 5 }],
        [T + 2.7, { x: 120, y: 1330, w: 170, h: 170, o: 0, rot: 0 }]
      ],
      html: mg,
      shadow: "none",
      snd: "soft",
      hold: 0
    });
  }
  {
    const T = B("S1.c"), ta = T - 0.1, tb = T + 0.5, pap = scr(SH.paper, tb, 540, 1080, 680, 800, -3);
    [[852, IC.chair(), "\u0645\u0634\u0631\u062A\u0627\u0628\u0647"], [540, IC.globe(), "\u0628\u0647\u0631\u0646\u06CD \u0627\u0693\u06CC\u06A9\u06D0"], [228, IC.doc(), "\u0633\u06CC\u0627\u0633\u064A \u062A\u06AB\u0644\u0627\u0631\u06D0"]].forEach(([x, svg, name], i) => {
      const a = scr(SH.behind, ta, x, 1090, 286, 360);
      carry({
        keys: [[ta, { ...a, r: 24, c: "#fbfcff" }], [tb + i * 0.04, { ...pap, r: 10, c: "#fdfefe" }]],
        hold: 0.1,
        snd: i ? false : "gather",
        html0: `<div style="display:flex;flex-direction:column;align-items:center;gap:34px"><div style="width:160px;height:160px">${svg}</div><div style="font:800 ${name.length > 9 ? 38 : 44}px Quds;color:${C.ink};white-space:nowrap">${name}</div></div>`
      });
    });
  }
  {
    const T = B("S1.g"), ta = T - 0.1, tb = T + 0.5;
    [[540, 812, 425, IC.person(C.navy2)], [846, 1292, 155, IC.globe()]].forEach(([x, y, x2, svg], i) => {
      const a = scr(SH.nodes, ta, x, y, 230, 230), b = scr(SH.money, tb, x2, 955, 150, 150);
      carry({ keys: [[ta, { ...a, r: 115, c: "#fbfcff" }], [tb, { ...b, r: 75, c: "#fbfcff" }]], html: icn(svg, 52), shadow: RING, snd: i ? false : "carry" });
    });
  }
  {
    const T = B("S1.i"), ta = T - 0.15, tb = T + 0.55;
    const a = scr(SH.money, ta, 838, 764, 151, 194, 14), b = scr(SH.shura, tb, 540, 1070, 880, 820);
    carry({
      keys: [[ta, { ...a, r: 8, c: "#fdfefe" }], [tb, { ...b, r: 26, c: "#fbfcff" }]],
      snd: "paper",
      html0: `<div style="width:70%">${[0, 1, 2, 3].map((k) => `<div class="ph${k === 1 ? " b" : ""}" style="height:12px;margin:14px 0 14px auto;width:${[90, 70, 96, 60][k]}%"></div>`).join("")}</div>`
    });
  }
  {
    const T = B("S2"), ta = T - 0.05, tb = T + 0.6;
    const a = scr(SH.shura, ta, 540, 860, 792, 104), b = scr(SH.bio, tb, 862, 690, 150, 150);
    carry({ keys: [[ta, { ...a, r: 18, c: "#13296b" }], [tb, { ...b, r: 75, c: "#fbfcff" }]], html0: rowHTML("\u0639\u0628\u062F\u0627\u0644\u062D\u0641\u06CC\u0638 \u0645\u0646\u0635\u0648\u0631", "#ffffff", "#ffffff"), html1: icn(IC.person(C.navy2), 58, 14), shadow: RING, snd: "carry" });
  }
  {
    const T = B("S3"), ta = T - 0.1, tb = T + 0.62;
    const a = scr(SH.bio, ta, 862, 690, 150, 150), b = scr(SH.face, tb, 540, 1080, 300, 300);
    carry({ keys: [[ta, { ...a, r: 75, c: "#fbfcff" }], [tb, { ...b, r: 150, c: "#dfe8fb" }]], html: icn(IC.person(C.navy2), 60, 16), shadow: "0 0 0 10px #ffffff, 0 22px 46px rgba(13,31,79,.2)", snd: "carry" });
  }
  {
    const T = B("S3.a"), ta = T - 0.05, tb = T + 0.5;
    const a = scr(SH.face, ta, 540, 1100, 660, 760), b = scr(SH.years, tb, 540, 1246, 132, 120);
    carry({ keys: [[ta, { ...a, r: 26, c: "#fbfcff" }], [tb, { ...b, r: 14, c: "#0d1f4f" }]], html0: icn(IC.person(C.navy2), 40, 0), snd: "carry" });
  }
  {
    const T = B("S3.c"), ta = T - 0.1, tb = T + 0.5;
    [[710, 870], [540, 540], [370, 210]].forEach(([x0, x1], i) => {
      const a = scr(SH.years, ta, x0, 1246, 132, 120), b = scr(SH.names, tb, x1, 1080, 300, 540);
      carry({ keys: [[ta, { ...a, r: 14, c: "#0d1f4f" }], [tb + i * 0.04, { ...b, r: 26, c: "#fbfcff" }]], snd: i ? false : "carry" });
    });
  }
  {
    const T = B("S3.e"), ta = T - 0.1, tb = T + 0.55;
    [[870, 910, 1010, C.blue], [540, 540, 1480, C.navy2], [210, 170, 1010, C.navy2]].forEach(([x0, x1, y1, col], i) => {
      const a = scr(SH.names, ta, x0, 1080, 160, 160), b = scr(SH.tug, tb, x1, y1, 170, 170);
      carry({ keys: [[ta, { ...a, r: 80, c: "#dfe8fb" }], [tb, { ...b, r: 85, c: "#dfe8fb" }]], html: icn(IC.person(col), 66, 22), shadow: "none", hold: 0.25, snd: i ? false : "carry" });
    });
  }
  {
    const T = B("S3.f"), ta = T - 0.1, tb = T + 0.5;
    const a = scr(SH.tug, ta, 540, 1090, 340, 340), b = scr(SH.split, tb, 540, 1080, 640, 330);
    carry({
      keys: [[ta, { ...a, r: 170, c: "#fbfcff" }], [tb, { ...b, r: 22, c: "#1a3a9a" }]],
      snd: "carry",
      html0: `<div style="display:flex;gap:8px;align-items:flex-end"><div style="width:120px;height:140px">${IC.chair()}</div><div style="width:100px;height:90px">${IC.coins()}</div></div>`,
      html1: `<div style="display:flex;align-items:center;gap:30px;font:950 110px Quds;color:#fff"><div style="width:130px;height:110px">${IC.people()}</div>\u0689\u0644\u0647</div>`
    });
  }
  {
    const T = B("S4"), d = scr(SH.list, T + 1.15, 540, 1290, 46, 46);
    carry({ keys: [
      [T - 0.3, { x: 540, y: 1080, w: 16, h: 16, r: 2, c: "#2a62e8", rot: 45, o: 0 }],
      [T - 0.1, { x: 540, y: 1076, w: 34, h: 34, r: 2, c: "#2a62e8", rot: 135, o: 1 }],
      [T + 0.6, { x: 560, y: 1170, w: 40, h: 40, r: 2, c: "#2a62e8", rot: 315, arc: 140 }],
      [T + 1.15, { x: d.x, y: d.y, w: 46, h: 46, r: 2, c: "#2a62e8", rot: 405 }]
    ], shadow: "0 6px 14px rgba(13,31,79,.25)", snd: false, hold: 0.06 });
  }
  {
    const T = B("S4.b"), ta = T - 0.1, tb = T + 0.5;
    const a = scr(SH.list, ta, 540, 1110, 920, 860, -1.5), b = scr(SH.unity, tb, 540, 1e3, 760, 320);
    carry({
      keys: [[ta, { ...a, r: 10, c: "#fdfefe" }], [tb, { ...b, r: 22, c: "#1a3a9a" }]],
      snd: "carry",
      html0: `<div style="width:84%">${[0, 1, 2, 3, 4].map((k) => `<div style="display:flex;align-items:center;gap:22px;margin:34px 0"><span style="width:56px;height:56px;border:5px solid ${C.ink};border-radius:10px;display:block;flex:none"></span><span class="ph" style="height:14px;width:${[70, 62, 56, 66, 60][k]}%;display:block"></span></div>`).join("")}</div>`,
      html1: `<div style="display:flex;align-items:center;gap:34px;font:950 84px Quds;color:#fff"><div style="width:110px;height:130px">${IC.shield()}</div>\u0648\u0627\u062D\u062F\u0647 \u062C\u0628\u0647\u0647</div>`
    });
  }
  {
    const T = B("S6"), ta = T - 0.05, tb = T + 0.55;
    const p0 = screenAt(SH.scale, ta, 540, 1110), p1 = screenAt(SH.scale, ta, 540, 1460);
    const q0 = screenAt(SH.dark2, tb, 540, 1300), q1 = screenAt(SH.dark2, tb, 540, 1540);
    carryLine({ t0: ta, t1: tb, from: [[p0.x, p0.y], [p1.x, p1.y]], to: [[q0.x, q0.y], [q1.x, q1.y]], c0: "#0b1a3c", c1: "#ffffff", w0: 16, w1: 12, snd: "carry" });
  }
  {
    const T = B("S6.b"), ta = T - 0.05, tb = T + 0.55;
    const a = scr(SH.dark2, ta, 900, 690, 196, 60), b = scr(SH.stamps, tb, 540, 1020, 330, 470, -2);
    carry({ keys: [[ta, { ...a, r: 10, c: "#dfe8fb" }], [tb, { ...b, r: 10, c: "#fdfefe" }]], html0: `<div style="font:800 32px Quds;color:#13296b;white-space:nowrap">\u0646\u0648\u06D0 \u062C\u0628\u0647\u0647</div>`, snd: "paper" });
  }
  return {
    shots: S,
    render(t) {
      for (const s of S) s.render(t);
      for (const b of BR) b.render(t);
    }
  };
}

// web/src/kashida.js
var TATWEEL = "\u0640";
var RIGHT_ONLY = /* @__PURE__ */ new Set([..."\u0627\u0622\u0623\u0625\u0671\u062F\u0630\u0631\u0632\u0698\u0648\u0624\u0629\u06C0\u0689\u0693\u0696\u06CD\u06D2\u06D3"]);
var isLetter = (c) => /[ؠ-يٮ-ۓەۺ-ۿ]/.test(c);
var joinsLeft = (c) => isLetter(c) && !RIGHT_ONLY.has(c);
var MARK = /[ً-ٰٟ]/;
var ctx = null;
function measure(text, size, weight = 900) {
  if (!ctx) ctx = document.createElement("canvas").getContext("2d");
  ctx.font = `${weight} ${size}px Quds`;
  ctx.direction = "rtl";
  return ctx.measureText(text).width;
}
function slot(word) {
  const ch = [...word];
  const L = [];
  for (let i = 0; i < ch.length; i++) if (!MARK.test(ch[i])) L.push(i);
  const cand = [];
  for (let k = 0; k < L.length - 1; k++) {
    const a = ch[L[k]], b = ch[L[k + 1]];
    if (!joinsLeft(a) || !isLetter(b)) continue;
    if (a === "\u0644" && "\u0627\u0622\u0623\u0625".includes(b)) continue;
    const at = L[k + 1] - 1;
    const last = k + 1 === L.length - 1;
    let p = 6;
    if ("\u0633\u0634\u0635\u0636".includes(a)) p = 1;
    else if (last && "\u0647\u06C0\u0629".includes(b)) p = 2;
    else if (last && "\u06CC\u064A\u06D0\u0626\u06CD\u0649\u0631\u0648\u0632\u0693".includes(b)) p = 3;
    else if (last && "\u0646\u06BC\u0644\u06A9".includes(b)) p = 4;
    else if (last) p = 5;
    cand.push([at, p, k]);
  }
  if (!cand.length) return null;
  if (L.length <= 2) cand.forEach((c) => c[1] += 4);
  cand.sort((x, y) => x[1] - y[1] || y[2] - x[2]);
  return cand[0];
}
var insert = (word, at, n) => {
  const ch = [...word];
  return ch.slice(0, at + 1).join("") + TATWEEL.repeat(n) + ch.slice(at + 1).join("");
};
function stretch(line, target, size, weight = 900, maxPerWord = 6) {
  const words = line.split(" ");
  const slots = words.map(slot);
  const order = words.map((w, i) => i).filter((i) => slots[i]).sort((a, b) => slots[a][1] - slots[b][1] || [...words[b]].length - [...words[a]].length);
  if (!order.length) return line;
  const n = words.map(() => 0);
  const build = () => words.map((w, i) => n[i] ? insert(w, slots[i][0], n[i]) : w).join(" ");
  let cur = measure(line, size, weight);
  const tw = measure(TATWEEL, size, weight);
  let guard = 0;
  while (target - cur > tw * 0.55 && guard++ < 200) {
    const i = order.slice().sort((a, b) => n[a] + (slots[a][1] > 5 ? 1 : 0) - (n[b] + (slots[b][1] > 5 ? 1 : 0)) || slots[a][1] - slots[b][1])[0];
    if (n[i] >= maxPerWord) break;
    n[i]++;
    cur = measure(build(), size, weight);
  }
  return build();
}
function justify(lines, size, weight = 900, to = null, maxPerWord = 3) {
  if (lines.length < 2 && to == null) return lines;
  const ws = lines.map((l) => measure(l, size, weight));
  const target = to ?? Math.max(...ws);
  return lines.map((l, i) => target - ws[i] > 2 ? stretch(l, target, size, weight, maxPerWord) : l);
}

// web/src/film.js
var ZWJ = "\u200D";
var TAT = "\u0640";
var mixc = (a, b, k) => {
  const p = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const A = p(a), B = p(b);
  return `rgb(${A.map((v, i) => Math.round(lerp(v, B[i], k))).join(",")})`;
};
function background(root) {
  const bg = h("div", "bg");
  const lt = h("div", "abs");
  css(lt, { width: "2200px", height: "2200px", background: "radial-gradient(closest-side, rgba(255,255,255,.95), rgba(255,255,255,0))" });
  const tint = h("div", "abs");
  css(tint, { width: "2400px", height: "2400px", background: "radial-gradient(closest-side, rgba(120,160,255,.16), rgba(120,160,255,0))" });
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const x = c.getContext("2d"), d = x.createImageData(256, 256);
  let s = 4242;
  for (let i = 0; i < d.data.length; i += 4) {
    s = s * 1103515245 + 12345 & 2147483647;
    const v = 128 + (s >> 8) % 90 - 45;
    d.data[i] = d.data[i + 1] = d.data[i + 2] = v;
    d.data[i + 3] = 255;
  }
  x.putImageData(d, 0, 0);
  const gr = h("div", "grain");
  gr.style.backgroundImage = `url(${c.toDataURL()})`;
  const grid = h("div", "grid");
  const vig = h("div", "vig");
  bg.append(tint, lt, grid, vig, gr);
  root.appendChild(bg);
  return {
    render(t) {
      grid.style.backgroundPosition = `${t * 5 % 72}px ${t * 7.5 % 72}px`;
      grid.style.opacity = (0.8 + 0.2 * Math.sin(t * 0.27)).toFixed(3);
      lt.style.transform = `translate(${(-560 + 220 * Math.sin(t * 0.043)).toFixed(1)}px, ${(-700 + 260 * Math.cos(t * 0.031)).toFixed(1)}px)`;
      tint.style.transform = `translate(${(-700 + 300 * Math.cos(t * 0.037 + 1)).toFixed(1)}px, ${(-60 + 280 * Math.sin(t * 0.029)).toFixed(1)}px)`;
    }
  };
}
function bigWord(root, beats) {
  const lay = h("div", "abs");
  css(lay, { width: "1080px", height: "1920px", overflow: "hidden" });
  root.appendChild(lay);
  const L = [];
  for (const b of beats) {
    if (!b.head) continue;
    const m = b.head.match(/\{([^}]+)\}/);
    const wd = m ? m[1].split(" ").sort((p, q) => q.length - p.length)[0] : null;
    if (!wd) continue;
    if (L.length && L[L.length - 1].w === wd) continue;
    const sl = slot(wd);
    const txt = sl ? [...wd].slice(0, sl[0] + 1).join("") + TAT.repeat(2) + [...wd].slice(sl[0] + 1).join("") : wd;
    const e = h("div", "bigw", txt);
    lay.appendChild(e);
    L.push({ w: wd, e, t0: b.t, wdt: measure(txt, 600, 950) });
  }
  L.forEach((x, i) => {
    x.t1 = i + 1 < L.length ? L[i + 1].t0 : 1e9;
  });
  return {
    render(t, dark = 0) {
      for (const x of L) {
        const on = t > x.t0 - 0.6 && t < x.t1 + 0.7;
        x.e.style.display = on ? "" : "none";
        if (!on) continue;
        const a = E.soft(prog(t, x.t0 - 0.2, x.t0 + 0.7)), b = E.soft(prog(t, x.t1 - 0.2, x.t1 + 0.6));
        const life = t - x.t0;
        const X = 1150 - x.wdt - life * 14 + (1 - a) * -60;
        x.e.style.transform = `translate(${X.toFixed(1)}px, ${(820 + (1 - a) * 40 - b * 40).toFixed(1)}px)`;
        x.e.style.opacity = (a * (1 - b) * (dark > 0.5 ? 0.06 : 0.055)).toFixed(4);
      }
    }
  };
}
function hud(root, sections, LEAD2, VE) {
  const el = h("div", "hud");
  const rule = h("div", "rule");
  const dots = h("div", "dots");
  const D2 = sections.filter((s) => s.n).map(() => {
    const i = h("i");
    dots.appendChild(i);
    return i;
  });
  const trk = h("div", "trk"), tdm = h("i");
  trk.appendChild(tdm);
  const tag = h("div", "tag2");
  const bar = h("b");
  tag.appendChild(bar);
  const T = sections.map((s) => {
    const sp = h("span", "", s.name);
    tag.appendChild(sp);
    return { s, sp, w: measure(s.name, 29, 800) + 48 + 14 };
  });
  el.append(rule, dots, trk, tag);
  const br = h("div", "brule"), bi = h("i");
  br.appendChild(bi);
  root.append(el, br);
  sections.forEach((s, i) => {
    if (i) cue("section", s.t0);
  });
  return {
    render(t) {
      const k = E.io(prog(t, LEAD2 - 1.6, LEAD2 - 0.7));
      const fin = 1 - E.io(prog(t, VE + 0.1, VE + 0.5));
      rule.style.transform = `scaleX(${k.toFixed(3)})`;
      br.style.transform = `scaleX(${k.toFixed(3)})`;
      el.style.opacity = br.style.opacity = fin.toFixed(3);
      let cur = 0;
      sections.forEach((s, i) => {
        if (t >= s.t0) cur = i;
      });
      let di = 0;
      sections.forEach((s, i) => {
        if (!s.n) return;
        const d = D2[di++];
        const on = t >= s.t0;
        const pk = on ? spring(prog(t, s.t0, s.t0 + 0.7) * 1.5, 9, 0.5) : 0;
        const ap = E.out(prog(t, LEAD2 - 1.3 + di * 0.06, LEAD2 - 0.9 + di * 0.06));
        d.style.background = on ? i === cur ? "var(--blue)" : "var(--hud)" : "transparent";
        d.style.borderColor = on && i === cur ? "var(--blue)" : "";
        d.style.transform = `rotate(45deg) scale(${(ap * (on ? 0.7 + 0.3 * pk : 1)).toFixed(3)})`;
      });
      const pr = clamp((t - LEAD2) / (VE - LEAD2));
      tdm.style.left = (pr * 220).toFixed(1) + "px";
      trk.style.opacity = E.out(prog(t, LEAD2 - 1, LEAD2 - 0.4)).toFixed(3);
      const ta = E.out(prog(t, LEAD2 - 1, LEAD2 - 0.3));
      let w = T[0].w;
      T.forEach((x, i) => {
        if (i === 0) return;
        const kk = E.io(prog(t, x.s.t0, x.s.t0 + 0.5));
        w = lerp(w, x.w, kk);
      });
      tag.style.width = (w * ta).toFixed(1) + "px";
      tag.style.opacity = ta.toFixed(3);
      T.forEach((x, i) => {
        const a = i === 0 ? 1 : E.io(prog(t, x.s.t0, x.s.t0 + 0.5));
        const b = i + 1 < T.length ? E.io(prog(t, T[i + 1].s.t0, T[i + 1].s.t0 + 0.5)) : 0;
        x.sp.style.transform = `translateY(${((1 - a) * 52 - b * 52).toFixed(1)}px)`;
        x.sp.style.opacity = (a * (1 - b)).toFixed(3);
      });
      bar.style.transform = `scaleY(${(0.4 + 0.6 * Math.abs(Math.sin((t - T[cur].s.t0) * 1.4 + 1.2))).toFixed(3)})`;
    }
  };
}
var strokeC = null;
var tatweelCentre = () => {
  if (strokeC != null) return strokeC;
  const cv = document.createElement("canvas");
  cv.width = 400;
  cv.height = 400;
  const x = cv.getContext("2d");
  x.font = "950 200px Quds";
  x.fillStyle = "#000";
  x.textBaseline = "alphabetic";
  x.fillText(TAT.repeat(3), 20, 300);
  const d = x.getImageData(0, 0, 400, 400).data;
  let top = -1, bot = -1;
  for (let y = 0; y < 400; y++) {
    let on = false;
    for (let xx = 40; xx < 120; xx++) if (d[(y * 400 + xx) * 4 + 3] > 128) {
      on = true;
      break;
    }
    if (on) {
      if (top < 0) top = y;
      bot = y;
    }
  }
  strokeC = top < 0 ? 0.08 : (300 - (top + bot) / 2) / 200;
  return strokeC;
};
function headlines(root, beats, opt = {}) {
  const EXIT = opt.exit || {};
  const MAXW = 960;
  const HS = beats.filter((b) => b.head && b.head !== "-");
  const list = [];
  const tc = tatweelCentre();
  HS.forEach((b, i) => {
    const parts = b.head.split("/").map((s) => s.trim());
    let bigI = parts.findIndex((p) => p.includes("{"));
    if (bigI < 0) bigI = parts.length - 1;
    const el = h("div", "hl");
    const words = [];
    let strip = null;
    let H = 0, bigPx = 0;
    parts.forEach((p, li) => {
      const big = li === bigI;
      const plain = p.replace(/[{}]/g, "");
      const toks = [];
      for (const q of p.split(/(\{[^}]+\})/).filter(Boolean)) {
        const acc = q.startsWith("{");
        for (const w of q.replace(/[{}]/g, "").split(" ").filter(Boolean)) toks.push([w, acc]);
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
      const ln = h("div", "ln " + (big ? "big" : "sub"));
      ln.style.fontSize = px + "px";
      let host = -1;
      if (big) {
        let best = -1;
        toks.forEach(([w, acc], k) => {
          if (acc && slot(w) && [...w].length > best) {
            best = [...w].length;
            host = k;
          }
        });
      }
      toks.forEach(([w, acc], k) => {
        const sp = h("span", "w" + (acc ? " a" : ""));
        const tail = k < toks.length - 1 ? " " : "";
        if (k === host) {
          const sl = slot(w), ch = [...w];
          const pre = ch.slice(0, sl[0] + 1).join(""), post = ch.slice(sl[0] + 1).join("");
          const k_ = h("span", "k");
          const pb = h("i", "pb");
          k_.append(pb, document.createTextNode(TAT.repeat(140)));
          const dm = h("i", "dm");
          k_.appendChild(dm);
          sp.append(document.createTextNode(pre + ZWJ), k_, document.createTextNode(ZWJ + post + tail));
          strip = { k: k_, pb, dm, px, rest: px * 0.62 };
        } else sp.textContent = w + tail;
        ln.appendChild(sp);
        words.push(sp);
      });
      el.appendChild(ln);
      H += px * (big ? 1.16 : 1.3);
    });
    root.appendChild(el);
    list.push({ b, el, words, strip, H, bigPx, t0: b.t, exit: EXIT[b.id] || "blur", parts });
  });
  list.forEach((x, i) => {
    const nx = list[i + 1];
    x.t1 = nx ? nx.t0 : opt.end ?? 1e9;
    x.next = nx;
    x.kick = i > 0 && (list[i - 1].exit === "shrink" || list[i - 1].exit === "stretch") ? list[i - 1] : null;
    const pv = list[i - 1];
    const d0 = pv && pv.exit === "stretch" ? 0.42 : pv && (pv.exit === "blur" || pv.exit === "up") ? 0.12 : 0;
    cue("head", x.t0 + d0, { n: x.words.length });
    if (x.exit === "stretch") cue("stretch", x.t1 - 0.1);
    if (x.exit === "shrink") cue("shrink", x.t1 - 0.05);
  });
  const KY = 252;
  const Y = (x) => (x.kick ? 452 : 408) - x.H / 2;
  return {
    render(t, dark = 0) {
      for (const x of list) {
        const kickEnd = x.next ? x.next.t1 : x.t1;
        const isK = x.exit === "shrink" || x.exit === "stretch";
        const on = t >= x.t0 - 0.05 && t < (isK ? kickEnd + 0.5 : x.t1 + 0.6);
        x.el.style.display = on ? "" : "none";
        if (!on) continue;
        const pv = list[list.indexOf(x) - 1];
        const d0 = x.kick && x.kick.exit === "stretch" ? 0.42 : pv && (pv.exit === "blur" || pv.exit === "up") ? 0.12 : 0;
        x.words.forEach((w, k) => {
          const a = E.out(prog(t, x.t0 + d0 + k * 0.06, x.t0 + d0 + 0.5 + k * 0.06));
          w.style.opacity = a.toFixed(3);
          w.style.transform = `translateY(${((1 - a) * 40).toFixed(1)}px)`;
          w.style.filter = a < 0.995 ? `blur(${((1 - a) * 9).toFixed(1)}px)` : "none";
        });
        let sw = 0;
        if (x.strip) sw = x.strip.rest * E.out(prog(t, x.t0 + d0 + 0.3, x.t0 + d0 + 1.1));
        let ty = Y(x), tx = 0, sc = 1, op = 1, bl = 0;
        const ks = 46 / x.bigPx;
        if (x.exit === "blur") {
          const k = E.in(prog(t, x.t1 - 0.2, x.t1 + 0.14));
          ty -= k * 46;
          op = 1 - k;
          bl = k * 10;
        } else if (x.exit === "up") {
          const k = E.io(prog(t, x.t1 - 0.1, x.t1 + 0.5));
          ty -= k * 900;
          op = 1 - E.in(prog(t, x.t1 + 0.1, x.t1 + 0.45));
          bl = k * 6;
        } else if (x.exit === "shrink" || x.exit === "stretch") {
          let k;
          if (x.exit === "shrink") k = E.io(prog(t, x.t1 - 0.05, x.t1 + 0.45));
          else {
            const s = E.in(prog(t, x.t1 - 0.12, x.t1 + 0.38));
            if (x.strip) sw += s * 1700;
            tx = s * 760;
            op = t < x.t1 + 0.38 ? 1 : 0;
            k = t < x.t1 + 0.38 ? 0 : 1;
            if (t >= x.t1 + 0.38) {
              sw = x.strip ? x.strip.rest : 0;
              tx = 0;
              const r = E.out(prog(t, x.t1 + 0.38, x.t1 + 0.8));
              op = r;
              bl = (1 - r) * 8;
            }
          }
          ty = lerp(ty, KY - x.H * ks / 2 + (x.parts.length > 1 ? 0 : 6), k);
          sc = lerp(1, ks * 1, k);
          if (k > 0 && x.exit === "shrink") op = lerp(1, 0.62, k);
          else if (k > 0) op *= 0.62;
          const ke = E.in(prog(t, kickEnd - 0.12, kickEnd + 0.3));
          op *= 1 - ke;
          bl += ke * 8;
          ty -= ke * 40;
        }
        if (x.strip) {
          x.strip.k.style.width = sw.toFixed(1) + "px";
          const pbY = x.strip.pb.offsetTop;
          x.strip.dm.style.top = (pbY - tc * x.strip.px).toFixed(1) + "px";
          const dk = E.out(prog(t, x.t0 + 0.75, x.t0 + 1.1));
          x.strip.dm.style.opacity = (sw > x.strip.px * 0.3 ? dk : 0).toFixed(3);
          x.strip.dm.style.left = x.exit === "stretch" && t > x.t1 - 0.12 && t < x.t1 + 0.38 ? `${(50 + 30 * E.in(prog(t, x.t1 - 0.12, x.t1 + 0.38))).toFixed(1)}%` : "50%";
        }
        x.el.style.transform = `translate(${tx.toFixed(1)}px, ${ty.toFixed(1)}px) scale(${sc.toFixed(4)})`;
        x.el.style.opacity = clamp(op).toFixed(3);
        x.el.style.filter = bl > 0.2 ? `blur(${bl.toFixed(1)}px)` : "none";
      }
    }
  };
}
function captions(root, words, env, LEAD2, t0, t1, Y = 1700) {
  const bar = h("div", "cap2");
  const clip = h("div", "clip");
  const sh = h("div", "sh"), pr = h("div", "pr");
  const tx = h("div", "tx");
  const wh = h("div", "wh");
  tx.appendChild(wh);
  clip.append(sh, tx, pr);
  const ring = h("div", "ring"), ic = h("div", "ic");
  const bars = [0, 1, 2, 3, 4].map(() => {
    const i = h("i");
    ic.appendChild(i);
    return i;
  });
  bar.append(clip, ring, ic);
  root.appendChild(bar);
  const FS = 41, MAXW = 770;
  const chunks = [];
  let cur = [];
  const flush = () => {
    if (cur.length) chunks.push(cur);
    cur = [];
  };
  const WEAK = /* @__PURE__ */ new Set(["\u062F", "\u0627\u0648", "\u067E\u0647", "\u0644\u0647", "\u062A\u0631", "\u0686\u06D0", "\u06CC\u06D0", "\u0647\u0645", "\u06A9\u06D0", "\u067E\u0631", "\u0633\u0631\u0647", "\u062A\u0647", "\u0685\u062E\u0647", "\u0647\u063A\u0647", "\u06CC\u0648", "\u06CC\u0648\u0647", "\u062E\u0648", "\u0628\u0644\u06A9\u06D0"]);
  words.forEach((w) => {
    if (w[0] === "-") {
      flush();
      return;
    }
    if (cur.length && w[3] !== cur[cur.length - 1][3]) flush();
    const tryW = measure([...cur, w].map((x) => x[0]).join(" "), FS, 700);
    if (cur.length && tryW > MAXW) {
      const carry = [];
      while (cur.length > 2 && WEAK.has(cur[cur.length - 1][0])) carry.unshift(cur.pop());
      flush();
      cur = carry;
    }
    cur.push(w);
    if (/[.؟!؛:]$/.test(w[0]) || /،$/.test(w[0]) && cur.length >= 4) flush();
  });
  flush();
  const C2 = chunks.map((ws) => {
    const e = h("div", "ch");
    const sp = ws.map((w, k) => {
      const s_ = h("span", "", w[0].replace(/^-+|-+$/g, "") + (k < ws.length - 1 ? " " : ""));
      e.appendChild(s_);
      return s_;
    });
    tx.appendChild(e);
    return { e, sp, ws, a: ws[0][1] + LEAD2, b: ws[ws.length - 1][2] + LEAD2, box: null };
  });
  for (let i = 0; i < C2.length; i++) C2[i].end = i < C2.length - 1 ? Math.max(C2[i].b + 0.12, C2[i + 1].a - 0.3) : C2[i].b + 0.7;
  for (let i = 0; i < C2.length; i++) C2[i].in = i ? Math.max(C2[i].a - 0.22, C2[i - 1].end + 0.2) : C2[i].a - 0.22;
  return {
    render(t) {
      const k = E.out(prog(t, t0, t0 + 0.8)) * (1 - E.in(prog(t, t1 - 0.4, t1)));
      bar.style.display = k > 1e-3 ? "" : "none";
      if (k <= 1e-3) return;
      bar.style.opacity = k.toFixed(3);
      bar.style.transform = `translateY(${(Y - 60 + (1 - k) * 70).toFixed(1)}px) scale(${(0.92 + 0.08 * k).toFixed(4)})`;
      sh.style.transform = `translateX(${(-340 + t * 110 % 1700).toFixed(1)}px) skewX(-20deg)`;
      const fi = Math.max(0, Math.min(env.length - 1, Math.round((t - LEAD2) * 30)));
      const lv = t >= LEAD2 ? env[fi] : 0;
      bars.forEach((b, j) => {
        const hh = 12 + 40 * clamp(lv * (0.6 + 0.4 * Math.abs(Math.sin(t * 8.5 + j * 1.9))) * [0.55, 0.85, 1, 0.8, 0.5][j] * 1.7);
        b.style.height = hh.toFixed(1) + "px";
      });
      const rp = t * 0.9 % 1;
      ring.style.transform = `scale(${(1 + rp * 0.42).toFixed(3)})`;
      ring.style.opacity = ((1 - rp) * 0.75 * clamp(lv * 2.2)).toFixed(3);
      let hlOn = 0, hx = 0, hw = 0;
      for (const c of C2) {
        const on = t >= c.in - 0.02 && t < c.end + 0.25;
        c.e.style.display = on ? "" : "none";
        if (!on) continue;
        if (!c.box) c.box = c.sp.map((s_) => [s_.offsetLeft, s_.offsetWidth]);
        const ki = E.out(prog(t, c.in, c.in + 0.3)), ko = E.in(prog(t, c.end, c.end + 0.22));
        c.e.style.opacity = (1 - ko).toFixed(3);
        c.e.style.transform = `translateY(${(-ko * 36).toFixed(1)}px)`;
        c.e.style.filter = ko > 0.01 ? `blur(${(ko * 7).toFixed(1)}px)` : "none";
        let last = -1;
        c.sp.forEach((s_, j) => {
          const w = c.ws[j];
          const ws = w[1] + LEAD2;
          const r = E.out(prog(t, ws - 0.08, ws + 0.16));
          s_.style.opacity = (j === 0 ? Math.max(r, ki * 0) : r).toFixed(3);
          s_.style.transform = `translateY(${((1 - r) * 10).toFixed(1)}px)`;
          s_.style.filter = r < 0.99 ? `blur(${((1 - r) * 5).toFixed(1)}px)` : "none";
          if (t >= ws - 0.08) last = j;
        });
        if (last >= 0 && ko < 1) {
          const w = c.ws[last], ws = w[1] + LEAD2;
          const g = E.io(prog(t, ws - 0.08, ws + 0.14));
          const [x1, w1] = c.box[last];
          const [x0, w0] = last > 0 ? c.box[last - 1] : [x1 + w1, 0];
          hx = lerp(x0, x1, g);
          hw = lerp(w0, w1, g);
          const hold = t < w[2] + LEAD2 + 0.25 ? 1 : 1 - E.io(prog(t, w[2] + LEAD2 + 0.25, w[2] + LEAD2 + 0.6));
          hlOn = Math.max(hlOn, (1 - ko) * hold * (last === 0 ? g : 1));
          const pk = prog(t, c.a, c.b);
          pr.style.width = "740px";
          pr.style.transform = `scaleX(${(pk * (1 - ko)).toFixed(4)})`;
        }
      }
      wh.style.opacity = (hlOn * 0.95).toFixed(3);
      wh.style.left = (hx - 12).toFixed(1) + "px";
      wh.style.width = Math.max(0, hw + 14).toFixed(1) + "px";
    }
  };
}
function intro(root, LEAD2, VE, D2 = 0) {
  const wrap = h("div", "abs");
  css(wrap, { width: "1080px", height: "1920px", zIndex: "40", pointerEvents: "none" });
  const LW = 700, LH = LW * 559 / 1699;
  const full = h("div", "wm");
  css(full, { width: LW + "px", height: LH + "px", transformOrigin: "50% 50%" });
  const word = h("img", "wm");
  word.src = "assets/brand/logo_word.png";
  const wordL = h("img", "wm");
  wordL.src = "assets/brand/logo_word.png";
  const markI = h("img", "wm");
  markI.src = "assets/brand/logo_mark.png";
  const MW = LH * 361 / 559, WW = LH * 1338 / 559;
  css(word, { height: LH + "px", width: WW + "px", left: "0px" });
  css(wordL, { height: LH + "px", width: WW + "px", left: "0px", filter: "brightness(0) invert(1)", opacity: "0" });
  css(markI, { height: LH + "px", width: MW + "px", left: LW - MW + "px", transformOrigin: "50% 60%" });
  full.append(word, wordL, markI);
  const dm = h("div", "wm");
  css(dm, { width: "54px", height: "54px", background: "linear-gradient(135deg,#5b8cff,#2a62e8)", boxShadow: "0 16px 30px rgba(42,98,232,.35)" });
  const ul = h("div", "wm");
  css(ul, { width: "300px", height: "8px", borderRadius: "4px", background: "linear-gradient(90deg,#9fc0ff,#2a62e8)", transformOrigin: "100% 50%" });
  const tick = h("div", "wm");
  css(tick, { width: "16px", height: "16px", background: "#0b1a3c", transform: "rotate(45deg)" });
  wrap.append(full, ul, tick, dm);
  root.appendChild(wrap);
  cue("introDrop", D2 + 0.12);
  cue("introLand", D2 + 0.62);
  cue("introMark", D2 + 0.92);
  cue("introWord", D2 + 1.3);
  cue("introGlide", LEAD2 - 1.25);
  const WM = { y: 1852, h: 50 };
  const mx = 540 - LW / 2 + LW - MW / 2, my = 880;
  return {
    render(T, dark = 0) {
      wordL.style.opacity = dark.toFixed(3);
      word.style.opacity = (1 - dark).toFixed(3);
      const t = T - D2;
      const g = E.io(prog(T, LEAD2 - 1.25, LEAD2 - 0.35));
      const fin = 1 - E.io(prog(T, VE + 0.05, VE + 0.45));
      const s = lerp(1, WM.h / LH, g);
      const cy = lerp(880, WM.y, g);
      full.style.transform = `translate(${(540 - LW / 2).toFixed(1)}px, ${(cy - LH / 2).toFixed(1)}px) scale(${s.toFixed(4)})`;
      full.style.opacity = (t < 0.8 ? 0 : fin).toFixed(3);
      const f = prog(t, 0.12, 0.62);
      const dy = t < 0.62 ? lerp(-120, my, E.in(f)) : my;
      const sy = t < 0.62 ? 1 + 0.9 * E.in(f) : 1 - 0.28 * Math.exp(-(t - 0.62) * 9) * Math.cos((t - 0.62) * 22);
      const sw = E.out(prog(t, 0.9, 1.15));
      const dsz = lerp(1, 2.6, sw);
      css(dm, {
        display: t > 0.1 && t < 1.2 ? "" : "none",
        opacity: (1 - E.io(prog(t, 1, 1.18))).toFixed(3),
        transform: `translate(${(mx - 27).toFixed(1)}px, ${(dy - 27).toFixed(1)}px) scale(${(dsz / Math.sqrt(sy)).toFixed(3)}, ${(dsz * sy).toFixed(3)}) rotate(${(45 + 45 * sw).toFixed(1)}deg)`,
        filter: t < 0.62 && f > 0.2 ? `blur(${(f * 3).toFixed(1)}px)` : "none"
      });
      const mk = spring(prog(t, 0.92, 1.8) * 1.5, 8, 0.5);
      markI.style.opacity = (T < LEAD2 ? E.out(prog(t, 0.92, 1.1)) : 1).toFixed(3);
      markI.style.transform = `scale(${(T < LEAD2 ? 0.4 + 0.6 * mk : 1).toFixed(3)}) rotate(${(T < LEAD2 ? (1 - mk) * -25 : 0).toFixed(2)}deg)`;
      const wk = E.out(prog(t, 1.3, 2.1));
      word.style.clipPath = wordL.style.clipPath = T < LEAD2 ? `inset(0 0 0 ${((1 - wk) * 100).toFixed(1)}%)` : "none";
      word.style.filter = T < LEAD2 && wk < 0.99 ? `blur(${((1 - wk) * 12).toFixed(1)}px)` : "none";
      word.style.transform = `translateX(${((1 - wk) * 60).toFixed(1)}px)`;
      const away = 1 - E.in(prog(T, LEAD2 - 1.45, LEAD2 - 1.1));
      const lk = E.out(prog(t, 1.85, 2.4)) * away;
      css(ul, { transform: `translate(${(540 - 150).toFixed(1)}px, ${(880 + LH / 2 + 50).toFixed(1)}px) scaleX(${lk.toFixed(3)})`, opacity: lk.toFixed(3) });
      const tk = E.out(prog(t, 2.2, 2.5)) * (T < LEAD2 - 1.45 ? 1 : 0);
      css(tick, { transform: `translate(${(540 - 150 - 30).toFixed(1)}px, ${(880 + LH / 2 + 46).toFixed(1)}px) rotate(45deg) scale(${tk.toFixed(3)})` });
    }
  };
}
function endCard(root, t0) {
  const el = h("div", "abs");
  css(el, { width: "1080px", height: "1920px", overflow: "hidden", zIndex: "60" });
  const discs = ["#EAA500", "#ffffff", "#051449"].map((c) => {
    const d = h("div", "odisc");
    d.style.background = c;
    el.appendChild(d);
    return d;
  });
  const LW = 800, LH = LW * 559 / 1699;
  const box2 = h("div", "ologo");
  css(box2, { left: 540 - LW / 2 + "px", top: 900 - LH / 2 + "px", width: LW + "px", height: LH + "px" });
  box2.innerHTML = `<img class="lg" src="assets/brand/logo_full_light.png"><img class="gh g1" src="assets/brand/logo_ghost.png"><img class="gh g2" src="assets/brand/logo_ghost.png">`;
  const handle = h("div", "ohandle", "@hindukush");
  el.append(box2, handle);
  root.appendChild(el);
  const lg = box2.querySelector(".lg"), g1 = box2.querySelector(".g1"), g2 = box2.querySelector(".g2");
  const P3 = (x) => x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  const T = t0 + 1.65;
  [0.05, 0.5, 0.95].forEach((d) => cue("disc", t0 + d));
  cue("glitch", T + 0.05);
  const gx = [0, -14, 9, -6, 12, 0], bx = [0, 12, -10, 7, -12, 0];
  const clips = ["inset(10% 0% 55% 0%)", "inset(60% 0% 8% 0%)", "inset(30% 0% 40% 0%)"];
  return {
    render(t) {
      if (t < t0) {
        el.style.display = "none";
        return;
      }
      el.style.display = "";
      [0.05, 0.5, 0.95].forEach((d, i) => {
        discs[i].style.transform = `scale(${P3(prog(t, t0 + d, t0 + d + 0.7))})`;
      });
      const lk = E.out(prog(t, T, T + 0.6));
      box2.style.opacity = String(lk);
      box2.style.transform = `translateY(${-E.out(prog(t, T + 0.8, t0 + 5)) * 10}px) scale(${lerp(0.9, 1, lk)})`;
      const g = t >= T + 0.05 && t < T + 0.55;
      const step = Math.floor((t - T - 0.05) / 0.1);
      const flick = g && Math.floor((t - T - 0.05) / 0.06) % 2 === 0;
      const ci = Math.floor((t - T - 0.1) / (0.45 / 4));
      lg.style.clipPath = t >= T + 0.1 && ci >= 0 && ci < 3 ? clips[ci] : "none";
      const on = g && step >= 0 && step < 6;
      g1.style.opacity = on && flick ? "0.55" : "0";
      g2.style.opacity = on && flick ? "0.55" : "0";
      g1.style.left = (on ? gx[step] : 0) + "px";
      g2.style.left = (on ? bx[step] : 0) + "px";
      const sk = E.out(prog(t, T + 0.7, T + 1.4));
      handle.style.opacity = String(sk);
      handle.style.transform = `translateY(${(1 - sk) * 20}px)`;
    }
  };
}
function setDark(app, k) {
  css(app, {
    "--hi": mixc("#0b1a3c", "#ffffff", k),
    "--hs": mixc("#3d4a66", "#c3d2f2", k),
    "--ha": mixc("#2a62e8", "#7fa8ff", k),
    "--hd": mixc("#0b1a3c", "#ffffff", k),
    "--hud": mixc("#0b1a3c", "#c3d2f2", k),
    "--tagbg": mixc("#0d1f4f", "#2a62e8", k),
    "--capring": `rgba(159,192,255,${(0.2 + 0.35 * k).toFixed(3)})`,
    "--bw": k > 0.5 ? "#ffffff" : "#0b1a3c"
  });
}
function thumb(root, tOut = 0.9) {
  const el = h("div", "abs");
  css(el, { width: "1080px", height: "1920px", zIndex: "45", overflow: "hidden" });
  const NSv = (w, hh, body) => `<svg width="${w}" height="${hh}" viewBox="0 0 ${w} ${hh}" style="position:absolute;left:0;top:0;overflow:visible">${body}</svg>`;
  const P = (c) => `<svg viewBox="0 0 100 120" width="100%" height="100%"><circle cx="50" cy="32" r="24" fill="${c}"/><path d="M8 118 C10 78 30 64 50 64 C70 64 90 78 92 118 Z" fill="${c}"/></svg>`;
  const card = (x, y, r, name, ring, fill) => `<div class="card" style="position:absolute;left:${x - 175}px;top:${y - 215}px;width:350px;height:430px;transform:rotate(${r}deg)">
      <div style="position:absolute;left:50%;top:44px;width:230px;height:230px;margin-left:-115px;border-radius:50%;background:${ring};overflow:hidden;box-shadow:0 0 0 8px #fff, 0 0 0 13px ${fill}">
        <div style="position:absolute;left:43px;top:44px;width:144px;height:192px">${P(fill)}</div></div>
      <div style="position:absolute;left:0;right:0;top:304px;text-align:center;font:900 ${name.length > 11 ? 42 : 50}px Quds;color:#0b1a3c;white-space:nowrap">${name}</div>
      <div style="position:absolute;left:50%;top:382px;width:110px;height:9px;margin-left:-55px;border-radius:5px;background:${fill}"></div></div>`;
  const A = "\u067E\u0647 \u0645\u0642\u0627\u0648\u0645\u062A \u062C\u0628\u0647\u0647 \u06A9\u06D0", Bt = "\u062A\u0627\u0632\u0647 \u0627\u0646\u0634\u0639\u0627\u0628";
  const p1 = Math.min(104, 100 * 880 / measure(A, 100, 950)), p2 = Math.min(178, 100 * 880 / measure(Bt, 100, 950));
  const TW = Math.max(measure(A, p1, 950), measure(Bt, p2, 950));
  const [J1] = justify([A], p1, 950, TW, 3), [J2] = justify([Bt], p2, 950, TW, 3);
  const l2 = J2.split(" ");
  const title = `<div style="position:absolute;left:0;right:0;bottom:262px;text-align:center;font-family:Quds;font-weight:950;color:#0b1a3c;white-space:nowrap">
      <div style="font-size:${p1.toFixed(1)}px;line-height:1.4;color:#13296b">${J1}</div>
      <div style="font-size:${p2.toFixed(1)}px;line-height:1.1">${l2.slice(0, -1).join(" ")} <span style="color:#2a62e8">${l2[l2.length - 1]}</span></div></div>`;
  const sub = `<div style="position:absolute;left:50%;top:1688px;transform:translateX(-50%);height:96px;padding:0 44px;border-radius:48px;display:flex;align-items:center;gap:18px;
      background:linear-gradient(100deg,#1a3a9a,#0b1a46);color:#fff;font:800 46px Quds;white-space:nowrap;box-shadow:0 18px 40px rgba(13,31,79,.3)">
      <i style="width:16px;height:16px;background:#9fc0ff;transform:rotate(45deg);display:block"></i>\u0639\u0628\u062F\u0627\u0644\u062D\u0641\u06CC\u0638 \u0645\u0646\u0635\u0648\u0631 \u0647\u0645 \u0644\u0627\u0631 \u062C\u0644\u0627 \u06A9\u0693\u0647</div>`;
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
    <div class="bigw" style="opacity:.06;transform:translate(-560px, 760px)">\u0627\u0646\u0634\u0640\u0640\u0639\u0627\u0628</div>
    ${tree}
    ${card(250, 560, -6, "\u0627\u062D\u0645\u062F \u0645\u0633\u0639\u0648\u062F", "#dfe8fb", "#13296b")}
    ${card(838, 528, 7, "\u0639\u0628\u062F\u0627\u0644\u062D\u0641\u06CC\u0638 \u0645\u0646\u0635\u0648\u0631", "#d4e2ff", "#2a62e8")}
    <div class="tagp" style="position:absolute;left:220px;top:1150px">\u0645\u0642\u0627\u0648\u0645\u062A \u062C\u0628\u0647\u0647</div>
    <img src="assets/brand/logo_full.png" style="position:absolute;right:56px;top:70px;height:96px">
    <div style="position:absolute;left:70px;top:112px;display:flex;gap:10px">${'<i style="width:16px;height:16px;transform:rotate(45deg);border:2.5px solid #0b1a3c;display:block"></i>'.repeat(3)}</div>
    ${title}${sub}`;
  root.appendChild(el);
  return {
    el,
    render(t) {
      const k = E.io(prog(t, 0.45, tOut));
      el.style.display = k >= 1 ? "none" : "";
      el.style.opacity = (1 - k).toFixed(3);
      el.style.transform = `scale(${(1 + 0.06 * k).toFixed(4)})`;
      el.style.filter = k > 0.01 ? `blur(${(k * 14).toFixed(1)}px)` : "none";
    }
  };
}

// web/assets/timeline.json
var timeline_default = { duration: 286.369146, beats: [{ id: "T.a", w: 0, t: 0.08, head: "\u067E\u0647 \u0645\u0642\u0627\u0648\u0645\u062A \u062C\u0628\u0647\u0647 \u06A9\u06D0 / \u062A\u0627\u0632\u0647 {\u0627\u0646\u0634\u0639\u0627\u0628}", t1: 3.537 }, { id: "T.b", w: 6, t: 3.537, head: "\u0639\u0628\u062F\u0627\u0644\u062D\u0641\u06CC\u0638 \u0645\u0646\u0635\u0648\u0631 / \u0647\u0645 \u0644\u0627\u0631 {\u062C\u0644\u0627} \u06A9\u0693\u0647", t1: 7.11 }, { id: "T.c", w: 12, t: 7.11, head: "\u062F \u0627\u062D\u0645\u062F \u0645\u0633\u0639\u0648\u062F \u0644\u0647 \u062C\u0628\u0647\u06D0 / {\u0628\u06D0\u0644\u062A\u0648\u0646}", t1: 10.045 }, { id: "T.d", w: 18, t: 10.045, head: "\u062F \u0627\u062E\u062A\u0644\u0627\u0641\u0627\u062A\u0648 / {\u0646\u0648\u06CC} \u067E\u0693\u0627\u0648", t1: 15.44 }, { id: "I1", w: 27, t: 15.44, head: "\u062F \u0627\u062D\u0645\u062F \u0645\u0633\u0639\u0648\u062F \u067E\u0647 \u0645\u0634\u0631\u06CD / {\u0645\u0642\u0627\u0648\u0645\u062A} \u062C\u0628\u0647\u0647", t1: 19.395 }, { id: "I2", w: 39, t: 19.395, head: "\u067E\u062E\u0648\u0627\u0646\u06CC \u0645\u062E\u06A9\u069A \u063A\u0693\u06CC / {\u0639\u0628\u062F\u0627\u0644\u062D\u0641\u06CC\u0638 \u0645\u0646\u0635\u0648\u0631}", t1: 22.277 }, { id: "I3", w: 44, t: 22.277, head: "\u0644\u0647 \u062C\u0628\u0647\u06D0 \u0685\u062E\u0647 / \u062A\u0631 \u062C\u0644\u0627 {\u06A9\u06D0\u062F\u0648} \u0648\u0631\u0648\u0633\u062A\u0647", t1: 25.382 }, { id: "I4", w: 53, t: 25.382, head: "\xAB\u0645\u0642\u0627\u0648\u0645\u062A \u0627\u0633\u0644\u0627\u0645\u064A / {\u062C\u0628\u0647\u0647}\xBB", t1: 27.315 }, { id: "I5", w: 58, t: 27.315, head: "\u062F \u06CC\u0648\u0647 {\u0646\u0648\u064A} \u062C\u0631\u06CC\u0627\u0646 / \u0627\u0639\u0644\u0627\u0646", t1: 31.59 }, { id: "I6", w: 67, t: 31.59, head: "\u0644\u0647 \u0627\u062D\u0645\u062F \u0645\u0633\u0639\u0648\u062F \u0633\u0631\u0647 / {\u0698\u0648\u0631} \u0627\u062E\u062A\u0644\u0627\u0641\u0627\u062A", t1: 39.335 }, { id: "I7", w: 88, t: 39.335, head: "\u062F \u06CC\u0648\u0647 \u0628\u0644 / {\u0627\u0646\u0634\u0639\u0627\u0628} \u069A\u06A9\u0627\u0631\u0646\u062F\u0648\u064A\u064A", t1: 43.09 }, { id: "S1", w: 94, t: 43.09, head: "\u062F \u0628\u06D0\u0644\u062A\u0648\u0646 \u062A\u0631 \u0634\u0627 / {\u0639\u0648\u0627\u0645\u0644}", t1: 45.77 }, { id: "S1.a", w: 99, t: 45.77, head: "\u06CC\u0648\u0627\u0632\u06D0 \u062F {\u0645\u0634\u0631\u062A\u0627\u0628\u0647} / \u067E\u0631 \u0645\u0648\u0636\u0648\u0639 \u0646\u0647", t1: 53.032 }, { id: "S1.b", w: 115, t: 53.032, head: "\u0628\u0647\u0631\u0646\u06CC\u0648 {\u0627\u0693\u06CC\u06A9\u0648} \u0627\u0648 / \u0633\u06CC\u0627\u0633\u064A \u062A\u06AB\u0644\u0627\u0631\u0648", t1: 62.48 }, { id: "S1.c", w: 131, t: 62.48, head: "\u062F \u0631\u0633\u06D0\u062F\u0644\u0648 / {\u0645\u0639\u0644\u0648\u0645\u0627\u062A\u0648} \u0644\u0647 \u0645\u062E\u06D0", t1: 65.792 }, { id: "S1.d", w: 138, t: 65.792, head: "\u0644\u0647 {\u0627\u06CC\u0631\u0627\u0646} \u0633\u0631\u0647 / \u062F \u0627\u0693\u06CC\u06A9\u0648 \u062E\u0631\u0627\u0628\u06D0\u062F\u0644", t1: 69.17 }, { id: "S1.e", w: 147, t: 69.17, head: "\u0644\u0647 {\u067E\u0627\u06A9\u0633\u062A\u0627\u0646} \u0633\u0631\u0647 / \u062F \u0627\u0693\u06CC\u06A9\u0648 \u0627\u062E\u062A\u0644\u0627\u0641\u0627\u062A", t1: 73.625 }, { id: "S1.f", w: 159, t: 73.625, head: "\u062F \u0628\u062D\u0631\u0627\u0646\u064A \u0648\u0636\u0639\u06CC\u062A / \u0645\u0647\u0645 {\u0639\u0648\u0627\u0645\u0644}", t1: 78.679 }, { id: "S1.g", w: 170, t: 78.679, head: "\u062F \u0631\u0627\u067E\u0648\u0631\u0648\u0646\u0648 / \u0644\u0647 {\u0645\u062E\u06D0}", t1: 82.485 }, { id: "S1.h", w: 182, t: 82.485, head: "{\u0645\u0627\u0644\u064A} \u0645\u0644\u0627\u062A\u0693 / \u0644\u0647 \u0633\u062A\u0648\u0646\u0632\u0648 \u0633\u0631\u0647 \u0645\u062E", t1: 89.434 }, { id: "S1.i", w: 194, t: 89.434, head: "\u067E\u0647 \u0646\u0648\u06D0 \u0627\u0639\u0644\u0627\u0646 \u0634\u0648\u06D0 / {\u062C\u0628\u0647\u0647} \u06A9\u06D0", t1: 93.044 }, { id: "S1.j", w: 204, t: 93.044, head: null, t1: 94.363 }, { id: "S1.k", w: 206, t: 94.363, head: null, t1: 96.515 }, { id: "S1.l", w: 210, t: 96.515, head: null, t1: 98.755 }, { id: "S1.m", w: 215, t: 98.755, head: "\u062F \u062A\u0634 \u067E\u0647 \u0646\u0648\u0645 / {\u0634\u0648\u0631\u0627} \u063A\u0693\u064A", t1: 102.135 }, { id: "S2", w: 223, t: 102.135, head: "\u067E\u062E\u0648\u0627\u0646\u06CD \u0633\u06CC\u0627\u0633\u064A / {\u0633\u0627\u0628\u0642\u0647}", t1: 108.07 }, { id: "S2.a", w: 229, t: 108.07, head: "\u062F \u0627\u062D\u0645\u062F \u0634\u0627\u0647 \u0645\u0633\u0639\u0648\u062F / \u0644\u0647 {\u0646\u0696\u062F\u06D0} \u0645\u0644\u06AB\u0631\u0648", t1: 112.776 }, { id: "S2.b", w: 240, t: 112.776, head: "\u062F \u0645\u0633\u0639\u0648\u062F {\u0628\u0646\u0633\u067C} / \u0645\u0634\u0631\u064A", t1: 116.196 }, { id: "S2.c", w: 251, t: 116.196, head: "\u062F \u0627\u06CC\u0631\u0627\u0646 \u0645\u06D0\u0634\u062A\u0648 / {\u062F\u0641\u062A\u0631\u0648\u0646\u0648} \u0641\u0639\u0627\u0644 \u063A\u0693\u06CC", t1: 123.9 }, { id: "S2.d", w: 265, t: 123.9, head: "\u062F \u0627\u062E\u062A\u0644\u0627\u0641\u0627\u062A\u0648 / \u0628\u0644\u0647 {\u069A\u06A9\u0627\u0631\u0647} \u0628\u06D0\u0644\u06AB\u0647", t1: 131.133 }, { id: "S3", w: 281, t: 131.133, head: "\u0646\u0648\u06D0 \u062C\u0628\u0647\u06D0 \u0627\u0648 / \u067E\u062E\u0648\u0627\u0646\u06CD {\u0685\u06D0\u0631\u06D0}", t1: 133.966 }, { id: "S3.a", w: 286, t: 133.966, head: "\u067E\u0647 \u062A\u06D0\u0631\u0648 {\u067E\u0646\u0681\u0648} / \u06A9\u0644\u0648\u0646\u0648 \u06A9\u06D0", t1: 139.055 }, { id: "S3.b", w: 298, t: 139.055, head: "\u0646\u0627\u0686\u06CC\u0632\u0647 \u0633\u06CC\u0627\u0633\u064A \u0627\u0648 \u067E\u0648\u0681\u064A / {\u062C\u0648\u0693\u069A\u062A\u0648\u0646\u0647}", t1: 145.915 }, { id: "S3.c", w: 311, t: 145.915, head: "\u0646\u0648\u0645\u0648\u0646\u0647 \u0627\u0648 \u0634\u0639\u0627\u0631\u0648\u0646\u0647 / {\u0628\u062F\u0644\u06D0\u0696\u064A}", t1: 149.68 }, { id: "S3.d", w: 318, t: 149.68, head: "\u062E\u0648 \u0645\u0634\u0631\u064A \u06CC\u06D0 \u0644\u0627 \u0647\u0645 / \u067E\u062E\u0648\u0627\u0646\u06CD {\u0685\u06D0\u0631\u06D0}", t1: 157.215 }, { id: "S3.e", w: 331, t: 157.215, head: "\u062E\u067E\u0644\u0645\u0646\u0681\u064A \u0627\u062E\u062A\u0644\u0627\u0641\u0627\u062A / \u062F {\u0648\u0627\u06A9} \u0633\u06CC\u0627\u0644\u064A", t1: 165.16 }, { id: "S3.f", w: 351, t: 165.16, head: "\u0647\u0631\u0647 \u0689\u0644\u0647 \u067E\u0647 \u0685\u0648 \u0628\u0631\u062E\u0648 / {\u0648\u06D0\u0634\u0644} \u06A9\u06D0\u0696\u064A", t1: 169.455 }, { id: "S4", w: 359, t: 169.455, head: "\u062F \u0627\u0646\u0634\u0639\u0627\u0628\u0648\u0646\u0648 \u0627\u0633\u0627\u0633\u064A / {\u0639\u0648\u0627\u0645\u0644} \u0685\u0647 \u062F\u064A\u061F", t1: 173.649 }, { id: "S4.a", w: 367, t: 173.649, head: null, t1: 180.395 }, { id: "S4.1", w: 382, t: 180.395, head: "\u062F \u0645\u0634\u0631\u062A\u0627\u0628\u0647 \u0627\u0648 \u0648\u0627\u06A9 / \u067E\u0631 \u0633\u0631 {\u0633\u06CC\u0627\u0644\u064A}", t1: 183.325 }, { id: "S4.2", w: 390, t: 183.325, head: "\u0645\u0627\u0644\u064A \u0627\u0645\u06A9\u0627\u0646\u0627\u062A \u0627\u0648 / \u0628\u0647\u0631\u0646\u06CD {\u0645\u0631\u0633\u062A\u06D0}", t1: 188.14 }, { id: "S4.3", w: 400, t: 188.14, head: "\u0634\u062E\u0635\u064A \u06AB\u067C\u06D0 \u0627\u0648 / \u0633\u06CC\u0627\u0633\u064A {\u0646\u0641\u0648\u0630}", t1: 191.84 }, { id: "S4.4", w: 408, t: 191.84, head: "\u0644\u0647 \u0628\u0647\u0631\u0646\u06CC\u0648 \u0647\u06D0\u0648\u0627\u062F\u0648\u0646\u0648 / \u0633\u0631\u0647 {\u0627\u0693\u06CC\u06A9\u06D0}", t1: 198 }, { id: "S4.5", w: 420, t: 198, head: "\u06AB\u0689\u0647 \u062A\u06AB\u0644\u0627\u0631\u0647 \u0627\u0648 / \u0645\u062A\u0642\u0627\u0628\u0644 {\u0628\u0627\u0648\u0631}", t1: 202.12 }, { id: "S4.b", w: 427, t: 202.12, head: "\u062F \u06CC\u0648\u06D0 \u0648\u0627\u062D\u062F\u06D0 \u062C\u0628\u0647\u06D0 / \u067E\u0631 {\u0681\u0627\u06CC}", t1: 207.82 }, { id: "S4.c", w: 441, t: 207.82, head: "\u0628\u06D0\u0644\u0627\u0628\u06D0\u0644 {\u06A9\u0648\u0686\u0646\u064A} / \u062C\u0631\u06CC\u0627\u0646\u0648\u0646\u0647", t1: 211.42 }, { id: "S5", w: 446, t: 211.42, head: "\u0633\u06CC\u0627\u0633\u064A \u0641\u0639\u0627\u0644\u06CC\u062A\u0648\u0646\u0647 / \u0627\u0648 {\u067E\u0627\u06CC\u0644\u06D0}", t1: 215.67 }, { id: "S5.a", w: 453, t: 215.67, head: "\u067E\u0647 \u0627\u0639\u0644\u0627\u0645\u06CC\u0648 \u0627\u0648 / {\u063A\u0648\u0646\u0689\u0648} \u06A9\u06D0", t1: 219.97 }, { id: "S5.b", w: 463, t: 219.97, head: "\u062F \u0633\u06CC\u0627\u0633\u064A {\u0628\u062F\u0644\u0648\u0646} / \u062E\u0628\u0631\u06D0", t1: 224.675 }, { id: "S5.c", w: 475, t: 224.675, head: "\u062E\u0648 \u0698\u0648\u0631 {\u0627\u062E\u062A\u0644\u0627\u0641\u0627\u062A} / \u0644\u0627 \u0647\u0645 \u062F\u0648\u0627\u0645 \u0644\u0631\u064A", t1: 232.37 }, { id: "S5.d", w: 491, t: 232.37, head: "\u062F \u0639\u0645\u0644\u064A {\u067E\u0627\u06CC\u0644\u0648} / \u067E\u0631 \u0681\u0627\u06CC", t1: 236.545 }, { id: "S5.e", w: 499, t: 236.545, head: "\u062F \u0646\u0648\u06CC\u0648 \u0689\u0644\u0648 \u062C\u0648\u0693\u06D0\u062F\u0644 / \u0627\u0648 {\u062C\u0644\u0627} \u06A9\u06D0\u062F\u0644", t1: 245.578 }, { id: "S5.f", w: 518, t: 245.578, head: "\u062F \u0628\u0647\u0631\u0646\u06CC\u0648 \u0647\u06D0\u0648\u0627\u062F\u0648\u0646\u0648 / {\u0645\u0644\u0627\u062A\u0693} \u0627\u0648 \u0646\u0641\u0648\u0630", t1: 256.132 }, { id: "S6", w: 544, t: 256.132, head: "{\u067E\u0627\u06CC\u0644\u0647}", t1: 257.94 }, { id: "S6.a", w: 545, t: 257.94, head: "\u062F \u0646\u0648\u06D0 \u062C\u0628\u0647\u06D0 \u0627\u0639\u0644\u0627\u0646 / \u062F \u0627\u0646\u0634\u0639\u0627\u0628\u0648\u0646\u0648 {\u062F\u0648\u0627\u0645}", t1: 266.763 }, { id: "S6.b", w: 566, t: 266.763, head: "\u0646\u0648\u064A \u0646\u0648\u0645\u0648\u0646\u0647\u060C \u0646\u0648\u06D0 \u062C\u0628\u0647\u06D0 / \u062A\u06A9\u0631\u0627\u0631\u064A {\u0634\u0639\u0627\u0631\u0648\u0646\u0647}", t1: 273.17 }, { id: "S6.c", w: 574, t: 273.17, head: "\u062E\u0648 \u062E\u067E\u0644\u0645\u0646\u0681\u064A / {\u0627\u062E\u062A\u0644\u0627\u0641\u0627\u062A}", t1: 275.245 }, { id: "S6.d", w: 577, t: 275.245, head: "\u062F \u0646\u0641\u0648\u0630 \u0633\u06CC\u0627\u0644\u06CD / \u062F \u06AB\u0689\u06D0 \u062A\u06AB\u0644\u0627\u0631\u06D0 {\u0646\u0634\u062A\u0648\u0627\u0644\u06CC}", t1: 279.243 }, { id: "S6.e", w: 585, t: 279.243, head: "\u0644\u0627 \u0647\u0645 {\u0627\u0633\u0627\u0633\u064A} / \u0633\u062A\u0648\u0646\u0632\u06D0", t1: 286.369146 }], words: [["\u067E\u0647", 0.08, 0.43, 0, 0], ["\u0645\u0642\u0627\u0648\u0645\u062A", 0.52, 1.05, 0, 0], ["\u062C\u0628\u0647\u0647", 1.012, 1.398, 0, 0], ["\u06A9\u06D0", 1.35, 1.566, 0, 0], ["\u062A\u0627\u0632\u0647", 1.522, 1.968, 0, 0], ["\u0627\u0646\u0634\u0639\u0627\u0628\u061B", 1.976, 2.794, 0, 0], ["\u0639\u0628\u062F\u0627\u0644\u062D\u0641\u06CC\u0638", 3.537, 4.413, 0, 1], ["\u0645\u0646\u0635\u0648\u0631", 4.374, 4.856, 0, 1], ["\u0647\u0645", 4.83, 5.08, 0, 1], ["\u0644\u0627\u0631", 5.087, 5.528, 0, 1], ["\u062C\u0644\u0627", 5.677, 5.993, 0, 1], ["\u06A9\u0693\u0647", 5.957, 6.273, 0, 1], ["\u062F", 7.11, 7.24, 1, 2], ["\u0627\u062D\u0645\u062F", 7.47, 7.997, 1, 2], ["\u0645\u0633\u0639\u0648\u062F", 7.955, 8.355, 1, 2], ["\u0644\u0647", 8.34, 8.54, 1, 2], ["\u062C\u0628\u0647\u06D0", 8.48, 9.032, 1, 2], ["\u0628\u06D0\u0644\u062A\u0648\u0646\u061B", 9.043, 9.907, 1, 2], ["\u062F", 10.045, 10.175, 1, 3], ["\u0645\u062E\u0627\u0644\u0641\u06CC\u0646\u0648", 10.671, 11.38, 1, 3], ["\u067E\u0647", 11.332, 11.504, 1, 3], ["\u0644\u06CC\u06A9\u0648", 11.416, 11.798, 1, 3], ["\u06A9\u06D0", 11.815, 12.419, 1, 3], ["\u062F", 12.324, 12.454, 1, 3], ["\u0627\u062E\u062A\u0644\u0627\u0641\u0627\u062A\u0648", 12.36, 13.267, 1, 3], ["\u0646\u0648\u06CC", 13.297, 13.828, 1, 3], ["\u067E\u0693\u0627\u0648", 13.885, 14.345, 1, 3], ["\u062F", 15.44, 15.57, 2, 4], ["\u0627\u062D\u0645\u062F", 15.86, 16.517, 2, 4], ["\u0645\u0633\u0639\u0648\u062F", 16.492, 16.877, 2, 4], ["\u067E\u0647", 16.83, 17.041, 2, 4], ["\u0645\u0634\u0631\u06CD", 16.992, 17.377, 2, 4], ["\u062F", 17.34, 17.47, 2, 4], ["\u0634\u0631", 17.535, 17.755, 2, 4], ["\u0627\u0648", 17.67, 17.845, 2, 4], ["\u0641\u0633\u0627\u062F", 17.805, 18.295, 2, 4], ["\u0627\u0693\u0648\u0646\u062F", 18.246, 18.664, 2, 4], ["\u0645\u0642\u0627\u0648\u0645\u062A", 18.616, 19.114, 2, 4], ["\u062C\u0628\u0647\u06D0", 19.07, 19.442, 2, 4], ["\u067E\u062E\u0648\u0627\u0646\u064A", 19.395, 19.93, 2, 4], ["\u0645\u062E\u06A9\u069A", 19.882, 20.345, 2, 4], ["\u063A\u0693\u064A", 20.337, 20.813, 2, 4], ["\u0639\u0628\u062F\u0627\u0644\u062D\u0641\u06CC\u0638", 20.824, 21.826, 2, 4], ["\u0645\u0646\u0635\u0648\u0631\u060C", 21.798, 22.312, 2, 4], ["\u0644\u0647", 22.277, 22.453, 2, 4], ["\u06CC\u0627\u062F\u06D0", 22.37, 22.76, 2, 4], ["\u062C\u0628\u0647\u06D0", 22.715, 23.116, 2, 4], ["\u0685\u062E\u0647", 23.077, 23.393, 2, 4], ["\u062A\u0631", 23.355, 23.575, 2, 4], ["\u062C\u0644\u0627", 23.535, 23.845, 2, 4], ["\u06A9\u06D0\u062F\u0648", 23.805, 24.09, 2, 4], ["\u0648\u0631\u0648\u0633\u062A\u0647\u060C", 24.015, 24.56, 2, 4], ["\u062F", 24.685, 24.815, 2, 4], ["\xAB\u0645\u0642\u0627\u0648\u0645\u062A", 25.382, 25.928, 2, 4], ["\u0627\u0633\u0644\u0627\u0645\u064A", 25.888, 26.402, 2, 4], ["\u062C\u0628\u0647\u06D0\xBB", 26.357, 26.779, 2, 4], ["\u067E\u0647", 26.75, 26.985, 2, 4], ["\u0646\u0648\u0645", 26.96, 27.21, 2, 4], ["\u062F", 27.315, 27.445, 2, 4], ["\u06CC\u0648\u0647", 27.97, 28.22, 2, 4], ["\u0646\u0648\u064A", 28.13, 28.42, 2, 4], ["\u062C\u0631\u06CC\u0627\u0646", 28.368, 28.802, 2, 4], ["\u062F", 28.77, 28.9, 2, 4], ["\u062C\u0648\u0693\u06D0\u062F\u0648", 28.995, 29.635, 2, 4], ["\u0627\u0639\u0644\u0627\u0646", 29.695, 30.583, 2, 4], ["\u06A9\u0693\u06CC", 30.642, 31.151, 2, 4], ["\u062F\u06CC.", 31.211, 31.53, 2, 4], ["\u062F\u0627", 31.59, 32.08, 3, 5], ["\u0627\u0642\u062F\u0627\u0645", 32.172, 32.638, 3, 5], ["\u0644\u0647", 32.668, 33.032, 3, 5], ["\u0627\u062D\u0645\u062F", 32.981, 33.502, 3, 5], ["\u0645\u0633\u0639\u0648\u062F", 33.532, 33.918, 3, 5], ["\u0633\u0631\u0647", 33.885, 34.18, 3, 5], ["\u062F", 34.105, 34.235, 3, 5], ["\u0646\u0648\u0645\u0648\u0693\u064A", 34.215, 34.8, 3, 5], ["\u062F", 34.875, 35.005, 3, 5], ["\u0698\u0648\u0631\u0648", 35.223, 35.89, 3, 5], ["\u0627\u062E\u062A\u0644\u0627\u0641\u0627\u062A\u0648", 35.87, 36.66, 3, 5], ["\u067E\u0647", 36.635, 36.854, 3, 5], ["\u062F\u0648\u0627\u0645", 36.812, 37.198, 3, 5], ["\u06A9\u06D0", 37.16, 37.387, 3, 5], ["\u0634\u0648\u06CC", 37.353, 37.72, 3, 5], ["\u0627\u0648", 37.74, 38.21, 3, 5], ["\u062F", 38.295, 38.425, 3, 5], ["\u062F\u0648\u06CC", 38.457, 38.693, 3, 5], ["\u067E\u0647", 38.63, 38.8, 3, 5], ["\u0644\u06CC\u06A9\u0648", 38.71, 39.08, 3, 5], ["\u06A9\u06D0", 39.045, 39.32, 3, 5], ["\u062F", 39.335, 39.465, 3, 5], ["\u06CC\u0648\u0647", 39.755, 40.02, 3, 5], ["\u0628\u0644", 39.935, 40.155, 3, 5], ["\u0627\u0646\u0634\u0639\u0627\u0628", 40.106, 40.777, 3, 5], ["\u069A\u06A9\u0627\u0631\u0646\u062F\u0648\u064A\u064A", 40.788, 41.711, 3, 5], ["\u06A9\u0648\u064A.", 41.661, 41.997, 3, 5], ["\u062F", 43.09, 43.22, 4, 6], ["\u0628\u06D0\u0644\u062A\u0648\u0646", 43.66, 44.09, 4, 6], ["\u062A\u0631", 44.048, 44.292, 4, 6], ["\u0634\u0627", 44.278, 44.522, 4, 6], ["\u0639\u0648\u0627\u0645\u0644:", 44.55, 45.48, 4, 6], ["\u062F", 45.77, 45.9, 5, 7], ["\u0639\u0628\u062F\u0627\u0644\u062D\u0641\u06CC\u0638", 46.41, 47.408, 5, 7], ["\u0645\u0646\u0635\u0648\u0631", 47.356, 47.854, 5, 7], ["\u0627\u0648", 47.787, 47.98, 5, 7], ["\u0627\u062D\u0645\u062F", 47.968, 48.322, 5, 7], ["\u0645\u0633\u0639\u0648\u062F", 48.272, 48.658, 5, 7], ["\u062A\u0631\u0645\u0646\u0681", 48.615, 49.08, 5, 7], ["\u0627\u062E\u062A\u0644\u0627\u0641\u0627\u062A", 49.031, 49.739, 5, 7], ["\u06CC\u0648\u0627\u0632\u06D0", 49.702, 50.248, 5, 7], ["\u062F", 50.345, 50.475, 5, 7], ["\u0645\u0634\u0631\u062A\u0627\u0628\u0647", 50.91, 51.52, 5, 7], ["\u067E\u0631", 51.475, 51.695, 5, 7], ["\u0645\u0648\u0636\u0648\u0639", 51.652, 52.118, 5, 7], ["\u0646\u0647", 52.09, 52.28, 5, 7], ["\u062F\u064A", 52.21, 52.46, 5, 7], ["\u0631\u0627\u063A\u0644\u064A\u060C", 52.45, 52.977, 5, 7], ["\u0628\u0644\u06A9\u06D0", 53.032, 54.018, 5, 7], ["\u062F", 54.1, 54.23, 5, 7], ["\u0628\u0647\u0631\u0646\u06CC\u0648", 54.343, 54.956, 5, 7], ["\u0627\u0693\u06CC\u06A9\u0648", 54.903, 55.341, 5, 7], ["\u0627\u0648", 55.43, 55.92, 5, 7], ["\u0633\u06CC\u0627\u0633\u064A", 56.022, 56.568, 5, 7], ["\u062A\u06AB\u0644\u0627\u0631\u0648", 56.533, 57.097, 5, 7], ["\u0645\u0648\u0636\u0648\u0639", 57.05, 57.5, 5, 7], ["\u0647\u0645", 57.455, 57.675, 5, 7], ["\u062F", 57.78, 57.91, 5, 7], ["\u062F\u0648\u06CC", 58.392, 58.69, 5, 7], ["\u062A\u0631\u0645\u0646\u0681", 58.644, 59.133, 5, 7], ["\u062F", 59.09, 59.22, 5, 7], ["\u0646\u0627\u0646\u062F\u0631\u06CC\u0648", 59.252, 60.005, 5, 7], ["\u0628\u0631\u062E\u0647", 60.014, 60.564, 5, 7], ["\u062F\u0647.", 60.518, 60.816, 5, 7], ["\u0647\u0646\u062F\u0648\u06A9\u0634\u200C\u063A\u0696", 62.48, 63.755, 6, 8], ["\u062A\u0647", 63.715, 64.415, 6, 8], ["\u062F", 64.376, 64.506, 6, 8], ["\u0631\u0633\u06D0\u062F\u0644\u0648", 64.467, 64.963, 6, 8], ["\u0645\u0639\u0644\u0648\u0645\u0627\u062A\u0648", 64.902, 65.488, 6, 8], ["\u0644\u0647", 65.435, 65.61, 6, 8], ["\u0645\u062E\u06D0\u060C", 65.525, 65.835, 6, 8], ["\u0644\u0647", 65.792, 65.95, 6, 8], ["\u0627\u06CC\u0631\u0627\u0646", 65.848, 66.258, 6, 8], ["\u0633\u0631\u0647", 66.227, 66.583, 6, 8], ["\u062F", 66.68, 66.81, 6, 8], ["\u0627\u062D\u0645\u062F", 67.222, 67.548, 6, 8], ["\u0645\u0633\u0639\u0648\u062F", 67.495, 67.895, 6, 8], ["\u062F", 67.85, 67.98, 6, 8], ["\u0627\u0693\u06CC\u06A9\u0648", 67.93, 68.38, 6, 8], ["\u062E\u0631\u0627\u0628\u06D0\u062F\u0644", 68.339, 69.051, 6, 8], ["\u0627\u0648", 69.17, 69.7, 6, 8], ["\u0644\u0647", 69.807, 69.975, 6, 8], ["\u067E\u0627\u06A9\u0633\u062A\u0627\u0646", 69.882, 70.462, 6, 8], ["\u0633\u0631\u0647", 70.417, 70.733, 6, 8], ["\u062F", 70.682, 70.812, 6, 8], ["\u0627\u0693\u06CC\u06A9\u0648", 70.745, 71.128, 6, 8], ["\u067E\u0647", 71.072, 71.245, 6, 8], ["\u0627\u0693\u0647", 71.158, 72.025, 6, 8], ["\u062F", 72.002, 72.132, 6, 8], ["\u062F\u0648\u0627\u0693\u0648", 72.108, 72.542, 6, 8], ["\u0644\u0648\u0631\u0648", 72.488, 72.842, 6, 8], ["\u0627\u062E\u062A\u0644\u0627\u0641\u0627\u062A\u060C", 72.794, 73.536, 6, 8], ["\u062F", 73.625, 73.755, 6, 8], ["\u062F\u0648\u06CC", 74.194, 74.5, 6, 8], ["\u062A\u0631\u0645\u0646\u0681", 74.458, 74.953, 6, 8], ["\u062F", 74.91, 75.04, 6, 8], ["\u0628\u062D\u0631\u0627\u0646\u064A", 75.072, 75.618, 6, 8], ["\u0648\u0636\u0639\u06CC\u062A", 75.582, 76.028, 6, 8], ["\u0644\u0647", 76.01, 76.26, 6, 8], ["\u0645\u0647\u0645\u0648", 76.268, 76.862, 6, 8], ["\u0639\u0648\u0627\u0645\u0644\u0648", 76.872, 77.618, 6, 8], ["\u0685\u062E\u0647", 77.605, 78.065, 6, 8], ["\u062F\u064A.", 78.21, 78.574, 6, 8], ["\u062F", 78.679, 78.809, 7, 9], ["\u0631\u0627\u067E\u0648\u0631\u0648\u0646\u0648", 78.913, 79.477, 7, 9], ["\u0644\u0647", 79.44, 79.62, 7, 9], ["\u0645\u062E\u06D0\u060C", 79.54, 79.87, 7, 9], ["\u0644\u0647", 79.864, 80.043, 7, 9], ["\u0627\u06CC\u0631\u0627\u0646", 79.963, 80.586, 7, 9], ["\u0633\u0631\u0647", 80.59, 80.891, 7, 9], ["\u062F", 80.812, 80.942, 7, 9], ["\u0627\u0693\u06CC\u06A9\u0648", 80.895, 81.358, 7, 9], ["\u0644\u0647", 81.315, 81.49, 7, 9], ["\u062E\u0631\u0627\u0628\u06D0\u062F\u0648", 81.405, 82.03, 7, 9], ["\u0648\u0631\u0648\u0633\u062A\u0647", 81.934, 82.47, 7, 9], ["\u062F", 82.485, 82.615, 7, 9], ["\u0627\u062D\u0645\u062F", 83.053, 83.438, 7, 9], ["\u0645\u0633\u0639\u0648\u062F", 83.402, 83.848, 7, 9], ["\u0645\u0627\u0644\u064A", 83.822, 84.268, 7, 9], ["\u0645\u0644\u0627\u062A\u0693", 84.228, 84.662, 7, 9], ["\u0647\u0645", 84.625, 84.865, 7, 9], ["\u0644\u0647", 84.883, 85.106, 7, 9], ["\u0633\u062A\u0648\u0646\u0632\u0648", 85.069, 86.127, 7, 9], ["\u0633\u0631\u0647", 86.145, 86.452, 7, 9], ["\u0645\u062E", 86.39, 86.68, 7, 9], ["\u0634\u0648\u06CC", 86.71, 87.307, 7, 9], ["\u062F\u06CC.", 87.325, 88.509, 7, 9], ["\u0644\u0647", 89.434, 89.608, 8, 10], ["\u0639\u0628\u062F\u0627\u0644\u062D\u0641\u06CC\u0638", 89.522, 90.356, 8, 10], ["\u0645\u0646\u0635\u0648\u0631", 90.31, 90.76, 8, 10], ["\u0633\u0631\u0647", 90.737, 91.133, 8, 10], ["\u067E\u0647", 91.205, 91.566, 8, 10], ["\u0646\u0648\u06D0", 91.667, 92.023, 8, 10], ["\u0627\u0639\u0644\u0627\u0646", 91.928, 92.31, 8, 10], ["\u0634\u0648\u06D0", 92.272, 92.546, 8, 10], ["\u062C\u0628\u0647\u0647", 92.468, 92.869, 8, 10], ["\u06A9\u06D0", 92.816, 93.062, 8, 10], ["\u063A\u0644\u0627\u0645\u200C\u0627\u0644\u062F\u06CC\u0646", 93.044, 93.777, 8, 10], ["\u06A9\u0644\u0627\u0646\u062A\u0631\u064A\u060C", 93.714, 94.376, 8, 10], ["\u0642\u0648\u0645\u0627\u0646\u062F\u0627\u0646", 94.363, 95.367, 8, 10], ["\u0645\u062D\u0645\u062F", 95.358, 95.772, 8, 10], ["\u0646\u0628\u064A", 95.73, 96.02, 8, 10], ["\u0628\u06CC\u0627\u0646", 95.98, 96.41, 8, 10], ["\u0627\u0648", 96.515, 97.015, 8, 10], ["\u062C\u0646\u0631\u0627\u0644", 97.114, 97.596, 8, 10], ["\u0627\u062D\u0645\u062F", 97.555, 97.955, 8, 10], ["\u062E\u0627\u0646", 97.913, 98.217, 8, 10], ["\u063A\u0648\u0631\u064A", 98.185, 98.645, 8, 10], ["\u062F", 98.755, 98.885, 8, 10], ["\u062A\u0634", 99.373, 99.63, 8, 10], ["\u067E\u0647", 99.627, 99.816, 8, 10], ["\u0646\u0648\u0645", 99.745, 99.985, 8, 10], ["\u0634\u0648\u0631\u0627", 99.97, 100.46, 8, 10], ["\u063A\u0693\u064A", 100.503, 101.087, 8, 10], ["\u067C\u0627\u06A9\u0644", 101.088, 101.55, 8, 10], ["\u0634\u0648\u064A.", 101.53, 101.9, 8, 10], ["\u062F", 102.135, 102.265, 9, 11], ["\u0639\u0628\u062F\u0627\u0644\u062D\u0641\u06CC\u0638", 103.079, 103.671, 9, 11], ["\u0645\u0646\u0635\u0648\u0631", 103.614, 104.096, 9, 11], ["\u067E\u062E\u0648\u0627\u0646\u06CD", 104.135, 104.961, 9, 11], ["\u0633\u06CC\u0627\u0633\u064A", 104.914, 105.556, 9, 11], ["\u0633\u0627\u0628\u0642\u0647:", 105.58, 106.43, 9, 11], ["\u0639\u0628\u062F\u0627\u0644\u062D\u0641\u06CC\u0638", 108.07, 109.16, 10, 12], ["\u0645\u0646\u0635\u0648\u0631", 109.136, 109.634, 10, 12], ["\u062F", 109.61, 109.74, 10, 12], ["\u0627\u062D\u0645\u062F", 109.82, 110.13, 10, 12], ["\u0634\u0627\u0647", 110.019, 110.188, 10, 12], ["\u0645\u0633\u0639\u0648\u062F", 110.078, 110.492, 10, 12], ["\u0644\u0647", 110.478, 110.676, 10, 12], ["\u0646\u0696\u062F\u06D0", 110.614, 111.152, 10, 12], ["\u0645\u0644\u06AB\u0631\u0648", 111.156, 111.814, 10, 12], ["\u0648", 111.83, 111.96, 10, 12], ["\u0627\u0648", 112.115, 112.655, 10, 12], ["\u062F", 112.776, 112.906, 10, 12], ["\u0627\u0648\u0696\u062F\u06D0", 112.822, 113.274, 10, 12], ["\u0645\u0648\u062F\u06D0", 113.235, 113.635, 10, 12], ["\u0644\u067E\u0627\u0631\u0647", 113.592, 114.058, 10, 12], ["\u06CC\u06D0", 113.955, 114.113, 10, 12], ["\u062F", 114.01, 114.14, 10, 12], ["\u0645\u0633\u0639\u0648\u062F", 114.175, 114.575, 10, 12], ["\u0628\u0646\u0633\u067C", 114.55, 115.046, 10, 12], ["\u0645\u0634\u0631\u064A", 115.042, 115.607, 10, 12], ["\u06A9\u0693\u06D0", 115.592, 115.939, 10, 12], ["\u062F\u0647.", 115.94, 116.17, 10, 12], ["\u0646\u0648\u0645\u0648\u0693\u06CC", 116.196, 117.211, 10, 13], ["\u062F", 117.33, 117.46, 10, 13], ["\u0645\u0642\u0627\u0648\u0645\u062A", 117.924, 118.486, 10, 13], ["\u062C\u0628\u0647\u06D0", 118.45, 118.819, 10, 13], ["\u062F", 118.768, 118.898, 10, 13], ["\u0627\u06CC\u0631\u0627\u0646", 118.806, 119.202, 10, 13], ["\u0645\u06D0\u0634\u062A\u0648", 119.15, 119.6, 10, 13], ["\u062F\u0641\u062A\u0631\u0648\u0646\u0648", 119.551, 120.179, 10, 13], ["\u0627\u0648", 120.26, 120.73, 10, 13], ["\u0633\u06CC\u0627\u0633\u064A", 120.828, 121.422, 10, 13], ["\u0628\u0647\u06CC\u0631\u0648\u0646\u0648", 121.386, 121.944, 10, 13], ["\u0641\u0639\u0627\u0644", 121.91, 122.4, 10, 13], ["\u063A\u0693\u06CC", 122.437, 122.673, 10, 13], ["\u0648.", 122.597, 122.727, 10, 13], ["\u062F", 123.9, 124, 10, 14], ["\u0647\u063A\u0647", 124, 124.35, 10, 14], ["\u062C\u0644\u0627", 124.35, 124.6, 10, 14], ["\u06A9\u06D0\u062F\u0644", 124.6, 125, 10, 14], ["\u067E\u0647", 125.4, 125.55, 10, 14], ["\u06CC\u0627\u062F\u0647", 125.55, 125.85, 10, 14], ["\u062C\u0628\u0647\u0647", 125.85, 126.15, 10, 14], ["\u06A9\u06D0", 126.15, 126.3, 10, 14], ["\u062F", 126.3, 126.4, 10, 14], ["\u0645\u0648\u062C\u0648\u062F\u0648", 126.4, 126.95, 10, 14], ["\u0627\u062E\u062A\u0644\u0627\u0641\u0627\u062A\u0648", 126.95, 127.75, 10, 14], ["\u06CC\u0648\u0647", 128.2, 128.45, 10, 14], ["\u0628\u0644\u0647", 128.45, 128.7, 10, 14], ["\u069A\u06A9\u0627\u0631\u0647", 128.7, 129.3, 10, 14], ["\u0628\u06D0\u0644\u06AB\u0647", 129.7, 130.15, 10, 14], ["\u062F\u0647.", 130.15, 130.45, 10, 14], ["\u0646\u0648\u06D0", 131.133, 131.597, 11, 15], ["\u062C\u0628\u0647\u06D0", 131.61, 132.102, 11, 15], ["\u0627\u0648", 132.095, 132.595, 11, 15], ["\u067E\u062E\u0648\u0627\u0646\u06CD", 132.697, 133.314, 11, 15], ["\u0685\u06D0\u0631\u06D0:", 133.297, 133.952, 11, 15], ["\u067E\u0647", 133.966, 134.152, 12, 16], ["\u062A\u06D0\u0631\u0648", 134.078, 134.544, 12, 16], ["\u067E\u0646\u0681\u0648", 134.879, 135.767, 12, 16], ["\u06A9\u0644\u0648\u0646\u0648", 135.75, 136.2, 12, 16], ["\u06A9\u06D0", 136.14, 136.335, 12, 16], ["\u062F", 136.27, 136.4, 12, 16], ["\u0627\u0641\u063A\u0627\u0646", 136.41, 136.7, 12, 16], ["\u062D\u06A9\u0648\u0645\u062A", 136.636, 137.134, 12, 16], ["\u062F", 137.08, 137.21, 12, 16], ["\u0645\u062E\u0627\u0644\u0641\u06CC\u0646\u0648", 137.214, 137.956, 12, 16], ["\u0644\u0647", 137.92, 138.1, 12, 16], ["\u0644\u0648\u0631\u064A", 138.02, 138.45, 12, 16], ["\u062F", 139.055, 139.185, 12, 16], ["\u0628\u06D0\u0644\u0627\u0628\u06D0\u0644\u0648", 139.171, 139.799, 12, 16], ["\u0646\u0627\u0686\u06CC\u0632\u0647", 139.754, 140.286, 12, 16], ["\u0633\u06CC\u0627\u0633\u064A", 140.206, 140.784, 12, 16], ["\u0627\u0648", 140.747, 141.087, 12, 16], ["\u067E\u0648\u0681\u064A", 141.168, 141.93, 12, 16], ["\u062C\u0648\u0693\u069A\u062A\u0648\u0646\u0648", 141.91, 142.6, 12, 16], ["\u062F", 142.535, 142.665, 12, 16], ["\u062C\u0648\u0693\u06D0\u062F\u0648", 142.65, 143.16, 12, 16], ["\u06AB\u06BC", 143.18, 143.49, 12, 16], ["\u0627\u0639\u0644\u0627\u0646\u0648\u0646\u0647", 143.515, 144.98, 12, 16], ["\u0634\u0648\u064A", 144.92, 145.19, 12, 16], ["\u062F\u064A.", 145.13, 145.652, 12, 16], ["\u062F", 145.915, 146.045, 13, 17], ["\u062F\u063A\u0648", 146.045, 146.435, 13, 17], ["\u062C\u0648\u0693\u069A\u062A\u0648\u0646\u0648", 146.406, 147.04, 13, 17], ["\u0646\u0648\u0645\u0648\u0646\u0647", 146.987, 147.378, 13, 17], ["\u0627\u0648", 147.284, 147.45, 13, 17], ["\u0634\u0639\u0627\u0631\u0648\u0646\u0647", 147.516, 148.767, 13, 17], ["\u0628\u062F\u0644\u06D0\u0696\u064A\u060C", 148.75, 149.48, 13, 17], ["\u062E\u0648", 149.68, 150.27, 13, 17], ["\u0645\u0634\u0631\u064A", 150.43, 150.8, 13, 17], ["\u06CC\u06D0", 150.73, 150.92, 13, 17], ["\u0644\u0627", 150.917, 151.113, 13, 17], ["\u0647\u0645", 151.05, 151.313, 13, 17], ["\u0647\u0645\u0627\u063A\u0647", 151.314, 151.956, 13, 17], ["\u067E\u062E\u0648\u0627\u0646\u06CD", 151.931, 152.559, 13, 17], ["\u062A\u0648\u0631\u06D0", 152.552, 153.177, 13, 17], ["\u0633\u06CC\u0627\u0633\u064A", 153.242, 154.268, 13, 17], ["\u0627\u0648", 154.425, 154.905, 13, 17], ["\u067E\u0648\u0681\u064A", 155.02, 155.57, 13, 17], ["\u0685\u06D0\u0631\u06D0", 155.595, 156.235, 13, 17], ["\u06A9\u0648\u064A.", 156.24, 156.67, 13, 17], ["\u062F", 157.215, 157.345, 13, 18], ["\u062E\u067E\u0644\u0645\u0646\u0681\u064A", 157.71, 158.32, 13, 18], ["\u0627\u062E\u062A\u0644\u0627\u0641\u0627\u062A\u0648\u060C", 158.273, 159.097, 13, 18], ["\u062F", 159.195, 159.325, 13, 18], ["\u0648\u0627\u06A9", 159.803, 160.147, 13, 18], ["\u0627\u0648", 160.073, 160.26, 13, 18], ["\u0645\u0627\u0644\u064A", 160.232, 160.618, 13, 18], ["\u0627\u0645\u06A9\u0627\u0646\u0627\u062A\u0648", 160.529, 161.18, 13, 18], ["\u067E\u0631", 161.147, 161.392, 13, 18], ["\u0633\u0631", 161.377, 161.622, 13, 18], ["\u062F", 161.745, 161.875, 13, 18], ["\u0633\u06CC\u0627\u0644\u06CC\u0648", 162.383, 163.091, 13, 18], ["\u0627\u0648", 163.005, 163.205, 13, 18], ["\u062F", 163.15, 163.28, 13, 18], ["\u06AB\u0689\u06D0", 163.302, 163.628, 13, 18], ["\u062A\u06AB\u0644\u0627\u0631\u06D0", 163.57, 164.1, 13, 18], ["\u062F", 164.04, 164.17, 13, 18], ["\u0646\u0634\u062A\u0648\u0627\u0644\u064A", 164.169, 164.761, 13, 18], ["\u0644\u0647", 164.71, 164.88, 13, 18], ["\u0627\u0645\u0644\u0647\u060C", 164.79, 165.185, 13, 18], ["\u0647\u0631\u0647", 165.16, 165.65, 13, 18], ["\u0689\u0644\u0647", 165.7, 166.174, 13, 18], ["\u067E\u0647", 166.207, 166.453, 13, 18], ["\u0685\u0648", 166.437, 166.682, 13, 18], ["\u0646\u0648\u0631\u0648", 166.652, 167.038, 13, 18], ["\u0628\u0631\u062E\u0648", 167.012, 167.517, 13, 18], ["\u0648\u06D0\u0634\u0644", 167.545, 168.245, 13, 18], ["\u06A9\u06D0\u0696\u064A.", 168.265, 168.725, 13, 18], ["\u062F", 169.455, 169.585, 14, 19], ["\u0645\u062E\u0627\u0644\u0641\u06CC\u0646\u0648", 169.87, 170.56, 14, 19], ["\u062F", 170.495, 170.625, 14, 19], ["\u0627\u0646\u0634\u0639\u0627\u0628\u0648\u0646\u0648", 170.605, 171.225, 14, 19], ["\u0627\u0633\u0627\u0633\u064A", 171.18, 171.71, 14, 19], ["\u0639\u0648\u0627\u0645\u0644", 171.67, 172.12, 14, 19], ["\u0685\u0647", 172.14, 172.71, 14, 19], ["\u062F\u064A\u061F", 173.22, 173.565, 14, 19], ["\u062F", 173.649, 173.779, 15, 20], ["\u0645\u062E\u0627\u0644\u0641\u0648", 173.864, 174.45, 15, 20], ["\u0689\u0644\u0648", 174.413, 174.677, 15, 20], ["\u062A\u0631\u0645\u0646\u0681", 174.628, 175.142, 15, 20], ["\u062F", 175.265, 175.395, 15, 20], ["\u067E\u0631\u0644\u0647\u200C\u067E\u0633\u06D0", 175.935, 176.58, 15, 20], ["\u0627\u0646\u0634\u0639\u0627\u0628\u0648\u0646\u0648", 176.5, 177.225, 15, 20], ["\u062A\u0631", 177.19, 177.42, 15, 20], ["\u0634\u0627", 177.39, 177.62, 15, 20], ["\u0685\u0648", 177.8, 178.24, 15, 20], ["\u0645\u0647\u0645", 178.353, 178.697, 15, 20], ["\u0639\u0648\u0627\u0645\u0644", 178.669, 179.189, 15, 20], ["\u0634\u062A\u0647", 179.156, 179.525, 15, 20], ["\u0644\u06A9\u0647", 179.537, 180.213, 15, 20], ["-", 180.163, 180.293, 16, 21], ["\u062F", 180.395, 180.525, 16, 21], ["\u0645\u0634\u0631\u062A\u0627\u0628\u0647", 180.969, 181.681, 16, 21], ["\u0627\u0648", 181.616, 181.81, 16, 21], ["\u0648\u0627\u06A9", 181.793, 182.057, 16, 21], ["\u067E\u0631", 182.026, 182.255, 16, 21], ["\u0633\u0631", 182.235, 182.475, 16, 21], ["\u0633\u06CC\u0627\u0644\u064A.", 182.472, 183.178, 16, 21], ["-", 183.128, 183.258, 17, 22], ["\u062F", 183.325, 183.455, 17, 22], ["\u0645\u0627\u0644\u064A", 183.977, 184.332, 17, 22], ["\u0627\u0645\u06A9\u0627\u0646\u0627\u062A\u0648", 184.281, 184.989, 17, 22], ["\u0627\u0648", 185.05, 185.48, 17, 22], ["\u0628\u0647\u0631\u0646\u06CC\u0648", 185.534, 186.15, 17, 22], ["\u0645\u0631\u0633\u062A\u0648", 186.094, 186.452, 17, 22], ["\u067E\u0631", 186.412, 186.646, 17, 22], ["\u0648\u06D0\u0634", 186.62, 186.958, 17, 22], ["\u0627\u062E\u062A\u0644\u0627\u0641\u0627\u062A.", 186.945, 187.985, 17, 22], ["-", 187.935, 188.065, 18, 23], ["\u062F", 188.14, 188.27, 18, 23], ["\u0634\u062E\u0635\u064A", 188.858, 189.332, 18, 23], ["\u06AB\u067C\u0648", 189.313, 189.657, 18, 23], ["\u0627\u0648", 189.615, 189.815, 18, 23], ["\u0633\u06CC\u0627\u0633\u064A", 189.76, 190.21, 18, 23], ["\u0646\u0641\u0648\u0630", 190.175, 190.635, 18, 23], ["\u063A\u0648\u069A\u062A\u0646\u0647.", 190.647, 191.643, 18, 23], ["-", 191.593, 191.723, 19, 24], ["\u0644\u0647", 191.84, 192.45, 19, 24], ["\u0628\u0647\u0631\u0646\u06CC\u0648", 192.593, 193.154, 19, 24], ["\u0647\u06D0\u0648\u0627\u062F\u0648\u0646\u0648", 193.06, 193.67, 19, 24], ["\u0633\u0631\u0647", 193.624, 193.885, 19, 24], ["\u062F", 193.799, 193.929, 19, 24], ["\u0627\u0693\u06CC\u06A9\u0648", 193.886, 194.366, 19, 24], ["\u0627\u0648", 194.445, 194.905, 19, 24], ["\u0645\u0644\u0627\u062A\u0693", 194.982, 195.445, 19, 24], ["\u067E\u0631", 195.5, 195.75, 19, 24], ["\u0633\u0631", 195.74, 195.99, 19, 24], ["\u0627\u062E\u062A\u0644\u0627\u0641\u0627\u062A.", 195.99, 197.1, 19, 24], ["-", 197.05, 197.18, 20, 25], ["\u062F", 198, 198.13, 20, 25], ["\u06AB\u0689\u06D0", 198.207, 198.502, 20, 25], ["\u062A\u06AB\u0644\u0627\u0631\u06D0", 198.443, 199.007, 20, 25], ["\u0627\u0648", 199.065, 199.485, 20, 25], ["\u0645\u062A\u0642\u0627\u0628\u0644", 199.56, 200.29, 20, 25], ["\u0628\u0627\u0648\u0631", 200.277, 200.752, 20, 25], ["\u0646\u0634\u062A\u0648\u0627\u0644\u06CC.", 200.754, 201.916, 20, 25], ["\u062F", 202.12, 202.25, 21, 26], ["\u062F\u0648\u06CC", 202.93, 203.18, 21, 26], ["\u062A\u0631\u0645\u0646\u0681", 203.126, 203.624, 21, 26], ["\u062F", 203.705, 203.835, 21, 26], ["\u062F\u063A\u0648", 204.243, 204.46, 21, 26], ["\u0627\u062E\u062A\u0644\u0627\u0641\u0627\u062A\u0648", 204.496, 205.23, 21, 26], ["\u0644\u0647", 205.194, 205.358, 21, 26], ["\u0627\u0645\u0644\u0647\u060C", 205.262, 205.646, 21, 26], ["\u062F", 205.633, 205.763, 21, 26], ["\u06CC\u0648\u06D0", 205.767, 206.297, 21, 26], ["\u0648\u0627\u062D\u062F\u06D0", 206.347, 206.813, 21, 26], ["\u062C\u0628\u0647\u06D0", 206.732, 207.177, 21, 26], ["\u067E\u0631", 207.154, 207.392, 21, 26], ["\u0681\u0627\u06CC", 207.37, 207.716, 21, 26], ["\u0628\u06D0\u0644\u0627\u0628\u06D0\u0644", 207.82, 208.832, 21, 26], ["\u06A9\u0648\u0686\u0646\u064A", 208.784, 209.266, 21, 26], ["\u062C\u0631\u06CC\u0627\u0646\u0648\u0646\u0647", 209.216, 209.949, 21, 26], ["\u0631\u0627\u0645\u0646\u0681\u062A\u0647", 209.925, 210.892, 21, 26], ["\u06A9\u06D0\u0696\u064A.", 210.865, 211.265, 21, 26], ["\u062F", 211.42, 211.55, 22, 27], ["\u0645\u062E\u0627\u0644\u0641\u06CC\u0646\u0648", 212.183, 212.92, 22, 27], ["\u0633\u06CC\u0627\u0633\u064A", 212.884, 213.366, 22, 27], ["\u0641\u0639\u0627\u0644\u06CC\u062A\u0648\u0646\u0647", 213.313, 214.053, 22, 27], ["\u0627\u0648", 214.065, 214.565, 22, 27], ["\u067E\u0627\u06CC\u0644\u06D0", 214.685, 215.335, 22, 27], ["\u06CC\u06D0:", 215.36, 215.645, 22, 27], ["\u062F", 215.67, 215.8, 23, 28], ["\u0645\u062E\u0627\u0644\u0641\u0648", 216.528, 217.15, 23, 28], ["\u0689\u0644\u0648", 217.12, 217.41, 23, 28], ["\u0645\u0634\u0631\u0627\u0646", 217.37, 217.8, 23, 28], ["\u067E\u0647", 217.775, 217.96, 23, 28], ["\u062E\u067E\u0644\u0648", 217.885, 218.32, 23, 28], ["\u0627\u0639\u0644\u0627\u0645\u06CC\u0648", 218.256, 218.814, 23, 28], ["\u0627\u0648", 218.895, 219.375, 23, 28], ["\u063A\u0648\u0646\u0689\u0648", 219.47, 219.9, 23, 28], ["\u06A9\u06D0", 219.845, 220.025, 23, 28], ["\u062F", 219.97, 220.1, 23, 28], ["\u0633\u06CC\u0627\u0633\u064A", 220.158, 220.592, 23, 28], ["\u0628\u062F\u0644\u0648\u0646", 220.54, 220.99, 23, 28], ["\u0627\u0648", 221.065, 221.525, 23, 28], ["\u062F", 221.605, 221.735, 23, 28], ["\u0627\u0641\u063A\u0627\u0646\u0633\u062A\u0627\u0646", 221.769, 222.361, 23, 28], ["\u062F", 222.3, 222.43, 23, 28], ["\u0645\u0633\u0627\u06CC\u0644\u0648", 222.47, 223.1, 23, 28], ["\u062F", 223.08, 223.21, 23, 28], ["\u062D\u0644", 223.325, 223.585, 23, 28], ["\u062E\u0628\u0631\u06D0", 223.605, 224.245, 23, 28], ["\u06A9\u0648\u064A\u061B", 224.232, 224.58, 23, 28], ["\u062E\u0648", 224.675, 225.155, 23, 29], ["\u062F", 225.375, 225.505, 23, 29], ["\u062F\u0648\u06CC", 225.93, 226.18, 23, 29], ["\u062A\u0631\u0645\u0646\u0681", 226.126, 226.624, 23, 29], ["\u062F", 226.58, 226.71, 23, 29], ["\u0645\u0634\u0631\u062A\u0627\u0628\u0647", 226.744, 227.406, 23, 29], ["\u0627\u0648", 227.51, 228.02, 23, 29], ["\u062A\u06AB\u0644\u0627\u0631\u0648", 228.13, 228.75, 23, 29], ["\u067E\u0631", 228.702, 228.916, 23, 29], ["\u0633\u0631", 228.87, 229.168, 23, 29], ["\u0698\u0648\u0631", 229.171, 229.525, 23, 29], ["\u0627\u062E\u062A\u0644\u0627\u0641\u0627\u062A", 229.485, 230.245, 23, 29], ["\u0644\u0627", 230.26, 230.49, 23, 29], ["\u0647\u0645", 230.46, 230.79, 23, 29], ["\u062F\u0648\u0627\u0645", 230.875, 231.695, 23, 29], ["\u0644\u0631\u064A.", 231.733, 232.077, 23, 29], ["\u062F", 232.37, 232.5, 24, 30], ["\u0633\u06CC\u0627\u0633\u064A", 233.53, 234.06, 24, 30], ["\u0641\u0639\u0627\u0644\u06CC\u062A\u0648\u0646\u0648", 234.029, 234.741, 24, 30], ["\u062F", 234.805, 234.935, 24, 30], ["\u0639\u0645\u0644\u064A", 235.272, 235.598, 24, 30], ["\u067E\u0627\u06CC\u0644\u0648", 235.534, 235.936, 24, 30], ["\u067E\u0631", 235.892, 236.126, 24, 30], ["\u0681\u0627\u06CC\u060C", 236.1, 236.438, 24, 30], ["\u062F", 236.545, 236.675, 24, 30], ["\u0646\u0648\u06CC\u0648", 237.147, 237.562, 24, 30], ["\u0689\u0644\u0648", 237.517, 237.793, 24, 30], ["\u062C\u0648\u0693\u06D0\u062F\u0644", 237.742, 238.335, 24, 30], ["\u0627\u0648", 238.435, 238.915, 24, 30], ["\u0644\u0647", 239.002, 239.175, 24, 30], ["\u067E\u062E\u0648\u0627\u0646\u06CC\u0648", 239.087, 239.728, 24, 30], ["\u062C\u0648\u0693\u069A\u062A\u0648\u0646\u0648", 239.674, 240.276, 24, 30], ["\u0685\u062E\u0647", 240.24, 240.61, 24, 30], ["\u062C\u0644\u0627", 240.592, 240.88, 24, 30], ["\u06A9\u06D0\u062F\u0644", 240.802, 241.255, 24, 30], ["\u062F", 241.365, 241.495, 24, 30], ["\u062F\u0648\u06CC", 241.963, 242.267, 24, 30], ["\u062F", 242.22, 242.35, 24, 30], ["\u0641\u0639\u0627\u0644\u06CC\u062A\u0648\u0646\u0648", 242.383, 243.027, 24, 30], ["\u0645\u0647\u0645\u0647", 242.98, 243.375, 24, 30], ["\u0628\u0631\u062E\u0647", 243.35, 244.297, 24, 30], ["\u06AB\u0631\u0681\u06D0\u062F\u0644\u06D0", 244.305, 245.38, 24, 30], ["\u062F\u0647.", 245.334, 245.548, 24, 30], ["\u0644\u0647", 245.578, 245.825, 25, 31], ["\u0628\u0644\u06D0", 245.812, 246.412, 25, 31], ["\u062E\u0648\u0627\u060C", 246.43, 246.68, 25, 31], ["\u062F", 246.77, 246.9, 25, 31], ["\u062F\u063A\u0648", 247.365, 247.696, 25, 31], ["\u0689\u0644\u0648", 247.65, 247.948, 25, 31], ["\u062F", 247.9, 248.03, 25, 31], ["\u0641\u0639\u0627\u0644\u06CC\u062A\u0648\u0646\u0648", 248.059, 248.651, 25, 31], ["\u067E\u0647", 248.6, 248.77, 25, 31], ["\u0627\u0693\u0647", 248.68, 249.022, 25, 31], ["\u062F", 249.025, 249.155, 25, 31], ["\u0628\u0647\u0631\u0646\u06CC\u0648", 249.492, 250.078, 25, 31], ["\u0647\u06D0\u0648\u0627\u062F\u0648\u0646\u0648", 249.995, 250.593, 25, 31], ["\u062F", 250.535, 250.665, 25, 31], ["\u0645\u0644\u0627\u062A\u0693", 250.68, 251.13, 25, 31], ["\u0627\u0648", 251.055, 251.24, 25, 31], ["\u0646\u0641\u0648\u0630", 251.232, 251.677, 25, 31], ["\u0645\u0648\u0636\u0648\u0639", 251.655, 252.172, 25, 31], ["\u0647\u0645", 252.1, 252.35, 25, 31], ["\u062F", 252.495, 252.625, 25, 31], ["\u0633\u06CC\u0627\u0633\u064A", 253.192, 253.738, 25, 31], ["\u0628\u062D\u062B\u0648\u0646\u0648", 253.704, 254.277, 25, 31], ["\u06CC\u0648\u0647", 254.236, 254.512, 25, 31], ["\u0645\u0647\u0645\u0647", 254.433, 254.866, 25, 31], ["\u0628\u0631\u062E\u0647", 254.826, 255.586, 25, 31], ["\u062F\u0647.", 255.582, 255.964, 25, 31], ["\u067E\u0627\u06CC\u0644\u0647:", 256.132, 257.682, 26, 32], ["\u062F", 257.94, 258.07, 27, 33], ["\u0639\u0628\u062F\u0627\u0644\u062D\u0641\u06CC\u0638", 258.751, 259.379, 27, 33], ["\u0645\u0646\u0635\u0648\u0631", 259.326, 259.824, 27, 33], ["\u0644\u0647", 259.784, 259.958, 27, 33], ["\u0644\u0648\u0631\u064A", 259.872, 260.266, 27, 33], ["\u062F", 260.34, 260.47, 27, 33], ["\u0646\u0648\u06D0", 260.873, 261.217, 27, 33], ["\u062C\u0628\u0647\u06D0", 261.19, 261.714, 27, 33], ["\u0627\u0639\u0644\u0627\u0646", 261.616, 262.002, 27, 33], ["\u062F", 261.96, 262.09, 27, 33], ["\u0645\u062E\u0627\u0644\u0641\u06CC\u0646\u0648", 262.127, 262.91, 27, 33], ["\u067E\u0647", 262.864, 263.038, 27, 33], ["\u0644\u06CC\u06A9\u0648", 262.952, 263.346, 27, 33], ["\u06A9\u06D0", 263.32, 263.615, 27, 33], ["\u062F", 263.65, 263.78, 27, 33], ["\u0627\u0646\u0634\u0639\u0627\u0628\u0648\u0646\u0648", 263.95, 264.898, 27, 33], ["\u062F", 264.86, 264.99, 27, 33], ["\u062F\u0648\u0627\u0645", 265.032, 265.477, 27, 33], ["\u0628\u0644\u0647", 265.497, 265.99, 27, 33], ["\u0628\u06D0\u0644\u06AB\u0647", 266.03, 266.51, 27, 33], ["\u062F\u0647.", 266.43, 266.66, 27, 33], ["\u0646\u0648\u064A", 266.763, 267.627, 27, 34], ["\u0646\u0648\u0645\u0648\u0646\u0647\u060C", 267.726, 268.224, 27, 34], ["\u0646\u0648\u06D0", 268.287, 269.003, 27, 34], ["\u062C\u0628\u0647\u06D0", 269.08, 269.595, 27, 34], ["\u0627\u0648", 269.61, 270.2, 27, 34], ["\u062A\u06A9\u0631\u0627\u0631\u064A", 270.367, 271.163, 27, 34], ["\u0633\u06CC\u0627\u0633\u064A", 271.192, 272.058, 27, 34], ["\u0634\u0639\u0627\u0631\u0648\u0646\u0647\u061B", 272.093, 273.097, 27, 34], ["\u062E\u0648", 273.17, 273.56, 27, 35], ["\u062E\u067E\u0644\u0645\u0646\u0681\u064A", 273.69, 274.427, 27, 35], ["\u0627\u062E\u062A\u0644\u0627\u0641\u0627\u062A\u060C", 274.384, 275.126, 27, 35], ["\u062F", 275.245, 275.375, 27, 35], ["\u0646\u0641\u0648\u0630", 275.917, 276.392, 27, 35], ["\u0633\u06CC\u0627\u0644\u06CD", 276.372, 276.918, 27, 35], ["\u0627\u0648", 277.035, 277.555, 27, 35], ["\u062F", 277.675, 277.805, 27, 35], ["\u06AB\u0689\u06D0", 277.873, 278.137, 27, 35], ["\u062A\u06AB\u0644\u0627\u0631\u06D0", 278.083, 278.647, 27, 35], ["\u0646\u0634\u062A\u0648\u0627\u0644\u06CC", 278.604, 279.266, 27, 35], ["\u0644\u0627", 279.243, 279.437, 27, 35], ["\u0647\u0645", 279.37, 279.627, 27, 35], ["\u062F", 279.77, 279.9, 27, 35], ["\u062F\u0648\u06CC", 280.446, 280.76, 27, 35], ["\u062F", 280.722, 280.852, 27, 35], ["\u0633\u06CC\u0627\u0633\u064A", 280.918, 281.512, 27, 35], ["\u0641\u0639\u0627\u0644\u06CC\u062A\u0648\u0646\u0648", 281.482, 282.246, 27, 35], ["\u0627\u0633\u0627\u0633\u064A", 282.24, 283.33, 27, 35], ["\u0633\u062A\u0648\u0646\u0632\u06D0", 283.405, 284.385, 27, 35], ["\u062F\u064A.", 284.425, 284.555, 27, 35]], paras: [{ id: 0, text: "\u067E\u0647 \u0645\u0642\u0627\u0648\u0645\u062A \u062C\u0628\u0647\u0647 \u06A9\u06D0 \u062A\u0627\u0632\u0647 \u0627\u0646\u0634\u0639\u0627\u0628\u061B \u0639\u0628\u062F\u0627\u0644\u062D\u0641\u06CC\u0638 \u0645\u0646\u0635\u0648\u0631 \u0647\u0645 \u0644\u0627\u0631 \u062C\u0644\u0627 \u06A9\u0693\u0647", a: 0.08, b: 6.273 }, { id: 1, text: "\u062F \u0627\u062D\u0645\u062F \u0645\u0633\u0639\u0648\u062F \u0644\u0647 \u062C\u0628\u0647\u06D0 \u0628\u06D0\u0644\u062A\u0648\u0646\u061B \u062F \u0645\u062E\u0627\u0644\u0641\u06CC\u0646\u0648 \u067E\u0647 \u0644\u06CC\u06A9\u0648 \u06A9\u06D0 \u062F \u0627\u062E\u062A\u0644\u0627\u0641\u0627\u062A\u0648 \u0646\u0648\u06CC \u067E\u0693\u0627\u0648", a: 7.11, b: 14.345 }, { id: 2, text: "\u062F \u0627\u062D\u0645\u062F \u0645\u0633\u0639\u0648\u062F \u067E\u0647 \u0645\u0634\u0631\u06CD \u062F \u0634\u0631 \u0627\u0648 \u0641\u0633\u0627\u062F \u0627\u0693\u0648\u0646\u062F \u0645\u0642\u0627\u0648\u0645\u062A \u062C\u0628\u0647\u06D0 \u067E\u062E\u0648\u0627\u0646\u064A \u0645\u062E\u06A9\u069A \u063A\u0693\u064A \u0639\u0628\u062F\u0627\u0644\u062D\u0641\u06CC\u0638 \u0645\u0646\u0635\u0648\u0631\u060C \u0644\u0647 \u06CC\u0627\u062F\u06D0 \u062C\u0628\u0647\u06D0 \u0685\u062E\u0647 \u062A\u0631 \u062C\u0644\u0627 \u06A9\u06D0\u062F\u0648 \u0648\u0631\u0648\u0633\u062A\u0647\u060C \u062F \xAB\u0645\u0642\u0627\u0648\u0645\u062A \u0627\u0633\u0644\u0627\u0645\u064A \u062C\u0628\u0647\u06D0\xBB \u067E\u0647 \u0646\u0648\u0645 \u062F \u06CC\u0648\u0647 \u0646\u0648\u064A \u062C\u0631\u06CC\u0627\u0646 \u062F \u062C\u0648\u0693\u06D0\u062F\u0648 \u0627\u0639\u0644\u0627\u0646 \u06A9\u0693\u06CC \u062F\u06CC.", a: 15.44, b: 31.53 }, { id: 3, text: "\u062F\u0627 \u0627\u0642\u062F\u0627\u0645 \u0644\u0647 \u0627\u062D\u0645\u062F \u0645\u0633\u0639\u0648\u062F \u0633\u0631\u0647 \u062F \u0646\u0648\u0645\u0648\u0693\u064A \u062F \u0698\u0648\u0631\u0648 \u0627\u062E\u062A\u0644\u0627\u0641\u0627\u062A\u0648 \u067E\u0647 \u062F\u0648\u0627\u0645 \u06A9\u06D0 \u0634\u0648\u06CC \u0627\u0648 \u062F \u062F\u0648\u06CC \u067E\u0647 \u0644\u06CC\u06A9\u0648 \u06A9\u06D0 \u062F \u06CC\u0648\u0647 \u0628\u0644 \u0627\u0646\u0634\u0639\u0627\u0628 \u069A\u06A9\u0627\u0631\u0646\u062F\u0648\u064A\u064A \u06A9\u0648\u064A.", a: 31.59, b: 41.997 }, { id: 4, text: "\u062F \u0628\u06D0\u0644\u062A\u0648\u0646 \u062A\u0631 \u0634\u0627 \u0639\u0648\u0627\u0645\u0644:", a: 43.09, b: 45.48 }, { id: 5, text: "\u062F \u0639\u0628\u062F\u0627\u0644\u062D\u0641\u06CC\u0638 \u0645\u0646\u0635\u0648\u0631 \u0627\u0648 \u0627\u062D\u0645\u062F \u0645\u0633\u0639\u0648\u062F \u062A\u0631\u0645\u0646\u0681 \u0627\u062E\u062A\u0644\u0627\u0641\u0627\u062A \u06CC\u0648\u0627\u0632\u06D0 \u062F \u0645\u0634\u0631\u062A\u0627\u0628\u0647 \u067E\u0631 \u0645\u0648\u0636\u0648\u0639 \u0646\u0647 \u062F\u064A \u0631\u0627\u063A\u0644\u064A\u060C \u0628\u0644\u06A9\u06D0 \u062F \u0628\u0647\u0631\u0646\u06CC\u0648 \u0627\u0693\u06CC\u06A9\u0648 \u0627\u0648 \u0633\u06CC\u0627\u0633\u064A \u062A\u06AB\u0644\u0627\u0631\u0648 \u0645\u0648\u0636\u0648\u0639 \u0647\u0645 \u062F \u062F\u0648\u06CC \u062A\u0631\u0645\u0646\u0681 \u062F \u0646\u0627\u0646\u062F\u0631\u06CC\u0648 \u0628\u0631\u062E\u0647 \u062F\u0647.", a: 45.77, b: 60.816 }, { id: 6, text: "\u0647\u0646\u062F\u0648\u06A9\u0634\u200C\u063A\u0696 \u062A\u0647 \u062F \u0631\u0633\u06D0\u062F\u0644\u0648 \u0645\u0639\u0644\u0648\u0645\u0627\u062A\u0648 \u0644\u0647 \u0645\u062E\u06D0\u060C \u0644\u0647 \u0627\u06CC\u0631\u0627\u0646 \u0633\u0631\u0647 \u062F \u0627\u062D\u0645\u062F \u0645\u0633\u0639\u0648\u062F \u062F \u0627\u0693\u06CC\u06A9\u0648 \u062E\u0631\u0627\u0628\u06D0\u062F\u0644 \u0627\u0648 \u0644\u0647 \u067E\u0627\u06A9\u0633\u062A\u0627\u0646 \u0633\u0631\u0647 \u062F \u0627\u0693\u06CC\u06A9\u0648 \u067E\u0647 \u0627\u0693\u0647 \u062F \u062F\u0648\u0627\u0693\u0648 \u0644\u0648\u0631\u0648 \u0627\u062E\u062A\u0644\u0627\u0641\u0627\u062A\u060C \u062F \u062F\u0648\u06CC \u062A\u0631\u0645\u0646\u0681 \u062F \u0628\u062D\u0631\u0627\u0646\u064A \u0648\u0636\u0639\u06CC\u062A \u0644\u0647 \u0645\u0647\u0645\u0648 \u0639\u0648\u0627\u0645\u0644\u0648 \u0685\u062E\u0647 \u062F\u064A.", a: 62.48, b: 78.574 }, { id: 7, text: "\u062F \u0631\u0627\u067E\u0648\u0631\u0648\u0646\u0648 \u0644\u0647 \u0645\u062E\u06D0\u060C \u0644\u0647 \u0627\u06CC\u0631\u0627\u0646 \u0633\u0631\u0647 \u062F \u0627\u0693\u06CC\u06A9\u0648 \u0644\u0647 \u062E\u0631\u0627\u0628\u06D0\u062F\u0648 \u0648\u0631\u0648\u0633\u062A\u0647 \u062F \u0627\u062D\u0645\u062F \u0645\u0633\u0639\u0648\u062F \u0645\u0627\u0644\u064A \u0645\u0644\u0627\u062A\u0693 \u0647\u0645 \u0644\u0647 \u0633\u062A\u0648\u0646\u0632\u0648 \u0633\u0631\u0647 \u0645\u062E \u0634\u0648\u06CC \u062F\u06CC.", a: 78.679, b: 88.509 }, { id: 8, text: "\u0644\u0647 \u0639\u0628\u062F\u0627\u0644\u062D\u0641\u06CC\u0638 \u0645\u0646\u0635\u0648\u0631 \u0633\u0631\u0647 \u067E\u0647 \u0646\u0648\u06D0 \u0627\u0639\u0644\u0627\u0646 \u0634\u0648\u06D0 \u062C\u0628\u0647\u0647 \u06A9\u06D0 \u063A\u0644\u0627\u0645\u200C\u0627\u0644\u062F\u06CC\u0646 \u06A9\u0644\u0627\u0646\u062A\u0631\u064A\u060C \u0642\u0648\u0645\u0627\u0646\u062F\u0627\u0646 \u0645\u062D\u0645\u062F \u0646\u0628\u064A \u0628\u06CC\u0627\u0646 \u0627\u0648 \u062C\u0646\u0631\u0627\u0644 \u0627\u062D\u0645\u062F \u062E\u0627\u0646 \u063A\u0648\u0631\u064A \u062F \u062A\u0634 \u067E\u0647 \u0646\u0648\u0645 \u0634\u0648\u0631\u0627 \u063A\u0693\u064A \u067C\u0627\u06A9\u0644 \u0634\u0648\u064A.", a: 89.434, b: 101.9 }, { id: 9, text: "\u062F \u0639\u0628\u062F\u0627\u0644\u062D\u0641\u06CC\u0638 \u0645\u0646\u0635\u0648\u0631 \u067E\u062E\u0648\u0627\u0646\u06CD \u0633\u06CC\u0627\u0633\u064A \u0633\u0627\u0628\u0642\u0647:", a: 102.135, b: 106.43 }, { id: 10, text: "\u0639\u0628\u062F\u0627\u0644\u062D\u0641\u06CC\u0638 \u0645\u0646\u0635\u0648\u0631 \u062F \u0627\u062D\u0645\u062F \u0634\u0627\u0647 \u0645\u0633\u0639\u0648\u062F \u0644\u0647 \u0646\u0696\u062F\u06D0 \u0645\u0644\u06AB\u0631\u0648 \u0648 \u0627\u0648 \u062F \u0627\u0648\u0696\u062F\u06D0 \u0645\u0648\u062F\u06D0 \u0644\u067E\u0627\u0631\u0647 \u06CC\u06D0 \u062F \u0645\u0633\u0639\u0648\u062F \u0628\u0646\u0633\u067C \u0645\u0634\u0631\u064A \u06A9\u0693\u06D0 \u062F\u0647. \u0646\u0648\u0645\u0648\u0693\u06CC \u062F \u0645\u0642\u0627\u0648\u0645\u062A \u062C\u0628\u0647\u06D0 \u062F \u0627\u06CC\u0631\u0627\u0646 \u0645\u06D0\u0634\u062A\u0648 \u062F\u0641\u062A\u0631\u0648\u0646\u0648 \u0627\u0648 \u0633\u06CC\u0627\u0633\u064A \u0628\u0647\u06CC\u0631\u0648\u0646\u0648 \u0641\u0639\u0627\u0644 \u063A\u0693\u06CC \u0648. \u062F \u0647\u063A\u0647 \u062C\u0644\u0627 \u06A9\u06D0\u062F\u0644 \u067E\u0647 \u06CC\u0627\u062F\u0647 \u062C\u0628\u0647\u0647 \u06A9\u06D0 \u062F \u0645\u0648\u062C\u0648\u062F\u0648 \u0627\u062E\u062A\u0644\u0627\u0641\u0627\u062A\u0648 \u06CC\u0648\u0647 \u0628\u0644\u0647 \u069A\u06A9\u0627\u0631\u0647 \u0628\u06D0\u0644\u06AB\u0647 \u062F\u0647.", a: 108.07, b: 131.313 }, { id: 11, text: "\u0646\u0648\u06D0 \u062C\u0628\u0647\u06D0 \u0627\u0648 \u067E\u062E\u0648\u0627\u0646\u06CD \u0685\u06D0\u0631\u06D0:", a: 131.133, b: 133.952 }, { id: 12, text: "\u067E\u0647 \u062A\u06D0\u0631\u0648 \u067E\u0646\u0681\u0648 \u06A9\u0644\u0648\u0646\u0648 \u06A9\u06D0 \u062F \u0627\u0641\u063A\u0627\u0646 \u062D\u06A9\u0648\u0645\u062A \u062F \u0645\u062E\u0627\u0644\u0641\u06CC\u0646\u0648 \u0644\u0647 \u0644\u0648\u0631\u064A \u062F \u0628\u06D0\u0644\u0627\u0628\u06D0\u0644\u0648 \u0646\u0627\u0686\u06CC\u0632\u0647 \u0633\u06CC\u0627\u0633\u064A \u0627\u0648 \u067E\u0648\u0681\u064A \u062C\u0648\u0693\u069A\u062A\u0648\u0646\u0648 \u062F \u062C\u0648\u0693\u06D0\u062F\u0648 \u06AB\u06BC \u0627\u0639\u0644\u0627\u0646\u0648\u0646\u0647 \u0634\u0648\u064A \u062F\u064A.", a: 133.966, b: 145.652 }, { id: 13, text: "\u062F \u062F\u063A\u0648 \u062C\u0648\u0693\u069A\u062A\u0648\u0646\u0648 \u0646\u0648\u0645\u0648\u0646\u0647 \u0627\u0648 \u0634\u0639\u0627\u0631\u0648\u0646\u0647 \u0628\u062F\u0644\u06D0\u0696\u064A\u060C \u062E\u0648 \u0645\u0634\u0631\u064A \u06CC\u06D0 \u0644\u0627 \u0647\u0645 \u0647\u0645\u0627\u063A\u0647 \u067E\u062E\u0648\u0627\u0646\u06CD \u062A\u0648\u0631\u06D0 \u0633\u06CC\u0627\u0633\u064A \u0627\u0648 \u067E\u0648\u0681\u064A \u0685\u06D0\u0631\u06D0 \u06A9\u0648\u064A. \u062F \u062E\u067E\u0644\u0645\u0646\u0681\u064A \u0627\u062E\u062A\u0644\u0627\u0641\u0627\u062A\u0648\u060C \u062F \u0648\u0627\u06A9 \u0627\u0648 \u0645\u0627\u0644\u064A \u0627\u0645\u06A9\u0627\u0646\u0627\u062A\u0648 \u067E\u0631 \u0633\u0631 \u062F \u0633\u06CC\u0627\u0644\u06CC\u0648 \u0627\u0648 \u062F \u06AB\u0689\u06D0 \u062A\u06AB\u0644\u0627\u0631\u06D0 \u062F \u0646\u0634\u062A\u0648\u0627\u0644\u064A \u0644\u0647 \u0627\u0645\u0644\u0647\u060C \u0647\u0631\u0647 \u0689\u0644\u0647 \u067E\u0647 \u0685\u0648 \u0646\u0648\u0631\u0648 \u0628\u0631\u062E\u0648 \u0648\u06D0\u0634\u0644 \u06A9\u06D0\u0696\u064A.", a: 145.915, b: 168.725 }, { id: 14, text: "\u062F \u0645\u062E\u0627\u0644\u0641\u06CC\u0646\u0648 \u062F \u0627\u0646\u0634\u0639\u0627\u0628\u0648\u0646\u0648 \u0627\u0633\u0627\u0633\u064A \u0639\u0648\u0627\u0645\u0644 \u0685\u0647 \u062F\u064A\u061F", a: 169.455, b: 173.565 }, { id: 15, text: "\u062F \u0645\u062E\u0627\u0644\u0641\u0648 \u0689\u0644\u0648 \u062A\u0631\u0645\u0646\u0681 \u062F \u067E\u0631\u0644\u0647\u200C\u067E\u0633\u06D0 \u0627\u0646\u0634\u0639\u0627\u0628\u0648\u0646\u0648 \u062A\u0631 \u0634\u0627 \u0685\u0648 \u0645\u0647\u0645 \u0639\u0648\u0627\u0645\u0644 \u0634\u062A\u0647 \u0644\u06A9\u0647", a: 173.649, b: 180.213 }, { id: 16, text: "-  \u062F \u0645\u0634\u0631\u062A\u0627\u0628\u0647 \u0627\u0648 \u0648\u0627\u06A9 \u067E\u0631 \u0633\u0631 \u0633\u06CC\u0627\u0644\u064A.", a: 180.163, b: 183.178 }, { id: 17, text: "-  \u062F \u0645\u0627\u0644\u064A \u0627\u0645\u06A9\u0627\u0646\u0627\u062A\u0648 \u0627\u0648 \u0628\u0647\u0631\u0646\u06CC\u0648 \u0645\u0631\u0633\u062A\u0648 \u067E\u0631 \u0648\u06D0\u0634 \u0627\u062E\u062A\u0644\u0627\u0641\u0627\u062A.", a: 183.128, b: 187.985 }, { id: 18, text: "-  \u062F \u0634\u062E\u0635\u064A \u06AB\u067C\u0648 \u0627\u0648 \u0633\u06CC\u0627\u0633\u064A \u0646\u0641\u0648\u0630 \u063A\u0648\u069A\u062A\u0646\u0647.", a: 187.935, b: 191.643 }, { id: 19, text: "-  \u0644\u0647 \u0628\u0647\u0631\u0646\u06CC\u0648 \u0647\u06D0\u0648\u0627\u062F\u0648\u0646\u0648 \u0633\u0631\u0647 \u062F \u0627\u0693\u06CC\u06A9\u0648 \u0627\u0648 \u0645\u0644\u0627\u062A\u0693 \u067E\u0631 \u0633\u0631 \u0627\u062E\u062A\u0644\u0627\u0641\u0627\u062A.", a: 191.593, b: 197.1 }, { id: 20, text: "-  \u062F \u06AB\u0689\u06D0 \u062A\u06AB\u0644\u0627\u0631\u06D0 \u0627\u0648 \u0645\u062A\u0642\u0627\u0628\u0644 \u0628\u0627\u0648\u0631 \u0646\u0634\u062A\u0648\u0627\u0644\u06CC.", a: 197.05, b: 201.916 }, { id: 21, text: "\u062F \u062F\u0648\u06CC \u062A\u0631\u0645\u0646\u0681 \u062F \u062F\u063A\u0648 \u0627\u062E\u062A\u0644\u0627\u0641\u0627\u062A\u0648 \u0644\u0647 \u0627\u0645\u0644\u0647\u060C \u062F \u06CC\u0648\u06D0 \u0648\u0627\u062D\u062F\u06D0 \u062C\u0628\u0647\u06D0 \u067E\u0631 \u0681\u0627\u06CC \u0628\u06D0\u0644\u0627\u0628\u06D0\u0644 \u06A9\u0648\u0686\u0646\u064A \u062C\u0631\u06CC\u0627\u0646\u0648\u0646\u0647 \u0631\u0627\u0645\u0646\u0681\u062A\u0647 \u06A9\u06D0\u0696\u064A.", a: 202.12, b: 211.265 }, { id: 22, text: "\u062F \u0645\u062E\u0627\u0644\u0641\u06CC\u0646\u0648 \u0633\u06CC\u0627\u0633\u064A \u0641\u0639\u0627\u0644\u06CC\u062A\u0648\u0646\u0647 \u0627\u0648 \u067E\u0627\u06CC\u0644\u06D0 \u06CC\u06D0:", a: 211.42, b: 215.645 }, { id: 23, text: "\u062F \u0645\u062E\u0627\u0644\u0641\u0648 \u0689\u0644\u0648 \u0645\u0634\u0631\u0627\u0646 \u067E\u0647 \u062E\u067E\u0644\u0648 \u0627\u0639\u0644\u0627\u0645\u06CC\u0648 \u0627\u0648 \u063A\u0648\u0646\u0689\u0648 \u06A9\u06D0 \u062F \u0633\u06CC\u0627\u0633\u064A \u0628\u062F\u0644\u0648\u0646 \u0627\u0648 \u062F \u0627\u0641\u063A\u0627\u0646\u0633\u062A\u0627\u0646 \u062F \u0645\u0633\u0627\u06CC\u0644\u0648 \u062F \u062D\u0644 \u062E\u0628\u0631\u06D0 \u06A9\u0648\u064A\u061B \u062E\u0648 \u062F \u062F\u0648\u06CC \u062A\u0631\u0645\u0646\u0681 \u062F \u0645\u0634\u0631\u062A\u0627\u0628\u0647 \u0627\u0648 \u062A\u06AB\u0644\u0627\u0631\u0648 \u067E\u0631 \u0633\u0631 \u0698\u0648\u0631 \u0627\u062E\u062A\u0644\u0627\u0641\u0627\u062A \u0644\u0627 \u0647\u0645 \u062F\u0648\u0627\u0645 \u0644\u0631\u064A.", a: 215.67, b: 232.077 }, { id: 24, text: "\u062F \u0633\u06CC\u0627\u0633\u064A \u0641\u0639\u0627\u0644\u06CC\u062A\u0648\u0646\u0648 \u062F \u0639\u0645\u0644\u064A \u067E\u0627\u06CC\u0644\u0648 \u067E\u0631 \u0681\u0627\u06CC\u060C \u062F \u0646\u0648\u06CC\u0648 \u0689\u0644\u0648 \u062C\u0648\u0693\u06D0\u062F\u0644 \u0627\u0648 \u0644\u0647 \u067E\u062E\u0648\u0627\u0646\u06CC\u0648 \u062C\u0648\u0693\u069A\u062A\u0648\u0646\u0648 \u0685\u062E\u0647 \u062C\u0644\u0627 \u06A9\u06D0\u062F\u0644 \u062F \u062F\u0648\u06CC \u062F \u0641\u0639\u0627\u0644\u06CC\u062A\u0648\u0646\u0648 \u0645\u0647\u0645\u0647 \u0628\u0631\u062E\u0647 \u06AB\u0631\u0681\u06D0\u062F\u0644\u06D0 \u062F\u0647.", a: 232.37, b: 245.548 }, { id: 25, text: "\u0644\u0647 \u0628\u0644\u06D0 \u062E\u0648\u0627\u060C \u062F \u062F\u063A\u0648 \u0689\u0644\u0648 \u062F \u0641\u0639\u0627\u0644\u06CC\u062A\u0648\u0646\u0648 \u067E\u0647 \u0627\u0693\u0647 \u062F \u0628\u0647\u0631\u0646\u06CC\u0648 \u0647\u06D0\u0648\u0627\u062F\u0648\u0646\u0648 \u062F \u0645\u0644\u0627\u062A\u0693 \u0627\u0648 \u0646\u0641\u0648\u0630 \u0645\u0648\u0636\u0648\u0639 \u0647\u0645 \u062F \u0633\u06CC\u0627\u0633\u064A \u0628\u062D\u062B\u0648\u0646\u0648 \u06CC\u0648\u0647 \u0645\u0647\u0645\u0647 \u0628\u0631\u062E\u0647 \u062F\u0647.", a: 245.578, b: 255.964 }, { id: 26, text: "\u067E\u0627\u06CC\u0644\u0647:", a: 256.132, b: 257.682 }, { id: 27, text: "\u062F \u0639\u0628\u062F\u0627\u0644\u062D\u0641\u06CC\u0638 \u0645\u0646\u0635\u0648\u0631 \u0644\u0647 \u0644\u0648\u0631\u064A \u062F \u0646\u0648\u06D0 \u062C\u0628\u0647\u06D0 \u0627\u0639\u0644\u0627\u0646 \u062F \u0645\u062E\u0627\u0644\u0641\u06CC\u0646\u0648 \u067E\u0647 \u0644\u06CC\u06A9\u0648 \u06A9\u06D0 \u062F \u0627\u0646\u0634\u0639\u0627\u0628\u0648\u0646\u0648 \u062F \u062F\u0648\u0627\u0645 \u0628\u0644\u0647 \u0628\u06D0\u0644\u06AB\u0647 \u062F\u0647. \u0646\u0648\u064A \u0646\u0648\u0645\u0648\u0646\u0647\u060C \u0646\u0648\u06D0 \u062C\u0628\u0647\u06D0 \u0627\u0648 \u062A\u06A9\u0631\u0627\u0631\u064A \u0633\u06CC\u0627\u0633\u064A \u0634\u0639\u0627\u0631\u0648\u0646\u0647\u061B \u062E\u0648 \u062E\u067E\u0644\u0645\u0646\u0681\u064A \u0627\u062E\u062A\u0644\u0627\u0641\u0627\u062A\u060C \u062F \u0646\u0641\u0648\u0630 \u0633\u06CC\u0627\u0644\u06CD \u0627\u0648 \u062F \u06AB\u0689\u06D0 \u062A\u06AB\u0644\u0627\u0631\u06D0 \u0646\u0634\u062A\u0648\u0627\u0644\u06CC \u0644\u0627 \u0647\u0645 \u062F \u062F\u0648\u06CC \u062F \u0633\u06CC\u0627\u0633\u064A \u0641\u0639\u0627\u0644\u06CC\u062A\u0648\u0646\u0648 \u0627\u0633\u0627\u0633\u064A \u0633\u062A\u0648\u0646\u0632\u06D0 \u062F\u064A.", a: 257.94, b: 284.555 }] };

// web/assets/env.json
var env_default = [0, 0, 0, 0, 0, 0, 0, 0.08, 0.409, 0.83, 1, 1, 0.991, 0.959, 0.907, 0.843, 0.805, 0.821, 0.78, 0.576, 0.449, 0.634, 0.872, 0.956, 0.931, 0.874, 0.863, 0.886, 0.865, 0.761, 0.68, 0.732, 0.852, 0.894, 0.775, 0.613, 0.639, 0.823, 0.894, 0.736, 0.517, 0.518, 0.732, 0.864, 0.733, 0.492, 0.513, 0.775, 0.906, 0.858, 0.745, 0.633, 0.655, 0.793, 0.877, 0.878, 0.853, 0.783, 0.65, 0.51, 0.403, 0.256, 0.081, 2e-3, 0, 0, 0.073, 0.308, 0.604, 0.771, 0.799, 0.77, 0.728, 0.701, 0.622, 0.576, 0.674, 0.727, 0.672, 0.633, 0.622, 0.592, 0.476, 0.252, 0.136, 0.178, 0.125, 0.024, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.012, 0.146, 0.475, 0.763, 0.768, 0.573, 0.563, 0.807, 0.912, 0.855, 0.82, 0.812, 0.737, 0.526, 0.459, 0.68, 0.843, 0.82, 0.74, 0.688, 0.725, 0.789, 0.803, 0.784, 0.751, 0.63, 0.433, 0.35, 0.476, 0.716, 0.85, 0.844, 0.797, 0.729, 0.736, 0.793, 0.801, 0.762, 0.707, 0.624, 0.47, 0.267, 0.079, 0, 0, 0, 0.076, 0.335, 0.644, 0.796, 0.839, 0.859, 0.827, 0.741, 0.648, 0.597, 0.58, 0.546, 0.52, 0.591, 0.703, 0.715, 0.662, 0.65, 0.647, 0.595, 0.512, 0.333, 0.168, 0.255, 0.468, 0.606, 0.648, 0.638, 0.596, 0.432, 0.174, 0.023, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.016, 0.05, 0.069, 0.072, 0.098, 0.102, 0.041, 0, 0.15, 0.458, 0.715, 0.902, 0.983, 0.905, 0.749, 0.649, 0.669, 0.732, 0.793, 0.845, 0.837, 0.7, 0.595, 0.679, 0.793, 0.835, 0.805, 0.668, 0.508, 0.431, 0.514, 0.695, 0.723, 0.667, 0.732, 0.821, 0.879, 0.917, 0.899, 0.843, 0.724, 0.608, 0.647, 0.772, 0.81, 0.67, 0.479, 0.505, 0.722, 0.869, 0.891, 0.866, 0.815, 0.699, 0.469, 0.191, 0.031, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.169, 0.526, 0.66, 0.603, 0.704, 0.815, 0.75, 0.621, 0.431, 0.272, 0.417, 0.706, 0.827, 0.783, 0.714, 0.673, 0.57, 0.356, 0.136, 0.023, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.133, 0.453, 0.665, 0.737, 0.866, 0.949, 0.89, 0.766, 0.682, 0.679, 0.715, 0.724, 0.704, 0.66, 0.671, 0.811, 0.895, 0.821, 0.747, 0.761, 0.718, 0.557, 0.528, 0.687, 0.783, 0.783, 0.802, 0.811, 0.701, 0.482, 0.458, 0.717, 0.873, 0.822, 0.794, 0.779, 0.603, 0.423, 0.518, 0.7, 0.651, 0.454, 0.381, 0.54, 0.767, 0.79, 0.576, 0.308, 0.147, 0.104, 0.113, 0.122, 0.104, 0.058, 0.015, 0.053, 0.272, 0.504, 0.631, 0.799, 0.868, 0.726, 0.524, 0.311, 0.148, 0.314, 0.699, 0.853, 0.826, 0.81, 0.758, 0.58, 0.336, 0.355, 0.642, 0.829, 0.852, 0.729, 0.409, 0.197, 0.392, 0.72, 0.854, 0.86, 0.831, 0.769, 0.695, 0.604, 0.409, 0.147, 0.013, 0, 0, 0.157, 0.506, 0.732, 0.767, 0.789, 0.838, 0.852, 0.785, 0.692, 0.638, 0.601, 0.53, 0.334, 0.188, 0.383, 0.669, 0.716, 0.65, 0.633, 0.641, 0.623, 0.568, 0.483, 0.371, 0.218, 0.064, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 7e-3, 0.034, 0.092, 0.128, 0.082, 0.018, 0, 0.202, 0.616, 0.815, 0.842, 0.94, 0.994, 0.988, 0.991, 0.964, 0.862, 0.716, 0.659, 0.757, 0.88, 0.945, 0.944, 0.823, 0.678, 0.673, 0.749, 0.827, 0.894, 0.834, 0.667, 0.544, 0.591, 0.706, 0.6, 0.371, 0.251, 0.368, 0.674, 0.81, 0.769, 0.793, 0.882, 0.848, 0.692, 0.636, 0.644, 0.707, 0.878, 0.958, 0.923, 0.854, 0.748, 0.764, 0.913, 0.971, 0.884, 0.747, 0.66, 0.665, 0.77, 0.906, 0.938, 0.916, 0.92, 0.854, 0.604, 0.34, 0.438, 0.747, 0.774, 0.605, 0.578, 0.71, 0.859, 0.922, 0.859, 0.655, 0.555, 0.717, 0.86, 0.881, 0.882, 0.866, 0.835, 0.801, 0.774, 0.759, 0.757, 0.771, 0.77, 0.67, 0.468, 0.381, 0.559, 0.786, 0.841, 0.77, 0.711, 0.751, 0.822, 0.806, 0.696, 0.588, 0.635, 0.788, 0.789, 0.555, 0.373, 0.495, 0.731, 0.819, 0.775, 0.628, 0.458, 0.521, 0.689, 0.66, 0.511, 0.495, 0.677, 0.771, 0.71, 0.68, 0.718, 0.762, 0.737, 0.709, 0.763, 0.782, 0.671, 0.568, 0.485, 0.341, 0.368, 0.654, 0.812, 0.676, 0.456, 0.388, 0.499, 0.542, 0.535, 0.674, 0.847, 0.881, 0.832, 0.812, 0.819, 0.822, 0.705, 0.41, 0.168, 0.107, 0.098, 0.081, 0.074, 0.076, 0.079, 0.069, 0.042, 0.012, 0.04, 0.13, 0.14, 0.081, 0.244, 0.605, 0.798, 0.778, 0.728, 0.765, 0.861, 0.854, 0.733, 0.682, 0.747, 0.69, 0.475, 0.471, 0.722, 0.848, 0.798, 0.751, 0.702, 0.65, 0.675, 0.757, 0.802, 0.798, 0.733, 0.588, 0.471, 0.418, 0.467, 0.673, 0.827, 0.824, 0.774, 0.77, 0.831, 0.892, 0.905, 0.882, 0.903, 0.949, 0.932, 0.852, 0.741, 0.695, 0.718, 0.686, 0.641, 0.7, 0.797, 0.747, 0.492, 0.367, 0.584, 0.811, 0.867, 0.821, 0.737, 0.624, 0.588, 0.685, 0.641, 0.542, 0.644, 0.784, 0.762, 0.566, 0.464, 0.642, 0.797, 0.765, 0.682, 0.649, 0.73, 0.836, 0.841, 0.803, 0.78, 0.715, 0.527, 0.327, 0.259, 0.361, 0.578, 0.614, 0.569, 0.699, 0.816, 0.834, 0.792, 0.7, 0.681, 0.737, 0.732, 0.691, 0.615, 0.437, 0.404, 0.665, 0.86, 0.816, 0.595, 0.296, 0.157, 0.159, 0.157, 0.162, 0.178, 0.192, 0.185, 0.157, 0.137, 0.141, 0.146, 0.099, 0.029, 0, 0.184, 0.543, 0.647, 0.65, 0.861, 0.99, 0.963, 0.927, 0.9, 0.853, 0.794, 0.795, 0.818, 0.703, 0.491, 0.478, 0.709, 0.911, 0.939, 0.848, 0.769, 0.799, 0.856, 0.708, 0.418, 0.358, 0.533, 0.647, 0.672, 0.639, 0.478, 0.44, 0.684, 0.864, 0.841, 0.768, 0.756, 0.802, 0.795, 0.729, 0.733, 0.814, 0.869, 0.79, 0.528, 0.36, 0.528, 0.757, 0.827, 0.836, 0.764, 0.538, 0.324, 0.387, 0.655, 0.776, 0.708, 0.656, 0.687, 0.758, 0.792, 0.78, 0.758, 0.699, 0.554, 0.33, 0.128, 0.039, 0.024, 0.029, 0.041, 0.054, 0.08, 0.124, 0.116, 0.041, 0, 0.128, 0.433, 0.633, 0.605, 0.636, 0.835, 0.948, 0.919, 0.851, 0.77, 0.731, 0.784, 0.859, 0.851, 0.791, 0.765, 0.798, 0.866, 0.892, 0.844, 0.811, 0.812, 0.763, 0.671, 0.66, 0.749, 0.756, 0.676, 0.718, 0.849, 0.909, 0.879, 0.813, 0.752, 0.715, 0.694, 0.638, 0.657, 0.795, 0.848, 0.815, 0.785, 0.706, 0.614, 0.627, 0.708, 0.752, 0.734, 0.696, 0.693, 0.686, 0.624, 0.533, 0.561, 0.739, 0.85, 0.849, 0.844, 0.833, 0.757, 0.62, 0.49, 0.331, 0.135, 0.021, 0, 0, 0, 0, 0.125, 0.43, 0.669, 0.73, 0.731, 0.732, 0.718, 0.669, 0.603, 0.546, 0.495, 0.417, 0.251, 0.167, 0.373, 0.638, 0.683, 0.614, 0.601, 0.604, 0.588, 0.542, 0.51, 0.584, 0.647, 0.598, 0.5, 0.347, 0.148, 0.025, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.159, 0.514, 0.743, 0.788, 0.845, 0.916, 0.911, 0.863, 0.859, 0.829, 0.65, 0.441, 0.469, 0.642, 0.755, 0.849, 0.873, 0.818, 0.775, 0.728, 0.58, 0.349, 0.188, 0.121, 0.102, 0.111, 0.134, 0.146, 0.133, 0.123, 0.117, 0.081, 0.034, 0.22, 0.632, 0.837, 0.84, 0.871, 0.9, 0.899, 0.83, 0.721, 0.706, 0.759, 0.796, 0.833, 0.804, 0.686, 0.626, 0.686, 0.763, 0.817, 0.816, 0.685, 0.512, 0.423, 0.496, 0.659, 0.63, 0.52, 0.501, 0.553, 0.736, 0.877, 0.902, 0.879, 0.75, 0.691, 0.831, 0.902, 0.825, 0.79, 0.815, 0.819, 0.788, 0.767, 0.796, 0.847, 0.876, 0.877, 0.852, 0.821, 0.835, 0.855, 0.829, 0.742, 0.492, 0.2, 0.108, 0.122, 0.13, 0.152, 0.171, 0.172, 0.116, 0.033, 0, 0.169, 0.505, 0.697, 0.806, 0.936, 0.951, 0.887, 0.863, 0.879, 0.847, 0.754, 0.765, 0.895, 0.95, 0.921, 0.91, 0.947, 0.986, 0.972, 0.931, 0.908, 0.909, 0.901, 0.821, 0.633, 0.366, 0.19, 0.343, 0.673, 0.837, 0.86, 0.858, 0.821, 0.675, 0.439, 0.424, 0.687, 0.881, 0.871, 0.701, 0.466, 0.459, 0.687, 0.764, 0.56, 0.378, 0.517, 0.784, 0.872, 0.846, 0.739, 0.573, 0.589, 0.763, 0.818, 0.811, 0.857, 0.839, 0.755, 0.714, 0.68, 0.555, 0.384, 0.395, 0.619, 0.793, 0.806, 0.79, 0.871, 0.916, 0.84, 0.83, 0.882, 0.855, 0.737, 0.464, 0.179, 0.125, 0.16, 0.161, 0.171, 0.197, 0.225, 0.248, 0.28, 0.229, 0.079, 0.051, 0.306, 0.691, 0.908, 0.944, 0.9, 0.817, 0.742, 0.644, 0.512, 0.533, 0.697, 0.664, 0.489, 0.54, 0.756, 0.859, 0.779, 0.543, 0.389, 0.58, 0.871, 0.928, 0.854, 0.815, 0.67, 0.422, 0.443, 0.681, 0.747, 0.596, 0.427, 0.475, 0.699, 0.78, 0.588, 0.32, 0.179, 0.144, 0.133, 0.12, 0.109, 0.092, 0.05, 0.011, 0.103, 0.387, 0.62, 0.733, 0.876, 0.948, 0.925, 0.902, 0.869, 0.831, 0.807, 0.744, 0.638, 0.673, 0.861, 0.926, 0.84, 0.808, 0.846, 0.827, 0.734, 0.609, 0.569, 0.651, 0.702, 0.742, 0.776, 0.755, 0.777, 0.828, 0.845, 0.848, 0.788, 0.598, 0.324, 0.096, 6e-3, 0, 0, 0, 0, 0.092, 0.302, 0.459, 0.473, 0.32, 0.219, 0.421, 0.675, 0.793, 0.821, 0.771, 0.71, 0.675, 0.631, 0.587, 0.556, 0.585, 0.688, 0.72, 0.646, 0.558, 0.377, 0.118, 0.113, 0.372, 0.498, 0.335, 0.133, 0.159, 0.298, 0.374, 0.367, 0.23, 0.061, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.158, 0.497, 0.714, 0.814, 0.936, 0.985, 0.939, 0.873, 0.774, 0.681, 0.741, 0.849, 0.838, 0.734, 0.595, 0.577, 0.744, 0.869, 0.849, 0.691, 0.459, 0.454, 0.689, 0.785, 0.684, 0.626, 0.663, 0.687, 0.717, 0.822, 0.89, 0.882, 0.838, 0.682, 0.416, 0.174, 0.039, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.021, 0.242, 0.646, 0.88, 0.891, 0.838, 0.764, 0.682, 0.617, 0.6, 0.622, 0.615, 0.523, 0.393, 0.239, 0.073, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.01, 0.051, 0.123, 0.173, 0.175, 0.155, 0.099, 0.028, 0.198, 0.595, 0.779, 0.813, 0.924, 0.959, 0.901, 0.833, 0.768, 0.731, 0.76, 0.845, 0.867, 0.748, 0.584, 0.57, 0.697, 0.663, 0.475, 0.432, 0.577, 0.78, 0.849, 0.769, 0.716, 0.744, 0.791, 0.802, 0.793, 0.765, 0.701, 0.595, 0.528, 0.517, 0.568, 0.756, 0.879, 0.875, 0.901, 0.907, 0.875, 0.888, 0.936, 0.909, 0.765, 0.631, 0.638, 0.717, 0.777, 0.843, 0.82, 0.712, 0.685, 0.733, 0.799, 0.836, 0.74, 0.584, 0.522, 0.579, 0.657, 0.549, 0.361, 0.388, 0.631, 0.811, 0.811, 0.762, 0.722, 0.749, 0.811, 0.815, 0.769, 0.685, 0.669, 0.77, 0.848, 0.758, 0.523, 0.262, 0.161, 0.394, 0.716, 0.825, 0.828, 0.809, 0.712, 0.496, 0.252, 0.32, 0.655, 0.827, 0.799, 0.668, 0.449, 0.371, 0.555, 0.776, 0.856, 0.816, 0.778, 0.825, 0.866, 0.842, 0.753, 0.647, 0.623, 0.665, 0.739, 0.797, 0.691, 0.391, 0.123, 0.025, 0.02, 0.027, 0.027, 0.027, 0.021, 7e-3, 0, 7e-3, 0.027, 0.054, 0.058, 0.023, 0.176, 0.548, 0.814, 0.909, 0.887, 0.822, 0.806, 0.79, 0.747, 0.677, 0.647, 0.74, 0.787, 0.646, 0.424, 0.413, 0.685, 0.882, 0.877, 0.843, 0.838, 0.695, 0.402, 0.319, 0.553, 0.761, 0.776, 0.755, 0.767, 0.796, 0.824, 0.813, 0.77, 0.687, 0.549, 0.487, 0.614, 0.79, 0.857, 0.837, 0.802, 0.721, 0.493, 0.285, 0.385, 0.643, 0.78, 0.829, 0.823, 0.685, 0.566, 0.631, 0.687, 0.65, 0.627, 0.618, 0.583, 0.487, 0.41, 0.495, 0.612, 0.611, 0.587, 0.612, 0.683, 0.722, 0.583, 0.305, 0.088, 0.01, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.021, 0.228, 0.594, 0.829, 0.896, 0.87, 0.798, 0.674, 0.513, 0.437, 0.495, 0.651, 0.748, 0.633, 0.384, 0.184, 0.091, 0.065, 0.063, 0.08, 0.098, 0.067, 0.018, 0.166, 0.514, 0.779, 0.875, 0.823, 0.797, 0.873, 0.883, 0.841, 0.815, 0.822, 0.852, 0.84, 0.803, 0.801, 0.833, 0.855, 0.826, 0.78, 0.79, 0.837, 0.857, 0.865, 0.867, 0.864, 0.857, 0.73, 0.469, 0.328, 0.451, 0.685, 0.838, 0.806, 0.607, 0.36, 0.188, 0.128, 0.088, 0.026, 0, 6e-3, 0.033, 0.05, 0.026, 3e-3, 0.047, 0.291, 0.659, 0.858, 0.88, 0.866, 0.837, 0.773, 0.689, 0.648, 0.607, 0.537, 0.541, 0.579, 0.588, 0.621, 0.592, 0.59, 0.748, 0.829, 0.756, 0.68, 0.62, 0.648, 0.769, 0.67, 0.464, 0.579, 0.799, 0.767, 0.624, 0.629, 0.759, 0.867, 0.905, 0.885, 0.823, 0.789, 0.806, 0.798, 0.745, 0.704, 0.706, 0.723, 0.722, 0.696, 0.604, 0.468, 0.488, 0.684, 0.821, 0.836, 0.815, 0.789, 0.753, 0.726, 0.723, 0.711, 0.61, 0.359, 0.096, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.167, 0.502, 0.61, 0.586, 0.742, 0.872, 0.834, 0.743, 0.653, 0.536, 0.503, 0.652, 0.805, 0.82, 0.682, 0.477, 0.474, 0.693, 0.814, 0.775, 0.712, 0.679, 0.718, 0.782, 0.804, 0.791, 0.778, 0.765, 0.721, 0.614, 0.579, 0.744, 0.885, 0.85, 0.771, 0.755, 0.771, 0.752, 0.71, 0.674, 0.644, 0.597, 0.6, 0.722, 0.839, 0.88, 0.859, 0.803, 0.778, 0.768, 0.717, 0.655, 0.602, 0.554, 0.525, 0.44, 0.244, 0.06, 0, 0, 0, 0, 0.048, 0.274, 0.585, 0.704, 0.711, 0.74, 0.698, 0.556, 0.393, 0.324, 0.348, 0.393, 0.45, 0.446, 0.317, 0.239, 0.369, 0.551, 0.622, 0.52, 0.269, 0.061, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.038, 0.237, 0.573, 0.793, 0.82, 0.781, 0.802, 0.891, 0.859, 0.637, 0.515, 0.662, 0.839, 0.863, 0.816, 0.773, 0.724, 0.739, 0.847, 0.914, 0.746, 0.47, 0.307, 0.214, 0.406, 0.813, 0.922, 0.715, 0.44, 0.232, 0.142, 0.115, 0.107, 0.109, 0.11, 0.118, 0.115, 0.065, 0.013, 0.165, 0.511, 0.695, 0.769, 0.919, 0.954, 0.897, 0.887, 0.822, 0.728, 0.691, 0.726, 0.792, 0.845, 0.921, 0.911, 0.853, 0.868, 0.849, 0.785, 0.781, 0.841, 0.894, 0.892, 0.873, 0.875, 0.866, 0.847, 0.846, 0.85, 0.76, 0.537, 0.441, 0.626, 0.803, 0.835, 0.849, 0.849, 0.835, 0.828, 0.741, 0.587, 0.486, 0.529, 0.728, 0.881, 0.856, 0.783, 0.802, 0.881, 0.903, 0.895, 0.879, 0.843, 0.849, 0.859, 0.809, 0.756, 0.687, 0.586, 0.554, 0.627, 0.764, 0.849, 0.873, 0.903, 0.854, 0.614, 0.292, 0.127, 0.077, 0.024, 0, 0, 0, 0, 0, 0, 0.01, 0.03, 0.03, 0.033, 0.235, 0.584, 0.798, 0.922, 0.979, 0.908, 0.751, 0.54, 0.469, 0.644, 0.798, 0.842, 0.815, 0.652, 0.546, 0.642, 0.75, 0.791, 0.833, 0.806, 0.691, 0.594, 0.589, 0.697, 0.785, 0.742, 0.668, 0.608, 0.673, 0.885, 0.979, 0.935, 0.863, 0.791, 0.791, 0.736, 0.513, 0.306, 0.377, 0.656, 0.792, 0.703, 0.57, 0.578, 0.724, 0.813, 0.822, 0.817, 0.764, 0.662, 0.609, 0.655, 0.688, 0.629, 0.502, 0.526, 0.753, 0.847, 0.784, 0.768, 0.732, 0.568, 0.315, 0.104, 0.014, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.14, 0.5, 0.805, 0.904, 0.907, 0.872, 0.814, 0.756, 0.711, 0.704, 0.778, 0.839, 0.694, 0.573, 0.751, 0.917, 0.843, 0.625, 0.438, 0.455, 0.569, 0.542, 0.545, 0.729, 0.825, 0.795, 0.712, 0.588, 0.546, 0.645, 0.801, 0.871, 0.857, 0.78, 0.683, 0.706, 0.814, 0.866, 0.853, 0.835, 0.821, 0.727, 0.511, 0.402, 0.548, 0.663, 0.55, 0.551, 0.8, 0.934, 0.901, 0.857, 0.831, 0.848, 0.86, 0.751, 0.51, 0.29, 0.15, 0.064, 0.037, 0.033, 0.048, 0.089, 0.1, 0.06, 0.016, 0.079, 0.34, 0.61, 0.612, 0.448, 0.485, 0.732, 0.867, 0.855, 0.759, 0.61, 0.533, 0.608, 0.808, 0.963, 0.986, 0.933, 0.844, 0.794, 0.824, 0.833, 0.791, 0.795, 0.842, 0.878, 0.883, 0.837, 0.787, 0.802, 0.834, 0.819, 0.683, 0.434, 0.197, 0.061, 0.219, 0.587, 0.748, 0.734, 0.736, 0.706, 0.61, 0.382, 0.172, 0.33, 0.693, 0.849, 0.824, 0.643, 0.308, 0.101, 0.152, 0.192, 0.081, 8e-3, 0.013, 0.013, 5e-3, 4e-3, 0.013, 0.036, 0.049, 0.022, 0, 0.174, 0.53, 0.711, 0.652, 0.658, 0.838, 0.936, 0.869, 0.775, 0.688, 0.575, 0.504, 0.604, 0.79, 0.862, 0.73, 0.49, 0.457, 0.683, 0.807, 0.766, 0.743, 0.746, 0.768, 0.802, 0.794, 0.765, 0.754, 0.734, 0.684, 0.658, 0.736, 0.849, 0.881, 0.859, 0.799, 0.703, 0.7, 0.771, 0.736, 0.683, 0.76, 0.809, 0.771, 0.754, 0.727, 0.686, 0.698, 0.75, 0.789, 0.78, 0.765, 0.808, 0.836, 0.771, 0.646, 0.543, 0.583, 0.756, 0.785, 0.514, 0.223, 0.214, 0.447, 0.681, 0.788, 0.832, 0.846, 0.831, 0.82, 0.812, 0.789, 0.732, 0.665, 0.635, 0.644, 0.645, 0.65, 0.709, 0.769, 0.768, 0.745, 0.743, 0.766, 0.762, 0.696, 0.637, 0.604, 0.565, 0.502, 0.386, 0.21, 0.054, 0, 0, 0.173, 0.551, 0.781, 0.802, 0.801, 0.792, 0.733, 0.656, 0.644, 0.705, 0.729, 0.652, 0.548, 0.489, 0.456, 0.388, 0.345, 0.379, 0.41, 0.425, 0.451, 0.441, 0.427, 0.49, 0.512, 0.458, 0.48, 0.559, 0.62, 0.576, 0.348, 0.094, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.178, 0.545, 0.746, 0.816, 0.931, 0.979, 0.945, 0.89, 0.831, 0.807, 0.861, 0.923, 0.839, 0.578, 0.485, 0.744, 0.965, 0.965, 0.89, 0.834, 0.822, 0.845, 0.86, 0.824, 0.808, 0.836, 0.832, 0.809, 0.812, 0.74, 0.569, 0.432, 0.472, 0.676, 0.771, 0.65, 0.408, 0.178, 0.076, 0.06, 0.062, 0.064, 0.072, 0.063, 0.023, 0, 0.162, 0.54, 0.825, 0.914, 0.931, 0.924, 0.925, 0.932, 0.921, 0.87, 0.831, 0.814, 0.709, 0.566, 0.495, 0.545, 0.732, 0.86, 0.89, 0.868, 0.755, 0.722, 0.831, 0.911, 0.912, 0.873, 0.828, 0.784, 0.58, 0.334, 0.311, 0.462, 0.693, 0.845, 0.871, 0.888, 0.896, 0.806, 0.635, 0.545, 0.631, 0.776, 0.829, 0.839, 0.829, 0.721, 0.603, 0.638, 0.705, 0.633, 0.595, 0.72, 0.832, 0.85, 0.792, 0.715, 0.718, 0.702, 0.618, 0.521, 0.379, 0.41, 0.717, 0.89, 0.763, 0.508, 0.303, 0.208, 0.137, 0.09, 0.083, 0.078, 0.076, 0.107, 0.125, 0.073, 0.015, 0, 0.147, 0.48, 0.678, 0.694, 0.779, 0.911, 0.94, 0.873, 0.788, 0.697, 0.597, 0.531, 0.565, 0.696, 0.792, 0.836, 0.813, 0.69, 0.641, 0.722, 0.782, 0.802, 0.804, 0.709, 0.567, 0.498, 0.459, 0.519, 0.735, 0.83, 0.728, 0.684, 0.745, 0.78, 0.796, 0.822, 0.838, 0.826, 0.764, 0.691, 0.703, 0.767, 0.788, 0.795, 0.785, 0.773, 0.811, 0.821, 0.725, 0.476, 0.227, 0.352, 0.724, 0.889, 0.857, 0.795, 0.75, 0.764, 0.78, 0.758, 0.735, 0.679, 0.504, 0.241, 0.052, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.124, 0.456, 0.754, 0.858, 0.889, 0.892, 0.827, 0.758, 0.704, 0.618, 0.546, 0.485, 0.352, 0.252, 0.404, 0.688, 0.814, 0.779, 0.691, 0.66, 0.725, 0.694, 0.58, 0.524, 0.505, 0.601, 0.737, 0.735, 0.692, 0.682, 0.651, 0.606, 0.557, 0.468, 0.279, 0.078, 1e-3, 0, 0, 0, 0.088, 0.367, 0.668, 0.778, 0.759, 0.648, 0.467, 0.407, 0.487, 0.508, 0.543, 0.686, 0.721, 0.618, 0.555, 0.539, 0.487, 0.404, 0.323, 0.302, 0.387, 0.497, 0.545, 0.507, 0.326, 0.095, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 8e-3, 0.016, 8e-3, 0, 0.149, 0.519, 0.819, 0.912, 0.949, 0.96, 0.91, 0.823, 0.721, 0.628, 0.641, 0.787, 0.911, 0.859, 0.721, 0.677, 0.747, 0.74, 0.523, 0.402, 0.595, 0.796, 0.827, 0.765, 0.692, 0.702, 0.776, 0.823, 0.83, 0.775, 0.64, 0.5, 0.486, 0.645, 0.764, 0.702, 0.614, 0.562, 0.62, 0.838, 0.968, 0.967, 0.973, 0.936, 0.806, 0.55, 0.287, 0.204, 0.195, 0.152, 0.125, 0.132, 0.158, 0.139, 0.062, 8e-3, 0, 0.198, 0.647, 0.948, 0.985, 0.94, 0.874, 0.81, 0.769, 0.761, 0.796, 0.853, 0.896, 0.862, 0.786, 0.812, 0.902, 0.942, 0.927, 0.86, 0.816, 0.853, 0.857, 0.808, 0.774, 0.762, 0.764, 0.765, 0.767, 0.815, 0.848, 0.792, 0.776, 0.844, 0.837, 0.753, 0.739, 0.823, 0.9, 0.778, 0.488, 0.467, 0.753, 0.888, 0.728, 0.482, 0.386, 0.478, 0.662, 0.813, 0.876, 0.844, 0.707, 0.682, 0.853, 0.94, 0.896, 0.893, 0.901, 0.855, 0.793, 0.739, 0.715, 0.725, 0.688, 0.591, 0.597, 0.732, 0.804, 0.767, 0.669, 0.52, 0.458, 0.613, 0.806, 0.861, 0.852, 0.808, 0.725, 0.656, 0.587, 0.47, 0.46, 0.643, 0.741, 0.684, 0.692, 0.781, 0.813, 0.773, 0.692, 0.539, 0.297, 0.078, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.045, 0.194, 0.484, 0.778, 0.872, 0.872, 0.878, 0.834, 0.773, 0.731, 0.676, 0.717, 0.898, 0.989, 0.936, 0.844, 0.771, 0.765, 0.813, 0.828, 0.792, 0.782, 0.79, 0.777, 0.769, 0.773, 0.741, 0.69, 0.674, 0.694, 0.742, 0.731, 0.645, 0.662, 0.787, 0.817, 0.79, 0.869, 0.958, 0.955, 0.935, 0.929, 0.898, 0.847, 0.802, 0.772, 0.764, 0.72, 0.588, 0.379, 0.165, 0.061, 0.05, 0.058, 0.072, 0.097, 0.154, 0.195, 0.13, 0.033, 0.044, 0.278, 0.654, 0.88, 0.924, 0.924, 0.901, 0.862, 0.837, 0.815, 0.785, 0.791, 0.87, 0.924, 0.858, 0.772, 0.78, 0.871, 0.946, 0.922, 0.872, 0.855, 0.847, 0.846, 0.806, 0.702, 0.675, 0.745, 0.772, 0.772, 0.796, 0.658, 0.405, 0.38, 0.51, 0.546, 0.587, 0.722, 0.803, 0.792, 0.765, 0.753, 0.724, 0.68, 0.691, 0.709, 0.715, 0.764, 0.802, 0.819, 0.847, 0.847, 0.825, 0.79, 0.68, 0.474, 0.233, 0.058, 0, 0, 3e-3, 9e-3, 0.02, 0.025, 0.011, 0, 0, 0.096, 0.378, 0.639, 0.661, 0.667, 0.841, 0.949, 0.898, 0.813, 0.656, 0.35, 0.17, 0.416, 0.768, 0.815, 0.718, 0.663, 0.497, 0.204, 0.16, 0.474, 0.767, 0.848, 0.85, 0.87, 0.872, 0.831, 0.753, 0.665, 0.612, 0.531, 0.513, 0.676, 0.785, 0.753, 0.74, 0.81, 0.878, 0.889, 0.869, 0.815, 0.708, 0.596, 0.449, 0.213, 0.039, 0, 0, 0, 0, 0, 0.164, 0.538, 0.789, 0.803, 0.717, 0.639, 0.68, 0.801, 0.83, 0.733, 0.638, 0.587, 0.444, 0.32, 0.417, 0.493, 0.415, 0.244, 0.172, 0.38, 0.596, 0.609, 0.526, 0.517, 0.655, 0.751, 0.675, 0.54, 0.434, 0.379, 0.409, 0.51, 0.581, 0.579, 0.519, 0.339, 0.102, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.099, 0.393, 0.683, 0.736, 0.744, 0.886, 0.961, 0.896, 0.799, 0.714, 0.666, 0.732, 0.865, 0.901, 0.819, 0.7, 0.674, 0.715, 0.593, 0.359, 0.412, 0.719, 0.858, 0.821, 0.778, 0.756, 0.782, 0.805, 0.758, 0.661, 0.539, 0.453, 0.439, 0.537, 0.743, 0.849, 0.852, 0.811, 0.579, 0.258, 0.066, 8e-3, 0, 7e-3, 0.023, 0.03, 0.022, 7e-3, 0, 0.017, 0.258, 0.68, 0.78, 0.543, 0.475, 0.692, 0.854, 0.835, 0.753, 0.694, 0.728, 0.813, 0.843, 0.809, 0.768, 0.749, 0.746, 0.666, 0.601, 0.717, 0.83, 0.795, 0.704, 0.685, 0.741, 0.701, 0.629, 0.7, 0.799, 0.807, 0.773, 0.738, 0.645, 0.489, 0.347, 0.199, 0.055, 0, 0, 0, 0.07, 0.317, 0.622, 0.703, 0.652, 0.713, 0.767, 0.7, 0.591, 0.555, 0.592, 0.565, 0.363, 0.158, 0.242, 0.489, 0.621, 0.588, 0.488, 0.346, 0.145, 0.02, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 6e-3, 0.035, 0.101, 0.172, 0.217, 0.249, 0.284, 0.255, 0.117, 0.209, 0.628, 0.884, 0.843, 0.688, 0.659, 0.851, 0.924, 0.827, 0.792, 0.83, 0.786, 0.573, 0.453, 0.64, 0.882, 0.899, 0.772, 0.684, 0.684, 0.723, 0.753, 0.779, 0.784, 0.757, 0.68, 0.569, 0.525, 0.546, 0.633, 0.746, 0.812, 0.877, 0.868, 0.739, 0.736, 0.897, 0.945, 0.836, 0.682, 0.59, 0.626, 0.726, 0.82, 0.87, 0.813, 0.689, 0.654, 0.723, 0.799, 0.84, 0.741, 0.513, 0.375, 0.433, 0.618, 0.735, 0.657, 0.573, 0.66, 0.794, 0.876, 0.926, 0.939, 0.929, 0.893, 0.809, 0.738, 0.725, 0.698, 0.625, 0.584, 0.585, 0.56, 0.595, 0.752, 0.863, 0.861, 0.836, 0.779, 0.598, 0.308, 0.224, 0.497, 0.75, 0.793, 0.797, 0.809, 0.756, 0.677, 0.642, 0.603, 0.629, 0.781, 0.879, 0.863, 0.841, 0.845, 0.852, 0.869, 0.883, 0.877, 0.882, 0.82, 0.553, 0.246, 0.13, 0.108, 0.097, 0.126, 0.164, 0.177, 0.171, 0.164, 0.167, 0.161, 0.168, 0.172, 0.098, 0.019, 0.087, 0.396, 0.767, 0.932, 0.947, 0.932, 0.889, 0.838, 0.809, 0.745, 0.671, 0.744, 0.89, 0.919, 0.852, 0.791, 0.775, 0.746, 0.624, 0.612, 0.829, 0.964, 0.94, 0.891, 0.843, 0.835, 0.864, 0.858, 0.752, 0.705, 0.851, 0.947, 0.876, 0.829, 0.869, 0.786, 0.467, 0.301, 0.548, 0.819, 0.885, 0.848, 0.799, 0.835, 0.908, 0.902, 0.782, 0.702, 0.746, 0.772, 0.778, 0.798, 0.816, 0.795, 0.65, 0.508, 0.497, 0.514, 0.581, 0.711, 0.746, 0.721, 0.691, 0.693, 0.776, 0.83, 0.768, 0.647, 0.548, 0.517, 0.593, 0.752, 0.792, 0.59, 0.291, 0.159, 0.173, 0.086, 0, 0.176, 0.549, 0.755, 0.766, 0.738, 0.687, 0.649, 0.61, 0.617, 0.65, 0.594, 0.505, 0.524, 0.609, 0.495, 0.27, 0.291, 0.51, 0.659, 0.631, 0.564, 0.554, 0.524, 0.447, 0.386, 0.436, 0.531, 0.58, 0.494, 0.241, 0.044, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.19, 0.591, 0.829, 0.868, 0.873, 0.829, 0.788, 0.817, 0.882, 0.946, 0.988, 0.981, 0.962, 0.978, 0.998, 0.948, 0.805, 0.546, 0.241, 0.093, 0.075, 0.069, 0.071, 0.077, 0.068, 0.048, 0.034, 0.028, 0.036, 0.034, 0.012, 0.132, 0.464, 0.718, 0.801, 0.891, 0.959, 0.933, 0.875, 0.841, 0.817, 0.827, 0.853, 0.697, 0.456, 0.512, 0.778, 0.909, 0.867, 0.796, 0.809, 0.886, 0.882, 0.753, 0.654, 0.682, 0.789, 0.897, 0.902, 0.709, 0.512, 0.611, 0.825, 0.9, 0.869, 0.792, 0.714, 0.723, 0.807, 0.852, 0.856, 0.884, 0.932, 0.933, 0.865, 0.781, 0.769, 0.816, 0.839, 0.838, 0.831, 0.807, 0.743, 0.519, 0.272, 0.368, 0.693, 0.846, 0.816, 0.854, 0.871, 0.662, 0.336, 0.198, 0.455, 0.813, 0.901, 0.853, 0.872, 0.88, 0.823, 0.802, 0.828, 0.84, 0.755, 0.538, 0.321, 0.218, 0.197, 0.204, 0.206, 0.205, 0.216, 0.228, 0.2, 0.111, 0.026, 0.059, 0.289, 0.611, 0.809, 0.871, 0.899, 0.888, 0.837, 0.78, 0.708, 0.659, 0.653, 0.65, 0.656, 0.669, 0.615, 0.583, 0.727, 0.854, 0.803, 0.655, 0.555, 0.602, 0.62, 0.625, 0.757, 0.802, 0.77, 0.849, 0.91, 0.864, 0.817, 0.815, 0.8, 0.779, 0.801, 0.817, 0.81, 0.827, 0.846, 0.837, 0.787, 0.634, 0.415, 0.361, 0.537, 0.701, 0.738, 0.766, 0.805, 0.798, 0.766, 0.746, 0.716, 0.636, 0.507, 0.299, 0.082, 0, 0, 0, 0.136, 0.431, 0.635, 0.674, 0.653, 0.684, 0.785, 0.856, 0.84, 0.767, 0.701, 0.646, 0.592, 0.547, 0.5, 0.456, 0.451, 0.481, 0.499, 0.509, 0.472, 0.292, 0.079, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.101, 0.397, 0.676, 0.788, 0.878, 0.949, 0.931, 0.876, 0.819, 0.768, 0.798, 0.866, 0.813, 0.744, 0.801, 0.871, 0.864, 0.83, 0.798, 0.748, 0.572, 0.346, 0.359, 0.582, 0.745, 0.709, 0.677, 0.824, 0.923, 0.879, 0.843, 0.777, 0.59, 0.336, 0.12, 0.018, 0, 4e-3, 0.015, 0.022, 0.016, 7e-3, 8e-3, 0.012, 6e-3, 0, 0.18, 0.609, 0.924, 0.971, 0.947, 0.922, 0.886, 0.849, 0.847, 0.903, 0.873, 0.776, 0.8, 0.868, 0.84, 0.663, 0.433, 0.44, 0.678, 0.819, 0.707, 0.506, 0.425, 0.42, 0.539, 0.792, 0.874, 0.751, 0.688, 0.778, 0.889, 0.882, 0.807, 0.785, 0.801, 0.801, 0.813, 0.835, 0.769, 0.661, 0.693, 0.775, 0.741, 0.689, 0.736, 0.831, 0.86, 0.766, 0.575, 0.354, 0.181, 0.288, 0.625, 0.797, 0.822, 0.836, 0.772, 0.563, 0.334, 0.427, 0.745, 0.879, 0.776, 0.537, 0.326, 0.393, 0.661, 0.815, 0.74, 0.504, 0.282, 0.176, 0.122, 0.097, 0.098, 0.088, 0.08, 0.098, 0.111, 0.077, 0.023, 0, 0.19, 0.589, 0.837, 0.898, 0.914, 0.873, 0.805, 0.759, 0.73, 0.672, 0.674, 0.826, 0.94, 0.904, 0.842, 0.807, 0.725, 0.568, 0.398, 0.222, 0.163, 0.386, 0.673, 0.792, 0.78, 0.715, 0.696, 0.764, 0.827, 0.831, 0.803, 0.745, 0.628, 0.487, 0.309, 0.097, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.052, 0.261, 0.542, 0.674, 0.609, 0.565, 0.701, 0.793, 0.723, 0.616, 0.54, 0.487, 0.404, 0.314, 0.322, 0.395, 0.38, 0.313, 0.362, 0.497, 0.595, 0.581, 0.37, 0.104, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.049, 0.289, 0.639, 0.827, 0.9, 0.971, 0.954, 0.876, 0.884, 0.931, 0.844, 0.667, 0.632, 0.776, 0.902, 0.83, 0.55, 0.397, 0.592, 0.831, 0.918, 0.943, 0.938, 0.856, 0.634, 0.348, 0.144, 0.038, 1e-3, 0.01, 0.036, 0.062, 0.086, 0.091, 0.05, 0.01, 0.069, 0.347, 0.711, 0.886, 0.894, 0.855, 0.8, 0.734, 0.551, 0.304, 0.347, 0.594, 0.639, 0.501, 0.496, 0.693, 0.813, 0.788, 0.756, 0.744, 0.775, 0.83, 0.839, 0.802, 0.766, 0.715, 0.58, 0.352, 0.123, 0.014, 0, 0, 0, 0.068, 0.292, 0.55, 0.649, 0.673, 0.75, 0.787, 0.706, 0.628, 0.658, 0.674, 0.57, 0.345, 0.103, 3e-3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.022, 0.073, 0.104, 0.109, 0.113, 0.085, 0.027, 0, 0.243, 0.736, 0.919, 0.696, 0.503, 0.605, 0.855, 0.983, 0.964, 0.923, 0.935, 0.839, 0.569, 0.457, 0.634, 0.798, 0.828, 0.824, 0.822, 0.799, 0.778, 0.835, 0.911, 0.866, 0.587, 0.312, 0.446, 0.791, 0.94, 0.894, 0.832, 0.823, 0.844, 0.856, 0.808, 0.669, 0.524, 0.584, 0.778, 0.81, 0.784, 0.876, 0.934, 0.893, 0.727, 0.452, 0.346, 0.539, 0.768, 0.836, 0.809, 0.777, 0.765, 0.783, 0.762, 0.551, 0.347, 0.488, 0.746, 0.815, 0.827, 0.845, 0.782, 0.635, 0.509, 0.607, 0.821, 0.878, 0.83, 0.787, 0.731, 0.64, 0.573, 0.572, 0.634, 0.765, 0.856, 0.817, 0.715, 0.699, 0.726, 0.591, 0.37, 0.413, 0.679, 0.8, 0.784, 0.78, 0.774, 0.788, 0.821, 0.786, 0.726, 0.766, 0.842, 0.868, 0.864, 0.838, 0.804, 0.803, 0.819, 0.779, 0.565, 0.255, 0.093, 0.057, 0.025, 5e-3, 0, 0, 8e-3, 0.018, 0.018, 0.014, 0.02, 0.03, 0.02, 3e-3, 0, 0.159, 0.514, 0.731, 0.808, 0.931, 0.997, 0.979, 0.946, 0.865, 0.751, 0.755, 0.876, 0.918, 0.869, 0.882, 0.931, 0.914, 0.834, 0.74, 0.755, 0.859, 0.9, 0.908, 0.949, 0.937, 0.858, 0.803, 0.809, 0.84, 0.861, 0.808, 0.653, 0.588, 0.665, 0.743, 0.786, 0.769, 0.788, 0.903, 0.944, 0.832, 0.708, 0.672, 0.621, 0.609, 0.745, 0.817, 0.738, 0.668, 0.665, 0.636, 0.62, 0.724, 0.826, 0.835, 0.775, 0.625, 0.379, 0.154, 0.04, 0.027, 0.065, 0.101, 0.122, 0.119, 0.123, 0.124, 0.072, 0.016, 0.075, 0.364, 0.728, 0.899, 0.924, 0.914, 0.872, 0.814, 0.747, 0.558, 0.279, 0.35, 0.758, 0.966, 0.931, 0.889, 0.86, 0.762, 0.62, 0.637, 0.796, 0.839, 0.798, 0.824, 0.856, 0.845, 0.845, 0.888, 0.883, 0.727, 0.521, 0.404, 0.289, 0.182, 0.347, 0.673, 0.809, 0.81, 0.814, 0.793, 0.746, 0.753, 0.807, 0.777, 0.714, 0.738, 0.814, 0.86, 0.852, 0.833, 0.828, 0.75, 0.561, 0.479, 0.629, 0.8, 0.871, 0.891, 0.848, 0.756, 0.66, 0.573, 0.652, 0.871, 0.948, 0.879, 0.804, 0.761, 0.735, 0.693, 0.565, 0.304, 0.076, 3e-3, 0, 0, 0, 0, 0, 0, 0.204, 0.633, 0.876, 0.9, 0.87, 0.813, 0.79, 0.76, 0.718, 0.731, 0.782, 0.79, 0.715, 0.623, 0.581, 0.555, 0.505, 0.492, 0.54, 0.554, 0.575, 0.621, 0.571, 0.502, 0.518, 0.503, 0.329, 0.142, 0.203, 0.429, 0.582, 0.558, 0.36, 0.13, 0.017, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.144, 0.477, 0.693, 0.732, 0.821, 0.927, 0.917, 0.856, 0.786, 0.678, 0.687, 0.836, 0.863, 0.776, 0.775, 0.818, 0.785, 0.728, 0.754, 0.823, 0.852, 0.861, 0.882, 0.848, 0.7, 0.488, 0.262, 0.128, 0.307, 0.651, 0.805, 0.801, 0.794, 0.796, 0.766, 0.757, 0.803, 0.818, 0.796, 0.804, 0.842, 0.846, 0.814, 0.811, 0.81, 0.704, 0.477, 0.238, 0.092, 0.049, 0.056, 0.064, 0.081, 0.1, 0.065, 0.023, 0.019, 0.017, 0.026, 0.036, 0.016, 0.081, 0.36, 0.699, 0.862, 0.875, 0.829, 0.75, 0.685, 0.645, 0.612, 0.579, 0.548, 0.504, 0.48, 0.609, 0.805, 0.83, 0.763, 0.749, 0.783, 0.839, 0.866, 0.857, 0.827, 0.804, 0.795, 0.769, 0.705, 0.596, 0.393, 0.132, 5e-3, 0.072, 0.327, 0.636, 0.768, 0.749, 0.767, 0.849, 0.803, 0.549, 0.37, 0.498, 0.707, 0.802, 0.839, 0.8, 0.676, 0.502, 0.309, 0.22, 0.272, 0.329, 0.246, 0.086, 7e-3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.038, 0.176, 0.358, 0.571, 0.836, 0.984, 0.984, 0.935, 0.843, 0.759, 0.76, 0.813, 0.806, 0.72, 0.685, 0.675, 0.632, 0.677, 0.797, 0.871, 0.873, 0.857, 0.867, 0.869, 0.875, 0.915, 0.935, 0.889, 0.786, 0.727, 0.77, 0.792, 0.76, 0.746, 0.728, 0.612, 0.352, 0.126, 0.16, 0.358, 0.569, 0.741, 0.804, 0.81, 0.83, 0.866, 0.882, 0.854, 0.801, 0.728, 0.68, 0.709, 0.706, 0.538, 0.445, 0.587, 0.595, 0.392, 0.391, 0.651, 0.798, 0.747, 0.686, 0.679, 0.725, 0.781, 0.789, 0.759, 0.704, 0.615, 0.448, 0.218, 0.049, 0, 0, 0, 0, 0, 0, 0.098, 0.365, 0.672, 0.874, 0.95, 0.965, 0.896, 0.784, 0.771, 0.813, 0.77, 0.583, 0.312, 0.093, 8e-3, 6e-3, 0.023, 0.041, 0.043, 0.025, 6e-3, 0, 0, 0, 0, 0, 0.089, 0.358, 0.64, 0.77, 0.739, 0.707, 0.827, 0.876, 0.763, 0.634, 0.572, 0.622, 0.692, 0.664, 0.642, 0.748, 0.839, 0.837, 0.774, 0.596, 0.316, 0.089, 7e-3, 0, 4e-3, 8e-3, 0.025, 0.07, 0.103, 0.08, 0.026, 0, 0.072, 0.331, 0.662, 0.833, 0.845, 0.801, 0.716, 0.643, 0.628, 0.488, 0.217, 0.243, 0.582, 0.801, 0.799, 0.73, 0.672, 0.599, 0.531, 0.558, 0.675, 0.79, 0.836, 0.835, 0.807, 0.744, 0.608, 0.34, 0.085, 0, 0, 0, 0, 0, 0.032, 0.14, 0.318, 0.47, 0.597, 0.753, 0.823, 0.798, 0.745, 0.718, 0.733, 0.68, 0.497, 0.231, 0.123, 0.273, 0.395, 0.31, 0.141, 0.108, 0.255, 0.387, 0.386, 0.238, 0.063, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.031, 0.191, 0.504, 0.81, 0.966, 1, 1, 0.982, 0.877, 0.694, 0.498, 0.283, 0.342, 0.732, 0.912, 0.833, 0.785, 0.801, 0.828, 0.824, 0.811, 0.78, 0.742, 0.764, 0.841, 0.914, 0.913, 0.771, 0.53, 0.272, 0.169, 0.423, 0.761, 0.844, 0.838, 0.875, 0.884, 0.739, 0.44, 0.398, 0.71, 0.914, 0.892, 0.749, 0.474, 0.293, 0.441, 0.744, 0.881, 0.783, 0.523, 0.266, 0.15, 0.11, 0.076, 0.068, 0.089, 0.101, 0.103, 0.089, 0.039, 3e-3, 0.14, 0.468, 0.706, 0.734, 0.77, 0.885, 0.932, 0.92, 0.91, 0.87, 0.838, 0.881, 0.964, 0.979, 0.907, 0.682, 0.309, 0.194, 0.422, 0.661, 0.857, 0.957, 0.898, 0.81, 0.807, 0.854, 0.875, 0.87, 0.857, 0.826, 0.811, 0.858, 0.915, 0.916, 0.865, 0.798, 0.699, 0.551, 0.522, 0.691, 0.836, 0.858, 0.841, 0.839, 0.854, 0.81, 0.636, 0.502, 0.61, 0.743, 0.62, 0.496, 0.645, 0.807, 0.778, 0.683, 0.624, 0.59, 0.605, 0.724, 0.857, 0.876, 0.854, 0.871, 0.799, 0.588, 0.313, 0.084, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.137, 0.467, 0.703, 0.786, 0.89, 0.968, 0.963, 0.924, 0.878, 0.837, 0.777, 0.712, 0.708, 0.689, 0.662, 0.766, 0.889, 0.895, 0.845, 0.797, 0.781, 0.847, 0.939, 0.953, 0.907, 0.874, 0.901, 0.948, 0.945, 0.904, 0.846, 0.778, 0.741, 0.806, 0.893, 0.854, 0.745, 0.756, 0.906, 0.975, 0.907, 0.845, 0.862, 0.851, 0.692, 0.559, 0.674, 0.813, 0.722, 0.619, 0.711, 0.842, 0.898, 0.911, 0.899, 0.869, 0.842, 0.859, 0.832, 0.743, 0.737, 0.786, 0.797, 0.805, 0.811, 0.763, 0.663, 0.572, 0.446, 0.262, 0.241, 0.507, 0.803, 0.903, 0.879, 0.806, 0.757, 0.795, 0.827, 0.813, 0.806, 0.796, 0.75, 0.687, 0.672, 0.726, 0.788, 0.803, 0.822, 0.871, 0.88, 0.779, 0.523, 0.22, 0.056, 0.011, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.074, 0.278, 0.539, 0.749, 0.83, 0.82, 0.811, 0.81, 0.762, 0.67, 0.691, 0.844, 0.922, 0.887, 0.857, 0.849, 0.803, 0.631, 0.404, 0.46, 0.739, 0.755, 0.48, 0.287, 0.34, 0.507, 0.674, 0.797, 0.836, 0.806, 0.781, 0.795, 0.816, 0.853, 0.89, 0.876, 0.825, 0.804, 0.792, 0.691, 0.557, 0.599, 0.784, 0.844, 0.778, 0.714, 0.59, 0.438, 0.334, 0.331, 0.505, 0.651, 0.608, 0.532, 0.506, 0.445, 0.267, 0.072, 0, 0, 0, 0, 0, 0, 0.199, 0.598, 0.775, 0.716, 0.692, 0.7, 0.661, 0.636, 0.609, 0.477, 0.424, 0.536, 0.557, 0.464, 0.296, 0.183, 0.35, 0.572, 0.603, 0.483, 0.265, 0.153, 0.238, 0.31, 0.356, 0.396, 0.289, 0.091, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.17, 0.529, 0.735, 0.792, 0.892, 0.977, 0.98, 0.914, 0.837, 0.787, 0.773, 0.747, 0.655, 0.625, 0.756, 0.895, 0.891, 0.789, 0.736, 0.742, 0.629, 0.437, 0.516, 0.821, 0.967, 0.967, 0.941, 0.843, 0.79, 0.856, 0.881, 0.835, 0.781, 0.743, 0.747, 0.733, 0.703, 0.749, 0.823, 0.836, 0.784, 0.696, 0.672, 0.75, 0.821, 0.831, 0.813, 0.806, 0.815, 0.799, 0.73, 0.647, 0.59, 0.606, 0.695, 0.714, 0.638, 0.591, 0.597, 0.557, 0.567, 0.713, 0.803, 0.806, 0.806, 0.756, 0.673, 0.642, 0.67, 0.738, 0.804, 0.813, 0.791, 0.754, 0.637, 0.434, 0.222, 0.06, 0, 0, 0, 0, 0, 0, 0.012, 0.099, 0.293, 0.5, 0.606, 0.662, 0.715, 0.639, 0.428, 0.246, 0.212, 0.197, 0.083, 6e-3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.179, 0.54, 0.771, 0.868, 0.899, 0.846, 0.789, 0.78, 0.743, 0.634, 0.601, 0.738, 0.906, 0.942, 0.913, 0.918, 0.874, 0.688, 0.432, 0.39, 0.624, 0.785, 0.819, 0.89, 0.902, 0.867, 0.879, 0.831, 0.655, 0.561, 0.729, 0.893, 0.854, 0.782, 0.766, 0.78, 0.806, 0.81, 0.782, 0.724, 0.68, 0.668, 0.517, 0.221, 0.035, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.166, 0.521, 0.792, 0.936, 0.999, 0.98, 0.908, 0.719, 0.515, 0.605, 0.857, 0.883, 0.785, 0.789, 0.854, 0.804, 0.541, 0.437, 0.695, 0.864, 0.776, 0.665, 0.597, 0.587, 0.686, 0.792, 0.818, 0.805, 0.776, 0.764, 0.791, 0.74, 0.685, 0.783, 0.816, 0.733, 0.678, 0.647, 0.696, 0.806, 0.839, 0.825, 0.79, 0.647, 0.51, 0.598, 0.77, 0.782, 0.694, 0.614, 0.602, 0.629, 0.685, 0.818, 0.879, 0.821, 0.744, 0.595, 0.354, 0.142, 0.03, 0, 0, 0, 0, 0, 0, 2e-3, 4e-3, 2e-3, 0, 0.011, 0.134, 0.37, 0.491, 0.595, 0.839, 0.989, 1, 0.953, 0.846, 0.77, 0.773, 0.821, 0.845, 0.827, 0.822, 0.811, 0.774, 0.742, 0.737, 0.769, 0.807, 0.807, 0.772, 0.73, 0.709, 0.694, 0.694, 0.751, 0.819, 0.825, 0.758, 0.669, 0.635, 0.573, 0.387, 0.371, 0.647, 0.833, 0.776, 0.601, 0.361, 0.127, 0.013, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.15, 0.511, 0.794, 0.87, 0.764, 0.489, 0.36, 0.588, 0.844, 0.846, 0.648, 0.367, 0.139, 0.029, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.179, 0.538, 0.769, 0.885, 0.937, 0.877, 0.782, 0.718, 0.708, 0.749, 0.792, 0.773, 0.713, 0.667, 0.707, 0.753, 0.679, 0.473, 0.363, 0.573, 0.792, 0.791, 0.724, 0.667, 0.69, 0.838, 0.946, 0.91, 0.844, 0.818, 0.816, 0.813, 0.822, 0.87, 0.909, 0.873, 0.733, 0.513, 0.307, 0.152, 0.22, 0.559, 0.746, 0.69, 0.564, 0.429, 0.415, 0.533, 0.704, 0.818, 0.808, 0.753, 0.737, 0.694, 0.568, 0.493, 0.507, 0.516, 0.591, 0.721, 0.746, 0.695, 0.647, 0.631, 0.692, 0.779, 0.803, 0.789, 0.733, 0.581, 0.334, 0.094, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.144, 0.464, 0.683, 0.787, 0.906, 0.95, 0.899, 0.828, 0.795, 0.83, 0.89, 0.911, 0.873, 0.826, 0.858, 0.927, 0.919, 0.843, 0.783, 0.692, 0.502, 0.358, 0.454, 0.699, 0.849, 0.863, 0.838, 0.824, 0.826, 0.827, 0.741, 0.509, 0.313, 0.406, 0.679, 0.795, 0.675, 0.381, 0.097, 0, 0, 0, 0.015, 0.066, 0.086, 0.035, 0, 0.058, 0.329, 0.71, 0.887, 0.879, 0.822, 0.731, 0.636, 0.568, 0.598, 0.719, 0.814, 0.861, 0.883, 0.886, 0.857, 0.804, 0.798, 0.828, 0.839, 0.837, 0.83, 0.818, 0.794, 0.783, 0.829, 0.829, 0.711, 0.598, 0.521, 0.507, 0.63, 0.66, 0.464, 0.403, 0.637, 0.803, 0.787, 0.758, 0.716, 0.658, 0.675, 0.77, 0.832, 0.827, 0.766, 0.711, 0.727, 0.676, 0.407, 0.108, 0.181, 0.565, 0.758, 0.657, 0.415, 0.186, 0.24, 0.539, 0.749, 0.764, 0.709, 0.674, 0.648, 0.567, 0.383, 0.318, 0.571, 0.84, 0.886, 0.821, 0.675, 0.4, 0.138, 0.091, 0.151, 0.094, 0.012, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.171, 0.53, 0.783, 0.9, 0.946, 0.924, 0.87, 0.813, 0.782, 0.742, 0.703, 0.725, 0.801, 0.812, 0.671, 0.541, 0.564, 0.621, 0.637, 0.702, 0.783, 0.759, 0.734, 0.818, 0.877, 0.787, 0.522, 0.278, 0.386, 0.732, 0.916, 0.91, 0.887, 0.849, 0.736, 0.603, 0.543, 0.52, 0.598, 0.807, 0.897, 0.803, 0.643, 0.533, 0.516, 0.597, 0.726, 0.772, 0.768, 0.776, 0.712, 0.532, 0.348, 0.367, 0.618, 0.823, 0.847, 0.764, 0.68, 0.642, 0.512, 0.254, 0.055, 0, 0, 0.109, 0.399, 0.661, 0.746, 0.726, 0.675, 0.657, 0.687, 0.658, 0.542, 0.433, 0.297, 0.178, 0.294, 0.601, 0.81, 0.814, 0.776, 0.795, 0.818, 0.799, 0.667, 0.408, 0.167, 0.037, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 4e-3, 0.188, 0.573, 0.804, 0.845, 0.867, 0.865, 0.856, 0.836, 0.805, 0.86, 0.915, 0.836, 0.738, 0.759, 0.86, 0.877, 0.832, 0.86, 0.917, 0.926, 0.908, 0.879, 0.81, 0.747, 0.773, 0.837, 0.86, 0.872, 0.912, 0.931, 0.897, 0.778, 0.669, 0.724, 0.809, 0.807, 0.789, 0.733, 0.605, 0.487, 0.549, 0.784, 0.914, 0.878, 0.823, 0.743, 0.707, 0.794, 0.839, 0.79, 0.751, 0.76, 0.807, 0.76, 0.528, 0.336, 0.453, 0.723, 0.853, 0.783, 0.542, 0.267, 0.109, 0.057, 0.061, 0.096, 0.13, 0.153, 0.168, 0.131, 0.043, 0, 0.062, 0.332, 0.695, 0.877, 0.919, 0.912, 0.829, 0.71, 0.659, 0.714, 0.805, 0.867, 0.881, 0.857, 0.724, 0.408, 0.229, 0.483, 0.817, 0.916, 0.895, 0.829, 0.651, 0.469, 0.546, 0.728, 0.724, 0.644, 0.593, 0.586, 0.579, 0.579, 0.705, 0.807, 0.8, 0.784, 0.759, 0.689, 0.533, 0.285, 0.071, 0.13, 0.446, 0.686, 0.671, 0.502, 0.359, 0.226, 0.13, 0.312, 0.63, 0.75, 0.734, 0.707, 0.658, 0.521, 0.303, 0.333, 0.649, 0.844, 0.831, 0.774, 0.632, 0.344, 0.124, 0.135, 0.168, 0.072, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 8e-3, 0.015, 8e-3, 0, 0.176, 0.574, 0.845, 0.886, 0.862, 0.815, 0.742, 0.659, 0.601, 0.564, 0.554, 0.58, 0.661, 0.82, 0.888, 0.768, 0.711, 0.822, 0.923, 0.914, 0.866, 0.846, 0.751, 0.536, 0.476, 0.686, 0.814, 0.702, 0.633, 0.736, 0.848, 0.889, 0.866, 0.806, 0.76, 0.749, 0.779, 0.815, 0.754, 0.495, 0.205, 0.108, 0.123, 0.146, 0.171, 0.192, 0.152, 0.051, 0, 0.176, 0.577, 0.856, 0.91, 0.884, 0.851, 0.836, 0.789, 0.748, 0.755, 0.781, 0.809, 0.719, 0.485, 0.452, 0.666, 0.675, 0.447, 0.315, 0.429, 0.658, 0.781, 0.746, 0.626, 0.595, 0.732, 0.826, 0.804, 0.776, 0.755, 0.69, 0.665, 0.754, 0.786, 0.728, 0.715, 0.753, 0.812, 0.864, 0.867, 0.831, 0.789, 0.764, 0.733, 0.64, 0.462, 0.229, 0.053, 0, 0, 0, 0, 0.034, 0.16, 0.393, 0.636, 0.756, 0.769, 0.729, 0.619, 0.53, 0.512, 0.358, 0.152, 0.225, 0.484, 0.666, 0.698, 0.632, 0.544, 0.459, 0.304, 0.13, 0.142, 0.293, 0.387, 0.385, 0.267, 0.09, 5e-3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.183, 0.551, 0.689, 0.688, 0.83, 0.895, 0.777, 0.633, 0.63, 0.751, 0.831, 0.783, 0.59, 0.413, 0.509, 0.732, 0.791, 0.755, 0.734, 0.766, 0.812, 0.803, 0.768, 0.709, 0.63, 0.584, 0.473, 0.22, 0.035, 0, 0, 0, 0, 2e-3, 5e-3, 2e-3, 0, 0, 0, 1e-3, 0, 0.168, 0.545, 0.797, 0.881, 0.93, 0.874, 0.83, 0.909, 0.933, 0.861, 0.852, 0.919, 0.938, 0.833, 0.625, 0.348, 0.17, 0.358, 0.708, 0.835, 0.822, 0.837, 0.864, 0.848, 0.687, 0.529, 0.652, 0.852, 0.866, 0.673, 0.418, 0.428, 0.659, 0.808, 0.862, 0.894, 0.89, 0.832, 0.771, 0.784, 0.815, 0.808, 0.815, 0.844, 0.841, 0.772, 0.553, 0.267, 0.152, 0.131, 0.085, 0.069, 0.077, 0.086, 0.085, 0.057, 0.017, 0, 0.169, 0.531, 0.724, 0.768, 0.873, 0.929, 0.9, 0.866, 0.851, 0.848, 0.827, 0.795, 0.816, 0.873, 0.86, 0.769, 0.663, 0.644, 0.74, 0.831, 0.824, 0.761, 0.773, 0.823, 0.785, 0.705, 0.691, 0.773, 0.801, 0.617, 0.372, 0.414, 0.693, 0.85, 0.829, 0.674, 0.468, 0.511, 0.749, 0.829, 0.756, 0.673, 0.631, 0.613, 0.652, 0.794, 0.848, 0.814, 0.822, 0.831, 0.813, 0.692, 0.447, 0.205, 0.051, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.206, 0.617, 0.844, 0.891, 0.901, 0.857, 0.839, 0.883, 0.921, 0.924, 0.87, 0.71, 0.623, 0.748, 0.879, 0.887, 0.832, 0.784, 0.665, 0.409, 0.308, 0.516, 0.733, 0.679, 0.504, 0.532, 0.611, 0.579, 0.643, 0.751, 0.763, 0.735, 0.725, 0.759, 0.809, 0.782, 0.718, 0.741, 0.819, 0.842, 0.781, 0.706, 0.692, 0.74, 0.793, 0.806, 0.78, 0.759, 0.743, 0.682, 0.599, 0.524, 0.424, 0.248, 0.067, 0, 0, 0, 0, 0, 0, 0, 0.177, 0.557, 0.764, 0.768, 0.783, 0.749, 0.645, 0.585, 0.579, 0.545, 0.447, 0.356, 0.313, 0.296, 0.41, 0.557, 0.412, 0.178, 0.185, 0.293, 0.371, 0.351, 0.204, 0.058, 0.092, 0.285, 0.43, 0.488, 0.461, 0.286, 0.079, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.17, 0.542, 0.757, 0.764, 0.823, 0.945, 0.991, 0.931, 0.82, 0.74, 0.729, 0.713, 0.654, 0.602, 0.629, 0.755, 0.874, 0.879, 0.784, 0.723, 0.731, 0.588, 0.39, 0.474, 0.7, 0.815, 0.834, 0.824, 0.819, 0.786, 0.681, 0.582, 0.559, 0.61, 0.734, 0.837, 0.833, 0.742, 0.623, 0.544, 0.535, 0.624, 0.714, 0.617, 0.411, 0.454, 0.73, 0.857, 0.825, 0.759, 0.711, 0.748, 0.747, 0.541, 0.297, 0.34, 0.604, 0.809, 0.875, 0.862, 0.826, 0.761, 0.619, 0.389, 0.179, 0.086, 0.078, 0.087, 0.094, 0.102, 0.103, 0.071, 0.022, 1e-3, 0.172, 0.543, 0.772, 0.805, 0.814, 0.797, 0.731, 0.639, 0.565, 0.502, 0.331, 0.099, 0, 0, 0, 0.057, 0.222, 0.482, 0.731, 0.822, 0.79, 0.721, 0.648, 0.567, 0.475, 0.413, 0.382, 0.38, 0.405, 0.426, 0.449, 0.426, 0.258, 0.066, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.185, 0.57, 0.782, 0.842, 0.946, 0.999, 0.97, 0.899, 0.85, 0.86, 0.819, 0.686, 0.591, 0.664, 0.854, 0.961, 0.938, 0.893, 0.902, 0.933, 0.818, 0.551, 0.348, 0.441, 0.773, 0.911, 0.882, 0.947, 0.956, 0.893, 0.882, 0.863, 0.823, 0.817, 0.838, 0.78, 0.614, 0.512, 0.508, 0.598, 0.773, 0.863, 0.817, 0.745, 0.701, 0.627, 0.479, 0.505, 0.73, 0.76, 0.652, 0.536, 0.351, 0.413, 0.744, 0.891, 0.84, 0.833, 0.846, 0.831, 0.837, 0.842, 0.816, 0.814, 0.823, 0.776, 0.704, 0.668, 0.691, 0.754, 0.807, 0.835, 0.856, 0.854, 0.74, 0.485, 0.236, 0.118, 0.102, 0.105, 0.091, 0.089, 0.092, 0.087, 0.1, 0.087, 0.03, 0.04, 0.272, 0.651, 0.88, 0.922, 0.91, 0.879, 0.85, 0.826, 0.787, 0.759, 0.83, 0.935, 0.927, 0.852, 0.792, 0.789, 0.858, 0.861, 0.654, 0.387, 0.312, 0.462, 0.715, 0.81, 0.756, 0.796, 0.882, 0.839, 0.705, 0.625, 0.563, 0.579, 0.756, 0.84, 0.735, 0.599, 0.546, 0.577, 0.648, 0.702, 0.691, 0.732, 0.875, 0.923, 0.785, 0.673, 0.718, 0.799, 0.845, 0.847, 0.808, 0.766, 0.713, 0.59, 0.374, 0.163, 0.068, 0.054, 0.061, 0.08, 0.12, 0.162, 0.13, 0.042, 0.052, 0.315, 0.703, 0.904, 0.938, 0.93, 0.872, 0.813, 0.753, 0.747, 0.863, 0.923, 0.838, 0.664, 0.476, 0.432, 0.592, 0.774, 0.799, 0.761, 0.742, 0.716, 0.713, 0.643, 0.585, 0.698, 0.794, 0.793, 0.797, 0.785, 0.766, 0.835, 0.911, 0.863, 0.795, 0.805, 0.845, 0.753, 0.581, 0.517, 0.559, 0.708, 0.859, 0.906, 0.901, 0.861, 0.798, 0.767, 0.796, 0.844, 0.872, 0.864, 0.78, 0.7, 0.749, 0.846, 0.87, 0.781, 0.61, 0.492, 0.534, 0.694, 0.797, 0.808, 0.793, 0.74, 0.611, 0.353, 0.093, 0, 0, 0.098, 0.301, 0.423, 0.492, 0.564, 0.633, 0.746, 0.756, 0.674, 0.724, 0.825, 0.758, 0.611, 0.533, 0.394, 0.16, 0.129, 0.318, 0.464, 0.502, 0.354, 0.179, 0.24, 0.355, 0.309, 0.15, 0.03, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.098, 0.344, 0.507, 0.617, 0.851, 0.995, 0.999, 0.913, 0.645, 0.322, 0.133, 0.07, 0.062, 0.071, 0.085, 0.1, 0.104, 0.108, 0.085, 0.028, 0.171, 0.54, 0.744, 0.803, 0.928, 1, 0.992, 0.922, 0.775, 0.696, 0.769, 0.879, 0.905, 0.735, 0.458, 0.348, 0.497, 0.749, 0.854, 0.826, 0.769, 0.722, 0.745, 0.792, 0.804, 0.785, 0.739, 0.694, 0.754, 0.853, 0.846, 0.806, 0.799, 0.771, 0.712, 0.647, 0.656, 0.769, 0.751, 0.473, 0.247, 0.388, 0.685, 0.794, 0.749, 0.672, 0.679, 0.832, 0.949, 0.933, 0.878, 0.758, 0.524, 0.294, 0.154, 0.107, 0.128, 0.156, 0.162, 0.155, 0.158, 0.197, 0.172, 0.06, 0, 0.164, 0.548, 0.831, 0.909, 0.921, 0.899, 0.866, 0.823, 0.757, 0.574, 0.33, 0.387, 0.704, 0.873, 0.797, 0.692, 0.735, 0.832, 0.89, 0.914, 0.896, 0.848, 0.818, 0.847, 0.861, 0.763, 0.549, 0.461, 0.666, 0.856, 0.818, 0.663, 0.584, 0.577, 0.61, 0.77, 0.871, 0.824, 0.777, 0.758, 0.712, 0.705, 0.783, 0.786, 0.677, 0.656, 0.777, 0.845, 0.832, 0.839, 0.758, 0.546, 0.316, 0.123, 0.175, 0.508, 0.738, 0.75, 0.711, 0.681, 0.645, 0.526, 0.319, 0.303, 0.584, 0.824, 0.864, 0.768, 0.55, 0.279, 0.124, 0.103, 0.052, 0, 0, 0.179, 0.559, 0.79, 0.835, 0.847, 0.812, 0.724, 0.609, 0.507, 0.443, 0.5, 0.652, 0.704, 0.662, 0.583, 0.436, 0.248, 0.083, 9e-3, 0, 0, 0, 0, 0, 0, 0, 0.054, 0.218, 0.455, 0.627, 0.647, 0.684, 0.815, 0.852, 0.776, 0.749, 0.786, 0.755, 0.646, 0.538, 0.455, 0.405, 0.39, 0.39, 0.402, 0.422, 0.408, 0.338, 0.289, 0.329, 0.387, 0.37, 0.227, 0.061, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.014, 0.054, 0.085, 0.082, 0.078, 0.065, 0.024, 0, 0.161, 0.517, 0.711, 0.697, 0.776, 0.934, 1, 0.987, 0.937, 0.877, 0.853, 0.793, 0.688, 0.668, 0.675, 0.703, 0.852, 0.953, 0.882, 0.743, 0.661, 0.63, 0.657, 0.747, 0.651, 0.384, 0.335, 0.574, 0.798, 0.856, 0.825, 0.768, 0.764, 0.777, 0.612, 0.358, 0.366, 0.64, 0.838, 0.859, 0.848, 0.853, 0.829, 0.669, 0.378, 0.192, 0.157, 0.146, 0.143, 0.146, 0.153, 0.173, 0.136, 0.044, 0.152, 0.517, 0.77, 0.849, 0.943, 0.985, 0.938, 0.883, 0.85, 0.849, 0.877, 0.899, 0.872, 0.838, 0.856, 0.762, 0.449, 0.346, 0.658, 0.905, 0.918, 0.887, 0.838, 0.827, 0.874, 0.823, 0.601, 0.511, 0.714, 0.872, 0.855, 0.788, 0.686, 0.541, 0.562, 0.795, 0.93, 0.917, 0.902, 0.885, 0.83, 0.744, 0.597, 0.382, 0.186, 0.068, 0.019, 5e-3, 1e-3, 2e-3, 5e-3, 2e-3, 0, 0, 0.186, 0.566, 0.74, 0.727, 0.816, 0.927, 0.933, 0.889, 0.854, 0.831, 0.827, 0.825, 0.837, 0.889, 0.906, 0.86, 0.803, 0.767, 0.791, 0.838, 0.812, 0.787, 0.869, 0.969, 0.954, 0.876, 0.869, 0.884, 0.828, 0.725, 0.689, 0.772, 0.854, 0.858, 0.823, 0.799, 0.749, 0.622, 0.557, 0.716, 0.908, 0.921, 0.853, 0.818, 0.762, 0.593, 0.335, 0.109, 0.011, 0, 0, 0, 5e-3, 0.019, 0.024, 0.01, 0, 0, 0.183, 0.583, 0.844, 0.89, 0.888, 0.887, 0.897, 0.89, 0.855, 0.853, 0.861, 0.707, 0.503, 0.571, 0.716, 0.622, 0.414, 0.416, 0.691, 0.867, 0.852, 0.812, 0.796, 0.814, 0.835, 0.839, 0.827, 0.81, 0.776, 0.74, 0.769, 0.832, 0.877, 0.917, 0.932, 0.826, 0.606, 0.387, 0.255, 0.334, 0.607, 0.821, 0.893, 0.884, 0.779, 0.615, 0.492, 0.509, 0.641, 0.679, 0.589, 0.567, 0.688, 0.768, 0.69, 0.622, 0.7, 0.807, 0.834, 0.854, 0.862, 0.78, 0.55, 0.324, 0.374, 0.612, 0.764, 0.719, 0.622, 0.711, 0.878, 0.895, 0.831, 0.781, 0.683, 0.498, 0.269, 0.087, 0.011, 3e-3, 9e-3, 0.022, 0.035, 0.047, 0.04, 0.014, 0, 0.148, 0.472, 0.633, 0.528, 0.519, 0.737, 0.905, 0.91, 0.837, 0.756, 0.675, 0.537, 0.381, 0.413, 0.663, 0.848, 0.876, 0.824, 0.711, 0.675, 0.754, 0.7, 0.487, 0.344, 0.438, 0.683, 0.814, 0.797, 0.718, 0.681, 0.732, 0.654, 0.434, 0.371, 0.537, 0.714, 0.752, 0.735, 0.745, 0.747, 0.733, 0.71, 0.691, 0.706, 0.708, 0.705, 0.742, 0.756, 0.726, 0.703, 0.71, 0.707, 0.672, 0.646, 0.626, 0.585, 0.527, 0.429, 0.244, 0.063, 0, 0, 0, 0, 0.107, 0.393, 0.636, 0.627, 0.57, 0.691, 0.801, 0.745, 0.642, 0.569, 0.495, 0.45, 0.406, 0.406, 0.54, 0.628, 0.616, 0.591, 0.544, 0.458, 0.285, 0.084, 0, 0, 0, 0.067, 0.309, 0.579, 0.619, 0.57, 0.647, 0.719, 0.672, 0.599, 0.538, 0.476, 0.526, 0.639, 0.535, 0.388, 0.504, 0.615, 0.539, 0.445, 0.407, 0.387, 0.291, 0.228, 0.396, 0.588, 0.604, 0.481, 0.263, 0.068, 0, 0, 0, 0, 0, 0, 0, 0, 0.202, 0.63, 0.867, 0.887, 0.931, 0.981, 0.978, 0.942, 0.879, 0.756, 0.701, 0.829, 0.962, 0.931, 0.829, 0.807, 0.807, 0.716, 0.565, 0.405, 0.433, 0.746, 0.96, 0.929, 0.815, 0.589, 0.324, 0.202, 0.165, 0.135, 0.128, 0.115, 0.108, 0.117, 0.104, 0.062, 0.018, 0.191, 0.585, 0.771, 0.788, 0.896, 0.986, 0.996, 0.977, 0.919, 0.849, 0.868, 0.953, 0.909, 0.746, 0.705, 0.791, 0.856, 0.857, 0.831, 0.871, 0.94, 0.919, 0.878, 0.912, 0.914, 0.812, 0.773, 0.849, 0.798, 0.562, 0.39, 0.494, 0.761, 0.881, 0.844, 0.8, 0.802, 0.73, 0.503, 0.414, 0.616, 0.825, 0.865, 0.85, 0.834, 0.716, 0.494, 0.455, 0.709, 0.889, 0.888, 0.889, 0.908, 0.904, 0.846, 0.689, 0.43, 0.233, 0.194, 0.201, 0.199, 0.203, 0.199, 0.183, 0.134, 0.047, 0, 0.165, 0.509, 0.748, 0.881, 0.915, 0.825, 0.827, 0.918, 0.911, 0.812, 0.758, 0.805, 0.846, 0.823, 0.814, 0.86, 0.906, 0.903, 0.871, 0.819, 0.722, 0.553, 0.478, 0.625, 0.762, 0.788, 0.841, 0.891, 0.884, 0.841, 0.738, 0.622, 0.646, 0.75, 0.803, 0.829, 0.816, 0.752, 0.726, 0.772, 0.775, 0.745, 0.777, 0.827, 0.839, 0.806, 0.725, 0.519, 0.286, 0.36, 0.676, 0.868, 0.869, 0.83, 0.844, 0.877, 0.861, 0.802, 0.759, 0.764, 0.77, 0.742, 0.669, 0.561, 0.434, 0.412, 0.599, 0.754, 0.746, 0.713, 0.706, 0.71, 0.743, 0.766, 0.734, 0.702, 0.689, 0.675, 0.626, 0.494, 0.466, 0.648, 0.794, 0.809, 0.733, 0.662, 0.713, 0.776, 0.777, 0.754, 0.689, 0.511, 0.241, 0.05, 0, 0, 0, 0, 0, 0, 0, 0, 0, 7e-3, 0.032, 0.043, 0.018, 0.145, 0.474, 0.702, 0.718, 0.752, 0.893, 0.949, 0.901, 0.849, 0.808, 0.774, 0.705, 0.662, 0.689, 0.674, 0.599, 0.631, 0.766, 0.804, 0.72, 0.637, 0.659, 0.733, 0.71, 0.673, 0.697, 0.699, 0.748, 0.811, 0.75, 0.639, 0.525, 0.461, 0.489, 0.512, 0.581, 0.734, 0.821, 0.818, 0.806, 0.805, 0.815, 0.83, 0.833, 0.832, 0.824, 0.773, 0.677, 0.603, 0.595, 0.624, 0.654, 0.643, 0.628, 0.684, 0.747, 0.745, 0.717, 0.702, 0.68, 0.622, 0.574, 0.535, 0.467, 0.348, 0.177, 0.041, 0, 0, 0, 0, 0, 0, 0, 0.066, 0.3, 0.578, 0.703, 0.733, 0.747, 0.694, 0.554, 0.382, 0.26, 0.21, 0.221, 0.264, 0.272, 0.25, 0.182, 0.15, 0.32, 0.525, 0.544, 0.354, 0.103, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.012, 0.216, 0.628, 0.873, 0.886, 0.819, 0.685, 0.53, 0.417, 0.395, 0.407, 0.373, 0.247, 0.075, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 7e-3, 0.05, 0.116, 0.153, 0.16, 0.174, 0.183, 0.124, 0.225, 0.606, 0.836, 0.845, 0.904, 0.96, 0.93, 0.876, 0.817, 0.724, 0.708, 0.839, 0.919, 0.824, 0.639, 0.496, 0.556, 0.729, 0.666, 0.452, 0.526, 0.808, 0.895, 0.786, 0.694, 0.696, 0.761, 0.811, 0.81, 0.782, 0.768, 0.691, 0.554, 0.506, 0.491, 0.545, 0.738, 0.825, 0.785, 0.809, 0.857, 0.859, 0.816, 0.816, 0.879, 0.888, 0.859, 0.819, 0.774, 0.792, 0.832, 0.77, 0.513, 0.206, 0.08, 0.076, 0.073, 0.075, 0.104, 0.105, 0.045, 3e-3, 0, 0.169, 0.528, 0.712, 0.756, 0.881, 0.924, 0.849, 0.781, 0.761, 0.792, 0.857, 0.914, 0.876, 0.787, 0.789, 0.844, 0.817, 0.7, 0.636, 0.723, 0.858, 0.897, 0.763, 0.513, 0.483, 0.736, 0.91, 0.918, 0.851, 0.785, 0.798, 0.834, 0.85, 0.852, 0.849, 0.87, 0.878, 0.833, 0.78, 0.765, 0.775, 0.772, 0.741, 0.764, 0.859, 0.882, 0.825, 0.8, 0.784, 0.728, 0.654, 0.592, 0.576, 0.663, 0.795, 0.842, 0.77, 0.656, 0.657, 0.699, 0.551, 0.361, 0.453, 0.688, 0.775, 0.788, 0.808, 0.768, 0.623, 0.389, 0.387, 0.702, 0.847, 0.762, 0.761, 0.798, 0.667, 0.43, 0.416, 0.62, 0.7, 0.554, 0.379, 0.434, 0.671, 0.8, 0.713, 0.493, 0.272, 0.136, 0.093, 0.092, 0.09, 0.079, 0.05, 0.025, 0.037, 0.044, 0.018, 0, 0.182, 0.56, 0.759, 0.816, 0.93, 0.955, 0.871, 0.801, 0.785, 0.775, 0.787, 0.84, 0.792, 0.714, 0.785, 0.873, 0.874, 0.867, 0.861, 0.779, 0.667, 0.708, 0.838, 0.886, 0.883, 0.885, 0.901, 0.904, 0.869, 0.786, 0.736, 0.797, 0.817, 0.681, 0.619, 0.751, 0.812, 0.745, 0.752, 0.825, 0.839, 0.8, 0.749, 0.706, 0.699, 0.646, 0.498, 0.297, 0.101, 9e-3, 0, 0, 0.065, 0.277, 0.545, 0.698, 0.714, 0.728, 0.798, 0.813, 0.778, 0.736, 0.662, 0.571, 0.486, 0.478, 0.567, 0.609, 0.554, 0.48, 0.429, 0.385, 0.334, 0.372, 0.478, 0.486, 0.409, 0.395, 0.487, 0.547, 0.409, 0.15, 0.013, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.08, 0.354, 0.682, 0.834, 0.861, 0.88, 0.867, 0.78, 0.714, 0.731, 0.754, 0.738, 0.702, 0.671, 0.645, 0.625, 0.642, 0.702, 0.781, 0.828, 0.823, 0.807, 0.812, 0.814, 0.735, 0.551, 0.307, 0.086, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.062, 0.32, 0.655, 0.81, 0.842, 0.865, 0.855, 0.774, 0.705, 0.756, 0.761, 0.616, 0.505, 0.551, 0.689, 0.787, 0.69, 0.413, 0.21, 0.24, 0.458, 0.718, 0.84, 0.851, 0.841, 0.794, 0.675, 0.466, 0.221, 0.051, 0, 4e-3, 0.01, 0.022, 0.043, 0.053, 0.067, 0.098, 0.115, 0.085, 0.027, 5e-3, 0.15, 0.506, 0.813, 0.912, 0.916, 0.89, 0.877, 0.883, 0.851, 0.758, 0.555, 0.27, 0.063, 0, 0.077, 0.354, 0.674, 0.694, 0.468, 0.346, 0.485, 0.734, 0.859, 0.83, 0.756, 0.701, 0.654, 0.668, 0.761, 0.828, 0.827, 0.775, 0.727, 0.683, 0.542, 0.291, 0.075, 0, 0.031, 0.211, 0.507, 0.679, 0.737, 0.728, 0.624, 0.63, 0.741, 0.737, 0.66, 0.59, 0.546, 0.609, 0.71, 0.719, 0.653, 0.639, 0.732, 0.791, 0.767, 0.728, 0.685, 0.611, 0.503, 0.339, 0.136, 0.019, 0, 0, 0.09, 0.306, 0.5, 0.632, 0.675, 0.574, 0.4, 0.377, 0.602, 0.771, 0.79, 0.798, 0.773, 0.719, 0.687, 0.642, 0.578, 0.534, 0.506, 0.47, 0.382, 0.216, 0.058, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.014, 0.053, 0.094, 0.118, 0.095, 0.032, 0.097, 0.273, 0.504, 0.828, 0.973, 0.848, 0.66, 0.543, 0.417, 0.259, 0.392, 0.735, 0.854, 0.8, 0.771, 0.767, 0.784, 0.802, 0.764, 0.687, 0.667, 0.735, 0.819, 0.854, 0.797, 0.636, 0.379, 0.159, 0.277, 0.609, 0.773, 0.798, 0.791, 0.733, 0.642, 0.449, 0.251, 0.392, 0.736, 0.89, 0.865, 0.781, 0.569, 0.251, 0.124, 0.16, 0.08, 0, 0, 0, 0, 0, 0.011, 0.038, 0.053, 0.045, 0.026, 7e-3, 0.011, 0.022, 0.011, 0.041, 0.287, 0.641, 0.748, 0.763, 0.899, 0.948, 0.874, 0.796, 0.739, 0.729, 0.786, 0.835, 0.759, 0.582, 0.442, 0.389, 0.525, 0.804, 0.879, 0.727, 0.587, 0.524, 0.568, 0.665, 0.675, 0.621, 0.555, 0.59, 0.737, 0.799, 0.768, 0.733, 0.723, 0.782, 0.868, 0.878, 0.838, 0.789, 0.678, 0.451, 0.183, 0.033, 2e-3, 0, 0, 7e-3, 0.032, 0.084, 0.158, 0.156, 0.057, 8e-3, 0.23, 0.668, 0.915, 0.933, 0.907, 0.857, 0.806, 0.751, 0.688, 0.626, 0.592, 0.672, 0.821, 0.827, 0.691, 0.699, 0.884, 0.932, 0.852, 0.844, 0.819, 0.648, 0.448, 0.491, 0.723, 0.755, 0.583, 0.553, 0.703, 0.838, 0.897, 0.896, 0.849, 0.794, 0.749, 0.715, 0.712, 0.74, 0.769, 0.708, 0.572, 0.502, 0.361, 0.189, 0.333, 0.657, 0.863, 0.926, 0.88, 0.813, 0.775, 0.765, 0.792, 0.794, 0.775, 0.768, 0.735, 0.709, 0.712, 0.701, 0.663, 0.616, 0.637, 0.718, 0.755, 0.753, 0.729, 0.644, 0.491, 0.278, 0.078, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.048, 0.283, 0.601, 0.64, 0.549, 0.684, 0.863, 0.855, 0.753, 0.694, 0.673, 0.613, 0.485, 0.472, 0.683, 0.869, 0.9, 0.868, 0.813, 0.706, 0.667, 0.811, 0.959, 0.985, 0.947, 0.878, 0.769, 0.672, 0.662, 0.671, 0.671, 0.751, 0.829, 0.789, 0.656, 0.544, 0.533, 0.499, 0.492, 0.632, 0.663, 0.487, 0.342, 0.445, 0.711, 0.85, 0.846, 0.804, 0.707, 0.645, 0.698, 0.718, 0.542, 0.305, 0.26, 0.435, 0.672, 0.776, 0.775, 0.778, 0.78, 0.745, 0.608, 0.362, 0.126, 0.025, 0.013, 8e-3, 0.012, 0.03, 0.045, 0.062, 0.092, 0.084, 0.03, 0.028, 0.161, 0.379, 0.565, 0.643, 0.663, 0.733, 0.716, 0.642, 0.696, 0.714, 0.633, 0.547, 0.492, 0.564, 0.696, 0.73, 0.729, 0.773, 0.808, 0.786, 0.717, 0.628, 0.519, 0.387, 0.215, 0.057, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.069, 0.255, 0.453, 0.567, 0.58, 0.474, 0.296, 0.203, 0.337, 0.6, 0.709, 0.649, 0.587, 0.533, 0.443, 0.341, 0.306, 0.277, 0.224, 0.313, 0.397, 0.311, 0.257, 0.309, 0.392, 0.418, 0.308, 0.128, 0.02, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 9e-3, 0.019, 9e-3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];

// web/src/main.js
var LEAD = 4.6;
var OUTRO = 5.6;
var SIM = window.SIM = { ready: false, error: null };
var readyRes;
var READY = new Promise((r) => {
  readyRes = r;
});
window.__hf = window.__hf || {};
window.__hf.buildReady = window.__hf.buildReady || {};
window.__hf.buildReady.engine = READY;
var OFF = () => {
  try {
    return Number(window.__hyperframes && window.__hyperframes.getVariables && window.__hyperframes.getVariables().offset || 0);
  } catch (e) {
    return 0;
  }
};
window.addEventListener("hf-seek", (e) => {
  const t = e.detail.time + OFF();
  if (SIM.render) SIM.render(t);
  else if (e.detail.waitUntil) e.detail.waitUntil(READY.then(() => SIM.render(t)));
});
(async () => {
  try {
    const TL = JSON.parse(JSON.stringify(timeline_default));
    for (const b of TL.beats) {
      b.t += LEAD;
      b.t1 += LEAD;
    }
    const VE = TL.duration + LEAD, END = VE + OUTRO;
    await Promise.all(["950 80px Quds", "900 80px Quds", "800 40px Quds", "700 40px Quds"].map((f) => document.fonts.load(f, "\u0627\u0628\u067E\u062A\u067C")));
    const app = document.getElementById("app");
    const bg = background(app);
    const base = h("div", "abs");
    base.style.cssText = "width:1080px;height:1920px";
    app.appendChild(base);
    const big = bigWord(app, TL.beats);
    const world = h("div", "abs");
    world.style.cssText = "width:1080px;height:1920px";
    app.appendChild(world);
    const over = h("div", "abs");
    over.style.cssText = "width:1080px;height:1920px;pointer-events:none";
    app.appendChild(over);
    const carry = h("div", "abs");
    carry.style.cssText = "width:1080px;height:1920px;pointer-events:none";
    app.appendChild(carry);
    const B = (id) => TL.beats.find((b) => b.id === id).t;
    const S = buildScenes(world, TL, LEAD, VE, carry);
    const ir = iris(base, over, [{ t0: B("I6"), t1: B("I7") }, { t0: B("S6"), t1: B("S6.b") }]);
    const EXIT = {
      "T.b": "shrink",
      "T.c": "stretch",
      "T.d": "up",
      I1: "shrink",
      I3: "shrink",
      I4: "shrink",
      I7: "stretch",
      S1: "shrink",
      "S1.c": "shrink",
      "S1.g": "shrink",
      "S2.d": "up",
      "S3.a": "shrink",
      "S3.c": "shrink",
      "S3.f": "stretch",
      "S4.b": "shrink",
      "S4.c": "up",
      "S5.a": "shrink",
      "S5.d": "shrink",
      "S6.c": "shrink",
      "S6.d": "shrink"
    };
    const hl = headlines(app, TL.beats, { exit: EXIT, end: VE + 0.1 });
    const sections = [
      { name: "\u062A\u0627\u0632\u0647 \u0627\u0646\u0634\u0639\u0627\u0628", t0: 0 },
      { n: 1, name: "\u062F \u0628\u06D0\u0644\u062A\u0648\u0646 \u0639\u0648\u0627\u0645\u0644", t0: B("S1") },
      { n: 2, name: "\u0633\u06CC\u0627\u0633\u064A \u0633\u0627\u0628\u0642\u0647", t0: B("S2") },
      { n: 3, name: "\u067E\u062E\u0648\u0627\u0646\u06CD \u0685\u06D0\u0631\u06D0", t0: B("S3") },
      { n: 4, name: "\u0627\u0633\u0627\u0633\u064A \u0639\u0648\u0627\u0645\u0644", t0: B("S4") },
      { n: 5, name: "\u0641\u0639\u0627\u0644\u06CC\u062A\u0648\u0646\u0647 \u0627\u0648 \u067E\u0627\u06CC\u0644\u06D0", t0: B("S5") },
      { n: 6, name: "\u067E\u0627\u06CC\u0644\u0647", t0: B("S6") }
    ];
    const hd = hud(app, sections, LEAD, VE);
    const env = env_default;
    const cap = captions(app, TL.words, env, LEAD, LEAD - 0.5, VE + 0.25);
    const it2 = intro(app, LEAD, VE, 0.6);
    const th = thumb(app, 0.95);
    const ec = endCard(app, VE + 0.3);
    for (const im of document.images) {
      im.decoding = "sync";
      im.loading = "eager";
    }
    await Promise.all([...document.images].map((im) => im.complete ? im.decode().catch(() => {
    }) : new Promise((r) => {
      im.onload = im.onerror = r;
    })));
    const render = (t) => {
      const dk = ir.dark(t);
      setDark(app, dk);
      bg.render(t);
      ir.render(t);
      big.render(t, dk);
      S.render(t);
      hl.render(t, dk);
      hd.render(t);
      cap.render(t);
      it2.render(t, dk);
      ec.render(t);
      th.render(t);
    };
    SIM.duration = END;
    SIM.render = render;
    SIM.cues = () => ({ cues: CUES, lead: LEAD, ve: VE, duration: END, sections: sections.map((s) => s.t0) });
    const q = new URLSearchParams(location.search);
    render(Number(q.get("t") || 0));
    SIM.ready = true;
    readyRes(true);
    if (!q.has("capture") && q.has("play")) {
      const t0 = performance.now() / 1e3 - Number(q.get("t") || 0);
      const loop = () => {
        render(performance.now() / 1e3 - t0);
        requestAnimationFrame(loop);
      };
      loop();
    }
  } catch (e) {
    SIM.error = String(e && e.stack || e);
    console.error(e);
    SIM.ready = true;
    readyRes(false);
  }
})();
export {
  LEAD,
  OUTRO
};
