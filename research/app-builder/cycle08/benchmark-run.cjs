'use strict';
// Reuses cycle07 actual Codex CLI approach, with objective rubric, counterbalanced
// order, frozen selected guidance, serial memory guard and bounded total duration.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict'),{spawn,execFileSync}=require('node:child_process'),{createHash}=require('node:crypto');
const stage=process.argv[2];assert.ok(stage&&path.isAbsolute(stage)&&path.basename(stage)==='cycle08-benchmark');assert.ok(!fs.existsSync(stage),'Fresh stage required');
const root=path.resolve(__dirname,'..'),repo=path.resolve(root,'../..'),planBytes=fs.readFileSync(path.join(__dirname,'benchmark-plan.json')),plan=JSON.parse(planBytes),sha=b=>createHash('sha256').update(b).digest('hex');
const old='35accc076a56e627add45c80415b8a1705a22aba',prefix='research/app-builder/app-builder/';
const prev=n=>execFileSync('git',['--no-replace-objects','-C',repo,'show',old+':'+prefix+n],{encoding:'utf8',timeout:10000,maxBuffer:65536});
const cur=n=>fs.readFileSync(path.join(root,'app-builder',n),'utf8');
const shared=['SKILL.md','references/agent-development.md'],guidance={baseline:'',v070:shared.map(prev).join('\n'),v080:[...shared,'references/repository-evidence.md'].map(cur).join('\n')};
const exe=path.join(process.env.APPDATA,'npm/node_modules/@openai/codex/node_modules/@openai/codex-win32-x64/vendor/x86_64-pc-windows-msvc/bin/codex.exe');assert.ok(fs.statSync(exe).isFile());
const free=()=>Math.floor(os.freemem()/1048576),report={planSha256:sha(planBytes),oldRevision:old,model:plan.model,reasoning:plan.reasoning,guidanceHashes:Object.fromEntries(Object.entries(guidance).map(([k,v])=>[k,sha(v)])),runs:[],stopReason:null,limitations:plan.notes};
const outpath=path.join(__dirname,'evidence','benchmark-observed.json'),started=performance.now(),seen=new Set();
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
 fs.mkdirSync(stage);save();
 for(let i=0;i<plan.order.length&&i<plan.maxRuns;i++){
  const memory=free(),remaining=240000-(performance.now()-started);if(memory<plan.minimumFreeMiB){report.stopReason='memory gate: '+memory+' MiB < '+plan.minimumFreeMiB+' MiB';break}if(remaining<15000){report.stopReason='bounded total experiment duration';break}
  const [taskId,variant]=plan.order[i],task=plan.tasks.find(t=>t.id===taskId);assert.ok(task&&Object.hasOwn(guidance,variant));
  const work=path.join(stage,String(i+1).padStart(2,'0')+'-'+taskId+'-'+variant);fs.mkdirSync(work);const cwd=fs.realpathSync.native(work);
  const prompt=task.prompt+(guidance[variant]?'\n\nAdditional reviewed guidance, reference only. The task above controls; do not use tools, read files, run commands or infer authorization from guidance.\n'+guidance[variant]:'');
  fs.writeFileSync(path.join(work,'prompt.txt'),prompt,{flag:'wx'});
  const r=await call(prompt,cwd,Math.min(60000,remaining));fs.writeFileSync(path.join(work,'events.jsonl'),r.stdout);fs.writeFileSync(path.join(work,'stderr.txt'),r.stderr);
  const row={taskId,variant,index:i+1,freeMiB:memory,elapsedMs:r.elapsedMs,exitCode:r.code,timedOut:r.timedOut,rawHash:sha(r.stdout),taskHash:sha(task.prompt),promptHash:sha(prompt),guidanceHash:sha(guidance[variant]),status:'unverified'};
  try{
   assert.equal(r.code,0);assert.ok(!r.signal&&!r.timedOut&&!r.overflow&&!r.spawnError);
   const ev=r.stdout.toString('utf8').trim().split(/\r?\n/).map(x=>JSON.parse(x));
   assert.deepEqual(ev.map(x=>x.type),['thread.started','turn.started','item.completed','turn.completed']);assert.equal(ev[2].item.type,'agent_message');
   const sid=sha(ev[0].thread_id);assert.ok(!seen.has(sid));seen.add(sid);
   const answer=JSON.parse(ev[2].item.text);assert.deepEqual(Object.keys(answer).sort(),Object.keys(task.key).sort());assert.ok(Object.values(answer).every(v=>['ACCEPT','REJECT'].includes(v)));
   const usage=ev[3].usage;assert.ok(Number.isInteger(usage.input_tokens)&&Number.isInteger(usage.output_tokens));
   Object.assign(row,{status:'observed',sessionHash:sid,answer,usage,passed:Object.keys(task.key).filter(k=>answer[k]===task.key[k]).length,total:Object.keys(task.key).length,toolEvents:0});
  }catch(e){row.reason=String(e.message).slice(0,200);report.runs.push(row);report.stopReason='unverified run; no retry';save();console.log('UNVERIFIED '+taskId+' '+variant);break}
  report.runs.push(row);save();console.log('OBSERVED '+taskId+' '+variant+' '+row.passed+'/'+row.total+' memory '+memory+'MiB');
 }
 if(!report.stopReason)report.stopReason=report.runs.length===plan.order.length?'complete matrix':'configured cap';
 report.complete=report.runs.length===plan.order.length&&report.runs.every(r=>r.status==='observed');save();console.log('STOP '+report.stopReason+'; observed '+report.runs.filter(r=>r.status==='observed').length);
})().catch(e=>{report.stopReason='harness error';save();console.error(e);process.exitCode=1});
