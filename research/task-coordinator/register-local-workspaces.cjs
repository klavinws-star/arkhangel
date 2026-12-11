'use strict';
// Manual host-side registration. Produces a separate config; never replaces a
// running manager's config. Review root and named files before starting it.
const fs=require('node:fs'),path=require('node:path');
const {configuration}=require('./launch-manager.cjs'),{provision,validateRegistry}=require('./local-workspaces.cjs');
function main(){
 const [source,spec,dest]=process.argv.slice(2);
 if(process.argv.length!==5||![source,spec,dest].every(x=>path.isAbsolute(x||''))||fs.existsSync(dest))throw Error('usage: ABSOLUTE_LOCAL_CONFIG ABSOLUTE_PROJECT_SPEC NEW_CONFIG');
 const cfg=configuration(source);
 if(cfg.allowClientGrant!==false||cfg.allowClientPlanProposals!==false)throw Error('local-only config required');
 const items=JSON.parse(fs.readFileSync(spec,'utf8').replace(/^\uFEFF/,''));
 if(!Array.isArray(items)||items.length<1||items.length>12||items.some(x=>!x||Object.keys(x).sort().join()!=='id,label,names,root'))throw Error('invalid project spec');
 const registered=items.map(x=>provision(x,cfg.inventory));
 validateRegistry(registered,cfg.inventory);
 fs.writeFileSync(dest,JSON.stringify({...cfg,localWorkspaces:registered},null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify({registered:registered.map(x=>({id:x.id,label:x.label,names:x.names})),mode:'read-only',restartRequired:true}));
}
if(require.main===module)try{main()}catch(e){console.error(e.message);process.exitCode=1}
