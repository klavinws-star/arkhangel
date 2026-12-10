'use strict';
const fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto'),assert=require('node:assert/strict');
const stage=process.argv[2];assert.ok(stage&&path.isAbsolute(stage)&&path.basename(stage)==='cycle07-paired');
const sha=b=>createHash('sha256').update(b).digest('hex'),task=fs.readFileSync(path.join(__dirname,'paired-task.txt')),results=[];
for(const variant of ['baseline','candidate']){
 const d=path.join(stage,variant),receipt=JSON.parse(fs.readFileSync(path.join(d,'exit.json'),'utf8')),raw=fs.readFileSync(path.join(d,'events.jsonl')),prompt=fs.readFileSync(path.join(d,'prompt.txt'));
 assert.equal(receipt.code,0);assert.equal(receipt.timedOut,false);assert.equal(receipt.taskSHA256,sha(task));assert.equal(receipt.promptSHA256,sha(prompt));assert.ok(prompt.subarray(0,task.length).equals(task));
 const events=raw.toString('utf8').trim().split(/\r?\n/).map(x=>JSON.parse(x));assert.deepEqual(events.map(x=>x.type),['thread.started','turn.started','item.completed','turn.completed']);assert.equal(events[2].item.type,'agent_message');
 const thread=events[0].thread_id;assert.ok(typeof thread==='string'&&thread.length>0);const answer=JSON.parse(events[2].item.text);assert.ok(['ready','blocked'].includes(answer.status)&&Array.isArray(answer.findings)&&Array.isArray(answer.verification));
 const usage=events[3].usage;assert.ok(Number.isInteger(usage.input_tokens)&&Number.isInteger(usage.output_tokens));
 results.push({variant,receipt,session_hash:sha(thread),raw_evidence_hash:sha(raw),extra_guidance_hash:sha(prompt.subarray(task.length)),event_types:events.map(x=>x.type),agent_item_type:events[2].item.type,tool_events:0,usage,answer});
}
assert.notEqual(results[0].session_hash,results[1].session_hash);
fs.writeFileSync(path.join(__dirname,'evidence','paired-observed.json'),JSON.stringify({results,method:'two actual separate Codex CLI threads; raw JSONL retained only in staging; public session IDs hashed; no tool calls observed; user config ignored but global default context not proven absent; baseline has no explicit added App Builder guidance; not full installed-skill trigger test'},null,2)+'\n');
console.log('Verified two distinct threads, identical task hash, both exit 0, no tool events');
