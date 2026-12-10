'use strict';
const A=require('node:assert/strict');
const lum=(a,i)=>.299*a[i*3]+.587*a[i*3+1]+.114*a[i*3+2];
const dist=(a,b)=>a.reduce((s,v,k)=>s+Math.abs(v-b[k]),0);
function field(ref,w,h,labels){
 const n=w*h,X=new Float32Array(n),Y=new Float32Array(n),C=new Float32Array(n),gx=new Float32Array(n),gy=new Float32Array(n);
 const at=(x,y)=>Math.max(0,Math.min(h-1,y))*w+Math.max(0,Math.min(w-1,x));
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){let i=y*w+x;gx[i]=(lum(ref,at(x+1,y))-lum(ref,at(x-1,y)))/2;gy[i]=(lum(ref,at(x,y+1))-lum(ref,at(x,y-1)))/2}
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){let i=y*w+x,a=0,b=0,c=0;for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){let j=at(x+dx,y+dy);if(labels[j]!==labels[i])continue;let k=Math.exp(-(dx*dx+dy*dy)/5);a+=k*gx[j]*gx[j];b+=k*gx[j]*gy[j];c+=k*gy[j]*gy[j]}let ang=.5*Math.atan2(2*b,a-c);X[i]=-Math.sin(ang);Y[i]=Math.cos(ang);C[i]=Math.hypot(a-c,2*b)/(a+c+1)}
 // Sign-aligned neighborhood relaxation inspired by ETF; not the original ETF implementation.
 for(let pass=0;pass<2;pass++){let u=X.slice(),v=Y.slice();for(let y=2;y<h-2;y++)for(let x=2;x<w-2;x++){let i=y*w+x,sx=0,sy=0;for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){let j=at(x+dx,y+dy);if(labels[j]!==labels[i])continue;let dot=u[i]*u[j]+v[i]*v[j],k=Math.abs(dot)*(.1+C[j])*(dot<0?-1:1);sx+=k*u[j];sy+=k*v[j]}let l=Math.hypot(sx,sy);if(l>1e-6){X[i]=sx/l;Y[i]=sy/l}}}
 return {X,Y,C};
}
function createPlanner({width:w,height:h,reference:ref,labels,palette,weights={},detail={},coherent=true}){
 A(ref.length===w*h*3&&labels.length===w*h);const n=w*h,clamp=(v,l,u)=>Math.max(l,Math.min(u,v)),idx=(x,y)=>clamp(Math.round(y),0,h-1)*w+clamp(Math.round(x),0,w-1),rgb=(a,i)=>[a[i*3],a[i*3+1],a[i*3+2]],F=field(ref,w,h,labels);
 const neighbors=i=>[i%w?i-1:-1,i%w<w-1?i+1:-1,i>=w?i-w:-1,i<n-w?i+w:-1].filter(j=>j>=0&&labels[j]===labels[i]&&labels[i]);
 const targetLum=Float32Array.from({length:n},(_,i)=>lum(ref,i));
 const edgePenalty=(a,b,i,j)=>Math.max(0,Math.abs(a-b)-Math.abs(targetLum[i]-targetLum[j])-7);
 function metrics(cur){let e=0,edge=0,pairs=0,count=0;for(let i=0;i<n;i++)if(labels[i]){count++;for(let k=0;k<3;k++)e+=Math.abs(cur[i*3+k]-ref[i*3+k]);for(let j of neighbors(i))if(j>i){pairs++;edge+=edgePenalty(lum(cur,i),lum(cur,j),i,j)}}return {rgb:e/(3*count),excess:edge/Math.max(1,pairs),objective:e/(3*count)+.7*edge/Math.max(1,pairs)}}
 function footprint(ps,r,label){let s=new Set();for(let j=1;j<ps.length;j++){let [a,b]=ps[j-1],[c,d]=ps[j],steps=Math.max(1,Math.ceil(Math.hypot(c-a,d-b)*2));for(let k=0;k<=steps;k++){let x=Math.round(a+(c-a)*k/steps),y=Math.round(b+(d-b)*k/steps);for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){let X=x+dx,Y=y+dy;if(X<0||Y<0||X>=w||Y>=h||labels[Y*w+X]!==label)return null;s.add(Y*w+X)}}}return [...s]}
 function trace(x,y,r,label,sign,base){let p=[[x,y]],i=idx(x,y),u=[F.X[i]*sign,F.Y[i]*sign];for(let j=0;j<7;j++){i=idx(x,y);let v=[F.X[i],F.Y[i]];if(v[0]*u[0]+v[1]*u[1]<0)v=v.map(a=>-a);u=[.65*u[0]+.35*v[0],.65*u[1]+.35*v[1]];let l=Math.hypot(...u);if(l<.001)break;u=u.map(a=>a/l);let q=[x+u[0]*Math.max(1.6,r-1),y+u[1]*Math.max(1.6,r-1)];if(dist(rgb(ref,idx(...q)),base)>55||!footprint([[x,y],q],r,label))break;p.push(q);[x,y]=q}return p}
 function choose(cur,{brushes=[0,1],focus=null,previous=null,skip=[]}={}){let best=null;for(let opt of brushes){let r=[4,3,1][opt];for(let y=r+2;y<h-r-2;y+=Math.max(3,r+1))for(let x=r+2;x<w-r-2;x+=Math.max(3,r+1)){let i=idx(x,y),label=labels[i];if(!label||(focus&&!focus.includes(label))||dist(rgb(cur,i),rgb(ref,i))<22)continue;let id=[x,y,opt].join(':');if(skip.includes(id))continue;let base=rgb(ref,i),p=[...trace(x,y,r,label,-1,base).reverse().slice(0,-1),...trace(x,y,r,label,1,base)];if(p.length<3)continue;let f=footprint(p,r,label);if(!f)continue;
 // Directional color average from the same material, avoiding strong jumps.
 let samples=p.map(q=>rgb(ref,idx(...q))).filter(c=>dist(c,base)<48),avg=base.map((_,k)=>samples.reduce((s,v)=>s+v[k],0)/samples.length);
 let col=palette.reduce((a,b)=>dist(b,avg)<dist(a,avg)?b:a),lc=.299*col[0]+.587*col[1]+.114*col[2],set=new Set(f),gain=0,pen=0;
 for(let j of f){gain+=dist(rgb(ref,j),rgb(cur,j))-dist(rgb(ref,j),col);for(let k of neighbors(j))if(!set.has(k)){pen+=edgePenalty(lc,lum(cur,k),j,k)-edgePenalty(lum(cur,j),lum(cur,k),j,k)}else if(k>j){pen-=edgePenalty(lum(cur,j),lum(cur,k),j,k)}}
 let d=previous&&previous.label===label?Math.min(...previous.points.map(q=>Math.hypot(q[0]-x,q[1]-y))):Infinity;
 let score=(gain-(coherent?1.8*pen:0))*(weights[label]??1)*(.85+.15*F.C[i])*(detail[label]??1)*(coherent&&d<22?1.24:1);
 if(score>30&&(!best||score>best.score))best={id,points:p,color:col,brush:opt,label,score,coherence:F.C[i],predictedGain:gain,predictedEdgeDelta:pen,neighborDistance:Number.isFinite(d)?d:null};
 }}return best}
 function changes(before,after,label){let changed=0,outside=0;for(let i=0;i<n;i++)if(before[i*3]!==after[i*3]||before[i*3+1]!==after[i*3+1]||before[i*3+2]!==after[i*3+2]){changed++;if(!label||labels[i]!==label)outside++}return {changed,outside}}
 return {choose,metrics,mae:cur=>metrics(cur).objective,changes,field:F};
}
module.exports={field,createPlanner};
