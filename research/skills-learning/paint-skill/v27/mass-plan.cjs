'use strict';
const A=require('node:assert/strict');
function createMassPlan({width:w,height:h,reference:ref,labels,cell=8,palette,field}){
 A(w%cell===0&&h%cell===0&&ref.length===w*h*3);const nx=w/cell,ny=h/cell,N=nx*ny,tiles=[];
 const gray=(a,i)=>.299*a[3*i]+.587*a[3*i+1]+.114*a[3*i+2];
 for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){let v=0,n=0,xx=0,xy=0,yy=0;for(let j=y*cell;j<(y+1)*cell;j++)for(let i=x*cell;i<(x+1)*cell;i++){let k=j*w+i;if(!labels[k])continue;v+=gray(ref,k);n++;let c=field.C[k];xx+=c*field.X[k]**2;xy+=c*field.X[k]*field.Y[k];yy+=c*field.Y[k]**2}let angle=.5*Math.atan2(2*xy,xx-yy);tiles.push({id:y*nx+x,x,y,mean:n?v/n:0,band:n?Math.round(v/n/20):0,angle,valid:n>=cell*cell*.75})}
 const adj=i=>[i%nx?i-1:-1,i%nx<nx-1?i+1:-1,i>=nx?i-nx:-1,i<N-nx?i+nx:-1].filter(j=>j>=0);
 const owner=new Int32Array(N).fill(-1),masses=[];
 for(let i=0;i<N;i++){if(owner[i]>=0||!tiles[i].valid)continue;let q=[i],id=masses.length;owner[i]=id;for(let t=0;t<q.length;t++)for(let j of adj(q[t]))if(owner[j]<0&&tiles[j].valid&&tiles[j].band===tiles[i].band){owner[j]=id;q.push(j)}let mean=q.reduce((s,j)=>s+tiles[j].mean,0)/q.length;let color=palette.reduce((a,b)=>Math.abs(b[0]-mean)<Math.abs(a[0]-mean)?b:a);masses.push({id,tiles:q,mean,color})}
 function candidates(cur,used){let out=[];for(let m of masses){if(m.tiles.length<2)continue;for(let i of m.tiles){if(used.includes(i))continue;let t=tiles[i],center=[(t.x+.5)*cell,(t.y+.5)*cell],choices=adj(i).filter(j=>owner[j]===m.id);if(!choices.length)continue;
 choices.sort((a,b)=>{let align=j=>Math.abs((tiles[j].x-t.x)*Math.cos(t.angle)+(tiles[j].y-t.y)*Math.sin(t.angle));return align(b)-align(a)});let j=choices[0],u=tiles[j],end=[(u.x+.5)*cell,(u.y+.5)*cell];let dx=end[0]-center[0],dy=end[1]-center[1];let p=[[center[0]-dx*.35,center[1]-dy*.35],center,[center[0]+dx*.5,center[1]+dy*.5],end,[end[0]+dx*.3,end[1]+dy*.3]];let f=new Set(),safe=true;
 for(let a=0;a<p.length-1;a++)for(let k=0;k<=8;k++){let x=Math.round(p[a][0]+(p[a+1][0]-p[a][0])*k/8),y=Math.round(p[a][1]+(p[a+1][1]-p[a][1])*k/8);for(let oy=-3;oy<=3;oy++)for(let ox=-3;ox<=3;ox++){let X=x+ox,Y=y+oy;if(X<0||Y<0||X>=w||Y>=h||!labels[Y*w+X])safe=false;else f.add(Y*w+X)}}if(!safe)continue;
 let broad=0,raw=0;for(let k of f){let tile=tiles[Math.floor(Math.floor(k/w)/cell)*nx+Math.floor((k%w)/cell)],v=gray(cur,k),r=gray(ref,k);broad+=Math.abs(v-tile.mean)-Math.abs(m.color[0]-tile.mean);raw+=Math.abs(v-r)-Math.abs(m.color[0]-r)}
 if(broad>20&&raw>0)out.push({id:i,mass:m.id,points:p,color:m.color,brush:0,label:1,score:broad*(1+.08*Math.min(6,m.tiles.length)),predictedArea:f.size,rawGain:raw});
 }}return out.sort((a,b)=>b.score-a.score)}
 return {masses,tiles,choose:(cur,used)=>candidates(cur,used)[0],summary:()=>({cell,tiles:tiles.map(t=>({...t,mass:owner[t.id]})),masses})}
}
module.exports={createMassPlan};
