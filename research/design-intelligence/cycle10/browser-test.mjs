import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';import {createRequire} from 'node:module';import {spawn,execFileSync} from 'node:child_process';import {captureGeometry,compareGeometry} from '../design-intelligence/references/geometry-audit.mjs';
const root=path.dirname(fileURLToPath(import.meta.url)),require=createRequire(import.meta.url),out=path.join(root,'evidence'),checks=[],geometry=[];
const mem=Number(execFileSync('powershell.exe',['-NoProfile','-Command','(Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory'],{encoding:'utf8'}).trim())/1024;
if(!Number.isFinite(mem)||mem<3072){console.log('BLOCKED '+mem);process.exit(2)}
const {chromium}=require('D:/ArkhangelDevelopment/release-qa/node_modules/playwright-core'),{jpegjs}=require('D:/ArkhangelDevelopment/release-qa/node_modules/playwright-core/lib/utilsBundle.js');
const server=spawn(process.execPath,[path.join(root,'../serve.cjs')],{cwd:root,env:{...process.env,DESIGN_PORT:'0'},stdio:['ignore','pipe','pipe']});
function check(name,pass,details){checks.push({name,pass:!!pass,details});console.log((pass?'PASS ':'FAIL ')+name)}
const selectors={heading:'h1',pair:'#dataset',controls:'.settings',status:'#status',proof:'#proofs',current:'#b',export:'#export'};
const ctx={route:'light-table logical default pair',state:'atelier default',theme:'light',fontEnvironment:'same Chromium session Windows'};
let browser;
try{
 const url=await new Promise((resolve,reject)=>{let buf='';server.stdout.on('data',d=>{buf+=d;const m=buf.match(/http:\/\/127\.0\.0\.1:\d+\//);if(m)resolve(m[0])});server.on('error',reject);server.on('exit',c=>reject(Error('server exit '+c)));setTimeout(()=>reject(Error('server timeout')),10000).unref()});
 browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
 const c=await browser.newContext({viewport:{width:1280,height:900},acceptDownloads:true}),errors=[];
 const ready=p=>p.waitForFunction(()=>!document.querySelector('#export').disabled,{},{timeout:10000});
 for(const w of [1280,768,390,320]){
  const old=await c.newPage(),p=await c.newPage();p.on('pageerror',e=>errors.push(String(e)));
  for(const [page,cycle] of [[old,'08'],[p,'09']]){await page.setViewportSize({width:w,height:900});await page.goto(url+'cycle'+cycle+'/review/index.html');await ready(page)}
  const a=await old.evaluate(captureGeometry,selectors),b=await p.evaluate(captureGeometry,selectors),cmp=compareGeometry(a,b,{contextA:ctx,contextB:ctx});
  geometry.push({viewport:w,comparison:cmp,firstProofY:{before:a.items.proof.rect.y,after:b.items.proof.rect.y}});
  await p.screenshot({path:path.join(out,'review-'+w+'.png')});
  check(w+' page fits',!b.pageOverflow);check(w+' first proof earlier',b.items.proof.rect.y<a.items.proof.rect.y,{before:a.items.proof.rect.y,after:b.items.proof.rect.y});
  check(w+' SSIM matches Node',await p.locator('#ssim').textContent()==='0,551');check(w+' default view',await p.locator('#view').inputValue()===(w<=650?'b':'all'));if(w<=650){check(w+' only new proof visible',await p.locator('#b').isVisible()&&!await p.locator('#a').isVisible());await p.locator('#view').focus();await p.keyboard.press('End');await p.keyboard.press('Enter');check(w+' keyboard diff view',await p.locator('#diff').isVisible()&&!await p.locator('#b').isVisible());await p.screenshot({path:path.join(out,'diff-'+w+'.png')})}
  await old.close();await p.close();
 }
 const p=await c.newPage();p.on('pageerror',e=>errors.push(String(e)));await p.goto(url+'cycle09/review/index.html');await ready(p);const l=s=>p.locator(s);
 check('historical pixel count',await l('#ratio').textContent()==='28,77%');await l('#dataset').selectOption('control');await ready(p);check('identical control both metrics',await l('#ratio').textContent()==='0%'&&await l('#ssim').textContent()==='1,000');await l('#dataset').selectOption('fond');await ready(p);check('Fond both metrics',await l('#ratio').textContent()==='12,21%'&&await l('#ssim').textContent()==='0,486');
 await l('#threshold').fill('0.2');check('old export invalidated',await l('#export').isDisabled());await l('#run').focus();await p.keyboard.press('Enter');await ready(p);check('threshold changes pixels not SSIM',await l('#count').textContent().then(s=>s.replace(/\s/g,'').includes('27958'))&&await l('#ssim').textContent()==='0,486');await l('#aa').check();await l('#run').click();await ready(p);check('AA result',await l('#count').textContent().then(s=>s.replace(/\s/g,'').includes('37342')));
 const dl=p.waitForEvent('download');await l('#export').click();const d=await dl,report=JSON.parse(fs.readFileSync(await d.path(),'utf8'));check('actual JSON export two metrics',report.count===37342&&Math.abs(report.structure.score-.4857762900703912)<1e-8&&report.automaticApproval===false);fs.writeFileSync(path.join(out,'export-sample.json'),JSON.stringify(report,null,2));
 await l('#dataset').selectOption('local');
 const jpeg=(w,h)=>jpegjs.encode({width:w,height:h,data:Buffer.alloc(w*h*4,255)},90).data;
 await l('#aFile').setInputFiles({name:'a.jpg',mimeType:'image/jpeg',buffer:jpeg(16,16)});await l('#bFile').setInputFiles({name:'b.jpg',mimeType:'image/jpeg',buffer:jpeg(16,16)});await ready(p);check('real local JPEG decoded',await l('#ssim').textContent()==='1,000'&&await l('#ratio').textContent()==='0%');
 await l('#bFile').setInputFiles({name:'b.jpg',mimeType:'image/jpeg',buffer:jpeg(17,16)});await p.waitForFunction(()=>document.querySelector('#status').textContent.includes('Размеры кадров различаются'));check('dimension mismatch no stale export',await l('#export').isDisabled()&&await l('#ssim').textContent()==='—');
 await l('#aFile').setInputFiles({name:'a.jpg',mimeType:'image/jpeg',buffer:jpeg(8,8)});await l('#bFile').setInputFiles({name:'b.jpg',mimeType:'image/jpeg',buffer:jpeg(8,8)});await ready(p);check('small JPEG pixel only',await l('#ratio').textContent()==='0%'&&await l('#ssim').textContent()==='—');
 await l('#bFile').setInputFiles({name:'invalid.png',mimeType:'image/png',buffer:Buffer.from('bad png')});await p.waitForFunction(()=>document.querySelector('#status').textContent.includes('Не удалось открыть'));check('invalid image clears result',await l('#export').isDisabled());
 await l('#aFile').setInputFiles(path.join(root,'../cycle02/evidence/before-index-390.png'));await l('#bFile').setInputFiles(path.join(root,'../cycle02/evidence/after-index-390.png'));await ready(p);check('PNG recovers',await l('#ssim').textContent()==='0,551');
 check('no page errors',!errors.length,errors);
 // Independently declared geometry fixture: exact stable IDs, no OCR or inference.
 const f=await c.newPage(),sel={stable:'#stable',moved:'#moved',resized:'#resized',text:'#text',missing:'#missing',duplicate:'.duplicate',hidden:'#hidden'};
 await f.setContent('<style>body{margin:0}div{position:absolute;width:100px;height:20px;left:10px}#moved{top:30px}#resized{top:60px}#text{top:90px}#missing{top:120px}.duplicate{top:150px}#hidden{top:180px}</style><div id=stable>Stable</div><div id=moved>Moved</div><div id=resized>Resized</div><div id=text>Old</div><div id=missing>Gone</div><div class=duplicate>One</div><div id=hidden>Hide</div>');
 const a=await f.evaluate(captureGeometry,sel);await f.evaluate(()=>{document.querySelector('#moved').style.top='46px';document.querySelector('#resized').style.width='132px';document.querySelector('#text').textContent='New';document.querySelector('#missing').remove();document.body.append(document.querySelector('.duplicate').cloneNode(true));document.querySelector('#hidden').hidden=true});
 const b=await f.evaluate(captureGeometry,sel),g=compareGeometry(a,b,{contextA:ctx,contextB:ctx}),by=Object.fromEntries(g.items.map(x=>[x.id,x]));
 check('geometry stable unchanged',by.stable.status==='unchanged');check('geometry exact +16px',by.moved.delta.y===16);check('geometry exact +32px width',by.resized.delta.width===32);check('geometry text changed',by.text.changes.includes('text'));check('geometry missing/duplicate/hidden blocked',g.status==='blocked'&&by.missing.after==='missing'&&by.duplicate.after==='duplicate'&&by.hidden.after==='hidden');check('geometry viewport/context mismatch',compareGeometry(a,b,{contextA:ctx,contextB:{...ctx,state:'other'}}).status==='blocked');check('geometry incomplete context exploratory',compareGeometry(a,b).status==='exploratory_only');
 fs.writeFileSync(path.join(out,'geometry-fixture.json'),JSON.stringify({before:a,after:b,comparison:g},null,2));await f.close();await p.close();
}catch(e){check('test execution',false,String(e))}finally{if(browser)await browser.close();server.kill();fs.writeFileSync(path.join(out,'browser.json'),JSON.stringify({platform:'windows',freeMiB:mem,checks,geometry},null,2));console.log('RESULT '+checks.filter(x=>x.pass).length+'/'+checks.length);if(checks.some(x=>!x.pass))process.exitCode=1}
