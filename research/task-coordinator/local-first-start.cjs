'use strict';
// A release-local Windows launcher; no installer, network, automatic grant or service.
const fs=require('node:fs'),path=require('node:path'),A=require('node:assert/strict'),{createHash}=require('node:crypto'),{spawn}=require('node:child_process');
const root=__dirname,read=n=>JSON.parse(fs.readFileSync(path.join(root,n),'utf8').replace(/^\uFEFF/,''));
const fileSha=p=>createHash('sha256').update(fs.readFileSync(p)).digest('hex');
function start(){
 const pins=read('owner-artifacts.json'),release=read('release-manifest.json');
 A.equal(pins.version,1);A.equal(release.mode,'local-owner');A.equal(release.remoteGrants,false);
 A.equal(fileSha(path.join(root,'release-manifest.json')),pins.releaseManifest);
 A.equal(fileSha(path.join(root,'owner-local.json')),pins.ownerConfig);
 A.equal(fileSha(path.join(root,'manager-local.json')),pins.managerConfig);
 A.match(pins.shell,/^ArkhangelLocal[-a-zA-Z0-9]*\.exe$/);
 const exe=path.join(root,pins.shell);A.equal(fileSha(exe),pins.shellSha256);
 for(const [f,h] of Object.entries(release.files)){A.match(f,/^[a-zA-Z0-9_.-]+$/);A.equal(fileSha(path.join(root,'runtime',f)),h)}
 const cfg=read('manager-local.json'),owner=read('owner-local.json');
 A.equal(cfg.allowClientGrant,false);A.equal(cfg.allowClientPlanProposals,false);A.equal(Object.keys(owner).length,5);
 A.equal(fileSha(owner.node),owner.nodeSha256);
 const {loadCandidate}=require('./runtime/professional-catalog.cjs');
 A.deepEqual(cfg.professional.map(c=>loadCandidate(c).hash),release.profilePins);
 const {acquireOwner}=require('./runtime/owner-lease.cjs');
 let free;try{free=acquireOwner(cfg.db)}catch(e){if(e.message==='QA owner lease unavailable'){console.log('Owner lease unavailable. Check the existing ARKHANGEL Local window. No duplicate launched.');return}throw e}
 free();
 // The manager itself acquires the authoritative lease again at startup.
 const p=spawn(exe,[path.join(root,'owner-local.json'),'--local-start'],{cwd:root,detached:true,stdio:'ignore',windowsHide:false});
 p.on('error',()=>{console.error('Local owner window could not start');process.exitCode=1});
 p.on('spawn',()=>{console.log('Local owner window launched. Its authenticated status confirms readiness.');p.unref()});
}
try{start()}catch(e){console.error('Local release validation failed. No launch. '+e.message);process.exitCode=1}
