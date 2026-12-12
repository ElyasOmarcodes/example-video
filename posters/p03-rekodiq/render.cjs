// node render.cjs out.png [title]   (web/ served on :8783)
const {chromium}=require('playwright');
(async()=>{const [out,title='']=process.argv.slice(2);
const b=await chromium.launch();const p=await b.newPage({viewport:{width:1440,height:1440}});
await p.goto('http://127.0.0.1:8783/'+(process.env.P||'poster.html')+'?title='+encodeURIComponent(title));
await p.waitForFunction(()=>window.READY);await p.waitForTimeout(500);
await p.screenshot({path:out});await b.close();})();
