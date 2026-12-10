'use strict';
const A=require('node:assert/strict');
const distance=(a,b)=>a.reduce((s,v,i)=>s+Math.abs(v-b[i]),0);
function createPlanner({width:w,height:h,reference:ref,labels,weights={},paletteStep=16,palette=null}){
 A(Number.isInteger(w)&&Number.isInteger(h)&&ref.length===w*h*3&&labels.length===w*h);
 const clamp=(v,l,u)=>Math.max(l,Math.min(u,v));
 const color=(x,y)=>{let i=(clamp(Math.round(y),0,h-1)*w+clamp(Math.round(x),0,w-1))*3;return [ref[i],ref[i+1],ref[i+2]]};
 const lum=(x,y)=>{let [r,g,b]=color(x,y);return .299*r+.587*g+.114*b};
 const smooth=(x,y)=>{let s=0;for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++)s+=lum(x+i,y+j);return s/9};
 const tangent=(x,y)=>{let gx=smooth(x+2,y)-smooth(x-2,y),gy=smooth(x,y+2)-smooth(x,y-2),n=Math.hypot(gx,gy);return n<1?[.8,-.6]:[-gy/n,gx/n]};
 const footprint=(points,r)=>{const set=new Set();for(let j=1;j<points.length;j++){let [a,b]=points[j-1],[c,d]=points[j],n=Math.max(1,Math.ceil(Math.hypot(c-a,d-b)*2));for(let t=0;t<=n;t++){let x=Math.round(a+(c-a)*t/n),y=Math.round(b+(d-b)*t/n);for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){if(x+dx<0||x+dx>=w||y+dy<0||y+dy>=h)return null;set.add((y+dy)*w+x+dx)}}}return [...set]};
 const safe=(p,r,label)=>{let f=footprint(p,r);return f&&f.every(i=>labels[i]===label)?f:null};
 function trace(x,y,r,label,sign,base){let p=[[x,y]],v=tangent(x,y).map(z=>z*sign);for(let j=0;j<5;j++){let u=tangent(x,y);if(u[0]*v[0]+u[1]*v[1]<0)u=u.map(z=>-z);v=[.72*v[0]+.28*u[0],.72*v[1]+.28*u[1]];let n=Math.hypot(...v);if(n<.1)break;v=v.map(z=>z/n);let next=[x+v[0]*Math.max(1.5,r-1),y+v[1]*Math.max(1.5,r-1)];if(distance(color(...next),base)>55||!safe([[x,y],next],r,label))break;p.push(next);[x,y]=next}return p}
 function choose(cur,{count=1,brushes=[0,1,2],focus=null}={}){A(cur.length===ref.length);let out=[];for(let opt of brushes){let r=[4,3,1][opt];for(let y=r+2;y<h-r-2;y+=Math.max(3,r+1))for(let x=r+2;x<w-r-2;x+=Math.max(3,r+1)){let i=y*w+x,label=labels[i];if(!label||(focus&&!focus.includes(label)))continue;let base=color(x,y);if(distance(base,Array.from(cur.slice(i*3,i*3+3)))<24)continue;let p=[...trace(x,y,r,label,-1,base).reverse().slice(0,-1),...trace(x,y,r,label,1,base)];if(p.length<2)p=[[x-.4,y],[x+.4,y]];let f=safe(p,r,label);if(!f)continue;let col=palette?palette.reduce((best,c)=>distance(c,base)<distance(best,base)?c:best):base.map(v=>clamp(Math.round(v/paletteStep)*paletteStep,0,255)),score=0;for(let j of f){let tar=Array.from(ref.slice(j*3,j*3+3)),old=Array.from(cur.slice(j*3,j*3+3));score+=distance(tar,old)-distance(tar,col)}score*=(weights[label]??1)*(0.75+0.25*Math.min(1,(p.length-1)/5));if(score>30)out.push({points:p,color:col,brush:opt,label,score,guardRadius:r,footprint:f})}}
 out.sort((a,b)=>b.score-a.score);let used=new Set(),picked=[];for(let p of out){if(p.footprint.some(i=>used.has(i)))continue;p.footprint.forEach(i=>used.add(i));let {footprint,...z}=p;picked.push(z);if(picked.length>=count)break}return picked}
 const mae=cur=>cur.reduce((s,v,i)=>s+Math.abs(v-ref[i]),0)/ref.length;
 function changes(before,after,label){let changed=0,outside=0;for(let i=0;i<labels.length;i++){let k=i*3;if(before[k]!==after[k]||before[k+1]!==after[k+1]||before[k+2]!==after[k+2]){changed++;if(labels[i]!==label||!label)outside++}}return {changed,outside}}
 return {choose,mae,changes,safe};
}
module.exports={createPlanner};
