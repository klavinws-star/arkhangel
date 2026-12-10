'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict'),{createHash}=require('node:crypto');
const host=process.env.ARKHANGEL_COORDINATOR_SOURCE;if(!host)throw Error('Set ARKHANGEL_COORDINATOR_SOURCE to reviewed pinned module directory');
const expected={'skill-bundle.cjs':'7d4e659dbbf6264e1f9cb494e30de700ac40edf9b7c8aa3f058edd2c6fff50e6','skill-review.cjs':'11051ff1679db6e8500da2bfcf1a22d799f8ca0b766cebbb480a20773f94afa4','learning-registry.cjs':'32e54047fc4419a318004ffc20f487760f5cd1f298f13701b88b1b5ee54fbc0e'};
const hash=b=>createHash('sha256').update(b).digest('hex');
for(const [n,h] of Object.entries(expected))assert.equal(hash(fs.readFileSync(path.join(host,n))),h,n);
const {bundleHash,verifyBundle}=require(path.join(host,'skill-bundle.cjs')),{LearningRegistry}=require(path.join(host,'learning-registry.cjs'));
const root=path.resolve(__dirname,'../app-builder');
function walk(dir){return fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>{const p=path.join(dir,e.name);if(e.isSymbolicLink())throw Error('Unexpected link');return e.isDirectory()?walk(p):[path.relative(root,p).replace(/\\/g,'/')]})}
const members=walk(root).sort();
const manifest={id:'app-builder',name:'app-builder',version:'0.2.0',status:'research-candidate',approved:false,capabilities:['app-design','workspace-code','owned-app-test','visual-review','file-preview','file-commit','file-recovery'],assets:members.filter(n=>!['SKILL.md','manifest.json'].includes(n)),permissions:'host-resolved; no grants inferred'};
if(process.argv.includes('--write-manifest'))fs.writeFileSync(path.join(root,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
const files=new Map(members.map(n=>[n,fs.readFileSync(path.join(root,n))])),candidateHash=bundleHash(files),passed=[];
const check=(n,v)=>{assert.ok(v,n);passed.push(n);console.log('PASS '+n)};
const profile=verifyBundle({files,approvedHash:candidateHash,grants:['app-design','file-preview']});
check('exact candidate bundle verified under synthetic pin',profile.id==='app-builder'&&profile.version==='0.2.0');
check('allowed grants intersect',profile.allowed.length===2&&profile.requireCapability('file-preview'));
assert.throws(()=>profile.requireCapability('file-commit'),/denied/);check('file commit not granted by manifest',true);
assert.throws(()=>verifyBundle({files,approvedHash:'0'.repeat(64),grants:[]}),/not approved/);check('untrusted pin rejected',true);
const changed=new Map(files);changed.set('SKILL.md',Buffer.from('tampered'));assert.throws(()=>verifyBundle({files:changed,approvedHash:candidateHash,grants:[]}),/not approved/);check('tamper rejected',true);
const extra=new Map(files);extra.set('unlisted.md',Buffer.from('extra'));assert.throws(()=>verifyBundle({files:extra,approvedHash:bundleHash(extra),grants:[]}),/inventory mismatch/);check('undeclared file rejected even with matching pin',true);
const b=profile.read('SKILL.md');b.fill(0);check('read snapshot immutable',hash(profile.read('SKILL.md'))===hash(files.get('SKILL.md')));
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'appbuilder-registry-')),db=new LearningRegistry(path.join(temp,'test.sqlite'));
try{db.propose('app-builder','0.2.0',candidateHash);assert.throws(()=>db.activate('app-builder',candidateHash,0,'not authorized'),/review required/);check('actual candidate remains inactive and unreviewed',db.current('app-builder')===null);
const id='app-builder-test-fixture',h1='1'.repeat(64),h2='2'.repeat(64),ev='3'.repeat(64);db.propose(id,'1.0.0',h1);db.review(id,h1,'approved',ev);db.activate(id,h1,0,'synthetic test only');db.propose(id,'2.0.0',h2);db.review(id,h2,'approved',ev);db.activate(id,h2,1,'synthetic test only');assert.throws(()=>db.activate(id,h1,1,'stale rollback'),/stale generation/);check('stale rollback rejected',true);db.activate(id,h1,2,'synthetic rollback test');check('rollback to prior approved fixture',db.current(id).hash===h1&&db.current(id).generation===3);
}finally{db.close()}
fs.writeFileSync(path.join(__dirname,'evidence','bundle-tests.json'),JSON.stringify({passed,hostRevision:'00fcdd5e6d0d81819666d0e1e83c10f5d6fa058a',moduleHashes:expected,candidateHash,memberCount:files.size,approval:'none; verifier used synthetic lab pin; registry isolated'},null,2)+'\n');
console.log('CANDIDATE '+candidateHash+' MEMBERS '+files.size);
