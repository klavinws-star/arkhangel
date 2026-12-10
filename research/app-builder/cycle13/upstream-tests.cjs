'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict'),{createHash}=require('node:crypto'),{spawnSync}=require('node:child_process');
const here=__dirname,stage=process.argv[2],go=process.argv[3],cache=process.argv[4],sha=b=>createHash('sha256').update(b).digest('hex'),blob=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
assert.ok(path.isAbsolute(stage)&&path.basename(stage)==='cycle13-runtime'&&!fs.existsSync(stage)&&path.isAbsolute(go)&&path.isAbsolute(cache));
const pins=JSON.parse(fs.readFileSync(path.join(here,'upstream-pins.json'))),runs=[];
fs.mkdirSync(stage);
for(const [folder,repo] of [['time','golang/time'],['btree','google/btree']]){
 assert.ok(os.freemem()>=2048*1024*1024,'memory gate');
 const dir=path.join(stage,folder);fs.mkdirSync(dir);
 const manifest=pins.filter(p=>p.repo===repo);
 for(const p of manifest){
  const b=fs.readFileSync(path.join(here,'..',p.dst));assert.equal(b.length,p.size);assert.equal(blob(b),p.blob);
  const target=path.join(dir,p.path);assert.ok(path.resolve(target).startsWith(dir+path.sep));fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,b,{flag:'wx'});
 }
 const env={...process.env,GOTOOLCHAIN:'local',GOPROXY:'off',GOSUMDB:'off',GOWORK:'off',GOFLAGS:'-mod=readonly',GOMAXPROCS:'2',CGO_ENABLED:'0',GOCACHE:cache};
 delete env.TEST_PANIC_DOCHAN;delete env.TEST_GOEXIT_DOCHAN;
 const start=performance.now();
 const r=spawnSync(go,['test','-json','-count=1','-p=2','-timeout=90s','./...'],{cwd:dir,env,encoding:'buffer',timeout:150000,maxBuffer:8*1024*1024,windowsHide:true});
 const raw=r.stdout||Buffer.alloc(0),stderr=r.stderr||Buffer.alloc(0);fs.writeFileSync(path.join(stage,folder+'.jsonl'),raw);fs.writeFileSync(path.join(stage,folder+'.stderr.txt'),stderr);
 const rows=raw.toString('utf8').split(/\r?\n/).filter(Boolean).map(l=>JSON.parse(l)),finished=rows.filter(x=>['pass','fail','skip'].includes(x.Action)&&x.Test),packages=rows.filter(x=>['pass','fail','skip'].includes(x.Action)&&!x.Test);
 const names=finished.map(x=>[x.Package,x.Test,x.Action]).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b),'en'));
 const drift=manifest.filter(p=>!fs.existsSync(path.join(dir,p.path))||blob(fs.readFileSync(path.join(dir,p.path)))!==p.blob).map(p=>p.path);
 const result={repo,ref:manifest[0].ref,exit:r.status,signal:r.signal,error:r.error?.code||null,elapsedMs:Math.round(performance.now()-start),passed:finished.filter(x=>x.Action==='pass').length,failed:finished.filter(x=>x.Action==='fail').length,skipped:finished.filter(x=>x.Action==='skip').length,skippedNames:names.filter(x=>x[2]==='skip'),packages:packages.map(x=>({name:x.Package,status:x.Action})),identitySha256:sha(JSON.stringify(names)),rawSha256:sha(raw),stderrSha256:sha(stderr),sourceDrift:drift};
 runs.push(result);fs.writeFileSync(path.join(here,'evidence/upstream-tests.json'),JSON.stringify({runs,scope:'Original pinned Go sources in disposable owned copies; no network module resolution, cgo disabled. Counts include subtests; not a new patch or model benchmark.'},null,2)+'\n');console.log(JSON.stringify(result));
}
