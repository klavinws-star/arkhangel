'use strict';
const fs=require('fs'),os=require('os'),A=require('node:assert/strict'),{Paint}=require('../v02/adapter.cjs'),{launch,fresh,resize,savePNG}=require('../v02/session.cjs');
const W=380,H=140,w=180,h=120,offset=[5,195],Y=10,pt=([x,y])=>[x/W,y/H],mem=()=>Math.round(os.freemem()/1048576);
const ref=fs.readFileSync('reference-rgb.bin');A.equal(ref.length,w*h*3);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const rgb=(x,y)=>{let i=(clamp(Math.round(y),0,h-1)*w+clamp(Math.round(x),0,w-1))*3;return [ref[i],ref[i+1],ref[i+2]]};
const lum=(x,y)=>{let [r,g,b]=rgb(x,y);return .299*r+.587*g+.114*b};
const sm=(x,y,r)=>{let s=0,n=0;for(let j=-r;j<=r;j+=Math.max(1,r))for(let i=-r;i<=r;i+=Math.max(1,r)){s+=lum(x+i,y+j);n++}return s/n};
function tangent(x,y){let gx=sm(x+2,y,2)-sm(x-2,y,2),gy=sm(x,y+2,2)-sm(x,y-2,2),n=Math.hypot(gx,gy);return n<2?[.8,-.6]:[-gy/n,gx/n]}
const err=(a,b)=>a.reduce((s,v,k)=>s+Math.abs(v-b[k]),0);
function trace(x,y,r,sign){let ps=[[x,y]],v=tangent(x,y).map(z=>z*sign),base=rgb(x,y);for(let n=0;n<6;n++){let u=tangent(x,y);if(u[0]*v[0]+u[1]*v[1]<0)u=u.map(z=>-z);v=[.65*v[0]+.35*u[0],.65*v[1]+.35*u[1]];let l=Math.hypot(...v);v=v.map(z=>z/l);let nx=x+v[0]*Math.max(2,r),ny=y+v[1]*Math.max(2,r);if(nx<r+1||nx>w-r-2||ny<r+1||ny>h-r-2||err(rgb(nx,ny),base)>65)break;x=nx;y=ny;ps.push([x,y])}return ps}
function footprint(ps,r){let set=new Set();for(let j=1;j<ps.length;j++){let [a,b]=ps[j-1],[c,d]=ps[j],n=Math.max(1,Math.ceil(Math.hypot(c-a,d-b)));for(let t=0;t<=n;t++){let x=Math.round(a+(c-a)*t/n),y=Math.round(b+(d-b)*t/n);for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++)if(dx*dx+dy*dy<=r*r&&x+dx>=0&&x+dx<w&&y+dy>=0&&y+dy<h)set.add((y+dy)*w+x+dx)}}return [...set]}
function plan(cur,r,count){let cand=[];for(let y=r+2;y<h-r-2;y+=r+1)for(let x=r+2;x<w-r-2;x+=r+1){let start=rgb(x,y),ci=(y*w+x)*3;if(err(start,[cur[ci],cur[ci+1],cur[ci+2]])<25)continue;let p=[...trace(x,y,r,-1).reverse().slice(0,-1),...trace(x,y,r,1)];if(p.length<2)p=[[x-.4,y],[x+.4,y]];let col=start.map(v=>clamp(Math.round(v/12)*12,0,255)),f=footprint(p,r),score=0;for(let i of f){let j=i*3,tar=[ref[j],ref[j+1],ref[j+2]],old=[cur[j],cur[j+1],cur[j+2]];score+=err(tar,old)-err(tar,col)}if(score>150)cand.push({points:p,color:col,score,footprint:f})}
cand.sort((a,b)=>b.score-a.score);let used=new Set(),out=[];for(let s of cand){let overlap=s.footprint.filter(i=>used.has(i)).length;if(overlap>s.footprint.length*.12)continue;for(let i of s.footprint)used.add(i);let {footprint,...z}=s;out.push(z);if(out.length>=count)break}return out}
(async()=>{let b,c,r={status:'FAIL',groups:0,batches:[],memory:[mem()],saved:[]};try{A(mem()>=1250);b=await launch();const q=await fresh(b,{viewport:{width:720,height:450}});c=q.c;const a=new Paint(q.p);await resize(a,W,H);let t=Date.now(),deadline=t+140000;
const gate=()=>{A(mem()>=500,'RAM stop');A(Date.now()<deadline,'deadline')};
const move=(ps,k)=>ps.map(([x,y])=>pt([x+offset[k],y+Y]));
const P=async(k,col,ps,kind='polygon')=>{gate();await a.shape(kind,move(ps,k),col);r.groups++};
const L=async(k,col,ps,opt)=>{gate();await a.tool('brush');let o=q.p.locator('.chooser-option:visible');A.equal(await o.count(),12);await o.nth(opt).click();await a.color(col);await a.stroke(move(ps,k));r.groups++};
const observe=async k=>Buffer.from(await a.c.evaluate((e,z)=>{let d=e.getContext('2d').getImageData(z.x,z.y,180,120).data,out=[];for(let i=0;i<d.length;i+=4)out.push(d[i],d[i+1],d[i+2]);return out},{x:offset[k],y:Y}));
const mae=buf=>buf.reduce((s,v,i)=>s+Math.abs(v-ref[i]),0)/ref.length;
const save=async name=>{await q.p.mouse.move(8,8);await a.c.screenshot({path:name+'-view.png'});fs.writeFileSync(name+'-intrinsic.png',Buffer.from((await a.c.evaluate(e=>e.toDataURL('image/png'))).split(',')[1],'base64'));r.saved.push(await savePNG(a,name+'.png'))};
await a.tool('fill');await a.color([35,35,34]);await q.p.mouse.click(...a.point(await a.box(),pt([2,2])));
for(let k=0;k<2;k++){
await P(k,[166,89,44],[[0,0],[179,119]],'rect');
await P(k,[46,30,22],[[0,0],[56,0],[0,34]]);
await P(k,[100,46,25],[[20,29],[0,72],[0,85],[114,0],[90,0]]);
await P(k,[190,117,68],[[135,0],[179,0],[179,19],[91,119],[72,119]]);
await P(k,[64,30,18],[[22,26],[146,119]],'ellipse');
await P(k,[150,42,19],[[23,18],[143,116]],'ellipse');
await P(k,[185,62,29],[[26,20],[141,112]],'ellipse');
await P(k,[119,33,17],[[51,37],[124,90]],'ellipse');
await P(k,[85,29,17],[[54,31],[120,45],[117,72],[102,83],[71,82],[57,66]]);
await P(k,[169,83,42],[[53,30],[120,45],[117,60],[104,71],[70,72],[57,62]]);
await P(k,[229,202,166],[[52,5],[122,64]],'ellipse');
await P(k,[195,146,101],[[57,10],[117,60]],'ellipse');
await P(k,[169,81,32],[[61,29],[112,58]],'ellipse');
await P(k,[204,131,64],[[64,35],[109,57]],'ellipse');
await P(k,[93,31,16],[[67,66],[77,65],[79,75],[69,89],[59,93],[58,84]]);
await P(k,[166,69,32],[[67,71],[74,70],[74,75],[66,86],[62,87],[62,83]]);
await P(k,[89,75,60],[[116,21],[127,21],[117,71],[108,76]]);
await P(k,[87,63,45],[[98,73],[122,98]],'ellipse');
await P(k,[174,149,109],[[101,74],[120,95]],'ellipse');
await L(k,[224,180,115],[[35,98],[49,108],[72,113],[96,112]],1);
}
r.base={left:mae(await observe(0)),right:mae(await observe(1)),groups:r.groups};await save('baseline');console.log('READY baseline '+JSON.stringify(r));
async function wait(name){let s=Date.now();while(!fs.existsSync(name)&&Date.now()-s<150000){A(mem()>=500);await q.p.waitForTimeout(300)}A(fs.existsSync(name),'review missing');return JSON.parse(fs.readFileSync(name))}
let v=await wait('review.json');r.review=v.note;deadline=Date.now()+140000;
for(let o of v.manual){await L(0,o.color,o.points,o.opt??1);r.manual=(r.manual||0)+1}
r.manualMAE=mae(await observe(0));
async function batch(radius,count,opt){deadline=Date.now()+100000;let before=await observe(1),ps=plan(before,radius,count),stage={radius,count:ps.length,before:mae(before),strokes:ps};r.batches.push(stage);fs.writeFileSync('plan-progress.json',JSON.stringify(r.batches,null,2));for(let s of ps){await L(1,s.color,s.points,opt)}stage.after=mae(await observe(1));console.log('BATCH '+JSON.stringify({radius,count:ps.length,before:stage.before,after:stage.after}));fs.writeFileSync('plan-progress.json',JSON.stringify(r.batches,null,2))}
await batch(3,28,0);await batch(3,28,0);await save('developed');console.log('READY developed '+JSON.stringify({groups:r.groups,manualMAE:r.manualMAE,batches:r.batches.map(({radius,count,before,after})=>({radius,count,before,after}))}));
let f=await wait('finish-review.json');r.finishReview=f.note;await batch(2,f.count??24,1);await save('final');r.final={left:mae(await observe(0)),right:mae(await observe(1))};r.status='PASS';r.ms=Date.now()-t;r.memory.push(mem());
}catch(e){r.error=e.message;process.exitCode=1;if(c)try{await c.pages()[0].locator('canvas.main-canvas').screenshot({path:'partial.png',timeout:2000})}catch{}}finally{fs.writeFileSync('results.json',JSON.stringify(r,null,2));console.log(JSON.stringify({...r,batches:r.batches.map(({radius,count,before,after})=>({radius,count,before,after}))}));if(c)await c.close().catch(()=>{});if(b)await b.close().catch(()=>{})}})();
