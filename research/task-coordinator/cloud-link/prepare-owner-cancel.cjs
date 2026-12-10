'use strict';
// Patch the exact owner-ledger candidate inherited from the live deployment
// handover. This produces a private local candidate; never deploys it.
const fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto');
const [src,dst]=process.argv.slice(2);
if(process.argv.length!==4||![src,dst].every(x=>path.isAbsolute(x||''))||fs.existsSync(dst))throw Error('new explicit output required');
const sha=b=>createHash('sha256').update(b).digest('hex');
function read(name,pin){const b=fs.readFileSync(path.join(src,name));if(sha(b)!==pin)throw Error('source revision differs: '+name);return b.toString('utf8').replace(/\r\n/g,'\n')}
function once(s,a,b){if(s.split(a).length!==2)throw Error('anchor missing or ambiguous: '+a.slice(0,70));return s.replace(a,()=>b)}
let relay=read('relay.ts','5b886bcc2dfa85e1e32a7cef452ab48d68eb41c90a8f857ce0029351c1a6e095');
let agent=read('agent/agent_task_link.go','f7c8f8b03f2b3030df8db0d9ba9d3613460e12986975b071e87c0688f4a041e7');
let main=read('agent/main.go','d1303e07d53e1d02b32cc12fb64cbf22f4359ef818a18093ab4b77e2735d8187');
let test=read('owner-ledger.test.cjs','c50d4b4c4b5a47a16b1b64edc829f829d27c7901890d9130bc63b22673281549');
const reviewedGo=fs.readFileSync(path.join(__dirname,'agent_task_link.go'),'utf8').replace(/\r\n/g,'\n');
const oldCancel='\t\tif v["cancellationRequested"] != true {\n\t\t\treturn nil, errors.New("cancel acknowledgement absent")\n\t\t}\n\t\tout["id"] = a["id"]\n\t\tout["cancellationRequested"] = true';
const newCancel=reviewedGo.slice(reviewedGo.indexOf('\t\tif v["id"] != a["id"] || !validCancelOutcome(v)'),reviewedGo.indexOf('\n\t}\n\tencoded',reviewedGo.indexOf('\t\tif v["id"] != a["id"] || !validCancelOutcome(v)')));
if(!newCancel.includes('out["outcome"]'))throw Error('reviewed Go cancel anchor');
agent=once(agent,oldCancel,newCancel)+'\n'+reviewedGo.slice(reviewedGo.indexOf('func validCancelOutcome('));
const qa=fs.readFileSync(path.join(__dirname,'prepare-cloud-candidate.cjs'),'utf8').replace(/\r\n/g,'\n');
const newResult=qa.slice(qa.indexOf('return job.name==="qa_cancel"&&x.id===job.args.id&&('),qa.indexOf('\n }catch{return false}',qa.indexOf('return job.name==="qa_cancel"&&x.id===job.args.id&&(')));
if(!newResult.includes('already_finished'))throw Error('reviewed Relay cancel anchor');
relay=once(relay,'return job.name==="qa_cancel"&&x.id===job.args.id&&x.cancellationRequested===true;',newResult);
main=once(main,'+ "&taskRead=1"','+ "&taskRead=1&taskCancel=2"');
relay=relay.replaceAll('params.get("taskRead")==="1"','params.get("taskRead")==="1"&&params.get("taskCancel")==="2"').replaceAll('params.get("taskRead")!=="1"','params.get("taskRead")!=="1"||params.get("taskCancel")!=="2"');
// Never copy live environment files or credentials. Test's prior private
// source path is replaced with an explicit local checkout argument.
test=test.replace(/const \{openManager\}=require\("[^"\n]+"\);/,'const {openManager}=require(path.join(process.env.ARK_MANAGER_SOURCE,"task-manager.cjs"));');
test=test.replace(/path\.join\("[^"\n]+task-coordinator",name\)/,'path.join(process.env.ARK_MANAGER_SOURCE,name)');
if(!test.includes('ARK_MANAGER_SOURCE'))throw Error('test path anchor');
test=once(test," A.notEqual(second.id,first.id);A.equal(parse(await call('cancel',{grantId,id:second.id})).cancellationRequested,true);",` A.notEqual(second.id,first.id);
 A.deepEqual(parse(await call('cancel',{grantId,id:first.id})),{grantId,id:first.id,cancellationRequested:false,state:'succeeded',outcome:'already_finished'});
 A.deepEqual(parse(await call('cancel',{grantId,id:second.id})),{grantId,id:second.id,cancellationRequested:true,state:'cancelled',outcome:'requested'});
 A.deepEqual(parse(await call('cancel',{grantId,id:second.id})),{grantId,id:second.id,cancellationRequested:false,state:'cancelled',outcome:'already_cancelled'});`);
fs.mkdirSync(dst);const ad=path.join(dst,'agent');fs.mkdirSync(ad);
for(const n of fs.readdirSync(path.join(src,'agent'))){if(n==='go.mod'||n.endsWith('.go'))fs.copyFileSync(path.join(src,'agent',n),path.join(ad,n),fs.constants.COPYFILE_EXCL)}
fs.writeFileSync(path.join(ad,'main.go'),main);
fs.writeFileSync(path.join(ad,'agent_task_link.go'),agent);
fs.writeFileSync(path.join(dst,'relay.ts'),relay,{flag:'wx'});
fs.writeFileSync(path.join(dst,'owner-ledger.test.cjs'),test,{flag:'wx'});
console.log('PASS matching owner-ledger source prepared, no production deployment');
