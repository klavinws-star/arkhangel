'use strict';
const {Paint,bezier}=require('../v02/adapter.cjs'),{launch,fresh,resize,savePNG}=require('../v02/session.cjs'),A=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os');
const mem=()=>Math.round(os.freemem()/1048576);
const C={paper:[241,233,215],shadow:[207,198,181],dark:[49,85,96],body:[100,149,151],rim:[218,228,214],coffee:[105,69,46]};
(async()=>{let b,ctx,r={status:'FAIL',checks:[],memory:[mem()]};try{A(mem()>=1100,'low RAM before browser');b=await launch();const q=await fresh(b,{viewport:{width:800,height:640}});ctx=q.c;const a=new Paint(q.p);await resize(a,360,260);
const E=(k,x,y,X,Y)=>a.shape('ellipse',[[x,y],[X,Y]],C[k]);
await a.tool('fill');await a.color(C.paper);await q.p.mouse.click(...a.point(await a.box(),[.05,.05]));
await E('shadow',.19,.76,.84,.88);await E('dark',.61,.39,.87,.69);
await a.shape('polygon',[[.23,.31],[.67,.31],[.63,.73],[.58,.79],[.32,.79],[.26,.73]],C.body);
await E('dark',.23,.23,.67,.40);await E('rim',.24,.24,.66,.385);await E('coffee',.275,.265,.625,.36);
await q.p.mouse.move(8,8);await a.c.screenshot({path:'cup-before.png'});r.memory.push(mem());r.before=await a.pixel([.77,.53]);console.log('READY '+JSON.stringify(r));
const end=Date.now()+65000;
while(!fs.existsSync('correction.json')&&Date.now()<end){if(mem()<400)throw Error('low RAM during review');await q.p.waitForTimeout(300)}
A(fs.existsSync('correction.json'),'review expired');
const plan=JSON.parse(fs.readFileSync('correction.json','utf8'));A(Array.isArray(plan.operations)&&plan.operations.length<=12);
A(mem()>=400,'low RAM before correction');
await a.batch(0,plan.operations);
for(const c of plan.checks){A.deepEqual((await a.pixel(c.point)).slice(0,3),c.rgb,c.name);r.checks.push(c.name)}
await q.p.mouse.move(8,8);await a.c.screenshot({path:'cup-after.png'});
r.saved=await savePNG(a,'cup-export.png');r.status='PASS';r.memory.push(mem());
}catch(e){r.error=e.message;process.exitCode=1}finally{fs.writeFileSync('cup-results.json',JSON.stringify(r,null,2));console.log(JSON.stringify(r));if(ctx)await ctx.close().catch(()=>{});if(b)await b.close().catch(()=>{});console.log('CLOSED')}})().catch(e=>{console.error(e.message);process.exitCode=1});
