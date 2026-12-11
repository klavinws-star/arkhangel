'use strict';
// A separate, versioned editor for one explicitly provisioned owner workspace.
// SQLite is the current-version authority; existing project files are never
// overwritten. Native objects are exclusive-create, and immutable by contract.
const fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process'),{createHash,randomBytes}=require('node:crypto'),{TextDecoder}=require('node:util');
const sha=b=>createHash('sha256').update(b).digest('hex'),hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const safe=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.-]{0,62}$/.test(x)&&!x.endsWith('.')&&!/^(con|prn|aux|nul|com[0-9]|lpt[0-9])(?:\.|$)/i.test(x)&&!/^v-/i.test(x);
function validateConfig(c){
 if(!c||Object.keys(c).sort().join()!=='helper,id,names,root,rootPin,sha256'||c.id!=='managed-edit'||!path.isAbsolute(c.root)||!path.isAbsolute(c.helper)||!hex(c.rootPin)||!hex(c.sha256)||!Array.isArray(c.names)||c.names.length<1||c.names.length>8||!c.names.every(safe)||new Set(c.names.map(x=>x.toLowerCase())).size!==c.names.length)throw Error('invalid managed editor config');
 for(const p of [c.root,c.helper])if(fs.realpathSync.native(p)!==path.resolve(p))throw Error('canonical editor paths required');
 if(sha(fs.readFileSync(c.helper))!==c.sha256)throw Error('editor helper pin mismatch');
 return Object.freeze({...c,names:Object.freeze([...c.names])});
}
function validateScope(config,otherRoots){
 const cfg=validateConfig(config);
 const x=cfg.root.toLowerCase();
 for(const p of otherRoots.filter(Boolean)){const y=path.resolve(p).toLowerCase();if(x===y||x.startsWith(y+path.sep)||y.startsWith(x+path.sep))throw Error('editor root overlaps existing project or private storage')}
 return cfg
}
function call(c,operation,name,data='',exportId=''){
 if(sha(fs.readFileSync(c.helper))!==c.sha256)throw Error('editor helper pin mismatch');
 const challenge=randomBytes(32).toString('hex'),env={};
 for(const k of ['SystemRoot','WINDIR','SystemDrive','TEMP','TMP'])if(process.env[k])env[k]=process.env[k];
 const r=spawnSync(c.helper,[],{input:JSON.stringify({root:c.root,rootPin:c.rootPin,operation,name,data,challenge,exportId}),encoding:'utf8',env,windowsHide:true,maxBuffer:120000,timeout:5000});
 if(r.status!==0||r.error)throw Error('native editor operation denied or unconfirmed');
 const out=JSON.parse(r.stdout);
 if(out.challenge!==challenge||out.rootPin!==c.rootPin||out.name!==name)throw Error('native editor response binding');
 return out;
}
function decode(b){if(typeof b!=='string')throw Error('missing bytes');const bytes=Buffer.from(b,'base64');if(bytes.toString('base64')!==b||bytes.length>65536)throw Error('invalid byte encoding');return new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes)}
function textBytes(s){if(typeof s!=='string')throw Error('text required');const b=Buffer.from(s,'utf8');if(b.length>65536||new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(b)!==s)throw Error('invalid or oversized UTF-8');return b}
function createLocalEditor(c,config,tree){
 if(config===undefined)return null;
 const cfg=validateConfig(config);
 c.db.exec("CREATE TABLE IF NOT EXISTS edit_head(name TEXT PRIMARY KEY, rev TEXT NOT NULL); CREATE TABLE IF NOT EXISTS edit_revisions(id TEXT PRIMARY KEY,name TEXT NOT NULL,object TEXT NOT NULL UNIQUE,hash TEXT NOT NULL,previous TEXT,created INTEGER NOT NULL); CREATE TABLE IF NOT EXISTS edit_proposals(id TEXT PRIMARY KEY,name TEXT NOT NULL,expected TEXT,previous TEXT,old_hash TEXT,new_hash TEXT NOT NULL,body TEXT NOT NULL,kind TEXT NOT NULL,state TEXT NOT NULL,created INTEGER NOT NULL,binding TEXT NOT NULL);");
 const binding=sha(JSON.stringify(['managed-editor-v1',cfg.root,cfg.rootPin,cfg.names,cfg.sha256]));
 c.db.exec("CREATE TABLE IF NOT EXISTS edit_exports(id TEXT PRIMARY KEY,name TEXT NOT NULL,revision TEXT NOT NULL,state TEXT NOT NULL,created INTEGER NOT NULL)");
 c.db.exec("CREATE TABLE IF NOT EXISTS edit_config(id INTEGER PRIMARY KEY CHECK(id=1),binding TEXT NOT NULL)");
 c.db.prepare('INSERT OR IGNORE INTO edit_config VALUES(1,?)').run(binding);
 if(c.db.prepare('SELECT binding FROM edit_config WHERE id=1').get().binding!==binding)throw Error('editor binding changed; explicit migration required');
 let project=null;
 const count=()=>c.db.prepare('SELECT count(*) n FROM edit_proposals').get().n;
 const verifyName=n=>{if(!cfg.names.includes(n))throw Error('file not approved');return n};
 function objectText(r){const s=decode(call(cfg,'read',r.object).data);if(sha(textBytes(s))!==r.hash)throw Error('revision bytes changed');return s}
 function head(n){verifyName(n);return c.db.prepare('SELECT r.* FROM edit_head h JOIN edit_revisions r ON h.rev=r.id WHERE h.name=?').get(n)||null}
 function view(n){const h=head(n);return h?{name:n,revision:h.id,hash:h.hash,text:objectText(h)}:{name:n,revision:null,hash:null,text:null}}
 function get(id){if(!hex(id))throw Error('invalid proposal id');const p=c.db.prepare('SELECT * FROM edit_proposals WHERE id=?').get(id);if(!p||p.binding!==binding)throw Error('proposal not found or binding changed');return p}
 function inspectProposal(id){const p=get(id),h=p.previous?c.db.prepare('SELECT * FROM edit_revisions WHERE id=?').get(p.previous):null;return {id,name:p.name,kind:p.kind,state:p.state,expected:p.expected,oldHash:p.old_hash,newHash:p.new_hash,before:h?objectText(h):null,after:decode(p.body)}}
 function propose({name,expected,text,rollbackTo}){
  verifyName(name);
  if(count()>=100)throw Error('proposal limit');
  const current=head(name);if((current?.id||null)!==expected)throw Error('revision conflict');
  let kind=current?'edit':'create';
  if(rollbackTo!==undefined){if(!current||!hex(rollbackTo))throw Error('invalid rollback');const r=c.db.prepare('SELECT * FROM edit_revisions WHERE id=? AND name=?').get(rollbackTo,name);if(!r)throw Error('rollback revision not found');text=objectText(r);kind='rollback'}
  if(current)objectText(current);
  const bytes=textBytes(text),newHash=sha(bytes),id=randomBytes(32).toString('hex');
  if(current?.hash===newHash)throw Error('no change');
  c.db.prepare("INSERT INTO edit_proposals VALUES(?,?,?,?,?,?,?,?,?,?,?)").run(id,name,expected,current?.id||null,current?.hash||null,newHash,bytes.toString('base64'),kind,'pending',Date.now(),binding);
  return inspectProposal(id);
 }
 // Any failure after recording dispatch leaves a persistent uncertain proposal;
 // no implicit replay. A prior committed revision is never overwritten.
 function apply(id,confirmedHash){
  const p=get(id);
  if(confirmedHash!==p.new_hash)throw Error('exact preview digest required');
  if(p.state==='applied')return {id,state:'applied',revision:id,reused:true};
  if(p.state!=='pending')throw Error('proposal not runnable');
  if(project?.unresolved())throw Error('unresolved project operation');
  const prior=head(p.name);if((prior?.id||null)!==p.expected)throw Error('revision conflict');
  if(prior)objectText(prior);
  if(sha(textBytes(decode(p.body)))!==p.new_hash)throw Error('staged bytes changed');
  if(c.db.prepare("SELECT count(*) n FROM edit_proposals WHERE state='dispatched'").get().n)throw Error('unresolved editor operation; reconcile first');
  c.db.prepare("UPDATE edit_proposals SET state='dispatched' WHERE id=?").run(id);
  const object='v-'+id.slice(0,48)+'.txt',r=call(cfg,'create',object,p.body);
  if(r.digest?.name!==object||r.digest.sha256!==p.new_hash||r.digest.bytes!==Buffer.from(p.body,'base64').length)throw Error('native creation unconfirmed');
  return finalize(p,object)
 }
 function finalize(p,object){
  const data=decode(call(cfg,'read',object).data);if(sha(textBytes(data))!==p.new_hash||textBytes(data).toString('base64')!==p.body)throw Error('readback differs');
  return c.tx(()=>{
   if(get(p.id).state!=='dispatched'||(head(p.name)?.id||null)!==p.expected)throw Error('revision conflict; preserve object');
   c.db.prepare('INSERT INTO edit_revisions VALUES(?,?,?,?,?,?)').run(p.id,p.name,object,p.new_hash,p.previous,Date.now());
   c.db.prepare('INSERT INTO edit_head VALUES(?,?) ON CONFLICT(name) DO UPDATE SET rev=excluded.rev').run(p.name,p.id);
   c.db.prepare("UPDATE edit_proposals SET state='applied' WHERE id=?").run(p.id);
   if(project)project.record('file:'+p.id);
   return {id:p.id,state:'applied',revision:p.id,hash:p.new_hash,bytes:textBytes(data).length};
  })
 }
 function reconcile(id,confirmedHash){const p=get(id);if(p.state!=='dispatched'||confirmedHash!==p.new_hash)throw Error('explicit matching recovery required');return finalize(p,'v-'+id.slice(0,48)+'.txt')}
 function exportRevision(name,revision){
  verifyName(name);
  if(!hex(revision))throw Error('invalid revision');
  const current=head(name);if(!current||current.id!==revision)throw Error('revision conflict');
  const body=objectText(current),bytes=textBytes(body),id=sha(JSON.stringify(['managed-export-v1',binding,name,revision])),relative='export-'+id.slice(0,48)+'/'+name;
  const old=c.db.prepare('SELECT * FROM edit_exports WHERE id=?').get(id);
  if(!old)c.db.prepare("INSERT INTO edit_exports VALUES(?,?,?,'dispatched',?)").run(id,name,revision,Date.now());
  // A repeated request can only verify the existing output, not create again.
  if(!old){const created=call(cfg,'export',name,bytes.toString('base64'),id);if(created.digest?.name!==relative||created.digest.sha256!==current.hash||created.digest.bytes!==bytes.length)throw Error('export unconfirmed')}
  const verified=call(cfg,'verify-export',name,'',id);
  if(verified.digest?.name!==relative||verified.digest.sha256!==current.hash||verified.digest.bytes!==bytes.length)throw Error('export changed or incomplete');
  c.db.prepare("UPDATE edit_exports SET state='verified' WHERE id=?").run(id);
  return {id,revision,relative,hash:current.hash,bytes:bytes.length,state:'verified',reused:!!old};
 }
 function history(n){verifyName(n);return c.db.prepare('SELECT id,name,hash,previous,created FROM edit_revisions WHERE name=? ORDER BY rowid DESC').all(n)}
 function list(){return {id:cfg.id,names:cfg.names,files:cfg.names.map(n=>({name:n,revision:head(n)?.id||null})),proposals:c.db.prepare('SELECT id,name,kind,state,new_hash AS newHash FROM edit_proposals WHERE binding=? ORDER BY rowid DESC').all(binding)}}
 project=require('./project-versions.cjs').createProjectVersions({c,cfg,binding,head,objectText,decode,textBytes,call,tree});
 return {view,propose,inspectProposal,apply,reconcile,exportRevision,history,list,project};
}
module.exports={validateConfig,validateScope,createLocalEditor,call};
