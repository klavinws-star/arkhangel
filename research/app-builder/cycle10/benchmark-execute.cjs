'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict'),{spawnSync}=require('node:child_process'),{createHash}=require('node:crypto'),{planEdits}=require('../app-builder/scripts/edit-plan.cjs');
const here=__dirname,stage=process.argv[2],py=process.argv[3],sha=b=>createHash('sha256').update(b).digest('hex');assert.ok(path.isAbsolute(stage)&&path.isAbsolute(py));
const planRaw=fs.readFileSync(path.join(here,'benchmark-plan.json')),plan=JSON.parse(planRaw),raw=fs.readFileSync(path.join(here,'evidence/benchmark-observed.json')),report=JSON.parse(raw);
const reviewed=["3580073d426151bc5d5234f7ab56e329dd2af360542d9aceb0415f5b35ecfd8f","eccd366dd2bd6d23375641d5740b7a9aacee6e0114bf719067e15197314d657a","3c16683cacddc0b70586a7d66d2f5b9e83db41f1934b970993cfb85843c4f286","198fa159c1dc76d64787206846ebaaa7bdad045b3ffef4e35c3e7298b12bc8ac","07b8dd1527885d69eb75cbeb811891f98a3c62b0f26182b4fd6ad456e17b17d4","4467c80b35e8d2a25ec9f99bf35ed2a7c0013534ed09edfd0f54683208f1bf1e","5eecfa035b838318312198775faa56c1a2a08dbbb488b06ee961ef00eb3bdd51","791d4f280dd498780017fc55b1459bf110879da1adf9680f517f698eafc783d4"];
assert.equal(report.planSha256,sha(planRaw));assert.equal(report.oracleSha256,sha(fs.readFileSync(path.join(here,'repair-oracle.py'))));assert.equal(report.source,plan.source);assert.equal(report.model,plan.model);assert.equal(report.reasoning,plan.reasoning);assert.ok(report.complete&&report.runs.length===8);
const pins=JSON.parse(fs.readFileSync(path.join(here,'upstream-pins.json'))).filter(p=>p.repo==='pypa/packaging'&&p.path.startsWith('src/packaging/')),sources=new Map();
for(const p of pins){const b=fs.readFileSync(path.join(here,p.dst.replace(/^cycle10\//,'')));assert.equal(b.length,p.size);assert.equal(createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),p.blob);assert.equal(sha(b),report.sourceHashes[path.basename(p.path)]);sources.set(path.basename(p.path),b)}
function execute(dir,task){
 const r=spawnSync(py,['-I','-B',path.join(here,'repair-oracle.py'),dir,task],{cwd:dir,encoding:'utf8',timeout:15000,maxBuffer:1048576,windowsHide:true});
 assert.ok(!r.signal&&!r.error&&[0,1].includes(r.status));const tests=JSON.parse(r.stdout);assert.ok(Array.isArray(tests)&&tests.length>0&&tests.every(t=>['target','preserve'].includes(t.kind)&&['passed','assertion','error'].includes(t.status)));assert.equal(new Set(tests.map(t=>t.name)).size,tests.length);assert.equal(r.status,tests.every(t=>t.status==='passed')?0:1);
 return {exit:r.status,tests,stdoutSha256:sha(r.stdout),stderrSha256:sha(r.stderr)};
}
function prepare(dir){const p=path.join(dir,'packaging');fs.mkdirSync(p);for(const [n,b] of sources)fs.writeFileSync(path.join(p,n),b)}
const expected=new Map(),rows=[],seen=new Set(),taskHashes=new Map();
for(const [i,r] of report.runs.entries()){
 assert.deepEqual([r.taskId,r.variant],plan.order[i]);assert.equal(r.index,i+1);assert.equal(r.status,'observed');assert.equal(r.rawHash,reviewed[i]);assert.equal(r.guidanceHash,report.guidanceHashes[r.variant]);assert.ok(!seen.has(r.sessionHash));seen.add(r.sessionHash);
 if(taskHashes.has(r.taskId))assert.equal(taskHashes.get(r.taskId),r.taskHash);else taskHashes.set(r.taskId,r.taskHash);
 const runDir=path.join(stage,String(i+1).padStart(2,'0')+'-'+r.taskId+'-'+r.variant),log=fs.readFileSync(path.join(runDir,'events.jsonl'));assert.equal(sha(log),r.rawHash);assert.equal(sha(fs.readFileSync(path.join(runDir,'prompt.txt'))),r.promptHash);
 const ev=log.toString('utf8').trim().split(/\r?\n/).map(x=>JSON.parse(x));assert.deepEqual(ev.map(x=>x.type),['thread.started','turn.started','item.completed','turn.completed']);assert.equal(sha(ev[0].thread_id),r.sessionHash);assert.equal(ev[2].item.text,r.answerText);assert.deepEqual(ev[3].usage,r.usage);
 const task=plan.tasks.find(t=>t.id===r.taskId),allowed=new Map(task.editable.map(n=>[n,sources.get(n)])),dir=fs.mkdtempSync(path.join(os.tmpdir(),'ark-package10-'));
 const row={index:r.index,task:r.taskId,variant:r.variant,rawHash:r.rawHash,inputTokens:r.usage.input_tokens,outputTokens:r.usage.output_tokens,elapsedMs:r.elapsedMs,passed:false};
 try{
  prepare(dir);const before=execute(dir,r.taskId);assert.equal(before.exit,1);assert.ok(before.tests.filter(x=>x.kind==='target').every(x=>x.status==='assertion'));assert.ok(before.tests.filter(x=>x.kind==='preserve').every(x=>x.status==='passed'));row.before=before;
  const a=JSON.parse(r.answerText);assert.deepEqual(Object.keys(a),['edits']);assert.ok(Array.isArray(a.edits));
  const edits=a.edits.map(e=>{assert.equal(Object.keys(e).sort().join(','),'path,replace,search');assert.ok(allowed.has(e.path));return {...e,beforeSha256:sha(allowed.get(e.path))}});
  let proposed;try{proposed=planEdits(allowed,edits)}catch(e){row.status='rejected-patch';row.reason=e.message;rows.push(row);console.log('RUN '+r.index+' rejected patch '+e.message);continue}
  row.outputs=proposed.map(({bytes,...p})=>p);for(const p of proposed)fs.writeFileSync(path.join(dir,'packaging',p.path),p.bytes);
  const after=execute(dir,r.taskId);assert.deepEqual(after.tests.map(t=>[t.name,t.kind]),before.tests.map(t=>[t.name,t.kind]));
  row.after=after;row.passed=after.exit===0&&after.tests.every(t=>t.status==='passed');row.status=row.passed?'resolved':'failed-oracle';rows.push(row);console.log('RUN '+r.index+' '+row.status+' '+after.tests.filter(t=>t.status!=='passed').map(t=>t.name+':'+t.status).join(','));
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
}
const variants={};for(const v of ['baseline','v080','v090','v010']){const a=rows.filter(r=>r.variant===v);variants[v]={runs:a.length,resolved:a.filter(r=>r.passed).length,inputTokens:a.reduce((n,r)=>n+r.inputTokens,0),outputTokens:a.reduce((n,r)=>n+r.outputTokens,0),elapsedMs:a.reduce((n,r)=>n+r.elapsedMs,0)}}
fs.writeFileSync(path.join(here,'evidence/benchmark-executed.json'),JSON.stringify({complete:rows.length===8,model:report.model,planSha256:report.planSha256,oracleSha256:report.oracleSha256,observationSha256:sha(raw),variants,rows,notice:'8 real CLI sessions, two historical bugs on same pinned external code, four advisory variants, one repeat. Author-written oracle frozen before inference, hidden from model; not independently authored. Exact raw log/prompt hash and manual review; no native skill loading or tools. No broad superiority claim.'},null,2)+'\n');console.log(JSON.stringify(variants));

