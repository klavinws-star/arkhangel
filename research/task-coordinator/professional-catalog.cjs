'use strict';
// Imports reviewed byte inventories as read-only candidate knowledge, not execution grants.
const fs=require('node:fs'),path=require('node:path');
const {verifyBundle}=require('./skill-bundle.cjs');

const hex=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const member=n=>typeof n==='string'&&n.length<=128&&n.split('/').every(s=>/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}$/.test(s)&&!s.endsWith('.')&&!/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(s));
// Support the exact advisory-only manifest shape used by Design Intelligence.
 // Absent approval is not approval; approval remains a separate registry event.
function candidateManifest(p){
 if(!p||p.status!=='research-candidate')return false;
 if(p.approved===false)return true;
 return !Object.hasOwn(p,'approved')&&p.id==='ark.design-intelligence'&&p.entry==='SKILL.md'&&p.permissions==='none granted by manifest'&&p.hostIntegration==='candidate; fixture verification only; not approved or activated'&&JSON.stringify(p.capabilities)==='["design.advice"]';
}
function loadCandidate(c){
 if(!c||Object.keys(c).sort().join()!=='root,sha256,sourceCommit'||typeof c.root!=='string'||!path.isAbsolute(c.root)||!hex(c.sha256)||typeof c.sourceCommit!=='string'||!(/^[a-f0-9]{40}$/.test(c.sourceCommit)))throw Error('exact local profile source and pin required');
 const root=fs.realpathSync.native(c.root);
 if(root!==path.resolve(c.root)||!fs.statSync(root).isDirectory())throw Error('canonical profile root required');
 function read(n){
  if(!member(n))throw Error('unsafe profile member');
  const p=path.join(root,...n.split('/'));
  if(fs.realpathSync.native(p)!==p)throw Error('profile alias denied');
  const f=fs.openSync(p,'r');try{const st=fs.fstatSync(f);if(!st.isFile()||st.nlink!==1||st.size<1||st.size>1048576)throw Error('unsafe profile bytes');return fs.readFileSync(f)}finally{fs.closeSync(f)}
 }
 const manifest=read('manifest.json'),p=JSON.parse(manifest.toString('utf8').replace(/^\uFEFF/,''));
 if(!candidateManifest(p)||!Array.isArray(p.assets)||p.assets.length>62||p.assets.some(n=>!member(n)||n==='manifest.json'||n==='SKILL.md'))throw Error('unapproved candidate manifest required');
 const names=['manifest.json','SKILL.md',...p.assets];
 if(new Set(names.map(n=>n.toLowerCase())).size!==names.length)throw Error('duplicate members');
 const files=new Map([['manifest.json',manifest]]);let total=manifest.length;
 for(const n of names.slice(1)){const b=read(n);total+=b.length;if(total>4194304)throw Error('profile too large');files.set(n,b)}
 const verified=verifyBundle({files,approvedHash:c.sha256,grants:[]});
 return Object.freeze({id:verified.id,version:verified.version,hash:verified.sha,sourceCommit:c.sourceCommit,members:Object.freeze(names),declared:Object.freeze([...p.capabilities]),read:n=>verified.read(n)});
}
class ProfessionalCatalog{
 constructor(registry,configs=[]){
  if(!Array.isArray(configs)||configs.length>4)throw Error('bounded profile configuration required');
  this.items=configs.map(loadCandidate);
  if(new Set(this.items.map(x=>x.id+':'+x.version)).size!==this.items.length)throw Error('duplicate profile version');
  this.r=registry;
  for(const p of this.items)this.r.registerSource(p.id,p.version,p.hash,p.sourceCommit);
 }
 view(){
  return this.items.map(p=>{
   const row=this.r.db.prepare('SELECT review,evidence FROM candidates WHERE id=? AND hash=?').get(p.id,p.hash);
   return {id:p.id,version:p.version,hash:p.hash,sourceCommit:p.sourceCommit,members:p.members,declared:p.declared,grants:[],review:row.review,evidence:row.evidence,active:false,scope:'candidate instructions only; independent quality unverified'};
  })
 }
 read(hash,name){
  const p=this.items.find(x=>x.hash===hash);
  if(!p||!p.members.includes(name)||!(name==='SKILL.md'||name.startsWith('references/')))throw Error('candidate instruction not configured');
  const bytes=p.read(name);if(bytes.length>65536)throw Error('instruction too large');
  return {id:p.id,version:p.version,hash:p.hash,member:name,text:bytes.toString('utf8').replace(/^\uFEFF/,'')};
 }

}
module.exports={loadCandidate,ProfessionalCatalog,candidateManifest};
