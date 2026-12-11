'use strict';
const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{spawnSync}=require('node:child_process'),{createHash,randomBytes}=require('node:crypto'),{DatabaseSync}=require('node:sqlite');
const {openManager}=require('./task-manager.cjs'),{call}=require('./local-editor.cjs'),{lineDiff,validateArchive,treeCall}=require('./project-versions.cjs');
const sha=b=>createHash('sha256').update(b).digest('hex'),random=()=>randomBytes(32).toString('hex');
test('real project batch, line diff, full rollback, archive, independent restoration and interrupted commit',async t=>{
 const cfg=JSON.parse(fs.readFileSync(process.env.ARK_EDITOR_TEST_CONFIG,'utf8').replace(/^\uFEFF/,''));
 const helper=fs.realpathSync.native(process.env.ARK_EDITOR_HELPER),sha256=process.env.ARK_EDITOR_SHA,tree={helper:fs.realpathSync.native(process.env.ARK_TREE_HELPER),sha256:process.env.ARK_TREE_SHA};
 A.equal(sha(fs.readFileSync(helper)),sha256);A.equal(sha(fs.readFileSync(tree.helper)),tree.sha256);
 const dir=fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(),'ark-project-version-'))),root=path.join(dir,'objects'),restoreRoot=path.join(dir,'independent-restore'),db=path.join(dir,'state.db');
 fs.mkdirSync(root);fs.mkdirSync(restoreRoot);
 const pin=root=>{const p=spawnSync(cfg.inventory.helper,['--inspect-root'],{input:JSON.stringify({root}),encoding:'utf8',windowsHide:true,timeout:5000});A.equal(p.status,0);return JSON.parse(p.stdout).rootPin};
 const ed={id:'managed-edit',root,rootPin:pin(root),helper,sha256,names:['README.md','app.js','style.css','index.html']};
 const opts={db,helper:cfg.helper,approvedHash:cfg.approvedHash,inventoryConfig:cfg.inventory,localEditor:ed,projectTree:tree};
 let m,browser;
 t.after(async()=>{if(browser)await browser.close();if(m)await m.close();fs.rmSync(dir,{recursive:true,force:true})});
 await A.rejects(openManager({...opts,clientProvisioning:true}),/editor requires local-only/);
 m=await openManager(opts);
 async function api(route,body,credential=m.session,origin=m.url){
  const res=await fetch(m.url+'/api/local/'+route,{method:body===undefined?'GET':'POST',headers:{...(credential?{Authorization:'Bearer '+credential}:{}),...(body===undefined?{}:{Origin:origin,'Content-Type':'application/json'})},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(20000)});
  return {code:res.status,data:await res.json()}
 }
 const project=(route='',body)=>api('project'+route,body),ok=async(p,code=200)=>{const r=await p;A.equal(r.code,code,JSON.stringify(r.data));return r.data},status=()=>ok(project()),snapshot=revision=>ok(project('/view',{revision})),propose=(expected,changes)=>ok(project('/propose',{expected,changes}),201),apply=p=>ok(project('/apply',{id:p.id,digest:p.digest}));
 const initial=(await status()).revision;A.deepEqual((await snapshot(initial)).files,[]);
 A.equal((await api('project',undefined,null)).code,401);A.equal((await api('project/propose',{expected:initial,changes:[]},null)).code,401);
 A.equal((await api('project/propose',{expected:initial,changes:[]},m.session,'http://example.org')).code,403);
 A.equal((await project('/propose',{expected:initial,changes:[{name:'../secret',text:'no'}]})).code,400);
 A.equal((await project('/propose',{expected:initial,changes:[{name:'app.js',text:'a'},{name:'app.js',text:'b'}]})).code,400);
 const one=await propose(initial,[{name:'README.md',text:'first\r\nsecond\n'},{name:'app.js',text:'const n = 1;\n'}]);
 A.equal(one.changes.length,2);A.deepEqual(fs.readdirSync(root),[]);A.equal((await status()).revision,initial);
 A.equal((await project('/apply',{id:one.id,digest:'0'.repeat(64)})).code,400);A.deepEqual(fs.readdirSync(root),[]);
 const first=(await apply(one)).revision;A.equal((await apply(one)).revision,first);A.equal(fs.readdirSync(root).length,2);
 const a=await snapshot(first);A.deepEqual(a.files.map(f=>[f.name,f.text]),[['README.md','first\r\nsecond\n'],['app.js','const n = 1;\n']]);
 const two=await propose(first,[{name:'README.md',text:'first\r\nchanged\n'},{name:'app.js',text:'const n = 2;\n'},{name:'style.css',text:'body { color: black; }\n'}]);
 const stale=await propose(first,[{name:'app.js',text:'stale'}]);
 const d=two.changes.find(x=>x.name==='README.md').diff;A(d.exact);A.deepEqual(d.rows.map(r=>[r.op,r.text]),[[' ','first\r\n'],['-','second\n'],['+','changed\n']]);A.equal(lineDiff('a\n'.repeat(1100),'b\n'.repeat(1100)).exact,false);
 const second=(await apply(two)).revision;A.equal((await project('/apply',{id:stale.id,digest:stale.digest})).code,400);A.equal((await status()).revision,second);
 const rollback=await ok(project('/rollback',{expected:second,revision:first}),201);A(rollback.changes.some(x=>x.name==='style.css'&&x.after===null));const restored=(await apply(rollback)).revision;
 A.deepEqual((await snapshot(restored)).files.map(f=>[f.name,f.text]),a.files.map(f=>[f.name,f.text]));A.equal((await snapshot(second)).files.length,3);
 // Single-file editor remains part of project history.
 const ip=await ok(api('editor/propose',{name:'index.html',expected:null,text:'<p>hello</p>'}),201);
 await ok(api('editor/apply',{id:ip.id,hash:ip.newHash}));const single=(await status()).revision;A.notEqual(single,restored);A.equal((await snapshot(single)).files.length,3);
 let ui=false,archive;
 if(process.env.ARK_PROJECT_UI==='1'&&os.freemem()/1048576>=3072){
  const {chromium}=require(cfg.playwright);browser=await chromium.launch({executablePath:cfg.chrome,headless:true,timeout:10000});
  const page=await browser.newPage({viewport:{width:1100,height:850},acceptDownloads:true}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(m.url);A(!(await page.locator('#project-versions').isVisible()));
  await page.locator('#code').fill(m.session);await page.locator('#connect').click();
  await page.locator('#project-load').waitFor({state:'visible'});await page.locator('#project-load').click();
  await page.locator('textarea[aria-label="app.js"]').fill('const n = 3;\n');
  await page.locator('[data-project-name="style.css"]').check();await page.locator('textarea[aria-label="style.css"]').fill('body { margin: 0; }\n');
  await page.locator('#project-propose').click();await page.locator('#project-review').waitFor({state:'visible'});
  A((await page.locator('#project-diff').textContent()).includes('const n = 3;'));A.equal((await status()).revision,single);
  if(process.env.ARK_PROJECT_SCREENSHOT)await page.locator('#project-review').screenshot({path:process.env.ARK_PROJECT_SCREENSHOT});
  await page.locator('#project-apply').click();await page.waitForFunction(()=>document.querySelector('#project-result').textContent.includes('Сохранена ревизия'));
  const current=(await status()).revision;A.notEqual(current,single);const s=await snapshot(current);A.equal(s.files.find(f=>f.name==='README.md').text,'first\r\nsecond\n');
  await page.locator('#project-history').selectOption(current);
  const event=page.waitForEvent('download');await page.locator('#project-download').click();const dl=await event;archive=JSON.parse(fs.readFileSync(await dl.path(),'utf8'));
  A.deepEqual(archive,await ok(project('/archive',{revision:current})));
  await page.locator('#project-file').setInputFiles({name:'project.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(archive))});
  await page.locator('#project-archive-preview').click();await page.locator('#project-restore').waitFor({state:'visible'});await page.waitForFunction(()=>!document.querySelector('#project-restore').disabled);
  await page.locator('#project-restore').click();await page.waitForFunction(()=>document.querySelector('#project-result').textContent.includes('Рабочая копия проверена'));
  A.deepEqual(errors,[]);await browser.close();browser=null;ui=true;
 }else archive=await ok(project('/archive',{revision:single}));
 validateArchive(archive,ed.names);
 const corrupted=structuredClone(archive);corrupted.files[0].body=Buffer.from('altered').toString('base64');
 A.equal((await project('/archive-preview',{archive:corrupted})).code,400);A.equal((await project('/restore',{archive:corrupted,digest:archive.digest})).code,400);
 const out=await ok(project('/restore',{archive,digest:archive.digest}));A.deepEqual(fs.readdirSync(path.join(root,out.folder)).sort(),archive.files.map(f=>f.name));for(const f of archive.files)A(fs.readFileSync(path.join(root,out.folder,f.name)).equals(Buffer.from(f.body,'base64')));
 A.equal((await ok(project('/restore',{archive,digest:archive.digest}))).reused,true);
 const archivePath=path.join(dir,'archive.json');fs.writeFileSync(archivePath,JSON.stringify(archive,null,2));const cli=path.join(__dirname,'restore-project.cjs'),newId=random(),newPin=pin(restoreRoot);
 const run=args=>spawnSync(process.execPath,[cli,...args],{encoding:'utf8',windowsHide:true,timeout:15000,maxBuffer:16000});
 const previewCli=run(['--preview',archivePath]);A.equal(previewCli.status,0);A.equal(JSON.parse(previewCli.stdout).digest,archive.digest);
 const args=[archivePath,tree.helper,tree.sha256,restoreRoot,newPin,newId,archive.digest];const result=run(['--restore',...args]);A.equal(result.status,0,result.stderr);const independent=JSON.parse(result.stdout);A(independent.verified);A.equal(run(['--verify',...args]).status,0);A.notEqual(run(['--restore',...args]).status,0);
 for(const f of archive.files)A.equal(sha(fs.readFileSync(path.join(restoreRoot,independent.folder,f.name))),f.hash);
 A.throws(()=>treeCall(tree,restoreRoot,newPin,'create',newId,archive.files),/denied/);
 if(process.env.ARK_PROJECT_EVIDENCE){const evidence=process.env.ARK_PROJECT_EVIDENCE;fs.mkdirSync(evidence);fs.copyFileSync(archivePath,path.join(evidence,'archive.json'));fs.cpSync(path.join(restoreRoot,independent.folder),path.join(evidence,'restored'),{recursive:true,errorOnExist:true});fs.writeFileSync(path.join(evidence,'restore-receipt.json'),JSON.stringify(independent,null,2))}
 fs.writeFileSync(path.join(restoreRoot,independent.folder,'extra.txt'),'extra');
 A.throws(()=>treeCall(tree,restoreRoot,newPin,'verify',newId,archive.files),/denied/);
 // Simulated interruption after all immutable objects but before atomic head commit.
 const current=(await status()).revision,recover=await propose(current,[{name:'README.md',text:'recover one'},{name:'app.js',text:'recover two'}]);
 await m.close();m=null;let dbc=new DatabaseSync(db);dbc.prepare("UPDATE project_proposals SET state='dispatched' WHERE id=?").run(recover.id);dbc.close();
 for(const x of recover.changes)call(ed,'create','v-'+x.objectId.slice(0,48)+'.txt',Buffer.from(x.after).toString('base64'));
 m=await openManager(opts);A.equal((await status()).revision,current);A.equal((await project('/apply',{id:recover.id,digest:recover.digest})).code,400);
 const completed=await ok(project('/reconcile',{id:recover.id,digest:recover.digest}));A.equal((await snapshot(completed.revision)).files.find(f=>f.name==='app.js').text,'recover two');
 // Partial dispatch cannot expose any of the new heads; no implicit replay.
 const partial=await propose(completed.revision,[{name:'README.md',text:'partial one'},{name:'app.js',text:'partial two'}]);
 await m.close();m=null;dbc=new DatabaseSync(db);dbc.prepare("UPDATE project_proposals SET state='dispatched' WHERE id=?").run(partial.id);dbc.close();
 const only=partial.changes[0];call(ed,'create','v-'+only.objectId.slice(0,48)+'.txt',Buffer.from(only.after).toString('base64'));
 m=await openManager(opts);A.equal((await project('/reconcile',{id:partial.id,digest:partial.digest})).code,400);A.equal((await status()).revision,completed.revision);
 A.equal((await snapshot(completed.revision)).files.find(f=>f.name==='README.md').text,'recover one');
 const singlePending=await ok(api('editor/propose',{name:'README.md',expected:(await snapshot(completed.revision)).files.find(f=>f.name==='README.md').revision,text:'blocked'}),201);A.equal((await api('editor/apply',{id:singlePending.id,hash:singlePending.newHash})).code,400);
 A.equal((await project('/abandon',{id:partial.id,digest:'f'.repeat(64)})).code,400);A.equal((await ok(project('/abandon',{id:partial.id,digest:partial.digest}))).state,'abandoned');A.equal((await status()).revision,completed.revision);A.equal(fs.existsSync(path.join(root,'v-'+only.objectId.slice(0,48)+'.txt')),true);await ok(api('editor/apply',{id:singlePending.id,hash:singlePending.newHash}));A.notEqual((await status()).revision,completed.revision);
 console.log(JSON.stringify({result:'PASS',abandonPreservesOrphans:true,offlineCli:true,batch:true,exactDiff:true,rollback:true,staleConflict:true,singleInterop:true,archive:true,independentRestore:true,extraFileDenied:true,reconcile:true,partialUnchanged:true,browser:ui,archiveFiles:archive.files.length}));
});
