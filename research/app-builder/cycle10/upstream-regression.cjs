'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict'),{spawnSync}=require('node:child_process'),{createHash}=require('node:crypto'),{planEdits}=require('../app-builder/scripts/edit-plan.cjs');
const here=__dirname,py=process.argv[2],deps=process.argv[3],stage=process.argv[4],sha=b=>createHash('sha256').update(b).digest('hex');
assert.ok([py,deps,stage].every(path.isAbsolute));
const observations=fs.readFileSync(path.join(here,'evidence/benchmark-observed.json')),o=JSON.parse(observations),execution=fs.readFileSync(path.join(here,'evidence/benchmark-executed.json')),x=JSON.parse(execution);assert.equal(x.observationSha256,sha(observations));assert.ok(x.complete&&o.complete);
const pins=JSON.parse(fs.readFileSync(path.join(here,'upstream-pins.json'))).filter(p=>p.repo==='pypa/packaging'&&(p.path.startsWith('src/packaging/')||['tests/test_markers.py','tests/test_requirements.py'].includes(p.path)));
const files=new Map();for(const p of pins){const b=fs.readFileSync(path.join(here,p.dst.replace(/^cycle10\//,'')));assert.equal(b.length,p.size);assert.equal(createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),p.blob);files.set(p.path.replace(/^src\//,''),b)}
function run(proposed=[]){
 assert.ok(os.freemem()/1048576>=1536,'memory gate');
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ark-upstream10-'));
 try{
  for(const [p,b] of files){const f=path.join(dir,p);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,b)}
  for(const p of proposed)fs.writeFileSync(path.join(dir,'packaging',p.path),p.bytes);
  const r=spawnSync(py,['-I','-B',path.join(here,'upstream-pytest.py'),dir,deps],{cwd:dir,env:{...process.env,PYTEST_DISABLE_PLUGIN_AUTOLOAD:'1'},encoding:'utf8',timeout:45000,maxBuffer:1048576,windowsHide:true});
  if(r.error||r.signal)throw Error('pytest infrastructure failure');const line=(r.stdout||'').split(/\r?\n/).find(l=>l.startsWith('ARK_UPSTREAM_RESULT '));
  if(!line){fs.writeFileSync(path.join(stage,'pytest-infrastructure.txt'),(r.stdout||'')+'\n'+(r.stderr||''));throw Error('pytest report missing; raw failure retained in staging')}
  const p=JSON.parse(line.slice('ARK_UPSTREAM_RESULT '.length));assert.equal(p.exit,r.status);return p;
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
}
const baseline=run(),rows=[];assert.equal(baseline.exit,0);assert.equal(baseline.counts.failed+baseline.counts.error,0);console.log('UPSTREAM BASELINE '+JSON.stringify(baseline.counts));
for(const r of o.runs){
 const grade=x.rows.find(g=>g.index===r.index);assert.ok(grade.passed);assert.equal(grade.rawHash,r.rawHash);
 const base=new Map(grade.outputs.map(p=>[p.path,files.get('packaging/'+p.path)]));
 const edits=JSON.parse(r.answerText).edits.map(e=>({...e,beforeSha256:sha(base.get(e.path))}));
 const p=planEdits(base,edits);assert.deepEqual(p.map(({bytes,...p})=>p),grade.outputs);
 const result=run(p),preserved=result.exit===0&&result.identitiesSha256===baseline.identitiesSha256&&JSON.stringify(result.counts)===JSON.stringify(baseline.counts);rows.push({index:r.index,task:r.taskId,variant:r.variant,preserved,result});console.log('UPSTREAM '+r.index+' '+preserved+' '+JSON.stringify(result.counts));
}
fs.writeFileSync(path.join(here,'evidence/upstream-regression.json'),JSON.stringify({baseline,rows,observationSha256:sha(observations),executionSha256:sha(execution),sourceTestFiles:pins.filter(p=>p.path.startsWith('tests/')).map(p=>({path:p.path,blob:p.blob})),notice:'Post-hoc original upstream preservation suite, not a change to the frozen oracle. Actual pytest 8.3.5, exact original test_markers.py and test_requirements.py. No whole repository or full dependency audit.'},null,2)+'\n');

