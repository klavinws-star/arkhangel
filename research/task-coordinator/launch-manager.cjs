'use strict';
// Manual Node entry point. No PowerShell scripts, services or policy changes.
const fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto');
const {openManager}=require('./task-manager.cjs');
function configuration(file){
 if(!file||!path.isAbsolute(file))throw Error('absolute local config required');
 const c=JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,''));
 const keys=['db','helper','approvedHash','playwright','chrome'];
 if(!c||Object.keys(c).filter(k=>!['inventory','allowClientGrant','professional','allowAppReview','allowWorkPlans','allowClientPlanProposals','localBackupDirectory','localWorkspaces','localEditor','projectTree'].includes(k)).sort().join()!==keys.sort().join()||keys.some(k=>typeof c[k]!=='string'))throw Error('invalid configuration');
 for(const k of ['db','helper','playwright','chrome'])if(!path.isAbsolute(c[k]))throw Error('absolute configured paths required');
 if(!/^[a-f0-9]{64}$/.test(c.approvedHash)||createHash('sha256').update(fs.readFileSync(c.helper)).digest('hex')!==c.approvedHash)throw Error('reviewed helper hash mismatch');
 const db=path.join(fs.realpathSync.native(path.dirname(c.db)),path.basename(c.db));
 if(!fs.statSync(c.chrome).isFile())throw Error('browser missing');
 require(c.playwright);
 if(c.allowClientGrant!==undefined&&typeof c.allowClientGrant!=='boolean')throw Error('invalid client opt-in');
 if(c.professional!==undefined){if(!Array.isArray(c.professional)||c.professional.length>require('./professional-catalog.cjs').MAX_PROFILES)throw Error('invalid professional candidates');for(const p of c.professional)require('./professional-catalog.cjs').loadCandidate(p)}
 if(c.allowAppReview!==undefined&&typeof c.allowAppReview!=='boolean')throw Error('invalid app review opt-in');
 if(c.allowWorkPlans!==undefined&&typeof c.allowWorkPlans!=='boolean')throw Error('invalid plans opt-in');
 if(c.allowClientPlanProposals!==undefined&&(typeof c.allowClientPlanProposals!=='boolean'||c.allowClientPlanProposals&&!(c.allowWorkPlans===true&&c.allowClientGrant===true)))throw Error('invalid proposal opt-in');
 if(c.localBackupDirectory!==undefined){if(c.allowClientGrant!==false||c.allowClientPlanProposals!==false)throw Error('backup requires explicit local-only configuration');require('./local-backup.cjs').canonical(c.localBackupDirectory)}
 const inventory=c.inventory===undefined?undefined:require('./inventory-runner.cjs').validateConfig(c.inventory);
 if(c.localWorkspaces!==undefined){if(c.allowClientGrant!==false||c.allowClientPlanProposals!==false)throw Error('workspaces require local-only configuration');require('./local-workspaces.cjs').validateRegistry(c.localWorkspaces,inventory)}
 if(c.localEditor!==undefined){if(c.allowClientGrant!==false||c.allowClientPlanProposals!==false)throw Error('editor requires local-only configuration');require('./local-editor.cjs').validateScope(c.localEditor,[inventory?.root,...(c.localWorkspaces||[]).map(x=>x.root),...(c.professional||[]).map(x=>x.root),c.localBackupDirectory,db,c.helper])}
 if(c.projectTree!==undefined){if(!c.localEditor)throw Error('project tree requires local editor');require('./project-versions.cjs').validateTreeConfig(c.projectTree)}
 return {...c,db,inventory};
}
async function main(){
 const args=process.argv.slice(2);
 if(args.length!==1&&!(args.length===2&&['--check','--managed-stdio'].includes(args[1])))throw Error('Usage: node launch-manager.cjs ABSOLUTE_CONFIG [--check|--managed-stdio]');
 const c=configuration(args[0]);
 if(args[1]==='--check'){console.log('PASS configuration, helper pin, canonical directory and browser dependency');return}
 process.env.PLAYWRIGHT_CORE=c.playwright;process.env.CHROME_EXE=c.chrome;
 const m=await openManager({db:c.db,helper:c.helper,approvedHash:c.approvedHash,inventoryConfig:c.inventory,clientProvisioning:args[1]==='--managed-stdio'&&c.allowClientGrant===true,professionalConfig:c.professional,localBackupDirectory:c.localBackupDirectory,localWorkspaces:c.localWorkspaces,localEditor:c.localEditor,projectTree:c.projectTree,allowAppReview:c.allowAppReview===true,allowWorkPlans:c.allowWorkPlans===true,allowClientPlanProposals:args[1]==='--managed-stdio'&&c.allowClientPlanProposals===true});
 console.log('ARKHANGEL local QA: '+m.url+'\nOwner session code (local only): '+m.session+'\nCtrl+C or quit to stop.');
 const input=require('node:readline').createInterface({input:process.stdin,terminal:false});
 let stop=false;
 async function close(){if(stop)return;stop=true;try{await m.close();input.close();process.stdin.pause()}catch(e){stop=false;console.error(e.message);process.exitCode=1}}
 input.on('line',line=>{if(line.trim()==='quit')close()});
 if(args[1]==='--managed-stdio')input.on('close',close);
 process.on('SIGINT',close);process.on('SIGTERM',close);
}
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=1});
module.exports={configuration};
