const {Paint}=require('../v02/adapter.cjs'),{launch,fresh,resize,savePNG}=require('../v02/session.cjs'),A=require('node:assert/strict'),fs=require('node:fs');
(async()=>{let b=await launch(),r={status:'FAIL',checks:[]},ctx;try{const q=await fresh(b);ctx=q.c;const p=q.p,a=new Paint(p);await resize(a,360,240);
await p.locator('.tool[title="Curve"]').click();r.curveOptions=await p.locator('.tool-options:visible,.choose-line-width:visible').evaluateAll(es=>es.map(e=>e.outerHTML.slice(0,2500)));await a.color([35,62,103]);
await a.stroke([[.12,.28],[.88,.28]]);await a.stroke([[.30,.28],[.30,.10]]);await a.stroke([[.70,.28],[.70,.48]]);
await a.c.screenshot({path:'curve-probe.png'});r.curveHash=await a.digest();
await a.tool('brush');r.brushOptions=await p.locator('.tool-options:visible,.choose-brush:visible').evaluateAll(es=>es.map(e=>e.outerHTML.slice(0,4500)));await p.screenshot({path:'brush-ui.png'});r.status='OBSERVED';}catch(e){r.error=e.message;process.exitCode=1}finally{if(ctx)await ctx.close();await b.close();fs.writeFileSync('curve-probe-results.json',JSON.stringify(r,null,2));console.log(JSON.stringify(r))}})().catch(e=>{console.error(e.message);process.exitCode=1});
