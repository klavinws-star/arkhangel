'use strict';
const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {spawn,spawnSync}=require('node:child_process'),{once}=require('node:events'),{createInterface}=require('node:readline'),{createHash}=require('node:crypto');
const sha=b=>createHash('sha256').update(b).digest('hex');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
test('actual stdio tools, guarded inventory, scoped cancellation, owner pause and EOF',async t=>{
 const dir=fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(),'ark-mcp-qa-'))),root=path.join(dir,'root'),db=path.join(dir,'state.db');
  fs.mkdirSync(root);
 const names=['README.md','WORKSPACE_REPORT_QA.md','REPORT_RECOVERY_QA.md'];
 const expected=names.map(name=>{
  const data=fs.readFileSync(path.join(__dirname,name));
  fs.writeFileSync(path.join(root,name),data,{flag:'wx'});
  return {name,bytes:data.length,sha256:sha(data)};
 });
 const base=JSON.parse(fs.readFileSync(process.env.ARK_MCP_TEST_CONFIG,'utf8').replace(/^\uFEFF/,''));
 const helper=base.inventory.helper;
 A.equal(sha(fs.readFileSync(helper)),base.inventory.sha256);
 const p=spawnSync(helper,['--inspect-root'],{input:JSON.stringify({root}),encoding:'utf8',windowsHide:true,timeout:5000});
 A.equal(p.status,0);const {rootPin}=JSON.parse(p.stdout);
 const config={...base,db,inventory:{...base.inventory,root,rootPin,names}};
 const file=path.join(dir,'config.json');fs.writeFileSync(file,JSON.stringify(config));
 let active=null;
 t.after(async()=>{if(active){active.stdin.end();await active.exit}fs.rmSync(dir,{recursive:true,force:true})});
 async function start(){
  const child=spawn(process.execPath,[path.join(__dirname,'mcp-qa.cjs'),file,'--owner-allow-read-only'],{stdio:['pipe','pipe','pipe'],windowsHide:true});
  child.stderr.resume();child.stdin.on('error',()=>{});
  const exit=once(child,'exit');child.exit=exit;active=child;
  const lines=createInterface({input:child.stdout})[Symbol.asyncIterator]();let seq=0;
  async function send(method,params){
   const id=++seq;child.stdin.write(JSON.stringify({jsonrpc:'2.0',id,method,params})+'\n');
   let timer;
   const line=await Promise.race([lines.next(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('MCP response timeout')),8000)})]).finally(()=>clearTimeout(timer));
   A(!line.done);const response=JSON.parse(line.value);A.equal(response.id,id);return response;
  }
  async function call(name,args={}){
   const r=await send('tools/call',{name,arguments:args});A(!r.error,JSON.stringify(r.error));A.equal(r.result.isError,false);return JSON.parse(r.result.content[0].text);
  }
  A.equal((await send('tools/list',{})).error.code,-32000);
  A.equal((await send('initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'qa-test',version:'1'}})).result.protocolVersion,'2025-11-25');
  child.stdin.write(JSON.stringify({jsonrpc:'2.0',method:'notifications/initialized'})+'\n');
  const list=await send('tools/list',{});A.equal(list.result.tools.length,5);
  async function close(){child.stdin.end();let timer;const r=await Promise.race([exit,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('EOF close timeout')),20000)})]).finally(()=>clearTimeout(timer));A.equal(r[0],0);active=null}
  return {send,call,close};
 }
 let m=await start();
 A.equal((await m.send('tools/call',{name:'qa_inventory',arguments:{path:'any'}})).error.code,-32602);
 A.equal((await m.send('tools/call',{name:'shell',arguments:{}})).error.code,-32602);
 A.equal((await m.send('tools/call',{name:'qa_cancel',arguments:{id:'not-owned'}})).error.code,-32602);
 const {id}=await m.call('qa_inventory');
 let completed;for(let i=0;i<100;i++){const rows=await m.call('qa_tasks');completed=rows.tasks.find(x=>x.id===id);if(completed.state==='succeeded')break;A(!completed.needsReview);await wait(100)}
 A.equal(completed.state,'succeeded');A.equal(completed.receipt.rootPin,rootPin);A.deepEqual(completed.receipt.files,expected);
 A.equal((await m.call('qa_status')).taskCount,1);
 await m.call('qa_stop');await m.close();
 m=await start();
 A.equal((await m.call('qa_status')).enabled,false);
 A.equal((await m.send('tools/call',{name:'qa_cancel',arguments:{id}})).error.code,-32602);
 const next=await m.call('qa_inventory');await wait(700);
 const rows=await m.call('qa_tasks');A.equal(rows.tasks.find(x=>x.id===next.id).waitReason,'owner-paused');
 await m.call('qa_cancel',{id:next.id});A.equal((await m.call('qa_tasks')).tasks.find(x=>x.id===next.id).state,'cancelled');
 await m.close();
 const denied=spawnSync(process.execPath,[path.join(__dirname,'mcp-qa.cjs'),file],{encoding:'utf8',windowsHide:true,timeout:5000});
 A.equal(denied.status,1);A.match(denied.stderr,/Explicit local owner launch required/);
 for(const frame of ['x'.repeat(16385),'{"jsonrpc":"2.0"']){
  const broken=spawnSync(process.execPath,[path.join(__dirname,'mcp-qa.cjs'),file,'--owner-allow-read-only'],{input:frame,encoding:'utf8',windowsHide:true,timeout:8000});
  A.equal(broken.status,1);A.match(broken.stderr,/Frame too large|Truncated frame/);
 }
 m=await start();A.equal((await m.call('qa_status')).taskCount,2);await m.close();
 console.log('PASS real MCP stdio client, three actual engineering documents, persisted receipt, pause, scope, frame rejection and EOF');
 console.log(JSON.stringify({verifiedFiles:expected}));
});
