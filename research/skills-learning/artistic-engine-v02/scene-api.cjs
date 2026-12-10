'use strict';
const fs=require('node:fs'),path=require('node:path'),A=require('node:assert/strict');
const root=__dirname,registry=JSON.parse(fs.readFileSync(path.join(root,'../artistic-engine-v01/styles.json'),'utf8'));
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const rgb=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16));
function mix(a,b,t){return '#'+rgb(a).map((v,i)=>Math.round(v+(rgb(b)[i]-v)*clamp(t,0,1)).toString(16).padStart(2,'0')).join('')}
function route(style,mode='studio'){const p=registry.profiles.find(p=>p.id===style);A(p,'unknown style');if(mode!=='studio'||p.engine!=='oil'||!p.brush)throw Error('Backend is not qualified for this mode/style: '+style);return {id:style,brush:p.brush,load:p.load,edge:p.edge,thin:p.thin,taper:p.taper,impasto:p.impasto,density:p.fieldDensity}}
function spline(ps,n=8){A(ps.length>=2);let out=[];for(let i=0;i<ps.length-1;i++){let a=ps[Math.max(0,i-1)],b=ps[i],c=ps[i+1],d=ps[Math.min(ps.length-1,i+2)];for(let j=0;j<n;j++){let t=j/n;out.push([0,1].map(k=>.5*(2*b[k]+(-a[k]+c[k])*t+(2*a[k]-5*b[k]+4*c[k]-d[k])*t*t+(-a[k]+3*b[k]-3*c[k]+d[k])*t*t*t)))}}out.push(ps.at(-1));return out}
function createScene({width,height,seed,style,ground,title}){A(Number.isInteger(width)&&width>=100&&width<=1600&&Number.isInteger(height)&&height>=100&&height<=1200);const profile=route(style),passes=[];let current=null,state=seed>>>0;
const rand=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296},R=(a,b)=>a+(b-a)*rand();
function stage(name,fn){A(!current&&/^[a-z0-9-]+$/.test(name)&&!passes.some(p=>p.name===name));current={name,ops:[]};fn(api);A(current.ops.length);passes.push(current);current=null}
function stroke(points,color,size,opts={}){A(current&&Array.isArray(points)&&points.length>0&&points.length<=1000&&points.every(p=>p.length>=2&&p.length<=3&&p.every(Number.isFinite)));A(Number.isFinite(size)&&size>0&&size<=200);A(/^#[0-9a-f]{6}$/i.test(color));const spec={points,color,size,brush:profile.brush,load:profile.load,edge:profile.edge,thin:profile.thin,taper:profile.taper,clean:true,...opts};A(['round','flat','filbert','fan','knife','soft'].includes(spec.brush));current.ops.push(spec)}
function pathStroke(points,c,size,o={}){stroke(spline(points,4),c,size,o)}
function dab(x,y,c,size,o={}){stroke([[x,y,.9]],c,size,{brush:'round',...o})}
function dry(){A(current);current.ops.push({dry:1})}
// Polygon is original scene geometry, not an image-derived mask. Broad overlap avoids scallops.
function mass(poly,color,size,{angle=0,variation=.06,step=.46,opts={}}={}){A(poly.length>=3&&step>.2&&step<=.8);const co=Math.cos(angle),si=Math.sin(angle),rot=([x,y])=>[x*co+y*si,-x*si+y*co],un=([x,y])=>[x*co-y*si,x*si+y*co],ps=poly.map(rot),lo=Math.min(...ps.map(p=>p[1])),hi=Math.max(...ps.map(p=>p[1]));
for(let y=lo+size*.22;y<hi;y+=size*step){let xs=[];for(let i=0;i<ps.length;i++){let [a,b]=ps[i],[c,d]=ps[(i+1)%ps.length];if((b<=y&&d>y)||(d<=y&&b>y))xs.push(a+(c-a)*(y-b)/(d-b))}xs.sort((a,b)=>a-b);for(let i=0;i+1<xs.length;i+=2){let a=xs[i],b=xs[i+1],s=Math.min(size,Math.max(1.8,b-a)),inset=Math.min((b-a)*.29,s*.32),m=(a+b)/2;let c=Array.isArray(color)?mix(color[0],color[1],R(.5-variation,.5+variation)):color;stroke([un([a+inset,y]),un([m,y+R(-s*.10,s*.10)]),un([b-inset,y])],c,s,{taper:[.04,.04],...opts})}}}
// Along a curved centerline, short overlapping marks are oriented by the form itself.
function ribbon(points,{width,colors,spacing=8,markSize=9,opts={}}){const ps=spline(points,12);let len=[0];for(let i=1;i<ps.length;i++)len.push(len.at(-1)+Math.hypot(ps[i][0]-ps[i-1][0],ps[i][1]-ps[i-1][1]));let total=len.at(-1);
function pointAt(d,off){d=clamp(d,0,total);let i=1;while(i<len.length-1&&len[i]<d)i++;let a=ps[i-1],b=ps[i],l=len[i]-len[i-1]||1,t=(d-len[i-1])/l;return [a[0]+(b[0]-a[0])*t-(b[1]-a[1])*off/l,a[1]+(b[1]-a[1])*t+(b[0]-a[0])*off/l]}
for(let off=-width*.34;off<=width*.35;off+=markSize*.55){for(let d=0;d<total;){let l=R(spacing*.9,spacing*1.6);let c=mix(colors[0],colors[1],R(.2,.8));stroke([pointAt(d,off),pointAt(d+l*.5,off+R(-.7,.7)),pointAt(d+l,off)],c,R(markSize*.75,markSize*1.16),opts);d+=l*.7}}}
const api={stage,stroke,pathStroke,dab,dry,mass,ribbon,rand,R};return {...api,finish:()=>({schema:1,mode:'procedural-studio',width,height,seed,ground,title,style,profile,passes})}}
function selectStyle({mode='studio',medium='oil',motif,requested}){if(mode!=='studio')throw Error('Native backend has not passed isolation');if(medium!=='oil')throw Error('Requested medium not runtime-qualified: '+medium);if(requested)return route(requested,mode).id;if(motif==='nocturne')return 'night-impasto';if(['still-life','landscape','material-study'].includes(motif))return 'tonal-oil';throw Error('Specify an appropriate qualified technical profile for motif: '+motif)}
module.exports={createScene,route,selectStyle,spline,mix};
