'use strict';
const fs=require('node:fs'),path=require('node:path'),A=require('node:assert/strict'),{once}=require('node:events'),{createHash}=require('node:crypto'),os=require('node:os'),{pathToFileURL}=require('node:url');
const {createServer}=require('./server.cjs');
const output=process.env.ARK_AUDIT_OUTPUT;
if(!output||!path.isAbsolute(output)||fs.existsSync(output))throw Error('Explicit new audit output required');
if(os.freemem()/1048576<3072)throw Error('Memory gate');
const config=JSON.parse(fs.readFileSync(process.env.ARK_ROUTING_TEST_CONFIG,'utf8').replace(/^\uFEFF/,''));
const engine=process.env.ARK_AXE_ENGINE,helper=process.env.ARK_AXE_HELPER;
if(!path.isAbsolute(engine)||!path.isAbsolute(helper))throw Error('Explicit existing engine and helper required');
const sha=f=>createHash('sha256').update(fs.readFileSync(f)).digest('hex');
A.equal(sha(engine),'880970c081707360e64f34cea25ff91892f5bc95675b0776925b9709dd8a68bb');
(async()=>{
 let server,browser;const results=[];
 try{
  const {auditPage}=await import(pathToFileURL(helper).href);
  const {chromium}=require(config.playwright);server=createServer();server.listen(0,'127.0.0.1');await once(server,'listening');
  browser=await chromium.launch({executablePath:config.chrome,headless:true,timeout:10000});
  // Separate disposable audit context only, to inject the pinned scanner.
  // Normal browser-test.cjs runs with production CSP intact.
  const context=await browser.newContext({viewport:{width:1440,height:900},bypassCSP:true});
  const page=await context.newPage();await page.goto('http://127.0.0.1:'+server.address().port);
  await page.waitForFunction(()=>document.querySelector('#total').textContent==='6');
  async function audit(name){
   const r=await auditPage(page,engine);
   results.push({name,engine:r.engine,violations:r.violations.map(v=>({id:v.id,impact:v.impact,description:v.description,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary}))})),incomplete:r.incomplete.map(v=>({id:v.id,nodes:v.nodes.length})),passes:r.passes.length,scope:r.scope});
   console.log(name+' violations '+r.violations.length+' incomplete '+r.incomplete.length);
  }
  await audit('desktop');
  await page.locator('#new').click();await audit('editor');await page.locator('#cancel-edit').click();
  await page.locator('#search').fill('нет совпадения');await audit('empty');await page.locator('#search').fill('');
  await page.locator('#import').click();await audit('import');await page.locator('#cancel-import').click();
  await page.setViewportSize({width:390,height:844});await audit('mobile');
  await context.close();fs.writeFileSync(output,JSON.stringify({results,sourceSha256:sha(path.join(__dirname,'app.js')),helperSha256:sha(helper),engineSha256:sha(engine),qaOnly:true,conformance:false},null,2),{flag:'wx'});
  if(results.some(r=>r.violations.length))process.exitCode=1;
 }catch(e){console.error(e);process.exitCode=1}
 finally{if(browser)await browser.close();if(server){server.closeAllConnections();await new Promise(r=>server.close(r))}}
})()
