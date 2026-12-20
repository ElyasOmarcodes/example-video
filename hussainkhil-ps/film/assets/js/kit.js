/* Hindukush Ghag — motion kit for the light 3D-window explainer.
   Windows live in a perspective stage: they fly in from depth, float for the shot, and fly past the camera.
   Every move is a pure function of timeline time: seeded tables, fromTo tweens, no clocks, no repeats. */
(function () {
  const D = window.HKD;
  const HK = (window.HK = {});
  const r3 = (x) => Math.round(x * 1000) / 1000;
  const q = (el) => (typeof el === "string" ? document.querySelector(el) : el);
  const qa = (s, root) => Array.from((root || document).querySelectorAll(s));
  HK.lead = D.lead;
  HK.q = q; HK.qa = qa;
  HK.scene = (id) => {
    const s0 = D.sc[id][0], d = D.sc[id][1], n = D.sc[id][2] ?? d;
    HK._s0 = s0; HK._id = id;
    return { s0, d, n, w: (i) => r3(D.w[i][1] - s0), e: (i) => r3(D.w[i][2] - s0), v: (t) => r3(D.lead + t - s0) };
  };
  HK.rng = (seed) => {
    let s = seed >>> 0 || 1;
    return () => (s = (Math.imul(1664525, s) + 1013904223) >>> 0) / 4294967296;
  };
  const log = (k, t, x = {}) => { if (window.__hkCueLog) window.__hkCueLog.push(Object.assign({ k, t: r3((HK._s0 || 0) + t), sc: HK._id }, x)); };
  HK.cue = log;

  // ---------- build-time decoration (no timed elements are created here) ----------
  const XH = '<svg viewBox="-150 -150 300 300"><g class="xr"><circle r="112" fill="none" stroke="#E0262B" stroke-width="5"/>' +
    '<circle r="84" fill="none" stroke="#E0262B" stroke-width="3" stroke-dasharray="18 12" opacity=".85"/></g>' +
    '<path d="M0-148V-92M0 148V92M-148 0H-92M148 0H92" stroke="#E0262B" stroke-width="6" stroke-linecap="round"/>' +
    '<circle class="xd" r="9" fill="#E0262B"/></svg>';
  HK.deco = (root) => {
    qa(".win", root).forEach((w) => {
      if (w.classList.contains("nobar") || w.querySelector(".bar")) return;
      const b = document.createElement("div");
      b.className = "bar";
      b.innerHTML = "<i></i><i></i><i></i><b>" + (w.dataset.label || "") + "</b>";
      w.prepend(b);
    });
    qa(".xh", root).forEach((x) => { if (!x.firstChild) x.innerHTML = XH; });
    // headlines built from the script's own words: data-ws="a-b", accents data-ac="i,j", kicker data-k
    qa(".head[data-ws]", root).forEach((h) => {
      if (h.querySelector("span")) return;
      const [a, b] = h.dataset.ws.split("-").map(Number), ac = (h.dataset.ac || "").split(",").filter(Boolean).map(Number);
      let html = h.dataset.k ? `<span class="k" data-w="k">${h.dataset.k}</span>` : "";
      for (let i = a; i <= b; i++) {
        const w = D.w[i][0];
        html += (ac.includes(i) ? `<span data-w="${i}"><span class="ac">${w}</span></span>` : `<span data-w="${i}">${w}</span>`) + (i < b ? " " : "");
      }
      h.innerHTML = html;
    });
    qa(".head .ac", root).forEach((a) => { if (!a.querySelector("u")) a.appendChild(document.createElement("u")); });
  };

  // ---------- windows ----------
  HK.pose = (el) => ({ rotationX: +el.dataset.rx || 0, rotationY: +el.dataset.ry || 0, rotation: +el.dataset.rz || 0, z: +el.dataset.z || 0, b: +el.dataset.blur || 0 });
  // enter from depth, float until tOut, then leave (o.out: "front" | "back" | "left" | "right" | "none")
  HK.win = (tl, el, tIn, tOut, o = {}) => {
    el = q(el);
    const p = HK.pose(el), dur = o.dur ?? 0.85, sp = o.spin ?? 24;
    const fin = { opacity: 1, x: 0, y: 0, z: p.z, rotationX: p.rotationX, rotationY: p.rotationY, rotation: p.rotation, filter: `blur(${p.b}px)` };
    const from = o.from === "left" ? { x: -900, rotationY: p.rotationY - 40 } : o.from === "right" ? { x: 900, rotationY: p.rotationY + 40 }
      : o.from === "bottom" ? { y: 900, rotationX: p.rotationX - 30 } : o.from === "top" ? { y: -900, rotationX: p.rotationX + 30 }
      : { z: p.z - (o.depth ?? 900), rotationY: p.rotationY + sp, rotationX: p.rotationX + 10, y: 80 };
    tl.fromTo(el, Object.assign({}, fin, { opacity: 0, filter: "blur(16px)" }, from), Object.assign({}, fin, { duration: dur, ease: o.ease ?? "expo.out" }), tIn);
    log("whoosh", tIn, { soft: !!o.soft });
    // the float: the frame is never still
    const f0 = tIn + dur, f1 = Math.max(f0 + 0.2, tOut);
    const amp = o.amp ?? 1, rnd = HK.rng((p.rotationY * 97 + p.z * 13 + tIn * 1000) | 0);
    tl.fromTo(el, { y: 0, rotationY: p.rotationY, rotationX: p.rotationX },
      { y: (-10 - rnd() * 10) * amp, rotationY: p.rotationY + (rnd() < 0.5 ? -1 : 1) * (2 + rnd() * 2) * amp,
        rotationX: p.rotationX + (rnd() - 0.5) * 3 * amp, duration: f1 - f0, ease: "sine.inOut" }, f0);
    if (o.out === "none" || tOut === undefined) return;
    HK.winOut(tl, el, tOut, o);
  };
  HK.winOut = (tl, el, t, o = {}) => {
    el = q(el);
    const p = HK.pose(el), m = o.out ?? "front";
    const to = m === "back" ? { z: p.z - 700, opacity: 0, filter: "blur(14px)" }
      : m === "left" ? { x: -1000, rotationY: p.rotationY - 35, opacity: 0, filter: "blur(10px)" }
      : m === "right" ? { x: 1000, rotationY: p.rotationY + 35, opacity: 0, filter: "blur(10px)" }
      : m === "down" ? { y: 1100, rotationX: p.rotationX - 25, opacity: 0, filter: "blur(10px)" }
      : { z: p.z + 520, rotationY: p.rotationY - 16, y: -40, opacity: 0, filter: "blur(18px)" };
    tl.to(el, Object.assign(to, { duration: o.outDur ?? 0.38, ease: "power3.in" }), t);
    if (!o.silent) log("out", t);
  };
  // a camera move on the whole stage
  HK.cam = (tl, el, t, d, o = {}) =>
    tl.fromTo(q(el), { x: o.x0 ?? 0, y: o.y0 ?? 0, scale: o.s0 ?? 1, rotation: o.r0 ?? 0 },
      { x: o.x1 ?? 0, y: o.y1 ?? 0, scale: o.s1 ?? 1.04, rotation: o.r1 ?? 0, duration: d, ease: o.ease ?? "sine.inOut" }, t);
  // slow inner push on a picture (Ken Burns)
  HK.push = (tl, el, t, d, o = {}) =>
    tl.fromTo(q(el), { scale: o.s0 ?? 1.02, x: o.x0 ?? 0, y: o.y0 ?? 0 }, { scale: o.s1 ?? 1.12, x: o.x1 ?? 0, y: o.y1 ?? 0, duration: d, ease: "none" }, t);

  // ---------- headline: words appear as they are spoken ----------
  HK.head = (tl, el, S, o = {}) => {
    el = q(el);
    const sp = qa("span[data-w]", el);
    sp.forEach((s, k) => {
      const t = Math.max(o.min ?? 0, (s.dataset.w === "k" ? (o.t0 ?? 0) : S.w(+s.dataset.w)) - 0.06);
      tl.fromTo(s, { opacity: 0, y: 26, filter: "blur(10px)" }, { opacity: 1, y: 0, filter: "blur(0px)", duration: 0.34, ease: "expo.out" }, t);
      const u = s.querySelector("u");
      if (u) tl.fromTo(u, { scaleX: 0 }, { scaleX: 1, duration: 0.42, ease: "power3.out" }, t + 0.18);
      if (k === 0) log("head", t);
      log("word", t);
    });
    const kk = el.querySelector(".k");
    if (kk && !kk.dataset.w) tl.fromTo(kk, { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.4, ease: "expo.out" }, Math.max(0, (o.t0 ?? 0)));
  };
  HK.headOut = (tl, el, t) => {
    el = q(el);
    tl.to(el, { opacity: 0, y: -30, filter: "blur(12px)", duration: 0.3, ease: "power3.in" }, t);
  };

  // ---------- labels ----------
  HK.pop = (tl, el, t, o = {}) => {
    tl.fromTo(q(el), { opacity: 0, scale: 0.6, y: o.y ?? 24, filter: "blur(8px)" },
      { opacity: 1, scale: 1, y: 0, filter: "blur(0px)", duration: o.dur ?? 0.5, ease: "back.out(1.7)" }, t);
    log("click", t);
  };
  HK.fade = (tl, el, t, o = {}) =>
    tl.fromTo(q(el), { opacity: 0, y: o.y ?? 20, filter: "blur(8px)" }, { opacity: 1, y: 0, filter: "blur(0px)", duration: o.dur ?? 0.45, ease: "expo.out" }, t);
  HK.out = (tl, els, t, o = {}) =>
    tl.to(typeof els === "string" ? qa(els) : els, { opacity: 0, y: o.y ?? -20, scale: o.s ?? 1, filter: "blur(10px)", duration: o.dur ?? 0.3, ease: "power3.in", stagger: o.stagger ?? 0 }, t);
  HK.stamp = (tl, el, t, o = {}) => {
    const r = o.rot ?? -4;
    tl.fromTo(q(el), { opacity: 0, scale: o.from ?? 1.8, rotation: r - 8 }, { opacity: 1, scale: 1, rotation: r, duration: 0.3, ease: "power4.out" }, t);
    log("stamp", t, { red: !!o.red });
  };
  HK.draw = (tl, path, t, dur, o = {}) => {
    path = q(path);
    const L = path.getTotalLength();
    path.style.strokeDasharray = L.toFixed(1) + " " + (L + 2).toFixed(1);
    tl.fromTo(path, { opacity: 0 }, { opacity: 1, duration: 0.01, ease: "none" }, t);
    tl.fromTo(path, { strokeDashoffset: L }, { strokeDashoffset: 0, duration: dur, ease: o.ease ?? "power2.inOut" }, t);
    if (!o.silent) log("draw", t, { dur });
  };
  // the red crosshair locks on, then its dashed ring keeps turning until tEnd
  HK.lock = (tl, el, t, tEnd, o = {}) => {
    el = q(el);
    tl.fromTo(el, { opacity: 0, scale: 2.3, rotation: -70 }, { opacity: 1, scale: o.s ?? 1, rotation: 0, duration: 0.7, ease: "expo.out" }, t);
    const r = el.querySelector(".xr"), d = el.querySelector(".xd");
    tl.fromTo(r, { rotation: 0, svgOrigin: "0 0" }, { rotation: 140, svgOrigin: "0 0", duration: Math.max(0.5, tEnd - t), ease: "none" }, t);
    for (let k = 0; k < 3; k++) tl.fromTo(d, { scale: 1, svgOrigin: "0 0" }, { scale: 1.9, svgOrigin: "0 0", duration: 0.12, ease: "power2.out", yoyo: true, repeat: 1 }, t + 0.62 + k * 0.32);
    log("lock", t);
  };
  // a horizontal shake (impact)
  HK.shake = (tl, el, t, dur = 0.3, amp = 9) => {
    // xPercent, so it never fights a camera move on x; fromTo keeps every frame seek-safe
    const n = 6, W = q(el).offsetWidth || 1080;
    let prev = 0;
    for (let k = 0; k <= n; k++) {
      const v = k === n ? 0 : ((k % 2 ? -1 : 1) * amp * (1 - k / n) * 100) / W;
      tl.fromTo(q(el), { xPercent: prev }, { xPercent: v, duration: dur / n, ease: "none", immediateRender: false }, t + (k * dur) / n);
      prev = v;
    }
  };
  // a value counts / a bar fills
  HK.fill = (tl, el, t, dur, o = {}) =>
    tl.fromTo(q(el), { scaleX: o.from ?? 0 }, { scaleX: o.to ?? 1, duration: dur, ease: o.ease ?? "power2.inOut" }, t);

  // ---------- pixel-block wipe (the references' transition, in orange and white) ----------
  // cover in, hold, then reveal; the squares sweep diagonally from the top-right (RTL reading start)
  HK.pix = (tl, el, t, o = {}) => {
    el = q(el);
    const C = 18, R = 32, rnd = HK.rng(o.seed ?? 7);
    if (!el.firstChild) {
      let h = "";
      for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
        const v = rnd();
        const col = v < 0.55 ? "#F59A0A" : v < 0.8 ? "#F07800" : v < 0.93 ? "#FFFFFF" : "#FBD28A";
        h += `<i style="left:${c * 60}px;top:${r * 60}px;background:${col}"></i>`;
      }
      el.innerHTML = h;
    }
    const sq = qa("i", el), rr = HK.rng((o.seed ?? 7) + 101);
    sq.forEach((s, k) => {
      const c = k % C, r = (k / C) | 0;
      const dl = ((C - 1 - c) / C) * 0.22 + (r / R) * 0.2 + rr() * 0.08;
      tl.fromTo(s, { scale: 0 }, { scale: 1, duration: 0.14, ease: "power2.out" }, t + dl);
      tl.to(s, { scale: 0, duration: 0.16, ease: "power2.in" }, t + 0.5 + dl * 0.9);
    });
    log("pix", t);
  };

  // ---------- scene helpers ----------
  HK.root = (id) => document.querySelector('[data-composition-id="' + id + '"]');
  HK.begin = (id) => { const S = HK.scene(id), tl = gsap.timeline({ paused: true }); HK.deco(HK.root(id)); return { S, tl }; };
  // a gentle drift so nothing is ever still
  HK.flt = (tl, el, t0, t1, o = {}) =>
    tl.fromTo(q(el), { y: 0, x: 0 }, { y: o.y ?? -12, x: o.x ?? 0, duration: Math.max(0.3, t1 - t0), ease: "sine.inOut" }, t0);
  HK.chip = (tl, el, t, t1, o = {}) => { HK.pop(tl, el, t, o); HK.flt(tl, el, t + (o.dur ?? 0.5), t1, o); };
  // the depth cut: every window flies past the camera, labels blur away
  HK.leave = (tl, id, t, o = {}) => {
    const R = HK.root(id);
    qa(".win", R).forEach((w, k) => HK.winOut(tl, w, t + k * 0.03, { out: o.out ?? "front", outDur: 0.42, silent: true }));
    const rest = qa(".chip,.stamp,.head,.lab,.xh,.ln", R).filter((e) => !e.closest(".win"));
    if (rest.length) tl.to(rest, { opacity: 0, filter: "blur(10px)", duration: 0.28, ease: "power3.in", overwrite: false }, t);
    log("out", t);
  };

  window.__timelines = window.__timelines || {};
})();
