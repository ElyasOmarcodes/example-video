import {buildScenes} from './scenes.js';
import {background, bigWord, hud, headlines, captions, intro, endCard, setDark, thumb} from './film.js';
import {iris} from './shots.js';
import {CUES, h} from './util.js';
import TL0 from '../assets/timeline.json';
import ENV0 from '../assets/env.json';

export const LEAD = 4.6; // thumbnail frame + logo sting before the narration starts
export const OUTRO = 5.6; // the Hindukush end card after the narration
const SIM = (window.SIM = {ready: false, error: null});
let readyRes;
const READY = new Promise((r) => { readyRes = r; });
window.__hf = window.__hf || {};
window.__hf.buildReady = window.__hf.buildReady || {};
window.__hf.buildReady.engine = READY;
const OFF = () => { try { return Number((window.__hyperframes && window.__hyperframes.getVariables && window.__hyperframes.getVariables().offset) || 0); } catch (e) { return 0; } };
window.addEventListener('hf-seek', (e) => {
  const t = e.detail.time + OFF();
  if (SIM.render) SIM.render(t);
  else if (e.detail.waitUntil) e.detail.waitUntil(READY.then(() => SIM.render(t)));
});
(async () => {
  try {
    const TL = JSON.parse(JSON.stringify(TL0)); // bundled: no network fetch while rendering
    for (const b of TL.beats) { b.t += LEAD; b.t1 += LEAD; }
    const VE = TL.duration + LEAD, END = VE + OUTRO;
    await Promise.all(['950 80px Quds', '900 80px Quds', '800 40px Quds', '700 40px Quds'].map((f) => document.fonts.load(f, 'ابپتټ')));
    const app = document.getElementById('app');
    const bg = background(app);
    const base = h('div', 'abs');
    base.style.cssText = 'width:1080px;height:1920px';
    app.appendChild(base);
    const big = bigWord(app, TL.beats);
    const world = h('div', 'abs');
    world.style.cssText = 'width:1080px;height:1920px';
    app.appendChild(world);
    const over = h('div', 'abs');
    over.style.cssText = 'width:1080px;height:1920px;pointer-events:none';
    app.appendChild(over);
    // carried subjects travel above the shots and the iris, under the headline and the HUD
    const carry = h('div', 'abs');
    carry.style.cssText = 'width:1080px;height:1920px;pointer-events:none';
    app.appendChild(carry);
    const B = (id) => TL.beats.find((b) => b.id === id).t;
    const S = buildScenes(world, TL, LEAD, VE, carry);
    const ir = iris(base, over, [{t0: B('I6'), t1: B('I7')}, {t0: B('S6'), t1: B('S6.b')}]);
    const EXIT = {
      'T.b': 'shrink', 'T.c': 'stretch', 'T.d': 'up', I1: 'shrink', I3: 'shrink', I4: 'shrink', I7: 'stretch',
      S1: 'shrink', 'S1.c': 'shrink', 'S1.g': 'shrink', 'S2.d': 'up', 'S3.a': 'shrink', 'S3.c': 'shrink', 'S3.f': 'stretch',
      'S4.b': 'shrink', 'S4.c': 'up', 'S5.a': 'shrink', 'S5.d': 'shrink', 'S6.c': 'shrink', 'S6.d': 'shrink',
    };
    const hl = headlines(app, TL.beats, {exit: EXIT, end: VE + 0.1});
    const sections = [
      {name: 'تازه انشعاب', t0: 0},
      {n: 1, name: 'د بېلتون عوامل', t0: B('S1')},
      {n: 2, name: 'سیاسي سابقه', t0: B('S2')},
      {n: 3, name: 'پخوانۍ څېرې', t0: B('S3')},
      {n: 4, name: 'اساسي عوامل', t0: B('S4')},
      {n: 5, name: 'فعالیتونه او پایلې', t0: B('S5')},
      {n: 6, name: 'پایله', t0: B('S6')},
    ];
    const hd = hud(app, sections, LEAD, VE);
    const env = ENV0;
    const cap = captions(app, TL.words, env, LEAD, LEAD - 0.5, VE + 0.25);
    const it = intro(app, LEAD, VE, 0.6);
    const th = thumb(app, 0.95);
    const ec = endCard(app, VE + 0.3);
    for (const im of document.images) { im.decoding = 'sync'; im.loading = 'eager'; }
    await Promise.all([...document.images].map((im) => (im.complete ? im.decode().catch(() => {}) : new Promise((r) => { im.onload = im.onerror = r; }))));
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
      it.render(t, dk);
      ec.render(t);
      th.render(t);
    };
    SIM.duration = END;
    SIM.render = render;
    SIM.cues = () => ({cues: CUES, lead: LEAD, ve: VE, duration: END, sections: sections.map((s) => s.t0)});
    const q = new URLSearchParams(location.search);
    render(Number(q.get('t') || 0));
    SIM.ready = true;
    readyRes(true);
    if (!q.has('capture') && q.has('play')) {
      const t0 = performance.now() / 1000 - Number(q.get('t') || 0);
      const loop = () => { render(performance.now() / 1000 - t0); requestAnimationFrame(loop); };
      loop();
    }
  } catch (e) {
    SIM.error = String((e && e.stack) || e);
    console.error(e);
    SIM.ready = true;
    readyRes(false);
  }
})();
