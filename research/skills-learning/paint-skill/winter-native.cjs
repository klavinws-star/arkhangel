const {chromium}=require('../../release-qa/node_modules/playwright-core');
const {Paint,ellipse,bezier}=require('./adapter.cjs');const fs=require('node:fs'),A=require('node:assert/strict');
async function native(a,pts,k,kind='Polygon'){
 const t=a.p.locator('.tool[title='+JSON.stringify(kind)+']');A.equal(await t.count(),1);await t.click();a.actions++;
 const opts=a.p.locator('.choose-shape-style .chooser-option');A.equal(await opts.count(),3);await opts.nth(2).click();a.actions++;
 await a.color(k);let r=await a.box(),v=pts.map(t=>a.point(r,t));
 if(kind==='Polygon'){await a.stroke([pts[0],pts[1]]);for(const pt of v.slice(2,-1)){await a.p.mouse.click(...pt);a.actions++}await a.p.mouse.dblclick(...v.at(-1));a.actions++}else{await a.stroke(pts)}
 await a.guard();
}

(async()=>{let b=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});let result={status:'FAIL',checks:[]};try{let c=await b.newContext({viewport:{width:1200,height:850},locale:'en-US'}),p=await c.newPage();await p.goto('https://jspaint.app/',{waitUntil:'commit',timeout:25000});let a=new Paint(p);await a.c.waitFor({timeout:25000});await p.locator('.swatch.color-button').first().waitFor();let start=Date.now();
let check=(n,ok)=>{result.checks.push({name:n,pass:!!ok});A(ok,n)};
let bg=[.02,.02];await a.region(bg,'navy');let dark=await a.pixel(bg);check('background',dark[2]>dark[0]&&dark[2]>dark[1]);
async function shape(pts,seed,k){if(pts.length>20){const x=pts.map(p=>p[0]),y=pts.map(p=>p[1]);await native(a,[[Math.min(...x),Math.min(...y)],[Math.max(...x),Math.max(...y)]],k,'Ellipse')}else{if(pts.length>3&&JSON.stringify(pts[0])===JSON.stringify(pts.at(-1)))pts=pts.slice(0,-1);await native(a,pts,k)}const sw=a.p.locator('.swatch.color-button[data-color='+JSON.stringify(require('./adapter.cjs').COLOR[k])+'] canvas');const expected=await sw.evaluate(e=>Array.from(e.getContext('2d').getImageData(Math.floor(e.width/2),Math.floor(e.height/2),1,1).data));check('interior '+k,(await a.pixel(seed)).join()===expected.join());check('no fill leak '+k,(await a.pixel(bg)).join()===dark.join())}
await shape(ellipse(.79,.20,.055,.098,48),[.79,.20],'gold');
await shape([[.006,.67],[.19,.25],[.38,.67],[.006,.67]],[.19,.50],'sky');
await shape([[.28,.68],[.49,.31],[.73,.68],[.28,.68]],[.49,.55],'light');
await shape([[.006,.68],[.25,.62],[.48,.67],[.75,.59],[.994,.68],[.994,.994],[.006,.994]],[.4,.89],'white');
await shape([[.27,.64],[.47,.64],[.47,.84],[.27,.84]],[.36,.74],'brown');
await shape([[.24,.65],[.37,.46],[.50,.65]],[.37,.59],'wood');
await shape([[.26,.62],[.37,.46],[.48,.62],[.46,.60],[.37,.49],[.28,.60]],[.37,.48],'white');
await shape([[.32,.69],[.36,.69],[.36,.75],[.32,.75]],[.34,.72],'gold');
await shape([[.40,.69],[.44,.69],[.44,.75],[.40,.75]],[.42,.72],'gold');
await shape([[.365,.77],[.395,.77],[.395,.84],[.365,.84]],[.38,.80],'wood');
await shape([[.69,.75],[.72,.75],[.72,.88],[.69,.88]],[.705,.82],'wood');
await shape([[.705,.39],[.61,.80],[.80,.80]],[.705,.70],'green');
await shape([[.705,.40],[.66,.61],[.75,.61]],[.705,.55],'mint');
await a.tool('pen');await a.color('gold');for(let [x,y] of [[.09,.12],[.28,.10],[.45,.16],[.58,.11],[.91,.37],[.83,.43]]){await a.stroke([[x-.006,y],[x+.006,y]]);await a.stroke([[x,y-.011],[x,y+.011]])}
await a.guard();result.status='PASS';result.actions=a.actions;result.moves=a.moves;result.ms=Date.now()-start;await a.c.screenshot({path:'winter-native-canvas.png'});await p.screenshot({path:'winter-native-ui.png'});await c.close();
}catch(e){result.error=e.message;process.exitCode=1}finally{await b.close();fs.writeFileSync('winter-native-results.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result))}})().catch(e=>{console.error(e.message);process.exitCode=1});
