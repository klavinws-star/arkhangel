'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),{randomBytes,timingSafeEqual}=require('node:crypto'),{RevisionStore,Rejected}=require('./store.cjs');
const {editorValidator}=require('./editor-validator.cjs');
const initial={doc:'# Project notes\n\n## Current objective\nRecord a reproducible decision, then save a named revision.\n\n## Next steps\n- Review the evidence.\n- Capture changes before restoring a previous version.\n',selection:{ranges:[{anchor:0,head:0}],main:0},history:{done:[],undone:[]}};
async function start({workspace,assets,port=0}){
 if(!Number.isSafeInteger(port)||port<0||port>65535)throw Error('Invalid loopback port');
 const store=new RevisionStore(path.join(workspace,'revisions.sqlite'),initial,editorValidator(assets)),secret=randomBytes(32).toString('hex');
 const staticFiles=new Map([['/',{body:fs.readFileSync(path.join(__dirname,'index.html')),type:'text/html; charset=utf-8'}],['/style.css',{body:fs.readFileSync(path.join(__dirname,'style.css')),type:'text/css; charset=utf-8'}],['/app.js',{body:fs.readFileSync(path.join(assets,'app.js')),type:'application/javascript; charset=utf-8'}]]);
 let origin;
 const send=(res,status,data)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(data))};
 function authorized(req){const h=Buffer.from(String(req.headers['x-revision-session']||'')),s=Buffer.from(secret);return h.length===s.length&&timingSafeEqual(h,s)}
 async function body(req){if(req.headers['content-type']!=='application/json')throw new Rejected(415,'JSON required');let bytes=0;const chunks=[];for await(const c of req){bytes+=c.length;if(bytes>800000)throw new Rejected(413,'Request too large');chunks.push(c)}try{return JSON.parse(Buffer.concat(chunks).toString('utf8'))}catch{throw new Rejected(400,'Malformed JSON')}}
 const server=http.createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; img-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
  try{
   if(req.headers.host!==new URL(origin).host||(req.headers.origin&&req.headers.origin!==origin)||req.headers['sec-fetch-site']==='cross-site')return send(res,403,{error:'Origin rejected'});
   if(req.method==='GET'&&staticFiles.has(req.url)){const f=staticFiles.get(req.url);res.writeHead(200,{'Content-Type':f.type});return res.end(f.body)}
   if(req.method==='GET'&&req.url==='/api/session')return send(res,200,{session:secret,workspaceId:store.workspaceId});
   if(!authorized(req))return send(res,401,{error:'Session required'});
   if(req.method==='GET'&&req.url==='/api/head')return send(res,200,{revision:store.get(),history:store.list()});
   if(req.method==='GET'&&/^\/api\/revision\/[1-9]\d{0,3}$/.test(req.url))return send(res,200,{revision:store.get(Number(req.url.split('/').pop()))});
   if(req.method==='GET'&&/^\/api\/receipt\/[a-f0-9-]{36}$/.test(req.url)){const x=store.receipt(req.url.split('/').pop());return send(res,x?200:404,x||{error:'No receipt observed'})}
   if(req.method==='POST'&&(req.url==='/api/save'||req.url==='/api/restore')){
    if(req.headers.origin!==origin)return send(res,403,{error:'Mutation requires same origin'});
    const result=store.mutate(await body(req),req.url.endsWith('save')?'save':'restore');return send(res,200,result);
   }
   send(res,404,{error:'Not found'});
  }catch(e){if(!res.headersSent)send(res,e instanceof Rejected?e.code:500,{error:e instanceof Rejected?e.message:'Operation not confirmed; inspect receipt before retrying'});else res.end()}
 });
 server.requestTimeout=10000;server.headersTimeout=5000;
 await new Promise((ok,fail)=>{server.once('error',fail);server.listen(port,'127.0.0.1',ok)});
 origin='http://127.0.0.1:'+server.address().port;
 return {origin,store,async close(){await new Promise(r=>server.close(r));store.close()}};
}
if(require.main===module){const [workspace,assets,port='0']=process.argv.slice(2);start({workspace,assets,port:Number(port)}).then(a=>{console.log(a.origin);const stop=()=>a.close().then(()=>process.exit(0));process.on('SIGINT',stop);process.on('SIGTERM',stop)}).catch(e=>{console.error(e.message);process.exitCode=1})}
module.exports={start,initial};
