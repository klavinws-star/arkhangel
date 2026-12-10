'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{createHash}=require('node:crypto');
const sha=b=>createHash('sha256').update(b).digest('hex'),here=__dirname,stage=process.argv[2];assert.ok(path.isAbsolute(stage));
const planBytes=fs.readFileSync(path.join(here,'benchmark-plan.json')),plan=JSON.parse(planBytes);
const inputs=['benchmark-observed.json','benchmark-resume-observed.json'],reports=inputs.map(n=>JSON.parse(fs.readFileSync(path.join(here,'evidence',n))));
const [a,b]=reports;for(const r of reports){assert.equal(r.planSha256,sha(planBytes));assert.equal(r.base,plan.base);assert.equal(r.model,plan.model);assert.equal(r.reasoning,plan.reasoning);assert.deepEqual(r.guidanceHashes,a.guidanceHashes)}
const rows=[...a.runs,...b.runs],sessions=new Set(),tasks=new Map();assert.equal(rows.length,plan.order.length);assert.equal(b.complete,true);
for(const [i,r] of rows.entries()){
 assert.equal(r.index,i+1);assert.equal(r.status,'observed');assert.equal(r.exitCode,0);assert.equal(r.timedOut,false);assert.deepEqual([r.taskId,r.variant],plan.order[i]);assert.equal(r.guidanceHash,a.guidanceHashes[r.variant]);assert.ok(!sessions.has(r.sessionHash));sessions.add(r.sessionHash);
 if(tasks.has(r.taskId))assert.equal(tasks.get(r.taskId),r.taskHash);else tasks.set(r.taskId,r.taskHash);
 const dir=path.join(stage,i<8?'cycle09-benchmark':'cycle09-benchmark-resume',String(i+1).padStart(2,'0')+'-'+r.taskId+'-'+r.variant);
 const raw=fs.readFileSync(path.join(dir,'events.jsonl'));assert.equal(sha(raw),r.rawHash);assert.equal(sha(fs.readFileSync(path.join(dir,'prompt.txt'))),r.promptHash);
 const ev=raw.toString('utf8').trim().split(/\r?\n/).map(x=>JSON.parse(x));assert.deepEqual(ev.map(x=>x.type),['thread.started','turn.started','item.completed','turn.completed']);assert.equal(ev[2].item.type,'agent_message');assert.equal(sha(ev[0].thread_id),r.sessionHash);assert.equal(ev[2].item.text,r.answerText);assert.deepEqual(ev[3].usage,r.usage);
}
const result={...a,runs:rows,complete:true,stopReason:'complete matrix recovered and resumed',sourceReportHashes:Object.fromEntries(inputs.map(n=>[n,sha(fs.readFileSync(path.join(here,'evidence',n)))])),note:'All local raw event/prompt hashes independently rechecked; raw session logs remain local. Two task types, two repeats, same stated model; default global context not proved absent.'};
fs.writeFileSync(path.join(here,'evidence/benchmark-matrix.json'),JSON.stringify(result,null,2)+'\n');console.log('VERIFIED '+rows.length+' OBSERVED SESSIONS');
