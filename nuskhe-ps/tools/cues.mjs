// Dump the film's sound cues: load every scene the way the player does and record each kit helper call.
// usage: node tools/cues.mjs  (from nuskhe-ps/) -> data/cues.json
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("/opt/node22/lib/node_modules/playwright");
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
const FILM = path.resolve("film");
const srv = http.createServer((q, r) => {
  const f = path.join(FILM, decodeURIComponent(q.url.split("?")[0]));
  if (!f.startsWith(FILM) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "content-type": f.endsWith(".js") ? "text/javascript" : "text/html" }); fs.createReadStream(f).pipe(r);
}).listen(0);
const port = srv.address().port;
const ids = fs.readdirSync(path.join(FILM, "compositions")).filter((f) => /^s\d\d\.html$/.test(f)).sort();
const b = await chromium.launch(); const p = await b.newPage();
await p.goto(`http://127.0.0.1:${port}/assets/js/data.js`);
await p.setContent(`<html><body></body></html>`);
for (const s of ["assets/js/gsap.min.js", "assets/js/data.js", "assets/js/kit.js", "assets/js/map.js"])
  if (fs.existsSync(path.join(FILM, s))) await p.addScriptTag({ url: `http://127.0.0.1:${port}/${s}` });
const out = await p.evaluate(async ({ ids, port }) => {
  window.__hkCueLog = []; window.__timelines = {};
  for (const f of ids) {
    const html = await (await fetch(`http://127.0.0.1:${port}/compositions/${f}`)).text();
    const t = document.createElement("template"); t.innerHTML = html;
    const inner = t.content.querySelector("template") || t;
    const host = document.createElement("div"); document.body.appendChild(host);
    const frag = inner.content.cloneNode(true);
    const scripts = Array.from(frag.querySelectorAll("script")); scripts.forEach((s) => s.remove());
    host.appendChild(frag);
    for (const s of scripts) { const n = document.createElement("script"); n.textContent = s.textContent; try { document.body.appendChild(n); } catch (e) {} }
  }
  return window.__hkCueLog;
}, { ids, port });
await b.close(); srv.close();
fs.mkdirSync("data", { recursive: true });
fs.writeFileSync("data/cues.json", JSON.stringify(out, null, 0));
const c = {}; out.forEach((x) => (c[x.k] = (c[x.k] || 0) + 1));
console.log(out.length, "cues", JSON.stringify(c), "scenes", new Set(out.map((x) => x.sc)).size);
