/* BunyanCode motion kit: a luminous pointer that performs every action, a keyed 3D camera with velocity blur,
   captions and kinetic type. All times passed to the kit are absolute film seconds. Everything is a pure function of time. */
(function () {
  const BK = (window.BK = {}), D = window.BKD, NS = "http://www.w3.org/2000/svg";
  const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, p) => a + (b - a) * p;
  const E = (BK.E = {
    lin: (x) => x, quint: (x) => x * x * x * (x * (6 * x - 15) + 10), out: (x) => 1 - Math.pow(1 - x, 4), out5: (x) => 1 - Math.pow(1 - x, 6), in3: (x) => x * x * x, in4: (x) => x * x * x * x,
    io: (x) => (x < 0.5 ? 8 * x ** 4 : 1 - Math.pow(-2 * x + 2, 4) / 2), back: (x) => 1 + 2.3 * Math.pow(x - 1, 3) + 1.3 * Math.pow(x - 1, 2),
  });
  BK.cl = cl; BK.mix = mix; BK.p = (t, a, d, e = E.quint) => e(cl((t - a) / d));
  BK.rng = (seed) => { let s = seed >>> 0 || 1; return () => (s = (Math.imul(1664525, s) + 1013904223) >>> 0) / 4294967296; };
  const LG = {
    g: "729,447 1199,447 1361,609 1361,812 1199,980 1361,1137 1361,1300 1173,1165 877,1165 1130,982 877,794 1173,794 1173,683 739,683 570,609",
    n: "570,609 739,683 739,1273 570,1395", m: "739,1273 1173,1273 1173,1165 1361,1300 1186,1484 663,1484 570,1395",
    w: "739,683 1173,683 1173,794 877,794 1130,982 877,1165 1173,1165 1173,1273 739,1273",
    a: "857,911 857,944 804,982 857,1020 857,1053 767,994 767,971", s: "930,896 954,896 891,1068 866,1068", b: "964,911 1054,971 1054,994 964,1053 964,1020 1018,982 964,944",
  };
  BK.LG = LG;
  BK.mark = (p) => { const o = (k, c) => `<polygon class="lg-${k}" points="${LG[k]}" fill="${c}"/>`;
    return `<svg class="mark" viewBox="550 427 831 1077" style="overflow:visible;display:block;width:100%;height:100%">${o("w", "#fff")}${o("n", "#0a5b6b")}${o("g", "#009458")}${o("m", "#0fe8b3")}${o("a", "#013543")}${o("s", "#009458")}${o("b", "#009458")}</svg>`; };
  BK.icon = (n) => (window.BKI[n] || (console.warn("no icon " + n), "")).replace("<svg", '<svg class="ic"');
  const PTR = `<path d="M4 4 L63 26.5 L38.5 37 L27.5 62 Z" stroke-linejoin="round"/>`;

  BK.begin = (id) => {
    const [s0, d] = D.sc[id], R = document.querySelector('[data-composition-id="' + id + '"]'), tl = gsap.timeline({ paused: true });
    const S = { id, s0, d, end: s0 + d, tl, R }, q = (e) => (typeof e === "string" ? R.querySelector(e) : e), qa = (e) => (typeof e === "string" ? Array.from(R.querySelectorAll(e)) : e.length === undefined || e.nodeType ? [e] : Array.from(e));
    S.q = q; S.qa = qa;
    const cue = (S.cue = (k, t, x) => { if (window.__bkCues) window.__bkCues.push(Object.assign({ k, t: +t.toFixed(3), sc: id }, x)); });
    qa("[data-ic]").forEach((e) => (e.innerHTML = BK.icon(e.dataset.ic))); qa("[data-mark]").forEach((e) => (e.innerHTML = BK.mark()));
    // tweens on absolute time; only the first tween of an element renders its start state immediately
    const seen = new Map();
    S.f = (els, from, to, t, dur = 0.6, ease = "expo.out", stag = 0) => { if ("rotationX" in from || "rotationY" in from || "z" in from) { from = Object.assign({ transformPerspective: 1500 }, from); to = Object.assign({ transformPerspective: 1500 }, to); } qa(els).forEach((el, i) => {
      const ks = Object.keys(from).map((k) => (k === "autoAlpha" ? "opacity" : k)), had = seen.get(el) || new Set(), first = !ks.some((k) => had.has(k)); ks.forEach((k) => had.add(k)); seen.set(el, had);
      tl.fromTo(el, from, Object.assign({ duration: dur, ease, immediateRender: first }, to), Math.max(0, t + i * stag - s0)); }); return S; };
    S.set = (els, v, t) => { qa(els).forEach((el) => tl.set(el, v, t - s0)); return S; };
    S.fade = (els, t, dur = 0.25, stag = 0) => S.f(els, { opacity: 1 }, { opacity: 0 }, t, dur, "power2.in", stag);
    // ---- camera
    const cam = q(".cam"), world = q(".world"); let C0 = { x: 960, y: 540, s: 1, r: 0, rx: 0, ry: 0 }, CK = [], drift = 1;
    S.cam = (start, keys, o = {}) => { C0 = Object.assign(C0, start); CK = keys; drift = o.drift ?? 1; keys.forEach((k) => { if (k[1] <= 0.62 && k[4] !== 0) cue(k[4] || "whoosh", k[0] + k[1] * 0.45); }); return S; };
    const camAt = (S.camAt = (t) => { let c = C0; for (const k of CK) { if (t <= k[0]) break; const p = (k[3] || E.io)(cl((t - k[0]) / k[1])), n = {}; for (const a in C0) { const to = k[2][a] ?? c[a]; n[a] = a === "s" ? c.s * Math.pow(to / c.s, p) : mix(c[a], to, p); } c = n; }
      const w = drift; return { x: c.x + w * 7 * Math.sin(t * 0.9) / c.s, y: c.y + w * 5 * Math.cos(t * 0.71) / c.s, s: c.s, r: c.r + w * 0.12 * Math.sin(t * 0.5), rx: c.rx, ry: c.ry }; });
    const rad = Math.PI / 180;
    const proj = (S.proj = (px, py, t, pz = 0) => { const c = camAt(t); let x = (px - c.x) * c.s, y = (py - c.y) * c.s, z = pz * c.s; const a = c.r * rad, b = c.ry * rad, g = c.rx * rad;
      [x, y] = [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]; [x, z] = [x * Math.cos(b) + z * Math.sin(b), -x * Math.sin(b) + z * Math.cos(b)]; [y, z] = [y * Math.cos(g) - z * Math.sin(g), y * Math.sin(g) + z * Math.cos(g)];
      const w = 1600 / (1600 - z); return [960 + x * w, 540 + y * w]; });
    let fe = null; if (world) { const sv = document.createElementNS(NS, "svg"); sv.setAttribute("style", "position:absolute;width:0;height:0"); sv.innerHTML = `<filter id="mb-${id}" x="-15%" y="-15%" width="130%" height="130%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="0 0" edgeMode="none"/></filter>`; R.appendChild(sv); fe = sv.querySelector("feGaussianBlur"); }
    const frames = []; S.frame = (fn) => { frames.push(fn); return S; };
    const drawCam = (t) => { if (!cam) return; const c = camAt(t); cam.style.transform = `translate(960px,540px) rotateX(${c.rx.toFixed(3)}deg) rotateY(${c.ry.toFixed(3)}deg) rotateZ(${c.r.toFixed(3)}deg) scale3d(${c.s.toFixed(5)},${c.s.toFixed(5)},${c.s.toFixed(5)}) translate(${(-c.x).toFixed(2)}px,${(-c.y).toFixed(2)}px)`;
      const a = camAt(t - 1 / 120), b = camAt(t + 1 / 120), vx = Math.abs(b.x - a.x) * c.s, vy = Math.abs(b.y - a.y) * c.s, z = Math.abs(b.s / a.s - 1) * 300;
      let sx = Math.max(0, vx - 5) * 0.34 + Math.max(0, z - 3) * 0.55, sy = Math.max(0, vy - 5) * 0.34 + Math.max(0, z - 3) * 0.55; sx = Math.min(sx, 60); sy = Math.min(sy, 60);
      if (sx + sy < 0.6) world.style.filter = "none"; else { fe.setAttribute("stdDeviation", sx.toFixed(2) + " " + sy.toFixed(2)); world.style.filter = `url(#mb-${id})`; } };
    // ---- pointer
    S.pointer = (o, keys) => { // o:{x,y,scr,tag,lit(time it turns luminous),you,scale,in,out}; keys:[arrive, dur, x, y, {click, scr, arc, z}]
      let host = q(".curs"); if (!host) { host = document.createElement("div"); host.className = "curs"; R.appendChild(host); }
      const el = document.createElement("div"), u = id + (o.you ? "y" : "m") + host.children.length; el.className = "ptr";
      el.innerHTML = `<div class="halo"></div><svg viewBox="0 0 74 74"><defs><linearGradient id="pg${u}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".5" stop-color="#a9ffe9"/><stop offset="1" stop-color="#12e2b0"/></linearGradient></defs><g class="po" fill="#06161c" stroke="#fff" stroke-width="4">${PTR}</g><g class="pl" fill="url(#pg${u})" stroke="#eafff9" stroke-width="2" style="filter:drop-shadow(0 0 13px rgba(15,232,179,.85))">${PTR}</g></svg><div class="tag${o.you ? " you" : ""}">${o.tag || "BunyanCode"}</div>`;
      host.appendChild(el); const g = (c) => el.querySelector(c), halo = g(".halo"), po = g(".po"), pl = g(".pl"), tag = g(".tag"), svg = g("svg");
      const clicks = keys.filter((k) => k[4] && k[4].click).map((k) => { const b = document.createElement("div"); b.className = "ptr"; b.innerHTML = '<div class="flare"></div><div class="core"></div><div class="ring"></div>'; host.insertBefore(b, el); if (o.you) b.style.filter = "hue-rotate(28deg)"; cue("click", k[0], { hard: k[4].click === 2 }); return { t: k[0], b, big: k[4].click === 2, k }; });
      const pos = (S["pos" + (o.you ? "2" : "")] = (t) => { let pt = o.scr ? [o.x, o.y] : proj(o.x, o.y, t); for (const k of keys) { const t0 = k[0] - k[1]; if (t <= t0) break; const p = (k[4] && k[4].e ? k[4].e : E.quint)(cl((t - t0) / k[1])), to = k[4] && k[4].scr ? [k[2], k[3]] : proj(k[2], k[3], t, (k[4] && k[4].z) || 0), dx = to[0] - pt[0], dy = to[1] - pt[1], ar = (k[4] && k[4].arc !== undefined ? k[4].arc : 0.1) * Math.sin(Math.PI * p); pt = [pt[0] + dx * p - dy * ar, pt[1] + dy * p + dx * ar]; } return pt; });
      frames.push((t) => { const p = pos(t), v = pos(t - 1 / 60), sp = Math.hypot(p[0] - v[0], p[1] - v[1]); let sc = (o.scale || 1.12); let gl = 0;
        for (const c of clicks) { const e = t - c.t; if (e > -0.09 && e < 0.3) sc *= e < 0 ? mix(1, 0.83, cl((e + 0.09) / 0.09)) : mix(0.83, 1, E.back(cl(e / 0.3))); const on = e >= -0.02 && e < 0.62; c.b.style.display = on ? "block" : "none";
          if (on) { gl = Math.max(gl, 1 - e / 0.6); const at = c.k[4].scr ? [c.k[2], c.k[3]] : proj(c.k[2], c.k[3], t, c.k[4].z || 0), m = c.big ? 1.7 : 1, x = cl(e / 0.6), h = c.b.children; c.b.style.transform = `translate(${at[0]}px,${at[1]}px)`; h[2].style.transform = `scale(${(0.18 + E.out(x) * 0.95) * m})`; h[2].style.opacity = (1 - x) * 0.95; h[0].style.transform = `scaleX(${(0.25 + E.out(cl(e / 0.3))) * m})`; h[0].style.opacity = Math.pow(1 - x, 2.2); h[1].style.transform = `scale(${(0.7 + x * 0.9) * m})`; h[1].style.opacity = Math.pow(1 - x, 2.6); } }
        const vis = cl((t - (o.in ?? -1)) / 0.15) * (1 - cl((t - (o.out ?? 1e9)) / 0.15)); const L = o.you ? 0 : o.lit === undefined ? 1 : BK.p(t, o.lit, 0.22);
        el.style.opacity = vis; el.style.display = vis > 0 ? "block" : "none"; el.style.transform = `translate(${p[0].toFixed(2)}px,${p[1].toFixed(2)}px) scale(${sc.toFixed(4)})`; po.style.opacity = 1 - L; pl.style.opacity = L; halo.style.opacity = L * (0.75 + gl * 0.9);
        const sh = cl((sp - 14) / 90), T = o.you ? cl((t - (o.in ?? -1) - 0.15) / 0.25) : L; tag.style.opacity = o.notag ? 0 : T; const fl = (o.you ? 0 : 1) * BK.E.quint(cl((p[0] - 1615) / 90)) * (S.noflip ? 0 : 1); tag.style.transform = `translate(${-(p[0] - v[0]) * 0.5 - fl * 235}px,${-(p[1] - v[1]) * 0.5}px) scale(${mix(0.4, 1, E.back(T))})`; tag.style.transformOrigin = "0 0";
        el.style.filter = sh > 0.02 ? `blur(${(sh * 5).toFixed(2)}px)` : "none"; });
      return S; };
    // ---- captions: kicker, title and one point at a time
    S.caption = (o) => { const fix = q(".fix"), L = o.side === "l", sh = document.createElement("div"), c = document.createElement("div"); sh.className = "capsh " + (o.shade || (L ? "l" : "r")); c.className = "cap ps" + (L ? " lft" : "");
      c.innerHTML = `<div class="k">${o.en}</div><div class="t"><span style="display:inline-block">${o.ps}</span></div><div class="b">${o.pts.map((x) => `<div><i class="brick"></i><span>${x}</span></div>`).join("")}</div>`; fix.appendChild(sh); fix.appendChild(c);
      const t0 = o.t, [k, t, b] = c.children, xd = L ? -70 : 70; S.f(sh, { opacity: 0 }, { opacity: 1 }, t0 - 0.25, 0.6, "power2.out");
      S.f(k, { opacity: 0, x: xd }, { opacity: 1, x: 0 }, t0, 0.55); S.f(t.firstChild, { opacity: 0, y: 64, filter: "blur(14px)", rotationX: -50, transformPerspective: 900 }, { opacity: 1, y: 0, filter: "blur(0px)", rotationX: 0 }, t0 + 0.08, 0.62);
      cue("cap", t0 + 0.1);
      Array.from(b.children).forEach((e, i) => { const a = o.at[i], z = o.at[i + 1] ?? o.out; S.f(e, { opacity: 0, y: 34, filter: "blur(6px)" }, { opacity: 1, y: 0, filter: "blur(0px)" }, a, 0.36, "power4.out"); S.f(e.firstChild, { scaleX: 0.1 }, { scaleX: 1 }, a, 0.4, "back.out(2)"); if (i < o.at.length - 1) { const z2 = o.at[i + 2] ?? o.out; S.f(e, { opacity: 1, y: 0, scale: 1 }, { opacity: 0.62, y: 66, scale: 0.8 }, z - 0.06, 0.32, "power3.out"); S.f(e, { opacity: 0.62, y: 66 }, { opacity: 0, y: 84 }, z2 - 0.14, 0.14, "power2.in"); } else S.f(e, { opacity: 1, y: 0 }, { opacity: 0, y: -26 }, z - 0.14, 0.14, "power2.in"); cue("point", a); });
      S.f([k, t], { autoAlpha: 1 }, { autoAlpha: 0 }, o.out - 0.16, 0.16, "power2.in"); return S; };
    // ---- kinetic words: each <b> of the element
    S.words = (el, ts, fx = "rise", dur = 0.6) => { qa(q(el).querySelectorAll("b")).forEach((b, i) => { b.style.display = "inline-block"; const t = Array.isArray(ts) ? ts[i] : ts + i * 0.09;
      const F = { rise: [{ opacity: 0, y: 90, rotationX: -70, transformPerspective: 900, filter: "blur(10px)" }, { opacity: 1, y: 0, rotationX: 0, filter: "blur(0px)" }, "expo.out"], slam: [{ opacity: 0, scale: 2.3, filter: "blur(16px)" }, { opacity: 1, scale: 1, filter: "blur(0px)" }, "power4.out"], blur: [{ opacity: 0, filter: "blur(22px)", x: 40 }, { opacity: 1, filter: "blur(0px)", x: 0 }, "power3.out"], side: [{ opacity: 0, x: 220, skewX: -16, filter: "blur(12px)" }, { opacity: 1, x: 0, skewX: 0, filter: "blur(0px)" }, "expo.out"] }[fx]; S.f(b, F[0], F[1], t, dur, F[2]); cue("word", t); }); return S; };
    S.canvas = (sel, fn) => { const c = q(sel), g = c.getContext("2d"); frames.push((t) => { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); fn(g, t, c.width, c.height); }); return S; };
    // builders: element in the camera world, wires that draw themselves, pops and packets
    S.mk = (cls, html = "", st = "", host) => { const e = document.createElement("div"); e.className = cls; e.style.cssText = "position:absolute;" + st; e.innerHTML = html; (host ? q(host) : cam).appendChild(e); e.querySelectorAll("[data-ic]").forEach((x) => (x.innerHTML = BK.icon(x.dataset.ic))); e.querySelectorAll("[data-mark]").forEach((x) => (x.innerHTML = BK.mark())); return e; };
    S.box = (cls, x, y, w, h, html = "", host) => S.mk(cls, html, `left:${x}px;top:${y}px;width:${w}px;height:${h}px`, host);
    let ws = null; S.wire = (d, t, dur = 0.5, o = {}) => { if (!ws || o.fresh) { ws = document.createElementNS(NS, "svg"); ws.setAttribute("style", "left:0;top:0;width:10px;height:10px;overflow:visible"); (o.host ? q(o.host) : cam).appendChild(ws); }
      const g = document.createElementNS(NS, "g"); g.innerHTML = `<path d="${d}" fill="none" stroke="${o.c || "#0fe8b3"}" stroke-opacity=".22" stroke-width="${(o.w || 4) * 3}" stroke-linecap="round" pathLength="1" stroke-dasharray="1 2"/><path d="${d}" fill="none" stroke="${o.c || "#0fe8b3"}" stroke-width="${o.w || 4}" stroke-linecap="round" pathLength="1" stroke-dasharray="1 2"/>${o.pk === 0 ? "" : '<circle r="7" fill="#eafff9"/><circle r="7" fill="#eafff9"/>'}`; ws.appendChild(g);
      const P = g.querySelectorAll("path"), C = g.querySelectorAll("circle"), L = P[1].getTotalLength(), sp = (o.sp || 420) / L; frames.push((T) => { const v = BK.p(T, t, dur, o.e || E.quint), a = v <= 0 ? 0 : 1 - BK.p(T, o.out ?? 1e9, 0.25, E.lin); g.style.opacity = a; P.forEach((x) => x.setAttribute("stroke-dashoffset", (1 - v).toFixed(4))); C.forEach((c, i) => { const u = (((T - t - dur) * sp + i * 0.5) % 1 + 1) % 1, on = T > t + dur; const pt = P[1].getPointAtLength((o.rev ? 1 - u : u) * L); c.setAttribute("cx", pt.x); c.setAttribute("cy", pt.y); c.setAttribute("opacity", on ? Math.sin(Math.PI * u) : 0); }); }); return g; };
    S.pop = (els, t, o = {}) => { S.f(els, { opacity: 0, scale: o.s ?? 0.55, y: o.y ?? 40, filter: "blur(10px)" }, { opacity: 1, scale: 1, y: 0, filter: "blur(0px)" }, t, o.d || 0.5, o.e || "back.out(1.5)", o.g || 0); if (o.cue !== 0) { const n = qa(els).length; for (let i = 0; i < Math.min(n, 6); i++) cue(o.cue || "pop", t + i * (o.g || 0), { i }); } return S; };
    S.fly = (els, from, t, d = 0.6, e = "power4.out", g = 0) => { const to = {}; for (const k in from) to[k] = k === "scale" || k === "opacity" ? 1 : k === "filter" ? "blur(0px)" : 0; to.opacity = 1; return S.f(els, Object.assign({ opacity: 0 }, from), to, t, d, e, g); };
    S.gone = (els, t, to = {}, d = 0.35, e = "power3.in") => { const from = { }; for (const k in to) from[k] = k === "scale" ? 1 : k === "filter" ? "blur(0px)" : 0; return S.f(els, Object.assign({ opacity: 1 }, from), Object.assign({ opacity: 0 }, to), t, d, e); };
    // the owner's clean picture as a set piece; sits on the dark stage with soft edges
    S.hero = (n, x, y, w, h = w, pos) => S.mk("hero", `<img src="assets/img/h_${n}.jpg" alt=""/>`, `left:${x}px;top:${y}px;width:${w}px;height:${h}px` + (pos ? `;object-position:${pos}` : ""));
    S.done = () => { const px = { _t: 0, get t() { return this._t; }, set t(v) { this._t = v; const T = v + s0; drawCam(T); for (const f of frames) f(T); } };
      tl.fromTo(px, { t: 0 }, { t: d, duration: d, ease: "none" }, 0); px.t = 0; window.__timelines[id] = tl; return S; };
    return S;
  };
  BK.cam = E;
})();
