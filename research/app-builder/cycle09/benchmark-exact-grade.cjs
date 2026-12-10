'use strict';
const fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process'),{createHash}=require('node:crypto'),assert=require('node:assert/strict');
const {planEdits}=require('../app-builder/scripts/edit-plan.cjs');
const sha=b=>createHash('sha256').update(b).digest('hex');
const planBytes=fs.readFileSync(path.join(__dirname,'benchmark-plan.json')),plan=JSON.parse(planBytes),raw=fs.readFileSync(path.join(__dirname,'evidence/benchmark-matrix.json')),report=JSON.parse(raw);
assert.equal(report.planSha256,sha(planBytes));assert.equal(report.base,plan.base);assert.ok(report.runs.length<=plan.maxRuns);
const repo=path.resolve(__dirname,'../../..'),prefix='research/app-builder/app-builder/scripts/';
function source(n){const r=spawnSync('git',['--no-replace-objects','-C',repo,'show',plan.base+':'+prefix+n],{timeout:10000,maxBuffer:262144});assert.equal(r.status,0);return r.stdout}
const sessions=new Set(),rows=[];
for(const r of report.runs){
 const t=plan.tasks.find(t=>t.id===r.taskId);assert.deepEqual([r.taskId,r.variant],plan.order[r.index-1]);assert.equal(r.status,'observed');assert.ok(!sessions.has(r.sessionHash));sessions.add(r.sessionHash);
 const base=new Map(t.files.map(n=>[n,source(n)]));
 const out={index:r.index,task:r.taskId,variant:r.variant,rawHash:r.rawHash,inputTokens:r.usage.input_tokens,outputTokens:r.usage.output_tokens,elapsedMs:r.elapsedMs,status:'ungraded'};
 try{
  const a=JSON.parse(r.answerText);assert.deepEqual(Object.keys(a),['edits']);
  assert.ok(Array.isArray(a.edits));const edits=a.edits.map(e=>{assert.equal(Object.keys(e).sort().join(','),'path,replace,search');assert.ok(base.has(e.path));return {...e,beforeSha256:sha(base.get(e.path))}});
  const proposed=planEdits(base,edits);
  out.status='requires-separate-review';out.outputs=proposed.map(({bytes,...p})=>p);
 }catch(e){out.status='rejected-edit-format';out.reason=String(e.message).slice(0,200)}
 rows.push(out);
}
const result={sourceReportSha256:sha(raw),planSha256:sha(planBytes),expectedRuns:plan.order.length,observedRuns:rows.length,complete:rows.length===plan.order.length&&report.complete===true,rows,notice:'Exact source edits evaluated without escape repair or running unreviewed code. No ranking from exact edits alone; no model-code execution for rejected proposals.'};
fs.writeFileSync(path.join(__dirname,'evidence/benchmark-exact-grade.json'),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));
