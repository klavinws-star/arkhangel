'use strict';
const fs=require('node:fs'),path=require('node:path'),A=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_CORE||'playwright-core');
const {verifyBundle,dispatcher}=require('./skill-bundle.cjs');
const {Coordinator}=require('./coordinator.cjs');
const {LearningRegistry}=require('./learning-registry.cjs');
const files=new Map([['manifest.json','offline-manifest.json'],['SKILL.md','offline-SKILL.md'],['app.html','offline-paint.html'],['adapter.json','offline-adapter.json']].map(([n,p])=>[n,fs.readFileSync(path.join(__dirname,p))]));
const pin='3730a1d01bfb238fc3e60d30b8d12b657c821c76fcaedf4a2aadd3da52bfea5b';
const grants=['stroke','fill','read_pixel','select_tool','select_palette'];
(async()=>{
 const p=verifyBundle({files,approvedHash:pin,grants});
 const c=new Coordinator(':memory:',{maxActive:1}),r=new LearningRegistry(':memory:');
 let browser,ctx;
 try{
  // Fixture-only review record, never a production approval.
  r.propose(p.id,p.version,p.sha);r.review(p.id,p.sha,'approved','a'.repeat(64));r.activate(p.id,p.sha,0,'synthetic fixture only');
  c.enqueue({id:'offline',kind:'paint',resources:['browser:offline']});const job=c.claim();
  A.equal(r.current(p.id).hash,p.sha);
  browser=await chromium.launch({executablePath:process.env.CHROME_EXE||undefined,headless:true});
  ctx=await browser.newContext({serviceWorkers:'block'});await ctx.route('**/*',route=>route.abort());
  const page=await ctx.newPage();await page.setContent(p.read('app.html').toString('utf8'));
  const config=JSON.parse(p.read('adapter.json'));
  const canvas=page.locator(config.canvas);
  const pos=async q=>{const box=await canvas.boundingBox();A(box);return [box.x+1+q[0]*(box.width-2),box.y+1+q[1]*(box.height-2)]};
  const d=dispatcher(p,{
   select_tool:v=>page.locator(config.tools[v]).click(),select_palette:v=>page.locator(config.palette[v]).click(),
   stroke:async pts=>{let v=await Promise.all(pts.map(pos));await page.mouse.move(...v[0]);await page.mouse.down();try{for(const pt of v.slice(1))await page.mouse.move(...pt)}finally{await page.mouse.up()}},
   fill:async q=>page.mouse.click(...await pos(q)),
   read_pixel:q=>canvas.evaluate((e,q)=>Array.from(e.getContext('2d').getImageData(Math.min(e.width-1,Math.floor(q[0]*e.width)),Math.min(e.height-1,Math.floor(q[1]*e.height)),1,1).data),q)
  });
  await d({type:'select_tool',tool:'pen'});await d({type:'select_palette',color:'black'});
  await d({type:'stroke',points:[[.2,.2],[.6,.2],[.6,.6],[.2,.6],[.2,.2]]});
  await d({type:'select_tool',tool:'fill'});await d({type:'select_palette',color:'red'});await d({type:'fill',point:[.4,.4]});
  const inside=await d({type:'read_pixel',point:[.4,.4]}),outside=await d({type:'read_pixel',point:[.05,.05]});
  A.deepEqual(inside,[255,0,0,255]);A.deepEqual(outside,[255,255,255,255]);
  await A.rejects(d({type:'stroke',points:[[0,0],[2,1]]}),/invalid/);
  await ctx.close();ctx=null;c.finish(job.id,job.token,'succeeded','offline fixture verified; context closed');
  console.log(JSON.stringify({status:'PASS',browser:browser.version(),pin,inside,outside,task:c.get('offline').state,network:'blocked',scope:'synthetic fixture'}));
 }finally{if(ctx)await ctx.close();if(browser)await browser.close();r.close();c.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
