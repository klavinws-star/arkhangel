'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{once}=require('node:events'),{createHash}=require('node:crypto'),os=require('node:os');
const {createServer}=require('./server.cjs');
const hash=b=>createHash('sha256').update(b).digest('hex');
const read=f=>fs.readFileSync(path.join(__dirname,f));
const seed=JSON.parse(read('seed.json')),brief=JSON.parse(read('brief.json')),protocol=JSON.parse(read('protocol.json'));
const frozen=Object.fromEntries(['seed.json','brief.json','protocol.json'].map(f=>[f,hash(read(f))]));
const sourceSha256=hash(Buffer.concat(['index.html','style.css','app.js','server.cjs'].map(read)));
const output=process.env.ARK_PRODUCT_EVIDENCE;
if(!output||!path.isAbsolute(output)||fs.existsSync(output))throw Error('Explicit new evidence directory required');
if(os.freemem()/1048576<3072)throw Error('Memory gate: 3072 MiB free required');
const cfg=JSON.parse(fs.readFileSync(process.env.ARK_ROUTING_TEST_CONFIG,'utf8').replace(/^\uFEFF/,''));
const {chromium}=require(cfg.playwright);
const passed=[],screens=[],geometry=[],states=[],timing=[];
async function getState(page){return page.evaluate(()=>new Promise((res,rej)=>{const r=indexedDB.open('sled-field-journal-v1',1);r.onsuccess=()=>{const d=r.result,t=d.transaction('journal'),q=t.objectStore('journal').get('main');t.oncomplete=()=>{d.close();res(q.result)};t.onerror=()=>{d.close();rej(t.error)}};r.onerror=()=>rej(r.error)}))}
const rowIds=p=>p.locator('[data-note-id]').evaluateAll(nodes=>nodes.map(x=>x.dataset.noteId));
async function waitText(page,loc,expected){await page.waitForFunction(([s,t])=>document.querySelector(s)?.textContent.includes(t),[loc,expected],{timeout:5000})}
const mark=(mode,id,info)=>{passed.push(mode+' '+id+' '+info);console.log(mode+' '+id+' PASS '+info)};
async function snap(page,file){const png=await page.screenshot({path:path.join(output,file),fullPage:false});screens.push({file,sha256:hash(png),viewport:page.viewportSize()})}
async function measure(page,name){const elements=await page.evaluate(()=>Object.fromEntries(['navigation','primary','hero','metrics','globalRail','taskRows','primaryAction'].map(k=>{const sel=k==='taskRows'?'[data-note-id]':'[data-region="'+k+'"]',a=[...document.querySelectorAll(sel)].map(e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height]}).filter(r=>r[2]>0&&r[3]>0);return [k,{count:a.length,rects:a.slice(0,20)}]})));const dims=await page.evaluate(()=>({documentWidth:document.documentElement.scrollWidth,viewportWidth:innerWidth}));geometry.push({name,viewport:page.viewportSize(),...dims,elements});A(dims.documentWidth<=dims.viewportWidth+1,'horizontal overflow')}
async function captureState(mode,id,page){const s=await getState(page);states.push({mode,task:id,stateSha256:hash(JSON.stringify(s)),revision:s.revision,count:s.notes.length});return s}
(async()=>{let server,browser;fs.mkdirSync(output);
 try{
  server=createServer();server.listen(0,'127.0.0.1');await once(server,'listening');const origin='http://127.0.0.1:'+server.address().port;
  A.equal((await fetch(origin+'/../server.cjs')).status,404);A.equal((await fetch(origin,{method:'POST'})).status,405);A.equal(await new Promise((resolve,reject)=>{const q=require('node:http').get(origin,{headers:{Host:'example.org'}},res=>{res.resume();resolve(res.statusCode)});q.on('error',reject)}),403);
  browser=await chromium.launch({executablePath:cfg.chrome,headless:true,timeout:10000});
  for(const mode of ['folio','chronicle']){
   const context=await browser.newContext({viewport:{width:1440,height:900},acceptDownloads:true}),page=await context.newPage(),errors=[],foreign=[];
   context.on('page',p=>p.on('pageerror',e=>errors.push(e.message)));page.on('pageerror',e=>errors.push(e.message));context.on('request',r=>{if(!r.url().startsWith(origin+'/')&&!r.url().startsWith('blob:'))foreign.push(r.url())});
   const start=Date.now();await page.goto(origin+'/?view='+mode);await waitText(page,'#status','6 демонстрационных');A.deepEqual(await getState(page),{revision:0,notes:seed});
   await snap(page,mode+'-desktop.png');await measure(page,mode+'-desktop');
   await page.locator('[data-note-id="n2"]').click();await waitText(page,'#entry-body h2',seed[1].title);A((await page.locator('#entry-body').textContent()).includes(seed[1].body));await captureState(mode,'T1',page);mark(mode,'T1','exact seed and selection');
   const search=page.locator('#search');await search.fill('');await search.pressSequentially('сосновый',{delay:15});A.deepEqual(await rowIds(page),['n1']);A(await search.evaluate(e=>document.activeElement===e));
   await page.locator('#category').selectOption('Идеи');A.deepEqual(await rowIds(page),[]);await waitText(page,'#entry-body','Нет записей');await snap(page,mode+'-empty.png');await page.locator('#category').selectOption('');await search.fill('');A.deepEqual(await rowIds(page),seed.map(n=>n.id));mark(mode,'T2','real typing, category, empty/reset, focus');
   await page.locator('#new').click();await page.locator('#note-title').fill('Новая тестовая заметка');await page.locator('#note-date').fill('2026-10-19');await page.locator('#note-place').fill('Лабораторный маршрут');await page.locator('#note-category').selectOption('Идеи');await page.locator('#note-body').fill('Проверка <script>alert(1)</script> как текста.');
   await snap(page,mode+'-editor.png');await page.locator('#save').click();await waitText(page,'#status','Запись сохранена');let s=await getState(page);A.equal(s.revision,1);A.equal(s.notes.length,7);const n=s.notes.find(x=>x.title==='Новая тестовая заметка');A.equal(n.body,'Проверка <script>alert(1)</script> как текста.');A.equal(await page.locator('#entry-body script').count(),0);
   await page.reload();await waitText(page,'#entry-body h2',n.title);A.deepEqual(await getState(page),s);mark(mode,'T3','literal text, real persisted create and reload');
   await page.locator('#edit').click();await page.locator('#note-title').fill('Уточнённая заметка');await page.locator('#save').click();await waitText(page,'#entry-body h2','Уточнённая заметка');s=await getState(page);A.equal(s.revision,2);
   await page.locator('#edit').click();await page.locator('#note-title').fill('Не сохранять');await page.locator('#cancel-edit').click();A.deepEqual(await getState(page),s);mark(mode,'T4','edit and cancel');
   await page.locator('#archive').click();await waitText(page,'#status','перемещена в архив');A(!(await rowIds(page)).includes(n.id));await page.locator('#show-archive').check();A.deepEqual(await rowIds(page),[n.id]);await page.locator('#archive').click();await waitText(page,'#status','возвращена');await page.locator('#show-archive').uncheck();A((await rowIds(page)).includes(n.id));A.deepEqual((await getState(page)).notes,s.notes);mark(mode,'T5','reversible archive');
   const downloadPromise=page.waitForEvent('download');await page.locator('#export').click();const dl=await downloadPromise;const exported=JSON.parse(fs.readFileSync(await dl.path(),'utf8'));const actual=await getState(page);A.deepEqual(exported.notes,[...actual.notes].sort((a,b)=>b.date.localeCompare(a.date)||a.id.localeCompare(b.id)));
   await page.locator('#import').click();const f=page.locator('#import-file');const setFile=x=>f.setInputFiles({name:'copy.json',mimeType:'application/json',buffer:Buffer.from(typeof x==='string'?x:JSON.stringify(x))});
   await setFile('{ invalid');await waitText(page,'#import-error','Неверный JSON');A(await page.locator('#apply-import').isDisabled());A.deepEqual(await getState(page),actual);
   const imported={...seed[0],id:'import-1',title:'Из резервной копии',date:'2026-10-20',demo:false};
   await setFile({format:'sled-journal',version:1,notes:[imported,imported]});await waitText(page,'#import-error','повтор идентификаторов');A(await page.locator('#apply-import').isDisabled());
   await setFile({format:'sled-journal',version:1,notes:[{...seed[0],title:'Конфликт'}]});await waitText(page,'#import-error','Конфликт идентификаторов');A.deepEqual(await getState(page),actual);
   await setFile({format:'sled-journal',version:1,notes:[imported,seed[0]]});await waitText(page,'#import-preview','Новых записей: 1. Совпадающих: 1');A.deepEqual(await getState(page),actual);await page.locator('#apply-import').click();await waitText(page,'#status','Добавлено записей: 1');A.equal((await getState(page)).notes.length,8);mark(mode,'T6','actual export, validation, explicit additive import');
   const second=await context.newPage();await second.goto(origin+'/?view='+mode);await waitText(second,'#entry-body h2','Из резервной копии');
   await page.locator('[data-note-id="import-1"]').click();await page.locator('#edit').click();await second.locator('#edit').click();
   await page.locator('#note-title').fill('Сохранённое изменение');await second.locator('#note-title').fill('Устаревший черновик');await page.locator('#save').click();await waitText(page,'#entry-body h2','Сохранённое изменение');const first=await getState(page);await second.locator('#save').click();await waitText(second,'#edit-error','Журнал изменён');A.equal(await second.locator('#note-title').inputValue(),'Устаревший черновик');A.deepEqual(await getState(second),first);await snap(second,mode+'-conflict.png');await second.locator('#cancel-edit').click();await second.close();mark(mode,'T7','real cross-tab transaction, stale draft retained');
   await page.setViewportSize({width:390,height:844});await page.evaluate(()=>scrollTo(0,0));await measure(page,mode+'-mobile');await snap(page,mode+'-mobile.png');
   await page.locator('[data-note-id="n2"]').click();A(await page.locator('#entry').evaluate(e=>e===document.activeElement));await waitText(page,'#entry-body h2',seed[1].title);await page.locator('#new').focus();await page.keyboard.press('Enter');A(await page.locator('#editor').isVisible());A(await page.locator('#note-title').evaluate(e=>e===document.activeElement));await page.keyboard.press('Escape');A(!(await page.locator('#editor').isVisible()));
   A.deepEqual(errors,[]);A.deepEqual(foreign,[]);A.equal((await getState(page)).notes.length,8);mark(mode,'T8','mobile reflow, native keyboard modal, zero JS errors/external requests');
   timing.push({mode,elapsedMs:Date.now()-start});await context.close()
  }
  const observation={frozen,sourceSha256,passed,screens,geometry,states,timing,version:browser.version(),independentReview:false};fs.writeFileSync(path.join(output,'receipt.json'),JSON.stringify(observation,null,2));console.log(JSON.stringify({result:'PASS',tasks:passed.length,screens:screens.length,layouts:2,timing}));
 }catch(e){fs.writeFileSync(path.join(output,'failure.txt'),String(e.stack||e));console.error(e);process.exitCode=1}
 finally{if(browser)await browser.close();if(server){server.closeAllConnections();await new Promise(r=>server.close(r))}}
})()
