'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),{Worker}=require('node:worker_threads'),{randomBytes,randomUUID}=require('node:crypto'),{open,error,digest}=require('./model.cjs');
function create(file,{workerDelay=0}={}){
 const m=open(file),sessions=new Map(),plans=new Map(),workers=new Map(),html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');let attempts=[],byAccount=new Map(),closing=false;
 const server=http.createServer(async(req,res)=>{
  const origin='http://127.0.0.1:'+server.address().port;
  const send=(code,data,extra={})=>{res.writeHead(code,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",...extra});res.end(typeof data==='string'?data:JSON.stringify(data))};
  if(req.headers.host!==origin.slice(7)||req.headers['sec-fetch-site']==='cross-site')return send(403,{code:'DENIED'});
  if(req.method==='GET'&&req.url==='/')return send(200,html,{'Content-Type':'text/html; charset=utf-8'});
  const sid=(req.headers.cookie||'').match(/(?:^|; )wb=([a-f0-9]{64})(?:;|$)/)?.[1],session=sid&&sessions.get(digest(sid));const u=session&&session.expiry>Date.now()?session.user:null;
  try{
   if(closing)error('LIMIT','Сервер завершает работу');
   if(req.method==='GET'){
    if(!u)error('AUTH','Войдите в систему');
    if(req.url==='/api/me')return send(200,u);
    if(req.url==='/api/projects')return send(200,m.projects(u.id));
    if(req.url==='/api/jobs')return send(200,m.jobs(u.id));
    if(req.url.startsWith('/api/project/'))return send(200,m.detail(u.id,req.url.slice(13)));
    if(req.url.startsWith('/api/receipt/'))return send(200,m.receipt(u.id,req.url.slice(13)));
    if(req.url.startsWith('/api/download/')){const j=m.job(u.id,req.url.slice(14));if(j.state!=='done'||digest(j.payload)!==j.hash)error('CONFLICT','Копия не готова');return send(200,j.payload,{'Content-Type':'application/json; charset=utf-8','Content-Disposition':'attachment; filename="workbench-backup.json"'})}
    return send(404,{code:'NOT_FOUND'});
   }
   if(req.method!=='POST'||req.headers.origin!==origin||!String(req.headers['content-type']).startsWith('application/json'))return send(403,{code:'DENIED'});
   const chunks=[];let n=0;for await(const c of req){n+=c.length;if(n>6_000_000)return send(413,{code:'LIMIT'});chunks.push(c)}
   const b=JSON.parse(Buffer.concat(chunks).toString('utf8'));if(!b||typeof b!=='object'||Array.isArray(b))error('INPUT','Некорректный запрос');
   if(req.url==='/api/login'){const now=Date.now(),bucket=typeof b.name==='string'&&/^[a-z][a-z0-9_]{2,23}$/.test(b.name)?b.name:'!invalid';attempts=attempts.filter(t=>now-t<60000);for(const [k,v] of byAccount){const fresh=v.filter(t=>now-t<60000);if(fresh.length)byAccount.set(k,fresh);else byAccount.delete(k)}const local=byAccount.get(bucket)||[];if(attempts.length>=60||local.length>=6)error('LIMIT','Слишком много попыток входа');attempts.push(now);local.push(now);byAccount.set(bucket,local);const user=m.authenticate(b.name,b.password);if(sid){sessions.delete(digest(sid));plans.delete(digest(sid))}for(const [k,s] of sessions)if(s.expiry<Date.now()){sessions.delete(k);plans.delete(k)}if(sessions.size>=40)error('LIMIT','Лимит сеансов');const token=randomBytes(32).toString('hex');sessions.set(digest(token),{user,expiry:Date.now()+3600000});return send(200,user,{'Set-Cookie':'wb='+token+'; HttpOnly; SameSite=Strict; Path=/; Max-Age=3600'})}
   if(!u||sessions.get(digest(sid))!==session||session.expiry<=Date.now())error('AUTH','Войдите в систему');
   let result;switch(req.url){
    case '/api/logout':sessions.delete(digest(sid));plans.delete(digest(sid));return send(200,{ok:true},{'Set-Cookie':'wb=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0'});
    case '/api/create':result=m.project(u.id,b.key,b.title);break;
    case '/api/save':result=m.save(u.id,b.key,b.project,b.task);break;
    case '/api/share':result=m.share(u.id,b.key,b.project,b.name,b.role);break;
    case '/api/backup':{const prior=m.receipt(u.id,b.key);if(workers.size>=2&&!prior)error('LIMIT','Два фоновых задания уже выполняются');const j=m.startJob(u.id,b.key,b.project);if(!j.snap){result={id:j.id};break}let w;try{w=new Worker(path.join(__dirname,'worker.cjs'),{workerData:{snapshot:j.snap,delay:workerDelay},resourceLimits:{maxOldGenerationSizeMb:64}})}catch(e){m.finish(j.id,'failed');throw e}const entry={w,cancel:false,payload:null,error:false};workers.set(j.id,entry);w.on('message',x=>{entry.payload=x});w.on('error',()=>{entry.error=true});w.on('exit',code=>{try{if(entry.cancel)m.finish(j.id,'cancelled');else if(code===0&&!entry.error&&typeof entry.payload?.text==='string'&&entry.payload.text.length<=5_500_000&&digest(entry.payload.text)===entry.payload.hash)m.finish(j.id,'done',entry.payload.text,entry.payload.hash);else m.finish(j.id,'failed')}finally{workers.delete(j.id)}});result={id:j.id};break}
    case '/api/cancel':{const j=m.job(u.id,b.id);const e=workers.get(j.id);if(!e||j.state!=='running')error('CONFLICT','Задание уже остановлено');e.cancel=true;await e.w.terminate();result={state:m.job(u.id,j.id).state};break}
    case '/api/preview':{const k=digest(sid);plans.delete(k);const x=m.validateBackup(b.backup);const size=Buffer.byteLength(JSON.stringify(x));if(size>5500000||[...plans.values()].reduce((n,p)=>n+p.size,0)+size>12000000)error('LIMIT','Лимит памяти предпросмотров');const id=randomUUID();plans.set(k,{id,backup:x,size});result={id,title:x.title,count:x.tasks.length};break}
    case '/api/restore':{const k=digest(sid),p=plans.get(k);if(!p||p.id!==b.id){const receipt=m.receipt(u.id,b.key);if(receipt)error('CONFLICT','Проверьте квитанцию операции');error('STALE','Нужен новый предпросмотр')}result=m.restore(u.id,b.key,p.backup);plans.delete(k);break}
    case '/api/discard':plans.delete(digest(sid));result={ok:true};break;
    default:return send(404,{code:'NOT_FOUND'});
   }return send(200,result);
  }catch(e){const codes=['INPUT','LIMIT','CONFLICT','STALE','AUTH','DENIED','SCHEMA'];const code=codes.includes(e.code)?e.code:'ERROR';return send(code==='AUTH'?401:code==='DENIED'?403:409,{code,message:code==='ERROR'?'Результат не подтверждён: проверьте состояние':e.message})}
 });server.requestTimeout=15000;
 return{m,server,close:async()=>{closing=true;for(const e of workers.values()){e.cancel=true;await e.w.terminate()}await new Promise(r=>server.close(r));m.close()}};
}
function workspace(parent){const root=fs.mkdtempSync(path.join(fs.realpathSync(parent),'workbench-'));return root}
if(require.main===module){const parent=fs.realpathSync(process.argv[2]),root=process.argv[3]?fs.realpathSync(process.argv[3]):workspace(parent);if(path.dirname(root)!==parent||!path.basename(root).startsWith('workbench-'))throw Error('Dedicated workspace required');const file=path.join(root,'workbench.db');for(const s of ['','-wal','-shm','-journal'])if(fs.existsSync(file+s)){const st=fs.lstatSync(file+s);if(!st.isFile()||st.isSymbolicLink()||st.nlink!==1)throw Error('Unsafe database')};const owner=fs.openSync(path.join(root,'owner.lock'),'wx');const release=()=>{fs.closeSync(owner);fs.unlinkSync(path.join(root,'owner.lock'))};let instance;try{instance=create(file);if(!process.argv[3]){const pw=randomBytes(15).toString('base64url'),pw2=randomBytes(15).toString('base64url');const id=instance.m.createUser('owner',pw);instance.m.createUser('reviewer',pw2);const p=instance.m.project(id,randomUUID(),'Мастерская · развитие').id;for(const [title,stage,priority] of [['Согласовать эскизы','todo','high'],['Подготовить каталог','doing','normal'],['Проверить материалы','done','normal']])instance.m.save(id,randomUUID(),p,{title,body:'Демонстрационная задача',stage,priority});instance.m.share(id,randomUUID(),p,'reviewer','viewer');fs.writeFileSync(path.join(root,'demo-credentials.txt'),'owner: '+pw+'\nreviewer: '+pw2+'\n',{flag:'wx'});}instance.server.listen(18746,'127.0.0.1',()=>console.log('WORKBENCH http://127.0.0.1:18746/\nWORKSPACE '+root));instance.server.on('error',async e=>{console.error(e.message);await instance.close();release();process.exitCode=1});process.on('SIGINT',async()=>{await instance.close();release();process.exit(0)})}catch(e){release();throw e}}
module.exports={create,workspace};
