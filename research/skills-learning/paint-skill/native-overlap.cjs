const {chromium}=require('../../release-qa/node_modules/playwright-core');
const {Paint}=require('./adapter.cjs');const A=require('node:assert/strict'),fs=require('node:fs');
async function native(a,pts,k,kind='Polygon'){
 const t=a.p.locator('.tool[title='+JSON.stringify(kind)+']');A.equal(await t.count(),1);await t.click();a.actions++;
 const opts=a.p.locator('.choose-shape-style .chooser-option');A.equal(await opts.count(),3);await opts.nth(2).click();a.actions++;
 await a.color(k);let r=await a.box(),v=pts.map(t=>a.point(r,t));
 if(kind==='Polygon'){await a.stroke([pts[0],pts[1]]);for(const pt of v.slice(2,-1)){await a.p.mouse.click(...pt);a.actions++}await a.p.mouse.dblclick(...v.at(-1));a.actions++}else{await a.stroke(pts)}
 await a.guard();
}
(async()=>{let b=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true}),result={status:'FAIL',checks:[]};try{let c=await b.newContext({viewport:{width:1200,height:850},locale:'en-US'}),p=await c.newPage();await p.goto('https://jspaint.app/',{waitUntil:'commit',timeout:25000});let a=new Paint(p);await a.c.waitFor({timeout:25000});await p.locator('.swatch.color-button').first().waitFor();let start=Date.now();
await native(a,[[.15,.15],[.65,.55]],'red','Rectangle');let r=await a.pixel([.3,.3]);A(r[0]>200&&r[1]<80,'native rectangle');result.checks.push('native rectangle opaque');
await native(a,[[.4,.1],[.8,.4],[.4,.65]],'green');let overlap=await a.pixel([.5,.3]),newarea=await a.pixel([.7,.4]);result.overlap=overlap;result.newarea=newarea;A(overlap[1]>overlap[0]&&overlap[1]>overlap[2]&&overlap.join()===newarea.join(),'native polygon opacity across prior colors');result.checks.push('native polygon opaque across two previous regions');result.status='PASS';result.actions=a.actions;result.ms=Date.now()-start;await a.c.screenshot({path:'native-overlap.png'});await c.close()}catch(e){result.error=e.message;process.exitCode=1}finally{await b.close();fs.writeFileSync('native-overlap-results.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result))}})().catch(e=>{console.error(e.message);process.exitCode=1});