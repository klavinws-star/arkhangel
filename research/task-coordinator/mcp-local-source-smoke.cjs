'use strict';
// Run only against an explicitly owner-started local marketplace preview.
// Does not alter a marketplace or install a plugin in ChatGPT.
const fs=require('node:fs'),path=require('node:path'),A=require('node:assert/strict');
const {spawn,spawnSync}=require('node:child_process'),{once}=require('node:events'),{createInterface}=require('node:readline');
(async()=>{
 const root=process.env.ARK_LOCAL_PLUGIN_SOURCE,base=process.env.ARK_LOCAL_PREVIEW;
 const m=JSON.parse(fs.readFileSync(path.join(root,'mcp.json'),'utf8'));
 const manifest=JSON.parse(fs.readFileSync(path.join(root,'plugin.json'),'utf8'));
 const cfg=JSON.parse(fs.readFileSync(path.join(base,'owner-config.json'),'utf8'));
 A.equal(manifest.version,'0.5.1');
 const s=m.mcpServers['arkhangel-tasks'];
 A.equal(s.type,'stdio');A.equal(s.command,cfg.node);A.equal(s.args[1],cfg.pluginPipe);
 const expand=x=>x.replaceAll('${PLUGIN_ROOT}',root);
 const p=spawn(expand(s.command),s.args.map(expand),{cwd:expand(s.cwd),stdio:['pipe','pipe','pipe'],windowsHide:true});
 const exit=once(p,'exit');p.stderr.resume();p.stdin.on('error',()=>{});
 const lines=createInterface({input:p.stdout})[Symbol.asyncIterator]();let seq=0;
 async function send(method,params){
  const id=++seq;p.stdin.write(JSON.stringify({jsonrpc:'2.0',id,method,params})+'\n');
  let timer;const line=await Promise.race([lines.next(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('MCP response timeout')),9000)})]).finally(()=>clearTimeout(timer));
  A(!line.done);const result=JSON.parse(line.value);A.equal(result.id,id);return result;
 }
 const tasks=()=>send('tools/call',{name:'direct_pc_qa_tasks',arguments:{}});
 try{
  A.equal((await send('initialize',{protocolVersion:'2025-03-26',capabilities:{},clientInfo:{name:'source-smoke',version:'1'}})).result.protocolVersion,'2025-03-26');
  p.stdin.write(JSON.stringify({jsonrpc:'2.0',method:'notifications/initialized'})+'\n');
  A.deepEqual((await send('tools/list',{})).result.tools.map(t=>t.name),['direct_pc_qa_inventory','direct_pc_qa_tasks','direct_pc_qa_cancel']);
  const before=await tasks();A.equal(before.result.isError,false);
  const rows=JSON.parse(before.result.content[0].text).tasks;
  if(process.env.ARK_EXPECT_EMPTY==='1')A.equal(rows.length,0);
  else {A.equal(rows.length,2);A(rows.some(r=>r.state==='succeeded'));A(rows.some(r=>r.state==='cancelled'))}
  if(process.env.ARK_STOP_PANEL==='1'){
   const result=spawnSync(path.join(base,'LocalPluginPanelQA.exe'),['stop',path.join(base,'ArkhangelPanel-task-qa.exe'),process.env.ARK_LOCAL_PANEL_PID],{encoding:'utf8',windowsHide:true,timeout:30000});
   A.equal(result.status,0,result.stderr||result.error?.message);
   A.equal((await tasks()).result.isError,true);
  }
  console.log(JSON.stringify({result:'PASS actual plugin source manifest',tools:3,visibleTasks:rows.length,ownerStopAndStaleGrantDenied:process.env.ARK_STOP_PANEL==='1'}));
 }finally{p.stdin.end();A.equal((await exit)[0],0)}
})().catch(e=>{console.error(e.message);process.exitCode=1});
