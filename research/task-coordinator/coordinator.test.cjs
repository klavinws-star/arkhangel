'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {Coordinator}=require('./coordinator.cjs');
function fixture(t,cap=2){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ark-coord-'));
  const file=path.join(dir,'state.db'), opened=[];
  const open=()=>{let c=new Coordinator(file,{maxActive:cap});opened.push(c);return c};
  t.after(()=>{for(const c of opened){try{c.close()}catch{}}fs.rmSync(dir,{recursive:true,force:true})});
  return {file,open};
}
const put=(c,id,...resources)=>c.enqueue({id,kind:'fixture',resources});
test('idempotent enqueue and conflict',t=>{
  let c=fixture(t).open();put(c,'a','x','y');assert.equal(put(c,'a','y','x').state,'queued');
  assert.throws(()=>put(c,'a','z'),/conflict/);assert.equal(c.history('a').length,1);
});
test('resource lock across connections and budget',t=>{
  let f=fixture(t),a=f.open(),b=f.open();put(a,'a','x');put(a,'b','x');put(a,'c','y');put(a,'d','z');
  let x=a.claim(),y=b.claim();assert.equal(x.id,'a');assert.equal(y.id,'c');assert.equal(b.claim(),null);
  a.finish(x.id,x.token,'succeeded','verified');assert.equal(b.claim().id,'b');
});
test('queued cancellation and cooperative cancellation hold lock',t=>{
  let c=fixture(t).open();put(c,'a','x');put(c,'b','x');put(c,'c','y');c.cancel('c');
  let a=c.claim();assert.equal(c.cancel('a').state,'cancel_requested');assert.equal(c.claim(),null);
  assert.throws(()=>c.finish('a','bad','cancelled','exit'),/stale/);
  c.finish('a',a.token,'cancelled','worker exited');assert.equal(c.claim().id,'b');assert.equal(c.get('c').state,'cancelled');
});
test('restart preserves unknown work and blocks conflicting claims',t=>{
  let f=fixture(t),a=f.open();put(a,'a','x');put(a,'b','x');let job=a.claim();a.close();
  let b=f.open();assert.equal(b.get('a').state,'running');assert.equal(b.claim(),null);
  b.markUncertain('a',job.token,'supervisor confirmed fixture exit');
  assert.equal(b.claim(),null);assert.throws(()=>b.finish('a',job.token,'succeeded','late'),/stale/);
  b.reconcile('a','failed','fixture output absent');assert.equal(b.claim().id,'b');
  assert.deepEqual(b.history('a').map(x=>x.state),['queued','running','uncertain','failed']);
});
test('validation and shared budget',t=>{
  let f=fixture(t),c=f.open();assert.throws(()=>put(c,'a',''),/invalid/);
  assert.throws(()=>new Coordinator(f.file,{maxActive:3}),/budget mismatch/);
  put(c,'a','x');let a=c.claim();assert.throws(()=>c.finish('a',a.token,'cancelled','no request'),/not requested/);
  assert.equal(c.get('a').state,'running');
});
test('actual child exit retains claimed resource',t=>{
  let f=fixture(t),c=f.open();put(c,'a','x');put(c,'b','x');
  const {spawnSync}=require('node:child_process');
  const child=spawnSync(process.execPath,['-e',"const {Coordinator}=require(process.argv[1]);const c=new Coordinator(process.argv[2]);c.claim();process.exit(17)",require.resolve('./coordinator.cjs'),f.file]);
  assert.equal(child.status,17);let a=c.get('a');assert.equal(a.state,'running');
  assert.equal(c.claim(),null);c.markUncertain('a',a.token,'child exited with 17; output unknown');
  assert.equal(c.claim(),null);c.reconcile('a','failed','fixture verified no work output');assert.equal(c.claim().id,'b');
});
test('simultaneous child claims cannot double-allocate a resource',async t=>{
  let f=fixture(t),c=f.open();put(c,'a','x');put(c,'b','x');
  const {spawn}=require('node:child_process');
  const claim=()=>new Promise((resolve,reject)=>{
    const child=spawn(process.execPath,['-e',"const {Coordinator}=require(process.argv[1]);const c=new Coordinator(process.argv[2]);process.stdout.write(c.claim()?.id||'none');c.close()",require.resolve('./coordinator.cjs'),f.file]);
    let out='',err='';child.stdout.on('data',d=>out+=d);child.stderr.on('data',d=>err+=d);
    child.once('error',reject);child.once('close',code=>code===0?resolve(out):reject(Error(err||String(code))));
  });
  assert.deepEqual((await Promise.all([claim(),claim()])).sort(),['a','none']);
  assert.equal(c.get('a').state,'running');assert.equal(c.get('b').state,'queued');
});
