const {chromium}=require('../../release-qa/node_modules/playwright-core');
const fs=require('node:fs'), A=require('node:assert/strict'), crypto=require('node:crypto');
const tools={pen:['Pencil','Карандаш'],fill:['Fill With Color','Заливка']};
const colors={black:'black',red:'hsl(350, 100%, 50%)',green:'hsl(159, 93%, 16%)'};
const circle=(x,y,rx,ry)=>Array.from({length:65},(_,i)=>[x+rx*Math.cos(i*Math.PI/32),y+ry*Math.sin(i*Math.PI/32)]);
const heart=(x,y,s)=>Array.from({length:81},(_,i)=>{let t=i*Math.PI/40;return [x+s*16*Math.sin(t)**3,y-s*(13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t))]});
async function run(b,name,viewport,locale,dpr){
const ctx=await b.newContext({viewport,locale,deviceScaleFactor:dpr}),p=await ctx.newPage(),c=p.locator('canvas.main-canvas'),r={name,viewport,locale,dpr,checks:[],status:'FAIL',actions:0,moves:0};
const check=(n,ok)=>{r.checks.push({name:n,pass:!!ok});A(ok,n)};
const digest=async()=>crypto.createHash('sha256').update(await c.evaluate(e=>e.toDataURL())).digest('hex');
const pixel=pt=>c.evaluate((e,q)=>Array.from(e.getContext('2d').getImageData(Math.floor(q[0]*e.width),Math.floor(q[1]*e.height),1,1).data),pt);
const box=async()=>{A.equal(new URL(p.url()).origin,'https://jspaint.app');let q=await c.boundingBox();A(q&&q.width>50&&q.height>50&&q.x>=0&&q.y>=0&&q.x+q.width<=viewport.width&&q.y+q.height<=viewport.height);return q};
const point=(q,v)=>{A(v.every(x=>Number.isFinite(x)&&x>=.005&&x<=.995),'outside canvas');return [q.x+v[0]*q.width,q.y+v[1]*q.height]};
async function tool(k){let t=p.locator(tools[k].map(v=>'.tool[title='+JSON.stringify(v)+']').join(','));A.equal(await t.count(),1);await t.click();r.actions++;A(tools[k].includes(await p.locator('.tool.selected').getAttribute('title')))}
async function color(k){let v=colors[k],t=p.locator('.swatch.color-button[data-color='+JSON.stringify(v)+']');A.equal(await t.count(),1);await t.click();r.actions++;A.equal(await p.locator('.foreground-color').getAttribute('data-color'),v)}
async function stroke(pts){A(pts.length>=2&&pts.length<=256);let q=await box(),v=pts.map(t=>point(q,t));await p.mouse.move(...v[0]);r.moves++;await p.mouse.down();try{for(const t of v.slice(1)){await p.mouse.move(...t);r.moves++}}finally{await p.mouse.up()}r.actions++}
async function fill(pt){await p.mouse.click(...point(await box(),pt));r.actions++}
try{await p.goto('https://jspaint.app/',{waitUntil:'domcontentloaded',timeout:20000});await c.waitFor({timeout:15000});await p.locator('.swatch.color-button').first().waitFor();r.canvas=await box();let t=Date.now(),blank=await digest();
await tool('pen');await color('black');await stroke([[.08,.12],[.30,.12],[.30,.45],[.08,.45],[.08,.12]]);let outline=await digest();check('outline changed',outline!==blank);
await tool('fill');await color('red');await fill([.19,.28]);let filled=await digest();let inside=await pixel([.19,.28]),out=await pixel([.02,.02]);r.inside=inside;r.outside=out;check('fill contained',inside[0]>200&&inside[1]<80&&out.join()==='255,255,255,255');
await p.keyboard.press('Control+z');r.actions++;check('undo exact',await digest()===outline);await p.keyboard.press('Control+y');r.actions++;check('redo exact',await digest()===filled);
await tool('pen');await color('black');await stroke(circle(.49,.29,.12,.17));await stroke(heart(.77,.28,.008));await tool('fill');await color('green');await fill([.49,.29]);await color('red');await fill([.77,.28]);
let g=await pixel([.49,.29]),h=await pixel([.77,.28]);check('heart and ellipse fill',g[1]>g[0]&&g[1]>g[2]&&h[0]>200&&h[1]<80&&(await pixel([.02,.02])).join()==='255,255,255,255');
let before=await digest(),denied=false;try{await stroke([[.1,.1],[1.2,.1]])}catch(e){denied=true}check('bounds guard',denied&&await digest()===before);r.ms=Date.now()-t;r.hash=await digest();r.status='PASS';
}catch(e){r.error=e.message}finally{try{await c.screenshot({path:name+'-canvas.png'});await p.screenshot({path:name+'-ui.png'})}catch(e){r.screenshotError=e.message}await ctx.close()}return r}
(async()=>{let b=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});try{let results=[];for(let args of [['geometry-en',{width:1200,height:850},'en-US',1],['geometry-ru',{width:960,height:700},'ru-RU',1.25]]){results.push(await run(b,...args));fs.writeFileSync('geometry-results.json',JSON.stringify({browser:b.version(),results},null,2))}console.log(JSON.stringify(results));if(results.some(r=>r.status!=='PASS'))process.exitCode=1}finally{await b.close()}})().catch(e=>{console.error(e.message);process.exitCode=1});
