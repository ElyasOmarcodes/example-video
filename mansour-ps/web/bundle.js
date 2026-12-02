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
var D = { pan: 0.62, tilt: 0.72, zoom: 0.75, drop: 0.6, blur: 0.5, iris: 0.3, light: 0.4, pillars: 0.3, cut: 0, zoomout: 0.8 };
var PRE = { pan: -0.12, tilt: -0.12, zoom: -0.1, drop: -0.05, blur: -0.1, iris: 0, light: 0, pillars: 0, cut: 0, zoomout: -0.1 };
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
          dk.style.clipPath = `polygon(evenodd, 0px 0px, 1080px 0px, 1080px 1920px, 0px 1920px, 0px 0px, ${dia(540, 1e3, r)})`;
          dk.style.display = ko >= 1 ? "none" : "";
        } else dk.style.clipPath = "none";
      } else dk.style.display = "none";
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
function buildScenes(world, TL, LEAD2, VE) {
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
  const S = [];
  const mkShot = (o) => {
    const s = shot(world, o);
    S.push(s);
    return s;
  };
  const FULL = { x: 540, y: 960, w: 1080, h: 1920 };
  {
    const s = mkShot({ t0: LEAD2 - 0.6, t1: B("T.d"), in: "cut", out: "pan", push: 0.05 });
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
    const y0 = 1150, X0 = 1010, X1 = 90, d0 = t0 + 0.25, dd = 2.2;
    const at = (x) => d0 + dd * ((X0 - x) / (X0 - X1));
    s.add(draw(`M${X0} ${y0} L${X1} ${y0}`, { ...FULL, t0: d0, dur: dd, ease: E.lin, dash: [26, 16], width: 10, color: C.ink, tipColor: C.blue, dotR: 15 }));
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
    s.add(it(cardB, { x: 540, y: 1340, t0: tI4 + 0.5, in: "fade", din: 0.3, snd: false }));
    s.add(tagp("\u0646\u0648\u06CC \u062C\u0631\u06CC\u0627\u0646", { x: 860, y: 1172, t0: WT("I5", "\u0646\u0648\u064A"), cls: "b" }));
    s.add(stamp("\u0627\u0639\u0644\u0627\u0646", { x: 286, y: 1424, t0: WT("I5", "\u0627\u0639\u0644\u0627\u0646") - 0.2, size: 76, rot: -9 }));
  }
  {
    const t0 = B("I6"), t1 = B("I7");
    const s = mkShot({ t0, t1, in: "iris", out: "light", push: 0.04 });
    const person = (name, c, txt) => box(390, 500, `<div style="position:absolute;left:50%;top:56px;width:220px;height:220px;margin-left:-110px;border-radius:50%;background:${c};overflow:hidden">
        <div style="position:absolute;left:35px;top:40px;width:150px;height:190px">${ICONS.person(txt)}</div></div>
      <div class="lbl md" style="position:absolute;left:0;right:0;top:330px;font-size:${name.length > 11 ? 40 : 46}px">${name}</div>
      <div style="position:absolute;left:50%;top:420px;width:120px;height:8px;margin-left:-60px;border-radius:4px;background:${c === C.pale ? C.navy : C.blue}"></div>`);
    const tc = WT("I6", "\u0698\u0648\u0631\u0648");
    s.add(it(person("\u0627\u062D\u0645\u062F \u0645\u0633\u0639\u0648\u062F", C.pale, C.navy2), { x: 300, y: 1070, t0: t0 + 0.38, in: "up", snd: "card", rk: [[0, -16], [t0 + 0.4, -4]], path: [[tc + 0.35, { x: 262, y: 1070 }]], pd: 1.2 }));
    s.add(it(person("\u0639\u0628\u062F\u0627\u0644\u062D\u0641\u06CC\u0638 \u0645\u0646\u0635\u0648\u0631", "#c9d9ff", C.blue), { x: 780, y: 1070, t0: t0 + 0.55, in: "up", snd: "card", rk: [[0, 16], [t0 + 0.57, 4]], path: [[tc + 0.35, { x: 818, y: 1070 }]], pd: 1.2 }));
    s.add(draw("M540 690 L516 784 L566 872 L508 968 L562 1066 L516 1168 L572 1276 L526 1372 L548 1480", { ...FULL, t0: tc, dur: 0.55, color: "#8fb3ff", width: 9, tip: false, dot: false, snd: "crack", ease: E.out }));
    s.add(burst({ x: 540, y: 1070, t0: tc + 0.45, t1: tc + 2, n: 22 }));
    s.add(tagp("\u0627\u062E\u062A\u0644\u0627\u0641\u0627\u062A", { x: 540, y: 632, t0: tc + 0.1, cls: "b" }));
  }
  {
    const t0 = B("I7"), t1 = B("S1");
    const s = mkShot({ t0, t1, in: "light", out: "pan", push: 0.05 });
    const g = { ...FULL, t0: t0 + 0.02, dur: 0.01, snd: false, tip: false };
    s.add(draw("M540 1530 L540 1172", { ...g, color: C.mute, width: 10, dotColor: C.mute }));
    s.add(draw("M540 1172 C 540 1040, 300 1010, 292 806", { ...g, dash: [30, 18], width: 9, color: "#b6c2d8", dot: false }));
    s.add(draw("M600 1097 C 600 965, 840 935, 848 731", { ...g, dash: [30, 18], width: 9, color: "#b6c2d8", dot: false }));
    const tn = WT("I7", "\u0627\u0646\u0634\u0639\u0627\u0628") - 0.25;
    s.add(draw("M540 1390 C 560 1300, 760 1290, 905 1120", { ...FULL, t0: tn, dur: 0.7, dash: [30, 18], width: 12, dot: false }));
    s.add(diamond({ x: 540, y: 1390, d: 36, color: C.blue, t0: tn, snd: false }));
    s.add(pulse({ x: 540, y: 1390, t0: tn + 0.1, t1 }));
    s.add(burst({ x: 905, y: 1120, t0: tn + 0.7, t1: tn + 2.2, n: 16 }));
    s.add(tagp("\u0628\u0644 \u0627\u0646\u0634\u0639\u0627\u0628", { x: 905, y: 1040, t0: tn + 0.75, cls: "b" }));
  }
  {
    const t0 = B("S1"), t1 = B("S1.c");
    const s = mkShot({ t0, t1, in: "pan", out: "drop", push: 0.03 });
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
      s.add(it(e, { x, y: Y, t0: t0 + 0.35 + i * 0.12, in: "pop", float: 5, tick: (t) => {
        const f = prog(t, tf - 0.1, tf + 0.35);
        const ang = f < 0.5 ? f * 180 : (f - 1) * 180;
        ph.style.display = f < 0.5 ? "" : "none";
        cd.style.display = f < 0.5 ? "none" : "";
        e.style.transform = `perspective(1200px) rotateY(${ang.toFixed(1)}deg)`;
      } }));
    });
    const mag = box(210, 210, IC.mag(), "");
    s.add(it(mag, {
      x: 1010,
      y: 1260,
      t0: t0 + 0.2,
      t1: t0 + 3.2,
      in: "pop",
      float: 0,
      snd: "soft",
      path: [[t0 + 0.4, { x: 870, y: 1120 }], [t0 + 1.2, { x: 560, y: 1120 }], [t0 + 2, { x: 250, y: 1120 }], [t0 + 2.7, { x: 120, y: 1330, o: 0 }]],
      pd: 0.75
    }));
    const tn = WT("S1.b", "\u0646\u0627\u0646\u062F\u0631\u06CC\u0648");
    X.forEach((x, i) => s.add(draw(`M${x} 1272 C ${x} 1360, 540 1330, 540 1410`, { ...FULL, t0: tn - 0.1 + i * 0.08, dur: 0.6, dash: [16, 11], width: 7, color: C.blue, tip: false, dot: false, snd: i ? false : "draw" })));
    s.add(diamond({ x: 540, y: 1414, d: 36, color: C.navy, t0: tn + 0.4, snd: "pop" }));
    s.add(tagp("\u062F \u0646\u0627\u0646\u062F\u0631\u06CC\u0648 \u0628\u0631\u062E\u0647", { x: 540, y: 1492, t0: tn + 0.5, cls: "b" }));
  }
  {
    const t0 = B("S1.c"), t1 = B("S1.d");
    const s = mkShot({ t0, t1, in: "drop", out: "zoom", focusOut: [540, 1180], push: 0.03 });
    const lines = [0, 1, 2, 3, 4, 5].map((i) => `<div class="ph${i === 3 ? " b" : ""}" style="position:absolute;right:60px;top:${300 + i * 62}px;width:${[520, 470, 540, 430, 500, 300][i]}px;transform-origin:100% 50%"></div>`).join("");
    const pp = box(680, 800, `<div style="position:absolute;right:60px;top:64px;display:flex;align-items:center;gap:16px;font:950 60px Quds;color:${C.blue}"><i style="width:20px;height:20px;background:${C.ink};transform:rotate(45deg);display:block"></i>\u0647\u0646\u062F\u0648\u06A9\u0634\u200C\u063A\u0696</div>
      <div style="position:absolute;right:60px;top:170px;width:560px;height:3px;background:#e1e7f2"></div>${lines}
      <div class="tagp b" style="position:absolute;left:60px;bottom:60px">\u0645\u0639\u0644\u0648\u0645\u0627\u062A</div>`, "paper");
    const ph = [...pp.querySelectorAll(".ph")];
    s.add(it(pp, { x: 540, y: 1080, t0: t0 - 0.02, in: "fade", din: 0.05, snd: "paper", float: 3, rk: [[0, -3]], tick: (t) => {
      ph.forEach((p, i) => {
        p.style.transform = `scaleX(${E.out(prog(t, t0 + 0.5 + i * 0.12, t0 + 1 + i * 0.12)).toFixed(3)})`;
      });
    } }));
    s.add(pointer([120, 1560], [300, 1300], { t0: WT("S1.c", "\u0645\u0639\u0644\u0648\u0645\u0627\u062A\u0648"), t1 }));
  }
  {
    const t0 = B("S1.d"), t1 = B("S1.g");
    const s = mkShot({ t0, t1, in: "zoom", focusIn: [540, 1180], out: "blur", push: 0.04 });
    const node = (svg, name, o) => {
      const e = h("div", "", `<div class="node">${svg}</div><div class="nodel" style="margin-top:22px">${name}</div>`);
      css(e, { display: "flex", flexDirection: "column", alignItems: "center" });
      return it(e, { in: "pop", float: 5, ...o });
    };
    s.add(node(IC.person(C.navy2), "\u0627\u062D\u0645\u062F \u0645\u0633\u0639\u0648\u062F", { x: 540, y: 850, t0: t0 + 0.35 }));
    const tI = WT("S1.d", "\u0627\u06CC\u0631\u0627\u0646"), tX = WT("S1.d", "\u062E\u0631\u0627\u0628\u06D0\u062F\u0644");
    s.add(link([606, 1040], [790, 1215], { t0: tI + 0.15, dur: 0.5, brk: tX + 0.1, width: 10 }));
    s.add(node(IC.globe(), "\u0627\u06CC\u0631\u0627\u0646", { x: 846, y: 1330, t0: tI }));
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
    const s = mkShot({ t0, t1, in: "blur", out: "zoom", focusOut: [540, 1100], push: 0.03 });
    const tH = B("S1.h");
    const docs = h("div", "");
    css(docs, { width: "360px", height: "330px" });
    [-12, 4, 14].forEach((r, i) => {
      const d = h("div", "paper", [0, 1, 2, 3].map((k) => `<div class="ph${k === 1 ? " b" : ""}" style="position:absolute;right:26px;top:${60 + k * 42}px;width:${[150, 120, 160, 100][k]}px;height:14px"></div>`).join(""));
      css(d, { position: "absolute", width: "210px", height: "270px", left: 60 + i * 34 + "px", top: 20 + i * 8 + "px", transform: `rotate(${r}deg)` });
      docs.appendChild(d);
    });
    s.add(it(docs, { x: 760, y: 980, t0: t0 + 0.2, in: "down", snd: "paper", path: [[tH, { x: 800, y: 760, s: 0.72 }]], pd: 0.8 }));
    s.add(lbl("\u0631\u0627\u067E\u0648\u0631\u0648\u0646\u0647", { x: 760, y: 1190, t0: t0 + 0.5, cls: "md", path: [[tH, { x: 800, y: 905, s: 0.85 }]], pd: 0.8 }));
    const pair = h("div", "", `<div class="node" style="position:absolute;right:0;top:0;width:150px;height:150px;box-shadow:0 14px 30px rgba(13,31,79,.16), inset 0 0 0 6px #dfe8fb"><div style="width:80px;height:80px">${IC.person(C.navy2)}</div></div>
      <div class="node" style="position:absolute;left:0;top:0;width:150px;height:150px;box-shadow:0 14px 30px rgba(13,31,79,.16), inset 0 0 0 6px #dfe8fb"><div style="width:84px;height:84px">${IC.globe()}</div></div>
      <div style="position:absolute;left:160px;top:71px;width:40px;height:9px;border-radius:5px;background:${C.ink};transform:rotate(-8deg)"></div>
      <div style="position:absolute;right:160px;top:71px;width:40px;height:9px;border-radius:5px;background:${C.ink};transform:rotate(8deg)"></div>
      <div class="lbl sm" style="position:absolute;left:0;width:150px;top:166px">\u0627\u06CC\u0631\u0627\u0646</div><div class="lbl sm" style="position:absolute;right:0;width:150px;top:166px">\u0627\u062D\u0645\u062F \u0645\u0633\u0639\u0648\u062F</div>`);
    css(pair, { width: "420px", height: "220px" });
    s.add(it(pair, { x: 290, y: 990, t0: WT("S1.g", "\u0627\u06CC\u0631\u0627\u0646") - 0.1, in: "up", path: [[tH, { x: 270, y: 760, s: 0.78 }]], pd: 0.8 }));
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
    const s = mkShot({ t0, t1, in: "zoom", focusIn: [540, 1100], out: "blur", push: 0.03 });
    const cd = box(880, 820, `<div class="hdr b">${icon(ICONS.shield(), 56)}<span>\u0645\u0642\u0627\u0648\u0645\u062A \u0627\u0633\u0644\u0627\u0645\u064A \u062C\u0628\u0647\u0647</span></div>
      <div class="nm n" style="position:absolute;left:44px;right:44px;top:148px;height:104px"><span class="av">${ICONS.person("#ffffff")}</span><span>\u0639\u0628\u062F\u0627\u0644\u062D\u0641\u06CC\u0638 \u0645\u0646\u0635\u0648\u0631</span></div>
      <div style="position:absolute;right:44px;top:288px;display:flex;align-items:center;gap:14px;font:900 46px Quds;color:${C.ink}"><i style="width:16px;height:16px;background:${C.blue};transform:rotate(45deg);display:block"></i>\u0634\u0648\u0631\u0627</div>
      <div style="position:absolute;left:44px;right:190px;top:318px;height:3px;background:#dfe6f2"></div>`);
    s.add(it(cd, { x: 540, y: 1070, t0: t0 + 0.05, in: "fade", din: 0.1, snd: false, float: 3 }));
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
    s.add(pillars({ t0: t0 - 0.02, cols: [[78, 108], [1002, 108]], h: 980, base: 1562, stagger: 0.08 }));
    const LX = 862;
    const av = h("div", "node", `<div style="width:84px;height:100px;margin-top:20px">${IC.person(C.navy2)}</div>`);
    css(av, { width: "150px", height: "150px", overflow: "hidden" });
    s.add(it(av, { x: LX, y: 690, t0: t0 + 0.4, in: "pop" }));
    s.add(lbl("\u0639\u0628\u062F\u0627\u0644\u062D\u0641\u06CC\u0638 \u0645\u0646\u0635\u0648\u0631", { x: 560, y: 690, t0: t0 + 0.55, cls: "md" }));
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
    s.add(draw(
      "M-160 120 C 260 160, 720 420, 640 820 C 580 1100, 380 1300, 520 1560 C 600 1700, 820 1800, 1240 1760",
      { x: 540, y: -1280 + 1600, w: 1080, h: 3200, t0: t0 - 0.45, dur: 0.95, color: C.navy, width: 66, tip: false, dot: false, snd: "swoosh", erase: [t0 + 0.55, 0.55] }
    ));
    const c = box(660, 760, `<div style="position:absolute;left:50%;top:210px;width:300px;height:300px;margin-left:-150px;border-radius:50%;background:${C.pale};overflow:hidden;box-shadow:0 0 0 10px #fff, 0 0 0 16px ${C.blue}">
      <div style="position:absolute;left:58px;top:58px;width:184px;height:245px">${IC.person(C.navy2)}</div></div>
      <div class="lbl md" style="position:absolute;left:0;right:0;top:580px;font-size:54px">\u067E\u062E\u0648\u0627\u0646\u06CD \u0685\u06D0\u0631\u0647</div>`);
    s.add(it(c, { x: 540, y: 1100, t0: t0 + 0.35, in: "up" }));
    const faces = ["#2a62e8", "#0d1f4f", "#5b8cff"].map((bg) => `<div style="height:100px;display:flex;align-items:center;justify-content:center;gap:16px;background:${bg};color:#fff;font:900 46px Quds;border-radius:18px">\u0646\u0648\u06D0 \u062C\u0628\u0647\u0647</div>`);
    s.add(flip(faces, { x: 540, y: 812, t0: t0 + 0.45, w: 500, hh: 100, keys: [t0 + 1.2, t0 + 2.1], in: "pop" }));
  }
  {
    const t0 = B("S3.a"), t1 = B("S3.c");
    const s = mkShot({ t0, t1, in: "blur", out: "zoom", focusOut: [540, 1090], push: 0.035 });
    const tP = WT("S3.a", "\u067E\u0646\u0681\u0648");
    const XS = [880, 710, 540, 370, 200], Y = 1240;
    s.add(draw("M990 1352 L90 1352", { ...FULL, t0: t0 + 0.3, dur: 1.2, dash: [20, 13], width: 7, color: C.ink, dotR: 12, tipColor: C.blue }));
    XS.forEach((x, i) => {
      const e = box(150, 150, IC.cal(), "");
      s.add(it(e, { x, y: Y, t0: tP + i * 0.14, in: "fade", din: 0.01, snd: "box", float: 0, tick: (t, el) => {
        const T = t - tP - i * 0.14;
        const y = T < 0.32 ? -900 * (1 - E.in(clamp(T / 0.32))) : -Math.abs(Math.sin((T - 0.32) * 15)) * 22 * Math.exp(-(T - 0.32) * 8);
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
    const s = mkShot({ t0, t1, in: "zoom", focusIn: [540, 1090], out: "drop", push: 0.035 });
    const XS = [870, 540, 210], Y = 1080;
    const tF = WT("S3.d", "\u0645\u0634\u0631\u064A"), tC = WT("S3.d", "\u0685\u06D0\u0631\u06D0");
    const keys = (i) => Array.from({ length: 7 }, (_, k) => t0 + 0.9 + i * 0.25 + k * 1.45).filter((x) => x < t1);
    XS.forEach((x, i) => {
      s.add(it(box(300, 540, ""), { x, y: Y, t0: t0 + 0.2 + i * 0.1, in: "up", float: 3 }));
      const nf = ["#2a62e8", "#0d1f4f", "#5b8cff", "#13296b"].map((bg) => `<div style="height:84px;display:flex;align-items:center;justify-content:center;background:${bg};color:#fff;font:900 40px Quds;border-radius:14px">\u0646\u0648\u0645</div>`);
      const sf = ["#dfe8fb", "#c9d9ff", "#eef3fd", "#b9c6dc"].map((bg) => `<div style="height:84px;display:flex;align-items:center;justify-content:center;background:${bg};color:${C.navy};font:900 40px Quds;border-radius:14px">\u0634\u0639\u0627\u0631</div>`);
      s.add(flip(nf, { x, y: Y - 180, t0: t0 + 0.35 + i * 0.1, w: 240, hh: 84, keys: keys(i), in: "pop", float: 3 }));
      s.add(flip(sf, { x, y: Y + 180, t0: t0 + 0.45 + i * 0.1, w: 240, hh: 84, keys: keys(i).map((k) => k + 0.6), in: "pop", float: 3 }));
      const av = h("div", "", `<div style="position:absolute;left:28px;top:26px;width:104px;height:140px">${IC.person(C.navy2)}</div>`);
      css(av, { width: "160px", height: "160px", borderRadius: "50%", background: C.pale, overflow: "hidden", boxShadow: `0 0 0 6px #fff, 0 0 0 10px ${C.blue}` });
      s.add(it(av, { x, y: Y, t0: tF + i * 0.12, in: "pop", float: 3, snd: i ? false : "pop" }));
    });
    s.add(draw("M790 1080 L620 1080 M460 1080 L290 1080", { ...FULL, t0: tC, dur: 0.5, dash: [12, 9], width: 6, color: C.blue, tip: false, dot: false }));
    s.add(tagp("\u0647\u0645\u0627\u063A\u0647 \u067E\u062E\u0648\u0627\u0646\u06CD \u0685\u06D0\u0631\u06D0", { x: 540, y: 1430, t0: tC + 0.2, cls: "b" }));
  }
  {
    const t0 = B("S3.e"), t1 = B("S3.f");
    const s = mkShot({ t0, t1, in: "drop", out: "blur", push: 0.04 });
    const C0 = [540, 1090];
    const core = box(340, 340, `<div style="position:absolute;left:44px;top:40px;width:170px;height:200px">${IC.chair()}</div><div style="position:absolute;right:30px;bottom:40px;width:130px;height:120px">${IC.coins()}</div>`, "card");
    css(core, { borderRadius: "50%" });
    const tW = WT("S3.e", "\u0648\u0627\u06A9");
    s.add(it(core, { x: C0[0], y: C0[1], t0: t0 + 0.3, in: "pop", tick: (t, el) => {
      el.style.transform = `translate(${(t > tW ? 5 * Math.sin(t * 23) * Math.exp(-((t - tW) % 1.5) * 2) : 0).toFixed(1)}px, 0)`;
    } }));
    s.add(tagp("\u0648\u0627\u06A9 \u0627\u0648 \u0645\u0627\u0644\u064A \u0627\u0645\u06A9\u0627\u0646\u0627\u062A", { x: 540, y: 850, t0: tW, cls: "b" }));
    const P = [[170, 1010], [910, 1010], [540, 1480]];
    P.forEach(([x, y], i) => {
      const tp = t0 + 0.5 + i * 0.15;
      const e = box(160, 185, IC.person(i === 1 ? C.blue : C.navy2), "");
      s.add(it(e, { x, y, t0: tp, in: "pop", float: 5 }));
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
    const s = mkShot({ t0, t1, in: "blur", out: "pan", push: 0.04 });
    const tv = WT("S3.f", "\u0648\u06D0\u0634\u0644");
    s.add(fracture({
      x: 540,
      y: 1080,
      t0: t0 + 0.2,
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
    const tA = B("S4.a");
    s.add(draw("M650 900 C 650 760, 430 740, 420 880 C 410 990, 540 1010, 540 1120 L540 1190", { ...FULL, t0: t0 + 0.3, dur: 0.9, width: 30, color: C.ink, tipColor: C.blue, tipSize: 34, dotR: 0, t1: tA, dout: 0.3 }));
    s.add(diamond({ x: 540, y: 1290, d: 46, color: C.blue, t0: t0 + 1.15, t1: tA, snd: false }));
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
      in: "fade",
      din: 0.05,
      snd: "paper",
      float: 2,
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
      s.add(check({ x: 920, y, t0: tA + 0.35 + i * 0.1, tick: tt + 0.55, float: 0 }));
      const ic = box(80, 80, svg, "");
      s.add(it(ic, { x: 810, y, t0: tt + 0.05, in: "pop", float: 0, snd: false }));
      const tx = h("div", "", text);
      css(tx, { font: "800 40px Quds", color: C.ink, whiteSpace: "nowrap", width: "600px", textAlign: "right" });
      s.add(it(tx, { x: 430, y, t0: tt, in: "side", from: 70, float: 0, snd: false }));
    });
  }
  {
    const t0 = B("S4.b"), t1 = B("S5");
    const s = mkShot({ t0, t1, in: "blur", out: "tilt", push: 0.03 });
    const tZ = WT("S4.b", "\u0681\u0627\u06CC"), tK = WT("S4.c", "\u06A9\u0648\u0686\u0646\u064A");
    s.add(fracture({
      x: 540,
      y: 1e3,
      t0: t0 + 0.25,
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
    const L1 = B("S6.a") + 0.1, L2 = WT("S6.a", "\u0646\u0648\u06D0"), L3 = WT("S6.a", "\u0627\u0646\u0634\u0639\u0627\u0628\u0648\u0646\u0648"), L4 = WT("S6.a", "\u062F\u0648\u0627\u0645");
    const g = { ...FULL, dot: false, tipColor: "#ffffff" };
    s.add(draw("M540 1540 L540 1300", { ...g, t0: L1, dur: 0.55, color: "#ffffff", width: 12, dot: true, dotColor: "#9fc0ff" }));
    const lv = [
      [L2, [[540, 1300, 360, 1110], [540, 1300, 720, 1110]]],
      [L3, [[360, 1110, 250, 930], [360, 1110, 450, 930], [720, 1110, 630, 930], [720, 1110, 830, 930]]],
      [L4, [[250, 930, 190, 780], [250, 930, 300, 780], [450, 930, 410, 780], [450, 930, 500, 780], [630, 930, 590, 780], [630, 930, 690, 780], [830, 930, 790, 780], [830, 930, 900, 760]]]
    ];
    lv.forEach(([tt, segs], li) => segs.forEach(([x0, y0, x1, y1], k) => {
      s.add(draw(`M${x0} ${y0} C ${x0} ${(y0 + y1) / 2}, ${x1} ${(y0 + y1) / 2 + 30}, ${x1} ${y1}`, { ...g, t0: tt + k * 0.05, dur: 0.55, dash: [18, 12], width: 10 - li * 2, color: li === 2 && k === 7 ? "#ffffff" : "#7fa8ff", tipSize: 18 - li * 3, snd: k ? false : "draw" }));
    }));
    const tN = WT("S6.a", "\u0628\u06D0\u0644\u06AB\u0647");
    s.add(tagp("\u0646\u0648\u06D0 \u062C\u0628\u0647\u0647", { x: 900, y: 690, t0: tN, cls: "l" }));
    s.add(pulse({ x: 900, y: 760, t0: tN, t1, color: "#ffffff", bw: 3 }));
  }
  {
    const t0 = B("S6.b"), t1 = B("S6.e");
    const s = mkShot({ t0, t1, in: "light", out: "zoomout", push: 0.03 });
    const tc = WT("S6.c", "\u0627\u062E\u062A\u0644\u0627\u0641\u0627\u062A");
    const P = [[810, 1050, 6, "\u0646\u0648\u0645\u0648\u0646\u0647", "\u0646\u0648\u064A \u0646\u0648\u0645\u0648\u0646\u0647"], [540, 1020, -2, "\u062C\u0628\u0647\u06D0", "\u0646\u0648\u06D0 \u062C\u0628\u0647\u06D0"], [270, 1050, -7, "\u0634\u0639\u0627\u0631\u0648\u0646\u0647", "\u062A\u06A9\u0631\u0627\u0631\u064A \u0634\u0639\u0627\u0631\u0648\u0646\u0647"]];
    P.forEach(([x, y, r, w, st], i) => {
      const lines = [0, 1, 2, 3, 4, 5].map((k) => `<div class="ph" style="position:absolute;right:34px;top:${74 + k * 56}px;width:${[250, 200, 262, 180, 230, 140][k]}px;height:15px"></div>`).join("");
      s.add(it(box(330, 470, lines, "paper"), { x, y, t0: t0 + 0.15 + i * 0.12, in: "down", snd: "paper", rk: [[0, r * 2.5], [t0 + 0.2 + i * 0.12, r]], path: [[tc + 0.35, { x, y: y + (i === 1 ? -26 : 26) }]], pd: 0.8 }));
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
    const s = mkShot({ t0, t1, in: "zoomout", out: "cut", push: 0 });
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
    s.add(it(grid, { x: 540, y: 1080, t0, in: "fade", din: 0.2, float: 0, snd: false, tick: (t, el) => {
      const k = E.io(prog(t, tz, tz + 4.2));
      el.style.transform = `scale(${lerp(2.6, 0.92, k).toFixed(4)}) rotate(${lerp(-4, 0, k).toFixed(2)}deg)`;
      [...el.children].forEach((c, i) => {
        const a = E.out(prog(t, tz + 0.6 + i * 0.07, tz + 1.4 + i * 0.07));
        c.style.opacity = (i === 4 ? 1 : a).toFixed(3);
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
  return {
    shots: S,
    render(t) {
      for (const s of S) s.render(t);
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
      const tk = E.out(prog(t, 2.2, 2.5)) * away;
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

// web/src/main.js
var LEAD = 4.2;
var OUTRO = 5.6;
var SIM = window.SIM = { ready: false, error: null };
(async () => {
  try {
    const TL = await (await fetch("assets/timeline.json")).json();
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
    const B = (id) => TL.beats.find((b) => b.id === id).t;
    const S = buildScenes(world, TL, LEAD, VE);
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
    const env = await (await fetch("assets/env.json")).json();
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
  }
})();
export {
  LEAD,
  OUTRO
};
