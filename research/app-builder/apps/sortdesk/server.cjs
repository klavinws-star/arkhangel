'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),crypto=require('node:crypto'),os=require('node:os');
const {engine,createWorkspace,MAX}=require('./engine.cjs');
function makeServer(root,opts={}){
 const app=engine(root,opts),token=crypto.randomBytes(32).toString('hex'),html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8').replace('__TOKEN__',token);
 const server=http.createServer(async(req,res)=>{
  const send=(status,body,type='application/json; charset=utf-8')=>{res.writeHead(status,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'"});res.end(type.startsWith('application/json')?JSON.stringify(body):body)};
  const origin='http://127.0.0.1:'+server.address().port;
  if(req.headers.host!==origin.slice(7))return send(403,{code:'DENIED'});
  if(req.method==='GET'&&req.url==='/')return send(200,html,'text/html; charset=utf-8');
  if(req.headers['x-sortdesk-token']!==token||req.headers['sec-fetch-site']==='cross-site'||(req.headers.origin&&req.headers.origin!==origin))return send(403,{code:'DENIED'});
  try{
   if(req.method==='GET'&&req.url==='/api/state')return send(200,app.state());
   if(req.method!=='POST'||!['/api/import','/api/preview','/api/cancel','/api/execute','/api/undo','/api/restore','/api/retry'].includes(req.url))return send(404,{code:'NOT_FOUND'});
   if(req.headers.origin!==origin||!String(req.headers['content-type']).startsWith('application/json'))return send(403,{code:'DENIED'});
   const chunks=[];let total=0;for await(const chunk of req){total+=chunk.length;if(total>MAX*2){send(413,{code:'LIMIT'});return}chunks.push(chunk)}
   const b=JSON.parse(Buffer.concat(chunks).toString('utf8'));if(!b||typeof b!=='object'||Array.isArray(b))throw Error('Invalid request');
   let result;switch(req.url){
    case '/api/import':if(typeof b.data!=='string'||b.data.length>Math.ceil(MAX/3)*4||!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(b.data))throw Error('Invalid data');result=app.add(b.name,Buffer.from(b.data,'base64'));break;
    case '/api/preview':result=app.preview(b.names);break;case '/api/cancel':result=app.cancel();break;case '/api/execute':result=app.execute(b.id);break;case '/api/undo':result=app.undo(b.id);break;case '/api/restore':result=app.restore(b.id);break;case '/api/retry':result=app.retry(b.id);break;
   }send(200,result);
  }catch(e){const codes=['LIMIT','CONFLICT','SCOPE','INPUT','STALE','VERIFY','PENDING'];send(409,{code:codes.includes(e.code)?e.code:'ERROR',message:codes.includes(e.code)?e.message:'Operation failed; files retained'})}
 });
 server.requestTimeout=15000;return {server,app,token};
}
function seed(app){for(const [n,b] of Object.entries({'brief.txt':'Project outline','budget.csv':'item,cost\nnotebook,8','cover.svg':'<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><rect width="32" height="32" fill="#6ba6ff"/></svg>','notes.md':'# Notes\nResearch workspace','sample.json':'{"demo":true}','draft.html':'<!doctype html><title>Demo</title>'}))app.add(n,Buffer.from(b))}
if(require.main===module){
 const parent=process.argv[2]||os.tmpdir();const root=process.argv[3]?fs.realpathSync(process.argv[3]):createWorkspace(parent);if(path.dirname(root)!==fs.realpathSync(parent)||!path.basename(root).startsWith('sortdesk-'))throw Error('Workspace must be a Sortdesk child of parent');
 const lock=path.join(root,'.server.lock'),fd=fs.openSync(lock,'wx');fs.writeFileSync(fd,String(process.pid));fs.closeSync(fd);
 const release=()=>{try{if(fs.readFileSync(lock,'utf8')===String(process.pid))fs.unlinkSync(lock)}catch{}};
 process.on('exit',release);for(const s of ['SIGINT','SIGTERM'])process.on(s,()=>process.exit(0));
 const {server,app}=makeServer(root);if(!process.argv[3])seed(app);server.on('error',e=>{console.error(e.message);process.exit(1)});server.listen(18744,'127.0.0.1',()=>console.log('SORTDESK http://127.0.0.1:18744/\nWORKSPACE '+root));
}
module.exports={makeServer,seed};
