// node tools/capture.mjs --from 0 --to 10 --out renders/film.mp4 [--fps 30] [--scale 1] [--crf 16]
// One continuous pass: a single headless Chromium steps SIM.render(t) through every frame in order
// (served by the local http server), screenshots each one and pipes the JPEGs into ONE ffmpeg encode.
// No parts, no joins: the film is a single stream from its first frame to its last.
import {spawn} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const MODS = process.env.MD_MODULES || new URL('../../claude-motion/node_modules', import.meta.url).pathname;
const {chromium} = await import(MODS + '/playwright/index.mjs');
const arg = (k, d) => {
  const i = process.argv.indexOf('--' + k);
  return i < 0 ? d : process.argv[i + 1];
};
const from = Number(arg('from', 0)), to = Number(arg('to', 5)), fps = Number(arg('fps', 30));
const out = path.resolve(arg('out', 'renders/test.mp4'));
const scale = Number(arg('scale', 1));
const crf = String(arg('crf', 16));
fs.mkdirSync(path.dirname(out), {recursive: true});
const browser = await chromium.launch({args: ['--ignore-gpu-blocklist', '--enable-webgl', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']});
const page = await browser.newPage({viewport: {width: 1080, height: 1920}, deviceScaleFactor: scale});
page.on('pageerror', (e) => console.error('[pageerror]', e.message));
await page.goto('http://127.0.0.1:8790/index.html?capture=1');
await page.waitForFunction(() => window.SIM && window.SIM.ready, null, {timeout: 300000});
const err = await page.evaluate(() => window.SIM.error);
if (err) { console.error(err); process.exit(1); }
const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', crf, '-g', String(fps * 2), '-pix_fmt', 'yuv420p', '-r', String(fps), '-movflags', '+faststart', out], {stdio: ['pipe', 'inherit', 'inherit']});
const n0 = Math.round(from * fps), n1 = Math.round(to * fps);
// warm-up: render a few frames ahead and wait, so the first captured frame is fully painted
for (const k of [n0 + 30, n0 + 15, n0]) { await page.evaluate((x) => window.SIM.render(x), k / fps); await page.screenshot({type: 'jpeg', quality: 50}); }
await page.waitForTimeout(1000);
const t0 = Date.now();
for (let i = n0; i < n1; i++) {
  await page.evaluate((x) => window.SIM.render(x), i / fps);
  const buf = await page.screenshot({type: 'jpeg', quality: 95});
  if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
  if ((i - n0) % 300 === 0) console.log(`frame ${i - n0}/${n1 - n0}  ${((Date.now() - t0) / 1000 / Math.max(1, i - n0)).toFixed(2)} s/frame`);
}
ff.stdin.end();
await new Promise((r) => ff.on('close', r));
await browser.close();
console.log('DONE', out, ((Date.now() - t0) / 1000).toFixed(0), 's');
