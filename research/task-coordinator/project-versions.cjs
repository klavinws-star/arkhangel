'use strict';
// A single project revision is the complete mapping of logical names to immutable
// objects. All head changes and the revision record commit in one SQLite tx.
const fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process'),{createHash,randomBytes}=require('node:crypto');
const sha=b=>createHash('sha256').update(b).digest('hex'),id=()=>randomBytes(32).toString('hex'),hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const safe=n=>typeof n==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.-]{0,62}$/.test(n)&&!n.endsWith('.')&&!/^(con|prn|aux|nul|com[0-9]|lpt[0-9])(?:\.|$)/i.test(n)&&!/^v-/i.test(n);
function lineDiff(before,after){
 const split=s=>s===null?[]:s.match(/[^\n]*\n|[^\n]+$/g)||[],a=split(before),b=split(after),rows=[];
 let i=0,j=0;
 const push=(op,v)=>{rows.push({op,old:op==='+'?null:++i,new:op==='-'?null:++j,text:v})};
 // Bounded exact LCS; large files use an explicit whole-file replacement.
 const exact=(a.length+1)*(b.length+1)<=1000000;
 if(exact){const width=b.length+1,d=new Uint32Array((a.length+1)*width);
 for(let x=a.length-1;x>=0;x--)for(let y=b.length-1;y>=0;y--)d[x*width+y]=a[x]===b[y]?1+d[(x+1)*width+y+1]:Math.max(d[(x+1)*width+y],d[x*width+y+1]);
 while(i<a.length||j<b.length){if(i<a.length&&j<b.length&&a[i]===b[j])push(' ',a[i]);else if(i<a.length&&(j===b.length||d[(i+1)*width+j]>=d[i*width+j+1]))push('-',a[i]);else push('+',b[j])}
 }else{while(i<a.length)push('-',a[i]);while(j<b.length)push('+',b[j])}
 return {exact,rows}
}
function validateTreeConfig(t){
 if(!t||Object.keys(t).sort().join()!=='helper,sha256'||typeof t.helper!=='string'||!path.isAbsolute(t.helper)||!hex(t.sha256)||fs.realpathSync.native(t.helper)!==path.resolve(t.helper)||sha(fs.readFileSync(t.helper))!==t.sha256)throw Error('tree helper pin mismatch');
 return Object.freeze({...t})
}
function treeCall(t,root,rootPin,operation,treeId,files){
 validateTreeConfig(t);const challenge=id(),env={};for(const k of ['SystemRoot','WINDIR','SystemDrive','TEMP','TMP'])if(process.env[k])env[k]=process.env[k];
 const r=spawnSync(t.helper,[],{input:JSON.stringify({root,rootPin,operation,treeId,challenge,files}),encoding:'utf8',env,windowsHide:true,maxBuffer:16000,timeout:10000});
 if(r.status!==0||r.error)throw Error('tree operation denied or unconfirmed');
 const out=JSON.parse(r.stdout);if(out.challenge!==challenge||out.rootPin!==rootPin||out.treeId!==treeId||out.folder!=='tree-'+treeId.slice(0,48)||JSON.stringify(out.files)!==JSON.stringify(files.map(f=>({name:f.name,bytes:Buffer.from(f.body,'base64').length,sha256:f.hash}))))throw Error('tree readback mismatch');
 return out
}
function validateArchive(a,names){
 if(!a||Object.keys(a).sort().join()!=='digest,files,format,revision'||a.format!=='arkhangel-project-v1'||!hex(a.revision)||!hex(a.digest)||!Array.isArray(a.files)||a.files.length<1||a.files.length>8)throw Error('invalid project archive');
 const seen=new Set(),files=[];
 for(const f of a.files){
  if(!f||Object.keys(f).sort().join()!=='body,hash,name'||!safe(f.name)||names&&!names.includes(f.name)||seen.has(f.name.toLowerCase())||!hex(f.hash)||typeof f.body!=='string'||f.body.length>87384)throw Error('invalid archive member');
  seen.add(f.name.toLowerCase());const b=Buffer.from(f.body,'base64');
  if(b.length>65536||b.toString('base64')!==f.body||sha(b)!==f.hash||!Buffer.from(new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(b),'utf8').equals(b))throw Error('archive content mismatch');
  files.push({name:f.name,hash:f.hash,body:f.body})
 }
 if(JSON.stringify(files.map(f=>f.name))!==JSON.stringify(files.map(f=>f.name).sort()))throw Error('noncanonical archive order');
 const digest=sha(JSON.stringify(['arkhangel-project-v1',a.revision,files]));
 if(digest!==a.digest)throw Error('archive digest mismatch');return {format:a.format,revision:a.revision,digest,files}
}
function createProjectVersions({c,cfg,binding,head,objectText,decode,textBytes,call,tree}){
 if(tree===undefined){if(c.db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='project_revisions'").get())throw Error('existing project history requires tree configuration');return null}tree=validateTreeConfig(tree);
 c.db.exec("CREATE TABLE IF NOT EXISTS project_revisions(id TEXT PRIMARY KEY,parent TEXT,heads TEXT NOT NULL,created INTEGER NOT NULL,reason TEXT NOT NULL); CREATE TABLE IF NOT EXISTS project_proposals(id TEXT PRIMARY KEY,expected TEXT NOT NULL,changes TEXT NOT NULL,digest TEXT NOT NULL,state TEXT NOT NULL,created INTEGER NOT NULL); CREATE TABLE IF NOT EXISTS project_outputs(id TEXT PRIMARY KEY,digest TEXT NOT NULL,archive TEXT NOT NULL,state TEXT NOT NULL,created INTEGER NOT NULL);");
 const current=()=>c.db.prepare('SELECT * FROM project_revisions ORDER BY rowid DESC LIMIT 1').get();
 const heads=()=>cfg.names.slice().sort().flatMap(name=>{const h=head(name);return h?[{name,revision:h.id,hash:h.hash}]:[]});
 function record(reason){const prev=current(),revision=id(),h=heads();c.db.prepare('INSERT INTO project_revisions VALUES(?,?,?,?,?)').run(revision,prev?.id||null,JSON.stringify(h),Date.now(),reason);return revision}
 if(!current())c.tx(()=>record('initial'));
 if(current().heads!==JSON.stringify(heads()))throw Error('project history diverged from file heads');
 function assertHead(expected){const p=current();if(p.id!==expected||p.heads!==JSON.stringify(heads()))throw Error('project revision conflict');return p}
 function snapshot(revision,verify=true){
  if(!hex(revision))throw Error('invalid project revision');
  const r=c.db.prepare('SELECT * FROM project_revisions WHERE id=?').get(revision);if(!r)throw Error('project revision not found');
  const files=JSON.parse(r.heads).map(f=>{const x=c.db.prepare('SELECT * FROM edit_revisions WHERE id=? AND name=?').get(f.revision,f.name);if(!x||x.hash!==f.hash)throw Error('project history mismatch');const text=verify?objectText(x):decode(c.db.prepare('SELECT body FROM edit_proposals WHERE id=?').get(x.id).body);if(sha(textBytes(text))!==f.hash)throw Error('project bytes mismatch');return {...f,text}});
  return {revision:r.id,parent:r.parent,files}
 }
 function unresolved(){return !!c.db.prepare("SELECT 1 FROM project_proposals WHERE state='dispatched'").get()}
 function get(p){if(!hex(p))throw Error('invalid project proposal');const r=c.db.prepare('SELECT * FROM project_proposals WHERE id=?').get(p);if(!r)throw Error('proposal not found');return r}
 function preview(p){const r=get(p),changes=JSON.parse(r.changes);return {id:r.id,expected:r.expected,digest:r.digest,state:r.state,changes:changes.map(x=>({...x,diff:lineDiff(x.before,x.after)}))}}
 function propose(expected,changes,rollbackTo){
  assertHead(expected);
  if(c.db.prepare('SELECT count(*) n FROM project_proposals').get().n>=30)throw Error('project proposal limit');
  const base=snapshot(expected),prior=new Map(base.files.map(f=>[f.name,f.text]));
  if(rollbackTo!==undefined){const target=snapshot(rollbackTo),values=new Map(target.files.map(f=>[f.name,f.text]));changes=cfg.names.map(name=>({name,text:values.has(name)?values.get(name):null})).filter(x=>(prior.get(x.name)??null)!==x.text)}
  if(!Array.isArray(changes)||changes.length<1||changes.length>cfg.names.length)throw Error('invalid change list');
  const seen=new Set(),prepared=[];
  for(const x of changes){if(!x||Object.keys(x).sort().join()!=='name,text'||!cfg.names.includes(x.name)||seen.has(x.name))throw Error('invalid or duplicate member');seen.add(x.name);const before=prior.get(x.name)??null;if(x.text!==null)textBytes(x.text);if(before===x.text)continue;prepared.push({name:x.name,before,after:x.text,oldHash:before===null?null:sha(textBytes(before)),newHash:x.text===null?null:sha(textBytes(x.text)),objectId:id()})}
  if(!prepared.length)throw Error('no change');prepared.sort((a,b)=>a.name.localeCompare(b.name,'en'));
  const proposal=id(),raw=JSON.stringify(prepared),digest=sha(JSON.stringify([binding,proposal,expected,raw]));
  c.db.prepare('INSERT INTO project_proposals VALUES(?,?,?,?,?,?)').run(proposal,expected,raw,digest,'pending',Date.now());return preview(proposal)
 }
 function apply(p,digest,reconcile=false){
  const r=get(p);if(r.digest!==digest)throw Error('exact project preview digest required');
  if(r.state==='applied'){const rev=c.db.prepare('SELECT id FROM project_revisions WHERE reason=?').get('batch:'+p);if(!rev)throw Error('missing committed revision');return {revision:rev.id,reused:true}}
  if(r.state!==(reconcile?'dispatched':'pending'))throw Error('project proposal not runnable');
  const changes=JSON.parse(r.changes);if(sha(JSON.stringify([binding,p,r.expected,r.changes]))!==digest)throw Error('staged project changed');
  assertHead(r.expected);snapshot(r.expected);
  if(c.db.prepare("SELECT 1 FROM edit_proposals WHERE state='dispatched'").get())throw Error('unresolved individual operation');
  if(!reconcile&&unresolved())throw Error('unresolved project operation');
  const added=changes.filter(x=>x.after!==null);
  if(c.db.prepare('SELECT count(*) n FROM edit_proposals').get().n+added.length>100)throw Error('file revision limit');
  if(!reconcile)c.db.prepare("UPDATE project_proposals SET state='dispatched' WHERE id=?").run(p);
  for(const x of added){const obj='v-'+x.objectId.slice(0,48)+'.txt',b=textBytes(x.after);
   if(!reconcile){const got=call(cfg,'create',obj,b.toString('base64'));if(got.digest?.sha256!==x.newHash||got.digest.name!==obj||got.digest.bytes!==b.length)throw Error('project object creation unconfirmed')}
   const actual=decode(call(cfg,'read',obj).data);if(actual!==x.after||sha(textBytes(actual))!==x.newHash)throw Error('project object readback mismatch');
  }
  return c.tx(()=>{assertHead(r.expected);if(get(p).state!=='dispatched')throw Error('project state changed');
   for(const x of changes){const previous=head(x.name);if(x.after===null){c.db.prepare('DELETE FROM edit_head WHERE name=?').run(x.name);continue}
    const obj='v-'+x.objectId.slice(0,48)+'.txt',now=Date.now();
    c.db.prepare('INSERT INTO edit_proposals VALUES(?,?,?,?,?,?,?,?,?,?,?)').run(x.objectId,x.name,previous?.id||null,previous?.id||null,x.oldHash,x.newHash,textBytes(x.after).toString('base64'),'project','applied',now,binding);
    c.db.prepare('INSERT INTO edit_revisions VALUES(?,?,?,?,?,?)').run(x.objectId,x.name,obj,x.newHash,previous?.id||null,now);
    c.db.prepare('INSERT INTO edit_head VALUES(?,?) ON CONFLICT(name) DO UPDATE SET rev=excluded.rev').run(x.name,x.objectId);
   }
   const revision=record('batch:'+p);c.db.prepare("UPDATE project_proposals SET state='applied' WHERE id=?").run(p);return {revision,reused:false};
  })
 }
 function abandon(p,digest){
  const r=get(p);if(r.state!=='dispatched'||r.digest!==digest)throw Error('exact unresolved proposal required');
  assertHead(r.expected);snapshot(r.expected);
  // No replay or cleanup. Orphan objects never become current and their IDs
  // are not reused. Only the logical proposal is terminalized.
  return c.tx(()=>{assertHead(r.expected);if(get(p).state!=='dispatched')throw Error('proposal state changed');c.db.prepare("UPDATE project_proposals SET state='abandoned' WHERE id=?").run(p);return {state:'abandoned',revision:r.expected}})
 }
 function archive(revision){
  const s=snapshot(revision),files=s.files.map(f=>({name:f.name,hash:f.hash,body:textBytes(f.text).toString('base64')}));
  return validateArchive({format:'arkhangel-project-v1',revision,digest:sha(JSON.stringify(['arkhangel-project-v1',revision,files])),files},cfg.names)
 }
 function materialize(a,confirmed){
  const x=validateArchive(a,cfg.names);if(x.digest!==confirmed)throw Error('exact archive digest required');
  const output=sha(JSON.stringify(['project-output-v1',binding,x.digest])),old=c.db.prepare('SELECT * FROM project_outputs WHERE id=?').get(output);
  if(!old){if(c.db.prepare('SELECT count(*) n FROM project_outputs').get().n>=30)throw Error('output limit');c.db.prepare("INSERT INTO project_outputs VALUES(?,?,?,'dispatched',?)").run(output,x.digest,JSON.stringify(x),Date.now());treeCall(tree,cfg.root,cfg.rootPin,'create',output,x.files)}
  const v=treeCall(tree,cfg.root,cfg.rootPin,'verify',output,x.files);c.db.prepare("UPDATE project_outputs SET state='verified' WHERE id=?").run(output);
  return {id:output,folder:v.folder,files:v.files,digest:x.digest,reused:!!old}
 }
 function list(){return {revision:current().id,history:c.db.prepare('SELECT id,parent,created,reason FROM project_revisions ORDER BY rowid DESC LIMIT 120').all(),proposals:c.db.prepare('SELECT id,expected,digest,state FROM project_proposals ORDER BY rowid DESC').all()}}
 return {record,unresolved,list,snapshot,preview,propose,apply,abandon,archive,materialize}
}
module.exports={lineDiff,validateTreeConfig,treeCall,validateArchive,createProjectVersions};
