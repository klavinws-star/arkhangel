'use strict';
const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {openManager}=require('./task-manager.cjs');
test('real owner panel submits, displays, stops a bounded plan; audit view hides owner plans',async t=>{
 const cfg=JSON.parse(fs.readFileSync(process.env.ARK_PROFILE_TEST_CONFIG,'utf8'));
 A(os.freemem()/1048576>=3072,'physical browser reserve');
 const dir=fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(),'ark-plan-ui-'))),db=path.join(dir,'state.db');
 process.env.PLAYWRIGHT_CORE=cfg.playwright;process.env.CHROME_EXE=cfg.chrome;
 const opts={db,helper:cfg.helper,approvedHash:cfg.approvedHash,inventoryConfig:cfg.inventory,professionalConfig:cfg.professional,allowAppReview:true,allowWorkPlans:true};
 let m=await openManager(opts),browser;
 t.after(async()=>{if(browser)await browser.close();if(m)await m.close();fs.rmSync(dir,{recursive:true,force:true})});
 const api=async(url,body)=>{const r=await fetch(m.url+url,{method:body===undefined?'GET':'POST',headers:{Authorization:'Bearer '+m.session,...(body===undefined?{}:{Origin:m.url,'Content-Type':'application/json'})},body:body===undefined?undefined:JSON.stringify(body)});A(r.ok);return r.json()};
 const {chromium}=require(cfg.playwright);
 browser=await chromium.launch({executablePath:cfg.chrome,headless:true,timeout:5000});
 const page=await browser.newPage({viewport:{width:1100,height:850}});page.setDefaultTimeout(5000);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(m.url);
 A.equal(await page.locator('#plans').isVisible(),false);
 await page.locator('#code').fill(m.session);await page.locator('#connect').click();
 await page.locator('#plan-submit').waitFor({state:'visible'});
 await page.locator('#stop').click();await page.waitForFunction(()=>document.querySelector('#summary').textContent.includes('очередь приостановлена'));
 const plan={id:'8'.repeat(32),goal:'Verify stable engineering files',budgetMs:30000,steps:[{step:'first',kind:'file-inventory',after:[]},{step:'second',kind:'file-inventory',after:['first']}]};
 await page.locator('#plan-json').fill(JSON.stringify(plan));await page.locator('#plan-submit').click();
 await page.getByText(plan.goal,{exact:true}).waitFor();A.equal((await api('/api/plans')).plans[0].steps.length,2);
 await page.locator('[data-plan-stop]').click();await page.waitForFunction(()=>document.querySelector('#plan-list').textContent.includes('Отменена'));
 A((await api('/api/plans')).plans[0].steps.every(x=>x.state==='cancelled'));
 await page.setViewportSize({width:390,height:844});A(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1));A.deepEqual(errors,[]);
 await browser.close();browser=null;
 // The actual independent app-review read-only context must not request or display owner plans.
 await api('/api/resume',{});const audit=await api('/api/tasks',{kind:'app-review'});
 let row;
 for(let i=0;i<180;i++){row=(await api('/api/tasks')).tasks.find(x=>x.id===audit.id);if(row.state==='succeeded')break;if(row.needsReview)throw Error('audit needs review');await new Promise(r=>setTimeout(r,100))}
 A.equal(row.state,'succeeded');A(row.receipt.checks.every(x=>x.pass));
 console.log(JSON.stringify({result:'PASS',ownerPlanUi:true,stopQueued:true,smallViewport:true,errors:0,independentReadOnlyAuditChecks:row.receipt.checks.length}));
});
