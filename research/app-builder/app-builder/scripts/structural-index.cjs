'use strict';
// Research only. The caller approves a snapshot, parser/tool locations and token model.
// Compiler only reads virtual approved text; no tsconfig, disk module search, or source execution.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{spawnSync}=require('node:child_process'),{createHash}=require('node:crypto'),{DatabaseSync}=require('node:sqlite');
const sha=b=>createHash('sha256').update(b).digest('hex'),blob=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
const valid=p=>typeof p==='string'&&p.length<=240&&/\.(?:py|go|tsx?|[cm]?js)$/.test(p)&&p.split('/').every(x=>/^[A-Za-z0-9_][A-Za-z0-9_.-]*$/.test(x)&&!x.endsWith('.')&&!/^(?:con|prn|aux|nul|com[0-9]|lpt[0-9])(?:\.|$)/i.test(x)&&!/^(?:node_modules|credentials|secrets|id_rsa|id_ed25519)/i.test(x));
function read(root,pins){
 assert.ok(path.isAbsolute(root)&&Array.isArray(pins)&&pins.length>0&&pins.length<=96);
 root=fs.realpathSync.native(root);let total=0,lines=0;const names=new Set();
 return [...pins].sort((a,b)=>a.path.localeCompare(b.path,'en')).map(p=>{
  assert.ok(valid(p.path)&&!names.has(p.path.toLowerCase()),'invalid/duplicate path');names.add(p.path.toLowerCase());
  let f=root;for(const c of p.path.split('/')){f=path.join(f,c);assert.ok(!fs.lstatSync(f).isSymbolicLink(),'link denied');assert.equal(fs.realpathSync.native(f).toLowerCase(),f.toLowerCase(),'redirected path')}
  assert.ok(fs.statSync(f).isFile()&&Number.isSafeInteger(p.size)&&p.size>0&&p.size<=262144&&fs.statSync(f).size===p.size,'size');
  total+=p.size;assert.ok(total<=2097152,'byte limit');const b=fs.readFileSync(f);assert.equal(b.length,p.size);assert.equal(blob(b),p.blob,'blob mismatch');
  const text=new TextDecoder('utf-8',{fatal:true,ignoreBOM:false}).decode(b),ls=text.split(/\r\n|\n|\r/);lines+=ls.length;assert.ok(!text.includes('\0')&&ls.length<=20000&&lines<=40000,'line limit');
  return {path:p.path,text,lines:ls,sha256:sha(b),oid:p.blob,bytes:b.length};
 });
}
function typescript(files,ts){
 const texts=new Map(files.map(f=>['/'+f.path,f.text])),parsed=new Map(),options={target:ts.ScriptTarget.ESNext,module:ts.ModuleKind.NodeNext,moduleResolution:ts.ModuleResolutionKind.NodeNext,noLib:true,noResolve:false,allowJs:true,checkJs:true,skipLibCheck:true};
 const host={getSourceFile(n,lang){if(!texts.has(n))return undefined;if(!parsed.has(n))parsed.set(n,ts.createSourceFile(n,texts.get(n),lang,true));return parsed.get(n)},getDefaultLibFileName:()=>'/__not_available__.d.ts',writeFile(){throw Error('read only')},getCurrentDirectory:()=> '/',getDirectories:()=>[],fileExists:n=>texts.has(n),readFile:n=>texts.get(n),getCanonicalFileName:n=>n,useCaseSensitiveFileNames:()=>true,getNewLine:()=>'\n',directoryExists:n=>n==='/'||[...texts.keys()].some(k=>k.startsWith(n+'/')),realpath:n=>n,
 resolveModuleNames(names,containing){return names.map(n=>{if(!n.startsWith('./')&&!n.startsWith('../'))return undefined;const r=path.posix.normalize(path.posix.join(path.posix.dirname(containing),n));for(const q of [r,r.replace(/\.js$/,'.ts'),r.replace(/\.js$/,'.tsx'),r+'.ts',r+'.tsx',r+'/index.ts'])if(texts.has(q))return {resolvedFileName:q,extension:q.endsWith('.tsx')?ts.Extension.Tsx:q.endsWith('.js')?ts.Extension.Js:ts.Extension.Ts,isExternalLibraryImport:false};return undefined})}};
 const program=ts.createProgram([...texts.keys()],options,host),checker=program.getTypeChecker();assert.equal(program.getSyntacticDiagnostics().length,0,'syntactic error');
 const entries=[],byNode=new Map();
 function add(sf,n,qualified,name,kind,header=false){
  const first=sf.getLineAndCharacterOfPosition(n.getStart(sf)).line+1;
  let end=n.getEnd();if(header&&n.members?.length)end=n.members[0].getStart(sf)-1;
  const last=Math.max(first,sf.getLineAndCharacterOfPosition(Math.max(n.getStart(sf),end-1)).line+1);
  const k=sf.fileName.slice(1)+'::'+qualified+'@'+first;
  const cuts=new Set();function visitCuts(x){if(ts.isStatement(x)&&x!==n){const p=sf.getLineAndCharacterOfPosition(x.getEnd()-1).line+1;if(p>=first&&p<last)cuts.add(p)}ts.forEachChild(x,visitCuts)}visitCuts(n);const e={path:sf.fileName.slice(1),key:k,name,qualified,first,last,kind,node:n,links:[],cuts:[...cuts].sort((a,b)=>a-b)};entries.push(e);byNode.set(n,e);return e;
 }
 for(const sf of program.getSourceFiles()){
  function visit(n,scope=''){
   let childScope=scope;
   if(ts.isClassDeclaration(n)||ts.isInterfaceDeclaration(n)){const name=n.name?.getText(sf)||'default';add(sf,n,scope+name,name,ts.isClassDeclaration(n)?'class':'interface',true);childScope=scope+name+'.'}
   else if(ts.isFunctionDeclaration(n)||ts.isMethodDeclaration(n)||ts.isGetAccessorDeclaration(n)||ts.isSetAccessorDeclaration(n)||ts.isConstructorDeclaration(n)||ts.isMethodSignature(n)){
    if(n.body||ts.isMethodSignature(n)){const name=n.name?.getText(sf)||'constructor';add(sf,n,scope+name,name,'function');childScope=scope+name+'.'}
   }else if(ts.isTypeAliasDeclaration(n)){add(sf,n,scope+n.name.text,n.name.text,'type')}
   else if(ts.isVariableDeclaration(n)&&ts.isIdentifier(n.name)&&n.initializer&&(ts.isArrowFunction(n.initializer)||ts.isFunctionExpression(n.initializer)||!scope)){add(sf,n,scope+n.name.text,n.name.text,'variable');childScope=scope+n.name.text+'.'}
   else if(ts.isCallExpression(n)&&ts.isIdentifier(n.expression)&&n.expression.text==='test'&&n.arguments.length>=2&&ts.isStringLiteral(n.arguments[0])){const name=n.arguments[0].text;add(sf,n,scope+'test:'+name,name,'test');childScope=scope+'test:'+name+'.'}
   ts.forEachChild(n,c=>visit(c,childScope));
  } visit(sf);
 }
 for(const e of entries){
  const links=new Map();const n=e.node;
  function walk(x){
   if(x!==n&&byNode.has(x))return;
   if(ts.isIdentifier(x)||ts.isPrivateIdentifier(x)){
    let s=checker.getSymbolAtLocation(x);if(s&&(s.flags&ts.SymbolFlags.Alias))s=checker.getAliasedSymbol(s);
    for(const d of s?.declarations||[]){const to=byNode.get(d);if(to&&to!==e)links.set(to.key,{key:to.key,kind:'typescript-checker-declaration'});}
   }
   ts.forEachChild(x,walk);
  }
  walk(n);e.links=[...links.values()].sort((a,b)=>a.key.localeCompare(b.key,'en'));delete e.node;
 }
 return entries;
}
function goIndex(files,{goExecutable,goModule,goStandard,goTarget}){
 assert.ok(path.isAbsolute(goExecutable)&&typeof goModule==='string'&&goModule.length<=200,'approved Go adapter/module required');
 const r=spawnSync(goExecutable,[],{input:JSON.stringify({module:goModule,standard:goStandard,target:goTarget,files:files.map(({path,text})=>({path,text}))}),encoding:'utf8',timeout:20000,maxBuffer:8*1024*1024,windowsHide:true});
 assert.equal(r.status,0,r.stderr);const out=JSON.parse(r.stdout);
 assert.ok(Array.isArray(out.entries)&&out.entries.length<=10000&&Number.isSafeInteger(out.typeErrors)&&Array.isArray(out.unresolvedImports));
 const fm=new Map(files.map(f=>[f.path,f]));
 for(const e of out.entries)assert.ok(fm.has(e.path)&&Number.isSafeInteger(e.first)&&Number.isSafeInteger(e.last)&&e.first>=1&&e.last>=e.first&&e.last<=fm.get(e.path).lines.length&&Array.isArray(e.links));
 return out;
}
function index(files,{ts,python,pythonScript,goExecutable,goModule,onGoDiagnostics,goStandard,goTarget}){
 let entries=[];const tf=files.filter(f=>!f.path.endsWith('.py')&&!f.path.endsWith('.go')),pf=files.filter(f=>f.path.endsWith('.py')),gf=files.filter(f=>f.path.endsWith('.go'));if(gf.length){const g=goIndex(gf,{goExecutable,goModule,goStandard,goTarget});if(g.typeErrors||g.unresolvedImports.length||g.excluded?.length)assert.equal(typeof onGoDiagnostics,'function','Go partial type resolution; use goIndex or explicit diagnostics callback');if(typeof onGoDiagnostics==='function')onGoDiagnostics({typeErrors:g.typeErrors,unresolvedImports:g.unresolvedImports,...(goTarget?{excluded:g.excluded,standardImports:g.standardImports}: {})});entries.push(...g.entries)}
 if(tf.length){assert.ok(ts&&ts.version==='5.9.3','pinned TypeScript required');entries.push(...typescript(tf,ts))}
 if(pf.length){assert.ok(path.isAbsolute(python)&&path.isAbsolute(pythonScript));const r=spawnSync(python,['-I','-B',pythonScript],{input:JSON.stringify(pf.map(({path,text})=>({path,text}))),encoding:'utf8',timeout:20000,maxBuffer:8*1024*1024,windowsHide:true});assert.equal(r.status,0,r.stderr);entries.push(...JSON.parse(r.stdout))}
 assert.ok(entries.length<=10000,'symbol limit');const keys=new Set(entries.map(e=>e.key)),unique=keys.size===entries.length;
 // Python overloads and conditional duplicate declarations may share a key. Give them line identity and discard ambiguous links.
 const counts=new Map();for(const e of entries)counts.set(e.key,(counts.get(e.key)||0)+1);
 for(const e of entries){e.links=e.links.filter(l=>counts.get(l.key)===1);if(counts.get(e.key)>1)e.key+='@'+e.first}
 return entries;
}
function terms(s){return s.replace(/([\p{Ll}\d])([\p{Lu}])/gu,'$1 $2').replace(/([A-Z])([A-Z][a-z])/g,'$1 $2').toLowerCase().match(/[\p{L}\p{N}]+/gu)||[]}
function chunks(files,entries,mode){
 const map=new Map(files.map(f=>[f.path,f])),out=[];
 const push=(p,first,last,e)=>{const f=map.get(p);assert.ok(f&&first>=1&&last>=first&&last<=f.lines.length);out.push({path:p,first,last,key:e?.key||p+'@'+first,name:e?.name||p,qualified:e?.qualified||p,kind:e?.kind||'lexical',links:e?.links||[],sha256:f.sha256,text:f.lines.slice(first-1,last).join('\n')})};
 if(mode==='lexical'||mode==='lexical40'){const step=mode==='lexical40'?40:28,span=mode==='lexical40'?40:36;for(const f of files){for(let first=1;first<=f.lines.length;first+=step){const last=Math.min(first+span-1,f.lines.length);push(f.path,first,last);if(last===f.lines.length)break}}}
 else{for(const e of entries){let first=e.first;while(first<=e.last){const limit=Math.min(first+39,e.last);let last=limit;if((mode==='ast-chunks'||mode==='ast-graph')&&limit<e.last){const boundaries=(e.cuts||[]).filter(n=>Number.isSafeInteger(n)&&n>=first+15&&n<=limit);if(boundaries.length)last=Math.max(...boundaries)}push(e.path,first,last,e);first=last+1}}}
 assert.ok(out.length<=20000,'chunk limit');return out;
}
function chunkDigest(cs){return sha(JSON.stringify(cs.map(({path,first,last,key,sha256,text})=>({path,first,last,key,sha256,text}))))}
function packet(files,entries,query,mode,budget,encoder,required=[],externalRanks){
 assert.ok(['lexical','lexical40','structural','graph','ast-chunks','ast-graph','semantic','semantic-graph'].includes(mode)&&typeof query==='string'&&query.length<=512&&Number.isSafeInteger(budget)&&budget>=512&&budget<=12000&&Array.isArray(required)&&required.length<=12);
 const q=[...new Set(terms(query))].slice(0,30);assert.ok(q.length);
 const cs=chunks(files,entries,mode),db=new DatabaseSync(':memory:');let ranks;
 try{if(mode==='semantic'||mode==='semantic-graph'){assert.ok(externalRanks&&externalRanks.chunkDigest===chunkDigest(cs)&&externalRanks.querySha256===sha(Buffer.from(query))&&Array.isArray(externalRanks.order)&&externalRanks.order.length===cs.length&&new Set(externalRanks.order).size===cs.length&&externalRanks.order.every(i=>Number.isSafeInteger(i)&&i>=0&&i<cs.length),'invalid semantic rank binding');ranks=externalRanks.order.slice(0,400)}else{db.exec("CREATE VIRTUAL TABLE idx USING fts5(name,body,tokenize='unicode61')");const ins=db.prepare('INSERT INTO idx(rowid,name,body) VALUES(?,?,?)');cs.forEach((c,i)=>ins.run(i+1,terms(c.qualified+' '+c.path).join(' '),terms(c.text).join(' ')));ranks=db.prepare('SELECT rowid FROM idx WHERE idx MATCH ? ORDER BY bm25(idx,5.0,1.0),rowid LIMIT 400').all(q.map(w=>'"'+w+'"').join(' OR ')).map(r=>r.rowid-1)}}finally{db.close()}
 const scores=new Map(ranks.map((i,k)=>[i,1/(12+k)])),keys=new Map(),incoming=new Map();cs.forEach((c,i)=>{if(!keys.has(c.key))keys.set(c.key,[]);keys.get(c.key).push(i);for(const l of c.links){if(!incoming.has(l.key))incoming.set(l.key,new Set());incoming.get(l.key).add(i)}});
 if(mode==='graph'||mode==='ast-graph'||mode==='semantic-graph')for(const [k,i] of ranks.slice(0,12).entries()){
  const c=cs[i],linked=new Set([...c.links.flatMap(l=>keys.get(l.key)||[]),...(incoming.get(c.key)||[])]);
  for(const j of linked)if(j!==i)scores.set(j,(scores.get(j)||0)+0.25/(12+k)/Math.max(1,Math.sqrt(linked.size)));
 }
 const order=[...scores.keys()].sort((a,b)=>scores.get(b)-scores.get(a)||cs[a].path.localeCompare(cs[b].path,'en')||cs[a].first-cs[b].first);
 const out={version:1,query,mode,tokenizer:'o200k_base',tokenBudget:budget,files:files.map(f=>({path:f.path,oid:f.oid,sha256:f.sha256})),excerpts:[],omissions:{budget:0,overlap:0}};
 const count=()=>encoder.encode(JSON.stringify(out)).length;
 function append(c,reason,mandatory){
  if(out.excerpts.some(e=>e.path===c.path&&e.first<=c.last&&c.first<=e.last)){if(mandatory)throw Error('overlapping required range');out.omissions.overlap++;return}
  out.excerpts.push({path:c.path,first:c.first,last:c.last,sha256:c.sha256,symbol:c.qualified,reason,text:c.text});
  if(count()>budget-12){out.excerpts.pop();if(mandatory)throw Error('required exceeds token budget');out.omissions.budget++}
 }
 for(const r of required){const f=files.find(f=>f.path===r.path);assert.ok(f&&f.sha256===r.sha256&&Number.isSafeInteger(r.first)&&Number.isSafeInteger(r.last)&&r.first>=1&&r.last>=r.first&&r.last<=f.lines.length&&r.last-r.first<80,'required hash/range');append({path:f.path,first:r.first,last:r.last,sha256:f.sha256,qualified:'required',text:f.lines.slice(r.first-1,r.last).join('\n')},'required',true)}
 for(const i of order)append(cs[i],mode,false);assert.ok(count()<=budget,'metadata exceeds token budget');return out;
}
module.exports={read,index,packet,typescript,terms,goIndex,chunks,chunkDigest};
