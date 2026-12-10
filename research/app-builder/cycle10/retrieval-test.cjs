'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict'),{spawnSync}=require('node:child_process'),{createHash}=require('node:crypto'),{buildPacket}=require('../app-builder/scripts/context-packet.cjs');
const here=__dirname,src=path.join(here,'upstream/packaging'),plan=JSON.parse(fs.readFileSync(path.join(here,'retrieval-plan.json'))),pins=JSON.parse(fs.readFileSync(path.join(here,'retrieval-pins.json'))).filter(p=>p.repo==='pypa/packaging'&&p.path.endsWith('.py')),py=process.argv[2];assert.ok(path.isAbsolute(py));
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'ark-ast10-')),sha=b=>createHash('sha256').update(b).digest('hex');
function run(exe,args,input){const r=spawnSync(exe,args,{cwd:tmp,input,encoding:'utf8',timeout:20000,maxBuffer:1048576,windowsHide:true});if(r.status!==0)throw Error(exe+' '+r.stderr);return r.stdout}
function git(...args){return run('git',args)}
try{
 for(const p of pins){const f=path.join(tmp,p.path);fs.mkdirSync(path.dirname(f),{recursive:true});fs.copyFileSync(path.join(src,p.path),f)}
 git('init','--template=','-q');git('config','core.autocrlf','false');git('add','--','.');git('-c','user.name=Lab Fixture','-c','user.email=fixture@example.invalid','-c','commit.gpgsign=false','-c','core.hooksPath=/dev/null','commit','-qm','Exact public subset');const commit=git('rev-parse','HEAD').trim();
 const paths=pins.map(p=>p.path);
 const locator="import ast, json, pathlib, sys\np=json.loads(sys.stdin.read())\nout={}\nfor f in p:\n t=ast.parse(pathlib.Path(f).read_text(encoding=\"utf-8-sig\"))\n rows=[]\n for n in ast.walk(t):\n  if isinstance(n,(ast.FunctionDef,ast.AsyncFunctionDef)):\n   rows.append([n.name,min([n.lineno]+[x.lineno for x in n.decorator_list]),n.end_lineno])\n out[f]=rows\nprint(json.dumps(out))";
 const locations=JSON.parse(run(py,['-B','-c',locator],JSON.stringify(paths)));
 const results=[];
 for(const c of plan.cases){
  const anchors=c.anchors.map(([file,name])=>{const p=paths.find(p=>p.endsWith('/'+file));const candidates=locations[p].filter(x=>x[0]===name);assert.ok(candidates.length);return {p,name,ranges:candidates.map(x=>[x[1],x[2]])}});
  const variants={};
  for(const [name,q,ast] of [['ru',c.query,false],['fts-en',c.query+' '+c.hints,false],['ast-en',c.query+' '+c.hints,true]]){
   let p;
   if(ast){const cfg=path.join(tmp,'config.json');fs.writeFileSync(cfg,JSON.stringify({root:tmp,pins,query:q,budget:plan.budget,revision:plan.revision}));p=JSON.parse(run(py,['-B',path.join(here,'ast-packet.py'),cfg]));}
   else p=buildPacket({repo:tmp,commit,paths,query:q,maxBytes:plan.budget});
   const bytes=Buffer.byteLength(JSON.stringify(p));assert.ok(bytes<=plan.budget);
   const hits=anchors.map(a=>({...a,found:p.excerpts.some(e=>e.path===a.p&&a.ranges.some(([f,l])=>e.first<=f&&e.last>=f)),full:p.excerpts.some(e=>e.path===a.p&&a.ranges.some(([f,l])=>e.first<=f&&e.last>=l))}));
   variants[name]={found:hits.filter(x=>x.found).length,full:hits.filter(x=>x.full).length,total:hits.length,bytes,hits,excerpts:p.excerpts.map(({text,...e})=>e)};
  }
  results.push({id:c.id,variants});console.log(c.id+' '+Object.entries(variants).map(([k,v])=>k+'='+v.found+'/'+v.total+' full='+v.full).join(' '));
 }
 const totals=Object.fromEntries(['ru','fts-en','ast-en'].map(n=>[n,{found:results.reduce((a,r)=>a+r.variants[n].found,0),full:results.reduce((a,r)=>a+r.variants[n].full,0),total:results.reduce((a,r)=>a+r.variants[n].total,0)}]));
 fs.writeFileSync(path.join(here,'evidence/retrieval.json'),JSON.stringify({revision:plan.revision,planSha256:sha(fs.readFileSync(path.join(here,'retrieval-plan.json'))),snapshotCommit:commit,totals,results,notice:'External public source subset; author-selected anchors; overloaded names may match any same-name function in file; manual English hints; same serialized byte ceiling, not token budget or blind benchmark.'},null,2)+'\n');console.log(JSON.stringify(totals));
}finally{fs.rmSync(tmp,{recursive:true,force:true})}

