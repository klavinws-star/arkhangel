'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict'),{createHash}=require('node:crypto'),{spawnSync}=require('node:child_process'),M=require('./structural-index.cjs'),B=require('../cycle12/structural-index.cjs');
const here=__dirname,stage=process.argv[2],go=process.argv[3],cache=process.argv[4],exe=process.argv[5],oldExe=process.argv[6],stdRoot=process.argv[7],deps=process.argv[8];
const sha=b=>createHash('sha256').update(b).digest('hex'),blob=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),enc=require(path.join(deps,'node_modules/js-tiktoken')).getEncoding('o200k_base');
assert.ok(path.isAbsolute(stage)&&path.basename(stage)==='cycle13-model'&&!fs.existsSync(stage));fs.mkdirSync(stage);
const planBytes=fs.readFileSync(path.join(here,'benchmark-plan.json')),plan=JSON.parse(planBytes),oracle=fs.readFileSync(path.join(here,'issue-oracle_test.go')),pins=JSON.parse(fs.readFileSync(path.join(here,'upstream-pins.json'))).filter(p=>p.repo==='golang/time');
const env={...process.env,GOTOOLCHAIN:'local',GOPROXY:'off',GOSUMDB:'off',GOWORK:'off',GOENV:'off',GOFLAGS:'-mod=readonly',GOMAXPROCS:'2',CGO_ENABLED:'0',GOCACHE:cache};
function materialize(dest){fs.mkdirSync(dest);for(const p of pins){const b=fs.readFileSync(path.join(here,'..',p.dst));assert.equal(blob(b),p.blob);const f=path.join(dest,p.path);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,b,{flag:'wx'})}fs.writeFileSync(path.join(dest,'rate/ark_issue_oracle_test.go'),oracle,{flag:'wx'})}
const base=path.join(stage,'oracle-baseline');materialize(base);
const br=spawnSync(go,['test','-json','-count=1','-p=2','-timeout=30s','-run','^TestArk','./rate'],{cwd:base,env,encoding:'buffer',timeout:45000,maxBuffer:2*1024*1024,windowsHide:true});
const brraw=br.stdout||Buffer.alloc(0);fs.writeFileSync(path.join(stage,'oracle-baseline.jsonl'),brraw);
const rows=brraw.toString('utf8').trim().split(/\r?\n/).map(x=>JSON.parse(x)),states=rows.filter(x=>x.Test&&['pass','fail','skip'].includes(x.Action)).map(x=>({name:x.Test,status:x.Action}));
assert.equal(br.status,1);assert.equal(states.find(x=>x.name==='TestArkIssue69419Immediate').status,'fail');assert.ok(rows.some(x=>x.Output?.includes('got 8 want 9')));assert.equal(states.filter(x=>x.status==='pass').length,3);assert.equal(states.length,4);
const baseline={exit:br.status,states,rawSha256:sha(brraw),oracleSha256:sha(oracle),planSha256:sha(planBytes),note:'Reporter requested behavior, not confirmed upstream acceptance.'};fs.writeFileSync(path.join(here,'evidence/issue-baseline.json'),JSON.stringify(baseline,null,2)+'\n');console.log('ORACLE target failed for reported behavior; 3 preservation checks passed');
const files=M.read(path.join(here,'upstream/time'),pins.filter(p=>p.path.endsWith('.go'))),std=JSON.parse(fs.readFileSync(path.join(stdRoot,'manifest.json'))),old=B.goIndex(files,{goExecutable:oldExe,goModule:'golang.org/x/time'}),cur=M.goIndex(files,{goExecutable:exe,goModule:'golang.org/x/time',goStandard:{root:fs.realpathSync.native(stdRoot),toolchain:std.toolchain,goos:std.goos,goarch:std.goarch,exports:std.exports},goTarget:{goos:'windows',goarch:'amd64'}});
assert.equal(cur.typeErrors,0);
const pkt={baseline:B.packet(files,old.entries,plan.query,'lexical40',3500,enc),v012:B.packet(files,old.entries,plan.query,'graph',3500,enc),'v013-graph':M.packet(files,cur.entries,plan.query,'graph',3500,enc),'v013-ast':M.packet(files,cur.entries,plan.query,'ast-chunks',3500,enc)};
const refs=['SKILL.md','references/agent-development.md','references/repository-evidence.md','references/precise-repair.md'];
const prev=refs.map(n=>fs.readFileSync(path.join(here,'../app-builder',n),'utf8')).join('\n'),current=prev+'\nUse actual Go standard export type resolution, explicit build constraints, exact source pins, and compare structural and AST statement windows. No automatic authority. Preserve the named original test behaviors.';
const guidance={baseline:'',v012:prev,'v013-graph':current,'v013-ast':current};
const report={planSha256:sha(planBytes),oracleSha256:sha(oracle),baselineSha256:sha(fs.readFileSync(path.join(here,'evidence/issue-baseline.json'))),model:plan.model,reasoning:plan.reasoning,packetInfo:Object.fromEntries(Object.entries(pkt).map(([k,p])=>[k,{sha256:sha(JSON.stringify(p)),tokens:enc.encode(JSON.stringify(p)).length,excerpts:p.excerpts.map(({text,...e})=>e)}])),guidanceHashes:Object.fromEntries(Object.entries(guidance).map(([k,v])=>[k,sha(v)])),runs:[],stopReason:null,complete:false};
const outpath=path.join(here,'evidence/benchmark-observed.json'),save=()=>fs.writeFileSync(outpath,JSON.stringify(report,null,2)+'\n');save();
const codex=path.join(process.env.APPDATA,'npm/node_modules/@openai/codex/node_modules/@openai/codex-win32-x64/vendor/x86_64-pc-windows-msvc/bin/codex.exe');
if(!fs.existsSync(codex)){report.stopReason='CLI absent';save();process.exit(0)}
const seen=new Set(),started=performance.now();
for(let i=0;i<plan.order.length;i++){
 const memory=Math.floor(os.freemem()/1048576),remaining=240000-(performance.now()-started);if(memory<plan.minimumFreeMiB||remaining<20000){report.stopReason='resource gate';break}
 const variant=plan.order[i],work=path.join(stage,String(i+1).padStart(2,'0')+'-'+variant);fs.mkdirSync(work);
 const prompt=plan.requirements+'\nAutomatically ranked source packet:\n'+JSON.stringify(pkt[variant])+(guidance[variant]?'\nAdvisory skill guidance:\n'+guidance[variant]:'');
 fs.writeFileSync(path.join(work,'prompt.txt'),prompt);
 const t=performance.now(),r=spawnSync(codex,['exec','--json','--ephemeral','--ignore-user-config','--skip-git-repo-check','--sandbox','read-only','--model',plan.model,'-c','approval_policy="never"','-c','model_reasoning_effort="low"','-c','mcp_servers={}','-C',fs.realpathSync.native(work),'-'],{cwd:work,input:Buffer.from(prompt,'utf8'),encoding:'buffer',timeout:Math.min(60000,remaining),maxBuffer:1048576,windowsHide:true,env:{...process.env,NO_COLOR:'1'}});
 const raw=r.stdout||Buffer.alloc(0),stderr=r.stderr||Buffer.alloc(0);fs.writeFileSync(path.join(work,'events.jsonl'),raw);fs.writeFileSync(path.join(work,'stderr.txt'),stderr);
 const row={variant,index:i+1,freeMiB:memory,elapsedMs:Math.round(performance.now()-t),exitCode:r.status,signal:r.signal,error:r.error?.code||null,rawHash:sha(raw),stderrHash:sha(stderr),promptHash:sha(prompt),proxyPromptTokens:enc.encode(prompt).length,status:'unverified'};
 try{assert.equal(r.status,0);assert.ok(!r.signal&&!r.error);const ev=raw.toString('utf8').trim().split(/\r?\n/).map(x=>JSON.parse(x));assert.deepEqual(ev.map(x=>x.type),['thread.started','turn.started','item.completed','turn.completed']);assert.equal(ev[2].item.type,'agent_message');const sid=sha(ev[0].thread_id);assert.ok(!seen.has(sid));seen.add(sid);const usage=ev[3].usage;assert.ok(Number.isInteger(usage.input_tokens)&&Number.isInteger(usage.output_tokens));Object.assign(row,{status:'observed',sessionHash:sid,usage,answerText:ev[2].item.text,toolEvents:0});}
 catch(e){row.reason=/usage limit|rate limit/i.test(raw.toString('utf8')+stderr.toString('utf8'))?'provider usage/rate limit':'unverified session';report.runs.push(row);report.stopReason=row.reason+'; no retry';save();console.log('STOP '+report.stopReason);break}
 report.runs.push(row);save();console.log('OBSERVED '+variant+' '+(i+1));
}
if(!report.stopReason)report.stopReason='complete matrix';report.complete=report.runs.length===plan.order.length&&report.runs.every(r=>r.status==='observed');save();
