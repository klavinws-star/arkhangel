'use strict';
// A host-owned, read-only evaluation of the actual local application.
// App Builder is a pinned research reference, not an activated execution grant.
const {createHash}=require('node:crypto');
const {dispatchFor,settleReceipt}=require('./dispatch-contract.cjs');
const PROFILE='cb66c16376f4d69f77a412378a9af2f9a12c36bd3a6248a27191b019fd019a93';
const MEMBERS=['SKILL.md','references/workflow.md','references/evaluation.md'];
const CHECKS=['unauthorized-read-denied','initial-actions-disabled','owner-connected-readback','profiles-rendered','desktop-no-overflow','mobile-no-overflow','session-input-labelled','keyboard-focus-visible','no-page-errors','read-only-network'];
const sha=b=>createHash('sha256').update(b).digest('hex');
function reviewSpec(profiles,html,js){
 const p=profiles.items.find(x=>x.id==='app-builder'&&x.version==='0.4.0'&&x.hash===PROFILE);
 if(!p||MEMBERS.some(n=>!p.members.includes(n)))return null;
 const guidance=MEMBERS.map(name=>({name,sha256:sha(p.read(name))}));
 const assetsHash=sha(JSON.stringify([sha(html),sha(js),sha(require("node:fs").readFileSync(__filename)),sha(require("node:fs").readFileSync(require.resolve("./review-access.cjs")))]));
 const binding=sha(JSON.stringify([PROFILE,p.sourceCommit,guidance,assetsHash]));
 return Object.freeze({profileHash:PROFILE,sourceCommit:p.sourceCommit,guidance,assetsHash,binding});
}
async function runAppReview({coordinator:c,job,signal,origin,reviewCode,spec}){
 if(!spec||job.kind!=='app-review'||JSON.stringify(job.resources)!==JSON.stringify(['app-review:'+spec.binding,'browser:offline'])||c.get(job.id)?.token!==job.token||c.get(job.id)?.state!=='running')throw Error('stale review claim');
 const d=dispatchFor(job,'app-review');
 if(signal?.aborted)throw Error('review cancelled before launch');
 const {chromium}=require(process.env.PLAYWRIGHT_CORE||'playwright-core');
 let browser,context,closed=false,aborted=false,unexpected=0;
 const results=[],errors=[];
 const check=(id,pass,detail)=>results.push({id,pass:!!pass,detail:String(detail).slice(0,200)});
 const abort=()=>{aborted=true;if(context)context.close().catch(()=>{})};
 signal?.addEventListener('abort',abort,{once:true});
 try{
  browser=await chromium.launch({executablePath:process.env.CHROME_EXE||undefined,headless:true,timeout:5000});
  context=await browser.newContext({viewport:{width:1100,height:850},serviceWorkers:'block'});
  if(aborted)throw Error('cancelled');
  await context.route('**/*',r=>{
   const req=r.request(),u=new URL(req.url());
   if(u.origin===origin&&req.method()==='GET'&&['/','/ui.js','/api/tasks','/api/learning','/api/professional'].includes(u.pathname)&&!u.search)return r.continue();
   unexpected++;return r.abort();
  });
  const page=await context.newPage();page.setDefaultTimeout(3000);page.on('pageerror',e=>errors.push(String(e.message).slice(0,120)));
  const response=await page.goto(origin,{waitUntil:'domcontentloaded',timeout:3000});
  if(!response?.ok())throw Error('actual application not reachable');
  const denied=await page.evaluate(async()=>{const r=await fetch('/api/tasks');return r.status});
  check(CHECKS[0],denied===401,'HTTP '+denied);
  check(CHECKS[1],await page.locator('[data-kind]:enabled,#stop:enabled,#resume:enabled,#plan-submit:enabled').count()===0&&await page.locator('#plans').isHidden(),'Before owner connection; owner plans hidden');
  const expected=(await (await fetch(origin+'/api/professional',{headers:{Authorization:'Bearer '+reviewCode},signal:AbortSignal.timeout(3000)})).json()).candidates;
  await page.locator('#code').fill(reviewCode);await page.locator('#connect').click();
  await page.waitForFunction(()=>document.querySelector('#health').textContent.includes('Lease: held'),{},{timeout:3000});
  check(CHECKS[2],await page.locator('#code').inputValue()===''&&await page.locator('#health').textContent().then(s=>s.includes('Lease: held')&&s.includes('Read-only audit'))&&await page.locator('[data-kind]:enabled,#stop:enabled,#resume:enabled,#plan-submit:enabled').count()===0&&await page.locator('#plans').isHidden(),'Scoped code cleared; read-only view, actions disabled and owner plans hidden');
  const display=await page.locator('#professional').textContent();
  check(CHECKS[3],expected.length>0&&expected.every(p=>display.includes(p.id+' '+p.version)&&display.includes(p.hash)),'Compared to authenticated catalog');
  const overflow=()=>page.evaluate(()=>({viewport:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));
  let size=await overflow();check(CHECKS[4],size.scroll<=size.viewport+1,size.scroll+'/'+size.viewport);
  await page.setViewportSize({width:390,height:844});size=await overflow();
  check(CHECKS[5],size.scroll<=size.viewport+1,size.scroll+'/'+size.viewport);
  const label=await page.locator('#code').evaluate(e=>Boolean(e.getAttribute('aria-label')||e.getAttribute('aria-labelledby')||e.labels?.length));
  check(CHECKS[6],label,'Programmatic label or associated label');
  await page.locator('#code').focus();
  await page.keyboard.press('Tab');
  const focus=await page.evaluate(()=>{const e=document.activeElement,s=getComputedStyle(e);return e?.id==='connect'&&s.outlineStyle!=='none'&&parseFloat(s.outlineWidth)>0});
  check(CHECKS[7],focus,'Actual Tab navigation and visible outline');
  check(CHECKS[8],errors.length===0,errors.length+' JS errors');
  check(CHECKS[9],unexpected===0,unexpected+' non-allowlisted requests blocked');
 }catch(e){if(!aborted)throw e}
 finally{signal?.removeEventListener('abort',abort);if(browser){await browser.close();closed=!browser.isConnected()}}
 if(!closed)throw Error('browser closure unconfirmed');
 if(aborted)return settleReceipt(c,job,d,{...d,executionStopped:true,effect:'app-review-discarded',outcome:'cancelled'});
 return settleReceipt(c,job,d,{...d,executionStopped:true,effect:'app-review-observed',outcome:'normal',spec,checks:results});
}
module.exports={reviewSpec,runAppReview,PROFILE,CHECKS};
