'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process'),{createHash}=require('node:crypto');
const root=__dirname,repo=path.resolve(root,'../../..'),eng='D:/ArkhangelDevelopment/EngineeringLab/public-worktree',pin='936b0dc423ca297c7bd6042fc8509497fe5443fc',base='a725a1bee19aa456b905a366b8f0540ab9a50f1d',prefix='research/design-intelligence/design-intelligence/',checks=[],sources=[];
const sha=b=>createHash('sha256').update(b).digest('hex'),git=(r,...a)=>execFileSync('git',['-C',r,...a],{maxBuffer:8*1024*1024});
function test(name,fn){try{fn();checks.push({name,pass:true});console.log('PASS '+name)}catch(e){checks.push({name,pass:false,error:String(e)});console.log('FAIL '+name+' '+e.message)}}
const temp=fs.mkdtempSync(path.join(path.dirname(repo),'host-fixture008-'));
let hash,files;
try{
for(const name of ['skill-bundle.cjs','skill-review.cjs']){const p='research/task-coordinator/'+name,b=git(eng,'show',pin+':'+p);const blob=git(eng,'rev-parse',pin+':'+p).toString().trim();assert.equal(createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),blob);fs.writeFileSync(path.join(temp,name),b);sources.push({name,blob,sha256:sha(b)})}
const {bundleHash,verifyBundle}=require(path.join(temp,'skill-bundle.cjs')), {reviewProfile,digest}=require(path.join(temp,'skill-review.cjs'));
const read=p=>git(repo,'show',':'+prefix+p),manifest=JSON.parse(read('manifest.json').toString('utf8')),members=['SKILL.md','manifest.json',...manifest.assets];files=new Map(members.map(p=>[p,read(p)]));hash=bundleHash(files);const fixture=()=>verifyBundle({files,approvedHash:hash,grants:[]});
test('previous exact bundle remains valid',()=>{const readOld=n=>git(repo,'show',base+':'+prefix+n),m=JSON.parse(readOld('manifest.json').toString('utf8')),f=new Map(['manifest.json','SKILL.md',...m.assets].map(n=>[n,readOld(n)]));const h=bundleHash(f);assert.equal(h,'f1e880ec091094895442130318e5c7d63557dd6d04f86e5a7aad924d7d10772b');assert.equal(verifyBundle({files:f,approvedHash:h,grants:[]}).version,'0.7.0')});
test('canonical registry exact staged source and bundle member',()=>{const p=fixture(),b=p.read('references/canonical-registry.json');assert.deepEqual(b,git(repo,'show',':research/design-intelligence/cycle06/registry.json'));assert.equal(JSON.parse(b).version,2)});
test('standalone checker declared and readable',()=>{const p=fixture();assert.ok(manifest.assets.includes('references/identity-audit.py'));assert.ok(p.read('references/identity-audit.py').toString('utf8').includes('def evaluate('))});
test('exact vendored files match provenance',()=>{for(const dir of ['upstream/pixelmatch','upstream/anthropic-frontend-design']){const inv=JSON.parse(read(dir+'/PROVENANCE.json'));for(const x of inv.files){const b=read(dir+'/'+x.local);assert.equal(sha(b),x.sha256);assert.equal(createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),x.blob)}}});
test('new modules declared',()=>{for(const n of ['visual-diff.mjs','token-gate.mjs','source-audit.py'])assert.ok(manifest.assets.includes('references/'+n))});
test('exact staged inventory matches manifest',()=>{const tracked=git(repo,'ls-files','-z','--',prefix).toString().split('\0').filter(Boolean).map(p=>p.slice(prefix.length)).sort();assert.deepEqual(tracked,[...members].sort())});
test('candidate bundle read with no grants',()=>{const p=fixture();assert.equal(p.id,'ark.design-intelligence');assert.equal(p.version,'0.8.0');assert.deepEqual(p.allowed,[])});
test('declared advice is not a permission',()=>assert.throws(()=>fixture().requireCapability('design.advice'),/denied/));
test('all references readable and immutable',()=>{const p=fixture();for(const name of manifest.references){const b=p.read(name);assert.equal(sha(b),sha(files.get(name)));b[0]^=255;assert.equal(sha(p.read(name)),sha(files.get(name)))}});
test('wrong hash rejected',()=>assert.throws(()=>verifyBundle({files,approvedHash:'0'.repeat(64),grants:[]}),/not approved/));
test('tampered member rejected',()=>{const f=new Map(files);f.set('SKILL.md',Buffer.from('changed'));assert.throws(()=>verifyBundle({files:f,approvedHash:hash,grants:[]}),/not approved/)});
test('undeclared extra rejected even with matching hash',()=>{const f=new Map(files);f.set('extra.txt',Buffer.from('x'));assert.throws(()=>verifyBundle({files:f,approvedHash:bundleHash(f),grants:[]}),/inventory mismatch/)});
test('undeclared and external evidence path rejected',()=>assert.throws(()=>fixture().read('../cycle07/evidence/model-checks.json'),/undeclared member/));
}catch(e){checks.push({name:'setup',pass:false,error:String(e)});console.log('FAIL setup '+e.message)}
finally{fs.writeFileSync(path.join(root,'evidence/host-checks.json'),JSON.stringify({hostCommit:pin,base,fixtureOnly:true,approval:false,activation:false,sources,bundleHash:hash,inventory:files?[...files].map(([name,b])=>({name,bytes:b.length,sha256:sha(b)})):[],checks},null,2));console.log('RESULT '+checks.filter(c=>c.pass).length+'/'+checks.length);if(checks.some(c=>!c.pass))process.exitCode=1;fs.rmSync(temp,{recursive:true,force:true})}
