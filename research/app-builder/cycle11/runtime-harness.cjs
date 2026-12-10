'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{spawnSync}=require('node:child_process'),{createHash}=require('node:crypto'),M=require('./structural-index.cjs');
const here=__dirname,sha=b=>createHash('sha256').update(b).digest('hex');
function setup(runtime,deps){
 assert.ok(path.isAbsolute(runtime)&&path.isAbsolute(deps));
 const ts=require(path.join(deps,'node_modules/typescript'));assert.equal(ts.version,'5.9.3');
 const pins=JSON.parse(fs.readFileSync(path.join(here,'upstream-pins.json'))).filter(p=>p.repo==='sindresorhus/p-queue'&&p.path.endsWith('.ts'));
 const files=M.read(path.join(here,'upstream/p-queue'),pins);
 const lock=fs.readFileSync(path.join(runtime,'package-lock.json')),pkg=JSON.parse(lock);
 assert.ok(pkg.lockfileVersion>=2&&Object.entries(pkg.packages).every(([k,v])=>!k||v.integrity&&typeof v.resolved==='string'&&new URL(v.resolved).hostname==='registry.npmjs.org'),'dependency lock');
 return {runtime,deps,ts,files,lockSha256:sha(lock),dependencyCount:Object.keys(pkg.packages).length-1};
}
function run(env,name,outputs=[],upstream=false){
 const {runtime,deps,ts,files}=env;assert.ok(/^[A-Za-z0-9_-]+$/.test(name));const dir=path.join(runtime,'case-'+name);assert.ok(!fs.existsSync(dir));fs.mkdirSync(dir);
 try{
  const changed=new Map(outputs.map(x=>[x.path,x.bytes]));for(const f of files){const b=changed.get(f.path)||Buffer.from(f.text,'utf8');const dest=path.join(dir,f.path);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,b);const source=b.toString('utf8');const r=ts.transpileModule(source,{fileName:f.path,compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ES2022,isolatedModules:true},reportDiagnostics:true});assert.ok(!r.diagnostics?.some(d=>d.category===ts.DiagnosticCategory.Error),'transpile diagnostics '+f.path);fs.writeFileSync(dest.replace(/\.ts$/,'.js'),r.outputText)}
  fs.copyFileSync(path.join(here,'repair-oracle.mjs'),path.join(dir,'oracle.mjs'));
  const check=spawnSync(process.execPath,[path.join(deps,'node_modules/typescript/lib/tsc.js'),'--noEmit','--strict','--target','ES2022','--module','NodeNext','--moduleResolution','NodeNext','--skipLibCheck','--types','node',...files.filter(f=>f.path.startsWith('source/')).map(f=>f.path)],{cwd:dir,encoding:'utf8',timeout:30000,maxBuffer:1048576,windowsHide:true});assert.ok(!check.error&&!check.signal);const diagnostics=(check.stdout||'')+(check.stderr||'');const typecheck={exit:check.status,diagnostics:diagnostics.replaceAll(dir,'<case>').replaceAll(runtime,'<runtime>'),sha256:sha(diagnostics)};
  const oracle=spawnSync(process.execPath,['oracle.mjs'],{cwd:dir,encoding:'utf8',timeout:15000,maxBuffer:1048576,windowsHide:true});assert.ok(!oracle.error&&!oracle.signal);const line=(oracle.stdout||'').split(/\r?\n/).find(x=>x.startsWith('ARK_ORACLE '));assert.ok(line,'oracle output missing');const tests=JSON.parse(line.slice(11));assert.equal(tests.length,9);assert.equal(new Set(tests.map(t=>t.name)).size,9);assert.equal(oracle.status,tests.every(t=>t.status==='passed')?0:1);
  let av=null;
  if(upstream){
   const r=spawnSync(process.execPath,[path.join(runtime,'node_modules/ava/entrypoints/cli.mjs'),'--serial','--tap','test/test.js'],{cwd:dir,encoding:'utf8',timeout:120000,maxBuffer:1048576,windowsHide:true});
   const tap=r.stdout||'',errors=r.stderr||'';fs.writeFileSync(path.join(runtime,'ava-'+name+'.tap'),tap);fs.writeFileSync(path.join(runtime,'ava-'+name+'.stderr.txt'),errors);
   const statuses=tap.split(/\r?\n/).filter(l=>/^(?:not )?ok \d+/.test(l)).map(l=>({ok:l.startsWith('ok '),name:l.replace(/^(?:not )?ok \d+(?: -)? /,'')}));
   av={exit:r.status,signal:r.signal,error:r.error?.code||null,passed:statuses.filter(x=>x.ok).length,failed:statuses.filter(x=>!x.ok).length,namesSha256:sha(JSON.stringify(statuses.map(x=>x.name).sort())),stdoutSha256:sha(tap),stderrSha256:sha(errors)};
   if(!statuses.length)av.note='No TAP cases observed; not success';
  }
  return {typecheck,oracle:{exit:oracle.status,tests,stdoutSha256:sha(oracle.stdout),stderrSha256:sha(oracle.stderr)},upstream:av};
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
}
module.exports={setup,run};
if(require.main===module){
 const env=setup(process.argv[2],process.argv[3]),result=run(env,'baseline',[],true);fs.writeFileSync(path.join(here,'evidence/runtime-baseline.json'),JSON.stringify({lockSha256:env.lockSha256,dependencyCount:env.dependencyCount,...result},null,2)+'\n');console.log(JSON.stringify(result));
}
