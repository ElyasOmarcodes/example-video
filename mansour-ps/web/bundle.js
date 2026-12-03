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
      ["S2.b", "\u0628\u0646\u0633\u067C", IC.build(), "\u062F \u0645\u0633\u0639\u0648\u062F \u0628\u0646\u0633\u067C", "\u062F \u0641\u0631\u0647\u0646\u06AB\u064A \u0628\u0631\u062E\u06D0 \u0645\u0634\u0631\u064A"],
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
var timeline_default = { duration: 278.708354, beats: [{ id: "T.a", w: 0, t: 0.075, head: "\u067E\u0647 \u0645\u0642\u0627\u0648\u0645\u062A \u062C\u0628\u0647\u0647 \u06A9\u06D0 / \u062A\u0627\u0632\u0647 {\u0627\u0646\u0634\u0639\u0627\u0628}", t1: 3.516 }, { id: "T.b", w: 6, t: 3.516, head: "\u0639\u0628\u062F\u0627\u0644\u062D\u0641\u06CC\u0638 \u0645\u0646\u0635\u0648\u0631 / \u0647\u0645 \u0644\u0627\u0631 {\u062C\u0644\u0627} \u06A9\u0693\u0647", t1: 6.825 }, { id: "T.c", w: 12, t: 6.825, head: "\u062F \u0627\u062D\u0645\u062F \u0645\u0633\u0639\u0648\u062F \u0644\u0647 \u062C\u0628\u0647\u06D0 / {\u0628\u06D0\u0644\u062A\u0648\u0646}", t1: 9.005 }, { id: "T.d", w: 18, t: 9.005, head: "\u062F \u0627\u062E\u062A\u0644\u0627\u0641\u0627\u062A\u0648 / {\u0646\u0648\u06CC} \u067E\u0693\u0627\u0648", t1: 13.9 }, { id: "I1", w: 27, t: 13.9, head: "\u062F \u0627\u062D\u0645\u062F \u0645\u0633\u0639\u0648\u062F \u067E\u0647 \u0645\u0634\u0631\u06CD / {\u0645\u0642\u0627\u0648\u0645\u062A} \u062C\u0628\u0647\u0647", t1: 17.95 }, { id: "I2", w: 39, t: 17.95, head: "\u067E\u062E\u0648\u0627\u0646\u06CC \u0645\u062E\u06A9\u069A \u063A\u0693\u06CC / {\u0639\u0628\u062F\u0627\u0644\u062D\u0641\u06CC\u0638 \u0645\u0646\u0635\u0648\u0631}", t1: 20.855 }, { id: "I3", w: 44, t: 20.855, head: "\u0644\u0647 \u062C\u0628\u0647\u06D0 \u0685\u062E\u0647 / \u062A\u0631 \u062C\u0644\u0627 {\u06A9\u06D0\u062F\u0648} \u0648\u0631\u0648\u0633\u062A\u0647", t1: 23.704 }, { id: "I4", w: 53, t: 23.704, head: "\xAB\u0645\u0642\u0627\u0648\u0645\u062A \u0627\u0633\u0644\u0627\u0645\u064A / {\u062C\u0628\u0647\u0647}\xBB", t1: 26.285 }, { id: "I5", w: 58, t: 26.285, head: "\u062F \u06CC\u0648\u0647 {\u0646\u0648\u064A} \u062C\u0631\u06CC\u0627\u0646 / \u0627\u0639\u0644\u0627\u0646", t1: 30.135 }, { id: "I6", w: 67, t: 30.135, head: "\u0644\u0647 \u0627\u062D\u0645\u062F \u0645\u0633\u0639\u0648\u062F \u0633\u0631\u0647 / {\u0698\u0648\u0631} \u0627\u062E\u062A\u0644\u0627\u0641\u0627\u062A", t1: 37.89 }, { id: "I7", w: 88, t: 37.89, head: "\u062F \u06CC\u0648\u0647 \u0628\u0644 / {\u0627\u0646\u0634\u0639\u0627\u0628} \u069A\u06A9\u0627\u0631\u0646\u062F\u0648\u064A\u064A", t1: 41.16 }, { id: "S1", w: 94, t: 41.16, head: "\u062F \u0628\u06D0\u0644\u062A\u0648\u0646 \u062A\u0631 \u0634\u0627 / {\u0639\u0648\u0627\u0645\u0644}", t1: 43.845 }, { id: "S1.a", w: 99, t: 43.845, head: "\u06CC\u0648\u0627\u0632\u06D0 \u062F {\u0645\u0634\u0631\u062A\u0627\u0628\u0647} / \u067E\u0631 \u0645\u0648\u0636\u0648\u0639 \u0646\u0647", t1: 50.832 }, { id: "S1.b", w: 115, t: 50.832, head: "\u0628\u0647\u0631\u0646\u06CC\u0648 {\u0627\u0693\u06CC\u06A9\u0648} \u0627\u0648 / \u0633\u06CC\u0627\u0633\u064A \u062A\u06AB\u0644\u0627\u0631\u0648", t1: 59.097 }, { id: "S1.c", w: 131, t: 59.097, head: "\u062F \u0631\u0633\u06D0\u062F\u0644\u0648 / {\u0645\u0639\u0644\u0648\u0645\u0627\u062A\u0648} \u0644\u0647 \u0645\u062E\u06D0", t1: 62.334 }, { id: "S1.d", w: 138, t: 62.334, head: "\u0644\u0647 {\u0627\u06CC\u0631\u0627\u0646} \u0633\u0631\u0647 / \u062F \u0627\u0693\u06CC\u06A9\u0648 \u062E\u0631\u0627\u0628\u06D0\u062F\u0644", t1: 65.57 }, { id: "S1.e", w: 147, t: 65.57, head: "\u0644\u0647 {\u067E\u0627\u06A9\u0633\u062A\u0627\u0646} \u0633\u0631\u0647 / \u062F \u0627\u0693\u06CC\u06A9\u0648 \u0627\u062E\u062A\u0644\u0627\u0641\u0627\u062A", t1: 69.685 }, { id: "S1.f", w: 159, t: 69.685, head: "\u062F \u0628\u062D\u0631\u0627\u0646\u064A \u0648\u0636\u0639\u06CC\u062A / \u0645\u0647\u0645 {\u0639\u0648\u0627\u0645\u0644}", t1: 75.425 }, { id: "S1.g", w: 170, t: 75.425, head: "\u062F \u0631\u0627\u067E\u0648\u0631\u0648\u0646\u0648 / \u0644\u0647 {\u0645\u062E\u06D0}", t1: 79.558 }, { id: "S1.h", w: 182, t: 79.558, head: "{\u0645\u0627\u0644\u064A} \u0645\u0644\u0627\u062A\u0693 / \u0644\u0647 \u0633\u062A\u0648\u0646\u0632\u0648 \u0633\u0631\u0647 \u0645\u062E", t1: 84.565 }, { id: "S1.i", w: 194, t: 84.565, head: "\u067E\u0647 \u0646\u0648\u06D0 \u0627\u0639\u0644\u0627\u0646 \u0634\u0648\u06D0 / {\u062C\u0628\u0647\u0647} \u06A9\u06D0", t1: 88.78 }, { id: "S1.j", w: 204, t: 88.78, head: null, t1: 90.077 }, { id: "S1.k", w: 206, t: 90.077, head: null, t1: 92.355 }, { id: "S1.l", w: 210, t: 92.355, head: null, t1: 94.4 }, { id: "S1.m", w: 215, t: 94.4, head: "\u062F \u062A\u0634 \u067E\u0647 \u0646\u0648\u0645 / {\u0634\u0648\u0631\u0627} \u063A\u0693\u064A", t1: 97.92 }, { id: "S2", w: 223, t: 97.92, head: "\u067E\u062E\u0648\u0627\u0646\u06CD \u0633\u06CC\u0627\u0633\u064A / {\u0633\u0627\u0628\u0642\u0647}", t1: 102.367 }, { id: "S2.a", w: 229, t: 102.367, head: "\u062F \u0627\u062D\u0645\u062F \u0634\u0627\u0647 \u0645\u0633\u0639\u0648\u062F / \u0644\u0647 {\u0646\u0696\u062F\u06D0} \u0645\u0644\u06AB\u0631\u0648", t1: 107.145 }, { id: "S2.b", w: 240, t: 107.145, head: "\u062F \u0645\u0633\u0639\u0648\u062F \u0628\u0646\u0633\u067C / \u0641\u0631\u0647\u0646\u06AB\u064A \u0628\u0631\u062E\u06D0 {\u0645\u0634\u0631\u064A}", t1: 111.816 }, { id: "S2.c", w: 254, t: 111.816, head: "\u062F \u0627\u06CC\u0631\u0627\u0646 \u0645\u06D0\u0634\u062A\u0648 / {\u062F\u0641\u062A\u0631\u0648\u0646\u0648} \u0641\u0639\u0627\u0644 \u063A\u0693\u06CC", t1: 118.77 }, { id: "S2.d", w: 268, t: 118.77, head: "\u062F \u0627\u062E\u062A\u0644\u0627\u0641\u0627\u062A\u0648 / \u0628\u0644\u0647 {\u069A\u06A9\u0627\u0631\u0647} \u0628\u06D0\u0644\u06AB\u0647", t1: 125.543 }, { id: "S3", w: 284, t: 125.543, head: "\u0646\u0648\u06D0 \u062C\u0628\u0647\u06D0 \u0627\u0648 / \u067E\u062E\u0648\u0627\u0646\u06CD {\u0685\u06D0\u0631\u06D0}", t1: 129.372 }, { id: "S3.a", w: 289, t: 129.372, head: "\u067E\u0647 \u062A\u06D0\u0631\u0648 {\u067E\u0646\u0681\u0648} / \u06A9\u0644\u0648\u0646\u0648 \u06A9\u06D0", t1: 133.8 }, { id: "S3.b", w: 301, t: 133.8, head: "\u0646\u0627\u0686\u06CC\u0632\u0647 \u0633\u06CC\u0627\u0633\u064A \u0627\u0648 \u067E\u0648\u0681\u064A / {\u062C\u0648\u0693\u069A\u062A\u0648\u0646\u0647}", t1: 140.29 }, { id: "S3.c", w: 314, t: 140.29, head: "\u0646\u0648\u0645\u0648\u0646\u0647 \u0627\u0648 \u0634\u0639\u0627\u0631\u0648\u0646\u0647 / {\u0628\u062F\u0644\u06D0\u0696\u064A}", t1: 144.235 }, { id: "S3.d", w: 321, t: 144.235, head: "\u062E\u0648 \u0645\u0634\u0631\u064A \u06CC\u06D0 \u0644\u0627 \u0647\u0645 / \u067E\u062E\u0648\u0627\u0646\u06CD {\u0685\u06D0\u0631\u06D0}", t1: 150.045 }, { id: "S3.e", w: 334, t: 150.045, head: "\u062E\u067E\u0644\u0645\u0646\u0681\u064A \u0627\u062E\u062A\u0644\u0627\u0641\u0627\u062A / \u062F {\u0648\u0627\u06A9} \u0633\u06CC\u0627\u0644\u064A", t1: 158.564 }, { id: "S3.f", w: 354, t: 158.564, head: "\u0647\u0631\u0647 \u0689\u0644\u0647 \u067E\u0647 \u0685\u0648 \u0628\u0631\u062E\u0648 / {\u0648\u06D0\u0634\u0644} \u06A9\u06D0\u0696\u064A", t1: 162.81 }, { id: "S4", w: 362, t: 162.81, head: "\u062F \u0627\u0646\u0634\u0639\u0627\u0628\u0648\u0646\u0648 \u0627\u0633\u0627\u0633\u064A / {\u0639\u0648\u0627\u0645\u0644} \u0685\u0647 \u062F\u064A\u061F", t1: 167.575 }, { id: "S4.a", w: 370, t: 167.575, head: null, t1: 174.215 }, { id: "S4.1", w: 385, t: 174.215, head: "\u062F \u0645\u0634\u0631\u062A\u0627\u0628\u0647 \u0627\u0648 \u0648\u0627\u06A9 / \u067E\u0631 \u0633\u0631 {\u0633\u06CC\u0627\u0644\u064A}", t1: 177.015 }, { id: "S4.2", w: 393, t: 177.015, head: "\u0645\u0627\u0644\u064A \u0627\u0645\u06A9\u0627\u0646\u0627\u062A \u0627\u0648 / \u0628\u0647\u0631\u0646\u06CD {\u0645\u0631\u0633\u062A\u06D0}", t1: 181.57 }, { id: "S4.3", w: 403, t: 181.57, head: "\u0634\u062E\u0635\u064A \u06AB\u067C\u06D0 \u0627\u0648 / \u0633\u06CC\u0627\u0633\u064A {\u0646\u0641\u0648\u0630}", t1: 185.336 }, { id: "S4.4", w: 411, t: 185.336, head: "\u0644\u0647 \u0628\u0647\u0631\u0646\u06CC\u0648 \u0647\u06D0\u0648\u0627\u062F\u0648\u0646\u0648 / \u0633\u0631\u0647 {\u0627\u0693\u06CC\u06A9\u06D0}", t1: 191.335 }, { id: "S4.5", w: 423, t: 191.335, head: "\u06AB\u0689\u0647 \u062A\u06AB\u0644\u0627\u0631\u0647 \u0627\u0648 / \u0645\u062A\u0642\u0627\u0628\u0644 {\u0628\u0627\u0648\u0631}", t1: 195.28 }, { id: "S4.b", w: 430, t: 195.28, head: "\u062F \u06CC\u0648\u06D0 \u0648\u0627\u062D\u062F\u06D0 \u062C\u0628\u0647\u06D0 / \u067E\u0631 {\u0681\u0627\u06CC}", t1: 201.005 }, { id: "S4.c", w: 444, t: 201.005, head: "\u0628\u06D0\u0644\u0627\u0628\u06D0\u0644 {\u06A9\u0648\u0686\u0646\u064A} / \u062C\u0631\u06CC\u0627\u0646\u0648\u0646\u0647", t1: 204.775 }, { id: "S5", w: 449, t: 204.775, head: "\u0633\u06CC\u0627\u0633\u064A \u0641\u0639\u0627\u0644\u06CC\u062A\u0648\u0646\u0647 / \u0627\u0648 {\u067E\u0627\u06CC\u0644\u06D0}", t1: 209.06 }, { id: "S5.a", w: 456, t: 209.06, head: "\u067E\u0647 \u0627\u0639\u0644\u0627\u0645\u06CC\u0648 \u0627\u0648 / {\u063A\u0648\u0646\u0689\u0648} \u06A9\u06D0", t1: 213.56 }, { id: "S5.b", w: 466, t: 213.56, head: "\u062F \u0633\u06CC\u0627\u0633\u064A {\u0628\u062F\u0644\u0648\u0646} / \u062E\u0628\u0631\u06D0", t1: 218.39 }, { id: "S5.c", w: 478, t: 218.39, head: "\u062E\u0648 \u0698\u0648\u0631 {\u0627\u062E\u062A\u0644\u0627\u0641\u0627\u062A} / \u0644\u0627 \u0647\u0645 \u062F\u0648\u0627\u0645 \u0644\u0631\u064A", t1: 226.25 }, { id: "S5.d", w: 494, t: 226.25, head: "\u062F \u0639\u0645\u0644\u064A {\u067E\u0627\u06CC\u0644\u0648} / \u067E\u0631 \u0681\u0627\u06CC", t1: 229.865 }, { id: "S5.e", w: 502, t: 229.865, head: "\u062F \u0646\u0648\u06CC\u0648 \u0689\u0644\u0648 \u062C\u0648\u0693\u06D0\u062F\u0644 / \u0627\u0648 {\u062C\u0644\u0627} \u06A9\u06D0\u062F\u0644", t1: 239.337 }, { id: "S5.f", w: 521, t: 239.337, head: "\u062F \u0628\u0647\u0631\u0646\u06CC\u0648 \u0647\u06D0\u0648\u0627\u062F\u0648\u0646\u0648 / {\u0645\u0644\u0627\u062A\u0693} \u0627\u0648 \u0646\u0641\u0648\u0630", t1: 251.512 }, { id: "S6", w: 547, t: 251.512, head: "{\u067E\u0627\u06CC\u0644\u0647}", t1: 252.665 }, { id: "S6.a", w: 548, t: 252.665, head: "\u062F \u0646\u0648\u06D0 \u062C\u0628\u0647\u06D0 \u0627\u0639\u0644\u0627\u0646 / \u062F \u0627\u0646\u0634\u0639\u0627\u0628\u0648\u0646\u0648 {\u062F\u0648\u0627\u0645}", t1: 261.267 }, { id: "S6.b", w: 569, t: 261.267, head: "\u0646\u0648\u064A \u0646\u0648\u0645\u0648\u0646\u0647\u060C \u0646\u0648\u06D0 \u062C\u0628\u0647\u06D0 / \u062A\u06A9\u0631\u0627\u0631\u064A {\u0634\u0639\u0627\u0631\u0648\u0646\u0647}", t1: 267.153 }, { id: "S6.c", w: 577, t: 267.153, head: "\u062E\u0648 \u062E\u067E\u0644\u0645\u0646\u0681\u064A / {\u0627\u062E\u062A\u0644\u0627\u0641\u0627\u062A}", t1: 269.305 }, { id: "S6.d", w: 580, t: 269.305, head: "\u062F \u0646\u0641\u0648\u0630 \u0633\u06CC\u0627\u0644\u06CD / \u062F \u06AB\u0689\u06D0 \u062A\u06AB\u0644\u0627\u0631\u06D0 {\u0646\u0634\u062A\u0648\u0627\u0644\u06CC}", t1: 273.033 }, { id: "S6.e", w: 588, t: 273.033, head: "\u0644\u0627 \u0647\u0645 {\u0627\u0633\u0627\u0633\u064A} / \u0633\u062A\u0648\u0646\u0632\u06D0", t1: 278.708354 }], words: [["\u067E\u0647", 0.075, 0.42, 0, 0], ["\u0645\u0642\u0627\u0648\u0645\u062A", 0.504, 1.066, 0, 0], ["\u062C\u0628\u0647\u0647", 1.035, 1.435, 0, 0], ["\u06A9\u06D0", 1.465, 1.803, 0, 0], ["\u062A\u0627\u0632\u0647", 1.88, 2.43, 0, 0], ["\u0627\u0646\u0634\u0639\u0627\u0628\u061B", 2.48, 3.49, 0, 0], ["\u0639\u0628\u062F\u0627\u0644\u062D\u0641\u06CC\u0638", 3.516, 4.374, 0, 1], ["\u0645\u0646\u0635\u0648\u0631", 4.328, 4.762, 0, 1], ["\u0647\u0645", 4.735, 4.995, 0, 1], ["\u0644\u0627\u0631", 5.018, 5.498, 0, 1], ["\u062C\u0644\u0627", 5.66, 5.91, 0, 1], ["\u06A9\u0693\u0647", 5.922, 6.728, 0, 1], ["\u062F", 6.825, 6.955, 1, 2], ["\u0627\u062D\u0645\u062F", 7.055, 7.5, 1, 2], ["\u0645\u0633\u0639\u0648\u062F", 7.452, 7.838, 1, 2], ["\u0644\u0647", 7.808, 7.996, 1, 2], ["\u062C\u0628\u0647\u06D0", 7.924, 8.397, 1, 2], ["\u0628\u06D0\u0644\u062A\u0648\u0646\u061B", 8.378, 8.892, 1, 2], ["\u062F", 9.005, 9.135, 1, 3], ["\u0645\u062E\u0627\u0644\u0641\u06CC\u0646\u0648", 9.631, 10.339, 1, 3], ["\u067E\u0647", 10.292, 10.464, 1, 3], ["\u0644\u06CC\u06A9\u0648", 10.376, 10.758, 1, 3], ["\u06A9\u06D0", 10.74, 11.035, 1, 3], ["\u062F", 11.07, 11.2, 1, 3], ["\u0627\u062E\u062A\u0644\u0627\u0641\u0627\u062A\u0648", 11.474, 12.316, 1, 3], ["\u0646\u0648\u06CC", 12.343, 12.899, 1, 3], ["\u067E\u0693\u0627\u0648", 12.968, 13.442, 1, 3], ["\u062F", 13.9, 14.03, 2, 4], ["\u0627\u062D\u0645\u062F", 14.32, 14.91, 2, 4], ["\u0645\u0633\u0639\u0648\u062F", 14.87, 15.24, 2, 4], ["\u067E\u0647", 15.2, 15.423, 2, 4], ["\u0645\u0634\u0631\u06CD", 15.386, 16.187, 2, 4], ["\u062F", 16.073, 16.203, 2, 4], ["\u0634\u0631", 16.09, 16.237, 2, 4], ["\u0627\u0648", 16.123, 16.27, 2, 4], ["\u0641\u0633\u0627\u062F", 16.24, 16.682, 2, 4], ["\u0627\u0693\u0648\u0646\u062F", 16.632, 17.098, 2, 4], ["\u0645\u0642\u0627\u0648\u0645\u062A", 17.06, 17.59, 2, 4], ["\u062C\u0628\u0647\u06D0", 17.56, 17.985, 2, 4], ["\u067E\u062E\u0648\u0627\u0646\u064A", 17.95, 18.47, 2, 4], ["\u0645\u062E\u06A9\u069A", 18.422, 18.881, 2, 4], ["\u063A\u0693\u064A", 18.87, 19.32, 2, 4], ["\u0639\u0628\u062F\u0627\u0644\u062D\u0641\u06CC\u0638", 19.329, 20.401, 2, 4], ["\u0645\u0646\u0635\u0648\u0631\u060C", 20.378, 20.892, 2, 4], ["\u0644\u0647", 20.855, 21.03, 2, 4], ["\u06CC\u0627\u062F\u06D0", 20.945, 21.304, 2, 4], ["\u062C\u0628\u0647\u06D0", 21.222, 21.67, 2, 4], ["\u0685\u062E\u0647", 21.647, 22.003, 2, 4], ["\u062A\u0631", 22.07, 22.48, 2, 4], ["\u062C\u0644\u0627", 22.53, 22.82, 2, 4], ["\u06A9\u06D0\u062F\u0648", 22.8, 23.245, 2, 4], ["\u0648\u0631\u0648\u0633\u062A\u0647\u060C", 23.158, 23.578, 2, 4], ["\u062F", 23.495, 23.625, 2, 4], ["\xAB\u0645\u0642\u0627\u0648\u0645\u062A", 23.704, 24.426, 2, 4], ["\u0627\u0633\u0644\u0627\u0645\u064A", 24.41, 24.94, 2, 4], ["\u062C\u0628\u0647\u06D0\xBB", 24.902, 25.406, 2, 4], ["\u067E\u0647", 25.44, 25.86, 2, 4], ["\u0646\u0648\u0645", 26.02, 26.29, 2, 4], ["\u062F", 26.285, 26.415, 2, 4], ["\u06CC\u0648\u0647", 26.482, 26.708, 2, 4], ["\u0646\u0648\u064A", 26.61, 26.909, 2, 4], ["\u062C\u0631\u06CC\u0627\u0646", 26.82, 27.35, 2, 4], ["\u062F", 27.45, 27.58, 2, 4], ["\u062C\u0648\u0693\u06D0\u062F\u0648", 28.035, 28.69, 2, 4], ["\u0627\u0639\u0644\u0627\u0646", 28.688, 29.282, 2, 4], ["\u06A9\u0693\u06CC", 29.265, 29.56, 2, 4], ["\u062F\u06CC.", 29.485, 29.94, 2, 4], ["\u062F\u0627", 30.135, 30.635, 3, 5], ["\u0627\u0642\u062F\u0627\u0645", 30.73, 31.18, 3, 5], ["\u0644\u0647", 31.195, 31.535, 3, 5], ["\u0627\u062D\u0645\u062F", 31.475, 31.955, 3, 5], ["\u0645\u0633\u0639\u0648\u062F", 31.972, 32.358, 3, 5], ["\u0633\u0631\u0647", 32.325, 32.62, 3, 5], ["\u062F", 32.545, 32.675, 3, 5], ["\u0646\u0648\u0645\u0648\u0693\u064A", 32.655, 33.242, 3, 5], ["\u062F", 33.32, 33.45, 3, 5], ["\u0698\u0648\u0631\u0648", 33.646, 34.292, 3, 5], ["\u0627\u062E\u062A\u0644\u0627\u0641\u0627\u062A\u0648", 34.252, 35.058, 3, 5], ["\u067E\u0647", 35.02, 35.246, 3, 5], ["\u062F\u0648\u0627\u0645", 35.213, 35.598, 3, 5], ["\u06A9\u06D0", 35.568, 35.755, 3, 5], ["\u0634\u0648\u06CC", 35.683, 36.094, 3, 5], ["\u0627\u0648", 36.13, 36.58, 3, 5], ["\u062F", 36.65, 36.78, 3, 5], ["\u062F\u0648\u06CC", 36.797, 37.033, 3, 5], ["\u067E\u0647", 36.974, 37.148, 3, 5], ["\u0644\u06CC\u06A9\u0648", 37.062, 37.456, 3, 5], ["\u06A9\u06D0", 37.48, 37.815, 3, 5], ["\u062F", 37.89, 38.02, 3, 5], ["\u06CC\u0648\u0647", 38.17, 38.42, 3, 5], ["\u0628\u0644", 38.33, 38.54, 3, 5], ["\u0627\u0646\u0634\u0639\u0627\u0628", 38.508, 39.29, 3, 5], ["\u069A\u06A9\u0627\u0631\u0646\u062F\u0648\u064A\u064A", 39.234, 40.166, 3, 5], ["\u06A9\u0648\u064A.", 40.097, 40.493, 3, 5], ["\u062F", 41.16, 41.29, 4, 6], ["\u0628\u06D0\u0644\u062A\u0648\u0646", 41.828, 42.262, 4, 6], ["\u062A\u0631", 42.225, 42.465, 4, 6], ["\u0634\u0627", 42.455, 42.715, 4, 6], ["\u0639\u0648\u0627\u0645\u0644:", 42.744, 43.626, 4, 6], ["\u062F", 43.845, 43.975, 5, 7], ["\u0639\u0628\u062F\u0627\u0644\u062D\u0641\u06CC\u0638", 44.355, 45.24, 5, 7], ["\u0645\u0646\u0635\u0648\u0631", 45.2, 45.73, 5, 7], ["\u0627\u0648", 45.66, 45.85, 5, 7], ["\u0627\u062D\u0645\u062F", 45.828, 46.182, 5, 7], ["\u0645\u0633\u0639\u0648\u062F", 46.132, 46.518, 5, 7], ["\u062A\u0631\u0645\u0646\u0681", 46.485, 46.963, 5, 7], ["\u0627\u062E\u062A\u0644\u0627\u0641\u0627\u062A", 46.916, 47.694, 5, 7], ["\u06CC\u0648\u0627\u0632\u06D0", 47.785, 48.702, 5, 7], ["\u062F", 48.64, 48.77, 5, 7], ["\u0645\u0634\u0631\u062A\u0627\u0628\u0647", 48.769, 49.361, 5, 7], ["\u067E\u0631", 49.315, 49.535, 5, 7], ["\u0645\u0648\u0636\u0648\u0639", 49.494, 49.976, 5, 7], ["\u0646\u0647", 50.072, 50.245, 5, 7], ["\u062F\u064A", 50.158, 50.372, 5, 7], ["\u0631\u0627\u063A\u0644\u064A\u060C", 50.328, 50.798, 5, 7], ["\u0628\u0644\u06A9\u06D0", 50.832, 51.698, 5, 7], ["\u062F", 51.805, 51.935, 5, 7], ["\u0628\u0647\u0631\u0646\u06CC\u0648", 52.183, 52.785, 5, 7], ["\u0627\u0693\u06CC\u06A9\u0648", 52.745, 53.235, 5, 7], ["\u0627\u0648", 53.295, 53.715, 5, 7], ["\u0633\u06CC\u0627\u0633\u064A", 53.776, 54.274, 5, 7], ["\u062A\u06AB\u0644\u0627\u0631\u0648", 54.232, 54.778, 5, 7], ["\u0645\u0648\u0636\u0648\u0639", 54.736, 55.234, 5, 7], ["\u0647\u0645", 55.195, 55.415, 5, 7], ["\u062F", 55.52, 55.65, 5, 7], ["\u062F\u0648\u06CC", 56.127, 56.403, 5, 7], ["\u062A\u0631\u0645\u0646\u0681", 56.365, 56.893, 5, 7], ["\u062F", 56.87, 57, 5, 7], ["\u0646\u0627\u0646\u062F\u0631\u06CC\u0648", 57.093, 57.895, 5, 7], ["\u0628\u0631\u062E\u0647", 57.914, 58.464, 5, 7], ["\u062F\u0647.", 58.418, 58.888, 5, 7], ["\u0647\u0646\u062F\u0648\u06A9\u0634\u200C\u063A\u0696", 59.097, 60.19, 6, 8], ["\u062A\u0647", 60.16, 60.805, 6, 8], ["\u062F", 60.771, 60.901, 6, 8], ["\u0631\u0633\u06D0\u062F\u0644\u0648", 60.867, 61.443, 6, 8], ["\u0645\u0639\u0644\u0648\u0645\u0627\u062A\u0648", 61.385, 62.005, 6, 8], ["\u0644\u0647", 61.958, 62.135, 6, 8], ["\u0645\u062E\u06D0\u060C", 62.052, 62.372, 6, 8], ["\u0644\u0647", 62.334, 62.493, 6, 8], ["\u0627\u06CC\u0631\u0627\u0646", 62.393, 62.816, 6, 8], ["\u0633\u0631\u0647", 62.78, 63.645, 6, 8], ["\u062F", 63.626, 63.756, 6, 8], ["\u0627\u062D\u0645\u062F", 63.738, 64.032, 6, 8], ["\u0645\u0633\u0639\u0648\u062F", 63.975, 64.375, 6, 8], ["\u062F", 64.332, 64.462, 6, 8], ["\u0627\u0693\u06CC\u06A9\u0648", 64.415, 64.878, 6, 8], ["\u062E\u0631\u0627\u0628\u06D0\u062F\u0644", 64.834, 65.496, 6, 8], ["\u0627\u0648", 65.57, 66.02, 6, 8], ["\u0644\u0647", 66.091, 66.263, 6, 8], ["\u067E\u0627\u06A9\u0633\u062A\u0627\u0646", 66.174, 66.719, 6, 8], ["\u0633\u0631\u0647", 66.685, 66.972, 6, 8], ["\u062F", 66.888, 67.018, 6, 8], ["\u0627\u0693\u06CC\u06A9\u0648", 66.965, 67.402, 6, 8], ["\u067E\u0647", 67.352, 67.525, 6, 8], ["\u0627\u0693\u0647", 67.438, 68.26, 6, 8], ["\u062F", 68.228, 68.358, 6, 8], ["\u062F\u0648\u0627\u0693\u0648", 68.326, 68.744, 6, 8], ["\u0644\u0648\u0631\u0648", 68.682, 69.008, 6, 8], ["\u0627\u062E\u062A\u0644\u0627\u0641\u0627\u062A\u060C", 68.954, 69.696, 6, 8], ["\u062F", 69.685, 69.815, 6, 8], ["\u062F\u0648\u06CC", 69.947, 70.223, 6, 8], ["\u062A\u0631\u0645\u0646\u0681", 70.184, 70.746, 6, 8], ["\u062F", 70.85, 70.98, 6, 8], ["\u0628\u062D\u0631\u0627\u0646\u064A", 71.426, 71.984, 6, 8], ["\u0648\u0636\u0639\u06CC\u062A", 71.94, 72.37, 6, 8], ["\u0644\u0647", 72.35, 72.6, 6, 8], ["\u0645\u0647\u0645\u0648", 72.593, 73.16, 6, 8], ["\u0639\u0648\u0627\u0645\u0644\u0648", 73.217, 74.013, 6, 8], ["\u0685\u062E\u0647", 74.012, 74.638, 6, 8], ["\u062F\u064A.", 74.845, 75.265, 6, 8], ["\u062F", 75.425, 75.555, 7, 9], ["\u0631\u0627\u067E\u0648\u0631\u0648\u0646\u0648", 75.715, 76.295, 7, 9], ["\u0644\u0647", 76.258, 76.435, 7, 9], ["\u0645\u062E\u06D0\u060C", 76.352, 76.672, 7, 9], ["\u0644\u0647", 76.672, 76.857, 7, 9], ["\u0627\u06CC\u0631\u0627\u0646", 76.781, 77.458, 7, 9], ["\u0633\u0631\u0647", 77.47, 77.772, 7, 9], ["\u062F", 77.693, 77.823, 7, 9], ["\u0627\u0693\u06CC\u06A9\u0648", 77.78, 78.257, 7, 9], ["\u0644\u0647", 78.212, 78.385, 7, 9], ["\u062E\u0631\u0627\u0628\u06D0\u062F\u0648", 78.298, 78.938, 7, 9], ["\u0648\u0631\u0648\u0633\u062A\u0647", 78.848, 79.595, 7, 9], ["\u062F", 79.558, 79.688, 7, 9], ["\u0627\u062D\u0645\u062F", 79.65, 80.26, 7, 9], ["\u0645\u0633\u0639\u0648\u062F", 80.26, 80.69, 7, 9], ["\u0645\u0627\u0644\u064A", 80.656, 81.062, 7, 9], ["\u0645\u0644\u0627\u062A\u0693", 81.024, 81.527, 7, 9], ["\u0647\u0645", 81.49, 81.713, 7, 9], ["\u0644\u0647", 81.723, 81.946, 7, 9], ["\u0633\u062A\u0648\u0646\u0632\u0648", 81.909, 82.967, 7, 9], ["\u0633\u0631\u0647", 82.99, 83.6, 7, 9], ["\u0645\u062E", 83.537, 83.733, 7, 9], ["\u0634\u0648\u06CC", 83.67, 84.18, 7, 9], ["\u062F\u06CC.", 84.23, 84.527, 7, 9], ["\u0644\u0647", 84.565, 84.85, 8, 10], ["\u0639\u0628\u062F\u0627\u0644\u062D\u0641\u06CC\u0638", 84.875, 86.147, 8, 10], ["\u0645\u0646\u0635\u0648\u0631", 86.09, 86.54, 8, 10], ["\u0633\u0631\u0647", 86.507, 86.863, 8, 10], ["\u067E\u0647", 86.964, 87.326, 8, 10], ["\u0646\u0648\u06D0", 87.427, 87.912, 8, 10], ["\u0627\u0639\u0644\u0627\u0646", 87.798, 88.056, 8, 10], ["\u0634\u0648\u06D0", 87.997, 88.318, 8, 10], ["\u062C\u0628\u0647\u0647", 88.287, 88.692, 8, 10], ["\u06A9\u06D0", 88.61, 88.82, 8, 10], ["\u063A\u0644\u0627\u0645\u200C\u0627\u0644\u062F\u06CC\u0646", 88.78, 89.455, 8, 10], ["\u06A9\u0644\u0627\u0646\u062A\u0631\u064A\u060C", 89.414, 90.076, 8, 10], ["\u0642\u0648\u0645\u0627\u0646\u062F\u0627\u0646", 90.077, 91.253, 8, 10], ["\u0645\u062D\u0645\u062F", 91.255, 91.655, 8, 10], ["\u0646\u0628\u064A", 91.61, 91.9, 8, 10], ["\u0628\u06CC\u0627\u0646", 91.858, 92.272, 8, 10], ["\u0627\u0648", 92.355, 92.815, 8, 10], ["\u062C\u0646\u0631\u0627\u0644", 92.9, 93.43, 8, 10], ["\u0627\u062D\u0645\u062F", 93.39, 93.76, 8, 10], ["\u062E\u0627\u0646", 93.71, 94, 8, 10], ["\u063A\u0648\u0631\u064A", 93.965, 94.425, 8, 10], ["\u062F", 94.4, 94.53, 8, 10], ["\u062A\u0634", 94.617, 94.88, 8, 10], ["\u067E\u0647", 94.883, 95.107, 8, 10], ["\u0646\u0648\u0645", 95.07, 95.28, 8, 10], ["\u0634\u0648\u0631\u0627", 95.245, 95.705, 8, 10], ["\u063A\u0693\u064A", 95.785, 96.225, 8, 10], ["\u067C\u0627\u06A9\u0644", 96.58, 97.455, 8, 10], ["\u0634\u0648\u064A.", 97.453, 97.837, 8, 10], ["\u062F", 97.92, 98.05, 9, 11], ["\u0639\u0628\u062F\u0627\u0644\u062D\u0641\u06CC\u0638", 98.22, 99.467, 9, 11], ["\u0645\u0646\u0635\u0648\u0631", 99.414, 99.896, 9, 11], ["\u067E\u062E\u0648\u0627\u0646\u06CD", 100.087, 100.854, 9, 11], ["\u0633\u06CC\u0627\u0633\u064A", 100.812, 101.438, 9, 11], ["\u0633\u0627\u0628\u0642\u0647:", 101.456, 102.274, 9, 11], ["\u0639\u0628\u062F\u0627\u0644\u062D\u0641\u06CC\u0638", 102.367, 103.547, 10, 12], ["\u0645\u0646\u0635\u0648\u0631", 103.49, 103.94, 10, 12], ["\u062F", 104.005, 104.135, 10, 12], ["\u0627\u062D\u0645\u062F", 104.498, 104.792, 10, 12], ["\u0634\u0627\u0647", 104.73, 104.982, 10, 12], ["\u0645\u0633\u0639\u0648\u062F", 104.895, 105.295, 10, 12], ["\u0644\u0647", 105.266, 105.452, 10, 12], ["\u0646\u0696\u062F\u06D0", 105.378, 105.844, 10, 12], ["\u0645\u0644\u06AB\u0631\u0648", 105.822, 106.4, 10, 12], ["\u0648", 106.405, 106.535, 10, 12], ["\u0627\u0648", 106.54, 107.05, 10, 12], ["\u062F", 107.145, 107.275, 10, 12], ["\u0627\u0648\u0696\u062F\u06D0", 107.282, 107.608, 10, 12], ["\u0645\u0648\u062F\u06D0", 107.55, 107.92, 10, 12], ["\u0644\u067E\u0627\u0631\u0647", 107.872, 108.338, 10, 12], ["\u06CC\u06D0", 108.235, 108.393, 10, 12], ["\u062F", 108.29, 108.42, 10, 12], ["\u0645\u0633\u0639\u0648\u062F", 108.448, 108.802, 10, 12], ["\u0628\u0646\u0633\u067C", 108.77, 109.26, 10, 12], ["\u062F", 109.345, 109.475, 10, 12], ["\u0641\u0631\u0647\u0646\u06AB\u064A", 109.853, 110.417, 10, 12], ["\u0628\u0631\u062E\u06D0", 110.385, 110.845, 10, 12], ["\u0645\u0634\u0631\u064A", 110.842, 111.408, 10, 12], ["\u06A9\u0693\u06D0", 111.393, 111.65, 10, 12], ["\u062F\u0647.", 111.562, 111.777, 10, 12], ["\u0646\u0648\u0645\u0648\u0693\u06CC", 111.816, 112.968, 10, 13], ["\u062F", 113.105, 113.235, 10, 13], ["\u0645\u0642\u0627\u0648\u0645\u062A", 113.616, 114.114, 10, 13], ["\u062C\u0628\u0647\u06D0", 114.083, 114.476, 10, 13], ["\u062F", 114.395, 114.525, 10, 13], ["\u0627\u06CC\u0631\u0627\u0646", 114.44, 114.885, 10, 13], ["\u0645\u06D0\u0634\u062A\u0648", 114.845, 115.24, 10, 13], ["\u062F\u0641\u062A\u0631\u0648\u0646\u0648", 115.191, 115.819, 10, 13], ["\u0627\u0648", 115.89, 116.34, 10, 13], ["\u0633\u06CC\u0627\u0633\u064A", 116.414, 116.896, 10, 13], ["\u0628\u0647\u06CC\u0631\u0648\u0646\u0648", 116.854, 117.516, 10, 13], ["\u0641\u0639\u0627\u0644", 117.505, 118.085, 10, 13], ["\u063A\u0693\u06CC", 118.09, 118.473, 10, 13], ["\u0648.", 118.47, 118.6, 10, 13], ["\u062F", 118.77, 118.9, 10, 14], ["\u0647\u063A\u0647", 119.125, 119.66, 10, 14], ["\u062C\u0644\u0627", 119.58, 119.91, 10, 14], ["\u06A9\u06D0\u062F\u0644", 119.88, 120.295, 10, 14], ["\u067E\u0647", 120.295, 120.595, 10, 14], ["\u06CC\u0627\u062F\u0647", 120.635, 121.152, 10, 14], ["\u062C\u0628\u0647\u0647", 121.11, 121.4, 10, 14], ["\u06A9\u06D0", 121.345, 121.545, 10, 14], ["\u062F", 121.5, 121.63, 10, 14], ["\u0645\u0648\u062C\u0648\u062F\u0648", 121.682, 122.107, 10, 14], ["\u0627\u062E\u062A\u0644\u0627\u0641\u0627\u062A\u0648", 122.016, 122.874, 10, 14], ["\u06CC\u0648\u0647", 122.945, 123.492, 10, 14], ["\u0628\u0644\u0647", 123.47, 123.821, 10, 14], ["\u069A\u06A9\u0627\u0631\u0647", 123.791, 124.343, 10, 14], ["\u0628\u06D0\u0644\u06AB\u0647", 124.342, 125.032, 10, 14], ["\u062F\u0647.", 125.014, 125.368, 10, 14], ["\u0646\u0648\u06D0", 125.543, 126.382, 11, 15], ["\u062C\u0628\u0647\u06D0", 126.573, 127.081, 11, 15], ["\u0627\u0648", 127.075, 127.575, 11, 15], ["\u067E\u062E\u0648\u0627\u0646\u06CD", 127.678, 128.333, 11, 15], ["\u0685\u06D0\u0631\u06D0:", 128.34, 129.246, 11, 15], ["\u067E\u0647", 129.372, 129.624, 12, 16], ["\u062A\u06D0\u0631\u0648", 129.616, 130.478, 12, 16], ["\u067E\u0646\u0681\u0648", 130.516, 131.014, 12, 16], ["\u06A9\u0644\u0648\u0646\u0648", 130.968, 131.402, 12, 16], ["\u06A9\u06D0", 131.355, 131.57, 12, 16], ["\u062F", 131.525, 131.655, 12, 16], ["\u0627\u0641\u063A\u0627\u0646", 131.595, 131.96, 12, 16], ["\u062D\u06A9\u0648\u0645\u062A", 131.914, 132.396, 12, 16], ["\u062F", 132.345, 132.475, 12, 16], ["\u0645\u062E\u0627\u0644\u0641\u06CC\u0646\u0648", 132.495, 133.255, 12, 16], ["\u0644\u0647", 133.214, 133.388, 12, 16], ["\u0644\u0648\u0631\u064A", 133.302, 133.696, 12, 16], ["\u062F", 133.8, 133.93, 12, 16], ["\u0628\u06D0\u0644\u0627\u0628\u06D0\u0644\u0648", 134.417, 135.113, 12, 16], ["\u0646\u0627\u0686\u06CC\u0632\u0647", 135.078, 135.646, 12, 16], ["\u0633\u06CC\u0627\u0633\u064A", 135.57, 136.18, 12, 16], ["\u0627\u0648", 136.115, 136.31, 12, 16], ["\u067E\u0648\u0681\u064A", 136.302, 136.748, 12, 16], ["\u062C\u0648\u0693\u069A\u062A\u0648\u0646\u0648", 136.71, 137.4, 12, 16], ["\u062F", 137.485, 137.615, 12, 16], ["\u062C\u0648\u0693\u06D0\u062F\u0648", 138.06, 138.66, 12, 16], ["\u06AB\u06BC", 138.645, 138.925, 12, 16], ["\u0627\u0639\u0644\u0627\u0646\u0648\u0646\u0647", 138.918, 139.683, 12, 16], ["\u0634\u0648\u064A", 139.605, 139.942, 12, 16], ["\u062F\u064A.", 139.915, 140.148, 12, 16], ["\u062F", 140.29, 140.42, 13, 17], ["\u062F\u063A\u0648", 140.98, 141.29, 13, 17], ["\u062C\u0648\u0693\u069A\u062A\u0648\u0646\u0648", 141.226, 141.87, 13, 17], ["\u0646\u0648\u0645\u0648\u0646\u0647", 141.832, 142.298, 13, 17], ["\u0627\u0648", 142.39, 142.88, 13, 17], ["\u0634\u0639\u0627\u0631\u0648\u0646\u0647", 142.973, 143.585, 13, 17], ["\u0628\u062F\u0644\u06D0\u0696\u064A\u060C", 143.503, 144.167, 13, 17], ["\u062E\u0648", 144.235, 144.655, 13, 17], ["\u0645\u0634\u0631\u064A", 144.743, 145.093, 13, 17], ["\u06CC\u06D0", 145, 145.167, 13, 17], ["\u0644\u0627", 145.18, 145.38, 13, 17], ["\u0647\u0645", 145.32, 145.59, 13, 17], ["\u0647\u0645\u0627\u063A\u0647", 145.58, 146.093, 13, 17], ["\u067E\u062E\u0648\u0627\u0646\u06CD", 146.037, 146.64, 13, 17], ["\u062A\u0648\u0631\u06D0", 146.6, 147.03, 13, 17], ["\u0633\u06CC\u0627\u0633\u064A", 147.052, 147.998, 13, 17], ["\u0627\u0648", 147.964, 148.19, 13, 17], ["\u067E\u0648\u0681\u064A", 148.22, 148.77, 13, 17], ["\u0685\u06D0\u0631\u06D0", 148.795, 149.435, 13, 17], ["\u06A9\u0648\u064A.", 149.46, 149.87, 13, 17], ["\u062F", 150.045, 150.175, 13, 18], ["\u062E\u067E\u0644\u0645\u0646\u0681\u064A", 150.848, 151.438, 13, 18], ["\u0627\u062E\u062A\u0644\u0627\u0641\u0627\u062A\u0648\u060C", 151.392, 152.198, 13, 18], ["\u062F", 152.31, 152.44, 13, 18], ["\u0648\u0627\u06A9", 152.97, 153.34, 13, 18], ["\u0627\u0648", 153.27, 153.46, 13, 18], ["\u0645\u0627\u0644\u064A", 153.44, 153.87, 13, 18], ["\u0627\u0645\u06A9\u0627\u0646\u0627\u062A\u0648", 153.828, 154.483, 13, 18], ["\u067E\u0631", 154.448, 154.693, 13, 18], ["\u0633\u0631", 154.677, 154.922, 13, 18], ["\u062F", 154.915, 155.045, 13, 18], ["\u0633\u06CC\u0627\u0644\u06CC\u0648", 155.163, 155.827, 13, 18], ["\u0627\u0648", 155.945, 156.465, 13, 18], ["\u062F", 156.58, 156.71, 13, 18], ["\u06AB\u0689\u06D0", 156.755, 157.035, 13, 18], ["\u062A\u06AB\u0644\u0627\u0631\u06D0", 156.972, 157.518, 13, 18], ["\u062F", 157.46, 157.59, 13, 18], ["\u0646\u0634\u062A\u0648\u0627\u0644\u064A", 157.587, 158.163, 13, 18], ["\u0644\u0647", 158.108, 158.276, 13, 18], ["\u0627\u0645\u0644\u0647\u060C", 158.184, 158.58, 13, 18], ["\u0647\u0631\u0647", 158.564, 159.036, 13, 18], ["\u0689\u0644\u0647", 159.02, 159.632, 13, 18], ["\u067E\u0647", 159.755, 160.098, 13, 18], ["\u0685\u0648", 160.181, 160.524, 13, 18], ["\u0646\u0648\u0631\u0648", 160.49, 160.93, 13, 18], ["\u0628\u0631\u062E\u0648", 160.925, 161.385, 13, 18], ["\u0648\u06D0\u0634\u0644", 161.38, 161.93, 13, 18], ["\u06A9\u06D0\u0696\u064A.", 161.94, 162.49, 13, 18], ["\u062F", 162.81, 162.94, 14, 19], ["\u0645\u062E\u0627\u0644\u0641\u06CC\u0646\u0648", 163.99, 164.75, 14, 19], ["\u062F", 164.68, 164.81, 14, 19], ["\u0627\u0646\u0634\u0639\u0627\u0628\u0648\u0646\u0648", 164.804, 165.41, 14, 19], ["\u0627\u0633\u0627\u0633\u064A", 165.36, 165.89, 14, 19], ["\u0639\u0648\u0627\u0645\u0644", 165.816, 166.378, 14, 19], ["\u0685\u0647", 166.435, 166.753, 14, 19], ["\u062F\u064A\u061F", 166.81, 167.273, 14, 19], ["\u062F", 167.575, 167.705, 15, 20], ["\u0645\u062E\u0627\u0644\u0641\u0648", 168.416, 169.08, 15, 20], ["\u0689\u0644\u0648", 169.023, 169.287, 15, 20], ["\u062A\u0631\u0645\u0646\u0681", 169.234, 169.716, 15, 20], ["\u062F", 169.675, 169.805, 15, 20], ["\u067E\u0631\u0644\u0647\u200C\u067E\u0633\u06D0", 169.855, 170.456, 15, 20], ["\u0627\u0646\u0634\u0639\u0627\u0628\u0648\u0646\u0648", 170.374, 171.113, 15, 20], ["\u062A\u0631", 171.08, 171.31, 15, 20], ["\u0634\u0627", 171.28, 171.51, 15, 20], ["\u0685\u0648", 171.72, 172.19, 15, 20], ["\u0645\u0647\u0645", 172.124, 172.382, 15, 20], ["\u0639\u0648\u0627\u0645\u0644", 172.316, 172.816, 15, 20], ["\u0634\u062A\u0647", 172.779, 173.157, 15, 20], ["\u0644\u06A9\u0647", 173.183, 174.007, 15, 20], ["-", 173.957, 174.087, 16, 21], ["\u062F", 174.215, 174.345, 16, 21], ["\u0645\u0634\u0631\u062A\u0627\u0628\u0647", 174.761, 175.509, 16, 21], ["\u0627\u0648", 175.434, 175.62, 16, 21], ["\u0648\u0627\u06A9", 175.593, 175.897, 16, 21], ["\u067E\u0631", 175.865, 176.105, 16, 21], ["\u0633\u0631", 176.085, 176.325, 16, 21], ["\u0633\u06CC\u0627\u0644\u064A.", 176.304, 176.866, 16, 21], ["-", 176.816, 176.946, 17, 22], ["\u062F", 177.015, 177.145, 17, 22], ["\u0645\u0627\u0644\u064A", 177.725, 178.065, 17, 22], ["\u0627\u0645\u06A9\u0627\u0646\u0627\u062A\u0648", 178.01, 178.7, 17, 22], ["\u0627\u0648", 178.75, 179.16, 17, 22], ["\u0628\u0647\u0631\u0646\u06CC\u0648", 179.206, 179.803, 17, 22], ["\u0645\u0631\u0633\u062A\u0648", 179.712, 180.178, 17, 22], ["\u067E\u0631", 180.14, 180.37, 17, 22], ["\u0648\u06D0\u0634", 180.34, 180.67, 17, 22], ["\u0627\u062E\u062A\u0644\u0627\u0641\u0627\u062A.", 180.638, 181.432, 17, 22], ["-", 181.382, 181.512, 18, 23], ["\u062F", 181.57, 181.7, 18, 23], ["\u0634\u062E\u0635\u064A", 182.285, 182.745, 18, 23], ["\u06AB\u067C\u0648", 182.723, 183.067, 18, 23], ["\u0627\u0648", 183.13, 183.54, 18, 23], ["\u0633\u06CC\u0627\u0633\u064A", 183.596, 184.094, 18, 23], ["\u0646\u0641\u0648\u0630", 184.065, 184.525, 18, 23], ["\u063A\u0648\u069A\u062A\u0646\u0647.", 184.53, 185.383, 18, 23], ["-", 185.333, 185.463, 19, 24], ["\u0644\u0647", 185.336, 185.553, 19, 24], ["\u0628\u0647\u0631\u0646\u06CC\u0648", 185.509, 186.736, 19, 24], ["\u0647\u06D0\u0648\u0627\u062F\u0648\u0646\u0648", 186.669, 187.261, 19, 24], ["\u0633\u0631\u0647", 187.22, 187.516, 19, 24], ["\u062F", 187.452, 187.582, 19, 24], ["\u0627\u0693\u06CC\u06A9\u0648", 187.615, 188.398, 19, 24], ["\u0627\u0648", 188.312, 188.485, 19, 24], ["\u0645\u0644\u0627\u062A\u0693", 188.398, 188.918, 19, 24], ["\u067E\u0631", 188.89, 189.14, 19, 24], ["\u0633\u0631", 189.135, 189.395, 19, 24], ["\u0627\u062E\u062A\u0644\u0627\u0641\u0627\u062A.", 189.386, 190.304, 19, 24], ["-", 190.254, 190.384, 20, 25], ["\u062F", 191.335, 191.465, 20, 25], ["\u06AB\u0689\u06D0", 191.503, 191.808, 20, 25], ["\u062A\u06AB\u0644\u0627\u0631\u06D0", 191.72, 192.35, 20, 25], ["\u0627\u0648", 192.4, 192.79, 20, 25], ["\u0645\u062A\u0642\u0627\u0628\u0644", 192.848, 193.562, 20, 25], ["\u0628\u0627\u0648\u0631", 193.545, 194.005, 20, 25], ["\u0646\u0634\u062A\u0648\u0627\u0644\u06CC.", 194.009, 195.081, 20, 25], ["\u062F", 195.28, 195.41, 21, 26], ["\u062F\u0648\u06CC", 196.06, 196.31, 21, 26], ["\u062A\u0631\u0645\u0646\u0681", 196.26, 196.79, 21, 26], ["\u062F", 196.875, 197.005, 21, 26], ["\u062F\u063A\u0648", 197.41, 197.7, 21, 26], ["\u0627\u062E\u062A\u0644\u0627\u0641\u0627\u062A\u0648", 197.652, 198.458, 21, 26], ["\u0644\u0647", 198.406, 198.572, 21, 26], ["\u0627\u0645\u0644\u0647\u060C", 198.478, 198.909, 21, 26], ["\u062F", 198.935, 199.065, 21, 26], ["\u06CC\u0648\u06D0", 199.258, 199.77, 21, 26], ["\u0648\u0627\u062D\u062F\u06D0", 199.712, 200.152, 21, 26], ["\u062C\u0628\u0647\u06D0", 200.077, 200.542, 21, 26], ["\u067E\u0631", 200.48, 200.75, 21, 26], ["\u0681\u0627\u06CC", 200.733, 201.037, 21, 26], ["\u0628\u06D0\u0644\u0627\u0628\u06D0\u0644", 201.005, 201.642, 21, 26], ["\u06A9\u0648\u0686\u0646\u064A", 201.592, 202.138, 21, 26], ["\u062C\u0631\u06CC\u0627\u0646\u0648\u0646\u0647", 202.118, 203.335, 21, 26], ["\u0631\u0627\u0645\u0646\u0681\u062A\u0647", 203.343, 204.28, 21, 26], ["\u06A9\u06D0\u0696\u064A.", 204.223, 204.647, 21, 26], ["\u062F", 204.775, 204.905, 22, 27], ["\u0645\u062E\u0627\u0644\u0641\u06CC\u0646\u0648", 205.376, 206.154, 22, 27], ["\u0633\u06CC\u0627\u0633\u064A", 206.114, 206.596, 22, 27], ["\u0641\u0639\u0627\u0644\u06CC\u062A\u0648\u0646\u0647", 206.544, 207.306, 22, 27], ["\u0627\u0648", 207.325, 207.845, 22, 27], ["\u067E\u0627\u06CC\u0644\u06D0", 207.996, 208.814, 22, 27], ["\u06CC\u06D0:", 208.809, 209.065, 22, 27], ["\u062F", 209.06, 209.19, 23, 28], ["\u0645\u062E\u0627\u0644\u0641\u0648", 209.977, 210.573, 23, 28], ["\u0689\u0644\u0648", 210.527, 210.803, 23, 28], ["\u0645\u0634\u0631\u0627\u0646", 210.754, 211.236, 23, 28], ["\u067E\u0647", 211.198, 211.376, 23, 28], ["\u062E\u067E\u0644\u0648", 211.294, 211.712, 23, 28], ["\u0627\u0639\u0644\u0627\u0645\u06CC\u0648", 211.666, 212.224, 23, 28], ["\u0627\u0648", 212.32, 212.83, 23, 28], ["\u063A\u0648\u0646\u0689\u0648", 212.945, 213.405, 23, 28], ["\u06A9\u06D0", 213.375, 213.598, 23, 28], ["\u062F", 213.56, 213.69, 23, 28], ["\u0633\u06CC\u0627\u0633\u064A", 213.754, 214.236, 23, 28], ["\u0628\u062F\u0644\u0648\u0646", 214.194, 214.676, 23, 28], ["\u0627\u0648", 214.74, 215.17, 23, 28], ["\u062F", 215.17, 215.301, 23, 28], ["\u0627\u0641\u063A\u0627\u0646\u0633\u062A\u0627\u0646", 215.301, 216.023, 23, 28], ["\u062F", 215.985, 216.115, 23, 28], ["\u0645\u0633\u0627\u06CC\u0644\u0648", 216.202, 216.748, 23, 28], ["\u062F", 216.72, 216.85, 23, 28], ["\u062D\u0644", 216.935, 217.195, 23, 28], ["\u062E\u0628\u0631\u06D0", 217.225, 217.925, 23, 28], ["\u06A9\u0648\u064A\u061B", 217.932, 218.318, 23, 28], ["\u062E\u0648", 218.39, 218.84, 23, 29], ["\u062F", 219.03, 219.16, 23, 29], ["\u062F\u0648\u06CC", 219.233, 219.537, 23, 29], ["\u062A\u0631\u0645\u0646\u0681", 219.504, 220.066, 23, 29], ["\u062F", 220.145, 220.275, 23, 29], ["\u0645\u0634\u0631\u062A\u0627\u0628\u0647", 220.666, 221.461, 23, 29], ["\u0627\u0648", 221.44, 221.84, 23, 29], ["\u062A\u06AB\u0644\u0627\u0631\u0648", 221.79, 222.32, 23, 29], ["\u067E\u0631", 222.28, 222.51, 23, 29], ["\u0633\u0631", 222.49, 222.74, 23, 29], ["\u0698\u0648\u0631", 222.759, 223.133, 23, 29], ["\u0627\u062E\u062A\u0644\u0627\u0641\u0627\u062A", 223.098, 223.892, 23, 29], ["\u0644\u0627", 223.973, 224.267, 23, 29], ["\u0647\u0645", 224.3, 224.757, 23, 29], ["\u062F\u0648\u0627\u0645", 224.905, 225.725, 23, 29], ["\u0644\u0631\u064A.", 225.767, 226.123, 23, 29], ["\u062F", 226.25, 226.38, 24, 30], ["\u0633\u06CC\u0627\u0633\u064A", 226.898, 227.412, 24, 30], ["\u0641\u0639\u0627\u0644\u06CC\u062A\u0648\u0646\u0648", 227.366, 228.064, 24, 30], ["\u062F", 228.13, 228.26, 24, 30], ["\u0639\u0645\u0644\u064A", 228.39, 228.94, 24, 30], ["\u067E\u0627\u06CC\u0644\u0648", 228.884, 229.286, 24, 30], ["\u067E\u0631", 229.238, 229.464, 24, 30], ["\u0681\u0627\u06CC\u060C", 229.43, 229.752, 24, 30], ["\u062F", 229.865, 229.995, 24, 30], ["\u0646\u0648\u06CC\u0648", 230.5, 230.93, 24, 30], ["\u0689\u0644\u0648", 230.883, 231.147, 24, 30], ["\u062C\u0648\u0693\u06D0\u062F\u0644", 231.087, 231.645, 24, 30], ["\u0627\u0648", 231.785, 232.345, 24, 30], ["\u0644\u0647", 232.47, 232.64, 24, 30], ["\u067E\u062E\u0648\u0627\u0646\u06CC\u0648", 232.55, 233.16, 24, 30], ["\u062C\u0648\u0693\u069A\u062A\u0648\u0646\u0648", 233.104, 233.706, 24, 30], ["\u0685\u062E\u0647", 233.663, 234.007, 24, 30], ["\u062C\u0644\u0627", 233.974, 234.28, 24, 30], ["\u06A9\u06D0\u062F\u0644", 234.238, 234.665, 24, 30], ["\u062F", 234.677, 234.807, 24, 30], ["\u062F\u0648\u06CC", 234.763, 235.153, 24, 30], ["\u062F", 235.295, 235.425, 24, 30], ["\u0641\u0639\u0627\u0644\u06CC\u062A\u0648\u0646\u0648", 235.892, 236.698, 24, 30], ["\u0645\u0647\u0645\u0647", 236.657, 237.08, 24, 30], ["\u0628\u0631\u062E\u0647", 237.057, 237.985, 24, 30], ["\u06AB\u0631\u0681\u06D0\u062F\u0644\u06D0", 237.987, 239.033, 24, 30], ["\u062F\u0647.", 239.005, 239.245, 24, 30], ["\u0644\u0647", 239.337, 239.635, 25, 31], ["\u0628\u0644\u06D0", 239.672, 240.473, 25, 31], ["\u062E\u0648\u0627\u060C", 240.537, 240.773, 25, 31], ["\u062F", 240.88, 241.01, 25, 31], ["\u062F\u063A\u0648", 241.56, 241.942, 25, 31], ["\u0689\u0644\u0648", 241.88, 242.146, 25, 31], ["\u062F", 242.08, 242.21, 25, 31], ["\u0641\u0639\u0627\u0644\u06CC\u062A\u0648\u0646\u0648", 242.201, 242.829, 25, 31], ["\u067E\u0647", 242.775, 242.95, 25, 31], ["\u0627\u0693\u0647", 242.865, 243.242, 25, 31], ["\u062F", 243.27, 243.4, 25, 31], ["\u0628\u0647\u0631\u0646\u06CC\u0648", 243.841, 244.386, 25, 31], ["\u0647\u06D0\u0648\u0627\u062F\u0648\u0646\u0648", 244.293, 244.937, 25, 31], ["\u062F", 244.885, 245.015, 25, 31], ["\u0645\u0644\u0627\u062A\u0693", 245.03, 245.48, 25, 31], ["\u0627\u0648", 245.405, 245.59, 25, 31], ["\u0646\u0641\u0648\u0630", 245.585, 246.045, 25, 31], ["\u0645\u0648\u0636\u0648\u0639", 246.02, 246.5, 25, 31], ["\u0647\u0645", 246.42, 246.65, 25, 31], ["\u062F", 246.785, 246.915, 25, 31], ["\u0633\u06CC\u0627\u0633\u064A", 247.932, 248.398, 25, 31], ["\u0628\u062D\u062B\u0648\u0646\u0648", 248.355, 248.935, 25, 31], ["\u06CC\u0648\u0647", 249.025, 249.623, 25, 31], ["\u0645\u0647\u0645\u0647", 249.61, 250.085, 25, 31], ["\u0628\u0631\u062E\u0647", 250.06, 250.94, 25, 31], ["\u062F\u0647.", 250.96, 251.39, 25, 31], ["\u067E\u0627\u06CC\u0644\u0647:", 251.512, 252.525, 26, 32], ["\u062F", 252.665, 252.795, 27, 33], ["\u0639\u0628\u062F\u0627\u0644\u062D\u0641\u06CC\u0638", 253.4, 254.01, 27, 33], ["\u0645\u0646\u0635\u0648\u0631", 253.956, 254.454, 27, 33], ["\u0644\u0647", 254.416, 254.592, 27, 33], ["\u0644\u0648\u0631\u064A", 254.508, 254.914, 27, 33], ["\u062F", 254.99, 255.12, 27, 33], ["\u0646\u0648\u06D0", 255.517, 255.833, 27, 33], ["\u062C\u0628\u0647\u06D0", 255.803, 256.344, 27, 33], ["\u0627\u0639\u0644\u0627\u0646", 256.246, 256.632, 27, 33], ["\u062F", 256.595, 256.725, 27, 33], ["\u0645\u062E\u0627\u0644\u0641\u06CC\u0646\u0648", 256.775, 257.535, 27, 33], ["\u067E\u0647", 257.51, 257.7, 27, 33], ["\u0644\u06CC\u06A9\u0648", 257.63, 258, 27, 33], ["\u06A9\u06D0", 257.95, 258.12, 27, 33], ["\u062F", 258.185, 258.315, 27, 33], ["\u0627\u0646\u0634\u0639\u0627\u0628\u0648\u0646\u0648", 258.535, 259.459, 27, 33], ["\u062F", 259.4, 259.53, 27, 33], ["\u062F\u0648\u0627\u0645", 259.543, 259.987, 27, 33], ["\u0628\u0644\u0647", 260.01, 260.52, 27, 33], ["\u0628\u06D0\u0644\u06AB\u0647", 260.57, 261, 27, 33], ["\u062F\u0647.", 260.93, 261.18, 27, 33], ["\u0646\u0648\u064A", 261.267, 262.023, 27, 34], ["\u0646\u0648\u0645\u0648\u0646\u0647\u060C", 262.096, 262.594, 27, 34], ["\u0646\u0648\u06D0", 262.65, 263.34, 27, 34], ["\u062C\u0628\u0647\u06D0", 263.407, 263.902, 27, 34], ["\u0627\u0648", 263.91, 264.48, 27, 34], ["\u062A\u06A9\u0631\u0627\u0631\u064A", 264.622, 265.268, 27, 34], ["\u0633\u06CC\u0627\u0633\u064A", 265.258, 265.932, 27, 34], ["\u0634\u0639\u0627\u0631\u0648\u0646\u0647\u061B", 265.951, 267.059, 27, 34], ["\u062E\u0648", 267.153, 267.57, 27, 35], ["\u062E\u067E\u0644\u0645\u0646\u0681\u064A", 267.727, 268.494, 27, 35], ["\u0627\u062E\u062A\u0644\u0627\u0641\u0627\u062A\u060C", 268.406, 269.188, 27, 35], ["\u062F", 269.305, 269.435, 27, 35], ["\u0646\u0641\u0648\u0630", 269.945, 270.405, 27, 35], ["\u0633\u06CC\u0627\u0644\u06CD", 270.372, 270.838, 27, 35], ["\u0627\u0648", 270.935, 271.435, 27, 35], ["\u062F", 271.545, 271.675, 27, 35], ["\u06AB\u0689\u06D0", 271.738, 272.032, 27, 35], ["\u062A\u06AB\u0644\u0627\u0631\u06D0", 271.968, 272.482, 27, 35], ["\u0646\u0634\u062A\u0648\u0627\u0644\u06CC", 272.431, 273.059, 27, 35], ["\u0644\u0627", 273.033, 273.227, 27, 35], ["\u0647\u0645", 273.16, 273.417, 27, 35], ["\u062F", 273.55, 273.68, 27, 35], ["\u062F\u0648\u06CC", 274.2, 274.53, 27, 35], ["\u062F", 274.5, 274.63, 27, 35], ["\u0633\u06CC\u0627\u0633\u064A", 274.595, 275.175, 27, 35], ["\u0641\u0639\u0627\u0644\u06CC\u062A\u0648\u0646\u0648", 275.132, 275.857, 27, 35], ["\u0627\u0633\u0627\u0633\u064A", 275.89, 276.98, 27, 35], ["\u0633\u062A\u0648\u0646\u0632\u06D0", 277.08, 278.138, 27, 35], ["\u062F\u064A.", 278.112, 278.347, 27, 35]], paras: [{ id: 0, text: "\u067E\u0647 \u0645\u0642\u0627\u0648\u0645\u062A \u062C\u0628\u0647\u0647 \u06A9\u06D0 \u062A\u0627\u0632\u0647 \u0627\u0646\u0634\u0639\u0627\u0628\u061B \u0639\u0628\u062F\u0627\u0644\u062D\u0641\u06CC\u0638 \u0645\u0646\u0635\u0648\u0631 \u0647\u0645 \u0644\u0627\u0631 \u062C\u0644\u0627 \u06A9\u0693\u0647", a: 0.075, b: 6.728 }, { id: 1, text: "\u062F \u0627\u062D\u0645\u062F \u0645\u0633\u0639\u0648\u062F \u0644\u0647 \u062C\u0628\u0647\u06D0 \u0628\u06D0\u0644\u062A\u0648\u0646\u061B \u062F \u0645\u062E\u0627\u0644\u0641\u06CC\u0646\u0648 \u067E\u0647 \u0644\u06CC\u06A9\u0648 \u06A9\u06D0 \u062F \u0627\u062E\u062A\u0644\u0627\u0641\u0627\u062A\u0648 \u0646\u0648\u06CC \u067E\u0693\u0627\u0648", a: 6.825, b: 13.442 }, { id: 2, text: "\u062F \u0627\u062D\u0645\u062F \u0645\u0633\u0639\u0648\u062F \u067E\u0647 \u0645\u0634\u0631\u06CD \u062F \u0634\u0631 \u0627\u0648 \u0641\u0633\u0627\u062F \u0627\u0693\u0648\u0646\u062F \u0645\u0642\u0627\u0648\u0645\u062A \u062C\u0628\u0647\u06D0 \u067E\u062E\u0648\u0627\u0646\u064A \u0645\u062E\u06A9\u069A \u063A\u0693\u064A \u0639\u0628\u062F\u0627\u0644\u062D\u0641\u06CC\u0638 \u0645\u0646\u0635\u0648\u0631\u060C \u0644\u0647 \u06CC\u0627\u062F\u06D0 \u062C\u0628\u0647\u06D0 \u0685\u062E\u0647 \u062A\u0631 \u062C\u0644\u0627 \u06A9\u06D0\u062F\u0648 \u0648\u0631\u0648\u0633\u062A\u0647\u060C \u062F \xAB\u0645\u0642\u0627\u0648\u0645\u062A \u0627\u0633\u0644\u0627\u0645\u064A \u062C\u0628\u0647\u06D0\xBB \u067E\u0647 \u0646\u0648\u0645 \u062F \u06CC\u0648\u0647 \u0646\u0648\u064A \u062C\u0631\u06CC\u0627\u0646 \u062F \u062C\u0648\u0693\u06D0\u062F\u0648 \u0627\u0639\u0644\u0627\u0646 \u06A9\u0693\u06CC \u062F\u06CC.", a: 13.9, b: 29.94 }, { id: 3, text: "\u062F\u0627 \u0627\u0642\u062F\u0627\u0645 \u0644\u0647 \u0627\u062D\u0645\u062F \u0645\u0633\u0639\u0648\u062F \u0633\u0631\u0647 \u062F \u0646\u0648\u0645\u0648\u0693\u064A \u062F \u0698\u0648\u0631\u0648 \u0627\u062E\u062A\u0644\u0627\u0641\u0627\u062A\u0648 \u067E\u0647 \u062F\u0648\u0627\u0645 \u06A9\u06D0 \u0634\u0648\u06CC \u0627\u0648 \u062F \u062F\u0648\u06CC \u067E\u0647 \u0644\u06CC\u06A9\u0648 \u06A9\u06D0 \u062F \u06CC\u0648\u0647 \u0628\u0644 \u0627\u0646\u0634\u0639\u0627\u0628 \u069A\u06A9\u0627\u0631\u0646\u062F\u0648\u064A\u064A \u06A9\u0648\u064A.", a: 30.135, b: 40.493 }, { id: 4, text: "\u062F \u0628\u06D0\u0644\u062A\u0648\u0646 \u062A\u0631 \u0634\u0627 \u0639\u0648\u0627\u0645\u0644:", a: 41.16, b: 43.626 }, { id: 5, text: "\u062F \u0639\u0628\u062F\u0627\u0644\u062D\u0641\u06CC\u0638 \u0645\u0646\u0635\u0648\u0631 \u0627\u0648 \u0627\u062D\u0645\u062F \u0645\u0633\u0639\u0648\u062F \u062A\u0631\u0645\u0646\u0681 \u0627\u062E\u062A\u0644\u0627\u0641\u0627\u062A \u06CC\u0648\u0627\u0632\u06D0 \u062F \u0645\u0634\u0631\u062A\u0627\u0628\u0647 \u067E\u0631 \u0645\u0648\u0636\u0648\u0639 \u0646\u0647 \u062F\u064A \u0631\u0627\u063A\u0644\u064A\u060C \u0628\u0644\u06A9\u06D0 \u062F \u0628\u0647\u0631\u0646\u06CC\u0648 \u0627\u0693\u06CC\u06A9\u0648 \u0627\u0648 \u0633\u06CC\u0627\u0633\u064A \u062A\u06AB\u0644\u0627\u0631\u0648 \u0645\u0648\u0636\u0648\u0639 \u0647\u0645 \u062F \u062F\u0648\u06CC \u062A\u0631\u0645\u0646\u0681 \u062F \u0646\u0627\u0646\u062F\u0631\u06CC\u0648 \u0628\u0631\u062E\u0647 \u062F\u0647.", a: 43.845, b: 58.888 }, { id: 6, text: "\u0647\u0646\u062F\u0648\u06A9\u0634\u200C\u063A\u0696 \u062A\u0647 \u062F \u0631\u0633\u06D0\u062F\u0644\u0648 \u0645\u0639\u0644\u0648\u0645\u0627\u062A\u0648 \u0644\u0647 \u0645\u062E\u06D0\u060C \u0644\u0647 \u0627\u06CC\u0631\u0627\u0646 \u0633\u0631\u0647 \u062F \u0627\u062D\u0645\u062F \u0645\u0633\u0639\u0648\u062F \u062F \u0627\u0693\u06CC\u06A9\u0648 \u062E\u0631\u0627\u0628\u06D0\u062F\u0644 \u0627\u0648 \u0644\u0647 \u067E\u0627\u06A9\u0633\u062A\u0627\u0646 \u0633\u0631\u0647 \u062F \u0627\u0693\u06CC\u06A9\u0648 \u067E\u0647 \u0627\u0693\u0647 \u062F \u062F\u0648\u0627\u0693\u0648 \u0644\u0648\u0631\u0648 \u0627\u062E\u062A\u0644\u0627\u0641\u0627\u062A\u060C \u062F \u062F\u0648\u06CC \u062A\u0631\u0645\u0646\u0681 \u062F \u0628\u062D\u0631\u0627\u0646\u064A \u0648\u0636\u0639\u06CC\u062A \u0644\u0647 \u0645\u0647\u0645\u0648 \u0639\u0648\u0627\u0645\u0644\u0648 \u0685\u062E\u0647 \u062F\u064A.", a: 59.097, b: 75.265 }, { id: 7, text: "\u062F \u0631\u0627\u067E\u0648\u0631\u0648\u0646\u0648 \u0644\u0647 \u0645\u062E\u06D0\u060C \u0644\u0647 \u0627\u06CC\u0631\u0627\u0646 \u0633\u0631\u0647 \u062F \u0627\u0693\u06CC\u06A9\u0648 \u0644\u0647 \u062E\u0631\u0627\u0628\u06D0\u062F\u0648 \u0648\u0631\u0648\u0633\u062A\u0647 \u062F \u0627\u062D\u0645\u062F \u0645\u0633\u0639\u0648\u062F \u0645\u0627\u0644\u064A \u0645\u0644\u0627\u062A\u0693 \u0647\u0645 \u0644\u0647 \u0633\u062A\u0648\u0646\u0632\u0648 \u0633\u0631\u0647 \u0645\u062E \u0634\u0648\u06CC \u062F\u06CC.", a: 75.425, b: 84.527 }, { id: 8, text: "\u0644\u0647 \u0639\u0628\u062F\u0627\u0644\u062D\u0641\u06CC\u0638 \u0645\u0646\u0635\u0648\u0631 \u0633\u0631\u0647 \u067E\u0647 \u0646\u0648\u06D0 \u0627\u0639\u0644\u0627\u0646 \u0634\u0648\u06D0 \u062C\u0628\u0647\u0647 \u06A9\u06D0 \u063A\u0644\u0627\u0645\u200C\u0627\u0644\u062F\u06CC\u0646 \u06A9\u0644\u0627\u0646\u062A\u0631\u064A\u060C \u0642\u0648\u0645\u0627\u0646\u062F\u0627\u0646 \u0645\u062D\u0645\u062F \u0646\u0628\u064A \u0628\u06CC\u0627\u0646 \u0627\u0648 \u062C\u0646\u0631\u0627\u0644 \u0627\u062D\u0645\u062F \u062E\u0627\u0646 \u063A\u0648\u0631\u064A \u062F \u062A\u0634 \u067E\u0647 \u0646\u0648\u0645 \u0634\u0648\u0631\u0627 \u063A\u0693\u064A \u067C\u0627\u06A9\u0644 \u0634\u0648\u064A.", a: 84.565, b: 97.837 }, { id: 9, text: "\u062F \u0639\u0628\u062F\u0627\u0644\u062D\u0641\u06CC\u0638 \u0645\u0646\u0635\u0648\u0631 \u067E\u062E\u0648\u0627\u0646\u06CD \u0633\u06CC\u0627\u0633\u064A \u0633\u0627\u0628\u0642\u0647:", a: 97.92, b: 102.274 }, { id: 10, text: "\u0639\u0628\u062F\u0627\u0644\u062D\u0641\u06CC\u0638 \u0645\u0646\u0635\u0648\u0631 \u062F \u0627\u062D\u0645\u062F \u0634\u0627\u0647 \u0645\u0633\u0639\u0648\u062F \u0644\u0647 \u0646\u0696\u062F\u06D0 \u0645\u0644\u06AB\u0631\u0648 \u0648 \u0627\u0648 \u062F \u0627\u0648\u0696\u062F\u06D0 \u0645\u0648\u062F\u06D0 \u0644\u067E\u0627\u0631\u0647 \u06CC\u06D0 \u062F \u0645\u0633\u0639\u0648\u062F \u0628\u0646\u0633\u067C \u062F \u0641\u0631\u0647\u0646\u06AB\u064A \u0628\u0631\u062E\u06D0 \u0645\u0634\u0631\u064A \u06A9\u0693\u06D0 \u062F\u0647. \u0646\u0648\u0645\u0648\u0693\u06CC \u062F \u0645\u0642\u0627\u0648\u0645\u062A \u062C\u0628\u0647\u06D0 \u062F \u0627\u06CC\u0631\u0627\u0646 \u0645\u06D0\u0634\u062A\u0648 \u062F\u0641\u062A\u0631\u0648\u0646\u0648 \u0627\u0648 \u0633\u06CC\u0627\u0633\u064A \u0628\u0647\u06CC\u0631\u0648\u0646\u0648 \u0641\u0639\u0627\u0644 \u063A\u0693\u06CC \u0648. \u062F \u0647\u063A\u0647 \u062C\u0644\u0627 \u06A9\u06D0\u062F\u0644 \u067E\u0647 \u06CC\u0627\u062F\u0647 \u062C\u0628\u0647\u0647 \u06A9\u06D0 \u062F \u0645\u0648\u062C\u0648\u062F\u0648 \u0627\u062E\u062A\u0644\u0627\u0641\u0627\u062A\u0648 \u06CC\u0648\u0647 \u0628\u0644\u0647 \u069A\u06A9\u0627\u0631\u0647 \u0628\u06D0\u0644\u06AB\u0647 \u062F\u0647.", a: 102.367, b: 125.368 }, { id: 11, text: "\u0646\u0648\u06D0 \u062C\u0628\u0647\u06D0 \u0627\u0648 \u067E\u062E\u0648\u0627\u0646\u06CD \u0685\u06D0\u0631\u06D0:", a: 125.543, b: 129.246 }, { id: 12, text: "\u067E\u0647 \u062A\u06D0\u0631\u0648 \u067E\u0646\u0681\u0648 \u06A9\u0644\u0648\u0646\u0648 \u06A9\u06D0 \u062F \u0627\u0641\u063A\u0627\u0646 \u062D\u06A9\u0648\u0645\u062A \u062F \u0645\u062E\u0627\u0644\u0641\u06CC\u0646\u0648 \u0644\u0647 \u0644\u0648\u0631\u064A \u062F \u0628\u06D0\u0644\u0627\u0628\u06D0\u0644\u0648 \u0646\u0627\u0686\u06CC\u0632\u0647 \u0633\u06CC\u0627\u0633\u064A \u0627\u0648 \u067E\u0648\u0681\u064A \u062C\u0648\u0693\u069A\u062A\u0648\u0646\u0648 \u062F \u062C\u0648\u0693\u06D0\u062F\u0648 \u06AB\u06BC \u0627\u0639\u0644\u0627\u0646\u0648\u0646\u0647 \u0634\u0648\u064A \u062F\u064A.", a: 129.372, b: 140.148 }, { id: 13, text: "\u062F \u062F\u063A\u0648 \u062C\u0648\u0693\u069A\u062A\u0648\u0646\u0648 \u0646\u0648\u0645\u0648\u0646\u0647 \u0627\u0648 \u0634\u0639\u0627\u0631\u0648\u0646\u0647 \u0628\u062F\u0644\u06D0\u0696\u064A\u060C \u062E\u0648 \u0645\u0634\u0631\u064A \u06CC\u06D0 \u0644\u0627 \u0647\u0645 \u0647\u0645\u0627\u063A\u0647 \u067E\u062E\u0648\u0627\u0646\u06CD \u062A\u0648\u0631\u06D0 \u0633\u06CC\u0627\u0633\u064A \u0627\u0648 \u067E\u0648\u0681\u064A \u0685\u06D0\u0631\u06D0 \u06A9\u0648\u064A. \u062F \u062E\u067E\u0644\u0645\u0646\u0681\u064A \u0627\u062E\u062A\u0644\u0627\u0641\u0627\u062A\u0648\u060C \u062F \u0648\u0627\u06A9 \u0627\u0648 \u0645\u0627\u0644\u064A \u0627\u0645\u06A9\u0627\u0646\u0627\u062A\u0648 \u067E\u0631 \u0633\u0631 \u062F \u0633\u06CC\u0627\u0644\u06CC\u0648 \u0627\u0648 \u062F \u06AB\u0689\u06D0 \u062A\u06AB\u0644\u0627\u0631\u06D0 \u062F \u0646\u0634\u062A\u0648\u0627\u0644\u064A \u0644\u0647 \u0627\u0645\u0644\u0647\u060C \u0647\u0631\u0647 \u0689\u0644\u0647 \u067E\u0647 \u0685\u0648 \u0646\u0648\u0631\u0648 \u0628\u0631\u062E\u0648 \u0648\u06D0\u0634\u0644 \u06A9\u06D0\u0696\u064A.", a: 140.29, b: 162.49 }, { id: 14, text: "\u062F \u0645\u062E\u0627\u0644\u0641\u06CC\u0646\u0648 \u062F \u0627\u0646\u0634\u0639\u0627\u0628\u0648\u0646\u0648 \u0627\u0633\u0627\u0633\u064A \u0639\u0648\u0627\u0645\u0644 \u0685\u0647 \u062F\u064A\u061F", a: 162.81, b: 167.273 }, { id: 15, text: "\u062F \u0645\u062E\u0627\u0644\u0641\u0648 \u0689\u0644\u0648 \u062A\u0631\u0645\u0646\u0681 \u062F \u067E\u0631\u0644\u0647\u200C\u067E\u0633\u06D0 \u0627\u0646\u0634\u0639\u0627\u0628\u0648\u0646\u0648 \u062A\u0631 \u0634\u0627 \u0685\u0648 \u0645\u0647\u0645 \u0639\u0648\u0627\u0645\u0644 \u0634\u062A\u0647 \u0644\u06A9\u0647", a: 167.575, b: 174.007 }, { id: 16, text: "-  \u062F \u0645\u0634\u0631\u062A\u0627\u0628\u0647 \u0627\u0648 \u0648\u0627\u06A9 \u067E\u0631 \u0633\u0631 \u0633\u06CC\u0627\u0644\u064A.", a: 173.957, b: 176.866 }, { id: 17, text: "-  \u062F \u0645\u0627\u0644\u064A \u0627\u0645\u06A9\u0627\u0646\u0627\u062A\u0648 \u0627\u0648 \u0628\u0647\u0631\u0646\u06CC\u0648 \u0645\u0631\u0633\u062A\u0648 \u067E\u0631 \u0648\u06D0\u0634 \u0627\u062E\u062A\u0644\u0627\u0641\u0627\u062A.", a: 176.816, b: 181.432 }, { id: 18, text: "-  \u062F \u0634\u062E\u0635\u064A \u06AB\u067C\u0648 \u0627\u0648 \u0633\u06CC\u0627\u0633\u064A \u0646\u0641\u0648\u0630 \u063A\u0648\u069A\u062A\u0646\u0647.", a: 181.382, b: 185.383 }, { id: 19, text: "-  \u0644\u0647 \u0628\u0647\u0631\u0646\u06CC\u0648 \u0647\u06D0\u0648\u0627\u062F\u0648\u0646\u0648 \u0633\u0631\u0647 \u062F \u0627\u0693\u06CC\u06A9\u0648 \u0627\u0648 \u0645\u0644\u0627\u062A\u0693 \u067E\u0631 \u0633\u0631 \u0627\u062E\u062A\u0644\u0627\u0641\u0627\u062A.", a: 185.333, b: 190.304 }, { id: 20, text: "-  \u062F \u06AB\u0689\u06D0 \u062A\u06AB\u0644\u0627\u0631\u06D0 \u0627\u0648 \u0645\u062A\u0642\u0627\u0628\u0644 \u0628\u0627\u0648\u0631 \u0646\u0634\u062A\u0648\u0627\u0644\u06CC.", a: 190.254, b: 195.081 }, { id: 21, text: "\u062F \u062F\u0648\u06CC \u062A\u0631\u0645\u0646\u0681 \u062F \u062F\u063A\u0648 \u0627\u062E\u062A\u0644\u0627\u0641\u0627\u062A\u0648 \u0644\u0647 \u0627\u0645\u0644\u0647\u060C \u062F \u06CC\u0648\u06D0 \u0648\u0627\u062D\u062F\u06D0 \u062C\u0628\u0647\u06D0 \u067E\u0631 \u0681\u0627\u06CC \u0628\u06D0\u0644\u0627\u0628\u06D0\u0644 \u06A9\u0648\u0686\u0646\u064A \u062C\u0631\u06CC\u0627\u0646\u0648\u0646\u0647 \u0631\u0627\u0645\u0646\u0681\u062A\u0647 \u06A9\u06D0\u0696\u064A.", a: 195.28, b: 204.647 }, { id: 22, text: "\u062F \u0645\u062E\u0627\u0644\u0641\u06CC\u0646\u0648 \u0633\u06CC\u0627\u0633\u064A \u0641\u0639\u0627\u0644\u06CC\u062A\u0648\u0646\u0647 \u0627\u0648 \u067E\u0627\u06CC\u0644\u06D0 \u06CC\u06D0:", a: 204.775, b: 209.065 }, { id: 23, text: "\u062F \u0645\u062E\u0627\u0644\u0641\u0648 \u0689\u0644\u0648 \u0645\u0634\u0631\u0627\u0646 \u067E\u0647 \u062E\u067E\u0644\u0648 \u0627\u0639\u0644\u0627\u0645\u06CC\u0648 \u0627\u0648 \u063A\u0648\u0646\u0689\u0648 \u06A9\u06D0 \u062F \u0633\u06CC\u0627\u0633\u064A \u0628\u062F\u0644\u0648\u0646 \u0627\u0648 \u062F \u0627\u0641\u063A\u0627\u0646\u0633\u062A\u0627\u0646 \u062F \u0645\u0633\u0627\u06CC\u0644\u0648 \u062F \u062D\u0644 \u062E\u0628\u0631\u06D0 \u06A9\u0648\u064A\u061B \u062E\u0648 \u062F \u062F\u0648\u06CC \u062A\u0631\u0645\u0646\u0681 \u062F \u0645\u0634\u0631\u062A\u0627\u0628\u0647 \u0627\u0648 \u062A\u06AB\u0644\u0627\u0631\u0648 \u067E\u0631 \u0633\u0631 \u0698\u0648\u0631 \u0627\u062E\u062A\u0644\u0627\u0641\u0627\u062A \u0644\u0627 \u0647\u0645 \u062F\u0648\u0627\u0645 \u0644\u0631\u064A.", a: 209.06, b: 226.123 }, { id: 24, text: "\u062F \u0633\u06CC\u0627\u0633\u064A \u0641\u0639\u0627\u0644\u06CC\u062A\u0648\u0646\u0648 \u062F \u0639\u0645\u0644\u064A \u067E\u0627\u06CC\u0644\u0648 \u067E\u0631 \u0681\u0627\u06CC\u060C \u062F \u0646\u0648\u06CC\u0648 \u0689\u0644\u0648 \u062C\u0648\u0693\u06D0\u062F\u0644 \u0627\u0648 \u0644\u0647 \u067E\u062E\u0648\u0627\u0646\u06CC\u0648 \u062C\u0648\u0693\u069A\u062A\u0648\u0646\u0648 \u0685\u062E\u0647 \u062C\u0644\u0627 \u06A9\u06D0\u062F\u0644 \u062F \u062F\u0648\u06CC \u062F \u0641\u0639\u0627\u0644\u06CC\u062A\u0648\u0646\u0648 \u0645\u0647\u0645\u0647 \u0628\u0631\u062E\u0647 \u06AB\u0631\u0681\u06D0\u062F\u0644\u06D0 \u062F\u0647.", a: 226.25, b: 239.245 }, { id: 25, text: "\u0644\u0647 \u0628\u0644\u06D0 \u062E\u0648\u0627\u060C \u062F \u062F\u063A\u0648 \u0689\u0644\u0648 \u062F \u0641\u0639\u0627\u0644\u06CC\u062A\u0648\u0646\u0648 \u067E\u0647 \u0627\u0693\u0647 \u062F \u0628\u0647\u0631\u0646\u06CC\u0648 \u0647\u06D0\u0648\u0627\u062F\u0648\u0646\u0648 \u062F \u0645\u0644\u0627\u062A\u0693 \u0627\u0648 \u0646\u0641\u0648\u0630 \u0645\u0648\u0636\u0648\u0639 \u0647\u0645 \u062F \u0633\u06CC\u0627\u0633\u064A \u0628\u062D\u062B\u0648\u0646\u0648 \u06CC\u0648\u0647 \u0645\u0647\u0645\u0647 \u0628\u0631\u062E\u0647 \u062F\u0647.", a: 239.337, b: 251.39 }, { id: 26, text: "\u067E\u0627\u06CC\u0644\u0647:", a: 251.512, b: 252.525 }, { id: 27, text: "\u062F \u0639\u0628\u062F\u0627\u0644\u062D\u0641\u06CC\u0638 \u0645\u0646\u0635\u0648\u0631 \u0644\u0647 \u0644\u0648\u0631\u064A \u062F \u0646\u0648\u06D0 \u062C\u0628\u0647\u06D0 \u0627\u0639\u0644\u0627\u0646 \u062F \u0645\u062E\u0627\u0644\u0641\u06CC\u0646\u0648 \u067E\u0647 \u0644\u06CC\u06A9\u0648 \u06A9\u06D0 \u062F \u0627\u0646\u0634\u0639\u0627\u0628\u0648\u0646\u0648 \u062F \u062F\u0648\u0627\u0645 \u0628\u0644\u0647 \u0628\u06D0\u0644\u06AB\u0647 \u062F\u0647. \u0646\u0648\u064A \u0646\u0648\u0645\u0648\u0646\u0647\u060C \u0646\u0648\u06D0 \u062C\u0628\u0647\u06D0 \u0627\u0648 \u062A\u06A9\u0631\u0627\u0631\u064A \u0633\u06CC\u0627\u0633\u064A \u0634\u0639\u0627\u0631\u0648\u0646\u0647\u061B \u062E\u0648 \u062E\u067E\u0644\u0645\u0646\u0681\u064A \u0627\u062E\u062A\u0644\u0627\u0641\u0627\u062A\u060C \u062F \u0646\u0641\u0648\u0630 \u0633\u06CC\u0627\u0644\u06CD \u0627\u0648 \u062F \u06AB\u0689\u06D0 \u062A\u06AB\u0644\u0627\u0631\u06D0 \u0646\u0634\u062A\u0648\u0627\u0644\u06CC \u0644\u0627 \u0647\u0645 \u062F \u062F\u0648\u06CC \u062F \u0633\u06CC\u0627\u0633\u064A \u0641\u0639\u0627\u0644\u06CC\u062A\u0648\u0646\u0648 \u0627\u0633\u0627\u0633\u064A \u0633\u062A\u0648\u0646\u0632\u06D0 \u062F\u064A.", a: 252.665, b: 278.347 }] };

// web/assets/env.json
var env_default = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0.184, 0.618, 0.934, 1, 1, 1, 0.995, 0.98, 0.975, 0.99, 0.907, 0.755, 0.744, 0.852, 0.956, 1, 0.994, 0.989, 0.994, 1, 0.98, 0.91, 0.862, 0.914, 0.982, 0.992, 0.932, 0.807, 0.772, 0.89, 0.984, 0.878, 0.596, 0.479, 0.627, 0.801, 0.931, 0.926, 0.65, 0.263, 0.056, 0.012, 0, 0, 0, 0, 0, 0, 0, 0.109, 0.456, 0.835, 0.978, 0.967, 0.921, 0.834, 0.783, 0.85, 0.954, 0.997, 0.997, 0.975, 0.92, 0.844, 0.749, 0.528, 0.203, 0.023, 0.079, 0.396, 0.793, 0.935, 0.886, 0.802, 0.775, 0.857, 0.837, 0.756, 0.822, 0.867, 0.827, 0.807, 0.786, 0.724, 0.611, 0.388, 0.116, 0.017, 0.043, 0.033, 8e-3, 0, 0, 0, 0, 0, 0, 0.012, 0.052, 0.102, 0.125, 0.092, 0.102, 0.38, 0.791, 0.936, 0.806, 0.748, 0.887, 0.993, 0.983, 0.947, 0.938, 0.933, 0.76, 0.473, 0.486, 0.77, 0.902, 0.854, 0.803, 0.819, 0.881, 0.924, 0.915, 0.845, 0.739, 0.677, 0.673, 0.741, 0.873, 0.933, 0.909, 0.84, 0.822, 0.904, 0.951, 0.925, 0.876, 0.807, 0.713, 0.613, 0.411, 0.129, 0, 0, 0, 0, 0.18, 0.594, 0.886, 0.945, 0.948, 0.943, 0.919, 0.88, 0.811, 0.761, 0.777, 0.753, 0.696, 0.707, 0.769, 0.832, 0.831, 0.809, 0.813, 0.79, 0.739, 0.581, 0.275, 0.188, 0.448, 0.669, 0.735, 0.789, 0.858, 0.853, 0.641, 0.284, 0.051, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.02, 0.074, 0.136, 0.185, 0.229, 0.235, 0.144, 0.036, 0.066, 0.304, 0.658, 0.921, 0.976, 0.913, 0.863, 0.873, 0.913, 0.937, 0.951, 0.906, 0.722, 0.605, 0.739, 0.886, 0.917, 0.862, 0.734, 0.641, 0.617, 0.697, 0.815, 0.818, 0.82, 0.88, 0.929, 0.976, 1, 0.983, 0.895, 0.791, 0.806, 0.9, 0.941, 0.813, 0.628, 0.663, 0.856, 0.965, 0.979, 0.96, 0.855, 0.756, 0.819, 0.916, 0.911, 0.851, 0.715, 0.533, 0.526, 0.728, 0.913, 0.975, 0.969, 0.92, 0.767, 0.446, 0.136, 0.068, 0.088, 0.036, 3e-3, 0.016, 0.032, 0.035, 0.032, 0.037, 0.029, 9e-3, 0.124, 0.468, 0.763, 0.866, 0.948, 1, 0.998, 0.972, 0.945, 0.962, 0.958, 0.859, 0.73, 0.654, 0.717, 0.885, 0.952, 0.929, 0.928, 0.924, 0.766, 0.52, 0.547, 0.794, 0.959, 1, 1, 0.988, 0.913, 0.634, 0.358, 0.527, 0.878, 0.97, 0.916, 0.921, 0.929, 0.747, 0.532, 0.622, 0.84, 0.836, 0.636, 0.536, 0.701, 0.906, 0.931, 0.727, 0.375, 0.156, 0.118, 0.111, 0.111, 0.115, 0.119, 0.098, 0.035, 0, 0.157, 0.505, 0.787, 0.94, 0.988, 0.939, 0.796, 0.575, 0.328, 0.212, 0.463, 0.814, 0.924, 0.915, 0.866, 0.779, 0.618, 0.435, 0.514, 0.799, 0.969, 0.982, 0.846, 0.546, 0.313, 0.405, 0.696, 0.874, 0.905, 0.908, 0.901, 0.852, 0.765, 0.642, 0.403, 0.122, 3e-3, 0, 0.141, 0.517, 0.846, 0.933, 0.912, 0.901, 0.921, 0.913, 0.822, 0.754, 0.77, 0.75, 0.677, 0.574, 0.353, 0.237, 0.488, 0.766, 0.798, 0.747, 0.715, 0.705, 0.695, 0.686, 0.664, 0.555, 0.348, 0.14, 0.026, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.063, 0.335, 0.731, 0.959, 1, 1, 0.996, 0.964, 0.92, 0.931, 0.979, 1, 1, 0.96, 0.883, 0.886, 0.963, 1, 0.981, 0.889, 0.768, 0.672, 0.689, 0.863, 0.862, 0.605, 0.416, 0.516, 0.811, 0.959, 0.942, 0.928, 0.936, 0.912, 0.826, 0.784, 0.822, 0.816, 0.821, 0.928, 0.999, 0.995, 0.94, 0.877, 0.913, 0.982, 0.992, 0.929, 0.851, 0.782, 0.746, 0.846, 0.938, 0.929, 0.92, 0.892, 0.746, 0.489, 0.445, 0.673, 0.774, 0.744, 0.756, 0.818, 0.928, 0.982, 0.911, 0.683, 0.5, 0.604, 0.803, 0.922, 0.951, 0.933, 0.941, 0.95, 0.954, 0.957, 0.947, 0.939, 0.929, 0.915, 0.901, 0.819, 0.538, 0.324, 0.399, 0.566, 0.78, 0.898, 0.84, 0.775, 0.789, 0.867, 0.889, 0.776, 0.655, 0.683, 0.818, 0.925, 0.913, 0.73, 0.41, 0.337, 0.655, 0.9, 0.932, 0.859, 0.555, 0.245, 0.351, 0.578, 0.571, 0.488, 0.551, 0.773, 0.869, 0.803, 0.759, 0.771, 0.824, 0.859, 0.856, 0.846, 0.831, 0.748, 0.6, 0.449, 0.254, 0.218, 0.525, 0.796, 0.721, 0.469, 0.433, 0.645, 0.738, 0.706, 0.772, 0.908, 0.959, 0.935, 0.936, 0.956, 0.943, 0.729, 0.334, 0.115, 0.108, 0.111, 0.105, 0.117, 0.136, 0.159, 0.188, 0.201, 0.19, 0.182, 0.211, 0.214, 0.125, 0.159, 0.497, 0.856, 0.931, 0.801, 0.766, 0.909, 1, 0.926, 0.749, 0.711, 0.874, 0.908, 0.709, 0.643, 0.857, 0.992, 0.935, 0.851, 0.845, 0.9, 0.923, 0.919, 0.912, 0.889, 0.828, 0.703, 0.608, 0.581, 0.615, 0.772, 0.91, 0.924, 0.879, 0.851, 0.879, 0.931, 0.979, 0.991, 0.982, 0.991, 1, 0.965, 0.874, 0.828, 0.844, 0.764, 0.645, 0.702, 0.844, 0.838, 0.67, 0.585, 0.722, 0.893, 0.959, 0.915, 0.8, 0.724, 0.759, 0.819, 0.712, 0.514, 0.562, 0.833, 0.974, 0.87, 0.546, 0.215, 0.133, 0.169, 0.183, 0.19, 0.181, 0.159, 0.151, 0.127, 0.059, 9e-3, 0.081, 0.391, 0.79, 0.971, 0.969, 0.929, 0.89, 0.891, 0.934, 0.975, 0.97, 0.947, 0.937, 0.885, 0.654, 0.362, 0.305, 0.473, 0.715, 0.805, 0.685, 0.658, 0.819, 0.927, 0.923, 0.899, 0.853, 0.834, 0.883, 0.893, 0.834, 0.763, 0.633, 0.492, 0.589, 0.867, 1, 0.982, 0.91, 0.79, 0.778, 0.914, 0.999, 0.997, 0.968, 0.907, 0.849, 0.809, 0.673, 0.389, 0.233, 0.4, 0.707, 0.89, 0.891, 0.817, 0.772, 0.813, 0.892, 0.805, 0.535, 0.501, 0.764, 0.896, 0.826, 0.715, 0.553, 0.487, 0.681, 0.863, 0.853, 0.785, 0.755, 0.797, 0.863, 0.844, 0.779, 0.788, 0.845, 0.878, 0.795, 0.548, 0.429, 0.651, 0.893, 0.973, 0.99, 0.905, 0.594, 0.222, 0.08, 0.088, 0.095, 0.096, 0.092, 0.083, 0.068, 0.071, 0.082, 0.059, 0.018, 0, 0, 0.107, 0.463, 0.851, 0.989, 0.964, 0.895, 0.805, 0.747, 0.752, 0.807, 0.878, 0.936, 0.964, 0.969, 0.958, 0.918, 0.849, 0.85, 0.926, 0.968, 0.961, 0.914, 0.841, 0.792, 0.789, 0.838, 0.913, 0.939, 0.893, 0.851, 0.859, 0.831, 0.73, 0.667, 0.719, 0.812, 0.766, 0.582, 0.573, 0.787, 0.93, 0.95, 0.946, 0.925, 0.897, 0.878, 0.794, 0.54, 0.238, 0.092, 0.059, 0.05, 0.057, 0.072, 0.094, 0.114, 0.094, 0.039, 5e-3, 0.047, 0.317, 0.688, 0.778, 0.772, 0.906, 0.981, 0.976, 0.967, 0.909, 0.844, 0.85, 0.886, 0.901, 0.873, 0.827, 0.82, 0.811, 0.749, 0.653, 0.677, 0.855, 0.97, 0.977, 0.952, 0.91, 0.849, 0.766, 0.679, 0.599, 0.412, 0.132, 0, 0, 0.096, 0.42, 0.791, 0.937, 0.922, 0.889, 0.875, 0.853, 0.787, 0.705, 0.635, 0.542, 0.337, 0.241, 0.48, 0.747, 0.819, 0.782, 0.721, 0.675, 0.639, 0.555, 0.521, 0.657, 0.779, 0.798, 0.72, 0.482, 0.191, 0.03, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1e-3, 0.031, 0.096, 0.144, 0.168, 0.18, 0.131, 0.041, 0.212, 0.669, 0.951, 0.994, 0.985, 0.945, 0.881, 0.697, 0.481, 0.542, 0.754, 0.866, 0.928, 0.958, 0.94, 0.913, 0.875, 0.642, 0.242, 0.041, 0.059, 0.09, 0.113, 0.138, 0.143, 0.111, 0.057, 0.014, 0.215, 0.669, 0.932, 0.969, 0.99, 0.993, 0.891, 0.647, 0.539, 0.724, 0.912, 0.963, 0.935, 0.842, 0.78, 0.813, 0.876, 0.92, 0.877, 0.695, 0.524, 0.544, 0.735, 0.91, 0.832, 0.648, 0.625, 0.691, 0.813, 0.917, 0.938, 0.945, 0.897, 0.845, 0.898, 0.938, 0.885, 0.845, 0.845, 0.829, 0.809, 0.82, 0.854, 0.892, 0.933, 0.979, 0.978, 0.936, 0.92, 0.931, 0.909, 0.658, 0.257, 0.083, 0.082, 0.068, 0.065, 0.073, 0.092, 0.122, 0.101, 0.033, 0.178, 0.568, 0.794, 0.826, 0.899, 0.978, 1, 1, 1, 0.968, 0.908, 0.859, 0.866, 0.947, 0.983, 0.951, 0.95, 0.979, 0.997, 1, 1, 0.984, 0.928, 0.782, 0.539, 0.296, 0.225, 0.472, 0.789, 0.885, 0.871, 0.861, 0.835, 0.711, 0.497, 0.5, 0.775, 0.965, 0.947, 0.714, 0.403, 0.444, 0.736, 0.817, 0.57, 0.27, 0.382, 0.771, 0.937, 0.912, 0.835, 0.776, 0.827, 0.871, 0.829, 0.816, 0.881, 0.922, 0.907, 0.897, 0.861, 0.716, 0.557, 0.581, 0.764, 0.908, 0.889, 0.838, 0.883, 0.882, 0.839, 0.884, 0.945, 0.94, 0.834, 0.544, 0.225, 0.116, 0.131, 0.146, 0.16, 0.174, 0.203, 0.18, 0.078, 0.024, 0.185, 0.565, 0.877, 0.969, 0.974, 0.966, 0.925, 0.856, 0.746, 0.695, 0.809, 0.854, 0.692, 0.608, 0.74, 0.879, 0.905, 0.741, 0.422, 0.388, 0.713, 0.909, 0.886, 0.895, 0.939, 0.8, 0.555, 0.556, 0.754, 0.85, 0.676, 0.441, 0.535, 0.818, 0.95, 0.859, 0.532, 0.187, 0.066, 0.066, 0.076, 0.102, 0.116, 0.079, 0.022, 0, 0.189, 0.556, 0.725, 0.773, 0.882, 0.933, 0.944, 0.944, 0.906, 0.86, 0.827, 0.765, 0.67, 0.705, 0.879, 0.957, 0.942, 0.935, 0.909, 0.87, 0.83, 0.765, 0.744, 0.784, 0.772, 0.768, 0.815, 0.825, 0.817, 0.831, 0.84, 0.834, 0.785, 0.594, 0.283, 0.059, 0, 0, 0, 0, 0, 0, 0.099, 0.313, 0.455, 0.504, 0.472, 0.282, 0.172, 0.359, 0.631, 0.791, 0.834, 0.8, 0.763, 0.748, 0.725, 0.686, 0.6, 0.56, 0.652, 0.71, 0.679, 0.616, 0.417, 0.13, 0.136, 0.424, 0.631, 0.705, 0.654, 0.503, 0.491, 0.681, 0.832, 0.858, 0.774, 0.489, 0.141, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1e-3, 0.222, 0.647, 0.811, 0.759, 0.819, 0.945, 0.997, 0.977, 0.944, 0.884, 0.794, 0.789, 0.898, 0.955, 0.889, 0.729, 0.524, 0.477, 0.687, 0.901, 0.948, 0.869, 0.666, 0.57, 0.751, 0.848, 0.744, 0.696, 0.75, 0.848, 0.916, 0.941, 0.977, 0.997, 0.981, 0.928, 0.799, 0.511, 0.167, 0.01, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.03, 0.28, 0.719, 0.958, 0.962, 0.937, 0.908, 0.849, 0.787, 0.782, 0.804, 0.78, 0.673, 0.537, 0.402, 0.208, 0.045, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.014, 0.064, 0.125, 0.174, 0.157, 0.06, 1e-3, 0.225, 0.668, 0.833, 0.813, 0.922, 1, 0.993, 0.95, 0.879, 0.868, 0.933, 0.987, 0.973, 0.874, 0.816, 0.902, 0.907, 0.692, 0.605, 0.814, 0.981, 0.967, 0.846, 0.749, 0.827, 0.957, 0.987, 0.949, 0.91, 0.892, 0.84, 0.708, 0.601, 0.563, 0.644, 0.869, 0.999, 1, 1, 1, 0.995, 0.99, 0.983, 0.905, 0.77, 0.726, 0.789, 0.862, 0.926, 0.955, 0.875, 0.77, 0.752, 0.775, 0.831, 0.85, 0.733, 0.591, 0.517, 0.585, 0.757, 0.686, 0.347, 0.188, 0.457, 0.818, 0.91, 0.86, 0.84, 0.846, 0.865, 0.89, 0.898, 0.86, 0.78, 0.773, 0.869, 0.868, 0.713, 0.545, 0.353, 0.318, 0.608, 0.85, 0.874, 0.862, 0.847, 0.807, 0.64, 0.398, 0.473, 0.813, 0.989, 0.978, 0.788, 0.396, 0.167, 0.226, 0.212, 0.082, 0.056, 0.108, 0.152, 0.176, 0.18, 0.182, 0.178, 0.161, 0.152, 0.175, 0.172, 0.091, 0.039, 0.274, 0.732, 0.98, 0.992, 0.973, 0.97, 0.989, 0.997, 0.955, 0.84, 0.739, 0.773, 0.895, 0.928, 0.878, 0.903, 0.965, 0.97, 0.937, 0.89, 0.855, 0.834, 0.815, 0.844, 0.857, 0.728, 0.489, 0.426, 0.662, 0.842, 0.827, 0.789, 0.819, 0.839, 0.668, 0.539, 0.725, 0.916, 0.923, 0.888, 0.853, 0.84, 0.841, 0.825, 0.814, 0.794, 0.724, 0.668, 0.735, 0.867, 0.929, 0.928, 0.899, 0.794, 0.722, 0.795, 0.873, 0.877, 0.864, 0.862, 0.829, 0.677, 0.464, 0.472, 0.662, 0.729, 0.708, 0.675, 0.614, 0.555, 0.565, 0.658, 0.708, 0.696, 0.705, 0.767, 0.835, 0.757, 0.44, 0.113, 0, 0, 0, 0, 0, 0, 0, 0, 0.018, 0.068, 0.137, 0.182, 0.136, 0.041, 0.193, 0.603, 0.878, 0.968, 0.978, 0.914, 0.772, 0.587, 0.502, 0.628, 0.877, 0.94, 0.681, 0.337, 0.182, 0.154, 0.122, 0.11, 0.113, 0.083, 0.026, 0, 0.219, 0.65, 0.894, 0.936, 0.9, 0.878, 0.945, 0.966, 0.941, 0.927, 0.923, 0.95, 0.948, 0.916, 0.923, 0.944, 0.95, 0.95, 0.939, 0.921, 0.931, 0.963, 0.974, 0.97, 0.951, 0.92, 0.93, 0.954, 0.784, 0.523, 0.531, 0.745, 0.925, 0.953, 0.773, 0.445, 0.197, 0.148, 0.173, 0.194, 0.214, 0.208, 0.135, 0.038, 0.105, 0.45, 0.836, 0.989, 0.997, 0.999, 0.998, 0.987, 0.937, 0.86, 0.81, 0.752, 0.688, 0.76, 0.912, 0.942, 0.845, 0.738, 0.648, 0.655, 0.761, 0.652, 0.515, 0.715, 0.93, 0.897, 0.764, 0.73, 0.814, 0.913, 0.975, 0.998, 0.993, 0.948, 0.896, 0.892, 0.887, 0.868, 0.862, 0.853, 0.829, 0.799, 0.79, 0.767, 0.7, 0.683, 0.777, 0.895, 0.949, 0.933, 0.885, 0.878, 0.908, 0.924, 0.912, 0.845, 0.646, 0.32, 0.076, 0.012, 6e-3, 2e-3, 0.019, 0.052, 0.089, 0.133, 0.139, 0.068, 9e-3, 0.163, 0.544, 0.786, 0.776, 0.754, 0.816, 0.889, 0.897, 0.844, 0.791, 0.768, 0.747, 0.752, 0.836, 0.938, 0.962, 0.769, 0.477, 0.452, 0.662, 0.837, 0.884, 0.862, 0.82, 0.791, 0.824, 0.893, 0.934, 0.934, 0.93, 0.913, 0.859, 0.791, 0.798, 0.899, 0.982, 1, 0.993, 0.972, 0.939, 0.913, 0.891, 0.862, 0.834, 0.801, 0.768, 0.745, 0.713, 0.73, 0.834, 0.924, 0.967, 0.965, 0.932, 0.894, 0.863, 0.842, 0.806, 0.764, 0.723, 0.669, 0.613, 0.507, 0.286, 0.073, 0, 0, 0, 0, 0.118, 0.467, 0.801, 0.871, 0.818, 0.825, 0.846, 0.762, 0.638, 0.568, 0.455, 0.307, 0.35, 0.586, 0.715, 0.618, 0.461, 0.485, 0.691, 0.829, 0.797, 0.563, 0.224, 0.032, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.035, 0.113, 0.168, 0.189, 0.193, 0.137, 0.209, 0.582, 0.914, 0.99, 0.962, 0.929, 0.909, 0.704, 0.426, 0.535, 0.84, 0.971, 0.965, 0.917, 0.847, 0.819, 0.903, 0.965, 0.794, 0.539, 0.383, 0.274, 0.456, 0.813, 0.868, 0.603, 0.335, 0.254, 0.247, 0.229, 0.219, 0.208, 0.176, 0.105, 0.03, 0.214, 0.651, 0.866, 0.876, 0.941, 0.993, 0.999, 0.961, 0.917, 0.933, 0.918, 0.862, 0.816, 0.815, 0.868, 0.848, 0.841, 0.941, 1, 1, 0.995, 0.967, 0.935, 0.938, 0.963, 0.978, 0.966, 0.923, 0.893, 0.88, 0.863, 0.874, 0.917, 0.952, 0.917, 0.671, 0.377, 0.456, 0.756, 0.893, 0.91, 0.9, 0.864, 0.858, 0.887, 0.85, 0.712, 0.596, 0.635, 0.814, 0.962, 0.99, 0.969, 0.97, 0.989, 0.99, 0.974, 0.961, 0.924, 0.891, 0.921, 0.947, 0.94, 0.919, 0.829, 0.727, 0.733, 0.833, 0.921, 0.945, 0.958, 0.923, 0.678, 0.339, 0.2, 0.178, 0.136, 0.121, 0.122, 0.12, 0.105, 0.076, 0.048, 0.024, 6e-3, 0, 0.227, 0.667, 0.861, 0.879, 0.958, 0.991, 0.915, 0.803, 0.804, 0.883, 0.914, 0.908, 0.844, 0.742, 0.733, 0.814, 0.875, 0.891, 0.812, 0.619, 0.522, 0.605, 0.75, 0.893, 0.92, 0.851, 0.799, 0.8, 0.88, 0.966, 0.978, 0.943, 0.882, 0.848, 0.87, 0.76, 0.493, 0.474, 0.753, 0.901, 0.782, 0.596, 0.486, 0.542, 0.74, 0.846, 0.853, 0.843, 0.771, 0.735, 0.793, 0.814, 0.742, 0.707, 0.805, 0.921, 0.959, 0.962, 0.908, 0.675, 0.335, 0.146, 0.113, 0.108, 0.117, 0.129, 0.124, 0.114, 0.112, 0.088, 0.031, 0.072, 0.369, 0.761, 0.951, 0.964, 0.933, 0.909, 0.914, 0.934, 0.88, 0.61, 0.454, 0.709, 0.944, 0.87, 0.579, 0.366, 0.528, 0.82, 0.897, 0.862, 0.915, 0.959, 0.944, 0.882, 0.765, 0.684, 0.676, 0.76, 0.864, 0.915, 0.944, 0.885, 0.787, 0.82, 0.904, 0.918, 0.9, 0.899, 0.929, 0.869, 0.616, 0.479, 0.679, 0.846, 0.673, 0.557, 0.799, 0.992, 1, 0.996, 0.99, 0.992, 0.991, 0.915, 0.657, 0.341, 0.194, 0.148, 0.118, 0.117, 0.12, 0.144, 0.147, 0.08, 0.016, 0.129, 0.476, 0.768, 0.785, 0.751, 0.857, 0.952, 0.901, 0.771, 0.694, 0.733, 0.857, 0.966, 1, 0.987, 0.948, 0.92, 0.914, 0.887, 0.856, 0.87, 0.91, 0.933, 0.939, 0.926, 0.908, 0.909, 0.875, 0.722, 0.518, 0.327, 0.18, 0.331, 0.691, 0.854, 0.841, 0.827, 0.808, 0.729, 0.503, 0.281, 0.357, 0.649, 0.905, 0.995, 0.96, 0.768, 0.387, 0.276, 0.593, 0.793, 0.739, 0.744, 0.862, 0.908, 0.858, 0.796, 0.7, 0.535, 0.46, 0.634, 0.851, 0.923, 0.788, 0.496, 0.423, 0.662, 0.831, 0.808, 0.763, 0.739, 0.743, 0.791, 0.849, 0.882, 0.889, 0.858, 0.751, 0.662, 0.58, 0.346, 0.088, 5e-3, 0.018, 0.034, 0.04, 0.022, 4e-3, 0, 0, 1e-3, 2e-3, 1e-3, 0.14, 0.489, 0.747, 0.809, 0.887, 0.97, 0.974, 0.947, 0.928, 0.9, 0.887, 0.914, 0.918, 0.875, 0.87, 0.894, 0.893, 0.89, 0.866, 0.827, 0.831, 0.881, 0.94, 0.953, 0.914, 0.889, 0.9, 0.871, 0.765, 0.661, 0.67, 0.789, 0.856, 0.654, 0.312, 0.303, 0.616, 0.822, 0.878, 0.927, 0.939, 0.915, 0.904, 0.869, 0.81, 0.791, 0.799, 0.801, 0.788, 0.722, 0.668, 0.74, 0.85, 0.89, 0.886, 0.864, 0.826, 0.77, 0.713, 0.677, 0.651, 0.604, 0.501, 0.3, 0.085, 0, 0, 0, 0.059, 0.272, 0.583, 0.806, 0.859, 0.836, 0.82, 0.798, 0.741, 0.681, 0.684, 0.723, 0.702, 0.63, 0.581, 0.561, 0.518, 0.439, 0.42, 0.531, 0.672, 0.659, 0.544, 0.551, 0.678, 0.748, 0.676, 0.592, 0.631, 0.737, 0.832, 0.887, 0.819, 0.587, 0.286, 0.069, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.02, 0.078, 0.142, 0.176, 0.184, 0.139, 0.047, 0.044, 0.268, 0.601, 0.822, 0.931, 0.952, 0.894, 0.805, 0.705, 0.648, 0.685, 0.656, 0.448, 0.367, 0.596, 0.858, 0.961, 0.95, 0.904, 0.898, 0.922, 0.922, 0.903, 0.891, 0.897, 0.905, 0.888, 0.881, 0.87, 0.751, 0.639, 0.624, 0.661, 0.816, 0.869, 0.61, 0.28, 0.15, 0.153, 0.153, 0.151, 0.136, 0.107, 0.075, 0.061, 0.106, 0.152, 0.104, 0.026, 0.228, 0.704, 0.974, 0.993, 0.973, 0.943, 0.93, 0.944, 0.959, 0.956, 0.963, 0.93, 0.829, 0.714, 0.667, 0.787, 0.913, 0.928, 0.923, 0.866, 0.784, 0.811, 0.909, 0.94, 0.915, 0.872, 0.849, 0.878, 0.796, 0.536, 0.316, 0.393, 0.718, 0.942, 0.972, 0.948, 0.932, 0.836, 0.65, 0.562, 0.668, 0.858, 0.935, 0.914, 0.907, 0.862, 0.723, 0.65, 0.752, 0.787, 0.682, 0.692, 0.844, 0.925, 0.914, 0.896, 0.863, 0.845, 0.856, 0.783, 0.646, 0.531, 0.411, 0.496, 0.802, 0.955, 0.85, 0.559, 0.259, 0.145, 0.123, 0.103, 0.087, 0.068, 0.054, 0.04, 0.033, 0.029, 0.012, 0, 0.214, 0.638, 0.827, 0.845, 0.942, 0.991, 0.922, 0.798, 0.767, 0.853, 0.918, 0.941, 0.94, 0.866, 0.789, 0.812, 0.865, 0.884, 0.88, 0.788, 0.642, 0.592, 0.623, 0.738, 0.896, 0.911, 0.839, 0.863, 0.921, 0.915, 0.905, 0.901, 0.878, 0.859, 0.838, 0.814, 0.833, 0.882, 0.899, 0.896, 0.886, 0.874, 0.872, 0.852, 0.78, 0.558, 0.255, 0.296, 0.668, 0.884, 0.874, 0.841, 0.809, 0.792, 0.856, 0.93, 0.954, 0.936, 0.812, 0.489, 0.145, 0.02, 0.01, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.104, 0.425, 0.766, 0.891, 0.893, 0.902, 0.881, 0.828, 0.792, 0.732, 0.638, 0.604, 0.569, 0.448, 0.375, 0.554, 0.862, 0.992, 0.949, 0.85, 0.769, 0.755, 0.712, 0.628, 0.594, 0.576, 0.618, 0.747, 0.773, 0.712, 0.697, 0.671, 0.556, 0.383, 0.201, 0.055, 0, 0, 0, 0, 0, 0, 0.161, 0.551, 0.839, 0.869, 0.799, 0.683, 0.527, 0.414, 0.488, 0.735, 0.833, 0.786, 0.843, 0.873, 0.759, 0.63, 0.598, 0.601, 0.581, 0.575, 0.581, 0.622, 0.713, 0.808, 0.836, 0.725, 0.437, 0.123, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 4e-3, 0.029, 0.082, 0.128, 0.152, 0.177, 0.176, 0.126, 0.091, 0.268, 0.65, 0.861, 0.869, 0.847, 0.805, 0.75, 0.712, 0.778, 0.914, 0.934, 0.807, 0.695, 0.721, 0.805, 0.726, 0.478, 0.467, 0.754, 0.895, 0.836, 0.788, 0.798, 0.821, 0.826, 0.812, 0.754, 0.643, 0.553, 0.592, 0.737, 0.885, 0.916, 0.803, 0.703, 0.681, 0.715, 0.822, 0.9, 0.923, 0.927, 0.784, 0.482, 0.249, 0.156, 0.106, 0.092, 0.109, 0.12, 0.117, 0.111, 0.095, 0.076, 0.063, 0.035, 7e-3, 0.105, 0.46, 0.855, 0.982, 0.939, 0.905, 0.902, 0.929, 0.969, 0.994, 0.977, 0.92, 0.904, 0.95, 0.977, 0.971, 0.951, 0.925, 0.927, 0.934, 0.899, 0.833, 0.781, 0.795, 0.796, 0.781, 0.843, 0.873, 0.839, 0.855, 0.887, 0.842, 0.783, 0.815, 0.892, 0.922, 0.829, 0.578, 0.486, 0.745, 0.925, 0.753, 0.493, 0.439, 0.571, 0.773, 0.907, 0.881, 0.712, 0.509, 0.546, 0.799, 0.927, 0.921, 0.931, 0.904, 0.828, 0.764, 0.729, 0.731, 0.704, 0.659, 0.748, 0.871, 0.89, 0.822, 0.608, 0.393, 0.49, 0.758, 0.872, 0.856, 0.821, 0.76, 0.698, 0.575, 0.397, 0.456, 0.714, 0.824, 0.765, 0.758, 0.865, 0.951, 0.961, 0.883, 0.607, 0.228, 0.027, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.019, 0.048, 0.037, 9e-3, 0, 0.2, 0.64, 0.909, 0.933, 0.936, 0.947, 0.946, 0.936, 0.885, 0.848, 0.912, 0.973, 0.958, 0.928, 0.931, 0.96, 0.974, 0.957, 0.91, 0.857, 0.832, 0.834, 0.834, 0.825, 0.78, 0.711, 0.714, 0.776, 0.817, 0.809, 0.699, 0.625, 0.737, 0.826, 0.816, 0.849, 0.906, 0.904, 0.88, 0.884, 0.903, 0.923, 0.923, 0.896, 0.856, 0.725, 0.426, 0.15, 0.071, 0.084, 0.085, 0.076, 0.069, 0.062, 0.085, 0.099, 0.042, 0.106, 0.443, 0.802, 0.93, 0.905, 0.857, 0.813, 0.787, 0.726, 0.674, 0.726, 0.811, 0.852, 0.83, 0.786, 0.745, 0.74, 0.837, 0.951, 0.994, 0.981, 0.944, 0.935, 0.925, 0.86, 0.82, 0.845, 0.869, 0.857, 0.785, 0.537, 0.308, 0.39, 0.533, 0.604, 0.739, 0.86, 0.88, 0.851, 0.836, 0.804, 0.705, 0.639, 0.706, 0.787, 0.802, 0.796, 0.763, 0.761, 0.863, 0.959, 0.987, 0.964, 0.88, 0.802, 0.828, 0.899, 0.901, 0.814, 0.555, 0.284, 0.395, 0.73, 0.863, 0.81, 0.742, 0.603, 0.331, 0.172, 0.386, 0.707, 0.79, 0.773, 0.818, 0.884, 0.924, 0.931, 0.899, 0.795, 0.696, 0.703, 0.71, 0.706, 0.751, 0.767, 0.75, 0.779, 0.881, 0.948, 0.929, 0.878, 0.768, 0.502, 0.168, 0.011, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.138, 0.483, 0.747, 0.774, 0.713, 0.71, 0.804, 0.917, 0.956, 0.903, 0.809, 0.754, 0.729, 0.695, 0.658, 0.614, 0.564, 0.451, 0.233, 0.052, 0, 0, 9e-3, 0.017, 0.169, 0.505, 0.695, 0.697, 0.645, 0.418, 0.213, 0.361, 0.581, 0.556, 0.525, 0.669, 0.755, 0.728, 0.739, 0.744, 0.673, 0.595, 0.596, 0.672, 0.765, 0.835, 0.866, 0.789, 0.49, 0.136, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.063, 0.178, 0.217, 0.217, 0.234, 0.221, 0.2, 0.165, 0.086, 0.176, 0.526, 0.794, 0.884, 0.912, 0.881, 0.824, 0.71, 0.564, 0.623, 0.862, 0.955, 0.84, 0.67, 0.639, 0.73, 0.588, 0.324, 0.448, 0.783, 0.896, 0.853, 0.827, 0.837, 0.855, 0.861, 0.837, 0.767, 0.675, 0.614, 0.578, 0.627, 0.803, 0.893, 0.882, 0.867, 0.689, 0.351, 0.113, 0.048, 0.033, 0.016, 0.014, 0.031, 0.047, 0.038, 0.013, 0, 0.066, 0.366, 0.754, 0.819, 0.617, 0.45, 0.51, 0.774, 0.922, 0.897, 0.856, 0.826, 0.833, 0.885, 0.936, 0.965, 0.955, 0.88, 0.806, 0.804, 0.735, 0.669, 0.788, 0.856, 0.775, 0.682, 0.652, 0.697, 0.753, 0.837, 0.928, 0.947, 0.902, 0.823, 0.721, 0.617, 0.504, 0.307, 0.087, 0, 0, 0.106, 0.403, 0.721, 0.827, 0.787, 0.793, 0.786, 0.705, 0.652, 0.678, 0.69, 0.564, 0.376, 0.343, 0.486, 0.642, 0.699, 0.66, 0.488, 0.209, 0.034, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.025, 0.101, 0.189, 0.249, 0.284, 0.302, 0.308, 0.225, 0.123, 0.346, 0.768, 0.917, 0.881, 0.91, 0.963, 0.953, 0.902, 0.907, 0.941, 0.807, 0.527, 0.53, 0.828, 0.961, 0.916, 0.909, 0.952, 0.985, 0.976, 0.95, 0.87, 0.695, 0.569, 0.651, 0.853, 0.961, 0.962, 0.903, 0.63, 0.255, 0.106, 0.097, 0.079, 0.089, 0.115, 0.131, 0.156, 0.158, 0.087, 0.017, 0.226, 0.663, 0.894, 0.953, 0.985, 0.957, 0.933, 0.944, 0.964, 0.964, 0.896, 0.811, 0.856, 0.902, 0.852, 0.884, 0.962, 0.953, 0.909, 0.893, 0.899, 0.861, 0.769, 0.702, 0.665, 0.718, 0.845, 0.835, 0.753, 0.783, 0.866, 0.925, 0.975, 1, 0.975, 0.91, 0.847, 0.822, 0.814, 0.759, 0.686, 0.675, 0.718, 0.81, 0.9, 0.918, 0.894, 0.872, 0.86, 0.831, 0.772, 0.734, 0.718, 0.719, 0.803, 0.927, 0.963, 0.934, 0.916, 0.894, 0.879, 0.894, 0.923, 0.927, 0.779, 0.47, 0.256, 0.217, 0.195, 0.171, 0.177, 0.187, 0.194, 0.195, 0.201, 0.21, 0.152, 0.046, 0.18, 0.608, 0.921, 0.965, 0.917, 0.874, 0.868, 0.88, 0.906, 0.965, 0.995, 0.971, 0.925, 0.879, 0.856, 0.84, 0.862, 0.943, 0.985, 0.965, 0.961, 0.98, 0.971, 0.94, 0.896, 0.833, 0.833, 0.907, 0.933, 0.903, 0.898, 0.888, 0.678, 0.332, 0.37, 0.77, 0.986, 0.985, 0.954, 0.94, 0.969, 0.969, 0.867, 0.78, 0.81, 0.835, 0.829, 0.846, 0.834, 0.742, 0.597, 0.502, 0.579, 0.786, 0.865, 0.799, 0.749, 0.726, 0.769, 0.848, 0.826, 0.744, 0.692, 0.684, 0.707, 0.758, 0.846, 0.852, 0.58, 0.321, 0.342, 0.252, 0.077, 0.07, 0.098, 0.107, 0.11, 0.101, 0.106, 0.099, 0.047, 7e-3, 0.192, 0.588, 0.805, 0.864, 0.955, 0.989, 0.962, 0.899, 0.724, 0.51, 0.564, 0.831, 0.947, 0.906, 0.84, 0.807, 0.804, 0.781, 0.739, 0.749, 0.864, 0.954, 0.911, 0.839, 0.859, 0.88, 0.826, 0.751, 0.625, 0.494, 0.516, 0.684, 0.812, 0.825, 0.802, 0.766, 0.689, 0.461, 0.143, 0.038, 0.268, 0.65, 0.86, 0.861, 0.814, 0.756, 0.706, 0.734, 0.818, 0.802, 0.674, 0.651, 0.749, 0.651, 0.398, 0.359, 0.552, 0.737, 0.733, 0.644, 0.647, 0.679, 0.643, 0.629, 0.713, 0.786, 0.791, 0.669, 0.366, 0.089, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.167, 0.554, 0.838, 0.908, 0.893, 0.855, 0.84, 0.858, 0.894, 0.939, 0.982, 0.987, 0.966, 0.955, 0.936, 0.909, 0.834, 0.566, 0.213, 0.059, 0.054, 0.058, 0.059, 0.075, 0.093, 0.093, 0.102, 0.111, 0.073, 0.019, 0.187, 0.582, 0.847, 0.929, 0.938, 0.92, 0.908, 0.81, 0.61, 0.489, 0.614, 0.858, 0.957, 0.935, 0.928, 0.941, 0.944, 0.907, 0.842, 0.822, 0.856, 0.903, 0.935, 0.88, 0.755, 0.729, 0.818, 0.902, 0.944, 0.967, 0.98, 0.934, 0.833, 0.826, 0.913, 0.943, 0.91, 0.888, 0.885, 0.858, 0.81, 0.779, 0.783, 0.827, 0.895, 0.922, 0.888, 0.832, 0.636, 0.367, 0.427, 0.734, 0.842, 0.811, 0.815, 0.699, 0.508, 0.326, 0.263, 0.547, 0.856, 0.884, 0.842, 0.871, 0.915, 0.939, 0.944, 0.923, 0.87, 0.659, 0.332, 0.175, 0.177, 0.18, 0.166, 0.156, 0.153, 0.16, 0.211, 0.204, 0.086, 0.092, 0.368, 0.724, 0.923, 0.962, 0.964, 0.974, 0.982, 0.927, 0.823, 0.77, 0.733, 0.729, 0.849, 0.961, 0.943, 0.8, 0.662, 0.647, 0.609, 0.633, 0.828, 0.901, 0.881, 0.937, 0.939, 0.876, 0.848, 0.833, 0.773, 0.742, 0.822, 0.909, 0.93, 0.918, 0.874, 0.821, 0.77, 0.716, 0.668, 0.617, 0.534, 0.342, 0.102, 0, 0, 0.071, 0.24, 0.375, 0.441, 0.59, 0.8, 0.87, 0.844, 0.839, 0.839, 0.799, 0.707, 0.633, 0.592, 0.527, 0.524, 0.671, 0.798, 0.805, 0.765, 0.727, 0.694, 0.661, 0.642, 0.651, 0.688, 0.755, 0.826, 0.791, 0.512, 0.149, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.173, 0.551, 0.768, 0.828, 0.932, 0.968, 0.92, 0.855, 0.814, 0.863, 0.896, 0.829, 0.803, 0.862, 0.9, 0.876, 0.84, 0.818, 0.761, 0.541, 0.315, 0.331, 0.525, 0.772, 0.822, 0.765, 0.871, 0.98, 0.997, 0.978, 0.87, 0.58, 0.219, 0.03, 0, 0, 0, 9e-3, 0.019, 0.01, 8e-3, 0.018, 0.012, 2e-3, 0, 0.219, 0.689, 0.969, 0.993, 0.987, 0.993, 0.96, 0.863, 0.843, 0.897, 0.824, 0.706, 0.745, 0.848, 0.813, 0.578, 0.489, 0.756, 0.953, 0.809, 0.559, 0.474, 0.583, 0.791, 0.881, 0.842, 0.856, 0.888, 0.889, 0.883, 0.87, 0.853, 0.837, 0.769, 0.694, 0.754, 0.872, 0.891, 0.863, 0.878, 0.9, 0.817, 0.612, 0.366, 0.219, 0.379, 0.707, 0.847, 0.828, 0.801, 0.77, 0.658, 0.464, 0.494, 0.794, 0.972, 0.945, 0.745, 0.442, 0.432, 0.726, 0.899, 0.796, 0.489, 0.189, 0.08, 0.078, 0.09, 0.09, 0.069, 0.054, 0.05, 0.039, 0.014, 0.056, 0.327, 0.704, 0.888, 0.917, 0.9, 0.845, 0.795, 0.762, 0.695, 0.684, 0.842, 0.972, 0.969, 0.942, 0.93, 0.848, 0.67, 0.5, 0.308, 0.184, 0.358, 0.671, 0.845, 0.846, 0.799, 0.763, 0.766, 0.854, 0.924, 0.93, 0.903, 0.844, 0.758, 0.664, 0.571, 0.38, 0.124, 5e-3, 0, 0, 0, 0, 0, 0.104, 0.413, 0.716, 0.781, 0.67, 0.637, 0.784, 0.864, 0.788, 0.691, 0.62, 0.55, 0.442, 0.395, 0.524, 0.655, 0.596, 0.505, 0.596, 0.737, 0.756, 0.66, 0.42, 0.129, 3e-3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.196, 0.628, 0.904, 0.947, 0.963, 0.982, 0.935, 0.871, 0.903, 0.928, 0.824, 0.691, 0.713, 0.853, 0.921, 0.811, 0.658, 0.7, 0.875, 0.98, 1, 1, 0.984, 0.873, 0.571, 0.209, 0.027, 0, 0, 0, 0, 1e-3, 9e-3, 0.015, 7e-3, 0, 0.025, 0.275, 0.715, 0.948, 0.973, 0.96, 0.93, 0.917, 0.829, 0.575, 0.48, 0.715, 0.825, 0.641, 0.459, 0.539, 0.817, 0.955, 0.896, 0.799, 0.753, 0.791, 0.872, 0.931, 0.951, 0.941, 0.903, 0.817, 0.653, 0.38, 0.106, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.138, 0.472, 0.669, 0.702, 0.828, 0.908, 0.853, 0.718, 0.599, 0.606, 0.615, 0.486, 0.244, 0.053, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.054, 0.14, 0.18, 0.219, 0.254, 0.245, 0.198, 0.137, 0.08, 0.025, 0.243, 0.736, 0.967, 0.783, 0.55, 0.537, 0.687, 0.891, 1, 1, 1, 0.996, 0.871, 0.574, 0.515, 0.811, 0.982, 0.959, 0.926, 0.885, 0.892, 0.957, 0.997, 0.945, 0.706, 0.467, 0.599, 0.89, 0.999, 0.978, 0.94, 0.94, 0.965, 0.971, 0.942, 0.837, 0.66, 0.511, 0.583, 0.833, 0.912, 0.856, 0.9, 0.96, 0.955, 0.907, 0.772, 0.567, 0.554, 0.777, 0.936, 0.948, 0.891, 0.833, 0.836, 0.85, 0.73, 0.5, 0.438, 0.612, 0.801, 0.867, 0.888, 0.923, 0.871, 0.731, 0.711, 0.856, 0.956, 0.93, 0.866, 0.834, 0.807, 0.705, 0.56, 0.476, 0.561, 0.796, 0.918, 0.873, 0.808, 0.803, 0.835, 0.73, 0.528, 0.556, 0.796, 0.94, 0.943, 0.909, 0.876, 0.85, 0.856, 0.869, 0.821, 0.773, 0.812, 0.897, 0.939, 0.936, 0.912, 0.887, 0.906, 0.943, 0.901, 0.651, 0.283, 0.084, 0.047, 0.039, 0.039, 0.037, 0.036, 0.038, 0.031, 0.011, 0, 0.024, 0.048, 0.024, 0, 0.174, 0.554, 0.805, 0.894, 0.969, 1, 1, 0.978, 0.927, 0.908, 0.948, 0.986, 0.971, 0.926, 0.921, 0.941, 0.931, 0.871, 0.797, 0.818, 0.923, 0.989, 1, 1, 1, 0.991, 0.974, 0.956, 0.948, 0.953, 0.944, 0.881, 0.753, 0.721, 0.808, 0.862, 0.935, 0.983, 0.934, 0.874, 0.881, 0.938, 0.962, 0.926, 0.848, 0.829, 0.916, 0.922, 0.837, 0.835, 0.867, 0.843, 0.768, 0.708, 0.783, 0.876, 0.878, 0.917, 0.983, 1, 1, 1, 0.981, 0.87, 0.599, 0.35, 0.465, 0.797, 0.933, 0.9, 0.853, 0.812, 0.797, 0.833, 0.905, 0.934, 0.887, 0.856, 0.885, 0.914, 0.917, 0.908, 0.876, 0.751, 0.543, 0.365, 0.239, 0.307, 0.649, 0.933, 1, 1, 0.998, 0.969, 0.815, 0.464, 0.12, 0, 0, 4e-3, 0.018, 0.045, 0.075, 0.093, 0.093, 0.06, 0.016, 0.106, 0.425, 0.735, 0.782, 0.764, 0.879, 0.97, 0.958, 0.94, 0.922, 0.841, 0.752, 0.756, 0.805, 0.838, 0.832, 0.802, 0.816, 0.836, 0.794, 0.728, 0.762, 0.88, 0.94, 0.929, 0.884, 0.802, 0.717, 0.745, 0.893, 0.981, 0.97, 0.939, 0.898, 0.839, 0.753, 0.647, 0.518, 0.306, 0.085, 0.033, 0.299, 0.745, 0.964, 0.937, 0.89, 0.877, 0.853, 0.798, 0.764, 0.774, 0.779, 0.747, 0.705, 0.673, 0.618, 0.571, 0.611, 0.646, 0.678, 0.771, 0.741, 0.578, 0.548, 0.674, 0.704, 0.616, 0.633, 0.77, 0.882, 0.942, 0.933, 0.715, 0.329, 0.062, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 6e-3, 0.034, 0.081, 0.11, 0.111, 0.1, 0.071, 0.024, 0.218, 0.686, 0.951, 0.934, 0.92, 0.968, 0.963, 0.912, 0.931, 0.972, 0.942, 0.899, 0.918, 0.949, 0.95, 0.955, 0.958, 0.845, 0.62, 0.371, 0.149, 0.227, 0.621, 0.909, 0.963, 0.935, 0.907, 0.888, 0.863, 0.852, 0.861, 0.852, 0.841, 0.867, 0.913, 0.945, 0.956, 0.945, 0.911, 0.842, 0.63, 0.311, 0.121, 0.057, 0.016, 0, 0, 6e-3, 0.037, 0.069, 0.083, 0.128, 0.134, 0.051, 0, 0.198, 0.629, 0.903, 0.947, 0.944, 0.927, 0.922, 0.925, 0.876, 0.789, 0.756, 0.703, 0.598, 0.654, 0.834, 0.896, 0.865, 0.852, 0.851, 0.871, 0.92, 0.949, 0.94, 0.911, 0.877, 0.795, 0.696, 0.723, 0.816, 0.763, 0.651, 0.699, 0.832, 0.928, 0.983, 0.992, 0.945, 0.867, 0.85, 0.905, 0.941, 0.837, 0.516, 0.172, 0.034, 0.028, 0.033, 0.034, 0.033, 0.029, 0.027, 0.032, 0.021, 4e-3, 0.049, 0.271, 0.644, 0.922, 1, 1, 0.987, 0.962, 0.948, 0.936, 0.919, 0.858, 0.804, 0.859, 0.92, 0.908, 0.904, 0.955, 0.996, 1, 1, 1, 0.989, 0.971, 0.962, 0.946, 0.888, 0.823, 0.834, 0.877, 0.884, 0.883, 0.85, 0.756, 0.715, 0.784, 0.828, 0.815, 0.842, 0.905, 0.952, 0.937, 0.831, 0.745, 0.782, 0.769, 0.52, 0.251, 0.263, 0.398, 0.408, 0.497, 0.78, 0.936, 0.886, 0.809, 0.764, 0.772, 0.832, 0.894, 0.929, 0.924, 0.714, 0.306, 0.134, 0.397, 0.771, 0.954, 0.988, 0.992, 0.981, 0.976, 0.982, 0.928, 0.674, 0.284, 0.046, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.108, 0.396, 0.65, 0.706, 0.647, 0.656, 0.807, 0.906, 0.855, 0.776, 0.725, 0.651, 0.627, 0.737, 0.804, 0.806, 0.894, 0.98, 0.996, 0.98, 0.939, 0.897, 0.865, 0.768, 0.484, 0.171, 0.26, 0.646, 0.847, 0.836, 0.784, 0.741, 0.715, 0.696, 0.689, 0.729, 0.829, 0.92, 0.938, 0.897, 0.821, 0.733, 0.659, 0.593, 0.483, 0.276, 0.072, 0, 0, 0.052, 0.235, 0.456, 0.581, 0.639, 0.722, 0.834, 0.865, 0.776, 0.698, 0.745, 0.784, 0.705, 0.491, 0.19, 0.147, 0.418, 0.654, 0.731, 0.657, 0.495, 0.475, 0.653, 0.834, 0.885, 0.703, 0.326, 0.06, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.023, 0.076, 0.117, 0.137, 0.112, 0.039, 0.049, 0.304, 0.712, 0.957, 1, 0.987, 0.912, 0.772, 0.568, 0.458, 0.668, 0.915, 0.944, 0.903, 0.882, 0.869, 0.86, 0.852, 0.818, 0.777, 0.802, 0.882, 0.946, 0.94, 0.797, 0.548, 0.344, 0.261, 0.395, 0.668, 0.823, 0.85, 0.838, 0.798, 0.663, 0.434, 0.373, 0.618, 0.893, 0.986, 0.955, 0.725, 0.394, 0.392, 0.678, 0.879, 0.879, 0.641, 0.285, 0.109, 0.097, 0.096, 0.101, 0.118, 0.14, 0.135, 0.11, 0.087, 0.1, 0.149, 0.128, 0.041, 0.17, 0.575, 0.855, 0.89, 0.916, 0.975, 0.999, 0.992, 0.983, 0.984, 0.983, 0.978, 0.986, 0.996, 0.993, 0.963, 0.771, 0.501, 0.451, 0.624, 0.874, 1, 0.985, 0.948, 0.923, 0.929, 0.933, 0.924, 0.922, 0.917, 0.893, 0.901, 0.956, 0.994, 0.984, 0.944, 0.86, 0.631, 0.408, 0.502, 0.768, 0.916, 0.924, 0.887, 0.881, 0.917, 0.962, 0.964, 0.772, 0.459, 0.463, 0.727, 0.76, 0.568, 0.552, 0.768, 0.891, 0.851, 0.778, 0.732, 0.753, 0.746, 0.762, 0.907, 0.983, 0.964, 0.968, 0.925, 0.796, 0.699, 0.773, 0.93, 0.988, 0.973, 0.942, 0.865, 0.824, 0.885, 0.873, 0.817, 0.87, 0.883, 0.821, 0.781, 0.775, 0.842, 0.94, 0.972, 0.959, 0.952, 0.945, 0.928, 0.895, 0.795, 0.523, 0.204, 0.074, 0.061, 0.062, 0.078, 0.079, 0.07, 0.08, 0.093, 0.086, 0.069, 0.091, 0.128, 0.087, 0.048, 0.281, 0.724, 0.959, 0.961, 0.924, 0.875, 0.843, 0.807, 0.76, 0.811, 0.941, 0.96, 0.889, 0.897, 0.969, 0.99, 0.98, 0.99, 0.988, 0.81, 0.545, 0.61, 0.88, 0.932, 0.828, 0.808, 0.864, 0.921, 0.975, 1, 0.977, 0.944, 0.956, 0.961, 0.878, 0.81, 0.847, 0.882, 0.873, 0.864, 0.813, 0.735, 0.646, 0.455, 0.333, 0.506, 0.796, 0.955, 0.992, 0.963, 0.89, 0.851, 0.856, 0.856, 0.869, 0.891, 0.868, 0.809, 0.774, 0.813, 0.899, 0.953, 0.963, 0.97, 0.986, 0.929, 0.652, 0.287, 0.112, 0.053, 9e-3, 0, 0, 0, 9e-3, 0.018, 9e-3, 0, 3e-3, 5e-3, 3e-3, 0.062, 0.256, 0.462, 0.599, 0.756, 0.897, 0.914, 0.871, 0.868, 0.856, 0.782, 0.745, 0.842, 0.963, 0.992, 0.972, 0.956, 0.934, 0.849, 0.583, 0.256, 0.097, 0.035, 0, 0, 0, 0, 7e-3, 0.014, 7e-3, 0, 0, 0.09, 0.413, 0.78, 0.902, 0.871, 0.783, 0.543, 0.372, 0.49, 0.645, 0.765, 0.915, 0.968, 0.949, 0.952, 0.978, 0.996, 0.999, 0.986, 0.956, 0.938, 0.923, 0.848, 0.788, 0.859, 0.965, 0.966, 0.89, 0.746, 0.544, 0.43, 0.391, 0.488, 0.738, 0.841, 0.762, 0.66, 0.566, 0.457, 0.27, 0.074, 0, 0, 0.125, 0.475, 0.798, 0.88, 0.843, 0.813, 0.778, 0.689, 0.637, 0.725, 0.771, 0.738, 0.764, 0.751, 0.643, 0.411, 0.256, 0.455, 0.729, 0.819, 0.776, 0.634, 0.459, 0.404, 0.539, 0.727, 0.812, 0.772, 0.643, 0.392, 0.114, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.201, 0.628, 0.85, 0.868, 0.94, 0.996, 1, 0.978, 0.934, 0.934, 0.977, 0.989, 0.905, 0.745, 0.611, 0.655, 0.866, 0.987, 0.959, 0.922, 0.917, 0.808, 0.602, 0.624, 0.861, 0.99, 1, 1, 0.98, 0.91, 0.876, 0.917, 0.919, 0.879, 0.846, 0.868, 0.906, 0.884, 0.894, 0.91, 0.864, 0.791, 0.737, 0.789, 0.909, 0.98, 0.993, 0.98, 0.954, 0.922, 0.875, 0.789, 0.731, 0.723, 0.739, 0.817, 0.862, 0.795, 0.751, 0.85, 0.92, 0.861, 0.862, 0.931, 0.947, 0.909, 0.86, 0.834, 0.813, 0.764, 0.721, 0.721, 0.775, 0.854, 0.895, 0.871, 0.81, 0.742, 0.657, 0.504, 0.266, 0.065, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.03, 0.205, 0.523, 0.722, 0.792, 0.906, 0.924, 0.747, 0.499, 0.315, 0.314, 0.476, 0.502, 0.277, 0.063, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.016, 0.074, 0.147, 0.187, 0.188, 0.162, 0.107, 0.034, 0.234, 0.709, 0.957, 0.972, 0.99, 1, 0.992, 0.984, 0.992, 1, 0.943, 0.793, 0.721, 0.835, 0.964, 1, 1, 1, 1, 0.95, 0.781, 0.564, 0.56, 0.798, 0.946, 0.951, 0.977, 0.993, 0.987, 0.989, 0.897, 0.648, 0.5, 0.669, 0.893, 0.937, 0.876, 0.825, 0.867, 0.946, 0.969, 0.949, 0.897, 0.83, 0.766, 0.765, 0.87, 0.973, 1, 0.895, 0.595, 0.452, 0.703, 0.912, 0.883, 0.853, 0.883, 0.895, 0.722, 0.433, 0.473, 0.75, 0.785, 0.704, 0.727, 0.766, 0.835, 0.912, 0.924, 0.91, 0.88, 0.853, 0.895, 0.867, 0.788, 0.844, 0.879, 0.811, 0.747, 0.724, 0.791, 0.9, 0.951, 0.941, 0.885, 0.693, 0.421, 0.445, 0.727, 0.827, 0.756, 0.715, 0.741, 0.803, 0.847, 0.91, 0.974, 0.98, 0.909, 0.655, 0.288, 0.074, 0.015, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.134, 0.438, 0.623, 0.694, 0.841, 0.957, 0.991, 0.984, 0.94, 0.889, 0.85, 0.807, 0.762, 0.756, 0.796, 0.866, 0.921, 0.922, 0.87, 0.773, 0.713, 0.773, 0.828, 0.754, 0.628, 0.627, 0.731, 0.744, 0.645, 0.409, 0.118, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.015, 0.046, 0.046, 0.015, 0.212, 0.656, 0.911, 0.952, 0.979, 0.864, 0.624, 0.53, 0.673, 0.897, 0.996, 0.94, 0.669, 0.294, 0.143, 0.12, 0.085, 0.069, 0.041, 9e-3, 0, 8e-3, 0.016, 8e-3, 0, 0.161, 0.548, 0.851, 0.953, 0.989, 0.982, 0.944, 0.933, 0.955, 0.96, 0.936, 0.903, 0.859, 0.808, 0.834, 0.923, 0.918, 0.788, 0.537, 0.348, 0.521, 0.817, 0.893, 0.842, 0.775, 0.758, 0.856, 0.966, 1, 0.996, 0.975, 0.936, 0.9, 0.874, 0.887, 0.949, 0.987, 0.956, 0.778, 0.525, 0.442, 0.359, 0.223, 0.431, 0.787, 0.838, 0.698, 0.628, 0.65, 0.63, 0.656, 0.829, 0.908, 0.862, 0.833, 0.769, 0.721, 0.769, 0.741, 0.663, 0.742, 0.848, 0.835, 0.776, 0.742, 0.759, 0.82, 0.904, 0.965, 0.968, 0.902, 0.69, 0.339, 0.073, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.138, 0.505, 0.845, 0.96, 0.946, 0.926, 0.917, 0.918, 0.917, 0.898, 0.903, 0.95, 0.989, 0.997, 0.982, 0.911, 0.647, 0.415, 0.551, 0.786, 0.881, 0.886, 0.865, 0.884, 0.917, 0.932, 0.873, 0.625, 0.351, 0.438, 0.77, 0.924, 0.856, 0.625, 0.3, 0.098, 0.069, 0.086, 0.104, 0.145, 0.183, 0.142, 0.046, 0.188, 0.619, 0.923, 0.988, 0.983, 0.959, 0.94, 0.902, 0.859, 0.894, 0.948, 0.924, 0.879, 0.881, 0.919, 0.934, 0.899, 0.876, 0.892, 0.912, 0.915, 0.895, 0.865, 0.84, 0.847, 0.891, 0.915, 0.857, 0.747, 0.652, 0.536, 0.534, 0.726, 0.75, 0.505, 0.433, 0.687, 0.892, 0.906, 0.88, 0.846, 0.777, 0.755, 0.839, 0.93, 0.944, 0.882, 0.842, 0.838, 0.733, 0.664, 0.746, 0.718, 0.55, 0.331, 0.175, 0.369, 0.712, 0.831, 0.829, 0.833, 0.813, 0.678, 0.447, 0.426, 0.691, 0.93, 0.99, 0.931, 0.681, 0.29, 0.135, 0.193, 0.134, 0.027, 0, 0, 0, 0, 0, 0, 0, 0.011, 0.031, 0.038, 0.033, 0.022, 0.026, 0.045, 0.034, 8e-3, 0.037, 0.285, 0.657, 0.849, 0.93, 0.988, 0.976, 0.946, 0.915, 0.887, 0.908, 0.914, 0.882, 0.877, 0.775, 0.671, 0.728, 0.737, 0.728, 0.849, 0.93, 0.882, 0.858, 0.92, 0.922, 0.667, 0.387, 0.536, 0.857, 0.928, 0.729, 0.397, 0.189, 0.155, 0.162, 0.171, 0.199, 0.243, 0.197, 0.072, 0.196, 0.622, 0.933, 0.998, 0.988, 0.983, 0.988, 0.966, 0.869, 0.758, 0.752, 0.798, 0.855, 0.947, 0.968, 0.887, 0.803, 0.78, 0.787, 0.835, 0.915, 0.933, 0.912, 0.859, 0.714, 0.571, 0.498, 0.553, 0.772, 0.912, 0.848, 0.714, 0.667, 0.766, 0.888, 0.912, 0.856, 0.777, 0.593, 0.276, 0.05, 0.179, 0.587, 0.845, 0.83, 0.775, 0.77, 0.748, 0.642, 0.506, 0.435, 0.313, 0.213, 0.473, 0.862, 0.996, 0.979, 0.953, 0.935, 0.927, 0.896, 0.698, 0.324, 0.06, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 9e-3, 0.018, 9e-3, 0, 0.219, 0.675, 0.943, 0.987, 0.964, 0.925, 0.958, 0.983, 0.962, 0.937, 0.932, 0.963, 0.977, 0.976, 0.992, 1, 1, 1, 0.911, 0.79, 0.847, 0.948, 0.946, 0.95, 0.985, 0.994, 0.942, 0.845, 0.835, 0.926, 0.986, 0.99, 0.934, 0.791, 0.67, 0.7, 0.841, 0.928, 0.927, 0.93, 0.868, 0.576, 0.203, 0.05, 0.052, 0.04, 0.016, 5e-3, 5e-3, 2e-3, 0, 0, 0.155, 0.535, 0.815, 0.837, 0.845, 0.943, 0.99, 0.954, 0.911, 0.885, 0.906, 0.93, 0.716, 0.434, 0.507, 0.764, 0.938, 0.99, 0.952, 0.9, 0.873, 0.872, 0.886, 0.902, 0.907, 0.836, 0.578, 0.346, 0.507, 0.832, 0.949, 0.917, 0.731, 0.421, 0.415, 0.721, 0.853, 0.782, 0.705, 0.673, 0.724, 0.761, 0.792, 0.889, 0.912, 0.855, 0.836, 0.79, 0.653, 0.521, 0.584, 0.762, 0.747, 0.555, 0.321, 0.177, 0.364, 0.685, 0.806, 0.8, 0.776, 0.742, 0.694, 0.519, 0.305, 0.436, 0.812, 0.984, 0.97, 0.925, 0.734, 0.369, 0.164, 0.248, 0.256, 0.09, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.075, 0.383, 0.791, 0.983, 0.989, 0.967, 0.947, 0.908, 0.811, 0.758, 0.857, 0.93, 0.849, 0.805, 0.912, 0.995, 0.967, 0.913, 0.893, 0.787, 0.547, 0.501, 0.729, 0.866, 0.778, 0.704, 0.788, 0.905, 0.97, 0.984, 0.953, 0.91, 0.89, 0.909, 0.946, 0.964, 0.804, 0.438, 0.168, 0.094, 0.068, 0.066, 0.09, 0.135, 0.135, 0.052, 0.162, 0.541, 0.848, 0.968, 1, 1, 0.991, 0.982, 0.991, 0.999, 0.97, 0.786, 0.509, 0.494, 0.722, 0.781, 0.614, 0.484, 0.525, 0.698, 0.811, 0.77, 0.698, 0.751, 0.9, 0.951, 0.905, 0.871, 0.825, 0.786, 0.824, 0.86, 0.836, 0.808, 0.801, 0.834, 0.913, 0.98, 0.968, 0.916, 0.904, 0.887, 0.819, 0.725, 0.555, 0.282, 0.064, 0, 0, 0, 0.068, 0.231, 0.459, 0.712, 0.844, 0.848, 0.767, 0.666, 0.598, 0.384, 0.204, 0.404, 0.723, 0.844, 0.828, 0.761, 0.672, 0.602, 0.57, 0.598, 0.68, 0.751, 0.799, 0.823, 0.705, 0.391, 0.097, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.013, 0.062, 0.13, 0.172, 0.175, 0.121, 0.038, 0.195, 0.61, 0.886, 0.971, 0.967, 0.89, 0.873, 0.944, 0.994, 0.98, 0.766, 0.458, 0.532, 0.835, 0.944, 0.915, 0.882, 0.906, 0.954, 0.965, 0.97, 0.959, 0.875, 0.783, 0.732, 0.506, 0.153, 0, 0, 0, 1e-3, 0.015, 0.038, 0.06, 0.059, 0.023, 0, 0.177, 0.596, 0.878, 0.901, 0.915, 0.973, 1, 0.992, 0.977, 0.966, 0.973, 0.991, 0.968, 0.931, 0.958, 0.995, 0.979, 0.872, 0.712, 0.544, 0.401, 0.53, 0.844, 0.96, 0.947, 0.962, 0.952, 0.827, 0.582, 0.546, 0.817, 0.992, 0.95, 0.73, 0.443, 0.446, 0.716, 0.89, 0.92, 0.93, 0.916, 0.882, 0.844, 0.842, 0.903, 0.95, 0.953, 0.963, 0.988, 0.986, 0.894, 0.601, 0.232, 0.058, 0.02, 3e-3, 4e-3, 7e-3, 0.015, 0.017, 0.011, 0.01, 5e-3, 0, 0, 0.164, 0.526, 0.71, 0.737, 0.873, 0.979, 0.966, 0.905, 0.846, 0.851, 0.893, 0.918, 0.907, 0.903, 0.939, 0.951, 0.899, 0.805, 0.764, 0.852, 0.954, 0.953, 0.922, 0.931, 0.909, 0.816, 0.717, 0.724, 0.827, 0.835, 0.657, 0.544, 0.703, 0.886, 0.936, 0.872, 0.609, 0.343, 0.454, 0.769, 0.87, 0.817, 0.788, 0.76, 0.724, 0.757, 0.886, 0.971, 0.949, 0.913, 0.894, 0.849, 0.778, 0.778, 0.855, 0.879, 0.828, 0.787, 0.788, 0.787, 0.769, 0.727, 0.669, 0.729, 0.9, 0.987, 0.973, 0.929, 0.773, 0.423, 0.201, 0.397, 0.709, 0.739, 0.635, 0.645, 0.685, 0.736, 0.776, 0.81, 0.883, 0.95, 0.989, 0.976, 0.834, 0.507, 0.168, 0.021, 1e-3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.149, 0.5, 0.729, 0.774, 0.851, 0.914, 0.823, 0.676, 0.701, 0.817, 0.811, 0.726, 0.686, 0.725, 0.821, 0.917, 0.961, 0.944, 0.902, 0.859, 0.794, 0.717, 0.656, 0.601, 0.509, 0.308, 0.086, 0, 0, 0, 0, 0, 0.095, 0.422, 0.775, 0.891, 0.887, 0.856, 0.789, 0.744, 0.732, 0.705, 0.611, 0.507, 0.413, 0.384, 0.575, 0.754, 0.553, 0.247, 0.253, 0.452, 0.664, 0.778, 0.748, 0.649, 0.556, 0.562, 0.674, 0.799, 0.875, 0.89, 0.757, 0.424, 0.107, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.208, 0.647, 0.904, 0.949, 0.984, 0.987, 0.952, 0.907, 0.875, 0.852, 0.78, 0.713, 0.702, 0.757, 0.907, 0.983, 0.95, 0.93, 0.812, 0.62, 0.581, 0.722, 0.911, 0.997, 0.984, 0.958, 0.919, 0.838, 0.75, 0.729, 0.719, 0.721, 0.823, 0.925, 0.91, 0.796, 0.685, 0.715, 0.785, 0.831, 0.88, 0.769, 0.617, 0.718, 0.91, 0.946, 0.891, 0.82, 0.781, 0.819, 0.808, 0.585, 0.315, 0.394, 0.734, 0.947, 0.988, 0.965, 0.923, 0.826, 0.574, 0.298, 0.192, 0.159, 0.139, 0.149, 0.142, 0.13, 0.145, 0.132, 0.061, 8e-3, 0.094, 0.394, 0.728, 0.874, 0.892, 0.893, 0.879, 0.829, 0.77, 0.723, 0.676, 0.583, 0.355, 0.098, 0, 0, 0, 0, 0, 0, 0.018, 0.141, 0.418, 0.717, 0.881, 0.897, 0.844, 0.789, 0.753, 0.695, 0.602, 0.591, 0.674, 0.715, 0.686, 0.668, 0.72, 0.804, 0.789, 0.57, 0.246, 0.045, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2e-3, 0.022, 0.068, 0.115, 0.157, 0.153, 0.072, 9e-3, 0.237, 0.687, 0.914, 0.964, 0.993, 0.978, 0.976, 0.991, 0.992, 0.901, 0.738, 0.732, 0.894, 0.991, 1, 1, 0.976, 0.825, 0.577, 0.466, 0.624, 0.877, 0.974, 0.972, 0.99, 0.994, 0.988, 0.977, 0.944, 0.916, 0.909, 0.889, 0.764, 0.619, 0.637, 0.689, 0.722, 0.84, 0.921, 0.904, 0.877, 0.853, 0.756, 0.548, 0.513, 0.721, 0.722, 0.551, 0.385, 0.148, 0.241, 0.709, 0.949, 0.925, 0.912, 0.914, 0.916, 0.925, 0.905, 0.876, 0.884, 0.862, 0.796, 0.743, 0.723, 0.745, 0.813, 0.894, 0.955, 0.989, 0.967, 0.803, 0.488, 0.219, 0.125, 0.101, 0.081, 0.093, 0.11, 0.109, 0.102, 0.117, 0.18, 0.193, 0.091, 0.01, 0.083, 0.396, 0.778, 0.939, 0.948, 0.948, 0.948, 0.951, 0.937, 0.893, 0.821, 0.803, 0.891, 0.978, 1, 1, 0.976, 0.947, 0.954, 0.928, 0.707, 0.431, 0.362, 0.479, 0.744, 0.958, 0.971, 0.889, 0.866, 0.942, 0.978, 0.956, 0.927, 0.864, 0.818, 0.847, 0.835, 0.795, 0.86, 0.92, 0.852, 0.744, 0.727, 0.715, 0.708, 0.8, 0.827, 0.833, 0.928, 0.97, 0.839, 0.65, 0.648, 0.785, 0.883, 0.925, 0.949, 0.965, 0.939, 0.822, 0.529, 0.219, 0.147, 0.159, 0.123, 0.117, 0.141, 0.19, 0.176, 0.065, 0.084, 0.388, 0.761, 0.927, 0.931, 0.889, 0.807, 0.589, 0.408, 0.595, 0.854, 0.887, 0.766, 0.511, 0.288, 0.266, 0.441, 0.68, 0.782, 0.784, 0.762, 0.719, 0.691, 0.604, 0.604, 0.826, 0.977, 0.96, 0.927, 0.912, 0.858, 0.778, 0.801, 0.872, 0.845, 0.791, 0.79, 0.804, 0.775, 0.739, 0.75, 0.736, 0.748, 0.851, 0.918, 0.937, 0.949, 0.931, 0.933, 0.955, 0.937, 0.874, 0.76, 0.713, 0.807, 0.821, 0.701, 0.641, 0.725, 0.86, 0.899, 0.853, 0.803, 0.721, 0.599, 0.44, 0.222, 0.05, 0, 0, 0, 0, 0.047, 0.195, 0.42, 0.635, 0.705, 0.694, 0.766, 0.807, 0.782, 0.826, 0.886, 0.837, 0.745, 0.708, 0.605, 0.339, 0.148, 0.229, 0.464, 0.679, 0.731, 0.618, 0.577, 0.731, 0.863, 0.849, 0.638, 0.271, 0.041, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.015, 0.066, 0.139, 0.192, 0.206, 0.204, 0.188, 0.12, 0.12, 0.287, 0.549, 0.831, 0.979, 0.997, 0.992, 0.935, 0.878, 0.903, 0.913, 0.852, 0.844, 0.923, 0.987, 0.978, 0.773, 0.459, 0.486, 0.794, 0.932, 0.889, 0.855, 0.856, 0.868, 0.884, 0.882, 0.874, 0.853, 0.815, 0.779, 0.601, 0.264, 0.052, 0.021, 0.032, 0.053, 0.064, 0.05, 0.043, 0.037, 0.014, 0, 0.225, 0.672, 0.903, 0.941, 0.981, 0.985, 0.982, 0.991, 0.999, 1, 0.976, 0.911, 0.856, 0.822, 0.825, 0.882, 0.89, 0.807, 0.557, 0.292, 0.451, 0.811, 0.92, 0.859, 0.789, 0.735, 0.711, 0.779, 0.909, 0.986, 1, 1, 0.997, 0.976, 0.927, 0.881, 0.86, 0.817, 0.776, 0.828, 0.808, 0.555, 0.437, 0.676, 0.874, 0.781, 0.623, 0.671, 0.836, 0.942, 0.988, 0.988, 0.936, 0.871, 0.863, 0.856, 0.665, 0.39, 0.461, 0.769, 0.84, 0.741, 0.682, 0.668, 0.668, 0.707, 0.853, 0.945, 0.926, 0.92, 0.875, 0.805, 0.777, 0.77, 0.81, 0.828, 0.74, 0.724, 0.873, 0.95, 0.911, 0.894, 0.805, 0.592, 0.381, 0.196, 0.131, 0.385, 0.734, 0.841, 0.799, 0.737, 0.669, 0.604, 0.427, 0.243, 0.427, 0.819, 0.981, 0.952, 0.848, 0.568, 0.245, 0.182, 0.196, 0.077, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.023, 0.246, 0.648, 0.87, 0.887, 0.863, 0.805, 0.745, 0.706, 0.682, 0.723, 0.834, 0.92, 0.935, 0.89, 0.789, 0.644, 0.491, 0.301, 0.092, 1e-3, 0, 0, 0, 0, 0.094, 0.381, 0.701, 0.845, 0.775, 0.672, 0.741, 0.861, 0.871, 0.835, 0.851, 0.891, 0.876, 0.801, 0.705, 0.639, 0.627, 0.638, 0.626, 0.615, 0.629, 0.637, 0.636, 0.676, 0.766, 0.83, 0.838, 0.747, 0.478, 0.166, 0.019, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.185, 0.591, 0.789, 0.773, 0.871, 0.965, 0.939, 0.874, 0.808, 0.778, 0.743, 0.684, 0.737, 0.825, 0.841, 0.886, 0.902, 0.797, 0.701, 0.752, 0.783, 0.746, 0.707, 0.549, 0.545, 0.809, 0.956, 0.931, 0.865, 0.78, 0.744, 0.787, 0.744, 0.498, 0.354, 0.595, 0.902, 0.995, 0.987, 0.966, 0.926, 0.725, 0.376, 0.158, 0.088, 0.047, 0.044, 0.063, 0.074, 0.069, 0.071, 0.065, 0.026, 0, 0.209, 0.63, 0.815, 0.825, 0.932, 0.991, 0.961, 0.93, 0.923, 0.939, 0.962, 0.967, 0.969, 0.988, 0.924, 0.635, 0.366, 0.502, 0.828, 0.973, 0.974, 0.943, 0.913, 0.908, 0.878, 0.645, 0.394, 0.541, 0.853, 0.925, 0.85, 0.788, 0.753, 0.787, 0.895, 0.978, 0.99, 0.961, 0.93, 0.877, 0.69, 0.349, 0.088, 0.02, 0.01, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.204, 0.627, 0.821, 0.829, 0.931, 1, 0.979, 0.928, 0.88, 0.86, 0.875, 0.922, 0.974, 0.997, 0.999, 0.988, 0.973, 0.977, 0.97, 0.888, 0.822, 0.888, 0.978, 0.984, 0.96, 0.952, 0.933, 0.883, 0.819, 0.817, 0.874, 0.905, 0.892, 0.88, 0.897, 0.884, 0.819, 0.835, 0.941, 0.998, 1, 0.988, 0.909, 0.655, 0.287, 0.053, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 7e-3, 0.125, 0.475, 0.844, 0.969, 0.944, 0.907, 0.884, 0.887, 0.909, 0.934, 0.884, 0.66, 0.524, 0.669, 0.717, 0.549, 0.524, 0.75, 0.951, 0.99, 0.973, 0.976, 0.993, 1, 1, 1, 0.987, 0.928, 0.874, 0.901, 0.946, 0.964, 0.971, 0.93, 0.774, 0.561, 0.369, 0.288, 0.518, 0.868, 1, 0.986, 0.933, 0.819, 0.658, 0.551, 0.632, 0.775, 0.711, 0.655, 0.808, 0.905, 0.854, 0.787, 0.811, 0.895, 0.908, 0.886, 0.876, 0.838, 0.669, 0.433, 0.381, 0.549, 0.782, 0.834, 0.667, 0.631, 0.839, 0.983, 0.99, 0.973, 0.923, 0.81, 0.65, 0.662, 0.875, 0.975, 0.924, 0.844, 0.748, 0.661, 0.673, 0.804, 0.922, 0.978, 0.987, 0.954, 0.843, 0.542, 0.177, 0.012, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.187, 0.589, 0.812, 0.852, 0.943, 1, 1, 1, 0.992, 0.894, 0.695, 0.544, 0.581, 0.793, 0.963, 0.983, 0.913, 0.813, 0.787, 0.837, 0.824, 0.595, 0.32, 0.414, 0.761, 0.957, 0.994, 0.983, 0.939, 0.887, 0.839, 0.793, 0.77, 0.774, 0.776, 0.778, 0.82, 0.907, 0.971, 0.979, 0.945, 0.89, 0.817, 0.735, 0.684, 0.647, 0.576, 0.447, 0.244, 0.062, 0, 0, 0, 0, 0, 0.062, 0.339, 0.664, 0.7, 0.703, 0.886, 0.962, 0.852, 0.731, 0.639, 0.548, 0.498, 0.545, 0.702, 0.788, 0.721, 0.65, 0.619, 0.508, 0.259, 0.055, 0, 0, 0.15, 0.537, 0.799, 0.712, 0.635, 0.749, 0.775, 0.682, 0.617, 0.572, 0.629, 0.769, 0.769, 0.584, 0.535, 0.715, 0.779, 0.688, 0.615, 0.573, 0.522, 0.436, 0.445, 0.62, 0.774, 0.82, 0.728, 0.433, 0.117, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.216, 0.676, 0.941, 0.956, 0.951, 0.941, 0.91, 0.857, 0.775, 0.749, 0.848, 0.963, 0.992, 0.96, 0.924, 0.854, 0.697, 0.53, 0.581, 0.844, 0.995, 0.992, 0.936, 0.701, 0.348, 0.158, 0.122, 0.105, 0.091, 0.089, 0.094, 0.087, 0.085, 0.088, 0.089, 0.099, 0.084, 0.032, 2e-3, 0.241, 0.719, 0.936, 0.931, 0.972, 0.996, 0.98, 0.942, 0.894, 0.902, 0.966, 0.98, 0.909, 0.848, 0.88, 0.95, 0.96, 0.926, 0.935, 0.98, 1, 1, 1, 0.994, 0.974, 0.965, 0.968, 0.843, 0.583, 0.523, 0.754, 0.948, 0.975, 0.936, 0.897, 0.9, 0.923, 0.825, 0.59, 0.569, 0.839, 0.998, 1, 0.994, 0.938, 0.727, 0.591, 0.786, 0.976, 0.992, 0.98, 0.969, 0.97, 0.985, 0.961, 0.757, 0.386, 0.109, 0.016, 0, 3e-3, 7e-3, 5e-3, 8e-3, 0.013, 0.022, 0.031, 0.016, 0, 0.21, 0.651, 0.89, 0.913, 0.965, 0.991, 0.95, 0.923, 0.94, 0.903, 0.825, 0.836, 0.889, 0.912, 0.937, 0.938, 0.918, 0.941, 0.984, 1, 1, 1, 0.974, 0.93, 0.938, 0.966, 0.941, 0.915, 0.933, 0.952, 0.937, 0.901, 0.862, 0.865, 0.915, 0.958, 0.963, 0.945, 0.9, 0.762, 0.681, 0.793, 0.872, 0.862, 0.867, 0.873, 0.87, 0.853, 0.802, 0.594, 0.349, 0.472, 0.827, 0.98, 0.962, 0.95, 0.961, 0.972, 0.967, 0.939, 0.893, 0.85, 0.824, 0.811, 0.753, 0.583, 0.411, 0.365, 0.508, 0.8, 0.933, 0.866, 0.824, 0.859, 0.892, 0.884, 0.863, 0.831, 0.802, 0.775, 0.717, 0.634, 0.661, 0.822, 0.926, 0.913, 0.862, 0.873, 0.953, 0.997, 0.977, 0.877, 0.602, 0.23, 0.028, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.021, 0.043, 0.021, 0, 0.196, 0.605, 0.796, 0.731, 0.765, 0.906, 0.931, 0.839, 0.766, 0.743, 0.729, 0.735, 0.806, 0.912, 0.982, 1, 0.982, 0.911, 0.865, 0.915, 0.962, 0.958, 0.927, 0.868, 0.809, 0.749, 0.697, 0.742, 0.845, 0.841, 0.712, 0.608, 0.623, 0.69, 0.806, 0.902, 0.873, 0.845, 0.84, 0.755, 0.614, 0.506, 0.504, 0.554, 0.656, 0.855, 0.984, 1, 0.989, 0.952, 0.85, 0.549, 0.162, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.034, 0.291, 0.718, 0.94, 0.942, 0.887, 0.816, 0.775, 0.771, 0.772, 0.762, 0.753, 0.753, 0.745, 0.685, 0.666, 0.803, 0.934, 0.951, 0.922, 0.871, 0.813, 0.75, 0.657, 0.481, 0.229, 0.049, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.204, 0.623, 0.837, 0.821, 0.797, 0.751, 0.629, 0.46, 0.337, 0.301, 0.323, 0.339, 0.413, 0.567, 0.605, 0.536, 0.534, 0.61, 0.682, 0.699, 0.616, 0.379, 0.108, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.136, 0.518, 0.877, 0.985, 0.951, 0.878, 0.792, 0.72, 0.684, 0.696, 0.713, 0.682, 0.564, 0.325, 0.086, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.028, 0.088, 0.131, 0.147, 0.157, 0.126, 0.045, 0.225, 0.685, 0.933, 0.962, 0.989, 0.98, 0.932, 0.886, 0.838, 0.79, 0.832, 0.945, 1, 0.969, 0.923, 0.938, 0.941, 0.746, 0.581, 0.753, 0.96, 0.973, 0.911, 0.889, 0.938, 0.976, 0.947, 0.901, 0.881, 0.817, 0.696, 0.591, 0.586, 0.755, 0.94, 0.976, 0.942, 0.938, 0.962, 0.97, 0.949, 0.939, 0.965, 0.986, 0.98, 0.953, 0.928, 0.941, 0.967, 0.955, 0.758, 0.36, 0.088, 0.055, 0.082, 0.099, 0.113, 0.123, 0.128, 0.099, 0.034, 0.038, 0.311, 0.723, 0.854, 0.843, 0.939, 0.997, 0.974, 0.934, 0.921, 0.954, 0.989, 1, 0.986, 0.95, 0.935, 0.93, 0.862, 0.767, 0.747, 0.827, 0.916, 0.886, 0.754, 0.721, 0.837, 0.94, 0.971, 0.977, 0.957, 0.919, 0.9, 0.912, 0.911, 0.893, 0.917, 0.968, 0.983, 0.963, 0.931, 0.908, 0.904, 0.873, 0.869, 0.948, 1, 1, 1, 0.965, 0.822, 0.645, 0.567, 0.66, 0.873, 0.97, 0.929, 0.873, 0.836, 0.852, 0.863, 0.716, 0.5, 0.566, 0.846, 0.975, 0.96, 0.938, 0.917, 0.804, 0.483, 0.343, 0.667, 0.935, 0.92, 0.891, 0.938, 0.935, 0.745, 0.564, 0.67, 0.86, 0.804, 0.619, 0.628, 0.823, 0.967, 0.945, 0.669, 0.284, 0.134, 0.152, 0.15, 0.132, 0.106, 0.085, 0.084, 0.091, 0.086, 0.055, 0.016, 0.159, 0.568, 0.883, 0.949, 0.974, 0.987, 0.948, 0.914, 0.908, 0.89, 0.854, 0.831, 0.807, 0.823, 0.901, 0.924, 0.887, 0.835, 0.775, 0.784, 0.884, 0.974, 1, 1, 1, 0.978, 0.889, 0.806, 0.833, 0.828, 0.758, 0.791, 0.848, 0.828, 0.808, 0.865, 0.945, 0.956, 0.921, 0.882, 0.844, 0.801, 0.726, 0.603, 0.429, 0.216, 0.052, 0, 0, 0, 4e-3, 0.218, 0.651, 0.862, 0.801, 0.806, 0.929, 0.976, 0.918, 0.861, 0.804, 0.718, 0.647, 0.691, 0.796, 0.801, 0.718, 0.652, 0.62, 0.524, 0.436, 0.535, 0.65, 0.645, 0.671, 0.753, 0.801, 0.757, 0.518, 0.179, 0.014, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.146, 0.527, 0.854, 0.953, 0.974, 0.993, 0.96, 0.889, 0.872, 0.882, 0.855, 0.826, 0.815, 0.807, 0.798, 0.82, 0.887, 0.957, 0.992, 0.992, 0.97, 0.951, 0.929, 0.81, 0.49, 0.135, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.218, 0.675, 0.934, 0.966, 0.987, 0.978, 0.931, 0.915, 0.939, 0.908, 0.775, 0.695, 0.783, 0.882, 0.855, 0.742, 0.642, 0.659, 0.811, 0.951, 0.996, 1, 0.998, 0.91, 0.591, 0.196, 0.017, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.013, 0.146, 0.489, 0.843, 0.983, 0.981, 0.961, 0.951, 0.935, 0.884, 0.638, 0.355, 0.503, 0.847, 0.84, 0.581, 0.464, 0.46, 0.55, 0.794, 0.916, 0.873, 0.826, 0.793, 0.813, 0.897, 0.96, 0.97, 0.93, 0.811, 0.752, 0.868, 0.919, 0.83, 0.816, 0.86, 0.835, 0.773, 0.686, 0.648, 0.765, 0.833, 0.706, 0.653, 0.808, 0.92, 0.916, 0.887, 0.838, 0.771, 0.682, 0.533, 0.296, 0.078, 0, 0, 0, 0, 0, 0, 0, 0, 0.112, 0.465, 0.819, 0.92, 0.806, 0.694, 0.788, 0.883, 0.855, 0.818, 0.776, 0.752, 0.781, 0.789, 0.744, 0.69, 0.631, 0.546, 0.379, 0.164, 0.031, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 9e-3, 0.065, 0.158, 0.207, 0.206, 0.198, 0.148, 0.053, 0.106, 0.36, 0.659, 0.902, 1, 0.951, 0.801, 0.572, 0.344, 0.421, 0.799, 0.979, 0.928, 0.886, 0.873, 0.877, 0.878, 0.862, 0.822, 0.809, 0.87, 0.93, 0.963, 0.962, 0.821, 0.525, 0.289, 0.349, 0.649, 0.878, 0.909, 0.871, 0.839, 0.8, 0.697, 0.498, 0.453, 0.703, 0.94, 0.995, 0.964, 0.744, 0.325, 0.133, 0.249, 0.251, 0.085, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.213, 0.647, 0.848, 0.857, 0.942, 0.994, 0.967, 0.92, 0.892, 0.905, 0.933, 0.901, 0.761, 0.605, 0.539, 0.659, 0.891, 0.981, 0.91, 0.817, 0.762, 0.711, 0.661, 0.722, 0.856, 0.886, 0.824, 0.769, 0.779, 0.867, 0.957, 0.987, 0.971, 0.91, 0.703, 0.353, 0.091, 0.014, 0.012, 0.024, 0.04, 0.044, 0.045, 0.072, 0.116, 0.135, 0.091, 0.026, 0.131, 0.504, 0.851, 0.942, 0.907, 0.851, 0.786, 0.744, 0.72, 0.754, 0.859, 0.915, 0.856, 0.837, 0.934, 0.997, 0.974, 0.947, 0.937, 0.831, 0.592, 0.527, 0.744, 0.885, 0.829, 0.794, 0.849, 0.923, 0.978, 0.999, 0.969, 0.916, 0.896, 0.886, 0.863, 0.851, 0.826, 0.751, 0.623, 0.394, 0.206, 0.368, 0.719, 0.919, 0.982, 1, 0.984, 0.944, 0.924, 0.94, 0.953, 0.948, 0.913, 0.864, 0.841, 0.836, 0.812, 0.751, 0.733, 0.832, 0.935, 0.961, 0.948, 0.895, 0.742, 0.445, 0.149, 0.023, 4e-3, 1e-3, 8e-3, 0.024, 0.041, 0.055, 0.05, 0.019, 0, 0, 0.193, 0.576, 0.697, 0.649, 0.799, 0.952, 0.957, 0.907, 0.853, 0.77, 0.576, 0.383, 0.489, 0.801, 0.976, 1, 1, 0.962, 0.881, 0.875, 0.95, 0.974, 0.939, 0.868, 0.823, 0.839, 0.778, 0.729, 0.825, 0.864, 0.795, 0.708, 0.67, 0.748, 0.826, 0.86, 0.821, 0.627, 0.443, 0.524, 0.798, 0.93, 0.885, 0.801, 0.731, 0.738, 0.768, 0.672, 0.383, 0.169, 0.364, 0.763, 0.966, 0.987, 0.975, 0.94, 0.817, 0.519, 0.179, 0.034, 0.019, 0.015, 0.026, 0.033, 0.043, 0.073, 0.106, 0.095, 0.036, 0.065, 0.328, 0.668, 0.805, 0.76, 0.688, 0.702, 0.783, 0.817, 0.846, 0.86, 0.817, 0.766, 0.701, 0.681, 0.777, 0.852, 0.831, 0.851, 0.926, 0.942, 0.886, 0.813, 0.73, 0.634, 0.53, 0.439, 0.361, 0.223, 0.063, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.074, 0.305, 0.537, 0.561, 0.379, 0.172, 0.169, 0.416, 0.714, 0.815, 0.754, 0.688, 0.63, 0.557, 0.501, 0.512, 0.588, 0.661, 0.579, 0.382, 0.392, 0.581, 0.644, 0.619, 0.617, 0.558, 0.37, 0.133, 0.014, 0, 0, 0, 0, 0, 0, 0];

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
