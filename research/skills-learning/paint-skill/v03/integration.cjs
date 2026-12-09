'use strict';
const fs=require('node:fs'),path=require('node:path'),A=require('node:assert/strict');
const {verifyHost,openProfile,readReferences,dispatchBatch,sha,inventory,assetNames}=require('./host.cjs');
const ref=path.resolve(process.env.ARK_COORD_REF),runtime=path.resolve(process.env.ARKHANGEL_PLAYWRIGHT),root=path.join(__dirname,'bundle');
const pins=JSON.parse(fs.readFileSync(path.join(__dirname,'candidate-pins.json')));
const approved='f534d909014e2593b3ed70e036b6749ee174b3780c1815ce5f3fb033fcc3f969'; // explicit lab pin selected after source comparison, not production approval
const all=['inspect_canvas','read_pixel','select_tool','select_rgb','draw_shape','draw_stroke','action_batch'];
let result={status:'FAIL',checks:[],profilePin:approved,coordinatorCommit:pins.coordinatorCommit};
const check=(n,fn)=>{fn();result.checks.push(n)};
const shape={type:'shape',kind:'rect',points:[[.2,.2],[.6,.6]],color:[213,57,78]};
(async()=>{let browser,ctx,c,registry;try{
const rt=verifyHost(ref,runtime,pins);result.runtime=rt;
const {Coordinator}=require(path.join(ref,'coordinator.cjs')),{LearningRegistry}=require(path.join(ref,'learning-registry.cjs')),{verifyBundle}=require(path.join(ref,'skill-bundle.cjs'));
const p=openProfile(root,ref,approved,all),readonly=openProfile(root,ref,approved,['read_pixel','inspect_canvas']);
check('wrong pin denied',()=>A.throws(()=>openProfile(root,ref,'0'.repeat(64),all),/not approved/));
const changed=inventory(root,assetNames);changed.set('adapter.cjs',Buffer.concat([changed.get('adapter.cjs'),Buffer.from(' ')]));
check('changed executable denied',()=>A.throws(()=>verifyBundle({files:changed,approvedHash:approved,grants:all}),/not approved/));
const extra=inventory(root,assetNames);extra.set('extra.cjs',Buffer.from('x'));check('extra inventory denied',()=>A.throws(()=>verifyBundle({files:extra,approvedHash:approved,grants:all}),/not approved/));
const copy=p.read('KNOWLEDGE.md');copy.fill(0);check('snapshot immutable',()=>A(p.read('KNOWLEDGE.md').toString().includes('JSPaint')));
let knowledge=readReferences(p,'colors');result.context={totalBytes:knowledge.totalBytes,selectedBytes:knowledge.selectedBytes,selected:knowledge.chosen.map(x=>x.id)};
check('selective load',()=>A(knowledge.selectedBytes>0&&knowledge.selectedBytes<knowledge.totalBytes));
registry=new LearningRegistry(':memory:');registry.propose(p.id,p.version,p.sha);
check('unreviewed activation denied',()=>A.throws(()=>registry.activate(p.id,p.sha,0,'lab'),/review required/));
registry.review(p.id,p.sha,'approved',sha(Buffer.from('synthetic lab review only; source compared to prior commit')));
check('approved lab activation',()=>A.equal(registry.activate(p.id,p.sha,0,'lab fixture only').generation,1));
check('stale generation denied',()=>A.throws(()=>registry.activate(p.id,p.sha,0,'lab'),/stale generation/));
c=new Coordinator(':memory:',{maxActive:2});
const {Paint}=require(path.join(root,'adapter.cjs')); // fixed reviewed path, no dynamic code from skill text
const {chromium}=require(runtime);
browser=await chromium.launch({executablePath:process.env.ARKHANGEL_CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,timeout:10000});
async function open(){ctx=await browser.newContext({viewport:{width:1200,height:850},locale:'en-US',serviceWorkers:'block'});await ctx.route('**/*',r=>new URL(r.request().url()).origin==='https://jspaint.app'?r.continue():r.abort());const page=await ctx.newPage();page.setDefaultTimeout(5000);await page.goto('https://jspaint.app/',{waitUntil:'commit',timeout:25000});const a=new Paint(page);await a.c.waitFor({timeout:25000});await page.locator('.swatch.color-button').first().waitFor();return a}
c.enqueue({id:'draw',kind:'paint',resources:['browser:skill03']});const job=c.claim();let a=await open(),hash=await a.digest();
check('read-only grant rejects control',()=>A.throws(()=>dispatchBatch(readonly,a,{expectedRevision:0,operations:[shape]}),/capability denied/));
check('read-only unchanged',()=>A.equal(a.revision,0));A.equal(await a.digest(),hash);
const observed=await dispatchBatch(p,a,{expectedRevision:0,operations:[shape]});
check('revision advanced',()=>A.equal(observed.revision,1));let inside=await a.pixel([.4,.4]),outside=await a.pixel([.05,.05]);
check('actual interior',()=>A.deepEqual(inside,[213,57,78,255]));check('actual exterior',()=>A.deepEqual(outside,[255,255,255,255]));
await A.rejects(dispatchBatch(p,a,{expectedRevision:0,operations:[shape]}),/stale revision/);result.checks.push('stale revision denied');
await a.c.screenshot({path:'integration-canvas.png'});await ctx.close();ctx=null;
check('context discarded before success',()=>A.equal(browser.contexts().length,0));
c.finish(job.id,job.token,'succeeded','verified pixels and context closed');result.checks.push('settled verified task');
c.enqueue({id:'interrupt',kind:'paint',resources:['browser:skill03']});const j=c.claim();a=await open();let down=false,closing,triggered=false;const mouse=a.p.mouse,orig=mouse.down.bind(mouse);
mouse.down=async(...args)=>{await orig(...args);down=true;triggered=true;c.cancel(j.id);closing=ctx.close();closing.catch(()=>{})};
const points=Array.from({length:200},(_,i)=>[.1+.8*i/199,.5+.18*Math.sin(i/9)]);
let failure;try{await dispatchBatch(p,a,{expectedRevision:0,operations:[{type:'stroke',kind:'brush',points,color:[0,0,0]}]})}catch(e){failure=e.message}
check('cancel fired after real pointer down',()=>A(down&&triggered));check('interrupted action did not report success',()=>A(failure&&a.unknown));
await closing;ctx=null;check('cancelled context closed',()=>A.equal(browser.contexts().length,0));
c.markUncertain(j.id,j.token,'interrupted UI action, context closed, effect not yet reconciled');
c.enqueue({id:'blocked',kind:'paint',resources:['browser:skill03']});
check('uncertain retains resource',()=>A.equal(c.claim(),null));
check('old claim cannot settle',()=>A.throws(()=>c.finish(j.id,j.token,'succeeded','stale'),/stale claim/));
await browser.close();check('browser disconnected',()=>A(!browser.isConnected()));browser=null;
c.reconcile(j.id,'cancelled','trusted lab: disposable context discarded; no file export or persistent user profile');
const recovered=c.claim();check('explicit reconciliation releases resource',()=>A.equal(recovered.id,'blocked'));c.finish(recovered.id,recovered.token,'failed','synthetic queue probe only, no execution');
result.histories={draw:c.history('draw').map(x=>x.state),interrupt:c.history('interrupt').map(x=>x.state),blocked:c.history('blocked').map(x=>x.state)};result.status='PASS';
}catch(e){result.error=e.message;process.exitCode=1}finally{if(ctx)await ctx.close().catch(()=>{});if(browser)await browser.close().catch(()=>{});if(c)c.close();if(registry)registry.close();fs.writeFileSync('integration-results.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result))}})().catch(e=>{console.error(e.message);process.exitCode=1});
