// P=poster2.html node render.mjs out.png [title] [lang ps|fa|en]
const {chromium}=await import('/home/user/example-video/claude-motion/node_modules/playwright/index.mjs');
const [out, title='', lang='ps'] = process.argv.slice(2);
const b=await chromium.launch();const p=await b.newPage({viewport:{width:1440,height:1440}});
await p.goto('http://127.0.0.1:8781/'+(process.env.P||'poster2.html')+'?lang='+lang+'&title='+encodeURIComponent(title));
await p.waitForFunction(()=>window.READY);await p.waitForTimeout(600);
await p.screenshot({path:out});await b.close();
