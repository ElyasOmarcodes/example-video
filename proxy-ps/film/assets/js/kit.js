/* Hindukush Ghag — motion kit v2 («proxy groups»).
   A library of DIFFERENT entrances, reveals, text moves and exits, so no two scenes move alike.
   Every move is a pure function of timeline time: seeded tables, fromTo tweens, no clocks, no repeats. */
(function () {
  const D = window.HKD;
  const HK = (window.HK = {});
  const r3 = (x) => Math.round(x * 1000) / 1000;
  const q = (el, R) => (typeof el === "string" ? (R || document).querySelector(el) : el);
  const qa = (s, R) => Array.from((R || document).querySelectorAll(s));
  HK.q = q; HK.qa = qa; HK.lead = D.lead;
  HK.scene = (id) => {
    const s0 = D.sc[id][0], d = D.sc[id][1], n = D.sc[id][2] ?? d;
    HK._s0 = s0; HK._id = id;
    return { s0, d, n, w: (i) => r3(Math.max(0, D.w[i][1] - s0)), e: (i) => r3(D.w[i][2] - s0) };
  };
  HK.rng = (seed) => { let s = seed >>> 0 || 1; return () => (s = (Math.imul(1664525, s) + 1013904223) >>> 0) / 4294967296; };
  const log = (k, t, x = {}) => { if (window.__hkCueLog) window.__hkCueLog.push(Object.assign({ k, t: r3((HK._s0 || 0) + t), sc: HK._id }, x)); };
  HK.cue = log;
  HK.root = (id) => document.querySelector('[data-composition-id="' + id + '"]');
  HK.begin = (id) => { const S = HK.scene(id), tl = gsap.timeline({ paused: true }); HK.R = HK.root(id); deco(HK.R); return { S, tl }; };

  // build-time: split .kin words into spans; kashida words get their stretch frames
  function deco(R) {
    qa(".px", R).forEach((el) => {
      if (el.firstChild) return;
      const rnd = HK.rng(+el.dataset.seed || 7); let h = "";
      for (let r = 0; r < 32; r++) for (let c = 0; c < 18; c++) {
        const v = rnd(), col = v < 0.5 ? "#F07D24" : v < 0.78 ? "#E45F14" : v < 0.92 ? "#232A32" : "#F5F1E8";
        h += '<i style="left:' + c * 60 + "px;top:" + r * 60 + "px;background:" + col + '"></i>';
      }
      el.innerHTML = h;
    });
  }

  // ---------- kinetic headlines (each takes its own style) ----------
  // fx: rise | drop | blur | slam | split | mask | type | flip
  HK.kin = (tl, el, t, o = {}) => {
    el = q(el, HK.R);
    const bs = qa("b", el), fx = o.fx || el.dataset.fx || "rise", st = o.st ?? 0.09;
    bs.forEach((b, k) => {
      const tt = o.at && o.at[k] !== undefined ? o.at[k] : t + k * st;
      const f = b.dataset.fx || fx;
      if (f === "rise") tl.fromTo(b, { opacity: 0, y: 70, rotationX: -70, transformPerspective: 800, filter: "blur(8px)" }, { opacity: 1, y: 0, rotationX: 0, filter: "blur(0px)", duration: 0.55, ease: "expo.out" }, tt);
      else if (f === "drop") tl.fromTo(b, { opacity: 0, y: -160, rotation: (k % 2 ? 9 : -9) }, { opacity: 1, y: 0, rotation: 0, duration: 0.7, ease: "bounce.out" }, tt);
      else if (f === "blur") tl.fromTo(b, { opacity: 0, scale: 1.25, filter: "blur(22px)" }, { opacity: 1, scale: 1, filter: "blur(0px)", duration: 0.7, ease: "power3.out" }, tt);
      else if (f === "slam") tl.fromTo(b, { opacity: 0, scale: 2.6, filter: "blur(6px)" }, { opacity: 1, scale: 1, filter: "blur(0px)", duration: 0.42, ease: "power4.out" }, tt);
      else if (f === "split") tl.fromTo(b, { opacity: 0, x: k % 2 ? -520 : 520, skewX: k % 2 ? 18 : -18 }, { opacity: 1, x: 0, skewX: 0, duration: 0.6, ease: "expo.out" }, tt);
      else if (f === "mask") tl.fromTo(b, { clipPath: "inset(0% 0% 100% 0%)", y: 50 }, { clipPath: "inset(-30% -10% -30% -10%)", y: 0, duration: 0.6, ease: "expo.out" }, tt);
      else if (f === "type") tl.fromTo(b, { clipPath: "inset(-30% 0% -30% 100%)" }, { clipPath: "inset(-30% 0% -30% 0%)", duration: Math.max(0.25, b.textContent.length * 0.045), ease: "steps(" + Math.max(3, b.textContent.length) + ")" }, tt);
      else if (f === "flip") tl.fromTo(b, { opacity: 0, rotationY: -100, transformPerspective: 900 }, { opacity: 1, rotationY: 0, duration: 0.7, ease: "back.out(1.6)" }, tt);
      else if (f === "grow") tl.fromTo(b, { opacity: 0, scaleX: 0.2, transformOrigin: "100% 50%" }, { opacity: 1, scaleX: 1, duration: 0.6, ease: "expo.out" }, tt);
      log(k === 0 ? "head" : "word", tt);
      // kashida: the word widens as it lands (frames swap text: seek-safe sets)
      if (b.dataset.ks) {
        const [pre, post] = b.dataset.ks.split("|"), n = +(b.dataset.n || 6);
        for (let j = 0; j <= n; j++) tl.set(b, { textContent: pre + "ـ".repeat(j) + post }, tt + 0.35 + j * 0.055);
        log("stretch", tt + 0.35);
      }
    });
  };
  // exits: up | blur | scatter | line | fall | zoom
  HK.kout = (tl, el, t, fx = "up") => {
    el = q(el, HK.R);
    const bs = qa("b", el);
    if (fx === "up") tl.to(bs, { opacity: 0, y: -60, filter: "blur(10px)", duration: 0.3, ease: "power3.in", stagger: 0.03 }, t);
    else if (fx === "blur") tl.to(el, { opacity: 0, scale: 0.92, filter: "blur(18px)", duration: 0.35, ease: "power2.in" }, t);
    else if (fx === "scatter") bs.forEach((b, k) => tl.to(b, { opacity: 0, x: (k % 2 ? -1 : 1) * (200 + k * 40), y: -80 + k * 30, rotation: (k % 2 ? -1 : 1) * 25, duration: 0.4, ease: "power3.in" }, t + k * 0.02));
    else if (fx === "line") tl.to(el, { scaleY: 0.02, opacity: 0.2, duration: 0.3, ease: "power4.in" }, t);
    else if (fx === "fall") tl.to(bs, { opacity: 0, y: 220, rotation: 12, duration: 0.42, ease: "power2.in", stagger: 0.04 }, t);
    else if (fx === "zoom") tl.to(el, { opacity: 0, scale: 2.2, filter: "blur(12px)", duration: 0.4, ease: "power3.in" }, t);
  };

  // ---------- scene reveals: the incoming scene uncovers itself over the one before ----------
  // kind: circle | diamond | diag | blinds | band | grow | zoom | flip | push | drop | glitch | pix | pillars | flash
  HK.reveal = (tl, inner, kind, o = {}) => {
    inner = q(inner, HK.R);
    const t = o.t ?? 0, d = o.d ?? 0.8, x = o.x ?? 540, y = o.y ?? 900;
    const K = kind;
    if (K === "circle") tl.fromTo(inner, { clipPath: `circle(0px at ${x}px ${y}px)` }, { clipPath: `circle(2300px at ${x}px ${y}px)`, duration: d, ease: "power3.inOut" }, t);
    else if (K === "diamond") tl.fromTo(inner, { clipPath: `polygon(${x}px ${y}px,${x}px ${y}px,${x}px ${y}px,${x}px ${y}px)` },
      { clipPath: `polygon(${x}px ${y - 3000}px,${x + 3000}px ${y}px,${x}px ${y + 3000}px,${x - 3000}px ${y}px)`, duration: d, ease: "power3.inOut" }, t);
    else if (K === "diag") tl.fromTo(inner, { clipPath: "polygon(1080px 0px,1080px 0px,1080px 0px,1080px 0px)" }, { clipPath: "polygon(1080px 0px,1080px 4000px,-2900px 0px,1080px 0px)", duration: d, ease: "power2.inOut" }, t);
    else if (K === "blinds") tl.fromTo(inner, { "--b": "0px" }, { "--b": "121px", duration: d, ease: "power2.inOut" }, t);
    else if (K === "band") tl.fromTo(inner, { clipPath: `inset(${y}px 0px ${1920 - y}px 0px)` }, { clipPath: "inset(0px 0px 0px 0px)", duration: d, ease: "expo.inOut" }, t);
    else if (K === "grow") { // shared element: the scene opens out of a box (the hero's last shape)
      const b = o.box; // [x, y, w, h, r]
      tl.fromTo(inner, { clipPath: `inset(${b[1]}px ${1080 - b[0] - b[2]}px ${1920 - b[1] - b[3]}px ${b[0]}px round ${b[4]}px)` }, { clipPath: "inset(0px 0px 0px 0px round 0px)", duration: d, ease: "power3.inOut" }, t);
    }
    else if (K === "zoom") tl.fromTo(inner, { scale: 0.18, opacity: 0, rotation: -6, filter: "blur(10px)" }, { scale: 1, opacity: 1, rotation: 0, filter: "blur(0px)", duration: d, ease: "expo.out" }, t);
    else if (K === "flip") tl.fromTo(inner, { rotationY: 92, transformPerspective: 1600, transformOrigin: "100% 50%" }, { rotationY: 0, duration: d, ease: "power3.out" }, t);
    else if (K === "push") tl.fromTo(inner, { y: 1920, filter: "blur(14px)" }, { y: 0, filter: "blur(0px)", duration: d, ease: "expo.out" }, t);
    else if (K === "drop") tl.fromTo(inner, { y: -1980, rotation: -7 }, { y: 0, rotation: 0, duration: d + 0.2, ease: "bounce.out" }, t);
    else if (K === "glitch") {
      const sl = ["inset(0 0 72% 0)", "inset(40% 0 22% 0)", "inset(12% 0 50% 0)", "inset(66% 0 0 0)", "inset(0 0 30% 0)", "inset(0 0 0 0)"];
      const xs = [-60, 44, -28, 70, -16, 0];
      sl.forEach((c, k) => tl.set(inner, { clipPath: c, x: xs[k] }, t + k * 0.06));
      tl.fromTo(inner, { filter: "hue-rotate(80deg) saturate(2.4)" }, { filter: "hue-rotate(0deg) saturate(1)", duration: 0.4, ease: "steps(5)" }, t);
    }
    else if (K === "pix") {
      const P = q(o.px, HK.R), sq = qa("i", P), rr = HK.rng(o.seed ?? 11);
      sq.forEach((s, k) => {
        const c = k % 18, r = (k / 18) | 0, dl = ((17 - c) / 18) * 0.22 + (r / 32) * 0.2 + rr() * 0.08;
        tl.fromTo(s, { scale: 0 }, { scale: 1, duration: 0.13, ease: "power2.out" }, t - 0.45 + dl);
        tl.to(s, { scale: 0, duration: 0.15, ease: "power2.in" }, t + 0.1 + dl * 0.9);
      });
      tl.fromTo(inner, { opacity: 0 }, { opacity: 1, duration: 0.01 }, t);
    }
    else if (K === "pillars") {
      const [a, b] = qa(o.bars || ".bar2", HK.R);
      tl.fromTo(a, { x: -600 }, { x: 0, duration: 0.42, ease: "power4.out" }, t - 0.42);
      tl.fromTo(b, { x: 600 }, { x: 0, duration: 0.42, ease: "power4.out" }, t - 0.42);
      tl.fromTo(inner, { opacity: 0 }, { opacity: 1, duration: 0.01 }, t);
      tl.to(a, { x: -620, duration: 0.5, ease: "expo.inOut" }, t + 0.05);
      tl.to(b, { x: 620, duration: 0.5, ease: "expo.inOut" }, t + 0.05);
      tl.fromTo(inner, { scale: 1.12 }, { scale: 1, duration: 0.8, ease: "expo.out" }, t);
    }
    else if (K === "flash") {
      const F = q(o.fl, HK.R);
      tl.fromTo(F, { opacity: 0 }, { opacity: 1, duration: 0.16, ease: "power2.in" }, t - 0.16);
      tl.to(F, { opacity: 0, duration: 0.5, ease: "power2.out" }, t + 0.02);
      tl.fromTo(inner, { opacity: 0, scale: 1.18 }, { opacity: 1, scale: 1, duration: 0.9, ease: "expo.out" }, t);
    }
    log("rv_" + K, t);
  };

  // ---------- object moves (a wide vocabulary) ----------
  const E = (tl, el, from, to, t, k) => { tl.fromTo(q(el, HK.R), from, to, t); if (k) log(k, t); };
  HK.pop = (tl, el, t, o = {}) => E(tl, el, { opacity: 0, scale: 0.4, y: o.y ?? 30 }, { opacity: 1, scale: 1, y: 0, duration: 0.55, ease: "back.out(2)" }, t, o.k ?? "pop");
  HK.dropIn = (tl, el, t, o = {}) => E(tl, el, { opacity: 0, y: -(o.h ?? 700), rotation: o.r ?? -12 }, { opacity: 1, y: 0, rotation: o.r1 ?? 0, duration: 0.9, ease: "bounce.out" }, t, "drop");
  HK.slide = (tl, el, t, o = {}) => E(tl, el, { opacity: 0, x: o.x ?? 700, y: o.y ?? 0, filter: "blur(16px)" }, { opacity: 1, x: 0, y: 0, filter: "blur(0px)", duration: 0.7, ease: "expo.out" }, t, "whoosh");
  HK.flipIn = (tl, el, t, o = {}) => E(tl, el, { opacity: 0, rotationY: o.ry ?? -110, rotationX: o.rx ?? 0, transformPerspective: 1200 }, { opacity: 1, rotationY: o.ry1 ?? 0, rotationX: 0, duration: 0.8, ease: "back.out(1.4)" }, t, "flip");
  HK.depth = (tl, el, t, o = {}) => E(tl, el, { opacity: 0, z: -1400, rotationY: o.ry ?? 30, rotationX: 12, transformPerspective: 1400, filter: "blur(18px)" }, { opacity: 1, z: 0, rotationY: o.ry1 ?? 0, rotationX: o.rx1 ?? 0, filter: "blur(0px)", duration: 0.9, ease: "expo.out" }, t, "whoosh");
  HK.unfold = (tl, el, t, o = {}) => E(tl, el, { opacity: 0, rotationX: -95, transformPerspective: 1100, transformOrigin: "50% 0%" }, { opacity: 1, rotationX: 0, duration: 0.85, ease: "power3.out" }, t, "page");
  HK.grow = (tl, el, t, o = {}) => E(tl, el, { scaleX: 0, transformOrigin: o.org ?? "100% 50%" }, { scaleX: 1, duration: o.d ?? 0.6, ease: "expo.out" }, t, o.k ?? "draw");
  HK.growY = (tl, el, t, o = {}) => E(tl, el, { scaleY: 0, transformOrigin: o.org ?? "50% 100%" }, { scaleY: 1, duration: o.d ?? 0.6, ease: "expo.out" }, t, o.k ?? "draw");
  HK.fadeIn = (tl, el, t, o = {}) => E(tl, el, { opacity: 0, y: o.y ?? 24, filter: "blur(10px)" }, { opacity: 1, y: 0, filter: "blur(0px)", duration: o.d ?? 0.5, ease: "expo.out" }, t);
  HK.orbit = (tl, el, t, o = {}) => E(tl, el, { opacity: 0, rotation: -140, scale: 0.3, transformOrigin: o.org ?? "50% 50%" }, { opacity: 1, rotation: 0, scale: 1, duration: 0.9, ease: "expo.out" }, t, "whoosh");
  HK.stamp = (tl, el, t, o = {}) => { E(tl, el, { opacity: 0, scale: 2.2, rotation: (o.r ?? -6) - 10 }, { opacity: 1, scale: 1, rotation: o.r ?? -6, duration: 0.3, ease: "power4.out" }, t); log("stamp", t, { red: !!o.red }); };
  HK.type = (tl, el, t, o = {}) => { el = q(el, HK.R); const n = el.textContent.length; tl.fromTo(el, { clipPath: "inset(-20% 0% -20% 100%)" }, { clipPath: "inset(-20% 0% -20% 0%)", duration: o.d ?? n * 0.05, ease: "steps(" + n + ")" }, t); log("type", t, { d: o.d ?? n * 0.05 }); };
  HK.draw = (tl, path, t, d, o = {}) => {
    path = q(path, HK.R); const L = path.getTotalLength();
    path.style.strokeDasharray = L.toFixed(1) + " " + (L + 2).toFixed(1);
    tl.fromTo(path, { strokeDashoffset: L }, { strokeDashoffset: 0, duration: d, ease: o.ease ?? "power2.inOut" }, t);
    if (!o.silent) log("draw", t, { d });
  };
  HK.out = (tl, els, t, o = {}) => tl.to(typeof els === "string" ? qa(els, HK.R) : els, { opacity: 0, y: o.y ?? -30, x: o.x ?? 0, scale: o.s ?? 1, filter: "blur(10px)", duration: o.d ?? 0.32, ease: "power3.in", stagger: o.st ?? 0 }, t);
  HK.shatter = (tl, els, t, o = {}) => { const rr = HK.rng(o.seed ?? 5); qa(els, HK.R).forEach((e) => tl.to(e, { x: (rr() - 0.5) * 900, y: 300 + rr() * 700, rotation: (rr() - 0.5) * 120, opacity: 0, duration: 0.7, ease: "power2.in" }, t + rr() * 0.12)); log("crack", t); };
  HK.shake = (tl, el, t, dur = 0.3, amp = 14) => { let p = 0; for (let k = 0; k <= 6; k++) { const v = k === 6 ? 0 : (k % 2 ? -1 : 1) * amp * (1 - k / 6); tl.fromTo(q(el, HK.R), { x: p }, { x: v, duration: dur / 6, ease: "none", immediateRender: false }, t + (k * dur) / 6); p = v; } };
  // never still: drift / sway / camera push / Ken Burns
  HK.drift = (tl, el, t0, t1, o = {}) => tl.fromTo(q(el, HK.R), { x: o.x0 ?? 0, y: o.y0 ?? 0, rotation: o.r0 ?? 0 }, { x: o.x ?? 0, y: o.y ?? -16, rotation: o.r ?? 0, duration: Math.max(0.3, t1 - t0), ease: "sine.inOut" }, t0);
  HK.cam = (tl, el, t, d, o = {}) => tl.fromTo(q(el, HK.R), { scale: o.s0 ?? 1, x: o.x0 ?? 0, y: o.y0 ?? 0, rotation: o.r0 ?? 0, rotationY: o.ry0 ?? 0 },
    { scale: o.s1 ?? 1.06, x: o.x1 ?? 0, y: o.y1 ?? 0, rotation: o.r1 ?? 0, rotationY: o.ry1 ?? 0, duration: d, ease: o.ease ?? "sine.inOut" }, t);
  HK.kb = (tl, el, t, d, o = {}) => tl.fromTo(q(el, HK.R), { scale: o.s0 ?? 1.04, x: o.x0 ?? 0, y: o.y0 ?? 0 }, { scale: o.s1 ?? 1.16, x: o.x1 ?? 0, y: o.y1 ?? 0, duration: d, ease: "none" }, t);
  HK.spin = (tl, el, t, d, deg = 120) => tl.fromTo(q(el, HK.R), { rotation: 0 }, { rotation: deg, duration: d, ease: "none" }, t);
  HK.pulse = (tl, el, t, n = 3, o = {}) => { for (let k = 0; k < n; k++) tl.fromTo(q(el, HK.R), { scale: 1 }, { scale: o.s ?? 1.08, duration: 0.18, ease: "power2.out", yoyo: true, repeat: 1, immediateRender: false }, t + k * (o.gap ?? 0.5)); };
  HK.on = (tl, el, t, o = {}) => { tl.fromTo(q(el, HK.R), { color: o.c0 ?? "#8D92A0" }, { color: o.c1 ?? "#F07D24", duration: 0.2 }, t); log("click", t); };
  window.__timelines = window.__timelines || {};
})();
