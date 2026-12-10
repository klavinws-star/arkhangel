'use strict';
const fs=require('node:fs'),path=require('node:path'),A=require('node:assert/strict');
const {spawn,spawnSync}=require('node:child_process'),{once}=require('node:events'),{createInterface}=require('node:readline'),{createHash}=require('node:crypto');
const delay=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const base=process.env.ARK_LOCAL_PREVIEW;
 const cfg=JSON.parse(fs.readFileSync(path.join(base,'owner-config.json'),'utf8'));
 const manager=JSON.parse(fs.readFileSync(cfg.managerConfig,'utf8'));
 const exe=path.join(base,'ArkhangelPanel-task-qa.exe');
 const helper=path.join(base,'LocalPluginPanelQA.exe');
 const pid=process.env.ARK_LOCAL_PANEL_PID;
 const c=spawn(process.execPath,[path.join(__dirname,'mcp-local-plugin.cjs'),cfg.pluginPipe],{stdio:['pipe','pipe','pipe'],windowsHide:true});
 const exit=once(c,'exit');c.stderr.resume();c.stdin.on('error',()=>{});
 const lines=createInterface({input:c.stdout})[Symbol.asyncIterator]();let seq=0,paused=false;
 async function send(method,params){
  const id=++seq;c.stdin.write(JSON.stringify({jsonrpc:'2.0',id,method,params})+'\n');
  let timer;const line=await Promise.race([lines.next(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('MCP response timeout')),8000)})]).finally(()=>clearTimeout(timer));
  A(!line.done);const response=JSON.parse(line.value);A.equal(response.id,id);return response;
 }
 async function call(name,args={}){
  const r=await send('tools/call',{name:'direct_pc_qa_'+name,arguments:args});
  A(!r.error,JSON.stringify(r.error));A.equal(r.result.isError,false,JSON.stringify(r.result));return JSON.parse(r.result.content[0].text);
 }
 function owner(action){const p=spawnSync(helper,[action,exe,pid],{encoding:'utf8',windowsHide:true,timeout:16000});A.equal(p.status,0,p.stderr||p.error?.message)}
 try{
  A.equal((await send('initialize',{protocolVersion:'2025-03-26',capabilities:{},clientInfo:{name:'local-plugin-qa',version:'1'}})).result.protocolVersion,'2025-03-26');
  c.stdin.write(JSON.stringify({jsonrpc:'2.0',method:'notifications/initialized'})+'\n');
  const list=(await send('tools/list',{})).result.tools;
  A.deepEqual(list.map(t=>t.name),['direct_pc_qa_inventory','direct_pc_qa_tasks','direct_pc_qa_cancel']);
  A.equal((await send('tools/call',{name:'direct_pc_qa_inventory',arguments:{path:'arbitrary'}})).error.code,-32602);
  A.equal((await send('tools/call',{name:'direct_pc_run_powershell',arguments:{}})).error.code,-32602);
  const requestId='0123456789abcdef0123456789abcdef';
  const first=await call('inventory',{requestId}),second=await call('inventory',{requestId});
  A.equal(first.id,second.id);A.equal(second.reused,true);
  let row;for(let i=0;i<100;i++){row=(await call('tasks')).tasks.find(x=>x.id===first.id);if(row?.state==='succeeded')break;A(!row?.needsReview);await delay(100)}
  A.equal(row.state,'succeeded');A.equal(row.receipt.rootPin,manager.inventory.rootPin);A.equal(row.receipt.executionStopped,true);
  const expected=manager.inventory.names.map(name=>{const b=fs.readFileSync(path.join(manager.inventory.root,name));return {name,bytes:b.length,sha256:createHash('sha256').update(b).digest('hex')}});
  A.deepEqual(row.receipt.files,expected);
  owner('pause');paused=true;await delay(300);
  const q=await call('inventory',{requestId:'fedcba9876543210fedcba9876543210'});
  const before=(await call('tasks')).tasks.find(x=>x.id===q.id);A.equal(before.state,'queued');
  A.equal((await call('cancel',{id:q.id})).cancellationRequested,true);
  A.equal((await call('tasks')).tasks.find(x=>x.id===q.id).state,'cancelled');
  owner('resume');paused=false;
  console.log(JSON.stringify({result:'PASS',tools:list.map(t=>t.name),verifiedFiles:expected.length,sameRequest:true,cancelled:true,ownerPanelStillRunning:true}));
 }finally{if(paused)owner('resume');c.stdin.end();const result=await exit;A.equal(result[0],0)}
})().catch(e=>{console.error(e.message);process.exitCode=1});
