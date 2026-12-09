'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const {bundleHash,verifyBundle,dispatcher}=require('./skill-bundle.cjs');
const {LearningRegistry}=require('./learning-registry.cjs');
const m=()=>new Map([['manifest.json',Buffer.from(JSON.stringify({id:'ark.paint',version:'1.0.0',capabilities:['stroke','fill','read_pixel'],assets:['adapter.cjs','refs/tips.txt']}))],['SKILL.md',Buffer.from('# skill')],['adapter.cjs',Buffer.from('fixture only')],['refs/tips.txt',Buffer.from('tips')]]);
test('all bytes pinned and copied; order independent',()=>{
 const f=m(),h=bundleHash(f),p=verifyBundle({files:f,approvedHash:h,grants:['stroke']});
 a.equal(h,bundleHash(new Map([...f].reverse())));f.get('adapter.cjs')[0]=0;
 a.equal(p.read('adapter.cjs').toString(),'fixture only');a.throws(()=>verifyBundle({files:f,approvedHash:h,grants:[]}),/not approved/);
 const copy=p.read('adapter.cjs');copy[0]=0;a.equal(p.read('adapter.cjs').toString(),'fixture only');
});
test('reject undeclared extras and path aliases',()=>{
 const f=m();f.set('extra.js',Buffer.from('x'));a.throws(()=>verifyBundle({files:f,approvedHash:bundleHash(f),grants:[]}),/inventory/);
 const x=m();x.set('ADAPTER.cjs',Buffer.from('x'));a.throws(()=>bundleHash(x),/invalid bundle member/);
 const y=m();y.set('../evil',Buffer.from('x'));a.throws(()=>bundleHash(y),/invalid bundle member/);
});
test('strict action schema and grants',async()=>{
 const f=m(),p=verifyBundle({files:f,approvedHash:bundleHash(f),grants:['stroke']});let calls=0;
 const d=dispatcher(p,{stroke:pts=>{calls++;return pts.length},fill:()=>calls++});
 a.equal(await d({type:'stroke',points:[[0,0],[1,1]]}),2);
 await a.rejects(d({type:'fill',point:[.5,.5]}),/denied/);
 await a.rejects(d({type:'stroke',points:[[0,0],[2,1]]}),/invalid/);
 await a.rejects(d({type:'stroke',points:[[0,0],[1,1]],extra:true}),/invalid/);
 await a.rejects(d({type:'constructor'}),/unknown/);a.equal(calls,1);
});
test('Learning review, stale generation and rollback',t=>{
 const r=new LearningRegistry(':memory:');t.after(()=>r.close());const h='a'.repeat(64),j='b'.repeat(64),k='c'.repeat(64),e='d'.repeat(64);
 r.propose('ark.paint','1.0.0',h);r.propose('ark.paint','1.1.0',j);r.propose('ark.paint','1.2.0',k);
 a.throws(()=>r.activate('ark.paint',h,0,'initial'),/review required/);
 r.review('ark.paint',h,'approved',e);r.review('ark.paint',j,'approved',e);r.review('ark.paint',k,'rejected',e);
 a.throws(()=>r.review('ark.paint',k,'approved',e),/reviewed/);
 a.equal(r.activate('ark.paint',h,0,'initial').generation,1);
 a.throws(()=>r.activate('ark.paint',j,0,'update'),/stale/);
 a.equal(r.activate('ark.paint',j,1,'update').hash,j);
 a.throws(()=>r.activate('ark.paint',k,2,'update'),/review required/);
 a.equal(r.activate('ark.paint',h,2,'rollback').generation,3);
 a.equal(r.db.prepare('SELECT count(*) n FROM promotions').get().n,3);
});

test('Learning state survives restart and fences a stale connection',t=>{
 const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ark-learning-'));const f=path.join(dir,'state.db');
 let r=new LearningRegistry(f),s;
 t.after(()=>{try{r.close()}catch{}try{s?.close()}catch{}fs.rmSync(dir,{recursive:true,force:true})});
 const h='a'.repeat(64),j='b'.repeat(64),e='d'.repeat(64);
 r.propose('ark.paint','1.0.0',h);r.review('ark.paint',h,'approved',e);r.activate('ark.paint',h,0,'initial');r.close();
 r=new LearningRegistry(f);s=new LearningRegistry(f);a.equal(r.current('ark.paint').hash,h);
 s.propose('ark.paint','1.1.0',j);s.review('ark.paint',j,'approved',e);s.activate('ark.paint',j,1,'update');
 a.throws(()=>r.activate('ark.paint',h,1,'stale rollback'),/stale/);
 a.equal(r.activate('ark.paint',h,2,'reviewed rollback').generation,3);
});
