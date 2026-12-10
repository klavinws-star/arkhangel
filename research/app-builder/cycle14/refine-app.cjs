'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root='cycle14/revision-desk';function edit(file,changes){const p=path.join(root,file);let s=fs.readFileSync(p,'utf8');for(const [a,b] of changes){assert.equal(s.split(a).length,2,file+': '+a);s=s.replace(a,b)}fs.writeFileSync(p,s)}
edit('store.cjs',[
 ["const {DatabaseSync}=require('node:sqlite'),{createHash}=require('node:crypto')","const {DatabaseSync}=require('node:sqlite'),{createHash,randomUUID}=require('node:crypto')"],
 ["constructor(file,initial){","constructor(file,initial,validate){\n  if(typeof validate!=='function')throw Error('Explicit editor-state validator required');this.validate=validate;"],
 ["const json=stateJSON(initial);","const json=stateJSON(initial);this.validate(initial);"],
 ["}else if(version!==1)throw Error('Unsupported database schema');","}else if(version!==1&&version!==2)throw Error('Unsupported database schema');\n   if(version<2){db.exec('CREATE TABLE workspace_identity (singleton INTEGER PRIMARY KEY CHECK(singleton=1), id TEXT NOT NULL CHECK(length(id)=36)); PRAGMA user_version=2');db.prepare('INSERT INTO workspace_identity VALUES(1,?)').run(randomUUID())}\n   this.workspaceId=db.prepare('SELECT id FROM workspace_identity WHERE singleton=1').get()?.id;if(!/^[a-f0-9-]{36}$/.test(this.workspaceId||''))throw Error('Missing workspace identity');"],
 ["const save=kind==='save'?stateJSON(input.state):null;","const save=kind==='save'?stateJSON(input.state):null;if(kind==='save')this.validate(input.state);"]
]);
edit('server.cjs',[
 ["const initial={doc:","const {editorValidator}=require('./editor-validator.cjs');\nconst initial={doc:"],
 ["async function start({workspace,assets}){","async function start({workspace,assets,port=0}){\n if(!Number.isSafeInteger(port)||port<0||port>65535)throw Error('Invalid loopback port');"],
 ["new RevisionStore(path.join(workspace,'revisions.sqlite'),initial)","new RevisionStore(path.join(workspace,'revisions.sqlite'),initial,editorValidator(assets))"],
 ["{session:secret}","{session:secret,workspaceId:store.workspaceId}"],
 ["server.listen(0,'127.0.0.1',ok)","server.listen(port,'127.0.0.1',ok)"],
 ["const [workspace,assets]=process.argv.slice(2);start({workspace,assets})","const [workspace,assets,port='0']=process.argv.slice(2);start({workspace,assets,port:Number(port)})"]
]);
edit('index.html',[
 ["LOCAL STORAGE · PRIVATE","LOCAL WORKSPACE"],
 ['<button id="reconcile" hidden>Check pending receipt</button>','<button id="reconcile" hidden>Check pending receipt</button><button id="retry" hidden>Retry same operation</button>']
]);
edit('app.mjs',[
 ["let session,view,head,baseline,rows=[]","let session,journalKey,view,head,baseline,rows=[]"],
 ["function say(s,error=false)","function rememberPending(value){if(value)sessionStorage.setItem(journalKey,JSON.stringify(value));else sessionStorage.removeItem(journalKey);pending=value}\nfunction say(s,error=false)"],
 ["$('reconcile').hidden=!pending;$('reload').hidden=!conflict;","$('reconcile').hidden=!pending;$('retry').hidden=!pending;$('reconcile').disabled=busy;$('retry').disabled=busy;$('reload').hidden=!conflict;"],
 ["+' characters · '+view.state.doc.lines+' lines'","+' characters · '+view.state.doc.lines+(view.state.doc.lines===1?' line':' lines')"],
 ["async function perform(kind,body){if(pending||busy)return;pending={kind,body};lock(true);say('Saving checkpoint…');","async function perform(kind,body,retry=false){if(busy||(!retry&&pending))return;if(!retry){try{rememberPending({kind,body})}catch{say('Cannot store recovery journal. No save sent; download the draft.',true);return}}lock(true);say('Saving checkpoint…');"],
 ["pending=null;loadRevision(r.revision);$('label').value='';","rememberPending(null);loadRevision(r.revision);$('label').value='';"],
 ["if(e.status&&e.status<500){pending=null;conflict=e.status===409;","if(e.status&&e.status<500){rememberPending(null);conflict=e.status===409;"],
 ["$('reconcile').onclick=async()=>","$('retry').onclick=()=>{if(pending&&!busy)perform(pending.kind,pending.body,true)};\n$('reconcile').onclick=async()=>"],
 ["pending=null;loadRevision(rev.revision);const latest=await syncHistory();","rememberPending(null);loadRevision(rev.revision);$('label').value='';const latest=await syncHistory();"],
 ["session=(await (await fetch('/api/session')).json()).session;const r=await syncHistory();loadRevision(r.revision);$('connection').textContent='Connected';say('Ready to edit')","const binding=await (await fetch('/api/session')).json();session=binding.session;journalKey='revision-desk:pending:'+binding.workspaceId;const r=await syncHistory();loadRevision(r.revision);$('connection').textContent='Connected';const raw=sessionStorage.getItem(journalKey);if(raw){const saved=JSON.parse(raw);if(!saved||!['save','restore'].includes(saved.kind)||typeof saved.body?.op!=='string')throw Error('Invalid recovery journal');pending=saved;if(saved.kind==='save'){const base=await api('/api/revision/'+saved.body.base);loadRevision(base.revision);view.setState(EditorState.fromJSON(saved.body.state,{extensions},fields));head=saved.body.base;$('label').value=saved.body.label}lock(false);say('Recovered unresolved save. Check receipt or retry the exact same operation.',true)}else say('Ready to edit')"]
]);
