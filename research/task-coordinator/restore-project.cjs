'use strict';
// Host-only recovery, independent of the manager and its database.
// Use an explicitly selected new destination root and pinned native helper.
// The checksum detects corruption, not provenance or trust.
const fs=require('node:fs'),path=require('node:path'),{createHash,randomBytes}=require('node:crypto');
const {validateArchive,validateTreeConfig,treeCall}=require('./project-versions.cjs');
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
function main(){
 const [mode,archivePath,helper,helperHash,root,rootPin,treeId,digest]=process.argv.slice(2);
 if(!['--preview','--restore','--verify'].includes(mode)||!path.isAbsolute(archivePath||''))throw Error('usage: --preview ARCHIVE | --restore/--verify ARCHIVE HELPER HELPER_SHA ROOT ROOT_PIN TREE_ID ARCHIVE_SHA');
 const st=fs.lstatSync(archivePath);if(!st.isFile()||st.isSymbolicLink()||st.size>1000000)throw Error('invalid archive input');
 const archive=validateArchive(JSON.parse(fs.readFileSync(archivePath,'utf8').replace(/^\uFEFF/,'')));
 if(mode==='--preview'){if(process.argv.length!==4)throw Error('preview takes only archive');console.log(JSON.stringify({revision:archive.revision,digest:archive.digest,files:archive.files.map(f=>({name:f.name,hash:f.hash,bytes:Buffer.from(f.body,'base64').length}))}));return}
 if(process.argv.length!==10||!path.isAbsolute(root||'')||fs.realpathSync.native(root)!==path.resolve(root)||!hex(rootPin)||!hex(treeId)||digest!==archive.digest)throw Error('explicit canonical root, identity, tree ID and matching archive digest required');
 const t=validateTreeConfig({helper,sha256:helperHash});
 // Never use an existing directory for restore. Verify is a separate read-only action.
 if(mode==='--restore')treeCall(t,root,rootPin,'create',treeId,archive.files);
 const out=treeCall(t,root,rootPin,'verify',treeId,archive.files);
 console.log(JSON.stringify({verified:true,folder:out.folder,files:out.files,digest:archive.digest}));
}
if(require.main===module)try{main()}catch(e){console.error(e.message);process.exitCode=1}
