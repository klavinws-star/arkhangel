'use strict';
const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{spawnSync}=require('node:child_process'),{createHash,randomBytes}=require('node:crypto'),{DatabaseSync}=require('node:sqlite');
const {openManager}=require('./task-manager.cjs'),{call}=require('./local-editor.cjs');
const sha=b=>createHash('sha256').update(b).digest('hex');
test('native managed editor: preview, explicit approval, immutable versions, stale conflict, recovery and browser',async t=>{
 const cfg=JSON.parse(fs.readFileSync(process.env.ARK_EDITOR_TEST_CONFIG,'utf8').replace(/^\uFEFF/,''));
 const helper=fs.realpathSync.native(process.env.ARK_EDITOR_HELPER),sha256=process.env.ARK_EDITOR_SHA;
 A.equal(sha(fs.readFileSync(helper)),sha256);
 const dir=fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(),'ark-edit-'))),root=path.join(dir,'objects'),db=path.join(dir,'state.db');
 fs.mkdirSync(root);const backupRoot=path.join(dir,'backups');fs.mkdirSync(backupRoot);
 const p=spawnSync(cfg.inventory.helper,['--inspect-root'],{input:JSON.stringify({root}),encoding:'utf8',windowsHide:true,timeout:5000});
 A.equal(p.status,0);const {rootPin}=JSON.parse(p.stdout);
 const ed={id:'managed-edit',root,rootPin,helper,sha256,names:['notes.md','script.js','extra.txt']};
 const options={db,helper:cfg.helper,approvedHash:cfg.approvedHash,inventoryConfig:cfg.inventory,localEditor:ed,localBackupDirectory:backupRoot};
 let m,browser;
 t.after(async()=>{if(browser)await browser.close();if(m)await m.close();fs.rmSync(dir,{recursive:true,force:true})});
 await A.rejects(openManager({...options,localBackupDirectory:undefined,clientProvisioning:true}),/editor requires local-only/);
 await A.rejects(openManager({...options,localEditor:{...ed,root:cfg.inventory.root}}),/overlaps/);
 m=await openManager(options);
 async function api(route,body,credential=m.session,origin=m.url){
  const res=await fetch(m.url+'/api/local/editor'+route,{method:body===undefined?'GET':'POST',headers:{...(credential?{Authorization:'Bearer '+credential}:{}),...(body===undefined?{}:{Origin:origin,'Content-Type':'application/json'})},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(12000)});
  return {code:res.status,data:await res.json()}
 }
 const obj=id=>path.join(root,'v-'+id.slice(0,48)+'.txt');
 const view=async name=>{const x=await api('/view',{name});A.equal(x.code,200);return x.data};
 const propose=async body=>{const x=await api('/propose',body);A.equal(x.code,201,JSON.stringify(x.data));return x.data};
 const apply=async p=>{const x=await api('/apply',{id:p.id,hash:p.newHash});A.equal(x.code,200,JSON.stringify(x.data));return x.data};
 A.equal((await api('',undefined,null)).code,401);
 A.equal((await api('/propose',{name:'notes.md',expected:null,text:'no'},null)).code,401);
 A.equal((await api('/propose',{name:'notes.md',expected:null,text:'no'},m.session,'http://example.org')).code,403);
 A.equal((await api('/propose',{name:'../notes.md',expected:null,text:'no'})).code,400);
 A.equal((await api('/propose',{name:'unknown.md',expected:null,text:'no'})).code,400);
 A.equal((await api('/propose',{name:'notes.md',expected:null,text:'no',path:root})).code,400);
 A.equal((await api('/propose',{name:'notes.md',expected:null,text:'x'.repeat(65537)})).code,400);
 const one=await propose({name:'notes.md',expected:null,text:'Первая версия\n<script>literal</script>\n'});
 A.equal(one.before,null);A.equal(one.after,'Первая версия\n<script>literal</script>\n');
 A.equal((await view('notes.md')).revision,null);A.deepEqual(fs.readdirSync(root),[]);
 A.equal((await api('/apply',{id:one.id,hash:'0'.repeat(64)})).code,400);A.deepEqual(fs.readdirSync(root),[]);
 await apply(one);A.equal(fs.readFileSync(obj(one.id),'utf8'),one.after);A.equal((await view('notes.md')).text,one.after);
 A.equal((await apply(one)).reused,true);A.equal(fs.readdirSync(root).length,1);
 const two=await propose({name:'notes.md',expected:one.id,text:'Вторая версия'}),stale=await propose({name:'notes.md',expected:one.id,text:'устаревшая'});
 A.equal(two.before,one.after);await apply(two);
 A.equal((await api('/apply',{id:stale.id,hash:stale.newHash})).code,400);A(!fs.existsSync(obj(stale.id)));A.equal((await view('notes.md')).text,two.after);
 const rollback=await propose({name:'notes.md',expected:two.id,rollbackTo:one.id});A.equal(rollback.kind,'rollback');A.equal(rollback.after,one.after);await apply(rollback);
 A.equal((await view('notes.md')).text,one.after);A.equal(fs.readFileSync(obj(two.id),'utf8'),two.after);A.equal((await view('notes.md')).history.length,3);
 let ui=false;
 if(process.env.ARK_EDITOR_UI==='1'&&os.freemem()/1048576>=3072){
  const {chromium}=require(cfg.playwright);browser=await chromium.launch({executablePath:cfg.chrome,headless:true,timeout:10000});
  const page=await browser.newPage({viewport:{width:1100,height:850}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(m.url);A(!(await page.locator('#local-editor').isVisible()));
  await page.locator('#code').fill(m.session);await page.locator('#connect').click();
  await page.locator('#edit-name').waitFor({state:'visible'});await page.locator('#edit-name').selectOption('script.js');await page.locator('#edit-load').click();
  await page.locator('#edit-text').fill('const answer = 42; // <script>literal</script>');
  await page.locator('#edit-propose').click();await page.locator('#edit-review').waitFor({state:'visible'});
  A.equal(await page.locator('#edit-after').textContent(),'const answer = 42; // <script>literal</script>');A.equal(await page.locator('#edit-after script').count(),0);
  A.equal((await view('script.js')).revision,null);
  if(process.env.ARK_EDITOR_SCREENSHOT)await page.locator('#edit-review').screenshot({path:process.env.ARK_EDITOR_SCREENSHOT});
  await page.locator('#edit-apply').click();await page.waitForFunction(()=>document.querySelector('#edit-result').textContent.includes('Сохранена версия'));
  A.equal((await view('script.js')).text,'const answer = 42; // <script>literal</script>');
  await page.locator('#edit-load').click();await page.locator('#edit-export').click();await page.waitForFunction(()=>document.querySelector('#edit-result').textContent.includes('Экспорт проверен'));A.deepEqual(errors,[]);await browser.close();browser=null;ui=true;
 }
 const exported=await api('/export',{name:'notes.md',revision:rollback.id});A.equal(exported.code,200);A.equal(exported.data.state,'verified');A.equal(fs.readFileSync(path.join(root,...exported.data.relative.split('/')),'utf8'),one.after);A.equal(exported.data.hash,one.newHash);A.equal((await api('/export',{name:'notes.md',revision:rollback.id})).data.reused,true);A.equal((await api('/export',{name:'notes.md',revision:one.id})).code,400);
 const recover=await propose({name:'extra.txt',expected:null,text:'recovery exact bytes'});
 // Simulate process interruption after native exclusive creation but before the
 // SQLite head commit, using actual database and native backend in this fixture.
 await m.close();m=null;
 const d=new DatabaseSync(db);d.prepare("UPDATE edit_proposals SET state='dispatched' WHERE id=?").run(recover.id);d.close();
 call(ed,'create',path.basename(obj(recover.id)),Buffer.from(recover.after).toString('base64'));
 m=await openManager(options);A.equal((await view('extra.txt')).revision,null);
 A.equal((await api('/apply',{id:recover.id,hash:recover.newHash})).code,400);
 A.equal((await api('/reconcile',{id:recover.id,hash:'f'.repeat(64)})).code,400);
 A.equal((await api('/reconcile',{id:recover.id,hash:recover.newHash})).code,200);
 A.equal((await view('extra.txt')).text,recover.after);
 // Native duplicate, hard link and modified revision refusal.
 A.throws(()=>call(ed,'create',path.basename(obj(one.id)),Buffer.from('overwrite').toString('base64')),/denied/);
 const link='linked.txt';fs.linkSync(obj(one.id),path.join(root,link));
 A.throws(()=>call(ed,'read',link),/denied/);fs.unlinkSync(path.join(root,link));
 A.equal(fs.readFileSync(obj(one.id),'utf8'),one.after);
 const final=await view('notes.md');await m.close();m=null;
 m=await openManager(options);A.deepEqual(await view('notes.md'),final);
 const snapshotResponse=await fetch(m.url+'/api/local/backups',{method:'POST',headers:{Authorization:'Bearer '+m.session,Origin:m.url,'Content-Type':'application/json'},body:'{}'});
 A.equal(snapshotResponse.status,201);const snapshot=await snapshotResponse.json();A.equal(snapshot.status,'verified');
 const backupFile=path.join(backupRoot,snapshot.id,'manager.db');A.equal(sha(fs.readFileSync(backupFile)),snapshot.sha256);
 const backupDb=new DatabaseSync(backupFile,{readOnly:true});
 try{
  A.equal(backupDb.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
  const revisions=backupDb.prepare("SELECT r.id,r.object,r.hash,p.body FROM edit_revisions r JOIN edit_proposals p ON p.id=r.id ORDER BY r.rowid").all();
  A(revisions.length>=4);for(const r of revisions){const b=Buffer.from(r.body,'base64');A.equal(sha(b),r.hash);A(b.equals(fs.readFileSync(path.join(root,r.object))))}
  A.equal(backupDb.prepare("SELECT rev FROM edit_head WHERE name='notes.md'").get().rev,rollback.id);
 }finally{backupDb.close()}
 await m.close();m=null;
 fs.renameSync(root,root+'-old');fs.mkdirSync(root);
 m=await openManager(options);A.equal((await api('/view',{name:'notes.md'})).code,400);
 A.deepEqual(fs.readdirSync(root),[]);
 console.log(JSON.stringify({result:'PASS',native:true,previewNoWrite:true,exactApproval:true,createEditRollback:true,namedFileExport:true,staleConflict:true,idempotent:true,simulatedCrashRecovery:true,backupExactRevisionBytes:true,hardlinkDenied:true,rootReplacementDenied:true,restart:true,browser:ui}));
});
