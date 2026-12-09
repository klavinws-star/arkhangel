'use strict';
// Local owner-visible QA panel. No arbitrary commands, paths or model endpoint.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {randomBytes,timingSafeEqual}=require('node:crypto');
const {Coordinator}=require('./coordinator.cjs');
const {runFixture}=require('./native-bridge.cjs');
const {runPaint}=require('./paint-runner.cjs');
const CATALOG=Object.freeze({
 'paint-fixture':Object.freeze({resource:'browser:offline',title:'Offline Paint',skill:'arkhangel.paint-fixture 0.1.0',workspace:'browser-offline'}),
 'native-check':Object.freeze({mode:'normal',deadlineMs:2000,resource:'native:fixture',title:'Native verification'}),
 'native-timeout':Object.freeze({mode:'tree',deadlineMs:3000,resource:'native:fixture',title:'Owned tree / timeout'}),
 'native-cancel':Object.freeze({mode:'tree',deadlineMs:9000,resource:'native:fixture',title:'Owned tree / cancellation'})
});
async function openManager({db,helper,approvedHash,port=0}){
 if(!path.isAbsolute(helper)||!(/^[a-f0-9]{64}$/.test(approvedHash)))throw Error('reviewed absolute helper required');
 if(!path.isAbsolute(db))throw Error('absolute QA database required');
 // One owner for this explicitly provisioned lab database. A stale marker is
 // deliberately fail-closed after a crash. Never remove it automatically.
 const parent=path.dirname(db);
 if(fs.realpathSync.native(parent).toLowerCase()!==path.resolve(parent).toLowerCase())throw Error('canonical QA directory required');
 if(fs.existsSync(db)){const st=fs.lstatSync(db);if(!st.isFile()||st.isSymbolicLink()||st.nlink!==1)throw Error('invalid QA database')}
 const marker=db+'.owner';
 let lock=fs.openSync(marker,'wx',0o600),c;
 const release=()=>{if(lock!==null){fs.closeSync(lock);lock=null;fs.unlinkSync(marker)}};
 try{c=new Coordinator(db,{maxActive:2})}catch(e){release();throw e}
 const session=randomBytes(32).toString('hex'),active=new Map(),faults=new Set();
 const html=fs.readFileSync(path.join(__dirname,'task-manager.html'));
 const js=fs.readFileSync(path.join(__dirname,'task-manager-ui.js'));
 let enabled=false,closing=false;
 const list=()=>c.db.prepare('SELECT id,kind,resources,state,result,created FROM tasks ORDER BY created DESC,rowid DESC LIMIT 200').all().map(t=>({...t,resources:JSON.parse(t.resources),title:CATALOG[t.kind]?.title||t.kind,skill:CATALOG[t.kind]?.skill||null,workspace:CATALOG[t.kind]?.workspace||'native-fixture',needsReview:faults.has(t.id)||(['running','cancel_requested','uncertain'].includes(t.state)&&!active.has(t.id)),history:c.history(t.id)}));
 function pump(){
  if(!enabled||closing)return;
  for(;;){
   const job=c.claim();if(!job)return;
   const descriptor=Object.hasOwn(CATALOG,job.kind)?CATALOG[job.kind]:null;
   if(!descriptor||JSON.stringify(job.resources)!==JSON.stringify([descriptor.resource])){faults.add(job.id);continue}
   const abort=new AbortController();active.set(job.id,abort);
   Promise.resolve().then(()=>job.kind==='paint-fixture'?runPaint({coordinator:c,job,signal:abort.signal}):runFixture({coordinator:c,job,helper,approvedHash,mode:descriptor.mode,deadlineMs:descriptor.deadlineMs,signal:abort.signal}))
    .catch(()=>faults.add(job.id)).finally(()=>{active.delete(job.id);try{pump()}catch{enabled=false}});
  }
 }
 const reply=(res,code,data,type='application/json; charset=utf-8')=>{res.writeHead(code,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",'Referrer-Policy':'no-referrer'});res.end(type.startsWith('application/json')?JSON.stringify(data):data)};
 const auth=req=>{const h=Buffer.from(req.headers.authorization||'');const expected=Buffer.from('Bearer '+session);return h.length===expected.length&&timingSafeEqual(h,expected)};
 const read=async req=>{let b='';for await(const chunk of req){b+=chunk;if(Buffer.byteLength(b)>2048)throw Error('body too large')}return JSON.parse(b||'{}')};
 const server=http.createServer(async(req,res)=>{
  try{
   if(closing)return reply(res,503,{error:'panel closing'});
   const host='127.0.0.1:'+server.address().port;
   if(req.headers.host!==host)return reply(res,403,{error:'host denied'});
   if(req.method==='GET'&&req.url==='/')return reply(res,200,html,'text/html; charset=utf-8');
   if(req.method==='GET'&&req.url==='/ui.js')return reply(res,200,js,'text/javascript; charset=utf-8');
   if(!auth(req))return reply(res,401,{error:'owner session required'});
   if(req.method==='GET'&&req.url==='/api/tasks')return reply(res,200,{enabled,tasks:list(),catalog:Object.keys(CATALOG)});
   if(req.method!=='POST'||req.headers.origin!=='http://'+host||req.headers['content-type']!=='application/json')return reply(res,403,{error:'request denied'});
   const b=await read(req);
   if(req.url==='/api/resume'&&Object.keys(b).length===0){enabled=true;pump();return reply(res,200,{ok:true})}
   if(req.url==='/api/tasks'&&Object.keys(b).length===1&&Object.hasOwn(CATALOG,b.kind)){
    if(list().length>=200)return reply(res,409,{error:'QA task limit reached'});
    const t=c.enqueue({kind:b.kind,resources:[CATALOG[b.kind].resource]});enabled=true;pump();return reply(res,201,{id:t.id});
   }
   if(req.url==='/api/cancel'&&Object.keys(b).length===1&&typeof b.id==='string'&&c.get(b.id)){
    const t=c.get(b.id);
    if(t.state==='queued')c.cancel(b.id);
    else if(active.has(b.id)){c.cancel(b.id);active.get(b.id).abort()}
    else return reply(res,409,{error:'not an owned active task'});
    return reply(res,200,{ok:true});
   }
   return reply(res,400,{error:'invalid request'});
  }catch{if(!res.headersSent)reply(res,400,{error:'request failed'});else res.end()}
 });
 server.requestTimeout=5000;server.headersTimeout=5000;
 try{await new Promise((ok,fail)=>{server.once('error',fail);server.listen(port,'127.0.0.1',ok)})}catch(e){c.close();release();throw e}
 return {url:'http://127.0.0.1:'+server.address().port,session,async close(){
  closing=true;enabled=false;for(const a of active.values())a.abort();
  const until=Date.now()+15000;while(active.size&&Date.now()<until)await new Promise(r=>setTimeout(r,25));
  if(active.size)throw Error('owned work not confirmed stopped');
  await new Promise(r=>server.close(r));c.close();release();
 }};
}
if(require.main===module){
 const db=process.env.ARK_QA_DB,helper=process.env.ARK_OWNED_FIXTURE,approvedHash=process.env.ARK_OWNED_FIXTURE_SHA;
 if(!db||!path.isAbsolute(db))throw Error('explicit absolute QA database required');
 openManager({db,helper,approvedHash}).then(m=>{
  console.log('QA panel: '+m.url+' (open manually). Owner session code: '+m.session);
  let stop=false;const close=async()=>{if(stop)return;stop=true;try{await m.close()}catch{process.exitCode=1}};
  process.on('SIGINT',close);process.on('SIGTERM',close);
 }).catch(e=>{console.error(e.message);process.exitCode=1});
}
module.exports={openManager};
