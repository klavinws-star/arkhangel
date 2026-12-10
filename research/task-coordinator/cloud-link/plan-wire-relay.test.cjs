'use strict';
const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{createHash}=require('node:crypto');
const {validPlanArgs,validPlanResult}=vm.runInNewContext(fs.readFileSync(path.join(__dirname,'plan-wire-relay.cjs'),'utf8')+'\n({validPlanArgs,validPlanResult})',{createHash,Buffer});
const sha=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
test('strict Relay wire refuses forged proposal, receipt binding and unapproved execution',()=>{
 const id='a'.repeat(32),hash='b'.repeat(64),taskId=sha(['owner-plan-v1',id,'first']);
 const plan={id,goal:'Проверить файлы',budgetMs:10000,steps:[{step:'first',kind:'file-inventory',after:[]}]};
 const resources=[{kind:'file-inventory',resources:['fs:qa-inventory','inventory:'+hash]}];
 const digest=sha(['plan-proposal-v1',plan,[{id:taskId,kind:'file-inventory',resources:resources[0].resources}]]);
 const args={grantId:'c'.repeat(64),requestId:'d'.repeat(32),goal:plan.goal,budgetMs:plan.budgetMs,steps:plan.steps};
 const p={id,digest,plan,resources,status:'pending',expires:100000,result:null};
 A(validPlanArgs('qa_plan_propose',args));A(!validPlanArgs('qa_plan_propose',{...args,steps:[{...args.steps[0],after:['first']}]}));A(!validPlanArgs('qa_plan_propose',{...args,command:'no'}));
 A(validPlanResult('qa_plan_propose',p,args));A(!validPlanResult('qa_plan_propose',{...p,digest:'0'.repeat(64)},args));
 A(!validPlanResult('qa_plan_propose',{...p,plan:{...plan,goal:'changed'}},args));
 const receipt={version:1,taskId,dispatchId:'e'.repeat(64),backend:'file-inventory',executionStopped:true,effect:'read-only-inventory',outcome:'normal',configHash:hash,rootPin:'f'.repeat(64),timing:{spawnMs:5,spawnToExitMs:10},files:[{name:'README.md',bytes:10,sha256:'1'.repeat(64)}]};
 const final={...p,status:'approved',result:{id,goal:plan.goal,state:'succeeded',created:1000,deadline:11000,stopRequested:false,approval:{source:'scoped-owner-confirmed-v1',digest,approvedAt:1000},steps:[{...plan.steps[0],taskId,state:'succeeded',receipt}]}};
 A(validPlanResult('qa_plan_list',{proposals:[final]},null));
 for(const mutate of [
  x=>{x.status='pending'},x=>{x.result.approval.digest='0'.repeat(64)},x=>{x.result.steps[0].taskId='0'.repeat(64)},
  x=>{x.result.steps[0].receipt.executionStopped=false},x=>{x.result.steps[0].receipt.configHash='0'.repeat(64)},
  x=>{x.result.steps[0].receipt.files[0].sha256='bad'},x=>{x.result.steps[0].receipt.secret='unexpected'},
  x=>{x.result.steps[0].receipt=null},x=>{x.resources[0].resources=['fs:arbitrary']},
 ]){const x=structuredClone(final);mutate(x);A(!validPlanResult('qa_plan_list',{proposals:[x]},null))}
 A(!validPlanResult('qa_plan_list',{proposals:[final,final]},null));
 console.log('PASS synthetic malformed wire fixtures; no actual task execution');
});
