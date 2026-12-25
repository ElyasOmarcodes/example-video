// node render.mjs [ps fa en]  -> out/poster-<lang>.png and title-less out/scene-<lang>.png, 2880x2880
import { createRequire } from "node:module"; import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const { chromium } = createRequire(import.meta.url)("/opt/node22/lib/node_modules/playwright"), R = path.dirname(fileURLToPath(import.meta.url)), T = { js: "text/javascript", html: "text/html", jpg: "image/jpeg", png: "image/png", ttf: "font/ttf" };
const s = http.createServer((q, r) => { const f = path.join(R, "web", path.basename(q.url.split("?")[0])); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": T[f.split(".").pop()] }); fs.createReadStream(f).pipe(r); }).listen(0);
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1440, height: 1440 }, deviceScaleFactor: 2 }); p.on("pageerror", (e) => console.log("ERR", e.message));
for (const l of process.argv.slice(2).length ? process.argv.slice(2) : ["ps", "fa", "en"]) for (const t of [1, 0]) {
  await p.goto(`http://127.0.0.1:${s.address().port}/poster.html?lang=${l}&title=${t}`); await p.waitForFunction(() => window.READY); await p.waitForTimeout(400);
  await p.screenshot({ path: path.join(R, `out/${t ? "poster" : "scene"}-${l}.png`) });
}
await b.close(); s.close();
