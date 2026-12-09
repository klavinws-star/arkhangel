const modulePath=process.env.ARKHANGEL_PLAYWRIGHT||(()=>{try{return require.resolve('playwright-core/package.json').replace(/[\\/]package\.json$/,'')}catch(e){if(e.code!=='MODULE_NOT_FOUND')throw e;return '../../../release-qa/node_modules/playwright-core'}})();
const {chromium}=require(modulePath);
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
async function launch(){return chromium.launch({executablePath:process.env.ARKHANGEL_CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true})}
async function fresh(browser,options={}){const c=await browser.newContext({viewport:{width:1280,height:900},locale:'en-US',acceptDownloads:true,...options});const p=await c.newPage();p.setDefaultTimeout(5000);await p.goto('https://jspaint.app/',{waitUntil:'commit',timeout:25000});await p.locator('canvas.main-canvas').waitFor({timeout:25000});await p.locator('.swatch.color-button').first().waitFor();return {c,p}}
async function resize(a,w,h){A(Number.isInteger(w)&&Number.isInteger(h)&&w>=160&&h>=120&&w<=1600&&h<=1200);await a.guard();await a.p.keyboard.press('Control+e');const d=a.p.locator('.window:visible');A.equal(await d.count(),1);await d.locator('#unit-px').check();const f=d.locator('input[type=number]');A.equal(await f.count(),2);await f.nth(0).fill(String(w));await f.nth(1).fill(String(h));await d.locator('button[type=submit]').click();await a.guard();A.deepEqual(await a.c.evaluate(e=>[e.width,e.height]),[w,h]);await a.box()}
async function savePNG(a,name){
 A(/^[a-z0-9][a-z0-9-]{0,60}\.png$/.test(name),'invalid filename');
 const target=path.resolve(process.cwd(),name);A(!fs.existsSync(target),'output exists');
 await a.guard();const observed=await a.c.evaluate(c=>c.toDataURL('image/png'));
 await a.p.keyboard.press('Control+Shift+s');
 const d=a.p.locator('.window:visible');await d.locator('.file-name').waitFor();
 A.equal(await d.count(),1);await d.locator('.file-name').fill(name);
 await d.locator('.file-type-select').selectOption('image/png');
 const [download]=await Promise.all([a.p.waitForEvent('download',{timeout:15000}),d.locator('button[type=submit]').click()]);
 await download.saveAs(target);A.equal(await download.failure(),null);
 const bytes=fs.readFileSync(target);A.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
 A.deepEqual([bytes.readUInt32BE(16),bytes.readUInt32BE(20)],await a.c.evaluate(c=>[c.width,c.height]));
 const exact=bytes.equals(Buffer.from(observed.split(',')[1],'base64'));
 return {filename:name,bytes:bytes.length,sha256:crypto.createHash('sha256').update(bytes).digest('hex'),width:bytes.readUInt32BE(16),height:bytes.readUInt32BE(20),exactCanvasEncoding:exact};
}
module.exports={launch,fresh,resize,savePNG};
