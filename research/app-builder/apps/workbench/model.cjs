'use strict';
const {DatabaseSync}=require('node:sqlite'),{randomUUID,randomBytes,scryptSync,timingSafeEqual,createHash}=require('node:crypto');
const error=(code,message)=>{throw Object.assign(Error(message),{code})},digest=x=>createHash('sha256').update(x).digest('hex');
const stages=['todo','doing','done'],roles=['owner','editor','viewer'];
const str=(v,max)=>{if(typeof v!=='string'||!v.trim()||v.length>max||/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(v))error('INPUT','Недопустимый текст');return v.trim()};
const uid=v=>{if(typeof v!=='string'||!(/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/).test(v))error('INPUT','Некорректный идентификатор');return v};
const password=(pw,salt)=>scryptSync(pw,salt,32,{N:32768,r:8,p:3,maxmem:64*1024*1024});
function open(file){
 const db=new DatabaseSync(file);db.exec('PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA busy_timeout=1500;');
 const tx=f=>{db.exec('BEGIN IMMEDIATE');try{let r=f();db.exec('COMMIT');return r}catch(e){db.exec('ROLLBACK');throw e}};
 tx(()=>{const v=db.prepare('PRAGMA user_version').get().user_version;if(v>1)error('SCHEMA','Новая версия базы');if(v===0)db.exec(`
 CREATE TABLE users(id TEXT PRIMARY KEY, name TEXT UNIQUE NOT NULL, salt TEXT NOT NULL, secret TEXT NOT NULL) STRICT;
 CREATE TABLE projects(id TEXT PRIMARY KEY,title TEXT NOT NULL) STRICT;
 CREATE TABLE members(project TEXT REFERENCES projects(id),user TEXT REFERENCES users(id),role TEXT CHECK(role IN ('owner','editor','viewer')),PRIMARY KEY(project,user)) STRICT;
 CREATE TABLE tasks(id TEXT PRIMARY KEY,project TEXT NOT NULL REFERENCES projects(id),title TEXT NOT NULL,body TEXT NOT NULL,stage TEXT NOT NULL CHECK(stage IN ('todo','doing','done')),priority TEXT NOT NULL CHECK(priority IN ('normal','high')),revision INTEGER NOT NULL DEFAULT 1) STRICT;
 CREATE INDEX task_project ON tasks(project,stage); CREATE TABLE receipts(user TEXT NOT NULL,key TEXT NOT NULL,digest TEXT NOT NULL,result TEXT NOT NULL,PRIMARY KEY(user,key)) STRICT;
 CREATE TABLE jobs(id TEXT PRIMARY KEY,user TEXT NOT NULL,project TEXT NOT NULL,state TEXT NOT NULL CHECK(state IN ('running','done','cancelled','failed','interrupted')),payload TEXT,hash TEXT) STRICT;
 PRAGMA user_version=1;`);db.prepare("UPDATE jobs SET state='interrupted' WHERE state='running'").run()});
 const account=name=>db.prepare('SELECT * FROM users WHERE name=?').get(name);
 const createUser=(name,pw)=>{if(!/^[a-z][a-z0-9_]{2,23}$/.test(name)||typeof pw!=='string'||pw.length<12||pw.length>128)error('INPUT','Имя или пароль не соответствует правилам');if(account(name))error('CONFLICT','Имя занято');if(db.prepare('SELECT count(*) n FROM users').get().n>=20)error('LIMIT','Лимит пользователей');const id=randomUUID(),salt=randomBytes(16).toString('hex');db.prepare('INSERT INTO users VALUES(?,?,?,?)').run(id,name,salt,password(pw,salt).toString('hex'));return id};
 const authenticate=(name,pw)=>{if(typeof name!=='string'||typeof pw!=='string'||pw.length>128||name.length>24)error('AUTH','Неверные данные');const u=account(name),actual=password(pw,u?.salt||'0'.repeat(32)),expected=Buffer.from(u?.secret||'0'.repeat(64),'hex');if(!timingSafeEqual(actual,expected)||!u)error('AUTH','Неверные данные');return{id:u.id,name:u.name}};
 const access=(u,p,allowed=roles)=>{uid(p);const a=db.prepare('SELECT m.role,p.title FROM members m JOIN projects p ON p.id=m.project WHERE m.user=? AND m.project=?').get(u,p);if(!a||!allowed.includes(a.role))error('DENIED','Нет разрешения на действие');return a};
 const once=(u,k,payload,fn)=>{uid(k);const h=digest(JSON.stringify(payload));return tx(()=>{const old=db.prepare('SELECT * FROM receipts WHERE user=? AND key=?').get(u,k);if(old){if(old.digest!==h)error('CONFLICT','Ключ операции занят');return JSON.parse(old.result)}if(db.prepare('SELECT count(*) n FROM receipts').get().n>=25000)error('LIMIT','Лимит операций');const r=fn();db.prepare('INSERT INTO receipts VALUES(?,?,?,?)').run(u,k,h,JSON.stringify(r));return r})};
 const createProject=(u,title)=>{if(db.prepare('SELECT count(*) n FROM projects').get().n>=100)error('LIMIT','Лимит проектов');const id=randomUUID();db.prepare('INSERT INTO projects VALUES(?,?)').run(id,str(title,80));db.prepare("INSERT INTO members VALUES(?,?,'owner')").run(id,u);return id};
 const taskData=b=>{if(!b||!stages.includes(b.stage)||!['normal','high'].includes(b.priority)||typeof b.body!=='string'||b.body.length>4000)error('INPUT','Некорректная задача');return{title:str(b.title,120),body:b.body,stage:b.stage,priority:b.priority}};
 const insert=(p,b)=>{if(db.prepare('SELECT count(*) n FROM tasks WHERE project=?').get(p).n>=1000)error('LIMIT','Лимит задач');const t=taskData(b),id=randomUUID();db.prepare('INSERT INTO tasks(id,project,title,body,stage,priority) VALUES(?,?,?,?,?,?)').run(id,p,t.title,t.body,t.stage,t.priority);return id};
 const projects=u=>db.prepare('SELECT p.id,p.title,m.role FROM projects p JOIN members m ON m.project=p.id WHERE m.user=? ORDER BY p.title').all(u);
 const snapshot=(u,p)=>{const a=access(u,p);return{version:1,title:a.title,tasks:db.prepare('SELECT title,body,stage,priority FROM tasks WHERE project=? ORDER BY id').all(p)}};
 function validateBackup(b){if(!b||b.version!==1||!Array.isArray(b.tasks)||b.tasks.length>1000)error('INPUT','Неверный формат копии');return{version:1,title:str(b.title,80),tasks:b.tasks.map(taskData)}}
 return{db,createUser,authenticate,access,projects,snapshot,validateBackup,
 project:(u,k,title)=>once(u,k,['project',title],()=>({id:createProject(u,title)})),
 detail:(u,p)=>{const a=access(u,p);return{...a,id:p,tasks:db.prepare('SELECT * FROM tasks WHERE project=? ORDER BY rowid DESC').all(p),members:db.prepare('SELECT u.name,m.role FROM members m JOIN users u ON u.id=m.user WHERE m.project=? ORDER BY u.name').all(p)}},
 share:(u,k,p,name,role)=>{access(u,p,['owner']);return once(u,k,['share',p,name,role],()=>{const member=account(name);if(!member||member.id===u||!['editor','viewer'].includes(role))error('INPUT','Некорректный участник');db.prepare('INSERT INTO members VALUES(?,?,?) ON CONFLICT(project,user) DO UPDATE SET role=excluded.role').run(p,member.id,role);return{ok:true}})},
 save:(u,k,p,b)=>{access(u,p,['owner','editor']);return once(u,k,['save',p,b],()=>{const t=taskData(b);if(!b.id)return{id:insert(p,t)};uid(b.id);if(!Number.isSafeInteger(b.revision)||db.prepare('UPDATE tasks SET title=?,body=?,stage=?,priority=?,revision=revision+1 WHERE id=? AND project=? AND revision=?').run(t.title,t.body,t.stage,t.priority,b.id,p,b.revision).changes!==1)error('STALE','Задача изменилась: обновите данные');return{id:b.id}})},
 restore:(u,k,b)=>once(u,k,['restore',b],()=>{const x=validateBackup(b),p=createProject(u,(x.title.slice(0,68)+' · копия'));for(const t of x.tasks)insert(p,t);return{id:p}}),
 receipt:(u,k)=>{uid(k);const r=db.prepare('SELECT result FROM receipts WHERE user=? AND key=?').get(u,k);return r?JSON.parse(r.result):null},
 startJob:(u,k,p)=>{access(u,p);let snap=null;const r=once(u,k,['backup',p],()=>{snap=snapshot(u,p);if(db.prepare('SELECT count(*) n FROM jobs').get().n>=100)error('LIMIT','Лимит копий');const id=randomUUID();db.prepare("INSERT INTO jobs(id,user,project,state) VALUES(?,?,?,'running')").run(id,u,p);return{id}});return{...r,snap}},
 jobs:u=>db.prepare('SELECT id,project,state,hash FROM jobs WHERE user=? ORDER BY rowid DESC').all(u).filter(j=>{try{access(u,j.project);return true}catch{return false}}),
 job:(u,id)=>{uid(id);const j=db.prepare('SELECT * FROM jobs WHERE user=? AND id=?').get(u,id);if(!j)error('DENIED','Нет доступа к копии');access(u,j.project);return j},
 finish:(id,state,payload=null,hash=null)=>db.prepare("UPDATE jobs SET state=?,payload=?,hash=? WHERE id=? AND state='running'").run(state,payload,hash,id),
 close:()=>db.close()};
}
module.exports={open,error,digest};
