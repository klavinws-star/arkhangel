'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),{randomBytes,timingSafeEqual}=require('node:crypto'),{Store,Failure}=require('./store.cjs');
async function start({workspace,deps,port=0}){
 const store=new Store(workspace,deps),secret=randomBytes(32).toString('hex'),files=new Map([['/',['index.html','text/html; charset=utf-8']],['/style.css',['style.css','text/css; charset=utf-8']],['/app.js',['app.js','application/javascript; charset=utf-8']]].map(([url,[file,type]])=>[url,{data:fs.readFileSync(path.join(__dirname,file)),type}]));
 let origin;
 const send=(res,status,x)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(x))};
 const valid=req=>{const a=Buffer.from(String(req.headers['x-atlas-session']||'')),b=Buffer.from(secret);return a.length===b.length&&timingSafeEqual(a,b)};
 async function body(req){if(req.headers['content-type']!=='application/json')throw new Failure(415,'Требуется JSON');let n=0,a=[];for await(const c of req){n+=c.length;if(n>800000)throw new Failure(413,'Запрос слишком большой');a.push(c)}try{return JSON.parse(Buffer.concat(a).toString('utf8'))}catch{throw new Failure(400,'Неверный JSON')}}
 const server=http.createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; img-src 'self' blob: data:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
  try{
   if(req.headers.host!==new URL(origin).host||(req.headers.origin&&req.headers.origin!==origin)||req.headers['sec-fetch-site']==='cross-site')return send(res,403,{error:'Запрещён источник'});
   const u=new URL(req.url,origin),p=u.pathname;
   if(req.method==='GET'&&files.has(req.url)){const f=files.get(req.url);res.writeHead(200,{'Content-Type':f.type});return res.end(f.data)}
   if(req.method==='GET'&&p==='/api/session')return send(res,200,{session:secret,workspace:store.meta().workspace});
   if(!valid(req))return send(res,401,{error:'Сеанс не подтверждён'});
   if(req.method==='GET'&&p==='/api/state')return send(res,200,store.snapshot());
   if(req.method==='GET'&&p==='/api/search')return send(res,200,{results:store.search(u.searchParams.get('q')||'')});
   if(req.method==='GET'&&p==='/api/backup')return send(res,200,store.backup());
   let m;if(req.method==='GET'&&(m=/^\/api\/doc\/([a-zA-Z0-9-]+)$/.exec(p)))return send(res,200,store.document(m[1]));
   if(req.method==='GET'&&(m=/^\/api\/doc\/([a-zA-Z0-9-]+)\/(\d+)$/.exec(p)))return send(res,200,store.version(m[1],Number(m[2])));
   if(req.method==='GET'&&(m=/^\/api\/receipt\/([a-zA-Z0-9-]+)$/.exec(p))){const r=store.receipt(m[1]);return send(res,r?200:404,r||{error:'Квитанция не найдена'})}
   if(req.method==='POST'&&p==='/api/mutate'){if(req.headers.origin!==origin)return send(res,403,{error:'Неверный источник операции'});return send(res,200,store.apply(await body(req)))}
   return send(res,404,{error:'Не найдено'});
  }catch(e){if(!res.headersSent)send(res,e instanceof Failure?e.status:500,{error:e instanceof Failure?e.message:'Результат не подтверждён. Проверьте квитанцию.'});else res.end()}
 });
 server.requestTimeout=10000;server.headersTimeout=5000;
 try{await new Promise((ok,bad)=>{server.once('error',bad);server.listen(port,'127.0.0.1',ok)})}catch(e){store.close();throw e}
 origin='http://127.0.0.1:'+server.address().port;
 return {origin,store,async close(){await new Promise(ok=>server.close(ok));store.close()}}
}
if(require.main===module){const [workspace,deps,port='0']=process.argv.slice(2);start({workspace,deps,port:Number(port)}).then(a=>{console.log(a.origin);const stop=()=>a.close().then(()=>process.exit(0));process.on('SIGINT',stop);process.on('SIGTERM',stop)}).catch(e=>{console.error(e.message);process.exitCode=1})}
module.exports={start};
