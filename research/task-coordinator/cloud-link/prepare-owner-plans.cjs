'use strict';
// Reproducible patch of the previously qualified owner-ledger candidate.
// No deployment, no credential/config copy.
const fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto');
const [src,dst]=process.argv.slice(2);
if(process.argv.length!==4||![src,dst].every(p=>path.isAbsolute(p||''))||fs.existsSync(dst))throw Error('new explicit destination required');
const sha=b=>createHash('sha256').update(b).digest('hex');
function read(n,pin){const b=fs.readFileSync(path.join(src,n));if(sha(b)!==pin)throw Error('source revision differs: '+n);return b.toString('utf8').replace(/\r\n/g,'\n')}
function once(s,a,b){if(s.split(a).length!==2)throw Error('anchor missing or ambiguous: '+a.slice(0,100));return s.replace(a,()=>b)}
let relay=read('relay.ts','44ea475ce598a6dfb7033bb402246b4f8b6cd2b5fff76b8d31d476d0aaada79e');
let agent=read('agent/agent_task_link.go','e6fc0c1da3c80a423ccec035b7d962d72c67fb5f5ff43461f4a5d86827f2ba2a');
let main=read('agent/main.go','d067b4752d95b1fe830c81c8a8cfe1182409f829df403979e4b93b313c8a2cf9');
let lanes=read('agent/parallel_lanes.go','0009fb542d56f40370855e0495649e5f24d5f4cefa71a95d0a34ee65a652a29c');
const wire=fs.readFileSync(path.join(__dirname,'plan-wire-relay.cjs'),'utf8').replace(/^'use strict';\s*/,'');
agent=once(agent,'type taskLinkQA struct {','type taskLinkQA struct {\n planEnabled bool');
agent=once(agent,'return name == "qa_inventory" || name == "qa_tasks" || name == "qa_cancel"','return name == "qa_inventory" || name == "qa_tasks" || name == "qa_cancel" || name == "qa_plan_propose" || name == "qa_plan_list"');
agent=once(agent,'switch name {\n\tcase "qa_inventory":\n\t\tid, ok := a["requestId"].(string)','switch name {\n case "qa_plan_propose","qa_plan_list":\n if !l.planEnabled || !l.ownerLedger || !l.taskOnly || !validPlanArgs(name,a) { return nil,errors.New("scoped plan proposal denied") }\n\tcase "qa_inventory":\n\t\tid, ok := a["requestId"].(string)');
agent=once(agent,'if name == "qa_cancel" {\n\t\tbody["id"] = a["id"]\n\t}', 'if name == "qa_cancel" {\n\t\tbody["id"] = a["id"]\n\t}\n if name=="qa_plan_propose"{for _,k:=range []string{"requestId","goal","budgetMs","steps"}{body[k]=a[k]}}');
agent=once(agent,'out := map[string]any{"grantId": l.grantID}\n\tswitch name {','out := map[string]any{"grantId": l.grantID}\n\tswitch name {\n case "qa_plan_propose","qa_plan_list":\n if !validPlanResult(name,v,a)||!l.planBindingOK(name,v){return nil,errors.New("plan result unconfirmed")}\n out["planResult"]=v');
main=once(main,'taskOnly := flag.Bool("task-only", false, "use the owner-task lane without replacing the standard desktop agent")','taskOnly := flag.Bool("task-only", false, "use the owner-task lane without replacing the standard desktop agent")\n taskPlans:=flag.Bool("task-plan-proposals",false,"allow only owner-confirmed plan proposals in the scoped owner-ledger agent")');
main=once(main,'if *taskQA || *taskLink {','if *taskPlans && !((*taskQA || *taskLink) && *ownerLedger && *taskOnly && *parallel && *maintenance){fmt.Fprintln(os.Stderr,"Plan proposals require explicit task-only owner-ledger mode");os.Exit(2)}\n if *taskQA || *taskLink {');
main=once(main,'worker.taskLink.taskOnly = *taskOnly','worker.taskLink.taskOnly = *taskOnly\n if *taskPlans {\n ctx,cancel:=context.WithTimeout(context.Background(),5*time.Second);v,e:=worker.taskLink.request(ctx,map[string]any{"action":"plan_list"});cancel();if e!=nil||!validPlanResult("qa_plan_list",v,nil)||!worker.taskLink.planBindingOK("qa_plan_list",v){fmt.Fprintln(os.Stderr,"Owner plan capability unavailable");os.Exit(2)};worker.taskLink.planEnabled=true\n }');
main=once(main,'uri += "&taskLink=" + url.QueryEscape(w.taskLink.grantID) + "&taskRead=1&taskCancel=2"','uri += "&taskLink=" + url.QueryEscape(w.taskLink.grantID) + "&taskRead=1&taskCancel=2"\n if w.taskLink.planEnabled {uri+="&taskPlan=1"}');
main=once(main,'v1.3.10-tasklink-https-candidate.1','v1.3.10-taskplans-qa.1');
lanes=once(lanes,'"verify_share_file", "qa_tasks":','"verify_share_file", "qa_tasks", "qa_plan_list":');
relay=once(relay,'const taskName=(n)=>["qa_inventory","qa_tasks","qa_cancel"].includes(n);',wire+`
const taskPlanEnabled=Bun.env.ARKHANGEL_TASK_PLANS==="enabled";
if(taskPlanEnabled&&(!taskOwnerLedger||!taskLinkEnabled))throw Error("Plan tools require explicit owner-ledger grant");
const planSessions=new Map<string,number>();
const planName=n=>n==="qa_plan_propose"||n==="qa_plan_list";
const planSessionReady=id=>taskPlanEnabled&&!!id&&soleTaskOnlySession()===id&&performance.now()-(planSessions.get(id)??-Infinity)<=sessionWindowMs;
const taskName=(n)=>["qa_inventory","qa_tasks","qa_cancel"].includes(n)||planName(n);`);
relay=once(relay,'const k=Object.keys(a).sort().join();\n return name==="qa_inventory"','const k=Object.keys(a).sort().join();\n if(planName(name))return taskPlanEnabled&&validPlanArgs(name,a);\n return name==="qa_inventory"');
relay=once(relay,'if(x.grantId!==taskGrant)return false;','if(x.grantId!==taskGrant)return false;\n if(planName(job.name))return planObject(x,"grantId,planResult")&&validPlanResult(job.name,x.planResult,job.args);');
relay=once(relay,'name==="verify_share_file"||name==="qa_tasks"?"read"','name==="verify_share_file"||name==="qa_tasks"||name==="qa_plan_list"?"read"');
relay=once(relay,'if(railway)for(const tool of taskMcpTools){',`if(taskPlanEnabled)taskMcpTools.push(
 {name:"pc_qa_plan_propose",description:"Propose a bounded read-only plan. Creates no tasks until owner separately approves the exact plan locally. Never approve remotely.",inputSchema:schema({grantId:{type:"string",pattern:"^[a-f0-9]{64}$"},requestId:{type:"string",pattern:"^[a-f0-9]{32}$"},goal:{type:"string",minLength:1,maxLength:240},budgetMs:{type:"integer",minimum:10000,maximum:120000},steps:{type:"array",minItems:1,maxItems:6,items:{type:"object",additionalProperties:false,required:["step","kind","after"],properties:{step:{type:"string",pattern:"^[a-z][a-z0-9-]{0,23}$"},kind:{type:"string",enum:["file-inventory","app-review"]},after:{type:"array",maxItems:5,uniqueItems:true,items:{type:"string",pattern:"^[a-z][a-z0-9-]{0,23}$"}}}}}},["grantId","requestId","goal","budgetMs","steps"])},
 {name:"pc_qa_plan_list",description:"Read proposals and approved plan receipts only in the current owner-granted scope.",inputSchema:schema({grantId:{type:"string",pattern:"^[a-f0-9]{64}$"}},["grantId"]),annotations:{readOnlyHint:true,destructiveHint:false,openWorldHint:false}}
);
if(railway)for(const tool of taskMcpTools){`);
relay=once(relay,'if(taskName(alias)&&!boundTaskSession)return rpc(body.id,','if(planName(alias)&&!planSessionReady(boundTaskSession))return rpc(body.id,{isError:true,content:[{type:"text",text:"Owner plan capability not negotiated; not dispatched."}]});\n if(taskName(alias)&&!boundTaskSession)return rpc(body.id,');
relay=once(relay,'taskOnlySessions.set(session,performance.now());','taskOnlySessions.set(session,performance.now());\n for(const [id,at] of planSessions)if(performance.now()-at>sessionWindowMs)planSessions.delete(id);\n if(taskPlanEnabled&&params.get("taskPlan")==="1")planSessions.set(session,performance.now());else planSessions.delete(session);');
relay=once(relay,'if(taskName(j.name)&&(!taskLinkEnabled','if(planName(j.name)&&(!planSessionReady(session)||!taskOnly||params.get("taskPlan")!=="1")){jobs.delete(id);clearTimeout(j.timer);j.resolve(error("Owner plan capability not negotiated; not dispatched.",503));wakeAgent();continue;}\n       if(taskName(j.name)&&(!taskLinkEnabled');
fs.mkdirSync(dst);const ad=path.join(dst,'agent');fs.mkdirSync(ad);
for(const n of fs.readdirSync(path.join(src,'agent'))){if(n==='go.mod'||n.endsWith('.go'))fs.copyFileSync(path.join(src,'agent',n),path.join(ad,n),fs.constants.COPYFILE_EXCL)}
for(const [n,s] of [['agent_task_link.go',agent],['main.go',main],['parallel_lanes.go',lanes]])fs.writeFileSync(path.join(ad,n),s);
fs.copyFileSync(path.join(__dirname,'plan-wire.go'),path.join(ad,'plan_wire.go'),fs.constants.COPYFILE_EXCL);
fs.writeFileSync(path.join(dst,'relay.ts'),relay,{flag:'wx'});
console.log('PASS matching owner-ledger plan candidate prepared; no deployment');
