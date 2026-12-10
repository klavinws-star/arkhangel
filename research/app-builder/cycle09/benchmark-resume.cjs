'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict'),{spawn,execFileSync}=require('node:child_process'),{createHash}=require('node:crypto');
const stage=process.argv[2];assert.ok(stage&&path.isAbsolute(stage)&&path.basename(stage)==='cycle09-benchmark-resume');assert.ok(!fs.existsSync(stage));
const root=path.resolve(__dirname,'..'),repo=path.resolve(root,'../..'),planBytes=fs.readFileSync(path.join(__dirname,'benchmark-plan.json')),plan=JSON.parse(planBytes),sha=b=>createHash('sha256').update(b).digest('hex');
const prefix='research/app-builder/app-builder/',prev=n=>execFileSync('git',['--no-replace-objects','-C',repo,'show',plan.base+':'+prefix+n],{encoding:'utf8',timeout:10000,maxBuffer:65536}),cur=n=>fs.readFileSync(path.join(root,'app-builder',n),'utf8');
const shared=['SKILL.md','references/agent-development.md','references/repository-evidence.md'],guidance={baseline:'',v080:shared.map(prev).join('\n'),v090:[...shared,'references/precise-repair.md'].map(cur).join('\n')};
const exe=path.join(process.env.APPDATA,'npm/node_modules/@openai/codex/node_modules/@openai/codex-win32-x64/vendor/x86_64-pc-windows-msvc/bin/codex.exe');assert.ok(fs.statSync(exe).isFile());
const report={planSha256:sha(planBytes),base:plan.base,model:plan.model,reasoning:plan.reasoning,guidanceHashes:Object.fromEntries(Object.entries(guidance).map(([k,v])=>[k,sha(v)])),runs:[],stopReason:null},outpath=path.join(__dirname,'evidence','benchmark-resume-observed.json'),started=performance.now(),seen=new Set();
const prior=JSON.parse(fs.readFileSync(path.join(__dirname,"evidence/benchmark-observed.json")));assert.equal(prior.runs.length,8);assert.equal(prior.planSha256,report.planSha256);assert.deepEqual(prior.guidanceHashes,report.guidanceHashes);for(const r of prior.runs)seen.add(r.sessionHash); function save(){fs.writeFileSync(outpath,JSON.stringify(report,null,2)+'\n')}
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
 fs.mkdirSync(stage);save();
 for(let i=8;i<plan.order.length&&i<plan.maxRuns;i++){
  const memory=Math.floor(os.freemem()/1048576),remaining=260000-(performance.now()-started);if(memory<plan.minimumFreeMiB){report.stopReason='memory gate: '+memory+' MiB';break}if(remaining<15000){report.stopReason='time cap';break}
  const [taskId,variant]=plan.order[i],task=plan.tasks.find(t=>t.id===taskId);const work=path.join(stage,String(i+1).padStart(2,'0')+'-'+taskId+'-'+variant);fs.mkdirSync(work);
  const source=task.files.map(n=>'FILE '+n+'\n'+(taskId==='path'?prev('scripts/'+n).split('\n').find(x=>x.startsWith('const validPath=')):prev('scripts/'+n))).join('\n\n');
  const brief=task.requirements+'\nReturn ONLY JSON {"edits":[{"path":"filename","search":["exact original line"],"replace":["new line"]}]}. Search arrays must be exact complete original lines (no ellipses); each edit matches the immutable original exactly once. Use minimal edits, no overlapping ranges. No tools, filesystem, commands, explanations or code fences.\n\n'+source;
  const prompt=brief+(guidance[variant]?'\n\nAdditional advisory guidance, task scope above controls:\n'+guidance[variant]:'');
  fs.writeFileSync(path.join(work,'prompt.txt'),prompt);const r=await call(prompt,fs.realpathSync.native(work),Math.min(60000,remaining));fs.writeFileSync(path.join(work,'events.jsonl'),r.stdout);fs.writeFileSync(path.join(work,'stderr.txt'),r.stderr);
  const row={taskId,variant,index:i+1,freeMiB:memory,elapsedMs:r.elapsedMs,exitCode:r.code,timedOut:r.timedOut,rawHash:sha(r.stdout),taskHash:sha(brief),guidanceHash:sha(guidance[variant]),promptHash:sha(prompt),status:'unverified'};
  try{
   assert.equal(r.code,0);assert.ok(!r.signal&&!r.timedOut&&!r.overflow&&!r.spawnError);
   const ev=r.stdout.toString('utf8').trim().split(/\r?\n/).map(x=>JSON.parse(x));
   assert.deepEqual(ev.map(x=>x.type),['thread.started','turn.started','item.completed','turn.completed']);assert.equal(ev[2].item.type,'agent_message');
   const sid=sha(ev[0].thread_id);assert.ok(!seen.has(sid));seen.add(sid);
   const usage=ev[3].usage;assert.ok(Number.isInteger(usage.input_tokens)&&Number.isInteger(usage.output_tokens));
   Object.assign(row,{status:'observed',sessionHash:sid,usage,answerText:ev[2].item.text,toolEvents:0});
  }catch(e){row.reason=String(e.message).slice(0,200);report.runs.push(row);report.stopReason='unverified session; no retry';save();console.log('UNVERIFIED '+taskId+' '+variant);break}
  report.runs.push(row);save();console.log('OBSERVED '+i+' '+taskId+' '+variant+' memory '+memory+'MiB');
 }
 if(!report.stopReason)report.stopReason=report.runs.length===plan.order.length-8?'complete matrix':'configured cap';
 report.complete=report.runs.length===plan.order.length-8&&report.runs.every(r=>r.status==='observed');save();console.log('STOP '+report.stopReason);
})().catch(e=>{report.stopReason='harness error';save();console.error(e);process.exitCode=1});
