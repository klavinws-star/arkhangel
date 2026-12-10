'use strict';
const fs=require('node:fs'),path=require('node:path'),{DatabaseSync}=require('node:sqlite'),{createHash,randomUUID}=require('node:crypto'),{createRequire}=require('node:module');
const sha=s=>createHash('sha256').update(s).digest('hex'),stable=x=>JSON.stringify(x),isId=x=>typeof x==='string'&&/^[a-zA-Z0-9-]{1,64}$/.test(x);
class Failure extends Error{constructor(status,message){super(message);this.status=status}}
const fail=(s,m)=>{throw new Failure(s,m)},check=(p,m)=>{if(!p)fail(400,m)};
const statuses=['todo','doing','review','done'],priorities=['high','normal','low'],areas=['Стратегия','Инженерия','Дизайн','Качество','Документы'];
const text=(v,n,allowEmpty=false)=>typeof v==='string'&&v.length<=n&&(allowEmpty||v.trim().length>0)&&!v.includes('\0');
const seed=JSON.parse(fs.readFileSync(path.join(__dirname,'seed.json'),'utf8'));
class Store{
 constructor(dir,deps){
  if(!path.isAbsolute(dir)||!fs.existsSync(dir)||!fs.statSync(dir).isDirectory()||fs.lstatSync(dir).isSymbolicLink())throw Error('Explicit owned workspace required');
  const dbPath=path.join(dir,'atlas.sqlite');if(fs.existsSync(dbPath)&&(!fs.lstatSync(dbPath).isFile()||fs.lstatSync(dbPath).isSymbolicLink()))throw Error('Unexpected database file');
  const load=createRequire(path.join(deps,'package.json'));this.cm={...load('@codemirror/state'),...load('@codemirror/commands')};
  this.db=new DatabaseSync(dbPath);const db=this.db;
  try{db.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA busy_timeout=3000; PRAGMA foreign_keys=ON; BEGIN IMMEDIATE');
   const ver=db.prepare('PRAGMA user_version').get().user_version;
   if(ver===0){
    db.exec("CREATE TABLE meta (id INTEGER PRIMARY KEY CHECK(id=1), workspace TEXT NOT NULL, rev INTEGER NOT NULL); CREATE TABLE tasks (id TEXT PRIMARY KEY, title TEXT NOT NULL, description TEXT NOT NULL, status TEXT NOT NULL CHECK(status IN ('todo','doing','review','done')), priority TEXT NOT NULL CHECK(priority IN ('high','normal','low')), area TEXT NOT NULL, due TEXT NOT NULL, deps TEXT NOT NULL CHECK(json_valid(deps))); CREATE TABLE documents (id TEXT PRIMARY KEY, title TEXT NOT NULL, kind TEXT NOT NULL, head INTEGER NOT NULL); CREATE TABLE versions (doc TEXT NOT NULL REFERENCES documents(id), rev INTEGER NOT NULL, restored INTEGER, label TEXT NOT NULL, created TEXT NOT NULL, state TEXT NOT NULL CHECK(json_valid(state)), hash TEXT NOT NULL, PRIMARY KEY(doc,rev)); CREATE TABLE receipts (op TEXT PRIMARY KEY, digest TEXT NOT NULL, rev INTEGER NOT NULL); CREATE TABLE activity (rev INTEGER PRIMARY KEY, action TEXT NOT NULL, label TEXT NOT NULL, created TEXT NOT NULL); PRAGMA user_version=1;");
    db.prepare('INSERT INTO meta VALUES(1,?,1)').run(randomUUID());
    for(const t of seed.tasks)this.writeTask(t);
    for(const doc of seed.docs)this.newDoc(doc.id,doc.title,doc.kind,doc.body);
    db.prepare('INSERT INTO activity VALUES(1,?,?,?)').run('init','Создан демонстрационный проект',new Date().toISOString());
   }else if(ver!==1)throw Error('Unsupported schema');
   db.exec('COMMIT');
  }catch(e){try{db.exec('ROLLBACK')}catch{};db.close();throw e}
 }
 meta(){return this.db.prepare('SELECT workspace,rev FROM meta WHERE id=1').get()}
 writeTask(t){this.db.prepare('INSERT INTO tasks VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET title=excluded.title,description=excluded.description,status=excluded.status,priority=excluded.priority,area=excluded.area,due=excluded.due,deps=excluded.deps').run(t.id,t.title,t.desc,t.status,t.priority,t.area,t.due,stable(t.deps))}
 tasks(){return this.db.prepare('SELECT * FROM tasks ORDER BY rowid').all().map(({description,deps,...t})=>({...t,desc:description,deps:JSON.parse(deps)}))}
 validateTask(t){
  check(t&&typeof t==='object'&&Object.keys(t).sort().join(',')==='area,deps,desc,due,id,priority,status,title','Неверные поля задачи');
  check(isId(t.id)&&text(t.title,140)&&text(t.desc,3000,true)&&statuses.includes(t.status)&&priorities.includes(t.priority)&&areas.includes(t.area),'Некорректная задача');
  check(t.due===''||typeof t.due==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(t.due)&&!isNaN(Date.parse(t.due))&&new Date(t.due+'T00:00:00Z').toISOString().slice(0,10)===t.due,'Неверная дата');
  check(Array.isArray(t.deps)&&t.deps.length<=20&&t.deps.every(isId)&&new Set(t.deps).size===t.deps.length&&!t.deps.includes(t.id),'Неверные зависимости');
  const map=new Map(this.tasks().map(x=>[x.id,x]));check(map.has(t.id)||map.size<300,'Лимит задач');map.set(t.id,t);
  for(const id of t.deps)check(map.has(id),'Зависимость не найдена');
  const seen=new Set(),active=new Set();function visit(id){if(active.has(id))fail(409,'Циклическая зависимость');if(seen.has(id))return;active.add(id);for(const d of map.get(id).deps)visit(d);active.delete(id);seen.add(id)}for(const id of map.keys())visit(id);
 }
 initialState(body){const {EditorState,history,historyField}=this.cm;return EditorState.create({doc:body,extensions:[history()]}).toJSON({history:historyField})}
 normalizeState(s){
  check(s&&Object.keys(s).sort().join(',')==='doc,history,selection'&&text(s.doc,100000,true)&&s.selection&&s.history&&Array.isArray(s.history.done)&&Array.isArray(s.history.undone)&&s.history.done.length+s.history.undone.length<=1000,'Некорректное состояние редактора');
  const raw=stable(s);if(Buffer.byteLength(raw)>700000)fail(413,'История превышает лимит');
  try{const {EditorState,history,historyField}=this.cm,fields={history:historyField},out=JSON.parse(stable(EditorState.fromJSON(s,{extensions:[history()]},fields).toJSON(fields)));require('node:assert/strict').deepEqual(out,JSON.parse(raw))}catch{fail(400,'Несовместимая история редактора')}
  return raw;
 }
 newDoc(id,title,kind,body=''){check(isId(id)&&text(title,100)&&areas.includes(kind)&&text(body,100000,true),'Некорректный документ');check(this.db.prepare('SELECT count(*) n FROM documents').get().n<50,'Лимит документов');this.db.prepare('INSERT INTO documents VALUES(?,?,?,1)').run(id,title,kind);this.writeVersion(id,1,null,'Начальная версия',stable(this.initialState(body)))}
 writeVersion(id,rev,restored,label,raw){this.db.prepare('INSERT INTO versions VALUES(?,?,?,?,?,?,?)').run(id,rev,restored,label,new Date().toISOString(),raw,sha(raw))}
 version(id,rev){check(isId(id)&&Number.isSafeInteger(rev)&&rev>=1,'Некорректная версия');const r=this.db.prepare('SELECT * FROM versions WHERE doc=? AND rev=?').get(id,rev);if(!r)fail(404,'Версия не найдена');if(sha(r.state)!==r.hash)throw Error('Document checksum mismatch');return {...r,state:JSON.parse(r.state)}}
 docs(){return this.db.prepare('SELECT * FROM documents ORDER BY rowid').all()}
 document(id){check(isId(id),'Некорректный документ');const d=this.db.prepare('SELECT * FROM documents WHERE id=?').get(id);if(!d)fail(404,'Документ не найден');return {...d,current:this.version(id,d.head),versions:this.db.prepare('SELECT rev,restored,label,created,hash FROM versions WHERE doc=? ORDER BY rev DESC').all(id)}}
 snapshot(){return {...this.meta(),tasks:this.tasks(),documents:this.docs(),activity:this.db.prepare('SELECT * FROM activity ORDER BY rev DESC LIMIT 100').all()}}
 search(q){check(text(q,120,true),'Некорректный поиск');const words=q.toLocaleLowerCase('ru').trim().split(/\s+/).filter(Boolean);if(!words.length)return [];const found=[];const score=s=>words.every(w=>s.toLocaleLowerCase('ru').includes(w));for(const t of this.tasks())if(score(t.title+' '+t.desc+' '+t.area))found.push({type:'task',id:t.id,title:t.title,detail:t.area+' · '+t.desc.slice(0,100)});for(const d of this.docs()){const v=this.version(d.id,d.head);if(score(d.title+' '+v.state.doc))found.push({type:'doc',id:d.id,title:d.title,detail:d.kind+' · '+v.state.doc.replace(/\s+/g,' ').slice(0,100)})}return found.slice(0,30)}
 receipt(op){check(isId(op),'Неверный идентификатор');return this.db.prepare('SELECT rev FROM receipts WHERE op=?').get(op)||null}
 apply(b){
  check(b&&Object.keys(b).sort().join(',')==='base,kind,op,payload'&&isId(b.op)&&Number.isSafeInteger(b.base)&&b.base>=1&&['task','new-doc','save-doc','restore-doc'].includes(b.kind)&&b.payload&&typeof b.payload==='object','Некорректная операция');
  const hash=sha(stable([b.base,b.kind,b.payload])),db=this.db;db.exec('BEGIN IMMEDIATE');
  try{
   const prior=db.prepare('SELECT * FROM receipts WHERE op=?').get(b.op);
   if(prior){if(prior.digest!==hash)fail(409,'Идентификатор уже использован для другой операции');db.exec('COMMIT');return {replayed:true,rev:prior.rev}}
   const meta=this.meta();if(meta.rev!==b.base)fail(409,'Рабочее пространство изменилось. Обновите данные.');check(meta.rev<10000,'Лимит операций');
   const p=b.payload;let label;
   if(b.kind==='task'){this.validateTask(p);this.writeTask(p);label=p.title}
   if(b.kind==='new-doc'){check(Object.keys(p).sort().join(',')==='id,kind,title','Некорректный документ');check(!this.docs().some(d=>d.id===p.id),'Документ уже существует');this.newDoc(p.id,p.title,p.kind);label=p.title}
   if(b.kind==='save-doc'||b.kind==='restore-doc'){
    const restore=b.kind==='restore-doc';check(Object.keys(p).sort().join(',')===(restore?'doc,head,label,target':'doc,head,label,state')&&isId(p.doc)&&Number.isSafeInteger(p.head)&&text(p.label,100),'Некорректная контрольная точка');
    const d=this.document(p.doc);if(d.head!==p.head)fail(409,'Документ изменён другим окном');check(d.head<200,'Лимит версий документа');
    const raw=restore?stable(this.version(p.doc,p.target).state):this.normalizeState(p.state);
    this.writeVersion(p.doc,d.head+1,restore?p.target:null,p.label,raw);db.prepare('UPDATE documents SET head=? WHERE id=?').run(d.head+1,p.doc);label=d.title+' · '+p.label;
   }
   const rev=meta.rev+1;db.prepare('UPDATE meta SET rev=? WHERE id=1').run(rev);db.prepare('INSERT INTO receipts VALUES(?,?,?)').run(b.op,hash,rev);db.prepare('INSERT INTO activity VALUES(?,?,?,?)').run(rev,b.kind,label,new Date().toISOString());db.exec('COMMIT');return {replayed:false,rev}
  }catch(e){try{db.exec('ROLLBACK')}catch{};throw e}
 }
 backup(){const db=this.db;db.exec('BEGIN');try{const data={format:'atlas-workspace-1',...this.snapshot(),documents:this.docs().map(d=>({...d,versions:this.db.prepare('SELECT rev FROM versions WHERE doc=? ORDER BY rev').all(d.id).map(r=>this.version(d.id,r.rev))}))};const payload=stable(data);if(Buffer.byteLength(payload)>32*1024*1024)fail(413,'Архив слишком большой');db.exec('COMMIT');return {sha256:sha(payload),data}}catch(e){try{db.exec('ROLLBACK')}catch{};throw e}}
 close(){this.db.close()}
}
module.exports={Store,Failure,sha};
