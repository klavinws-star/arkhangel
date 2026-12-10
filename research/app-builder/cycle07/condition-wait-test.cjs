'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{spawn}=require('node:child_process'),{waitForEventMatch}=require('../app-builder/scripts/condition-wait.cjs');
const passed=[];function check(n,v){assert.ok(v,n);passed.push(n);console.log('PASS '+n)}
async function realChild(code,delay){const events=[];let buf='';const proc=spawn(process.execPath,['-e','setTimeout(()=>{console.log("ready");process.exit('+code+')},'+delay+')'],{stdio:['ignore','pipe','pipe'],windowsHide:true});proc.stdout.setEncoding('utf8');proc.stdout.on('data',s=>{buf+=s;let i;while((i=buf.indexOf('\n'))>=0){events.push({type:'line',value:buf.slice(0,i).trim()});buf=buf.slice(i+1)}});proc.on('close',(code,signal)=>events.push({type:'close',code,signal}));proc.on('error',e=>events.push({type:'error',message:e.message}));try{const ready=await waitForEventMatch(()=>events,e=>e.type==='line'&&e.value==='ready','real child stdout');const end=await waitForEventMatch(()=>events,e=>e.type==='close','actual child close');return {ready,end}}finally{if(proc.exitCode===null&&proc.signalCode===null){proc.kill();await new Promise(r=>proc.once('close',r))}}}
(async()=>{
 const a=await realChild(0,35);check('real child condition then actual exit 0',a.ready.value==='ready'&&a.end.code===0);
 const b=await realChild(7,70);check('stdout readiness is not successful completion',b.ready.value==='ready'&&b.end.code===7);
 const controller=new AbortController();setTimeout(()=>controller.abort(),25);await assert.rejects(waitForEventMatch(()=>[],()=>true,'never',{signal:controller.signal}),{code:'ABORTED'});check('observation abort clears pending wait',true);
 await assert.rejects(waitForEventMatch(()=>[],()=>true,'missing',{timeoutMs:40}),{code:'TIMEOUT'});check('bounded timeout not treated as effect failure',true);
 const ready=[{type:'other'},{type:'match',id:1},{type:'match',id:2}];check('existing event selected by predicate', (await waitForEventMatch(()=>ready,e=>e.type==='match'&&e.id===2,'specific id')).id===2);
 await assert.rejects(waitForEventMatch(()=>{throw Error('read fault')},()=>true,'fault'),/read fault/);check('source error propagated rather than swallowed',true);
 assert.throws(()=>waitForEventMatch(()=>[],()=>true,'bad',{timeoutMs:Infinity}),/Invalid/);check('unbounded observation rejected',true);
 fs.writeFileSync(path.join(__dirname,'evidence','condition-wait-tests.json'),JSON.stringify({passed,method:'adapted MIT upstream waitForEventMatch; real Node child stdout and close events; no actual effect retried'},null,2)+'\n');
})().catch(e=>{console.error(e);process.exitCode=1});
