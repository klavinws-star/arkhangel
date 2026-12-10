const fs=require('node:fs'),assert=require('node:assert/strict');
let s=fs.readFileSync('cycle11/structural-index.cjs','utf8');
function swap(a,b){assert.equal(s.split(a).length,2,a);s=s.replace(a,b)}
swap('py|tsx?|[cm]?js','py|go|tsx?|[cm]?js');
swap('function index(files,{ts,python,pythonScript}){',`function goIndex(files,{goExecutable,goModule}){
 assert.ok(path.isAbsolute(goExecutable)&&typeof goModule==='string'&&goModule.length<=200,'approved Go adapter/module required');
 const r=spawnSync(goExecutable,[],{input:JSON.stringify({module:goModule,files:files.map(({path,text})=>({path,text}))}),encoding:'utf8',timeout:20000,maxBuffer:8*1024*1024,windowsHide:true});
 assert.equal(r.status,0,r.stderr);const out=JSON.parse(r.stdout);
 assert.ok(Array.isArray(out.entries)&&out.entries.length<=10000&&Number.isSafeInteger(out.typeErrors)&&Array.isArray(out.unresolvedImports));
 const fm=new Map(files.map(f=>[f.path,f]));
 for(const e of out.entries)assert.ok(fm.has(e.path)&&Number.isSafeInteger(e.first)&&Number.isSafeInteger(e.last)&&e.first>=1&&e.last>=e.first&&e.last<=fm.get(e.path).lines.length&&Array.isArray(e.links));
 return out;
}
function index(files,{ts,python,pythonScript,goExecutable,goModule}){`);
swap("let entries=[];const tf=files.filter(f=>!f.path.endsWith('.py')),pf=files.filter(f=>f.path.endsWith('.py'));","let entries=[];const tf=files.filter(f=>!f.path.endsWith('.py')&&!f.path.endsWith('.go')),pf=files.filter(f=>f.path.endsWith('.py')),gf=files.filter(f=>f.path.endsWith('.go'));if(gf.length)entries.push(...goIndex(gf,{goExecutable,goModule}).entries);");
swap("['lexical','lexical40','structural','graph'].includes(mode)","['lexical','lexical40','structural','graph','focused'].includes(mode)");
const old=s.slice(s.indexOf(' try{db.exec("CREATE VIRTUAL TABLE idx'),s.indexOf('\n const scores='));
assert.ok(old.includes('bm25(idx,5.0,1.0)'));
swap(old,` try{
  if(mode==='focused'){
   db.exec("CREATE VIRTUAL TABLE idx USING fts5(name,filepath,body,tokenize='unicode61')");
   const ins=db.prepare('INSERT INTO idx(rowid,name,filepath,body) VALUES(?,?,?,?)');
   cs.forEach((c,i)=>ins.run(i+1,terms(c.qualified).join(' '),terms(c.path).join(' '),terms(c.text).join(' ')));
   ranks=db.prepare('SELECT rowid FROM idx WHERE idx MATCH ? ORDER BY bm25(idx,5.0,0.2,1.0),rowid LIMIT 400').all(q.map(w=>'"'+w+'"').join(' OR ')).map(r=>r.rowid-1);
  }else{
   db.exec("CREATE VIRTUAL TABLE idx USING fts5(name,body,tokenize='unicode61')");const ins=db.prepare('INSERT INTO idx(rowid,name,body) VALUES(?,?,?)');cs.forEach((c,i)=>ins.run(i+1,terms(c.qualified+' '+c.path).join(' '),terms(c.text).join(' ')));ranks=db.prepare('SELECT rowid FROM idx WHERE idx MATCH ? ORDER BY bm25(idx,5.0,1.0),rowid LIMIT 400').all(q.map(w=>'"'+w+'"').join(' OR ')).map(r=>r.rowid-1);
  }
 }finally{db.close()}`);
swap('module.exports={read,index,packet,typescript,terms};','module.exports={read,index,packet,typescript,terms,goIndex};');
fs.writeFileSync('cycle12/structural-index.cjs',s);
