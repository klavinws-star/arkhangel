'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict'),{spawnSync}=require('node:child_process');
const {engine,createWorkspace}=require('./engine.cjs'),{seed}=require('./server.cjs');
const roots=[],passed=[];const root=()=>{const r=createWorkspace(os.tmpdir());roots.push(r);return r};const check=(n,v)=>{assert.ok(v,n);passed.push(n);console.log('PASS '+n)};
if(process.argv[2]==='--child'){const r=process.argv[3];let c=0;const app=engine(r,{beforeCopy:()=>{if(++c===2)process.exit(77)}});const p=app.preview(['brief.txt','budget.csv']);app.execute(p.id);process.exit(99)}
const r=root();const a=engine(r);seed(a);
const child=spawnSync(process.execPath,[__filename,'--child',r],{timeout:10000});check('actual child exits during second copy',child.status===77);
const b=engine(r);const s=b.state();check('restart sees unpublished partial batch',s.pending.length===1&&s.active.length===0);const old=s.pending[0].id;
check('first copy retained and second absent',fs.existsSync(path.join(r,'pending',old,'documents','brief.txt'))&&!fs.existsSync(path.join(r,'pending',old,'documents','budget.csv')));
const retry=b.retry(old);b.execute(retry.id);check('retry after actual process exit',b.state().active.length===1&&b.state().pending.length===1);
const target=root();fs.writeFileSync(path.join(target,'inbox','external.txt'),'protected fixture');
fs.symlinkSync(path.join(target,'inbox'),path.join(r,'inbox','junction'),'junction');
check('junction entry blocked',b.state().files.find(f=>f.name==='junction')?.blocked===true);
assert.throws(()=>b.preview(['junction']),{code:'SCOPE'});check('junction cannot be planned',true);
fs.linkSync(path.join(target,'inbox','external.txt'),path.join(r,'inbox','linked.txt'));check('hard link blocked',b.state().files.find(f=>f.name==='linked.txt')?.blocked===true);
assert.throws(()=>b.preview(['linked.txt']),{code:'SCOPE'});check('hard link cannot be planned',true);
check('external fixture unchanged',fs.readFileSync(path.join(target,'inbox','external.txt'),'utf8')==='protected fixture');
fs.writeFileSync(path.resolve(__dirname,'../../cycle02/evidence/crash-tests.json'),JSON.stringify({passed,method:'child process exited at injected checkpoint after first actual disk copy; not simulated OS crash or power failure',node:process.version},null,2)+'\n');
for(const p of roots)console.log('Fixture retained: '+p);