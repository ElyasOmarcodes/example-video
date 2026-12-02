// The Mansour film, shot by shot. Every visual is built from the script's own words; nothing on screen
// carries a figure or a detail the narration does not give. Times come from the aligned narration.
import {E, clamp, prog, lerp, h, css, spring, cue} from './util.js';
import {item, shape, typing} from './kit.js';
import {draw, pointer, stamp, pillars, check, fracture, burst, scale, flip, ICONS, C} from './fx.js';
import {shot, bridge, bridgeLine, screenAt} from './shots.js';

const I = (vb, body) => `<svg viewBox="${vb}" width="100%" height="100%" style="overflow:visible">${body}</svg>`;
const IC = {
  ...ICONS,
  build: () => I('0 0 120 110', `<path d="M60 6 L112 34 H8 Z" fill="${C.navy}"/><rect x="14" y="40" width="92" height="8" fill="${C.blue}"/>${[24, 46, 68, 90].map((x) => `<rect x="${x - 6}" y="52" width="12" height="40" rx="3" fill="${C.ink}"/>`).join('')}<rect x="6" y="94" width="108" height="12" rx="3" fill="${C.navy}"/>`),
  office: () => I('0 0 120 120', `<rect x="18" y="20" width="62" height="94" rx="6" fill="${C.navy}"/>${[0, 1, 2, 3].map((r) => [0, 1].map((c) => `<rect x="${30 + c * 24}" y="${32 + r * 20}" width="14" height="11" rx="2" fill="${C.sky}"/>`).join('')).join('')}<circle cx="88" cy="40" r="26" fill="#fff" stroke="${C.blue}" stroke-width="6"/><path d="M62 40 h52 M88 14 c-12 14 -12 38 0 52 M88 14 c12 14 12 38 0 52" stroke="${C.blue}" stroke-width="4" fill="none"/>`),
  cal: () => I('0 0 100 100', `<rect x="6" y="14" width="88" height="80" rx="10" fill="${C.navy}"/><rect x="6" y="14" width="88" height="22" rx="10" fill="${C.blue}"/><rect x="6" y="28" width="88" height="8" fill="${C.blue}"/><rect x="24" y="4" width="10" height="20" rx="5" fill="${C.ink}"/><rect x="66" y="4" width="10" height="20" rx="5" fill="${C.ink}"/>${[0, 1, 2].map((r) => [0, 1, 2, 3].map((c) => `<rect x="${16 + c * 19}" y="${46 + r * 15}" width="11" height="8" rx="2" fill="${C.sky}" opacity=".55"/>`).join('')).join('')}`),
  swap: () => I('0 0 100 100', `<path d="M18 36 H74 L60 22 M82 64 H26 L40 78" stroke="${C.blue}" stroke-width="10" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`),
  warn: () => I('0 0 100 100', `<path d="M50 30 V58" stroke="#fff" stroke-width="12" stroke-linecap="round"/><circle cx="50" cy="76" r="7" fill="#fff"/>`),
  meet: () => I('0 0 140 120', `<circle cx="34" cy="34" r="16" fill="${C.mute}"/><circle cx="106" cy="34" r="16" fill="${C.mute}"/><circle cx="70" cy="26" r="19" fill="${C.navy2}"/><path d="M12 76 C14 56 24 50 34 50 C44 50 54 56 56 76Z M84 76 C86 56 96 50 106 50 C116 50 126 56 128 76Z" fill="${C.mute}"/><path d="M42 74 C44 50 56 44 70 44 C84 44 96 50 98 74Z" fill="${C.navy2}"/><rect x="4" y="74" width="132" height="16" rx="5" fill="${C.blue}"/><path d="M22 90 V116 M118 90 V116" stroke="${C.ink}" stroke-width="8" stroke-linecap="round"/>`),
  brokenLoop: () => I('0 0 110 110', `<path d="M20 55 a35 35 0 0 1 58 -26" stroke="${C.ink}" stroke-width="10" fill="none" stroke-linecap="round"/><path d="M90 55 a35 35 0 0 1 -58 26" stroke="${C.blue}" stroke-width="10" fill="none" stroke-linecap="round"/><path d="M84 18 l4 18 M96 30 l-18 2" stroke="${C.ink}" stroke-width="6" stroke-linecap="round"/>`),
};

// ---------------------------------------------------------------- small builders
const rotAt = (keys, t) => {
  let a = keys[0][1];
  for (let i = 1; i < keys.length; i++) { const [tk, v] = keys[i]; if (t >= tk) a = lerp(a, v, spring(prog(t, tk, tk + 1) * 1.6, 8, 0.5)); }
  return a;
};
function it(el, o) {
  const user = o.tick;
  return item(el, {float: 4, ...o, tick: (t, e, k) => {
    if (o.rk) e.style.transform = `rotate(${rotAt(o.rk, t).toFixed(2)}deg)`;
    if (user) user(t, e, k);
  }});
}
const box = (w, hh, html, cls = 'card') => { const e = h('div', cls, html || ''); css(e, {width: w + 'px', height: hh + 'px'}); return e; };
const icon = (svg, s) => `<div style="width:${s}px;height:${s}px;flex:none">${svg}</div>`;
const nm = (text, o) => it(h('div', 'nm ' + (o.cls || ''), `<span class="av">${ICONS.person(o.cls ? '#ffffff' : C.navy2)}</span><span>${text}</span>`), {in: 'pop', ...o});
const tagp = (text, o) => it(h('div', 'tagp ' + (o.cls || ''), text), {in: 'pop', float: 3, ...o});
const lbl = (text, o) => it(h('div', 'lbl ' + (o.cls || ''), text), {in: 'up', snd: false, float: 2, ...o});
// a diamond marker that pops and then keeps breathing
const diamond = (o) => {
  const e = h('div', '');
  css(e, {width: (o.d || 34) + 'px', height: (o.d || 34) + 'px', background: o.color || C.ink, transform: 'rotate(45deg)', boxShadow: '0 6px 14px rgba(13,31,79,.25)'});
  return it(e, {in: 'pop', float: 0, ...o, tick: (t, el) => { el.style.transform = `rotate(45deg) scale(${(1 + 0.08 * Math.sin((t - o.t0) * 3)).toFixed(3)})`; }});
};
// expanding diamond rings
const pulse = (o) => {
  const e = h('div', '');
  css(e, {width: '0px', height: '0px'});
  const R = [0, 1].map(() => { const r = h('div', ''); css(r, {position: 'absolute', width: '100px', height: '100px', left: '-50px', top: '-50px', border: `${o.bw || 4}px solid ${o.color || C.blue}`, borderRadius: '6px'}); e.appendChild(r); return r; });
  return item(e, {in: 'fade', din: 0.01, snd: false, blurIn: 0, ...o, tick: (t) => {
    R.forEach((r, j) => {
      const u = (((t - o.t0) / (o.per || 1.5)) + j * 0.5) % 1;
      r.style.transform = `rotate(45deg) scale(${((o.r0 || 0.5) + u * (o.r1 || 2)).toFixed(3)})`;
      r.style.opacity = ((1 - u) * 0.85 * clamp((t - o.t0) * 3)).toFixed(3);
    });
  }});
};
// a straight link that draws from a to b; at brk it snaps: a gap opens, both halves sag, an x pops
function link(a, b, o) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('width', 1080); s.setAttribute('height', 1920); s.style.overflow = 'visible';
  const mk = () => { const l = document.createElementNS('http://www.w3.org/2000/svg', 'line'); l.setAttribute('stroke', o.color || C.ink); l.setAttribute('stroke-width', o.width || 9); l.setAttribute('stroke-linecap', 'round'); if (o.dash) l.setAttribute('stroke-dasharray', o.dash.join(' ')); s.appendChild(l); return l; };
  const l1 = mk(), l2 = mk();
  const wrap = h('div', '');
  css(wrap, {width: '1080px', height: '1920px'});
  wrap.appendChild(s);
  cue('draw', o.t0, {dur: o.dur || 0.6});
  if (o.brk) { cue('snap', o.brk); }
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L;
  return item(wrap, {x: 540, y: 960, in: 'fade', din: 0.01, snd: false, blurIn: 0, ...o, tick: (t) => {
    const k = E.io(prog(t, o.t0, o.t0 + (o.dur || 0.6)));
    const g = o.brk ? E.out(prog(t, o.brk, o.brk + 0.5)) : 0;
    const m = L / 2, gap = g * 70;
    const e1 = Math.min(L * k, m - gap / 2), s2 = m + gap / 2, e2 = L * k;
    const sag = g * 7 * Math.PI / 180;
    const rot = (px, py, cx, cy, an) => [cx + (px - cx) * Math.cos(an) - (py - cy) * Math.sin(an), cy + (px - cx) * Math.sin(an) + (py - cy) * Math.cos(an)];
    const P = (d) => [a[0] + ux * d, a[1] + uy * d];
    const [x1, y1] = P(0), [x2, y2] = rot(...P(e1), a[0], a[1], sag);
    l1.setAttribute('x1', x1); l1.setAttribute('y1', y1); l1.setAttribute('x2', x2); l1.setAttribute('y2', y2);
    if (e2 > s2) {
      const [x3, y3] = rot(...P(s2), b[0], b[1], -sag), [x4, y4] = rot(...P(e2), b[0], b[1], -sag);
      l2.setAttribute('x1', x3); l2.setAttribute('y1', y3); l2.setAttribute('x2', x4); l2.setAttribute('y2', y4);
      l2.style.display = '';
    } else l2.style.display = 'none';
  }});
}
// a stack of blocks that falls in with gravity; at topple the top ones tumble off
function tower(o) {
  const e = h('div', '');
  css(e, {width: '0px', height: '0px'});
  const B = o.blocks.map((bk, i) => {
    const b = h('div', '');
    css(b, {position: 'absolute', width: bk.w + 'px', height: o.bh + 'px', left: -bk.w / 2 + 'px', borderRadius: '10px',
      background: i % 2 ? `linear-gradient(180deg, ${C.blue2}, ${C.blue})` : `linear-gradient(180deg, ${C.navy2}, ${C.navy})`,
      boxShadow: '0 10px 18px rgba(13,31,79,.22), inset 0 -8px 0 rgba(0,0,0,.14)'});
    b.innerHTML = `<div style="position:absolute;left:50%;top:50%;width:${o.bh * 0.5}px;height:${o.bh * 0.5}px;margin:${-o.bh * 0.25}px;border-radius:50%;border:5px solid rgba(255,255,255,.75)"></div>`;
    e.appendChild(b);
    const t0 = o.t0 + i * (o.stagger || 0.16);
    cue('box', t0 + 0.3);
    return {b, i, t0, ...bk};
  });
  if (o.topple) cue('topple', o.topple);
  return item(e, {in: 'fade', din: 0.01, snd: false, blurIn: 0, ...o, tick: (t) => {
    for (const k of B) {
      const yl = -(k.i + 1) * o.bh;
      const T = t - k.t0;
      let y, x = 0, r = 0;
      if (T < 0) y = yl - 1200;
      else if (T < 0.3) y = yl - 1200 * (1 - E.in(T / 0.3)) ** 1;
      else y = yl - Math.abs(Math.sin((T - 0.3) * 16)) * 16 * Math.exp(-(T - 0.3) * 9);
      if (o.topple && k.fall && t > o.topple) {
        const u = t - o.topple - (k.delay || 0);
        if (u > 0) { x = k.fall * (u * 420); y += 0.5 * 5200 * Math.max(0, u - 0.12) ** 2; r = k.fall * u * 160; }
      } else if (o.topple && t > o.topple) {
        x = Math.sin((t - o.topple) * 40) * 6 * Math.exp(-(t - o.topple) * 3);
      }
      css(k.b, {top: y.toFixed(1) + 'px', transform: `translateX(${x.toFixed(1)}px) rotate(${r.toFixed(1)}deg)`, opacity: T < 0 ? '0' : '1'});
    }
  }});
}

// ================================================================================================
export function buildScenes(world, TL, LEAD, VE, CL) {
  const beats = TL.beats, words = TL.words;
  const BI = {};
  beats.forEach((b, i) => { BI[b.id] = {...b, we: i + 1 < beats.length ? beats[i + 1].w : words.length}; });
  const B = (id) => BI[id].t;
  const WT = (id, s, n = 0) => {
    const b = BI[id];
    let c = 0;
    for (let i = b.w; i < b.we; i++) if (words[i][0].includes(s) && c++ === n) return words[i][1] + LEAD;
    console.warn('WT miss', id, s);
    return b.t;
  };
  const S = [], SH = {}, BR = [];
  const mkShot = (o) => { const s = shot(world, o); S.push(s); return s; };
  const FULL = {x: 540, y: 960, w: 1080, h: 1920};

  // ---------------------------------------------------------------- 1. the split tree (title)
  {
    const s = mkShot({t0: LEAD - 0.6, t1: B('T.d'), in: 'cut', out: 'pan', push: 0.05});
    SH.tree = s;
    const a = B('T.a'), tb = WT('T.a', 'انشعاب');
    s.add(draw('M540 1530 L540 1172', {...FULL, t0: a - 0.3, dur: 0.85, color: C.ink, width: 12, tipColor: C.ink, dotR: 17}));
    s.add(tagp('مقاومت جبهه', {x: 360, y: 1452, t0: a + 0.45, cls: ''}));
    s.add(draw('M540 1172 C 540 1040, 300 1010, 292 806', {...FULL, t0: tb - 0.05, dur: 0.85, dash: [30, 18], width: 11, dot: false}));
    const right = s.add(draw('M540 1172 C 540 1040, 780 1010, 788 806', {...FULL, t0: tb - 0.05, dur: 0.85, dash: [30, 18], width: 11, dot: false,
      erase: [WT('T.b', 'جلا') + 0.05, 0.5, 0.3], path: [[WT('T.b', 'جلا') + 0.1, {x: 600, y: 925}]], pd: 1.2}));
    void right;
    s.add(diamond({x: 540, y: 1172, d: 34, t0: tb + 0.05, snd: false}));
    s.add(pulse({x: 540, y: 1172, t0: tb + 0.1, t1: B('T.b') + 0.3}));
    const tJ = WT('T.b', 'جلا');
    s.add(nm('عبدالحفیظ منصور', {x: 790, y: 712, t0: B('T.b') + 0.05, cls: 'b', path: [[tJ + 0.1, {x: 850, y: 677}]], pd: 1.2}));
    // the cut: two short strokes and a few sparks where the branch leaves
    s.add(draw('M556 1086 L600 1050 M572 1104 L616 1068', {...FULL, t0: tJ, dur: 0.22, color: C.ink, width: 7, tip: false, dot: false, snd: 'cut'}));
    s.add(burst({x: 586, y: 1080, t0: tJ + 0.05, t1: tJ + 1.6, n: 18}));
    s.add(nm('احمد مسعود', {x: 292, y: 712, t0: B('T.c') + 0.05, cls: 'n'}));
    s.add(pulse({x: 292, y: 806, t0: B('T.c') + 0.3, t1: B('T.d'), color: C.ink, bw: 3}));
    s.add(pulse({x: 850, y: 770, t0: WT('T.c', 'بېلتون'), t1: B('T.d')}));
  }

  // ---------------------------------------------------------------- 2. a new phase: forks along the opposition's line
  {
    const t0 = B('T.d'), t1 = B('I1');
    const s = mkShot({t0, t1, in: 'pan', out: 'tilt', push: 0.04, quiet: true});
    SH.forks = s;
    const y0 = 1150, X0 = 1010, X1 = 90, d0 = t0 + 0.95, dd = 1.6;
    const at = (x) => d0 + dd * ((X0 - x) / (X0 - X1));
    // the line itself arrives as the headline's kashida falling into place (see the links below)
    s.add(draw(`M${X0} ${y0} L${X1} ${y0}`, {...FULL, t0: t0 + 0.84, dur: 0.1, ease: E.lin, dash: [26, 16], width: 10, color: C.ink, tipColor: C.blue, dotR: 15, snd: false}));
    s.add(lbl('د مخالفینو لیکې', {x: 880, y: y0 + 78, t0: d0 + 0.2, cls: 'sm'}));
    const forks = [[850, -1], [650, 1], [455, -1]];
    forks.forEach(([x, dir], i) => {
      const t = at(x);
      s.add(draw(`M${x} ${y0} C ${x} ${y0 + dir * 120}, ${x - 70} ${y0 + dir * 150}, ${x - 110} ${y0 + dir * 230}`, {...FULL, t0: t, dur: 0.5, dash: [14, 10], width: 7, color: C.mute, tipColor: C.mute, dot: false, snd: i ? false : 'draw'}));
      s.add(diamond({x, y: y0, d: 24, color: C.mute, t0: t, snd: false}));
    });
    const tn = Math.max(at(250), WT('T.d', 'نوی') - 0.2);
    s.add(draw(`M250 ${y0} C 250 ${y0 - 170}, 190 ${y0 - 220}, 160 ${y0 - 330}`, {...FULL, t0: tn, dur: 0.6, dash: [22, 14], width: 11, dot: false}));
    s.add(diamond({x: 250, y: y0, d: 38, color: C.blue, t0: tn, snd: false}));
    s.add(pulse({x: 250, y: y0, t0: tn + 0.1, t1}));
    s.add(tagp('نوی پړاو', {x: 190, y: y0 - 410, t0: tn + 0.45, cls: 'b'}));
  }

  // ---------------------------------------------------------------- 3. the front's card; one member leaves and starts another
  {
    const t0 = B('I1'), t1 = B('I6');
    const s = mkShot({t0, t1, in: 'tilt', out: 'iris', push: 0.03, pre: 0.6});
    SH.org = s;
    // the swoosh: one big navy stroke running from the old frame into this one as the camera tilts up
    s.add(draw('M1230 140 C 880 150, 560 340, 470 760 C 400 1100, 560 1280, 760 1420 C 900 1520, 1000 1640, 1240 1700',
      {x: 540, y: -1280 + 1600, w: 1080, h: 3200, t0: t0 - 0.45, dur: 0.95, ease: E.io, color: C.navy, width: 66, tip: false, dot: false, snd: 'swoosh', erase: [t0 + 0.55, 0.55]}));
    const tCard = t0 + 0.32;
    const tLead = WT('I1', 'مشرۍ');
    const tJ = WT('I3', 'جلا');
    const cardA = box(840, 480, `<div class="hdr">${icon(ICONS.shield(), 56)}<span>مقاومت جبهه</span></div>
      <div class="nm n" style="position:absolute;left:40px;right:40px;top:150px;height:104px"><span class="av">${ICONS.person('#ffffff')}</span><span>احمد مسعود</span><span style="flex:1"></span><span class="tagp l" style="height:56px;font-size:30px">مشر</span></div>
      <div class="ghost" style="position:absolute;left:40px;right:40px;top:290px;height:104px;border-radius:18px;outline:3px dashed #b9c6dc;opacity:0"></div>`);
    const ghost = cardA.querySelector('.ghost');
    const row1 = cardA.querySelector('.nm');
    s.add(it(cardA, {x: 540, y: 1060, t0: tCard, in: 'up', path: [[tJ + 0.15, {x: 540, y: 888, s: 0.82}]], pd: 0.9, tick: (t) => {
      ghost.style.opacity = (0.9 * E.out(prog(t, tJ + 0.3, tJ + 0.8))).toFixed(3);
      row1.style.opacity = (0.35 + 0.65 * E.out(prog(t, tLead - 0.1, tLead + 0.4))).toFixed(3);
      row1.style.transform = `translateX(${(-30 * (1 - E.out(prog(t, tLead - 0.1, tLead + 0.4)))).toFixed(1)}px)`;
      row1.style.visibility = t >= t1 - 0.15 ? 'hidden' : '';
    }}));
    // the second member arrives, is pointed at, then lifts out of the card and drops below it
    const tI2 = WT('I2', 'عبدالحفیظ');
    const row2 = h('div', 'nm b', `<span class="av">${ICONS.person('#ffffff')}</span><span>عبدالحفیظ منصور</span><span style="flex:1"></span><span class="tagp" style="height:56px;font-size:30px;background:rgba(255,255,255,.2)">مخکښ غړی</span>`);
    css(row2, {width: '760px', height: '104px'});
    const tI4 = B('I4');
    s.add(it(row2, {x: 540, y: 1210, t0: B('I2') + 0.05, t1: tI4 + 0.12, dout: 0.15, in: 'side', from: 140, float: 0,
      path: [[tJ - 0.1, {x: 540, y: 1196, s: 1.05}], [tJ + 0.35, {x: 540, y: 1388, s: 1}]], pd: 0.8}));
    s.add(pointer([1060, 1560], [960, 1236], {t0: tI2 + 0.1, t1: tJ - 0.2}));
    s.add(draw('M540 1290 L540 1330', {...FULL, t0: tJ + 0.4, dur: 0.3, dash: [10, 8], width: 6, color: C.mute, tip: false, dot: false, snd: false, t1: tI4}));
    // the row becomes the new front's card
    s.add(shape([[tI4, {x: 540, y: 1388, w: 760, h: 104, r: 18, o: 1, c: '#2a62e8'}], [tI4 + 0.05, {x: 540, y: 1340, w: 840, h: 330, r: 26, o: 1, c: '#fbfcff'}, 0.6], [tI4 + 0.75, {x: 540, y: 1340, w: 840, h: 330, r: 26, o: 0, c: '#fbfcff'}, 0.2]], {t1: tI4 + 1}));
    cue('morph', tI4);
    const cardB = box(840, 330, `<div class="hdr b">${icon(ICONS.shield(), 56)}<span>مقاومت اسلامي جبهه</span></div>
      <div class="nm" style="position:absolute;left:40px;right:40px;top:170px;height:104px;box-shadow:none;background:#eef3fd"><span class="av">${ICONS.person(C.navy2)}</span><span>عبدالحفیظ منصور</span></div>`);
    const rowB = cardB.querySelector('.nm');
    s.add(it(cardB, {x: 540, y: 1340, t0: tI4 + 0.5, in: 'fade', din: 0.3, snd: false, tick: (t) => { rowB.style.visibility = t >= t1 - 0.15 ? 'hidden' : ''; }}));
    s.add(tagp('نوی جریان', {x: 860, y: 1172, t0: WT('I5', 'نوي'), cls: 'b'}));
    s.add(stamp('اعلان', {x: 286, y: 1424, t0: WT('I5', 'اعلان') - 0.2, size: 76, rot: -9}));
  }

  // ---------------------------------------------------------------- 4. dark: two men, a deep rift
  {
    const t0 = B('I6'), t1 = B('I7');
    const s = mkShot({t0, t1, in: 'iris', out: 'light', push: 0.04});
    SH.dark = s;
    const person = (name, c, txt) => box(390, 500, `<div style="position:absolute;left:50%;top:56px;width:220px;height:220px;margin-left:-110px;border-radius:50%;background:${c};overflow:hidden">
        <div style="position:absolute;left:35px;top:40px;width:150px;height:190px">${ICONS.person(txt)}</div></div>
      <div class="lbl md" style="position:absolute;left:0;right:0;top:330px;font-size:${name.length > 11 ? 40 : 46}px">${name}</div>
      <div style="position:absolute;left:50%;top:420px;width:120px;height:8px;margin-left:-60px;border-radius:4px;background:${c === C.pale ? C.navy : C.blue}"></div>`);
    const tc = WT('I6', 'ژورو');
    s.add(it(person('احمد مسعود', C.pale, C.navy2), {x: 300, y: 1070, t0: t0 + 0.6, in: 'fade', din: 0.12, snd: false, float: 0, rk: [[0, -4]], path: [[tc + 0.35, {x: 262, y: 1070}]], pd: 1.2}));
    s.add(it(person('عبدالحفیظ منصور', '#c9d9ff', C.blue), {x: 780, y: 1070, t0: t0 + 0.6, in: 'fade', din: 0.12, snd: false, float: 0, rk: [[0, 4]], path: [[tc + 0.35, {x: 818, y: 1070}]], pd: 1.2}));
    s.add(draw('M540 690 L516 784 L566 872 L508 968 L562 1066 L516 1168 L572 1276 L526 1372 L548 1480', {...FULL, t0: tc, dur: 0.55, color: '#8fb3ff', width: 9, tip: false, dot: false, snd: 'crack', ease: E.out, t1: t1 - 0.02, dout: 0.02}));
    s.add(burst({x: 540, y: 1070, t0: tc + 0.45, t1: tc + 2, n: 22}));
    s.add(tagp('اختلافات', {x: 540, y: 632, t0: tc + 0.1, cls: 'b'}));
  }

  // ---------------------------------------------------------------- 5. back to the tree: another split
  {
    const t0 = B('I7'), t1 = B('S1');
    const s = mkShot({t0, t1, in: 'light', out: 'pan', push: 0.05});
    SH.tree2 = s;
    const g = {...FULL, t0: t0 + 0.02, dur: 0.01, snd: false, tip: false};
    s.add(draw('M540 1530 L540 1172', {...g, color: C.mute, width: 10, dotColor: C.mute}));
    s.add(draw('M540 1172 C 540 1040, 300 1010, 292 806', {...g, dash: [30, 18], width: 9, color: '#b6c2d8', dot: false}));
    s.add(draw('M600 1097 C 600 965, 840 935, 848 731', {...g, dash: [30, 18], width: 9, color: '#b6c2d8', dot: false}));
    const tn = WT('I7', 'انشعاب') - 0.25;
    // the new branch is the rift of the dark scene straightening into place (see the links below)
    const tb_ = t0 + 0.55;
    s.add(draw('M540 1390 C 560 1300, 760 1290, 905 1120', {...FULL, t0: tb_, dur: 0.01, dash: [30, 18], width: 12, dot: false, tip: false, snd: false}));
    s.add(diamond({x: 540, y: 1390, d: 36, color: C.blue, t0: tb_, snd: false}));
    s.add(pulse({x: 540, y: 1390, t0: tb_ + 0.05, t1}));
    s.add(burst({x: 905, y: 1120, t0: tb_ + 0.05, t1: tb_ + 1.6, n: 16}));
    s.add(tagp('بل انشعاب', {x: 905, y: 1040, t0: Math.max(tb_ + 0.4, tn + 0.25), cls: 'b'}));
  }

  // ---------------------------------------------------------------- 6. what lies behind: three hidden reasons
  {
    const t0 = B('S1'), t1 = B('S1.c');
    const s = mkShot({t0, t1, in: 'pan', out: 'blur', push: 0.03});
    SH.behind = s;
    const X = [852, 540, 228], Y = 1090;
    const fills = [
      [WT('S1.a', 'مشرتابه'), IC.chair(), 'مشرتابه'],
      [WT('S1.b', 'اړیکو'), IC.globe(), 'بهرنۍ اړیکې'],
      [WT('S1.b', 'تګلارو'), IC.doc(), 'سیاسي تګلارې'],
    ];
    X.forEach((x, i) => {
      const [tf, svg, name] = fills[i];
      const e = h('div', '');
      css(e, {width: '286px', height: '360px'});
      const ph = h('div', '', `<svg viewBox="0 0 100 120" width="110" height="132"><path d="M72 34 C72 12, 28 10, 28 34 C28 52, 50 54, 50 74 V80" stroke="#a9badb" stroke-width="13" fill="none" stroke-linecap="round" transform="translate(100 0) scale(-1 1)"/><circle cx="50" cy="104" r="8.5" fill="#a9badb"/></svg>`);
      css(ph, {position: 'absolute', inset: '0', borderRadius: '24px', outline: '4px dashed #a9badb', outlineOffset: '-4px', display: 'grid', placeItems: 'center', background: 'rgba(255,255,255,.35)'});
      const cd = h('div', 'card', `<div style="position:absolute;left:58px;top:46px;width:170px;height:170px">${svg}</div><div class="lbl md" style="position:absolute;left:0;right:0;top:250px;font-size:${name.length > 9 ? 38 : 44}px">${name}</div>`);
      css(cd, {position: 'absolute', inset: '0'});
      e.append(ph, cd);
      cue('flip', tf);
      s.add(it(e, {x, y: Y, t0: t0 + 0.35 + i * 0.12, t1: t1 - 0.1, dout: 0.05, in: 'pop', float: 3, tick: (t) => {
        const f = prog(t, tf - 0.1, tf + 0.35);
        const ang = f < 0.5 ? f * 180 : (f - 1) * 180;
        ph.style.display = f < 0.5 ? '' : 'none';
        cd.style.display = f < 0.5 ? 'none' : '';
        e.style.transform = `perspective(1200px) rotateY(${ang.toFixed(1)}deg)`;
      }}));
    });
    const tn = WT('S1.b', 'ناندریو');
    X.forEach((x, i) => s.add(draw(`M${x} 1272 C ${x} 1360, 540 1330, 540 1410`, {...FULL, t0: tn - 0.1 + i * 0.08, dur: 0.6, dash: [16, 11], width: 7, color: C.blue, tip: false, dot: false, snd: i ? false : 'draw'})));
    s.add(diamond({x: 540, y: 1414, d: 36, color: C.navy, t0: tn + 0.4, snd: 'pop'}));
    s.add(tagp('د ناندریو برخه', {x: 540, y: 1492, t0: tn + 0.5, cls: 'b'}));
  }

  // ---------------------------------------------------------------- 7. the information sheet (paper drop)
  {
    const t0 = B('S1.c'), t1 = B('S1.d');
    const s = mkShot({t0, t1, in: 'cut', out: 'zoom', focusOut: [540, 1180], push: 0.03});
    SH.paper = s;
    const lines = [0, 1, 2, 3, 4, 5].map((i) => `<div class="ph${i === 3 ? ' b' : ''}" style="position:absolute;right:60px;top:${300 + i * 62}px;width:${[520, 470, 540, 430, 500, 300][i]}px;transform-origin:100% 50%"></div>`).join('');
    const pp = box(680, 800, `<div style="position:absolute;right:60px;top:64px;display:flex;align-items:center;gap:16px;font:950 60px Quds;color:${C.blue}"><i style="width:20px;height:20px;background:${C.ink};transform:rotate(45deg);display:block"></i>هندوکش‌غږ</div>
      <div style="position:absolute;right:60px;top:170px;width:560px;height:3px;background:#e1e7f2"></div>${lines}
      <div class="tagp b" style="position:absolute;left:60px;bottom:60px">معلومات</div>`, 'paper');
    const ph = [...pp.querySelectorAll('.ph')];
    s.add(it(pp, {x: 540, y: 1080, t0: t0 + 0.48, in: 'fade', din: 0.12, snd: false, float: 0, rk: [[0, -3]], tick: (t) => {
      ph.forEach((p, i) => { p.style.transform = `scaleX(${E.out(prog(t, t0 + 0.75 + i * 0.12, t0 + 1.25 + i * 0.12)).toFixed(3)})`; });
    }}));
    s.add(pointer([120, 1560], [300, 1300], {t0: WT('S1.c', 'معلوماتو'), t1: t1}));
  }

  // ---------------------------------------------------------------- 8. relations: Iran breaks, Pakistan divides
  {
    const t0 = B('S1.d'), t1 = B('S1.g');
    const s = mkShot({t0, t1, in: 'zoom', focusIn: [540, 1180], out: 'blur', push: 0.04});
    SH.nodes = s;
    const node = (svg, name, o) => {
      const e = h('div', '', `<div class="node">${svg}</div><div class="nodel" style="margin-top:22px">${name}</div>`);
      css(e, {display: 'flex', flexDirection: 'column', alignItems: 'center'});
      return it(e, {in: 'pop', float: 5, ...o});
    };
    s.add(node(IC.person(C.navy2), 'احمد مسعود', {x: 540, y: 850, t0: t0 + 0.35, t1: t1 - 0.1, dout: 0.05, float: 0}));
    const tI = WT('S1.d', 'ایران'), tX = WT('S1.d', 'خرابېدل');
    s.add(link([606, 1040], [790, 1215], {t0: tI + 0.15, dur: 0.5, brk: tX + 0.1, width: 10}));
    s.add(node(IC.globe(), 'ایران', {x: 846, y: 1330, t0: tI, t1: t1 - 0.1, dout: 0.05, float: 0}));
    const xm = h('div', 'x', '<svg viewBox="0 0 24 24" fill="none" stroke="#2a62e8" stroke-width="3" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>');
    s.add(it(xm, {x: 698, y: 1128, t0: tX + 0.25, in: 'pop', snd: false}));
    s.add(burst({x: 698, y: 1128, t0: tX + 0.12, t1: tX + 1.6, n: 16}));
    const tP = WT('S1.e', 'پاکستان');
    s.add(node(IC.globe(), 'پاکستان', {x: 234, y: 1330, t0: tP - 0.1}));
    s.add(link([474, 1040], [290, 1215], {t0: tP + 0.15, dur: 0.5, dash: [18, 12], width: 10, color: C.blue}));
    const sw = box(100, 100, `<div style="width:62px;height:62px">${IC.swap()}</div>`, 'x');
    css(sw, {width: '100px', height: '100px', borderRadius: '50%'});
    const tD = WT('S1.e', 'اختلافات');
    s.add(it(sw, {x: 382, y: 1128, t0: tD - 0.1, in: 'pop', tick: (t, el) => { el.style.transform = `rotate(${(8 * Math.sin((t - tD) * 4)).toFixed(2)}deg)`; }}));
    s.add(pulse({x: 382, y: 1128, t0: tD, t1, per: 1.2}));
    // the crisis marker between them
    const tF = WT('S1.f', 'بحراني');
    const bd = h('div', 'badge', `<span style="width:70px;height:70px;padding:0">${IC.warn()}</span>`);
    s.add(it(bd, {x: 540, y: 1250, t0: tF - 0.1, in: 'pop', snd: 'alert', float: 3}));
    s.add(pulse({x: 540, y: 1250, t0: tF, t1, color: C.navy, r0: 1, r1: 2.4}));
    s.add(lbl('بحراني وضعیت', {x: 540, y: 1430, t0: tF + 0.2, cls: 'md'}));
  }

  // ---------------------------------------------------------------- 9. reports; the money tower topples
  {
    const t0 = B('S1.g'), t1 = B('S1.i');
    const s = mkShot({t0, t1, in: 'blur', out: 'blur', push: 0.03});
    SH.money = s;
    const tH = B('S1.h');
    const docs = h('div', '');
    css(docs, {width: '360px', height: '330px'});
    [-12, 4, 14].forEach((r, i) => {
      const d = h('div', 'paper', [0, 1, 2, 3].map((k) => `<div class="ph${k === 1 ? ' b' : ''}" style="position:absolute;right:26px;top:${60 + k * 42}px;width:${[150, 120, 160, 100][k]}px;height:14px"></div>`).join(''));
      css(d, {position: 'absolute', width: '210px', height: '270px', left: 60 + i * 34 + 'px', top: 20 + i * 8 + 'px', transform: `rotate(${r}deg)`});
      docs.appendChild(d);
    });
    s.add(it(docs, {x: 760, y: 980, t0: t0 + 0.2, in: 'down', snd: 'paper', float: 0, path: [[tH, {x: 800, y: 760, s: 0.72}]], pd: 0.8,
      tick: (t) => { docs.lastChild.style.visibility = t >= t1 - 0.15 ? 'hidden' : ''; }}));
    s.add(lbl('راپورونه', {x: 760, y: 1190, t0: t0 + 0.5, cls: 'md', path: [[tH, {x: 800, y: 905, s: 0.85}]], pd: 0.8}));
    // Massoud — Iran, the link already broken
    const pair = h('div', '', `<div class="node" style="position:absolute;right:0;top:0;width:150px;height:150px;box-shadow:0 14px 30px rgba(13,31,79,.16), inset 0 0 0 6px #dfe8fb"><div style="width:80px;height:80px">${IC.person(C.navy2)}</div></div>
      <div class="node" style="position:absolute;left:0;top:0;width:150px;height:150px;box-shadow:0 14px 30px rgba(13,31,79,.16), inset 0 0 0 6px #dfe8fb"><div style="width:84px;height:84px">${IC.globe()}</div></div>
      <div style="position:absolute;left:160px;top:71px;width:40px;height:9px;border-radius:5px;background:${C.ink};transform:rotate(-8deg)"></div>
      <div style="position:absolute;right:160px;top:71px;width:40px;height:9px;border-radius:5px;background:${C.ink};transform:rotate(8deg)"></div>
      <div class="lbl sm" style="position:absolute;left:0;width:150px;top:166px">ایران</div><div class="lbl sm" style="position:absolute;right:0;width:150px;top:166px">احمد مسعود</div>`);
    css(pair, {width: '420px', height: '220px'});
    s.add(it(pair, {x: 290, y: 990, t0: t0 + 0.5, in: 'fade', din: 0.12, snd: false, float: 0, path: [[tH, {x: 270, y: 760, s: 0.78}]], pd: 0.8}));
    const tS = WT('S1.h', 'ستونزو');
    s.add(tower({x: 540, y: 1540, t0: tH + 0.25, stagger: 0.17, bh: 92, topple: tS,
      blocks: [{w: 420}, {w: 380}, {w: 400, fall: 0, delay: 0}, {w: 350, fall: -1, delay: 0.08}, {w: 330, fall: 1, delay: 0}]}));
    s.add(tagp('مالي ملاتړ', {x: 540, y: 1030, t0: WT('S1.h', 'مالي'), cls: 'b', path: [[tS + 0.2, {x: 540, y: 1196}]], pd: 0.8}));
    s.add(burst({x: 540, y: 1150, t0: tS + 0.15, t1: tS + 1.8, n: 20}));
    s.add(lbl('له ستونزو سره مخ', {x: 205, y: 1330, t0: tS + 0.5, cls: 'sm'}));
  }

  // ---------------------------------------------------------------- 10. the new front's council
  {
    const t0 = B('S1.i'), t1 = B('S2');
    const s = mkShot({t0, t1, in: 'cut', out: 'blur', push: 0.03});
    SH.shura = s;
    const cd = box(880, 820, `<div class="hdr b">${icon(ICONS.shield(), 56)}<span>مقاومت اسلامي جبهه</span></div>
      <div class="nm n" style="position:absolute;left:44px;right:44px;top:148px;height:104px"><span class="av">${ICONS.person('#ffffff')}</span><span>عبدالحفیظ منصور</span></div>
      <div style="position:absolute;right:44px;top:288px;display:flex;align-items:center;gap:14px;font:900 46px Quds;color:${C.ink}"><i style="width:16px;height:16px;background:${C.blue};transform:rotate(45deg);display:block"></i>شورا</div>
      <div style="position:absolute;left:44px;right:190px;top:318px;height:3px;background:#dfe6f2"></div>`);
    const leadRow = cd.querySelector('.nm');
    s.add(it(cd, {x: 540, y: 1070, t0: t0 + 0.52, in: 'fade', din: 0.12, snd: false, float: 0, tick: (t) => { leadRow.style.visibility = t >= t1 - 0.05 ? 'hidden' : ''; }}));
    const names = [['S1.j', 'غلام', 'غلام‌الدین کلانتري'], ['S1.k', 'قوماندان', 'قوماندان محمد نبي بیان'], ['S1.l', 'جنرال', 'جنرال احمد خان غوري']];
    names.forEach(([id, w, name], i) => {
      const tt = WT(id, w);
      const y = 1080 + i * 122;
      const r = h('div', '', `<span>${name}</span>`);
      css(r, {width: '600px', height: '100px', display: 'flex', alignItems: 'center', font: '800 44px Quds', color: C.ink, whiteSpace: 'nowrap'});
      s.add(it(r, {x: 556, y, t0: tt - 0.12, in: 'side', from: 90, float: 2, snd: false}));
      s.add(check({x: 920, y, t0: tt - 0.2, tick: tt + 0.15, float: 2}));
      s.add(draw(`M860 ${y + 56} L180 ${y + 56}`, {...FULL, t0: tt, dur: 0.5, width: 3, color: '#dfe6f2', tip: false, dot: false, snd: false}));
    });
    s.add(stamp('تش په نوم', {x: 300, y: 1240, t0: WT('S1.m', 'نوم') - 0.2, size: 66, rot: -10}));
  }

  // ---------------------------------------------------------------- 11. biography: pillars, a vertical timeline
  {
    const t0 = B('S2'), t1 = B('S3');
    const s = mkShot({t0, t1, in: 'pillars', out: 'tilt', push: 0.02});
    SH.bio = s;
    s.add(pillars({t0: t0 - 0.02, cols: [[78, 108], [1002, 108]], h: 980, base: 1562, stagger: 0.08}));
    const LX = 862;
    const av = h('div', 'node', `<div style="width:84px;height:100px;margin-top:20px">${IC.person(C.navy2)}</div>`);
    css(av, {width: '150px', height: '150px', overflow: 'hidden'});
    s.add(it(av, {x: LX, y: 690, t0: t0 + 0.55, t1: t1 - 0.1, dout: 0.05, in: 'fade', din: 0.12, snd: false, float: 0}));
    s.add(lbl('عبدالحفیظ منصور', {x: 560, y: 690, t0: t0 + 0.65, cls: 'md'}));
    const Ys = [920, 1150, 1380];
    const segs = [[765, Ys[0]], [Ys[0], Ys[1]], [Ys[1], Ys[2]]];
    const items = [
      ['S2.a', 'احمد', IC.people(), 'د احمد شاه مسعود', 'نږدې ملګری'],
      ['S2.b', 'بنسټ', IC.build(), 'د مسعود بنسټ مشري', 'د اوږدې مودې لپاره'],
      ['S2.c', 'دفترونو', IC.office(), 'د ایران مېشتو دفترونو', 'فعال غړی'],
    ];
    items.forEach(([id, w, svg, l1, l2], i) => {
      const tt = B(id) + 0.1, tw = WT(id, w);
      s.add(draw(`M${LX} ${segs[i][0]} L${LX} ${segs[i][1]}`, {...FULL, t0: tt, dur: 0.55, dash: [18, 12], width: 8, dot: false, snd: 'draw'}));
      s.add(diamond({x: LX, y: Ys[i], d: 30, color: C.blue, t0: tt + 0.5, snd: false}));
      s.add(draw(`M${LX - 30} ${Ys[i]} L770 ${Ys[i]}`, {...FULL, t0: tw - 0.05, dur: 0.25, width: 5, color: C.blue, tip: false, dot: false, snd: false}));
      const c = box(590, 176, `<div style="position:absolute;right:30px;top:33px;width:110px;height:110px">${svg}</div>
        <div style="position:absolute;right:166px;top:30px;font:900 40px/1.25 Quds;color:${C.ink};white-space:nowrap">${l1}</div>
        <div style="position:absolute;right:166px;top:92px;font:800 34px/1.25 Quds;color:${C.blue};white-space:nowrap">${l2}</div>`);
      s.add(it(c, {x: 470, y: Ys[i], t0: tw, in: 'side', from: -120, float: 3, snd: 'card', path: [[B('S2.d') + 0.2, {x: 470, y: Ys[i], o: 0.7}]], pd: 0.6}));
    });
    const tD = B('S2.d') + 0.1;
    s.add(draw(`M${LX} ${Ys[2]} L${LX} 1470 C ${LX} 1510, 800 1530, 740 1540`, {...FULL, t0: tD, dur: 0.6, dash: [18, 12], width: 8, dot: false}));
    s.add(burst({x: 750, y: 1535, t0: tD + 0.6, t1: tD + 2, n: 14}));
    s.add(stamp('ښکاره بېلګه', {x: 470, y: 1150, t0: WT('S2.d', 'ښکاره') - 0.2, size: 74, rot: -8}));
  }

  // ---------------------------------------------------------------- 12. new fronts, old faces (a plate flips, the face stays)
  {
    const t0 = B('S3'), t1 = B('S3.a');
    const s = mkShot({t0, t1, in: 'tilt', out: 'blur', push: 0.04, pre: 0.6});
    SH.face = s;
    s.add(draw('M-160 120 C 260 160, 720 420, 640 820 C 580 1100, 380 1300, 520 1560 C 600 1700, 820 1800, 1240 1760',
      {x: 540, y: -1280 + 1600, w: 1080, h: 3200, t0: t0 - 0.45, dur: 0.95, color: C.navy, width: 66, tip: false, dot: false, snd: 'swoosh', erase: [t0 + 0.55, 0.55]}));
    const c = box(660, 760, `<div style="position:absolute;left:50%;top:210px;width:300px;height:300px;margin-left:-150px;border-radius:50%;background:${C.pale};overflow:hidden;box-shadow:0 0 0 10px #fff, 0 0 0 16px ${C.blue}">
      <div style="position:absolute;left:58px;top:58px;width:184px;height:245px">${IC.person(C.navy2)}</div></div>
      <div class="lbl md" style="position:absolute;left:0;right:0;top:580px;font-size:54px">پخوانۍ څېره</div>`);
    s.add(it(c, {x: 540, y: 1100, t0: t0 + 0.6, t1: t1 - 0.05, dout: 0.05, in: 'fade', din: 0.15, snd: false, float: 0}));
    const faces = ['#2a62e8', '#0d1f4f', '#5b8cff'].map((bg) => `<div style="height:100px;display:flex;align-items:center;justify-content:center;gap:16px;background:${bg};color:#fff;font:900 46px Quds;border-radius:18px">نوې جبهه</div>`);
    s.add(flip(faces, {x: 540, y: 812, t0: t0 + 0.75, t1: t1 - 0.05, dout: 0.1, w: 500, hh: 100, keys: [t0 + 1.35, t0 + 2.2], in: 'pop', float: 0}));
  }

  // ---------------------------------------------------------------- 13. five years of structures and announcements
  {
    const t0 = B('S3.a'), t1 = B('S3.c');
    const s = mkShot({t0, t1, in: 'blur', out: 'blur', push: 0.035});
    SH.years = s;
    const tP = WT('S3.a', 'پنځو');
    const XS = [880, 710, 540, 370, 200], Y = 1240;
    s.add(draw('M990 1352 L90 1352', {...FULL, t0: t0 + 0.3, dur: 1.2, dash: [20, 13], width: 7, color: C.ink, dotR: 12, tipColor: C.blue}));
    // the middle year is the face card folded down (see the links); the others fall in around it
    const fallAt = [tP, tP + 0.14, null, tP + 0.28, tP + 0.42];
    XS.forEach((x, i) => {
      const e = box(150, 150, IC.cal(), '');
      const tf = fallAt[i], mid = i >= 1 && i <= 3;
      s.add(it(e, {x, y: Y, t0: tf ?? t0 + 0.5, t1: mid ? t1 - 0.1 : undefined, dout: 0.05, in: 'fade', din: tf ? 0.01 : 0.1, snd: tf ? 'box' : false, float: 0, tick: (t, el) => {
        if (tf == null) return;
        const T = t - tf;
        const y = T < 0.32 ? -520 * (1 - E.in(clamp(T / 0.32))) : -Math.abs(Math.sin((T - 0.32) * 15)) * 22 * Math.exp(-(T - 0.32) * 8);
        el.style.opacity = clamp(T / 0.1).toFixed(3);
        el.style.transform = `translateY(${y.toFixed(1)}px) rotate(${(T < 0.32 ? (i % 2 ? 9 : -9) * (1 - T / 0.32) : 0).toFixed(1)}deg)`;
      }}));
    });
    s.add(lbl('تېر پنځه کاله', {x: 540, y: 1440, t0: tP + 0.7, cls: 'md'}));
    // announcements over the years (megaphones), and the kinds of structures
    XS.forEach((x, i) => {
      const tm = B('S3.b') + 0.3 + i * 0.42;
      const m = box(112, 112, `<div style="width:70px;height:60px">${IC.mega()}</div>`, 'x');
      css(m, {width: '112px', height: '112px', borderRadius: '50%'});
      s.add(it(m, {x, y: 1062, t0: tm, in: 'pop', snd: i % 2 ? false : 'pop', float: 6}));
      s.add(pulse({x, y: 1062, t0: tm + 0.1, t1, per: 1.8, r0: 0.9, r1: 1.8, bw: 3}));
    });
    s.add(tagp('سیاسي جوړښتونه', {x: 730, y: 800, t0: WT('S3.b', 'سیاسي'), cls: 'b'}));
    s.add(tagp('پوځي جوړښتونه', {x: 330, y: 800, t0: WT('S3.b', 'پوځي'), cls: ''}));
    s.add(lbl('ګڼ اعلانونه', {x: 540, y: 922, t0: WT('S3.b', 'ګڼ'), cls: 'md'}));
  }

  // ---------------------------------------------------------------- 14. names and slogans change; the faces do not
  {
    const t0 = B('S3.c'), t1 = B('S3.e');
    const s = mkShot({t0, t1, in: 'cut', out: 'blur', push: 0.035});
    SH.names = s;
    const XS = [870, 540, 210], Y = 1080;
    const tF = WT('S3.d', 'مشري'), tC = WT('S3.d', 'څېرې');
    const keys = (i) => Array.from({length: 7}, (_, k) => t0 + 1.2 + i * 0.25 + k * 1.45).filter((x) => x < t1);
    XS.forEach((x, i) => {
      s.add(it(box(300, 540, ''), {x, y: Y, t0: t0 + 0.52, in: 'fade', din: 0.12, snd: false, float: 0}));
      const nf = ['#2a62e8', '#0d1f4f', '#5b8cff', '#13296b'].map((bg) => `<div style="height:84px;display:flex;align-items:center;justify-content:center;background:${bg};color:#fff;font:900 40px Quds;border-radius:14px">نوم</div>`);
      const sf = ['#dfe8fb', '#c9d9ff', '#eef3fd', '#b9c6dc'].map((bg) => `<div style="height:84px;display:flex;align-items:center;justify-content:center;background:${bg};color:${C.navy};font:900 40px Quds;border-radius:14px">شعار</div>`);
      s.add(flip(nf, {x, y: Y - 180, t0: t0 + 0.7 + i * 0.1, w: 240, hh: 84, keys: keys(i), in: 'pop', float: 0}));
      s.add(flip(sf, {x, y: Y + 180, t0: t0 + 0.8 + i * 0.1, w: 240, hh: 84, keys: keys(i).map((k) => k + 0.6), in: 'pop', float: 0}));
      const av = h('div', '', `<div style="position:absolute;left:28px;top:26px;width:104px;height:140px">${IC.person(C.navy2)}</div>`);
      css(av, {width: '160px', height: '160px', borderRadius: '50%', background: C.pale, overflow: 'hidden', boxShadow: `0 0 0 6px #fff, 0 0 0 10px ${C.blue}`});
      s.add(it(av, {x, y: Y, t0: tF + i * 0.12, t1: t1 - 0.1, dout: 0.05, in: 'pop', float: 0, snd: i ? false : 'pop'}));
    });
    s.add(draw('M790 1080 L620 1080 M460 1080 L290 1080', {...FULL, t0: tC, dur: 0.5, dash: [12, 9], width: 6, color: C.blue, tip: false, dot: false}));
    s.add(tagp('هماغه پخوانۍ څېرې', {x: 540, y: 1430, t0: tC + 0.2, cls: 'b'}));
  }

  // ---------------------------------------------------------------- 15. the tug over power and money
  {
    const t0 = B('S3.e'), t1 = B('S3.f');
    const s = mkShot({t0, t1, in: 'cut', out: 'blur', push: 0.04});
    SH.tug = s;
    const C0 = [540, 1090];
    const core = box(340, 340, `<div style="position:absolute;left:44px;top:40px;width:170px;height:200px">${IC.chair()}</div><div style="position:absolute;right:30px;bottom:40px;width:130px;height:120px">${IC.coins()}</div>`, 'card');
    css(core, {borderRadius: '50%'});
    const tW = WT('S3.e', 'واک');
    s.add(it(core, {x: C0[0], y: C0[1], t0: t0 + 0.3, t1: t1 - 0.1, dout: 0.05, in: 'pop', float: 0, tick: (t, el) => { el.style.transform = `translate(${(t > tW ? 5 * Math.sin(t * 23) * Math.exp(-((t - tW) % 1.5) * 2) : 0).toFixed(1)}px, 0)`; }}));
    s.add(tagp('واک او مالي امکانات', {x: 540, y: 850, t0: tW, cls: 'b'}));
    const P = [[170, 1010], [910, 1010], [540, 1480]];
    P.forEach(([x, y], i) => {
      const tp = t0 + 0.5 + i * 0.15;
      const e = box(160, 185, IC.person(i === 1 ? C.blue : C.navy2), '');
      s.add(it(e, {x, y, t0: Math.max(t0 + 0.55, tp), in: 'fade', din: 0.15, snd: false, float: 0}));
      // a taut rope from the core to each man, pulling
      const dx = x - C0[0], dy = y - C0[1], L = Math.hypot(dx, dy);
      const ax = C0[0] + dx / L * 190, ay = C0[1] + dy / L * 190, bx = x - dx / L * 115, by = y - dy / L * 115;
      s.add(draw(`M${ax.toFixed(0)} ${ay.toFixed(0)} L${bx.toFixed(0)} ${by.toFixed(0)}`, {...FULL, t0: tW - 0.2 + i * 0.12, dur: 0.4, width: 7, color: C.ink, dot: false, tipColor: C.blue, snd: i ? false : 'draw', float: 0,
        tick: (t, el) => { el.style.transform = `translate(${(dx / L * 6 * Math.sin(t * 9 + i)).toFixed(1)}px, ${(dy / L * 6 * Math.sin(t * 9 + i)).toFixed(1)}px)`; }}));
    });
    const tg = WT('S3.e', 'تګلارې');
    const br = box(120, 120, `<div style="width:76px;height:76px">${IC.brokenLoop()}</div>`, 'x');
    css(br, {width: '120px', height: '120px', borderRadius: '50%'});
    s.add(it(br, {x: 860, y: 1330, t0: tg, in: 'pop'}));
    s.add(lbl('ګډه تګلاره نشته', {x: 860, y: 1440, t0: tg + 0.15, cls: 'sm'}));
  }

  // ---------------------------------------------------------------- 16. every group splits into parts
  {
    const t0 = B('S3.f'), t1 = B('S4');
    const s = mkShot({t0, t1, in: 'cut', out: 'pan', push: 0.04});
    SH.split = s;
    const tv = WT('S3.f', 'وېشل');
    s.add(fracture({x: 540, y: 1080, t0: t0 + 0.5, in: 'fade', din: 0.1, snd: false, w: 640, h: 330, cls: 'blk', crackAt: WT('S3.f', 'برخو') - 0.1, splitAt: tv, spread: 6,
      html: `<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;gap:30px;font:950 110px Quds;color:#fff"><div style="width:130px;height:110px">${IC.people()}</div>ډله</div>`,
      crack: 'M330 0 L300 90 L360 170 L310 250 L340 330 M0 150 L120 170 L210 140 L310 170 M340 175 L460 200 L560 160 L640 190',
      pieces: [[[0, 0], [51, 0], [47, 27], [48, 51], [33, 51], [19, 42], [0, 45]], [[51, 0], [100, 0], [100, 58], [87, 48], [72, 61], [53, 53], [56, 51], [47, 27]], [[0, 45], [19, 42], [33, 51], [48, 51], [56, 51], [48, 76], [53, 100], [0, 100]], [[56, 51], [53, 53], [72, 61], [87, 48], [100, 58], [100, 100], [53, 100], [48, 76]]]}));
    s.add(burst({x: 540, y: 1080, t0: tv + 0.05, t1: tv + 1.8, n: 24}));
  }

  // ---------------------------------------------------------------- 17. the causes: a question, then the checklist
  {
    const t0 = B('S4'), t1 = B('S4.b');
    const s = mkShot({t0, t1, in: 'pan', out: 'blur', push: 0.02});
    SH.list = s;
    const tA = B('S4.a');
    s.add(draw('M650 900 C 650 760, 430 740, 420 880 C 410 990, 540 1010, 540 1120 L540 1190', {...FULL, t0: t0 + 0.3, dur: 0.9, width: 30, color: C.ink, tipColor: C.blue, tipSize: 34, dotR: 0, t1: tA, dout: 0.3}));
    s.add(diamond({x: 540, y: 1290, d: 46, color: C.blue, t0: t0 + 1.15, t1: tA, snd: false, in: 'fade', din: 0.06}));
    s.add(pulse({x: 540, y: 1050, t0: t0 + 1.2, t1: tA, per: 1.6, r0: 2, r1: 4, color: C.blue}));
    const rows = [
      ['S4.1', IC.chair(), 'د مشرتابه او واک پر سر سیالي'],
      ['S4.2', IC.coins(), 'مالي امکانات او بهرنۍ مرستې'],
      ['S4.3', IC.strings(), 'شخصي ګټې او سیاسي نفوذ'],
      ['S4.4', IC.globe(), 'له بهرنیو هېوادونو سره اړیکې'],
      ['S4.5', IC.brokenLoop(), 'ګډه تګلاره او متقابل باور'],
    ];
    const PY = 1110, top = PY - 430, RH = 150;
    const pp = box(920, 860, `<div class="hlrow" style="position:absolute;left:14px;right:14px;height:${RH - 16}px;border-radius:16px;background:linear-gradient(270deg,#dfe8fb,rgba(223,232,251,0));opacity:0"></div>` +
      rows.map((r, i) => `<div style="position:absolute;left:40px;right:40px;top:${42 + i * RH + RH}px;height:2px;background:${i < 4 ? '#e3e9f4' : 'transparent'}"></div>`).join(''), 'paper');
    const hl = pp.querySelector('.hlrow');
    const ts = rows.map(([id]) => B(id));
    s.add(it(pp, {x: 40, y: 300, s: 1.25, t0: tA - 0.1, t1: t1 - 0.1, dout: 0.05, in: 'fade', din: 0.05, snd: 'paper', float: 0, rk: [[0, -14], [tA, -1.5]],
      path: [[tA - 0.1, {x: 540, y: PY, s: 1}, 0.6]], tick: (t) => {
        let yk = -1;
        ts.forEach((tt, i) => { if (t >= tt) yk = yk < 0 ? i : lerp(yk, i, E.io(prog(t, tt, tt + 0.45))); });
        hl.style.opacity = yk < 0 ? '0' : '1';
        hl.style.top = (42 + 8 + Math.max(0, yk) * RH).toFixed(1) + 'px';
      }}));
    rows.forEach(([id, svg, text], i) => {
      const y = top + 42 + i * RH + RH / 2 - 10;
      const tt = B(id);
      const ph = h('div', '', `<div class="ph" style="width:${[460, 420, 380, 440, 400][i]}px"></div>`);
      s.add(it(ph, {x: 520, y, t0: tA + 0.4 + i * 0.1, t1: tt - 0.05, dout: 0.25, in: 'fade', float: 0, snd: false, rk: [[0, -1.5]]}));
      s.add(check({x: 920, y, t0: tA + 0.35 + i * 0.1, t1: t1 - 0.1, dout: 0.08, tick: tt + 0.55, float: 0}));
      const ic = box(80, 80, svg, '');
      s.add(it(ic, {x: 810, y, t0: tt + 0.05, t1: t1 - 0.1, dout: 0.08, in: 'pop', float: 0, snd: false}));
      const tx = h('div', '', text);
      css(tx, {font: '800 40px Quds', color: C.ink, whiteSpace: 'nowrap', width: '600px', textAlign: 'right'});
      s.add(it(tx, {x: 430, y, t0: tt, t1: t1 - 0.1, dout: 0.08, in: 'side', from: 70, float: 0, snd: false}));
    });
  }

  // ---------------------------------------------------------------- 18. instead of one front, many small streams
  {
    const t0 = B('S4.b'), t1 = B('S5');
    const s = mkShot({t0, t1, in: 'cut', out: 'tilt', push: 0.03});
    SH.unity = s;
    const tZ = WT('S4.b', 'ځای'), tK = WT('S4.c', 'کوچني');
    s.add(fracture({x: 540, y: 1000, t0: t0 + 0.5, in: 'fade', din: 0.1, snd: false, w: 760, h: 320, cls: 'blk', crackAt: tZ + 0.35, splitAt: tK, spread: 7,
      html: `<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;gap:34px;font:950 84px Quds;color:#fff"><div style="width:110px;height:130px">${IC.shield()}</div>واحده جبهه</div>`,
      crack: 'M250 0 L280 110 L230 200 L260 320 M520 0 L490 120 L540 210 L500 320 M0 160 L250 160 M260 170 L500 175 M510 165 L760 150',
      pieces: [[[0, 0], [33, 0], [37, 34], [30, 50], [0, 50]], [[33, 0], [68, 0], [64, 37], [71, 54], [34, 53], [30, 50], [37, 34]], [[68, 0], [100, 0], [100, 47], [71, 54], [64, 37]], [[0, 50], [30, 50], [34, 53], [30, 62], [34, 100], [0, 100]], [[34, 53], [71, 54], [66, 100], [34, 100], [30, 62]], [[71, 54], [100, 47], [100, 100], [66, 100]]]}));
    s.add(draw('M110 1090 L970 900', {...FULL, t0: tZ, dur: 0.4, width: 12, color: C.blue, tip: false, dot: false, snd: 'strike', t1: tK, dout: 0.3}));
    const ends = [[150, 1470], [340, 1520], [540, 1540], [740, 1520], [930, 1470]];
    ends.forEach(([x, y], i) => {
      s.add(draw(`M540 1120 C ${540 + (x - 540) * 0.2} 1300, ${x} ${y - 200}, ${x} ${y}`, {...FULL, t0: tK + 0.35 + i * 0.07, dur: 0.7, dash: [14, 10], width: 7, color: C.blue, dot: false, tipSize: 26, snd: i ? false : 'draw'}));
    });
  }

  // ---------------------------------------------------------------- 19. activities and results: the scale, level
  {
    const t0 = B('S5'), t1 = B('S5.a');
    const s = mkShot({t0, t1, in: 'tilt', out: 'zoom', focusOut: [880, 1160], push: 0.03, pre: 0.6});
    s.add(draw('M1240 260 C 900 230, 520 380, 420 760 C 340 1060, 520 1300, 700 1470 C 840 1600, 980 1700, 1240 1720',
      {x: 540, y: -1280 + 1600, w: 1080, h: 3200, t0: t0 - 0.45, dur: 0.95, color: C.navy, width: 66, tip: false, dot: false, snd: 'swoosh', erase: [t0 + 0.55, 0.55]}));
    s.add(scale({x: 540, y: 1180, t0: t0 + 0.3, tilt: [[0, 0], [t0 + 1.2, 3], [t0 + 2.4, -2], [t0 + 3.4, 0]], lLabel: 'پایلې', rLabel: 'فعالیتونه'}));
  }

  // ---------------------------------------------------------------- 20. statements and meetings; talk of change; the rift
  {
    const t0 = B('S5.a'), t1 = B('S5.d');
    const s = mkShot({t0, t1, in: 'zoom', focusIn: [880, 1160], out: 'zoomout', push: 0.03});
    const tc = WT('S5.c', 'ژور');
    const card2 = (svg, name) => box(380, 360, `<div style="position:absolute;left:95px;top:40px;width:190px;height:190px">${svg}</div><div class="lbl md" style="position:absolute;left:0;right:0;top:262px">${name}</div>`);
    s.add(it(card2(IC.doc(), 'اعلامیې'), {x: 770, y: 1250, t0: WT('S5.a', 'اعلامیو') - 0.1, in: 'up', snd: 'card', path: [[tc + 0.3, {x: 800, y: 1250}]], pd: 1, rk: [[0, 0], [tc + 0.3, 2.5]]}));
    s.add(it(card2(IC.meet(), 'غونډې'), {x: 310, y: 1250, t0: WT('S5.a', 'غونډو') - 0.1, in: 'up', snd: 'card', path: [[tc + 0.3, {x: 280, y: 1250}]], pd: 1, rk: [[0, 0], [tc + 0.3, -2.5]]}));
    const tb = B('S5.b');
    s.add(typing({x: 770, y: 880, t0: tb, t1: WT('S5.b', 'بدلون') - 0.1, dout: 0.2}));
    s.add(typing({x: 310, y: 880, t0: tb + 0.3, t1: WT('S5.b', 'حل') - 0.1, dout: 0.2}));
    const bub = (txt) => { const e = h('div', 'bubble', txt); css(e, {whiteSpace: 'nowrap', fontSize: '44px', fontWeight: '800'}); return e; };
    s.add(it(bub('سیاسي بدلون'), {x: 770, y: 880, t0: WT('S5.b', 'بدلون'), in: 'pop', path: [[tc + 0.3, {x: 805, y: 870, o: 0.55}]], pd: 1}));
    s.add(it(bub('د مسایلو حل'), {x: 310, y: 880, t0: WT('S5.b', 'حل'), in: 'pop', path: [[tc + 0.3, {x: 275, y: 870, o: 0.55}]], pd: 1}));
    s.add(draw('M540 660 L518 760 L566 860 L512 960 L560 1060 L514 1160 L568 1270 L524 1370 L548 1500', {...FULL, t0: tc, dur: 0.6, color: C.blue, width: 10, tip: false, dot: false, snd: 'crack', ease: E.out}));
    s.add(pulse({x: 540, y: 1080, t0: tc + 0.6, t1, per: 1.4, r0: 0.6, r1: 2.2}));
    s.add(tagp('اختلافات دوام لري', {x: 540, y: 1520, t0: WT('S5.c', 'دوام'), cls: 'b'}));
  }

  // ---------------------------------------------------------------- 21. instead of results, new groups — and foreign strings
  {
    const t0 = B('S5.d'), t1 = B('S6');
    const s = mkShot({t0, t1, in: 'zoomout', out: 'iris', push: 0.03});
    SH.scale = s;
    const tE = WT('S5.e', 'نویو');
    const drops = [0, 1, 2, 3, 4, 5].map((i) => ['L', tE + 0.1 + i * 0.45, i % 2 ? 70 : 84, 56]);
    const tilt = [[0, 0], [t0 + 1.0, 4], [t0 + 2.0, 1], ...drops.map(([, tt], i) => [tt + 0.32, -3 - i * 2.4])];
    s.add(scale({x: 540, y: 1220, t0: t0 + 0.05, tilt, rLabel: 'عملي پایلې', lLabel: 'نوې ډلې', drops}));
    s.add(tagp('جلا کېدل', {x: 200, y: 905, t0: WT('S5.e', 'جلا'), cls: ''}));
    const tS = WT('S5.f', 'ملاتړ');
    const gl = box(150, 150, `<div style="width:96px;height:96px">${IC.globe()}</div>`, 'node');
    css(gl, {width: '150px', height: '150px'});
    s.add(it(gl, {x: 540, y: 700, t0: WT('S5.f', 'بهرنیو') - 0.1, in: 'down', float: 4}));
    s.add(tagp('ملاتړ او نفوذ', {x: 800, y: 700, t0: tS, cls: 'b'}));
    [[200, 1180], [540, 1170], [880, 1180]].forEach(([x, y], i) => {
      s.add(draw(`M540 780 C ${540 + (x - 540) * 0.3} 900, ${x} ${y - 260}, ${x} ${y - 120}`, {...FULL, t0: tS + 0.1 + i * 0.1, dur: 0.7, dash: [10, 9], width: 5, color: C.mute, dot: false, tipSize: 18, tipColor: C.blue, snd: i ? false : 'draw',
        tick: (t, el) => { el.style.transform = `rotate(${(0.6 * Math.sin(t * 1.3 + i)).toFixed(2)}deg)`; }}));
    });
  }

  // ---------------------------------------------------------------- 22. dark: the conclusion; the tree keeps splitting
  {
    const t0 = B('S6'), t1 = B('S6.b');
    const s = mkShot({t0, t1, in: 'iris', out: 'light', push: 0.05});
    SH.dark2 = s;
    const L1 = B('S6.a') + 0.1, L2 = WT('S6.a', 'نوې'), L3 = WT('S6.a', 'انشعابونو'), L4 = WT('S6.a', 'دوام');
    const g = {...FULL, dot: false, tipColor: '#ffffff'};
    void L1;
    s.add(draw('M540 1540 L540 1300', {...g, t0: t0 + 0.55, dur: 0.01, color: '#ffffff', width: 12, dot: true, dotColor: '#9fc0ff', tip: false, snd: false}));
    const lv = [
      [L2, [[540, 1300, 360, 1110], [540, 1300, 720, 1110]]],
      [L3, [[360, 1110, 250, 930], [360, 1110, 450, 930], [720, 1110, 630, 930], [720, 1110, 830, 930]]],
      [L4, [[250, 930, 190, 780], [250, 930, 300, 780], [450, 930, 410, 780], [450, 930, 500, 780], [630, 930, 590, 780], [630, 930, 690, 780], [830, 930, 790, 780], [830, 930, 900, 760]]],
    ];
    lv.forEach(([tt, segs], li) => segs.forEach(([x0, y0, x1, y1], k) => {
      s.add(draw(`M${x0} ${y0} C ${x0} ${(y0 + y1) / 2}, ${x1} ${(y0 + y1) / 2 + 30}, ${x1} ${y1}`, {...g, t0: tt + k * 0.05, dur: 0.55, dash: [18, 12], width: 10 - li * 2, color: li === 2 && k === 7 ? '#ffffff' : '#7fa8ff', tipSize: 18 - li * 3, snd: k ? false : 'draw'}));
    }));
    const tN = WT('S6.a', 'بېلګه');
    s.add(tagp('نوې جبهه', {x: 900, y: 690, t0: tN, t1: t1 - 0.05, dout: 0.05, cls: 'l', float: 0}));
    s.add(pulse({x: 900, y: 760, t0: tN, t1, color: '#ffffff', bw: 3}));
  }

  // ---------------------------------------------------------------- 23. new names, new fronts, repeated slogans — and the same problems
  {
    const t0 = B('S6.b'), t1 = B('S6.e');
    const s = mkShot({t0, t1, in: 'light', out: 'shrink', push: 0.03});
    SH.stamps = s;
    const tc = WT('S6.c', 'اختلافات');
    const P = [[810, 1050, 6, 'نومونه', 'نوي نومونه'], [540, 1020, -2, 'جبهې', 'نوې جبهې'], [270, 1050, -7, 'شعارونه', 'تکراري شعارونه']];
    P.forEach(([x, y, r, w, st], i) => {
      const lines = [0, 1, 2, 3, 4, 5].map((k) => `<div class="ph" style="position:absolute;right:34px;top:${74 + k * 56}px;width:${[250, 200, 262, 180, 230, 140][k]}px;height:15px"></div>`).join('');
      const mid = i === 1; // the middle sheet is the dark scene's «نوې جبهه» tag, unfolded (see the links)
      s.add(it(box(330, 470, lines, 'paper'), {x, y, t0: mid ? t0 + 0.55 : t0 + 0.15 + i * 0.12, in: mid ? 'fade' : 'down', din: mid ? 0.12 : undefined, snd: mid ? false : 'paper', float: mid ? 0 : 4, rk: mid ? [[0, r]] : [[0, r * 2.5], [t0 + 0.2 + i * 0.12, r]], path: [[tc + 0.35, {x, y: y + (i === 1 ? -26 : 26)}]], pd: 0.8}));
      s.add(stamp(st, {x, y: y + 30, t0: WT('S6.b', w) - 0.15, size: st.length > 10 ? 46 : 58, rot: r - 6, path: [[tc + 0.35, {x, y: y + 20 + (i === 1 ? -26 : 26)}]], pd: 0.8}));
    });
    s.add(draw('M40 1110 L170 1080 L260 1124 L380 1082 L480 1128 L600 1080 L700 1124 L820 1084 L930 1120 L1040 1090', {...FULL, t0: tc, dur: 0.5, color: C.blue, width: 9, tip: false, dot: false, snd: 'crack', ease: E.out}));
    const tD = B('S6.d');
    const chip = (svg, text) => { const e = h('div', 'chip', `<div style="width:64px;height:64px">${svg}</div><span>${text}</span>`); css(e, {fontSize: '38px', height: '96px'}); return e; };
    s.add(it(chip(IC.strings(), 'د نفوذ سیالۍ'), {x: 770, y: 1420, t0: WT('S6.d', 'نفوذ') - 0.1, in: 'up', snd: 'card'}));
    s.add(it(chip(IC.brokenLoop(), 'د ګډې تګلارې نشتوالی'), {x: 310, y: 1420, t0: WT('S6.d', 'تګلارې') - 0.1, in: 'up', snd: 'card'}));
    void tD;
  }

  // ---------------------------------------------------------------- 24. recap: the camera pulls back over everything; then the end card
  {
    const t0 = B('S6.e'), t1 = VE + 0.8;
    const s = mkShot({t0, t1, in: 'cut', out: 'cut', push: 0});
    const mini = {
      tree: I('0 0 200 200', `<path d="M100 186 V110" stroke="${C.ink}" stroke-width="8"/><path d="M100 110 C100 80 50 80 48 40 M100 110 C100 80 150 80 152 40 M100 150 C110 130 150 130 170 100" stroke="${C.blue}" stroke-width="7" stroke-dasharray="12 8" fill="none"/>`),
      cards: I('0 0 200 200', `<rect x="18" y="40" width="74" height="110" rx="10" fill="${C.pale}" transform="rotate(-5 55 95)"/><rect x="108" y="40" width="74" height="110" rx="10" fill="#c9d9ff" transform="rotate(5 145 95)"/><path d="M100 30 L92 70 L106 100 L94 130 L102 170" stroke="${C.blue}" stroke-width="5" fill="none"/>`),
      nodes: I('0 0 200 200', `<circle cx="100" cy="50" r="28" fill="${C.navy}"/><circle cx="40" cy="150" r="24" fill="${C.blue}"/><circle cx="160" cy="150" r="24" fill="${C.blue}"/><path d="M84 72 L58 126" stroke="${C.ink}" stroke-width="6" stroke-dasharray="10 7"/><path d="M116 72 L128 96 M136 110 L146 128" stroke="${C.ink}" stroke-width="6"/>`),
      list: I('0 0 200 200', [0, 1, 2, 3, 4].map((k) => `<rect x="146" y="${22 + k * 34}" width="26" height="26" rx="5" fill="#fff" stroke="${C.ink}" stroke-width="4"/><path d="M151 ${36 + k * 34} l6 6 l11 -13" stroke="${C.blue}" stroke-width="5" fill="none"/><rect x="28" y="${29 + k * 34}" width="${[104, 90, 98, 80, 94][k]}" height="10" rx="5" fill="#cdd7ea"/>`).join('')),
      tower: I('0 0 200 200', `${[0, 1, 2].map((k) => `<rect x="${50 + k * 4}" y="${150 - k * 34}" width="${100 - k * 8}" height="30" rx="6" fill="${k % 2 ? C.blue : C.navy}"/>`).join('')}<rect x="120" y="40" width="70" height="30" rx="6" fill="${C.navy}" transform="rotate(35 155 55)"/>`),
      stamps: I('0 0 200 200', `<rect x="30" y="40" width="140" height="120" rx="8" fill="#fff" stroke="#e3e9f4" stroke-width="3"/><rect x="48" y="78" width="104" height="44" rx="6" fill="none" stroke="${C.blue}" stroke-width="6" transform="rotate(-9 100 100)"/>`),
      cal: I('0 0 200 200', [0, 1, 2, 3, 4].map((k) => `<rect x="${12 + k * 36}" y="88" width="30" height="30" rx="5" fill="${C.navy}"/><rect x="${12 + k * 36}" y="88" width="30" height="9" rx="4" fill="${C.blue}"/>`).join('') + `<path d="M10 138 H190" stroke="${C.ink}" stroke-width="4" stroke-dasharray="9 6"/>`),
      scale: I('0 0 200 200', `<path d="M100 60 V170" stroke="${C.ink}" stroke-width="7"/><path d="M30 70 L170 50" stroke="${C.ink}" stroke-width="7" stroke-linecap="round"/><path d="M14 108 h46 l-6 10 h-34z" fill="${C.blue}"/><path d="M140 88 h46 l-6 10 h-34z" fill="${C.blue}"/><rect x="22" y="88" width="16" height="18" fill="${C.navy}"/><rect x="40" y="90" width="14" height="16" fill="${C.navy}"/><path d="M70 180 h60 l-10 -12 h-40z" fill="${C.ink}"/>`),
      strings: ICONS.strings(),
    };
    const order = ['tree', 'cards', 'nodes', 'cal', 'list', 'scale', 'tower', 'stamps', 'strings'];
    const grid = h('div', '');
    css(grid, {width: '1020px', height: '1020px'});
    order.forEach((k, i) => {
      const c = box(300, 300, `<div style="position:absolute;inset:40px">${mini[k]}</div>`, 'card');
      css(c, {position: 'absolute', left: (i % 3) * 360 + 'px', top: Math.floor(i / 3) * 360 + 'px'});
      grid.appendChild(c);
    });
    const tz = t0 + 0.1;
    // the last scene folds into its own tile (stamps); the camera pulls back over every scene; at the end
    // the whole canvas collapses into the centre as the first Hindukush disc grows from it
    s.add(it(grid, {x: 540, y: 1080, t0: t0 - 0.1, in: 'fade', din: 0.35, float: 0, snd: false, tick: (t, el) => {
      const k = E.io(prog(t, tz, tz + 4.2)), ke = E.in(prog(t, VE + 0.2, VE + 0.85));
      el.style.transform = `translateY(${(-360 * lerp(3.0, 0, k)).toFixed(1)}px) scale(${(lerp(3.0, 0.92, k) * (1 - ke)).toFixed(4)}) rotate(${lerp(-3, 0, k).toFixed(2)}deg)`;
      [...el.children].forEach((c, i) => {
        const a = E.out(prog(t, tz + 0.6 + i * 0.07, tz + 1.4 + i * 0.07));
        c.style.opacity = (i === 7 ? 1 : a).toFixed(3);
        c.style.transform = `translateY(${(Math.sin(t * 1.1 + i) * 5).toFixed(1)}px)`;
      });
    }}));
    cue('recap', tz);
    // drifting particles across the recap
    const pf = h('div', '');
    css(pf, {width: '1080px', height: '1920px'});
    const parts = Array.from({length: 34}, (_, i) => {
      const r = (k) => { const v = Math.sin((i * 9.13 + k * 3.7) * 91.7) * 43758.5; return v - Math.floor(v); };
      const d = h('div', '');
      const sz = 8 + r(1) * 16;
      css(d, {position: 'absolute', width: sz + 'px', height: sz + 'px', background: r(2) > 0.4 ? C.blue : C.ink, opacity: (0.25 + r(3) * 0.5).toFixed(2)});
      pf.appendChild(d);
      return {d, x: r(4) * 1080, y: 600 + r(5) * 1000, v: 20 + r(6) * 50, ph: r(7) * 6};
    });
    s.add(item(pf, {x: 540, y: 960, t0: tz + 0.8, in: 'fade', din: 0.8, snd: false, blurIn: 0, tick: (t) => {
      for (const p of parts) {
        const T = t - tz;
        p.d.style.transform = `translate(${(p.x + Math.sin(T * 0.8 + p.ph) * 30).toFixed(1)}px, ${(p.y - T * p.v).toFixed(1)}px) rotate(${(45 + T * 40).toFixed(1)}deg)`;
      }
    }}));
    const tB = WT('S6.e', 'اساسي');
    s.add(draw('M540 588 L1008 588 Q1030 588 1030 610 L1030 1550 Q1030 1572 1008 1572 L72 1572 Q50 1572 50 1550 L50 610 Q50 588 72 588 Z', {...FULL, t0: tB, dur: 1.1, width: 8, color: C.blue, tip: false, dot: false, snd: 'draw'}));
  }

  // ================================================================================================
  // CARRIED SUBJECTS — as in the reference, no scene simply replaces the last: one object of each scene
  // travels (and changes shape) to become an object of the next. Geometry is taken from each shot's own
  // camera at the hand-over instant, so the object leaves and lands exactly where it is drawn.
  const scr = (S_, t, x, y, w, hh, rot = 0) => { const p = screenAt(S_, t, x, y); return {x: p.x, y: p.y, w: w * p.s, h: hh * p.s, rot: rot + p.r}; };
  const carry = (o) => BR.push(bridge(CL, o));
  const carryLine = (o) => BR.push(bridgeLine(CL, o));
  const avatar = (c) => `<span style="width:54px;height:54px;border-radius:50%;background:${c === '#ffffff' ? 'rgba(255,255,255,.18)' : C.pale};overflow:hidden;display:grid;place-items:center;flex:none"><span style="width:38px;height:46px;margin-top:12px;display:block">${ICONS.person(c)}</span></span>`;
  const rowHTML = (name, c, txt) => `<div style="display:flex;align-items:center;gap:16px;font:800 40px Quds;color:${txt};white-space:nowrap">${avatar(c)}<span>${name}</span></div>`;
  const personHTML = (name, ring, fill, line) => `<div style="position:relative;width:390px;height:500px;flex:none">
      <div style="position:absolute;left:50%;top:56px;width:220px;height:220px;margin-left:-110px;border-radius:50%;background:${ring};overflow:hidden"><div style="position:absolute;left:35px;top:40px;width:150px;height:190px">${ICONS.person(fill)}</div></div>
      <div class="lbl md" style="position:absolute;left:0;right:0;top:330px;font-size:${name.length > 11 ? 40 : 46}px">${name}</div>
      <div style="position:absolute;left:50%;top:420px;width:120px;height:8px;margin-left:-60px;border-radius:4px;background:${line}"></div></div>`;
  const icn = (svg, pc = 52, dy = 0) => `<div style="width:${pc}%;height:${pc}%;margin-top:${dy}%">${svg}</div>`;
  const RING = '0 22px 46px rgba(13,31,79,.18), inset 0 0 0 8px #dfe8fb';

  // intro → title: the tick under the logo hops down and becomes the root of the tree
  {
    const a = B('T.a'), end = scr(SH.tree, a - 0.32, 540, 1530, 34, 34);
    carry({keys: [[LEAD - 1.45, {x: 368, y: 1049, w: 16, h: 16, r: 1, c: '#0b1a3c', rot: 45}], [a - 0.32, {...end, r: 17, c: '#0b1a3c', rot: 45, arc: 170}]], shadow: 'none', snd: 'hop', hold: 0.06});
  }
  // title → new phase: the stretched kashida of «بېلتون» falls and lays itself down as the opposition's line
  {
    const T = B('T.d'), end = scr(SH.forks, T + 0.9, 550, 1150, 920, 10);
    carry({keys: [[T + 0.36, {x: 540, y: 501, w: 1120, h: 17, r: 8, c: '#2a62e8'}], [T + 0.9, {...end, r: 5, c: '#0b1a3c'}]], shadow: 'none', snd: 'fall', hold: 0.1});
  }
  // the front → the rift (iris): both members lift out of their cards and become the two portraits
  {
    const T = B('I6'), ta = T - 0.15, tb = T + 0.62;
    const r1 = scr(SH.org, ta, 540, 888 - 38 * 0.82, 760 * 0.82, 104 * 0.82), r2 = scr(SH.org, ta, 540, 1397, 760, 104);
    const c1 = scr(SH.dark, tb, 300, 1070, 390, 500, -4), c2 = scr(SH.dark, tb, 780, 1070, 390, 500, 4);
    carry({keys: [[ta, {...r1, r: 15, c: '#13296b'}], [T + 0.2, {x: r1.x - 60, y: r1.y + 40, w: 420, h: 300, r: 22, c: '#fbfcff', rot: -8}], [tb, {...c1, r: 26, c: '#fbfcff'}]],
      html0: rowHTML('احمد مسعود', '#ffffff', '#ffffff'), html1: personHTML('احمد مسعود', C.pale, C.navy2, C.navy), snd: 'lift'});
    carry({keys: [[ta, {...r2, r: 18, c: '#eef3fd'}], [T + 0.2, {x: r2.x + 60, y: r2.y - 60, w: 420, h: 300, r: 22, c: '#fbfcff', rot: 8}], [tb, {...c2, r: 26, c: '#fbfcff'}]],
      html0: rowHTML('عبدالحفیظ منصور', C.navy2, C.ink), html1: personHTML('عبدالحفیظ منصور', '#c9d9ff', C.blue, C.blue), snd: false});
  }
  // the rift → another split (back to light): the crack straightens and becomes the tree's new branch
  {
    const T = B('I7'), ta = T - 0.02, tb = T + 0.55;
    const crack = [[540, 690], [516, 784], [566, 872], [508, 968], [562, 1066], [516, 1168], [572, 1276], [526, 1372], [548, 1480]].reverse();
    const from = crack.map(([x, y]) => { const p = screenAt(SH.dark, ta, x, y); return [p.x, p.y]; });
    const bz = (u) => { const P = [[540, 1390], [560, 1300], [760, 1290], [905, 1120]], m = 1 - u; return [0, 1].map((k) => m * m * m * P[0][k] + 3 * m * m * u * P[1][k] + 3 * m * u * u * P[2][k] + u * u * u * P[3][k]); };
    const to = crack.map((_, i) => { const [x, y] = bz(i / 8); const p = screenAt(SH.tree2, tb, x, y); return [p.x, p.y]; });
    carryLine({t0: ta, t1: tb, from, to, c0: '#8fb3ff', c1: '#2a62e8', w0: 9, w1: 12, snd: 'carry'});
  }
  // another split → what lies behind: the magnifier comes to the new branch, then the camera follows it to the hidden reasons
  {
    const T = B('S1'), mg = `<div style="width:100%;height:100%">${IC.mag()}</div>`;
    carry({keys: [[T - 1.05, {x: 790, y: 1240, w: 30, h: 30, o: 0, rot: -25}], [T - 0.75, {x: 780, y: 1240, w: 210, h: 210, o: 1, rot: 0}], [T - 0.15, {x: 735, y: 1222, w: 210, h: 210, rot: 6}],
      [T + 0.5, {x: 870, y: 1120, w: 210, h: 210, rot: 0}], [T + 1.2, {x: 560, y: 1120, w: 210, h: 210, rot: -5}], [T + 2.0, {x: 250, y: 1120, w: 210, h: 210, rot: 5}], [T + 2.7, {x: 120, y: 1330, w: 170, h: 170, o: 0, rot: 0}]],
    html: mg, shadow: 'none', snd: 'soft', hold: 0});
  }
  // the three reasons → the information sheet: the cards gather into one paper
  {
    const T = B('S1.c'), ta = T - 0.1, tb = T + 0.5, pap = scr(SH.paper, tb, 540, 1080, 680, 800, -3);
    [[852, IC.chair(), 'مشرتابه'], [540, IC.globe(), 'بهرنۍ اړیکې'], [228, IC.doc(), 'سیاسي تګلارې']].forEach(([x, svg, name], i) => {
      const a = scr(SH.behind, ta, x, 1090, 286, 360);
      carry({keys: [[ta, {...a, r: 24, c: '#fbfcff'}], [tb + i * 0.04, {...pap, r: 10, c: '#fdfefe'}]], hold: 0.1, snd: i ? false : 'gather',
        html0: `<div style="display:flex;flex-direction:column;align-items:center;gap:34px"><div style="width:160px;height:160px">${svg}</div><div style="font:800 ${name.length > 9 ? 38 : 44}px Quds;color:${C.ink};white-space:nowrap">${name}</div></div>`});
    });
  }
  // relations → reports: Massoud and Iran shrink into the small broken pair of the next scene
  {
    const T = B('S1.g'), ta = T - 0.1, tb = T + 0.5;
    [[540, 812, 425, IC.person(C.navy2)], [846, 1292, 155, IC.globe()]].forEach(([x, y, x2, svg], i) => {
      const a = scr(SH.nodes, ta, x, y, 230, 230), b = scr(SH.money, tb, x2, 955, 150, 150);
      carry({keys: [[ta, {...a, r: 115, c: '#fbfcff'}], [tb, {...b, r: 75, c: '#fbfcff'}]], html: icn(svg, 52), shadow: RING, snd: i ? false : 'carry'});
    });
  }
  // reports → the council: the front report flies out and opens into the new front's card
  {
    const T = B('S1.i'), ta = T - 0.15, tb = T + 0.55;
    const a = scr(SH.money, ta, 838, 764, 151, 194, 14), b = scr(SH.shura, tb, 540, 1070, 880, 820);
    carry({keys: [[ta, {...a, r: 8, c: '#fdfefe'}], [tb, {...b, r: 26, c: '#fbfcff'}]], snd: 'paper',
      html0: `<div style="width:70%">${[0, 1, 2, 3].map((k) => `<div class="ph${k === 1 ? ' b' : ''}" style="height:12px;margin:14px 0 14px auto;width:${[90, 70, 96, 60][k]}%"></div>`).join('')}</div>`});
  }
  // the council → biography: Mansour's row closes into his portrait at the top of the timeline
  {
    const T = B('S2'), ta = T - 0.05, tb = T + 0.6;
    const a = scr(SH.shura, ta, 540, 860, 792, 104), b = scr(SH.bio, tb, 862, 690, 150, 150);
    carry({keys: [[ta, {...a, r: 18, c: '#13296b'}], [tb, {...b, r: 75, c: '#fbfcff'}]], html0: rowHTML('عبدالحفیظ منصور', '#ffffff', '#ffffff'), html1: icn(IC.person(C.navy2), 58, 14), shadow: RING, snd: 'carry'});
  }
  // biography → old faces: the portrait rides the camera up and grows into the face of the next card
  {
    const T = B('S3'), ta = T - 0.1, tb = T + 0.62;
    const a = scr(SH.bio, ta, 862, 690, 150, 150), b = scr(SH.face, tb, 540, 1080, 300, 300);
    carry({keys: [[ta, {...a, r: 75, c: '#fbfcff'}], [tb, {...b, r: 150, c: '#dfe8fb'}]], html: icn(IC.person(C.navy2), 60, 16), shadow: '0 0 0 10px #ffffff, 0 22px 46px rgba(13,31,79,.2)', snd: 'carry'});
  }
  // the face card → five years: it folds down into the middle year
  {
    const T = B('S3.a'), ta = T - 0.05, tb = T + 0.5;
    const a = scr(SH.face, ta, 540, 1100, 660, 760), b = scr(SH.years, tb, 540, 1246, 132, 120);
    carry({keys: [[ta, {...a, r: 26, c: '#fbfcff'}], [tb, {...b, r: 14, c: '#0d1f4f'}]], html0: icn(IC.person(C.navy2), 40, 0), snd: 'carry'});
  }
  // three years → three fronts: the middle years rise and open into the name/slogan cards
  {
    const T = B('S3.c'), ta = T - 0.1, tb = T + 0.5;
    [[710, 870], [540, 540], [370, 210]].forEach(([x0, x1], i) => {
      const a = scr(SH.years, ta, x0, 1246, 132, 120), b = scr(SH.names, tb, x1, 1080, 300, 540);
      carry({keys: [[ta, {...a, r: 14, c: '#0d1f4f'}], [tb + i * 0.04, {...b, r: 26, c: '#fbfcff'}]], snd: i ? false : 'carry'});
    });
  }
  // the same faces → the tug: the three faces walk out and become the three men pulling at power
  {
    const T = B('S3.e'), ta = T - 0.1, tb = T + 0.55;
    [[870, 910, 1010, C.blue], [540, 540, 1480, C.navy2], [210, 170, 1010, C.navy2]].forEach(([x0, x1, y1, col], i) => {
      const a = scr(SH.names, ta, x0, 1080, 160, 160), b = scr(SH.tug, tb, x1, y1, 170, 170);
      carry({keys: [[ta, {...a, r: 80, c: '#dfe8fb'}], [tb, {...b, r: 85, c: '#dfe8fb'}]], html: icn(IC.person(col), 66, 22), shadow: 'none', hold: 0.25, snd: i ? false : 'carry'});
    });
  }
  // the tug → the split: the contested core is pressed into one block, «ډله»
  {
    const T = B('S3.f'), ta = T - 0.1, tb = T + 0.5;
    const a = scr(SH.tug, ta, 540, 1090, 340, 340), b = scr(SH.split, tb, 540, 1080, 640, 330);
    carry({keys: [[ta, {...a, r: 170, c: '#fbfcff'}], [tb, {...b, r: 22, c: '#1a3a9a'}]], snd: 'carry',
      html0: `<div style="display:flex;gap:8px;align-items:flex-end"><div style="width:120px;height:140px">${IC.chair()}</div><div style="width:100px;height:90px">${IC.coins()}</div></div>`,
      html1: `<div style="display:flex;align-items:center;gap:30px;font:950 110px Quds;color:#fff"><div style="width:130px;height:110px">${IC.people()}</div>ډله</div>`});
  }
  // the split → the causes: one shard spins away with the camera and lands as the dot of the question mark
  {
    const T = B('S4'), d = scr(SH.list, T + 1.15, 540, 1290, 46, 46);
    carry({keys: [[T - 0.3, {x: 540, y: 1080, w: 16, h: 16, r: 2, c: '#2a62e8', rot: 45, o: 0}], [T - 0.1, {x: 540, y: 1076, w: 34, h: 34, r: 2, c: '#2a62e8', rot: 135, o: 1}],
      [T + 0.6, {x: 560, y: 1170, w: 40, h: 40, r: 2, c: '#2a62e8', rot: 315, arc: 140}], [T + 1.15, {x: d.x, y: d.y, w: 46, h: 46, r: 2, c: '#2a62e8', rot: 405}]], shadow: '0 6px 14px rgba(13,31,79,.25)', snd: false, hold: 0.06});
  }
  // the checklist → one front: the sheet folds into the solid block «واحده جبهه»
  {
    const T = B('S4.b'), ta = T - 0.1, tb = T + 0.5;
    const a = scr(SH.list, ta, 540, 1110, 920, 860, -1.5), b = scr(SH.unity, tb, 540, 1000, 760, 320);
    carry({keys: [[ta, {...a, r: 10, c: '#fdfefe'}], [tb, {...b, r: 22, c: '#1a3a9a'}]], snd: 'carry',
      html0: `<div style="width:84%">${[0, 1, 2, 3, 4].map((k) => `<div style="display:flex;align-items:center;gap:22px;margin:34px 0"><span style="width:56px;height:56px;border:5px solid ${C.ink};border-radius:10px;display:block;flex:none"></span><span class="ph" style="height:14px;width:${[70, 62, 56, 66, 60][k]}%;display:block"></span></div>`).join('')}</div>`,
      html1: `<div style="display:flex;align-items:center;gap:34px;font:950 84px Quds;color:#fff"><div style="width:110px;height:130px">${IC.shield()}</div>واحده جبهه</div>`});
  }
  // the scale → the conclusion (iris): the scale's post survives the dark and becomes the trunk of the last tree
  {
    const T = B('S6'), ta = T - 0.05, tb = T + 0.55;
    const p0 = screenAt(SH.scale, ta, 540, 1110), p1 = screenAt(SH.scale, ta, 540, 1460);
    const q0 = screenAt(SH.dark2, tb, 540, 1300), q1 = screenAt(SH.dark2, tb, 540, 1540);
    carryLine({t0: ta, t1: tb, from: [[p0.x, p0.y], [p1.x, p1.y]], to: [[q0.x, q0.y], [q1.x, q1.y]], c0: '#0b1a3c', c1: '#ffffff', w0: 16, w1: 12, snd: 'carry'});
  }
  // the conclusion → the papers (back to light): the «نوې جبهه» tag unfolds into the middle sheet
  {
    const T = B('S6.b'), ta = T - 0.05, tb = T + 0.55;
    const a = scr(SH.dark2, ta, 900, 690, 196, 60), b = scr(SH.stamps, tb, 540, 1020, 330, 470, -2);
    carry({keys: [[ta, {...a, r: 10, c: '#dfe8fb'}], [tb, {...b, r: 10, c: '#fdfefe'}]], html0: `<div style="font:800 32px Quds;color:#13296b;white-space:nowrap">نوې جبهه</div>`, snd: 'paper'});
  }

  return {
    shots: S,
    render(t) { for (const s of S) s.render(t); for (const b of BR) b.render(t); },
  };
}
