import assert from 'node:assert/strict';
import PQueue from './source/index.js';
import {getEventListeners} from 'node:events';
const tick=()=>new Promise(r=>setImmediate(r));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const observe=p=>p.then(v=>({ok:true,value:v}),error=>({ok:false,error}));
const later=async(p)=>Promise.race([p,sleep(250).then(()=>({timeout:true}))]);
const check={
 async paused_abort(){
  const q=new PQueue({autoStart:false,concurrency:1}),c=new AbortController(),reason=new Error('owned test cancellation');let ran=0;
  const p=observe(q.add(()=>{ran++;return 1},{signal:c.signal}));
  const empty=q.onEmpty().then(()=>true),idle=q.onIdle().then(()=>true),small=q.onSizeLessThan(1).then(()=>true);
  c.abort(reason);await tick();
  const actual={size:q.size,pending:q.pending,settled:await later(p),empty:await later(empty),idle:await later(idle),small:await later(small)};
  q.start();await q.onIdle();await p;
  assert.equal(actual.size,0);assert.equal(actual.pending,0);assert.equal(actual.settled.error,reason);assert.equal(actual.empty,true);assert.equal(actual.idle,true);assert.equal(actual.small,true);assert.equal(ran,0);
 },
 async no_interval_debt(){
  const q=new PQueue({autoStart:false,concurrency:1,intervalCap:1,interval:25}),c=new AbortController(),reason=new Error('cancel group');let active=0,ran=0;
  q.on('active',()=>active++);
  const aborted=Array.from({length:5},()=>observe(q.add(()=>{ran++;return 1},{signal:c.signal})));
  const survivor=q.add(()=>{ran++;return 42},{priority:-1});c.abort(reason);await tick();const size=q.size;
  q.start();const value=await survivor;await q.onIdle();const results=await Promise.all(aborted);
  assert.equal(size,1);assert.equal(value,42);assert.equal(active,1);assert.equal(ran,1);assert.ok(results.every(x=>x.error===reason));
 },
 async preaborted(){
  const c=new AbortController(),reason=new Error('already aborted');c.abort(reason);
  const q=new PQueue({autoStart:false});let called=false;
  const p=observe(q.add(()=>{called=true},{signal:c.signal}));await tick();const size=q.size;const result=await later(p);
  q.start();await q.onIdle();await p;assert.equal(size,0);assert.equal(result.error,reason);assert.equal(called,false);
 },
 async priority_identity(){
  const q=new PQueue({autoStart:false,concurrency:1}),a=new AbortController(),b=new AbortController(),reason=new Error('cancel one');const order=[];
  const one=observe(q.add(()=>order.push('one'),{id:'one',signal:a.signal,priority:0}));
  const two=q.add(()=>order.push('two'),{id:'two',signal:b.signal,priority:0});
  const three=q.add(()=>order.push('three'),{id:'three',priority:3});q.setPriority('one',5);a.abort(reason);await tick();const size=q.size;
  q.start();await q.onIdle();await Promise.all([one,two,three]);assert.equal(size,2);assert.deepEqual(order,['three','two']);assert.equal((await one).error,reason);
 },
 async listener_cleanup(){
  const c=new AbortController(),q=new PQueue({concurrency:1});const before=getEventListeners(c.signal,'abort').length;
  await q.add(()=>42,{signal:c.signal});await q.onIdle();const after=getEventListeners(c.signal,'abort').length;
  assert.equal(after,before);
 },
 async running_abort(){
  const c=new AbortController(),q=new PQueue({concurrency:1}),reason=new Error('running');let start;
  const started=new Promise(r=>start=r);
  let release;const work=new Promise(r=>release=r);
  const p=observe(q.add(()=>{start();return work},{signal:c.signal}));await started;assert.equal(q.pending,1);c.abort(reason);
  const result=await later(p);release(1);await q.onIdle();assert.equal(result.error,reason);assert.equal(q.pending,0);
 },
 async normal_priority(){
  const q=new PQueue({autoStart:false,concurrency:1});const order=[];
  const a=q.add(()=>order.push('a'),{priority:0,id:'a'}),b=q.add(()=>order.push('b'),{priority:3,id:'b'}),c=q.add(()=>order.push('c'),{priority:3,id:'c'});
  q.setPriority('a',4);q.start();await Promise.all([a,b,c]);await q.onIdle();assert.deepEqual(order,['a','b','c']);assert.equal(q.size,0);
 },
 async legacy_custom_queue(){
  class Legacy { #data=[];get size(){return this.#data.length}enqueue(f,o){this.#data.push({f,o})}dequeue(){return this.#data.shift()?.f}filter(){return this.#data.map(x=>x.f)}setPriority(){} }
  const q=new PQueue({queueClass:Legacy,concurrency:1});assert.equal(await q.add(()=>123),123);await q.onIdle();assert.equal(q.pending,0);assert.equal(q.size,0);
 },
 async timeout_and_rejection(){
  const q=new PQueue({concurrency:1});assert.equal(await q.add(()=>sleep(40),{timeout:5}),undefined);
  await assert.rejects(q.add(()=>sleep(40),{timeout:5,throwOnTimeout:true}));
  const err=new Error('owned test');await assert.rejects(q.add(()=>{throw err}),e=>e===err);await q.onIdle();assert.equal(q.pending,0);
 }
};
const target=['paused_abort','no_interval_debt','preaborted','priority_identity','listener_cleanup'],preserve=['running_abort','normal_priority','legacy_custom_queue','timeout_and_rejection'];let out=[];
for(const [kind,names] of [['target',target],['preserve',preserve]])for(const name of names){
 try{await check[name]();out.push({kind,name,status:'passed'})}catch(e){out.push({kind,name,status:e?.code==='ERR_ASSERTION'?'assertion':'error',detail:String(e?.message).slice(0,200)})}
}
console.log('ARK_ORACLE '+JSON.stringify(out));process.exitCode=out.every(x=>x.status==='passed')?0:1;
