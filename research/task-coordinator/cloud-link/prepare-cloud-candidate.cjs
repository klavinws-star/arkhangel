'use strict';
// Exact reviewed private source revisions. Output is an isolated local
// candidate, never the existing installation or public private-source copy.
const fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto');
const [agentDir,relayFile,dst]=process.argv.slice(2);
if(process.argv.length!==5||[agentDir,relayFile,dst].some(x=>!path.isAbsolute(x||''))||fs.existsSync(dst))throw Error('explicit sources and new candidate directory required');
const sha=b=>createHash('sha256').update(b).digest('hex');
const read=(p,hash)=>{const b=fs.readFileSync(p);if(sha(b)!==hash)throw Error('unreviewed source revision');return b.toString('utf8').replace(/\r\n/g,'\n')};
const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('ambiguous integration anchor: '+a.slice(0,70));return s.replace(a,()=>b)};
let agent=read(path.join(agentDir,'main.go'),'42ab900c95d0896ea89043895906ca68d2caf67e0599f247c9becd4e88bc7a7f');
let relay=read(relayFile,'da18abbc9e1110a97473f41324089078b19d383cacc3531f1d8c22cee3a68d6d');
agent=once(agent,'type Worker struct {','type Worker struct {\n taskLink *taskLinkQA');
agent=once(agent,'func (w *Worker) permit(name string, args map[string]any) (map[string]any, error) {','func (w *Worker) permit(name string, args map[string]any) (map[string]any, error) {\n if isTaskLinkQA(name){return w.taskLink.permit(name,args)}');
agent=once(agent,'uri += "&outcomeProtocol=1"','uri += "&outcomeProtocol=1"\n if w.taskLink!=nil {uri += "&taskLink="+url.QueryEscape(w.taskLink.grantID)+"&taskRead=1&taskCancel=2"}');
agent=once(agent,'args, e := w.permit(job.Name, job.Arguments)','args, e := w.permit(job.Name, job.Arguments)\n if isTaskLinkQA(job.Name)&&(!w.outcomeProtocolEnabled||w.outcomeJournal==nil||w.maintenanceSession==""||(job.Name=="qa_tasks"&&(job.Lane!="read"||job.OutcomeProtocol!=0))||(job.Name!="qa_tasks"&&job.OutcomeProtocol!=1)){e=errors.New("durable task session required")}')
agent=once(agent,'result, e = w.callBridge(taskCtx, job.Name, args)','if isTaskLinkQA(job.Name){result,e=w.taskLink.call(taskCtx,job.Name,args)}else{result,e=w.callBridge(taskCtx, job.Name, args)}');
agent=once(agent,'flag.Parse()','taskQA:=flag.Bool("task-link-qa",false,"isolated owner task link, loopback test only")\n flag.Parse()\n if *taskQA && (!*localHTTP || !*parallel || !*maintenance || !*durable){fmt.Fprintln(os.Stderr,"Task link requires explicit local durable test mode");os.Exit(2)}');
agent=once(agent,'fmt.Printf("ARKHANGEL OUTBOUND AGENT v1.3.10-rc.1','if *taskQA {worker.taskLink,e=loadTaskLinkQA(worker);if e!=nil{fmt.Fprintln(os.Stderr,"Task link denied");os.Exit(2)}}\n fmt.Printf("ARKHANGEL OUTBOUND AGENT v1.3.10-tasklink-qa.3');
relay=once(relay,'const outcomeSessions=new Map<string,number>();',`const outcomeSessions=new Map<string,number>();
const taskGrant=Bun.env.ARKHANGEL_TASK_LINK_QA_GRANT||"";
const taskLinkEnabled=!!taskGrant;
const taskSessions=new Map<string,number>();
function taskSession(){const id=outcomeSession();return id&&performance.now()-(taskSessions.get(id)??-Infinity)<=sessionWindowMs?id:null}
if(taskLinkEnabled&&(!/^[a-f0-9]{64}$/.test(taskGrant)||!outcomeProtocolEnabled))throw Error("Explicit durable task-link QA required");
const taskName=(n)=>["qa_inventory","qa_tasks","qa_cancel"].includes(n);
function validTaskArgs(name,a){
 if(!taskLinkEnabled||!a||typeof a!=="object"||Array.isArray(a)||a.grantId!==taskGrant)return false;
 const k=Object.keys(a).sort().join();
 return name==="qa_inventory"?k==="grantId,requestId"&&typeof a.requestId==="string"&&/^[a-f0-9]{32}$/.test(a.requestId):name==="qa_tasks"?k==="grantId":name==="qa_cancel"&&k==="grantId,id"&&typeof a.id==="string"&&/^[a-f0-9]{64}$/.test(a.id);
}
function validTaskResult(job,response){
 try{
  if(response?.result?.isError!==false||response.result.content.length!==1||response.result.content[0].type!=="text")return false;
  const x=JSON.parse(response.result.content[0].text);
  if(x.grantId!==taskGrant)return false;
  if(job.name==="qa_inventory")return x.accepted===true&&typeof x.reused==="boolean"&&x.requestId===job.args.requestId&&typeof x.id==="string"&&/^[a-f0-9]{64}$/.test(x.id);
  if(job.name==="qa_tasks")return Array.isArray(x.tasks)&&x.tasks.length<=20&&x.tasks.every(t=>t?.kind==="file-inventory"&&typeof t.id==="string");
  return job.name==="qa_cancel"&&x.id===job.args.id&&(
   (x.outcome==="requested"&&x.cancellationRequested===true&&["cancelled","cancel_requested"].includes(x.state))||
   (x.cancellationRequested===false&&(
    (x.outcome==="already_finished"&&["succeeded","failed"].includes(x.state))||
    (x.outcome==="already_cancelled"&&x.state==="cancelled")||
    (x.outcome==="already_requested"&&x.state==="cancel_requested")||
    (x.outcome==="requires_review"&&["running","cancel_requested","uncertain"].includes(x.state))
   ))
  );
 }catch{return false}
}`);
relay=once(relay,'outcomeSessions.delete(id)}}','outcomeSessions.delete(id);taskSessions.delete(id)}}');
relay=once(relay,'const outcome=await makeRequest(crypto.randomUUID(),alias,args);',`const boundTaskSession=taskName(alias)?taskSession():null;
  if(taskName(alias)&&!boundTaskSession)return rpc(body.id,{isError:true,content:[{type:"text",text:"Compatible owner task session unavailable; not dispatched."}]});
  const outcome=await makeRequest(crypto.randomUUID(),alias,args,false,boundTaskSession);`);
relay=once(relay,'if(outcomeProtocolEnabled&&session&&recentSessions.has(session)&&lane==="control"){if(params.get("outcomeProtocol")==="1")outcomeSessions.set(session,performance.now());else outcomeSessions.delete(session);}',`if(outcomeProtocolEnabled&&session&&recentSessions.has(session)&&lane==="control"){
      if(params.get("outcomeProtocol")==="1")outcomeSessions.set(session,performance.now());else outcomeSessions.delete(session);
      if(taskLinkEnabled&&params.get("taskLink")===taskGrant&&params.get("taskRead")==="1"&&params.get("taskCancel")==="2"&&params.get("outcomeProtocol")==="1")taskSessions.set(session,performance.now());else taskSessions.delete(session);
    }`);
relay=once(relay,'(!j.requiredSession||(j.requiredSession===session&&verificationSession()===session&&params.get("shareVerify")==="1"))','(!j.requiredSession||(taskName(j.name)?j.requiredSession===session&&taskSession()===session&&params.get("taskLink")===taskGrant&&params.get("taskRead")==="1"&&params.get("taskCancel")==="2":j.requiredSession===session&&verificationSession()===session&&params.get("shareVerify")==="1"))');
relay=once(relay,'return {enabled:maintenanceEnabled,admissionPaused:','return {taskLinkReady:!!taskSession(),enabled:maintenanceEnabled,admissionPaused:');
relay=once(relay,'const explicitPreDispatch=response?.error?.code===-32001||response?.error?.code===-32003;',`if(taskName(job.name)&&!response?.error&&!validTaskResult(job,response))response={jsonrpc:"2.0",id:1,error:{code:-32002,message:"Task acknowledgement unconfirmed; review locally."}};
 const explicitPreDispatch=response?.error?.code===-32001||response?.error?.code===-32003;`);
relay=once(relay,'const allMcpTools=(fullControlEnabled?[...mcpTools,...fullMcpTools]:mcpTools)',`const taskMcpTools=taskLinkEnabled?[
 {name:"pc_qa_inventory",description:"Queue read-only inventory of owner-pinned workspace. Acceptance is not completion.",inputSchema:schema({grantId:{type:"string",pattern:"^[a-f0-9]{64}$"},requestId:{type:"string",pattern:"^[a-f0-9]{32}$"}},["grantId","requestId"])},
 {name:"pc_qa_tasks",description:"Read only this grant's inventory tasks and receipts, including after an unresolved control outcome. Does not reconcile or unblock control.",inputSchema:schema({grantId:{type:"string",pattern:"^[a-f0-9]{64}$"}},["grantId"]),annotations:{readOnlyHint:true,destructiveHint:false,openWorldHint:false}},
 {name:"pc_qa_cancel",description:"Request cancellation of a task in this grant; not proof of process stop.",inputSchema:schema({grantId:{type:"string",pattern:"^[a-f0-9]{64}$"},id:{type:"string",pattern:"^[a-f0-9]{64}$"}},["grantId","id"])}
]:[];
const allMcpTools=[...(fullControlEnabled?[...mcpTools,...fullMcpTools]:mcpTools),...taskMcpTools]`);
relay=once(relay,'if(alias==="status"||alias==="list_processes"){','if(taskName(alias)&&!validTaskArgs(alias,args))return rpcError(body.id,-32602,"Invalid task grant or arguments");\n  if(alias==="status"||alias==="list_processes"){');
relay=once(relay,'const oauthScopes=["pc:ping",oauthScope,...(fullControlEnabled?["pc:control"]:[])];','const oauthScopes=["pc:ping",oauthScope,...(fullControlEnabled?["pc:control"]:[]),...(taskLinkEnabled?["pc:tasks"]:[])];');
relay=once(relay,'function requiredScope(alias){return alias==="ping"?','function requiredScope(alias){return taskName(alias)?"pc:tasks":alias==="ping"?');
relay=once(relay,'if(laneOf(j.name)==="control"&&!durableAssign(id))',`if(taskName(j.name)&&(!taskLinkEnabled||params.get("taskLink")!==taskGrant||!session||session!==taskSession()||j.requiredSession!==session||params.get("taskRead")!=="1"||params.get("taskCancel")!=="2"||lane!==laneOf(j.name))){jobs.delete(id);clearTimeout(j.timer);j.resolve(error("Compatible owner task session required; not dispatched.",503));wakeAgent();continue;}
       if(laneOf(j.name)==="control"&&!durableAssign(id))`);
relay=once(relay,'tools.has(name)||name==="verify_share_file"?','tools.has(name)||name==="verify_share_file"||name==="qa_tasks"?');
const lanes=read(path.join(agentDir,'parallel_lanes.go'),'b652a48c5e72108e9f1c7cd19d18162178fa6b99dac1859b688006532e707a88');
const newLanes=once(lanes,'"list_processes", "verify_share_file":','"list_processes", "verify_share_file", "qa_tasks":');
const issuer=/const oauthOrigin="[^"]+";/g;
if([...relay.matchAll(issuer)].length!==1)throw Error('issuer anchor');
relay=relay.replace(issuer,'const oauthOrigin="http://127.0.0.1";');
relay=once(relay,'Bun.serve({port:Number(Bun.env.PORT||8787),hostname:"0.0.0.0",idleTimeout:30,','const qaServer=Bun.serve({port:0,hostname:"127.0.0.1",idleTimeout:30,');
relay+='\nconsole.log("QA_PORT="+qaServer.port);\n';
fs.mkdirSync(dst);
const ad=path.join(dst,'agent');fs.mkdirSync(ad);
for(const n of fs.readdirSync(agentDir)){if(n==='go.mod'||n.endsWith('.go'))fs.copyFileSync(path.join(agentDir,n),path.join(ad,n),fs.constants.COPYFILE_EXCL)}
fs.writeFileSync(path.join(ad,'main.go'),agent);fs.writeFileSync(path.join(ad,'parallel_lanes.go'),newLanes);
fs.copyFileSync(path.join(__dirname,'agent_task_link.go'),path.join(ad,'agent_task_link.go'),fs.constants.COPYFILE_EXCL);
fs.writeFileSync(path.join(dst,'relay.ts'),relay,{flag:'wx'});
console.log('PASS isolated loopback-only Agent/Relay candidate prepared; not a deployment');
