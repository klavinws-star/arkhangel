'use strict';
const fs=require('node:fs'),os=require('node:os'),A=require('node:assert/strict'),{Paint}=require('../v02/adapter.cjs'),{launch,fresh,resize,savePNG}=require('../v02/session.cjs');
const W=480,H=340,pt=([x,y])=>[x/W,y/H],mem=()=>Math.round(os.freemem()/1048576);
(async()=>{let b,c,r={status:'FAIL',groups:0,memory:[mem()],stages:[],saved:[]};try{A(mem()>=1250,'RAM start');b=await launch();const q=await fresh(b,{viewport:{width:800,height:620}});c=q.c;const a=new Paint(q.p);await resize(a,W,H);const t=Date.now();let deadline=t+120000,lastBrush=null,lastColor=null;const gate=()=>{A(mem()>=500,'RAM stop');A(Date.now()<deadline,'deadline')};
const P=async(col,ps,k='polygon')=>{gate();lastBrush=null;lastColor=null;await a.shape(k,ps.map(pt),col);r.groups++};
const L=async(col,ps,opt=0)=>{gate();if(lastBrush===null)await a.tool('brush');if(lastBrush!==opt){await q.p.locator('.chooser-option:visible').nth(opt).click();lastBrush=opt}if(lastColor!==col.join(',')){await a.color(col);lastColor=col.join(',')}await a.stroke(ps.map(pt));r.groups++};
const save=async(name)=>{await q.p.mouse.move(8,8);await a.c.screenshot({path:name+'-view.png'});fs.writeFileSync(name+'-intrinsic.png',Buffer.from((await a.c.evaluate(e=>e.toDataURL('image/png'))).split(',')[1],'base64'));r.saved.push(await savePNG(a,name+'.png'));lastBrush=null;lastColor=null};
async function review(file,label,max=150000){console.log('READY '+label+' '+JSON.stringify(r));let start=Date.now();while(!fs.existsSync(file)&&Date.now()-start<180000){A(mem()>=500,'RAM wait');await q.p.waitForTimeout(300)}A(fs.existsSync(file),'review missing '+file);let v=JSON.parse(fs.readFileSync(file,'utf8'));let stage={label,note:v.note,waitMs:Date.now()-start,groups:0,memory:mem()};r.stages.push(stage);let s=Date.now();deadline=s+max;for(const o of v.operations){if(o.type==='polygon')await P(o.color,o.points);else if(o.type==='ellipse')await P(o.color,o.points,'ellipse');else if(o.type==='rect')await P(o.color,o.points,'rect');else await L(o.color,o.points,o.opt??0);stage.groups++}stage.drawMs=Date.now()-s}
await a.tool('fill');await a.color([69,89,108]);await q.p.mouse.click(...a.point(await a.box(),pt([10,10])));r.groups++;
// coarse, color-value masses only. No small detail before owner-side visual review.
await P([93,112,128],[[3,149],[46,126],[84,141],[116,113],[165,135],[206,110],[239,126],[274,106],[318,130],[361,114],[402,134],[477,121],[477,260],[3,260]]);
await P([61,84,96],[[3,190],[36,157],[65,170],[104,132],[132,170],[158,141],[186,179],[215,151],[240,185],[270,157],[303,184],[335,150],[372,173],[403,132],[441,169],[477,149],[477,267],[3,267]]);
await P([105,130,148],[[3,231],[63,215],[114,224],[169,208],[220,220],[265,210],[318,214],[370,205],[418,219],[477,210],[477,337],[3,337]]);
await P([154,170,180],[[3,294],[53,277],[106,267],[165,250],[205,232],[231,226],[246,228],[229,242],[210,257],[211,272],[254,294],[319,315],[380,337],[3,337]]);
await P([37,54,63],[[27,3],[59,3],[65,84],[58,137],[69,204],[87,247],[57,252],[46,221],[39,176],[37,123],[32,60]]);
await P([42,60,67],[[438,3],[466,3],[461,77],[455,140],[463,190],[477,216],[477,251],[449,246],[429,221],[427,173],[433,106]]);
await P([75,94,105],[[289,227],[335,218],[365,224],[388,244],[367,254],[320,254],[281,244]]);
await P([125,94,69],[[323,214],[351,210],[349,294],[322,302],[319,281]]);
await P([35,42,45],[[311,118],[331,99],[356,102],[375,118],[368,204],[319,213]]);
await P([225,154,83],[[319,129],[349,125],[348,194],[325,198]]);
await P([157,94,53],[[349,125],[367,120],[360,187],[348,194]]);
await P([37,43,45],[[306,120],[328,96],[351,91],[380,114],[371,125],[346,131],[316,131]]);
await P([33,43,47],[[316,198],[348,194],[367,186],[369,202],[349,211],[320,216]]);
r.baseMs=Date.now()-t;r.baseGroups=r.groups;await save('tonal');await review('structure-review.json','structure',160000);await save('developed');await review('finish-review.json','finish',130000);await save('lantern-final');r.status='PASS';r.ms=Date.now()-t;r.memory.push(mem());
}catch(e){r.error=e.message;process.exitCode=1;if(c)try{await c.pages()[0].locator('canvas.main-canvas').screenshot({path:'partial.png',timeout:2000})}catch{}}finally{fs.writeFileSync('results.json',JSON.stringify(r,null,2));console.log(JSON.stringify(r));if(c)await c.close().catch(()=>{});if(b)await b.close().catch(()=>{})}})();
