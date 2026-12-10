const {chromium}=require('D:/ArkhangelDevelopment/release-qa/node_modules/playwright-core');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../demo'),tag=process.argv[2]||'before';
const server=http.createServer((req,res)=>{if(req.url!=='/'){res.writeHead(404);res.end();return}res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(fs.readFileSync(path.join(root,tag==='before'?'evidence/before-source.html':'index.html')))});
(async()=>{let browser;const checks=[];function check(name,condition){checks.push({name,pass:!!condition});assert.ok(condition,name)}
try{await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;
browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
const context=await browser.newContext({viewport:{width:1280,height:900},permissions:['clipboard-read','clipboard-write']});const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(String(e)));
await page.goto(url);await page.screenshot({path:path.join(root,'evidence',tag+'-desktop.png'),fullPage:true});
check('initial ratio',await page.locator('#ratio').textContent()==='8.71');
await page.locator('#fg').fill('#000000');await page.locator('#bg').fill('#FFFFFF');check('black white 21',await page.locator('#ratio').textContent()==='21.00');check('AAA pass',await page.locator('#aaa').textContent()==='Пройден');
await page.locator('#swap').click();check('swap correct',await page.locator('#fg').inputValue()==='#FFFFFF'&&await page.locator('#ratio').textContent()==='21.00');
await page.locator('#fg').fill('#00000X');check('invalid error',await page.locator('#fg').getAttribute('aria-invalid')==='true');await page.locator('#copy').click();check('invalid export blocked',(await page.locator('#copyStatus').textContent()).includes('Исправьте'));
await page.locator('.preset').nth(2).click();check('preset contrast fails',await page.locator('#normal').textContent()==='Не пройден');check('large passes',await page.locator('#large').textContent()==='Пройден');
await page.locator('#copy').click();await page.waitForFunction(()=>document.querySelector('#copyStatus').textContent.includes('скопирован'));check('clipboard export',(await page.evaluate(()=>navigator.clipboard.readText())).includes('#8C8C8C'));
await page.locator('.preset').first().click();await page.keyboard.press('Tab');check('keyboard focus',await page.evaluate(()=>document.activeElement.tagName==='BUTTON' && getComputedStyle(document.activeElement).outlineStyle!=='none'));
await page.setViewportSize({width:390,height:844});await page.goto(url);await page.screenshot({path:path.join(root,'evidence',tag+'-mobile.png'),fullPage:true});check('mobile horizontal fit',await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));check('mobile controls visible',await page.locator('#fg').isVisible());check('no page errors',errors.length===0);console.log(JSON.stringify({tag,checks,errors},null,2));
}catch(e){console.error(JSON.stringify({tag,checks,error:String(e)},null,2));process.exitCode=1}finally{if(browser)await browser.close();server.close()}})();
