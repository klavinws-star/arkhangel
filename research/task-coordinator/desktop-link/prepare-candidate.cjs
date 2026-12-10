'use strict';
// Manual owner build preparation. Never apply this patch to the live app.
// Existing private Desktop source is not redistributed by this script.
const fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto');
const sha=b=>createHash('sha256').update(b).digest('hex');
const [src,dst]=process.argv.slice(2);
if(process.argv.length!==4||!path.isAbsolute(src||'')||!path.isAbsolute(dst||'')||fs.existsSync(dst))throw Error('explicit existing source and new local candidate directory required');
if(path.relative(src,dst).startsWith('..')===false&&path.parse(src).root===path.parse(dst).root)throw Error('candidate must be separate from source');
const app=path.join(src,'app');
const known={'core.go':'565a1e6c9faba194b4cc20dba42c4fa13fa1aa0989de9f1a8a0dfdfba2a5d6c5','mcp.go':'75b36de416b14fdde5968b21d74c5103846429edee854a387f51958c2e85bb6a'};
const inputs={};
for(const [name,pin] of Object.entries(known)){
 const b=fs.readFileSync(path.join(app,name));if(sha(b)!==pin)throw Error('Desktop source revision not reviewed');inputs[name]=b.toString('utf8');
}
if(fs.existsSync(path.join(app,'qa_link.go')))throw Error('unexpected source extension');
function once(s,from,to){if(s.split(from).length!==2)throw Error('ambiguous integration anchor');return s.replace(from,()=>to)}
let core=inputs['core.go'],mcp=inputs['mcp.go'];
core=once(core,'const version = "0.4.4-rc.1"','const version = "0.4.4-tasklink-qa.1"');
const anchor='if (cfg.Pointer == "background" || cfg.Monitor != "")';
core=once(core,anchor,'if isQATool(name) { return runQATool(cfg,name,a) }\n\t'+anchor);
const args='args, _ := params["arguments"].(map[string]any)';
mcp=once(mcp,args,args+'\n if isQATool(name) { if raw,exists:=params["arguments"];exists&&raw!=nil&&args==nil{return rpcErr(id,-32602,"Object arguments required")} }');
mcp=once(mcp,'case "mcp", "--mcp":',`case "mcp-qa-link":
 if e:=initQALink();e!=nil{fmt.Fprintln(os.Stderr,"QA task link denied");os.Exit(2)}
 e:=serveMCP(os.Stdin,os.Stdout)
 // The owner retains the same manager. Only this lease is revoked.
 _,_ = qaLink.call("stop",nil)
 if e!=nil{fmt.Fprintln(os.Stderr,"QA MCP transport ended unconfirmed");os.Exit(1)}
 case "mcp", "--mcp":`);
fs.mkdirSync(dst);
fs.copyFileSync(path.join(src,'go.mod'),path.join(dst,'go.mod'),fs.constants.COPYFILE_EXCL);
fs.cpSync(app,path.join(dst,'app'),{recursive:true,errorOnExist:true,force:false});
fs.writeFileSync(path.join(dst,'app','core.go'),core);
fs.writeFileSync(path.join(dst,'app','mcp.go'),mcp);
fs.copyFileSync(path.join(__dirname,'qa_link.go'),path.join(dst,'app','qa_link.go'),fs.constants.COPYFILE_EXCL);
console.log('PASS isolated Desktop task-link source prepared; review and build separately');
