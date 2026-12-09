'use strict';
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_CORE||'playwright-core');
const {createServer}=require('node:http');
const {Coordinator}=require('./coordinator.cjs');
const {performance}=require('node:perf_hooks');
(async()=>{
  const server=createServer((req,res)=>{res.setHeader('content-type','text/html');res.end('<!doctype html><title>Local fixture</title><input id="name"><button onclick="document.querySelector(\'#out\').textContent=document.querySelector(\'#name\').value">Apply</button><output id="out"></output>')});
  await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok)});
  let browser;const c=new Coordinator(':memory:');const contexts=[];
  try{
    const origin='http://127.0.0.1:'+server.address().port;
    browser=await chromium.launch({executablePath:process.env.CHROME_EXE||undefined,headless:true});
    for(const id of ['a','b'])c.enqueue({id,kind:'browser-fixture',resources:['browser:'+id]});
    const t=performance.now();const claims=[c.claim(),c.claim()];assert(claims.every(Boolean));assert.equal(c.claim(),null);
    async function run(claim){
      const ctx=await browser.newContext();contexts.push(ctx);
      await ctx.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
      const page=await ctx.newPage();await page.goto(origin);
      await page.locator('#name').fill(claim.id);await page.getByRole('button').click();
      await ctx.addCookies([{name:'workspace',value:claim.id,url:origin}]);
      return {ctx,page,claim};
    }
    const results=await Promise.all(claims.map(run));
    for(const {ctx,page,claim} of results){
      assert.equal(await page.locator('#out').textContent(),claim.id);
      assert.equal((await ctx.cookies(origin)).find(x=>x.name==='workspace').value,claim.id);
      await ctx.close();c.finish(claim.id,claim.token,'succeeded','isolated fixture verified; context closed');
    }
    assert.equal(c.get('a').state,'succeeded');assert.equal(c.get('b').state,'succeeded');
    console.log(JSON.stringify({status:'PASS',browser:browser.version(),contexts:2,checks:['concurrent claims','separate DOM','separate cookies','completion after context closed'],ms:Math.round(performance.now()-t)}));
  }finally{for(const ctx of contexts)await ctx.close().catch(()=>{});if(browser)await browser.close();c.close();await new Promise(ok=>server.close(ok))}
})().catch(e=>{console.error(e);process.exitCode=1});
