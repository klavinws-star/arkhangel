'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process'),{createHash}=require('node:crypto');
const root=__dirname,repo=path.resolve(root,'../../..'),eng='D:/ArkhangelDevelopment/EngineeringLab/public-worktree',pin='ca8938f9b42a3d4b03927cb562a605cace3160f6',base='6815ec863c4aa165f15fcf7cb4bc25e283914f9e',prefix='research/design-intelligence/design-intelligence/',checks=[],sources=[];
const sha=b=>createHash('sha256').update(b).digest('hex'),git=(r,...a)=>execFileSync('git',['-C',r,...a],{maxBuffer:8*1024*1024});
function test(name,fn){try{fn();checks.push({name,pass:true});console.log('PASS '+name)}catch(e){checks.push({name,pass:false,error:String(e)});console.log('FAIL '+name+' '+e.message)}}
const temp=fs.mkdtempSync(path.join(path.dirname(repo),'host-fixture005-'));
let hash,files;
try{
for(const name of ['skill-bundle.cjs','skill-review.cjs']){const p='research/task-coordinator/'+name,b=git(eng,'show',pin+':'+p);const blob=git(eng,'rev-parse',pin+':'+p).toString().trim();assert.equal(createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),blob);fs.writeFileSync(path.join(temp,name),b);sources.push({name,blob,sha256:sha(b)})}
const {bundleHash,verifyBundle}=require(path.join(temp,'skill-bundle.cjs')), {reviewProfile,digest}=require(path.join(temp,'skill-review.cjs'));
const read=p=>git(repo,'show',':'+prefix+p),manifest=JSON.parse(read('manifest.json').toString('utf8')),members=['SKILL.md','manifest.json',...manifest.assets];files=new Map(members.map(p=>[p,read(p)]));hash=bundleHash(files);const fixture=()=>verifyBundle({files,approvedHash:hash,grants:[]});
test('old profile rejected by current schema',()=>{const m=git(repo,'show',base+':'+prefix+'manifest.json'),s=git(repo,'show',base+':'+prefix+'SKILL.md');assert.throws(()=>reviewProfile({manifest:m,skill:s,approvedHash:digest(m,s),grants:[]}),/invalid manifest/)});
test('exact staged inventory matches manifest',()=>{const tracked=git(repo,'ls-files','-z','--',prefix).toString().split('\0').filter(Boolean).map(p=>p.slice(prefix.length)).sort();assert.deepEqual(tracked,[...members].sort())});
test('candidate bundle read with no grants',()=>{const p=fixture();assert.equal(p.id,'ark.design-intelligence');assert.equal(p.version,'0.5.0');assert.deepEqual(p.allowed,[])});
test('declared advice is not a permission',()=>assert.throws(()=>fixture().requireCapability('design.advice'),/denied/));
test('all references readable and immutable',()=>{const p=fixture();for(const name of manifest.references){const b=p.read(name);assert.equal(sha(b),sha(files.get(name)));b[0]^=255;assert.equal(sha(p.read(name)),sha(files.get(name)))}});
test('wrong hash rejected',()=>assert.throws(()=>verifyBundle({files,approvedHash:'0'.repeat(64),grants:[]}),/not approved/));
test('tampered member rejected',()=>{const f=new Map(files);f.set('SKILL.md',Buffer.from('changed'));assert.throws(()=>verifyBundle({files:f,approvedHash:hash,grants:[]}),/not approved/)});
test('undeclared extra rejected even with matching hash',()=>{const f=new Map(files);f.set('extra.txt',Buffer.from('x'));assert.throws(()=>verifyBundle({files:f,approvedHash:bundleHash(f),grants:[]}),/inventory mismatch/)});
test('undeclared and external evidence path rejected',()=>assert.throws(()=>fixture().read('../cycle05/evidence/after-checks.json'),/undeclared member/));
}catch(e){checks.push({name:'setup',pass:false,error:String(e)});console.log('FAIL setup '+e.message)}
finally{fs.writeFileSync(path.join(root,'evidence/host-checks.json'),JSON.stringify({hostCommit:pin,base,fixtureOnly:true,approval:false,activation:false,sources,bundleHash:hash,inventory:files?[...files].map(([name,b])=>({name,bytes:b.length,sha256:sha(b)})):[],checks},null,2));console.log('RESULT '+checks.filter(c=>c.pass).length+'/'+checks.length);if(checks.some(c=>!c.pass))process.exitCode=1;fs.rmSync(temp,{recursive:true,force:true})}
