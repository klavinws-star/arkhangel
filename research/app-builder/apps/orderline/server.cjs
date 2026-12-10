'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),crypto=require('node:crypto'),os=require('node:os');const {open}=require('./db.cjs');
function create(file,opts={}){
 const app=open(file,opts),sessions=new Map(),html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
 const server=http.createServer(async(req,res)=>{
  const origin='http://127.0.0.1:'+server.address().port;
  const send=(code,data,type='application/json; charset=utf-8')=>{res.writeHead(code,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'"});res.end(type.startsWith('application/json')?JSON.stringify(data):data)};
  if(req.headers.host!==origin.slice(7)||req.headers['sec-fetch-site']==='cross-site')return send(403,{code:'DENIED'});
  if(req.method==='GET'&&req.url==='/'){if(sessions.size>=50)sessions.delete(sessions.keys().next().value);const token=crypto.randomBytes(32).toString('hex');sessions.set(token,{plan:null});return send(200,html.replace('__TOKEN__',token),'text/html; charset=utf-8')}
  const session=sessions.get(req.headers['x-orderline-token']);if(!session||(req.headers.origin&&req.headers.origin!==origin))return send(403,{code:'DENIED'});
  try{
   if(req.method==='GET'&&req.url==='/api/orders')return send(200,app.all());
   if(req.method==='GET'&&req.url.startsWith('/api/receipt/'))return send(200,app.receipt(req.url.slice(13)));
   if(req.method==='GET'&&req.url==='/api/export')return send(200,app.exportCSV(),'text/csv; charset=utf-8');
   if(req.method!=='POST'||req.headers.origin!==origin||!String(req.headers['content-type']).startsWith('application/json'))return send(403,{code:'DENIED'});
   const chunks=[];let total=0;for await(const c of req){total+=c.length;if(total>800000)return send(413,{code:'LIMIT'});chunks.push(c)}
   const b=JSON.parse(Buffer.concat(chunks).toString('utf8'));if(!b||typeof b!=='object'||Array.isArray(b))throw Error('Invalid body');
   let result;switch(req.url){
   case '/api/add':result=app.add(b.key,b.order);break;case '/api/edit':result=app.update(b.key,b.order);break;
   case '/api/preview':{session.plan=null;const plan=app.preview(b.csv);session.plan={id:crypto.randomUUID(),csv:b.csv,digest:plan.digest};result={...plan,id:session.plan.id};break}
   case '/api/cancel':session.plan=null;result={cancelled:true};break;
   case '/api/commit':{const p=session.plan;if(!p||b.id!==p.id)throw Object.assign(Error('Preview required in this session'),{code:'STALE'});result=app.commit(b.key,p.csv,p.digest);session.plan=null;break}
   default:return send(404,{code:'NOT_FOUND'});}
   return send(200,result);
  }catch(e){const codes=['INPUT','LIMIT','CONFLICT','STALE','SCHEMA'];return send(409,{code:codes.includes(e.code)?e.code:'ERROR',message:codes.includes(e.code)?e.message:'Operation not confirmed; check receipt before retrying'})}
 });server.requestTimeout=15000;return {app,server,close:()=>new Promise(r=>server.close(()=>{app.close();r()}))};
}
function seed(app){const items=[['OL-1048','Мастерская Север','Комплект полок',2,'4800','work'],['OL-1047','Студия Линия','Настольный органайзер',6,'950','new'],['OL-1046','Книжный дом','Стеллаж',1,'12000','done'],['OL-1045','Артель','Подставка для книг',4,'1250','work'],['OL-1044','Лесная лавка','Витрина',1,'18500','new'],['OL-1043','Дом и сад','Деревянный ящик',5,'790','done'],['OL-1042','Маяк','Образец изделия',1,'500','cancelled']];for(const [reference,customer,item,quantity,unit_price,status] of items)app.add(crypto.randomUUID(),{reference,customer,item,quantity,unit_price,status})}
if(require.main===module){const parent=fs.realpathSync(process.argv[2]||os.tmpdir()),root=process.argv[3]?fs.realpathSync(process.argv[3]):fs.mkdtempSync(path.join(parent,'orderline-'));if(path.dirname(root)!==parent||!path.basename(root).startsWith('orderline-'))throw Error('Dedicated workspace required');const file=path.join(root,'orders.db');if(process.argv[3]&&!fs.existsSync(file))throw Error('Existing database required');for(const suffix of ['','-wal','-shm','-journal'])if(fs.existsSync(file+suffix)){const s=fs.lstatSync(file+suffix);if(!s.isFile()||s.isSymbolicLink()||s.nlink!==1)throw Error('Unsafe database file')};const instance=create(file);if(!process.argv[3])seed(instance.app);instance.server.on('error',e=>{console.error(e.message);instance.app.close();process.exitCode=1});instance.server.listen(18745,'127.0.0.1',()=>console.log('ORDERLINE http://127.0.0.1:18745/\nWORKSPACE '+root));process.on('SIGINT',()=>instance.close().then(()=>process.exit(0)))}
module.exports={create,seed};
