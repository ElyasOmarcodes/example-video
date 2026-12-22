// Cover image: node tools/thumb.mjs <door picture> <out.jpg>
import { createRequire } from "node:module"; import path from "node:path"; import fs from "node:fs";
const { chromium } = createRequire(import.meta.url)("/opt/node22/lib/node_modules/playwright");
const [, , door, out] = process.argv, A = "file://" + path.resolve("film/assets"), D = "data:image/jpeg;base64," + fs.readFileSync(door).toString("base64");
const html = `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:Q;src:url(${A}/fonts/quds_black.ttf)}@font-face{font-family:M;src:url(${A}/fonts/m700.ttf)}
body{margin:0;width:1920px;height:1080px;overflow:hidden;background:#02131a;position:relative}
.d{position:absolute;inset:0;background:url(${D}) center/cover}.s{position:absolute;inset:0;background:linear-gradient(90deg,rgba(2,15,21,.93) 0,rgba(2,15,21,.72) 42%,rgba(2,15,21,0) 66%)}
.w{position:absolute;left:96px;top:92px;width:560px}.k{position:absolute;right:800px;top:285px;font:700 32px M;letter-spacing:14px;color:#0fe8b3}
.t{position:absolute;right:800px;top:352px;direction:rtl;font:148px/1.4 Q;color:#fff;white-space:nowrap}.t i{font-style:normal;color:#0fe8b3;text-shadow:0 0 70px rgba(15,232,179,.45)}
.u{position:absolute;left:100px;bottom:92px;height:84px;padding:0 44px;border-radius:42px;font:700 42px/82px M;color:#02231f;background:linear-gradient(100deg,#d9fff4,#35efc4 60%,#0fd6a5);box-shadow:0 0 60px rgba(15,232,179,.45)}
</style><div class="d"></div><div class="s"></div><img class="w" src="${A}/img/word.png"><div class="k">GRAND OPENING</div><div class="t">د بنیان کوډ دروازې<br><i>پرانیستل شوې!</i></div><div class="u">bunyan.codes</div>`;
fs.writeFileSync("/tmp/claude-0/s/047672714228/scratchpad/thumb.html", html);
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1920, height: 1080 } }); await p.goto("file:///tmp/claude-0/s/047672714228/scratchpad/thumb.html"); await p.evaluate(() => document.fonts.ready); await p.screenshot({ path: out, type: "jpeg", quality: 93 }); await b.close();
