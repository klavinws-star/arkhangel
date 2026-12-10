'use strict';
const {DatabaseSync}=require('node:sqlite'),{createHash,randomUUID}=require('node:crypto'),fs=require('node:fs'),path=require('node:path');
const sha=x=>createHash('sha256').update(x).digest('hex');
class Rejected extends Error{constructor(code,msg){super(msg);this.code=code}}
const bad=(code,msg)=>{throw new Rejected(code,msg)};
const keys=(obj,expected)=>obj&&typeof obj==='object'&&!Array.isArray(obj)&&Object.keys(obj).sort().join(',')===expected;
function stateJSON(value){
 if(!keys(value,'doc,history,selection')||typeof value.doc!=='string'||value.doc.includes('\0')||value.doc.length>100000||!value.history||typeof value.history!=='object'||!value.selection||typeof value.selection!=='object')bad(400,'Invalid editor state');
 const json=JSON.stringify(value);if(Buffer.byteLength(json)>700000)bad(413,'Editor history exceeds limit');return json;
}
class RevisionStore{
 constructor(file,initial,validate){
  if(typeof validate!=='function')throw Error('Explicit editor-state validator required');this.validate=validate;
  if(!path.isAbsolute(file)||path.basename(file)!=='revisions.sqlite')throw Error('Explicit owned database path required');
  const dir=path.dirname(file);if(!fs.statSync(dir).isDirectory()||fs.lstatSync(dir).isSymbolicLink()||(fs.existsSync(file)&&(!fs.lstatSync(file).isFile()||fs.lstatSync(file).isSymbolicLink())))throw Error('Unexpected database path');
  this.db=new DatabaseSync(file);const db=this.db;
  try{
   db.exec('PRAGMA busy_timeout=3000; PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA foreign_keys=ON; BEGIN IMMEDIATE');
   const version=db.prepare('PRAGMA user_version').get().user_version;
   if(version===0){
    db.exec("CREATE TABLE revisions (rev INTEGER PRIMARY KEY CHECK(rev>=1), parent INTEGER REFERENCES revisions(rev), restored_from INTEGER REFERENCES revisions(rev), created TEXT NOT NULL, label TEXT NOT NULL CHECK(length(label)<=100), state TEXT NOT NULL CHECK(json_valid(state)), state_hash TEXT NOT NULL CHECK(length(state_hash)=64), chars INTEGER NOT NULL CHECK(chars>=0)); CREATE TABLE receipts (op TEXT PRIMARY KEY, digest TEXT NOT NULL, rev INTEGER NOT NULL REFERENCES revisions(rev)); PRAGMA user_version=1;");
    const json=stateJSON(initial);this.validate(initial);db.prepare('INSERT INTO revisions VALUES(1,NULL,NULL,?,?,?,?,?)').run(new Date().toISOString(),'Initial document',json,sha(json),initial.doc.length);
   }else if(version!==1&&version!==2)throw Error('Unsupported database schema');
   if(version<2){db.exec('CREATE TABLE workspace_identity (singleton INTEGER PRIMARY KEY CHECK(singleton=1), id TEXT NOT NULL CHECK(length(id)=36)); PRAGMA user_version=2');db.prepare('INSERT INTO workspace_identity VALUES(1,?)').run(randomUUID())}
   this.workspaceId=db.prepare('SELECT id FROM workspace_identity WHERE singleton=1').get()?.id;if(!/^[a-f0-9-]{36}$/.test(this.workspaceId||''))throw Error('Missing workspace identity');
   db.exec('COMMIT');
  }catch(e){try{db.exec('ROLLBACK')}catch{};db.close();throw e}
 }
 head(){return this.db.prepare('SELECT max(rev) AS rev FROM revisions').get().rev}
 get(rev=this.head()){if(!Number.isSafeInteger(rev)||rev<1)bad(400,'Invalid revision');const r=this.db.prepare('SELECT * FROM revisions WHERE rev=?').get(rev);if(!r)bad(404,'Revision not found');if(sha(r.state)!==r.state_hash)throw Error('Stored revision digest mismatch');const {state,...meta}=r;return {...meta,state:JSON.parse(state)}}
 list(){return this.db.prepare('SELECT rev,parent,restored_from,created,label,chars,state_hash FROM revisions ORDER BY rev DESC LIMIT 500').all()}
 receipt(op){if(typeof op!=='string'||!/^[a-f0-9-]{36}$/.test(op))bad(400,'Invalid operation');const r=this.db.prepare('SELECT rev FROM receipts WHERE op=?').get(op);return r?{status:'committed',rev:r.rev}:null}
 mutate(input,kind){
  if(!keys(input,kind==='save'?'base,label,op,state':'base,label,op,target')||typeof input.op!=='string'||!/^[a-f0-9-]{36}$/.test(input.op)||!Number.isSafeInteger(input.base)||input.base<1||typeof input.label!=='string'||!input.label.trim()||input.label.length>100||/[\u0000-\u001f]/.test(input.label))bad(400,'Invalid mutation');
  const save=kind==='save'?stateJSON(input.state):null;if(kind==='save')this.validate(input.state);
  if(kind==='restore'&&(!Number.isSafeInteger(input.target)||input.target<1))bad(400,'Invalid restore revision');
  const digest=sha(JSON.stringify([kind,input.base,input.label,save,input.target??null])),db=this.db;
  db.exec('BEGIN IMMEDIATE');
  try{
   const prior=db.prepare('SELECT digest,rev FROM receipts WHERE op=?').get(input.op);
   if(prior){if(prior.digest!==digest)bad(409,'Operation identifier conflict');const r=this.get(prior.rev);db.exec('COMMIT');return {replayed:true,revision:r}}
   const head=this.head();if(head!==input.base)bad(409,'Revision conflict: reload or retain your draft');if(head>=500)bad(507,'Revision limit reached; preserve database and export');
   const restored=kind==='restore'?this.get(input.target):null,json=restored?JSON.stringify(restored.state):save,rev=head+1;
   db.prepare('INSERT INTO revisions VALUES(?,?,?,?,?,?,?,?)').run(rev,head,restored?.rev??null,new Date().toISOString(),input.label,json,sha(json),restored?restored.state.doc.length:input.state.doc.length);
   db.prepare('INSERT INTO receipts VALUES(?,?,?)').run(input.op,digest,rev);
   const r=this.get(rev);db.exec('COMMIT');return {replayed:false,revision:r};
  }catch(e){try{db.exec('ROLLBACK')}catch{};throw e}
 }
 close(){this.db.close()}
}
module.exports={RevisionStore,Rejected,sha,stateJSON};
