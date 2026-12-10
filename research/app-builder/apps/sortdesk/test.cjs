'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const {engine,createWorkspace}=require('./engine.cjs'),{makeServer,seed}=require('./server.cjs');
const {chromium}=require(process.env.PLAYWRIGHT_CORE||'playwright-core');
const results=[],roots=[],errors=[];const check=(name,value)=>{assert.ok(value,name);results.push(name);console.log('PASS '+name)};
const root=()=>{const r=createWorkspace(os.tmpdir());roots.push(r);return r};
const evidence=path.resolve(__dirname,'../../cycle02/evidence');fs.mkdirSync(evidence,{recursive:true});
(async()=>{
 const r=root(),a=engine(r);seed(a);const files=a.state().files;const names=files.map(f=>f.name);const original=fs.readFileSync(path.join(r,'inbox','brief.txt'),'utf8');
 const p=a.preview(names);check('preview no output',a.state().active.length===0&&a.state().pending.length===0);
 a.cancel();assert.throws(()=>a.execute(p.id),{code:'STALE'});check('cancel rejects old plan',true);
 assert.throws(()=>a.add('../escape.txt',Buffer.from('x')),{code:'LIMIT'});assert.throws(()=>a.add('NUL.txt',Buffer.from('x')),{code:'LIMIT'});check('path traversal and Windows device rejected',true);
 assert.throws(()=>a.add('brief.txt',Buffer.from('changed')),{code:'CONFLICT'});check('no overwrite import',fs.readFileSync(path.join(r,'inbox','brief.txt'),'utf8')===original);
 const stale=a.preview(['brief.txt']);fs.writeFileSync(path.join(r,'inbox','brief.txt'),'edited');assert.throws(()=>a.execute(stale.id),{code:'STALE'});check('changed source blocks execute',a.state().active.length===0);
 const fresh=a.preview(names);a.execute(fresh.id);const active=path.join(r,'active',fresh.id);check('real disk sorted files',fs.readFileSync(path.join(active,'documents','brief.txt'),'utf8')==='edited'&&fs.existsSync(path.join(active,'images','cover.svg')));
 check('source intact',fs.readdirSync(path.join(r,'inbox')).length===names.length);
 const reloaded=engine(r);check('history on reopen',reloaded.state().active[0].id===fresh.id);
 reloaded.undo(fresh.id);check('undo archives without deletion',!fs.existsSync(active)&&fs.existsSync(path.join(r,'archive',fresh.id,'documents','brief.txt')));
 reloaded.restore(fresh.id);check('restore returns copies',fs.existsSync(active));
 fs.writeFileSync(path.join(active,'documents','brief.txt'),'user edit');assert.throws(()=>reloaded.undo(fresh.id),{code:'VERIFY'});check('modified output retained',fs.readFileSync(path.join(active,'documents','brief.txt'),'utf8')==='user edit');
 const r2=root();let count=0;const bad=engine(r2,{beforeCopy:()=>{if(++count===2)throw Object.assign(Error('injected failure'),{code:'EACCES'})}});seed(bad);const failure=bad.preview(['brief.txt','budget.csv']);assert.throws(()=>bad.execute(failure.id),{code:'PENDING'});check('partial failure retained, no publication',bad.state().pending.length===1&&bad.state().active.length===0&&fs.existsSync(path.join(r2,'pending',failure.id,'documents','brief.txt')));
 const recovered=engine(r2);const retry=recovered.retry(failure.id);recovered.execute(retry.id);check('recovery new batch preserves original partial',recovered.state().pending.length===1&&recovered.state().active.length===1);
 const r3=root();const {server,app,token}=makeServer(r3);seed(app);let browser;await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;
 try{
 const denied=await fetch(url+'/api/state');check('missing token denied',denied.status===403);
 const cross=await fetch(url+'/api/cancel',{method:'POST',headers:{'X-Sortdesk-Token':token,Origin:'http://evil.test','Content-Type':'application/json'},body:'{}'});check('foreign origin denied',cross.status===403);
 const invalid=await fetch(url+'/api/import',{method:'POST',headers:{'X-Sortdesk-Token':token,Origin:url,'Content-Type':'application/json'},body:JSON.stringify({name:'../outside.txt',data:'eA=='})});check('API traversal denied',invalid.status===409);
 browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true});const context=await browser.newContext({viewport:{width:1366,height:900}});const page=await context.newPage();page.on('pageerror',e=>errors.push(String(e)));await page.goto(url);await page.locator('#fileCount').filter({hasText:'6'}).waitFor();
 await page.locator('#fileInput').setInputFiles({name:'extra.txt',mimeType:'text/plain',buffer:Buffer.from('test upload')});await page.locator('#import').click();await page.locator('#fileCount').filter({hasText:'7'}).waitFor();check('browser import real file',fs.readFileSync(path.join(r3,'inbox','extra.txt'),'utf8')==='test upload');
 await page.locator('#selectAll').click();await page.locator('#preview').click();await page.locator('#planCount').filter({hasText:'7'}).waitFor();check('browser preview before write',app.state().active.length===0);await page.screenshot({path:path.join(evidence,'preview.png'),fullPage:true});
 await page.locator('#cancel').click();await page.locator('#planCount').filter({hasText:'0'}).waitFor();check('browser cancel',app.state().active.length===0&&app.state().plan===null);
 await page.locator('#preview').click();await page.locator('#execute').click();await page.locator('#active .batch').waitFor();check('browser execute',app.state().active.length===1);await page.locator('#active button').click();await page.locator('#archive .batch').waitFor();check('browser undo',app.state().archive.length===1);await page.locator('#archive button').click();await page.locator('#active .batch').waitFor();check('browser restore',app.state().active.length===1);
 await page.reload();await page.locator('#active .batch').waitFor();check('browser reload history',await page.locator('#active .batch').count()===1);
 await page.locator('#files input').first().focus();await page.keyboard.press('Space');check('keyboard selection retains focus',await page.locator('#files input').first().evaluate(e=>e===document.activeElement));await page.locator('#selectAll').click();await page.locator('#preview').click();await page.locator('#planCount').filter({hasText:'7'}).waitFor();check('preview uses real destination category',await page.locator('#plan').textContent().then(x=>x.includes('/documents/brief.txt')));check('history shows complete batch location',await page.locator('#active .path').textContent().then(x=>x==='active/'+app.state().active[0].id));await page.screenshot({path:path.join(evidence,'desktop.png'),fullPage:true});
 await page.setViewportSize({width:390,height:844});check('mobile no horizontal overflow',await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.screenshot({path:path.join(evidence,'mobile.png'),fullPage:true});check('no page errors',errors.length===0);
 fs.writeFileSync(path.join(evidence,'sortdesk-tests.json'),JSON.stringify({passed:results,errors,environment:{node:process.version,browser:browser.version()},failure:'injected EACCES, not OS ACL denial'},null,2));await context.close()
 }finally{if(browser)await browser.close();await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>{for(const r of roots)console.log('Fixture retained: '+r)});
