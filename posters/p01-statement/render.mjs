// node render.mjs out.png [title]   (title lines separated by '/', accent words in {})
const {chromium}=await import('/home/user/example-video/claude-motion/node_modules/playwright/index.mjs');
const [out, title='', lang='ps'] = process.argv.slice(2);
const b=await chromium.launch();const p=await b.newPage({viewport:{width:1440,height:1440}});
await p.goto('http://127.0.0.1:8781/poster.html?title='+encodeURIComponent(title));await p.waitForFunction(()=>window.READY);await p.waitForTimeout(500);
await p.screenshot({path:out});await b.close();
