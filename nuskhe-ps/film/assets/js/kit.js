/* Hindukush Ghag — shared motion kit for the scene compositions (two-ink print collage).
   Torn sheets follow the registry's torn-paper-rip (seeded jagged edge + paper-core rim),
   the dot field follows halftone-dissolve, markers follow marker-highlight (drawn right to left for Pashto).
   Everything is a pure function of timeline time: seeded tables, fromTo tweens, no clocks. */
(function () {
  const D = window.HKD;
  const HK = (window.HK = {});
  const r3 = (x) => Math.round(x * 1000) / 1000;
  HK.lead = D.lead;
  HK.scene = (id) => {
    const s0 = D.sc[id][0], d = D.sc[id][1], n = D.sc[id][2] ?? d;
    HK._s0 = s0; HK._id = id;
    return { s0, d, n, w: (i) => r3(D.w[i][1] - s0), e: (i) => r3(D.w[i][2] - s0), v: (t) => r3(D.lead + t - s0) };
  };
  HK.rng = (seed) => {
    let s = seed >>> 0 || 1;
    return () => (s = (Math.imul(1664525, s) + 1013904223) >>> 0) / 4294967296;
  };
  HK.$ = (s) => document.querySelector(s);
  HK.$$ = (s) => Array.from(document.querySelectorAll(s));

  // words of an element as spans (Pashto is animated per word, never per letter)
  HK.split = (el) => {
    const parts = el.textContent.trim().split(/\s+/);
    el.textContent = "";
    return parts.map((p, i) => {
      const s = document.createElement("span");
      s.className = "hk-w";
      s.textContent = p;
      el.appendChild(s);
      if (i < parts.length - 1) el.appendChild(document.createTextNode(" "));
      return s;
    });
  };

  HK.words = (tl, els, t, o = {}) =>
    tl.fromTo(els, { opacity: 0, filter: `blur(${o.blur ?? 7}px)` },
      { opacity: 1, filter: "blur(0px)", duration: o.dur ?? 0.16, ease: "power2.out", stagger: o.stagger ?? 0.07 }, t);
  HK.wordsAt = (tl, els, times, o = {}) =>
    els.forEach((el, k) => tl.fromTo(el, { opacity: o.from ?? 0, filter: "blur(6px)" },
      { opacity: 1, filter: "blur(0px)", duration: 0.16, ease: "power2.out" }, Math.max(0, times[k] - 0.04)));
  HK.ink = (tl, els, times) =>
    els.forEach((el, k) => tl.fromTo(el, { color: "#C5CCD8" }, { color: "#0B1B3F", duration: 0.18, ease: "power1.out" }, Math.max(0, times[k] - 0.03)));

  // a printed tag or word is stamped onto the paper
  HK.stamp = (tl, el, t, o = {}) => {
    const r = o.rot ?? -2;
    return tl.fromTo(el, { opacity: 0, scale: o.from ?? 1.3, rotation: r - (o.spin ?? 5) },
      { opacity: 1, scale: 1, rotation: r, duration: o.dur ?? 0.3, ease: "power4.out" }, t);
  };
  // paper lands from an offset (slide, drop, lift)
  HK.land = (tl, el, t, o = {}) =>
    tl.fromTo(el, { x: o.x ?? 0, y: o.y ?? 0, rotation: o.r0 ?? 0, scale: o.s0 ?? 1, opacity: o.fade === false ? 1 : 0 },
      { x: o.x1 ?? 0, y: o.y1 ?? 0, rotation: o.r ?? 0, scale: o.s1 ?? 1, opacity: 1, duration: o.dur ?? 0.62, ease: o.ease ?? "expo.out" }, t);
  HK.out = (tl, els, t, o = {}) => {
    const v = { opacity: 0, filter: `blur(${o.blur ?? 8}px)`, duration: o.dur ?? 0.3, ease: o.ease ?? "power3.in", stagger: o.stagger ?? 0 };
    if (o.x !== undefined) v.x = o.x;
    if (o.y !== undefined) v.y = o.y;
    if (o.s !== undefined) v.scale = o.s;
    if (o.r !== undefined) v.rotation = o.r;
    return tl.to(els, v, t);
  };
  // slow camera / world drift: the frame is never still
  HK.drift = (tl, el, t, d, o = {}) =>
    tl.fromTo(el, { x: o.x0 ?? 0, y: o.y0 ?? 0, scale: o.s0 ?? 1, rotation: o.r0 ?? 0 },
      { x: o.x1 ?? 0, y: o.y1 ?? 0, scale: o.s1 ?? 1.035, rotation: o.r1 ?? 0, duration: d, ease: o.ease ?? "sine.inOut" }, t);
  HK.whipIn = (tl, el, t, o = {}) =>
    tl.fromTo(el, { x: o.x ?? 0, y: o.y ?? 460, opacity: 0, filter: "blur(16px)" },
      { x: 0, y: 0, opacity: 1, filter: "blur(0px)", duration: o.dur ?? 0.45, ease: "expo.out" }, t);
  HK.whipOut = (tl, el, t, o = {}) =>
    tl.to(el, { x: o.x ?? 0, y: o.y ?? -460, opacity: 0, filter: "blur(16px)", duration: o.dur ?? 0.24, ease: "power3.in" }, t);
  HK.mark = (tl, el, t, o = {}) => tl.fromTo(el, { scaleX: 0 }, { scaleX: 1, duration: o.dur ?? 0.36, ease: "power2.out" }, t);
  HK.draw = (tl, path, t, dur, o = {}) => {
    const L = path.getTotalLength();
    path.style.strokeDasharray = L.toFixed(1) + " " + (L + 2).toFixed(1);
    // hidden until it starts (a round cap would otherwise leave a dot at the start)
    tl.fromTo(path, { opacity: 0 }, { opacity: 1, duration: 0.01, ease: "none" }, t);
    return tl.fromTo(path, { strokeDashoffset: L }, { strokeDashoffset: 0, duration: dur, ease: o.ease ?? "power2.inOut" }, t);
  };
  HK.shake = (tl, el, t, dur, amp = 7, seed = 11) => {
    const n = Math.max(2, Math.round(dur / 0.05)), r = HK.rng(seed), kf = [];
    for (let i = 0; i < n; i++) {
      const k = 1 - i / n;
      kf.push({ x: (r() * 2 - 1) * amp * k, rotation: (r() * 2 - 1) * amp * 0.14 * k, duration: 0.05, ease: "none" });
    }
    kf.push({ x: 0, rotation: 0, duration: 0.06, ease: "power1.out" });
    return tl.to(el, { keyframes: kf }, t);
  };
  // colour flood from a point
  HK.flood = (tl, el, t, dur, o = {}) => {
    const x = o.x ?? 540, y = o.y ?? 760;
    return tl.fromTo(el, { clipPath: `circle(0px at ${x}px ${y}px)` },
      { clipPath: `circle(${o.r ?? 2300}px at ${x}px ${y}px)`, duration: dur, ease: o.ease ?? "power2.inOut" }, t);
  };

  // ---- torn sheet: a jagged edge sweeps across and leaves the new sheet ----
  // dir: 'rtl' (edge travels right -> left), 'ltr', 'ttb', 'btt'. Rim = paper core along the tear.
  HK.tearIn = (tl, el, t, dur, o = {}) => {
    const dir = o.dir || "rtl", W = 1080, H = 1920, M = 160, N = 72;
    const rnd = HK.rng(o.seed || 7);
    const knots = Array.from({ length: 9 }, () => rnd() * 2 - 1);
    const wander = (v) => {
      const f = v * 8, i = Math.min(7, Math.floor(f)), u0 = f - i, u = u0 * u0 * (3 - 2 * u0);
      return knots[i] + (knots[i + 1] - knots[i]) * u;
    };
    const amp = o.amp ?? 30, fib = o.fib ?? 6, slant = o.slant ?? 90;
    const off = [], rim = [];
    for (let k = 0; k <= N; k++) {
      const v = k / N;
      off.push(wander(v) * amp + (rnd() * 2 - 1) * fib + (v - 0.5) * slant);
      rim.push(8 + rnd() * 9);
    }
    const maxOff = Math.max(...off.map(Math.abs)) + 30;
    const horiz = dir === "rtl" || dir === "ltr";      // the edge is a vertical line moving horizontally
    const L = horiz ? H : W;
    const sign = dir === "rtl" || dir === "btt" ? 1 : -1; // revealed side: +1 = towards the far edge
    const far = horiz ? W : H;
    // integer coordinates: GSAP 3.15 leaves a polygon with one-decimal coordinates un-interpolated
    const poly = (X, extra) => {
      const pts = [];
      const edgeVal = (k) => X + off[k] - sign * extra[k];
      if (horiz) {
        const xf = sign > 0 ? W + M : -M;
        pts.push(`${xf}px ${-M}px`, `${xf}px ${H + M}px`);
        for (let k = N; k >= 0; k--) pts.push(`${Math.round(edgeVal(k))}px ${Math.round(-M + (L + 2 * M) * k / N)}px`);
      } else {
        const yf = sign > 0 ? H + M : -M;
        pts.push(`${W + M}px ${yf}px`, `${-M}px ${yf}px`);
        for (let k = 0; k <= N; k++) pts.push(`${Math.round(-M + (L + 2 * M) * k / N)}px ${Math.round(edgeVal(k))}px`);
      }
      return `polygon(${pts.join(", ")})`;
    };
    const X0 = sign > 0 ? far + M + maxOff : -M - maxOff;
    const X1 = sign > 0 ? -M - maxOff : far + M + maxOff;
    const zero = off.map(() => 0);
    const shade = off.map((_, k) => rim[k] + 9);
    const mk = (bg) => {
      const d = document.createElement("div");
      d.style.cssText = `position:absolute;inset:0;background:${bg};pointer-events:none;`;
      el.parentNode.insertBefore(d, el);
      return d;
    };
    const sh = mk(o.shade || "rgba(10,26,58,0.13)");
    const rm = mk(o.rim || "#EFE7D8");
    const ease = o.ease || "power3.inOut";
    tl.fromTo(sh, { clipPath: poly(X0, shade) }, { clipPath: poly(X1, shade), duration: dur, ease }, t);
    tl.fromTo(rm, { clipPath: poly(X0, rim) }, { clipPath: poly(X1, rim), duration: dur, ease }, t);
    tl.fromTo(el, { clipPath: poly(X0, zero) }, { clipPath: poly(X1, zero), duration: dur, ease }, t);
    tl.set([sh, rm], { opacity: 0 }, t + dur);
    tl.set(el, { clipPath: "none" }, t + dur + 0.01);
    return tl;
  };

  // ---- halftone dot field on a canvas: dots open from a seeded threshold map ----
  HK.dots = (tl, canvas, t, dur, o = {}) => {
    const ctx = canvas.getContext("2d"), W = canvas.width, H = canvas.height, P = o.pitch ?? 40;
    const rnd = HK.rng(o.seed ?? 5), pts = [];
    const cx = o.cx ?? W / 2, cy = o.cy ?? H / 2, maxd = Math.hypot(Math.max(cx, W - cx), Math.max(cy, H - cy));
    for (let j = 0, y = 0; y < H + P; j++, y += P * 0.866) {
      for (let x = j % 2 ? P / 2 : 0; x < W + P; x += P) {
        let th = o.dir === "up" ? 1 - y / H : o.dir === "down" ? y / H : Math.hypot(x - cx, y - cy) / maxd;
        th = th * 0.72 + rnd() * 0.28;
        pts.push([x, y, th]);
      }
    }
    let fill = o.color || "#F59A0A";
    if (o.grad === "orange") {
      // the same 135deg brand gradient as the CSS grounds, so the dots hand over without a seam
      const L = Math.abs(W * Math.sin(Math.PI * 0.75)) + Math.abs(H * Math.cos(Math.PI * 0.75)), dx = 0.7071 * L / 2, dy = 0.7071 * L / 2;
      fill = ctx.createLinearGradient(W / 2 - dx, H / 2 - dy, W / 2 + dx, H / 2 + dy);
      fill.addColorStop(0, "#F8A008"); fill.addColorStop(0.55, "#F28A06"); fill.addColorStop(1, "#F07800");
    }
    const paint = (p) => {
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = fill;
      ctx.beginPath();
      for (const [x, y, th] of pts) {
        const k = Math.max(0, Math.min(1, (p * 1.45 - th * 0.95) / 0.5));
        if (k <= 0.01) continue;
        const rad = k * P * 0.78;
        ctx.moveTo(x + rad, y);
        ctx.arc(x, y, rad, 0, Math.PI * 2);
      }
      ctx.fill();
    };
    const pv = { p: 0 };
    tl.fromTo(pv, { p: 0 }, { p: 1, duration: dur, ease: o.ease ?? "power1.in", onUpdate: () => paint(pv.p) }, t);
    paint(0);
    return tl;
  };

  // ---- Afghanistan, 34 provinces (Natural Earth admin-1) into an <svg> ----
  HK.map = (svg, o = {}) => {
    const M = window.HKMAP, NS = "http://www.w3.org/2000/svg";
    svg.setAttribute("viewBox", `0 0 ${M.w} ${M.h}`);
    const mk = (tag, attrs, parent) => {
      const e = document.createElementNS(NS, tag);
      for (const k in attrs) e.setAttribute(k, attrs[k]);
      (parent || svg).appendChild(e);
      return e;
    };
    let under = null;
    if (o.outline) {
      under = mk("g", { fill: o.outline, stroke: o.outline, "stroke-width": o.ow ?? 14, "stroke-linejoin": "round" });
      M.prov.forEach((p) => mk("path", { d: p.d }, under));
    }
    const g = mk("g", { "stroke-linejoin": "round" });
    const provs = M.prov.map((p) => mk("path", { d: p.d, fill: o.fill ?? "#FFFFFF", stroke: o.stroke ?? "#0B1B3F", "stroke-width": o.sw ?? 1.6 }, g));
    return { provs, under, g, kabul: M.kabul, c: M.prov.map((p) => p.c), names: M.prov.map((p) => p.n), w: M.w, h: M.h };
  };
})();

// the paper grid drifts with film time, so every sheet's grid lines up with the ground's
(function () {
  const VX = -6, VY = 4;
  window.HK.grid = (tl, el, S) => {
    const a = S.s0, b = S.s0 + S.d;
    return tl.fromTo(el, { backgroundPosition: `${(VX * a).toFixed(1)}px ${(VY * a).toFixed(1)}px` },
      { backgroundPosition: `${(VX * b).toFixed(1)}px ${(VY * b).toFixed(1)}px`, duration: S.d, ease: "none" }, 0);
  };
  // jagged split polygons (percent of the box) for a sheet torn in two along y≈at%
  window.HK.splitPolys = (seed, at = 46, amp = 3.2, n = 26) => {
    const r = window.HK.rng(seed), ys = [];
    for (let k = 0; k <= n; k++) ys.push(at + Math.sin(k * 1.3 + r() * 2) * amp * 0.6 + (r() * 2 - 1) * amp * 0.5 + (k / n - 0.5) * 4);
    const edge = ys.map((y, k) => `${(k / n * 100).toFixed(2)}% ${y.toFixed(2)}%`);
    const top = `polygon(0% 0%, 100% 0%, ${edge.slice().reverse().join(", ")})`;
    const bot = `polygon(${edge.join(", ")}, 100% 100%, 0% 100%)`;
    return { top, bot };
  };
})();

// a printed orange paper arrow (white scissor edge) whose TIP sits at (x, y), pointing along `ang` degrees
(function () {
  let n = 0;
  window.HK.arrow = (parent, x, y, ang, o = {}) => {
    const W = o.w ?? 230, H = o.h ?? 74, id = (o.id ?? "hka") + n++;
    const d = document.createElement("div");
    d.style.cssText = `position:absolute;left:${x - W}px;top:${y - H / 2}px;width:${W}px;height:${H}px;`;
    const sx = W / 230, sy = H / 74;
    const p = `M${6 * sx} ${26 * sy} H${150 * sx} V${8 * sy} L${224 * sx} ${37 * sy} L${150 * sx} ${66 * sy} V${48 * sy} H${6 * sx} Z`;
    d.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" style="overflow:visible"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1">` +
      `<stop offset="0" stop-color="${o.c0 ?? "#F8A008"}"/><stop offset="1" stop-color="${o.c1 ?? "#F07800"}"/></linearGradient></defs>` +
      `<path d="${p}" fill="#FFFFFF" stroke="#FFFFFF" stroke-width="12" stroke-linejoin="round"/><path d="${p}" fill="url(#${id})"/></svg>`;
    parent.appendChild(d);
    window.gsap.set(d, { rotation: ang, transformOrigin: `${W}px ${H / 2}px` });
    return d;
  };
  // ---- sound-cue registry: each helper call is logged in film time (read only by tools/cues.mjs) ----
  const HK = window.HK, r3 = (x) => Math.round(x * 1000) / 1000;
  const log = (k, t, x = {}) => { if (window.__hkCueLog) window.__hkCueLog.push(Object.assign({ k, t: r3((HK._s0 || 0) + t), sc: HK._id }, x)); };
  HK.cue = log;
  const wrap = (name, f) => { const g = HK[name]; HK[name] = function () { const r = g.apply(this, arguments); f.apply(this, arguments); return r; }; };
  wrap("stamp", (tl, el, t, o = {}) => log("stamp", t, { big: (o.from ?? 1.3) >= 1.5 }));
  wrap("land", (tl, el, t) => log("land", t));
  wrap("whipIn", (tl, el, t) => log("whipIn", t));
  wrap("whipOut", (tl, el, t) => log("whipOut", t));
  wrap("tearIn", (tl, el, t, dur) => log("tear", t, { dur }));
  wrap("draw", (tl, p, t, dur) => log("draw", t, { dur }));
  wrap("shake", (tl, el, t, dur) => log("shake", t, { dur }));
  wrap("flood", (tl, el, t, dur) => log("flood", t, { dur }));
  wrap("mark", (tl, el, t) => log("mark", t));
  wrap("wordsAt", (tl, els, times) => times.forEach((v) => log("word", Math.max(0, v - 0.04))));
  wrap("words", (tl, els, t) => log("word", t));
  wrap("out", (tl, els, t) => log("out", t));
})();
