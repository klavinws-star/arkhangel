'use strict';
const fs=require('node:fs'),path=require('node:path'),A=require('node:assert/strict');
const {verifyBundle,dispatcher}=require('./skill-bundle.cjs');
const {dispatchFor,settleReceipt}=require('./dispatch-contract.cjs');
const pin='3730a1d01bfb238fc3e60d30b8d12b657c821c76fcaedf4a2aadd3da52bfea5b';
async function runPaint({coordinator:c,job,signal}){
 const {chromium}=require(process.env.PLAYWRIGHT_CORE||'playwright-core');
 const files=new Map([['manifest.json','offline-manifest.json'],['SKILL.md','offline-SKILL.md'],['app.html','offline-paint.html'],['adapter.json','offline-adapter.json']].map(([n,p])=>[n,fs.readFileSync(path.join(__dirname,p))]));
 const p=verifyBundle({files,approvedHash:pin,grants:['stroke','fill','read_pixel','select_tool','select_palette']});
 const dispatch=dispatchFor(job,'paint-fixture');let browser,ctx,inside,outside,aborted=false,closed=false;
 const abort=()=>{aborted=true;if(ctx)ctx.close().catch(()=>{})};
 signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted)abort();
 try{
  browser=await chromium.launch({executablePath:process.env.CHROME_EXE||undefined,headless:true,timeout:5000});
  ctx=await browser.newContext({serviceWorkers:'block'});await ctx.route('**/*',r=>r.abort());
  if(aborted)throw Error('cancelled');
  const page=await ctx.newPage();page.setDefaultTimeout(3000);await page.setContent(p.read('app.html').toString('utf8'),{timeout:3000});
  const config=JSON.parse(p.read('adapter.json')),canvas=page.locator(config.canvas);
  const pos=async q=>{const box=await canvas.boundingBox();A(box);return [box.x+1+q[0]*(box.width-2),box.y+1+q[1]*(box.height-2)]};
  const d=dispatcher(p,{
   select_tool:v=>page.locator(config.tools[v]).click(),select_palette:v=>page.locator(config.palette[v]).click(),
   stroke:async pts=>{let v=await Promise.all(pts.map(pos));await page.mouse.move(...v[0]);await page.mouse.down();try{for(const pt of v.slice(1))await page.mouse.move(...pt)}finally{await page.mouse.up()}},
   fill:async q=>page.mouse.click(...await pos(q)),
   read_pixel:q=>canvas.evaluate((e,q)=>Array.from(e.getContext('2d').getImageData(Math.min(e.width-1,Math.floor(q[0]*e.width)),Math.min(e.height-1,Math.floor(q[1]*e.height)),1,1).data),q)
  });
  const call=async a=>{if(aborted)throw Error('cancelled');return d(a)};
  await call({type:'select_tool',tool:'pen'});await call({type:'select_palette',color:'black'});
  await call({type:'stroke',points:[[.2,.2],[.6,.2],[.6,.6],[.2,.6],[.2,.2]]});
  await call({type:'select_tool',tool:'fill'});await call({type:'select_palette',color:'red'});await call({type:'fill',point:[.4,.4]});
  inside=await call({type:'read_pixel',point:[.4,.4]});outside=await call({type:'read_pixel',point:[.05,.05]});
  A.deepEqual(inside,[255,0,0,255]);A.deepEqual(outside,[255,255,255,255]);
 }catch(e){if(!aborted)throw e}
 finally{signal?.removeEventListener('abort',abort);if(browser){await browser.close();closed=!browser.isConnected()}}
 if(aborted){
  // This fixture writes no files and the disposable browser must be closed.
  if(!closed)throw Error('browser closure unverified');
  return settleReceipt(c,job,dispatch,{...dispatch,executionStopped:true,effect:'discarded-fixture-context',outcome:'cancelled'});
 }
 return settleReceipt(c,job,dispatch,{...dispatch,executionStopped:closed,effect:'verified-fixture-pixels',outcome:'normal',inside,outside});
}
module.exports={runPaint,pin};
