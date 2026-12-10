'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict'),{spawn,execFileSync}=require('node:child_process'),{createHash}=require('node:crypto'),M=require('./structural-index.cjs');
const stage=process.argv[2],deps=process.argv[3];assert.ok(path.isAbsolute(stage)&&path.basename(stage)==='cycle11-benchmark'&&!fs.existsSync(stage)&&path.isAbsolute(deps));
const here=__dirname,root=path.resolve(here,'..'),repo=path.resolve(root,'../..'),planBytes=fs.readFileSync(path.join(here,'benchmark-plan.json')),plan=JSON.parse(planBytes),sha=b=>createHash('sha256').update(b).digest('hex');
const oracle=fs.readFileSync(path.join(here,'repair-oracle.mjs')),runtime=JSON.parse(fs.readFileSync(path.join(here,'evidence/runtime-baseline.json')));
assert.equal(runtime.typecheck.exit,0);assert.equal(runtime.upstream.exit,0);assert.equal(runtime.upstream.passed,53);assert.ok(runtime.oracle.tests.filter(x=>x.kind==='target').every(x=>x.status==='assertion')&&runtime.oracle.tests.filter(x=>x.kind==='preserve').every(x=>x.status==='passed'));
const pins=JSON.parse(fs.readFileSync(path.join(here,'upstream-pins.json'))).filter(p=>p.repo==='sindresorhus/p-queue'&&p.path.endsWith('.ts'));
const ts=require(path.join(deps,'node_modules/typescript')),enc=require(path.join(deps,'node_modules/js-tiktoken')).getEncoding('o200k_base'),files=M.read(path.join(here,'upstream/p-queue'),pins),entries=M.index(files,{ts});
const packets=Object.fromEntries(['lexical','graph'].map(mode=>[mode,M.packet(files,entries,plan.query,mode,plan.sourceBudget,enc)])),packetStrings=Object.fromEntries(Object.entries(packets).map(([k,v])=>[k,JSON.stringify(v)]));
const prefix='research/app-builder/app-builder/',prev=(ref,n)=>execFileSync('git',['--no-replace-objects','-C',repo,'show',ref+':'+prefix+n],{encoding:'utf8',timeout:10000,maxBuffer:65536}),cur=n=>fs.readFileSync(path.join(root,'app-builder',n),'utf8');
const shared=['SKILL.md','references/agent-development.md','references/repository-evidence.md','references/precise-repair.md'];
const guidance={baseline:'',v090:shared.map(n=>prev('f0b91ed613a03081f7a870fc6f08c48ac6358faa',n)).join('\n'),v010:shared.map(n=>prev('08c5617adf35f36decbf75f46d4e58919e9ecedb',n)).join('\n'),v011:shared.map(cur).join('\n')};guidance['v011-lexical']=guidance.v011;
const exe=path.join(process.env.APPDATA,'npm/node_modules/@openai/codex/node_modules/@openai/codex-win32-x64/vendor/x86_64-pc-windows-msvc/bin/codex.exe');assert.ok(fs.statSync(exe).isFile());
const report={planSha256:sha(planBytes),oracleSha256:sha(oracle),baselineSha256:sha(fs.readFileSync(path.join(here,'evidence/runtime-baseline.json'))),source:plan.base,model:plan.model,reasoning:plan.reasoning,guidanceHashes:Object.fromEntries(Object.entries(guidance).map(([k,v])=>[k,sha(v)])),packetInfo:Object.fromEntries(Object.entries(packetStrings).map(([k,s])=>[k,{sha256:sha(s),tokens:enc.encode(s).length,excerpts:packets[k].excerpts.map(({text,...e})=>e)}])),sourceHashes:Object.fromEntries(files.map(f=>[f.path,f.sha256])),runs:[],stopReason:null},outpath=path.join(here,'evidence','benchmark-observed.json'),started=performance.now(),seen=new Set();
function save(){fs.writeFileSync(outpath,JSON.stringify(report,null,2)+'\n')}
function call(prompt,cwd,timeout){
 return new Promise(resolve=>{let stdout=[],stderr=[],size=0,timedOut=false,overflow=false,spawnError=null;const start=performance.now();
  const args=['exec','--json','--ephemeral','--ignore-user-config','--skip-git-repo-check','--sandbox','read-only','--model',plan.model,'-c','approval_policy="never"','-c','model_reasoning_effort="low"','-c','mcp_servers={}','-C',cwd,'-'];
  const p=spawn(exe,args,{cwd,windowsHide:true,env:{...process.env,NO_COLOR:'1'},stdio:['pipe','pipe','pipe']});
  p.stdin.on('error',()=>{});p.stdin.end(prompt);p.stdout.on('data',b=>{size+=b.length;if(size>1048576){overflow=true;p.kill()}else stdout.push(b)});p.stderr.on('data',b=>{if(stderr.reduce((n,x)=>n+x.length,0)<65536)stderr.push(b)});
  p.on('error',e=>{spawnError=e.message});const t=setTimeout(()=>{timedOut=true;p.kill()},timeout);
  p.on('close',(code,signal)=>{clearTimeout(t);resolve({code,signal,timedOut,overflow,spawnError,elapsedMs:Math.round(performance.now()-start),stdout:Buffer.concat(stdout),stderr:Buffer.concat(stderr)})});
 });
}
(async()=>{
 fs.mkdirSync(stage);for(const [k,s] of Object.entries(packetStrings))fs.writeFileSync(path.join(stage,k+'-packet.json'),s);save();
 for(let i=0;i<plan.order.length&&i<plan.maxRuns;i++){
  const memory=Math.floor(os.freemem()/1048576),remaining=330000-(performance.now()-started);if(memory<plan.minimumFreeMiB){report.stopReason='memory gate: '+memory+' MiB';break}if(remaining<15000){report.stopReason='time cap';break}
  const variant=plan.order[i],mode=variant==='v011'?'graph':'lexical',work=path.join(stage,String(i+1).padStart(2,'0')+'-'+variant);fs.mkdirSync(work);
  const brief=plan.requirements+'\n\nAutomatically ranked source packet (JSON):\n'+packetStrings[mode];
  const prompt=brief+(guidance[variant]?'\n\nAdditional advisory guidance, task scope above controls:\n'+guidance[variant]:'');
  fs.writeFileSync(path.join(work,'prompt.txt'),prompt);const r=await call(prompt,fs.realpathSync.native(work),Math.min(60000,remaining));fs.writeFileSync(path.join(work,'events.jsonl'),r.stdout);fs.writeFileSync(path.join(work,'stderr.txt'),r.stderr);
  const row={variant,mode,index:i+1,freeMiB:memory,elapsedMs:r.elapsedMs,exitCode:r.code,timedOut:r.timedOut,rawHash:sha(r.stdout),taskHash:sha(plan.requirements),packetHash:sha(packetStrings[mode]),guidanceHash:sha(guidance[variant]),promptHash:sha(prompt),proxyPromptTokens:enc.encode(prompt).length,status:'unverified'};
  try{
   assert.equal(r.code,0);assert.ok(!r.signal&&!r.timedOut&&!r.overflow&&!r.spawnError);
   const ev=r.stdout.toString('utf8').trim().split(/\r?\n/).map(x=>JSON.parse(x));assert.deepEqual(ev.map(x=>x.type),['thread.started','turn.started','item.completed','turn.completed']);assert.equal(ev[2].item.type,'agent_message');
   const sid=sha(ev[0].thread_id);assert.ok(!seen.has(sid));seen.add(sid);
   const usage=ev[3].usage;assert.ok(Number.isInteger(usage.input_tokens)&&Number.isInteger(usage.output_tokens));
   Object.assign(row,{status:'observed',sessionHash:sid,usage,answerText:ev[2].item.text,toolEvents:0});
  }catch(e){row.reason=String(e.message).slice(0,200);report.runs.push(row);report.stopReason='unverified session; no retry';save();console.log('UNVERIFIED '+variant);break}
  report.runs.push(row);save();console.log('OBSERVED '+(i+1)+' '+variant+' memory '+memory+'MiB');
 }
 if(!report.stopReason)report.stopReason=report.runs.length===plan.order.length?'complete matrix':'configured cap';
 report.complete=report.runs.length===plan.order.length&&report.runs.every(r=>r.status==='observed');save();console.log('STOP '+report.stopReason);
})().catch(e=>{report.stopReason='harness error';save();console.error(e);process.exitCode=1});
