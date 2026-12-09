'use strict';
const fs=require('node:fs'),path=require('node:path'),A=require('node:assert/strict');
const root=path.resolve(process.env.PAINT_SKILL_DIR);
const lab=__dirname;
const {reviewProfile}=require(path.join(lab,'skill-review.cjs'));
const {Coordinator}=require(path.join(lab,'coordinator.cjs'));
const {Paint}=require(path.join(root,'adapter.cjs'));
const {chromium}=require(process.env.PLAYWRIGHT_CORE);
const sha=process.env.PAINT_PROFILE_SHA;
const capabilities=['inspect_canvas','select_tool','select_palette','stroke','fill','read_pixel'];
const profile=reviewProfile({manifest:fs.readFileSync(path.join(root,'manifest.json')),skill:fs.readFileSync(path.join(root,'SKILL.md')),approvedHash:sha,grants:capabilities});
const origin='https://jspaint.app';
const out=path.resolve(process.env.PAINT_QA_OUT);fs.mkdirSync(out,{recursive:true});
(async()=>{
 const c=new Coordinator(':memory:',{maxActive:1});c.enqueue({id:'paint-fixture',kind:'paint',resources:['browser:paint-fixture']});const job=c.claim();
 let browser,ctx;let report={status:'FAIL',profile:profile.id,version:profile.version,hash:sha,checks:[]};
 const check=(name,value)=>{report.checks.push({name,pass:!!value});A(value,name)};
 try{
  browser=await chromium.launch({executablePath:process.env.CHROME_EXE,headless:true});ctx=await browser.newContext({viewport:{width:1200,height:850},locale:'en-US',serviceWorkers:'block'});
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
  const p=await ctx.newPage();await p.goto(origin+'/',{waitUntil:'domcontentloaded',timeout:20000});
  const paint=new Paint(p);await paint.c.waitFor({timeout:15000});
  const call=async(cap,fn)=>{profile.requireCapability(cap);return fn()};
  await call('inspect_canvas',()=>paint.box());
  await call('select_tool',()=>paint.tool('pen'));await call('select_palette',()=>paint.color('black'));
  await call('stroke',()=>paint.stroke([[.18,.18],[.55,.18],[.55,.55],[.18,.55],[.18,.18]]));
  await call('select_tool',()=>paint.tool('fill'));await call('select_palette',()=>paint.color('red'));
  await call('fill',()=>paint.click([.35,.35]));
  const inside=await call('read_pixel',()=>paint.pixel([.35,.35])),outside=await call('read_pixel',()=>paint.pixel([.05,.05]));
  report.inside=inside;report.outside=outside;check('inside red',inside[0]>200&&inside[1]<80);check('outside unchanged',outside.join()==='255,255,255,255');
  await paint.c.screenshot({path:path.join(out,'canvas.png')});await ctx.close();ctx=null;
  c.finish(job.id,job.token,'succeeded','pixel evidence and closed context');report.status='PASS';report.actions=paint.actions;report.moves=paint.moves;
 }catch(e){report.error=e.message;if(ctx){await ctx.close().catch(()=>{});ctx=null}c.finish(job.id,job.token,'failed','fixture failed; see report');process.exitCode=1}
 finally{if(ctx)await ctx.close().catch(()=>{});if(browser)await browser.close();report.task=c.get(job.id).state;fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));c.close()}
})().catch(e=>{console.error(e.message);process.exitCode=1});
