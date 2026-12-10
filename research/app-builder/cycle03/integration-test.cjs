'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict'),{createHash}=require('node:crypto'),{spawnSync}=require('node:child_process');
const host=process.env.ARKHANGEL_COORDINATOR_SOURCE;if(!host)throw Error('Set reviewed host module directory');
const expected={'skill-bundle.cjs':'7d4e659dbbf6264e1f9cb494e30de700ac40edf9b7c8aa3f058edd2c6fff50e6','skill-review.cjs':'11051ff1679db6e8500da2bfcf1a22d799f8ca0b766cebbb480a20773f94afa4','learning-registry.cjs':'32e54047fc4419a318004ffc20f487760f5cd1f298f13701b88b1b5ee54fbc0e','owner-lease.cjs':'af1e65194966445a1f4b4b9f8cf3df72c30d9c7e6f0e7f28e8002e2aa9ac5ed0','dispatch-contract.cjs':'daf68df4349fd0688d5d63bba4425584540619c3c4064554343ff2df1d4a6561'};
const hash=b=>createHash('sha256').update(b).digest('hex');for(const [n,h] of Object.entries(expected))assert.equal(hash(fs.readFileSync(path.join(host,n))),h,n);
const {bundleHash,verifyBundle}=require(path.join(host,'skill-bundle.cjs')),{LearningRegistry}=require(path.join(host,'learning-registry.cjs')),{acquireOwner}=require(path.join(host,'owner-lease.cjs')),{dispatchFor}=require(path.join(host,'dispatch-contract.cjs'));
if(process.argv[2]==='--lease-child'){acquireOwner(process.argv[3]);process.exit(77)}
const root=path.resolve(__dirname,'../app-builder');
function walk(dir){return fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>{const p=path.join(dir,e.name);if(e.isSymbolicLink())throw Error('Unexpected link');return e.isDirectory()?walk(p):[path.relative(root,p).replace(/\\/g,'/')]})}
const members=walk(root).sort(),manifest={id:'app-builder',name:'app-builder',version:'0.3.0',status:'research-candidate',approved:false,capabilities:['app-design','workspace-code','owned-app-test','visual-review','file-preview','file-commit','file-recovery','db-read','db-preview','db-commit','db-reconcile'],assets:members.filter(n=>!['SKILL.md','manifest.json'].includes(n)),permissions:'host-resolved; no grants inferred'};
if(process.argv.includes('--write-manifest'))fs.writeFileSync(path.join(root,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
const files=new Map(members.map(n=>[n,fs.readFileSync(path.join(root,n))])),candidateHash=bundleHash(files),passed=[];
const check=(n,v)=>{assert.ok(v,n);passed.push(n);console.log('PASS '+n)};
const profile=verifyBundle({files,approvedHash:candidateHash,grants:['db-read','db-preview']});
check('candidate exact bundle under lab pin',profile.id==='app-builder'&&profile.version==='0.3.0');
check('read and preview allowed',profile.requireCapability('db-read')&&profile.requireCapability('db-preview'));
assert.throws(()=>profile.requireCapability('db-commit'),/denied/);check('commit denied without host grant',true);
assert.throws(()=>profile.requireCapability('db-reconcile'),/denied/);check('reconcile denied without host grant',true);
const changed=new Map(files);changed.set('SKILL.md',Buffer.from('tampered'));assert.throws(()=>verifyBundle({files:changed,approvedHash:candidateHash,grants:[]}),/not approved/);check('modified bundle rejected',true);
assert.throws(()=>dispatchFor({id:'lab',token:'test'},'database-app'),/invalid dispatch/);check('unsupported database backend rejected',true);
const temp=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'appbuilder-cycle03-'))),file=path.join(temp,'owner.db');
const release=acquireOwner(file);try{assert.throws(()=>acquireOwner(file),/lease unavailable/);check('actual coordinator owner lease blocks duplicate',true)}finally{release()}
const child=spawnSync(process.execPath,[__filename,'--lease-child',file],{timeout:10000});check('actual child owner exits',child.status===77);const reacquire=acquireOwner(file);reacquire();check('owner lease available after child death',true);
const db=new LearningRegistry(path.join(temp,'registry.sqlite'));try{db.propose('app-builder','0.3.0',candidateHash);assert.throws(()=>db.activate('app-builder',candidateHash,0,'not approved'),/review required/);check('candidate cannot activate without review',db.current('app-builder')===null)}finally{db.close()}
fs.writeFileSync(path.join(__dirname,'evidence','bundle-tests.json'),JSON.stringify({passed,hostRevision:'4642c98692e9381b71f9e44cd7af20f3e13546bb',moduleHashes:expected,candidateHash,memberCount:files.size,approval:'none; verifier synthetic lab pin; isolated registry'},null,2)+'\n');console.log('CANDIDATE '+candidateHash+' MEMBERS '+files.size);
