'use strict';
// Local owner backups only. No restore, delete, arbitrary request path or network.
const fs=require('node:fs'),path=require('node:path'),{randomBytes,createHash}=require('node:crypto'),{DatabaseSync,backup}=require('node:sqlite');
const LIMIT=30,NAME=/^snapshot-\d{8}T\d{9}Z-[a-f0-9]{12}$/;
function canonical(dir){
 if(typeof dir!=='string'||!path.isAbsolute(dir)||path.resolve(dir)!==dir)throw Error('canonical absolute backup directory required');
 if(fs.realpathSync.native(dir).toLowerCase()!==dir.toLowerCase()||!fs.statSync(dir).isDirectory()||fs.lstatSync(dir).isSymbolicLink())throw Error('unsafe backup directory');
 return dir
}
function sha(file){return createHash('sha256').update(fs.readFileSync(file)).digest('hex')}
function snapshotInfo(file){
 const s=fs.lstatSync(file);if(!s.isFile()||s.isSymbolicLink()||s.nlink!==1)throw Error('unsafe backup file');
 const d=new DatabaseSync(file,{readOnly:true});try{
  if(d.prepare('PRAGMA integrity_check').get().integrity_check!=='ok')throw Error('backup integrity failed');
  return {tasks:d.prepare('SELECT count(*) n FROM tasks').get().n,receipts:d.prepare('SELECT count(*) n FROM receipts').get().n,bytes:s.size,sha256:sha(file)};
 }finally{d.close()}
}
function createLocalBackup({directory,db}){
 if(directory===undefined)return null;
 const root=canonical(directory);
 let pending=null;
 function entries(){canonical(root);return fs.readdirSync(root,{withFileTypes:true}).filter(x=>NAME.test(x.name))}
 function list(){
  return entries().filter(x=>x.isDirectory()&&!x.isSymbolicLink()).map(x=>{
   try{
    const folder=path.join(root,x.name);canonical(folder);
    const manifest=path.join(folder,'manifest.json'),f=path.join(folder,'manager.db');
    for(const p of [manifest,f]){const st=fs.lstatSync(p);if(!st.isFile()||st.isSymbolicLink()||st.nlink!==1)throw Error('unsafe snapshot member')}
    const m=JSON.parse(fs.readFileSync(manifest,'utf8'));
    if(m.id!==x.name||!Number.isSafeInteger(m.bytes)||m.bytes!==fs.statSync(f).size||!(/^[a-f0-9]{64}$/.test(m.sha256)))throw Error('invalid manifest');
    return {id:x.name,status:'recorded',created:m.created,tasks:m.tasks,receipts:m.receipts,bytes:m.bytes,sha256:m.sha256}
   }catch{return {id:x.name,status:'incomplete'}}
  }).sort((a,b)=>b.id.localeCompare(a.id))
 }
 async function make(){
  canonical(root);
  if(entries().length>=LIMIT)throw Error('backup limit reached; archive old copies manually');
  const created=new Date().toISOString(),id='snapshot-'+created.replace(/[-:.]/g,'')+'-'+randomBytes(6).toString('hex');
  if(!NAME.test(id))throw Error('snapshot identity invalid');
  const folder=path.join(root,id);fs.mkdirSync(folder);canonical(folder);
  const target=path.join(folder,'manager.db'),source=new DatabaseSync(db,{readOnly:true});
  try{await backup(source,target)}finally{source.close()}
  const info=snapshotInfo(target),m={id,created,...info};
  fs.writeFileSync(path.join(folder,'manifest.json'),JSON.stringify(m,null,2)+'\n',{flag:'wx'});
  return {...m,status:'verified'}
 }
 return {
  list, get busy(){return !!pending},
  start(){if(pending)throw Error('backup already running');pending=make().finally(()=>{pending=null});return pending},
  async wait(){if(pending)await pending.catch(()=>{})}
 }
}
module.exports={createLocalBackup,canonical,snapshotInfo};
