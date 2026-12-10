'use strict';
const fs=require('node:fs'),path=require('node:path'),A=require('node:assert/strict');
const root=__dirname,src=path.join(root,'preview-night-impasto'),dst=path.join(root,'preview-night-revised');A(!fs.existsSync(dst));fs.mkdirSync(dst);
const cfg=JSON.parse(fs.readFileSync(path.join(src,'painting.json'),'utf8'));
const get=f=>JSON.parse(fs.readFileSync(path.join(src,f),'utf8').split('\n')[1].slice(12,-1));
const put=(f,m)=>fs.writeFileSync(path.join(dst,f),"'use strict';\nconst marks="+JSON.stringify(m)+";\nfor(const m of marks){if(m.dry)p.dry();else p.stroke(m)}\n");
let seed=19713;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296},R=(a,b)=>a+(b-a)*rand(),pick=x=>x[Math.floor(rand()*x.length)];
const scale=.75,st=(pts,c,size,opts={})=>({points:pts.map(([x,y,p])=>p==null?[x*scale,y*scale]:[x*scale,y*scale,p]),color:c,size:size*scale,brush:'filbert',load:1.04,thin:.17,edge:.34,taper:[.12,.25],clean:true,...opts});
const dab=(x,y,c,s,o={})=>st([[x,y,.9]],c,s,{brush:'round',...o});
const cat=(ps,t)=>{let v=Math.min(ps.length-1.00001,Math.max(0,t*(ps.length-1))),i=Math.floor(v),u=v-i,a=ps[Math.max(0,i-1)],b=ps[i],c=ps[i+1],d=ps[Math.min(ps.length-1,i+2)];return [0,1].map(k=>.5*((2*b[k])+(-a[k]+c[k])*u+(2*a[k]-5*b[k]+4*c[k]-d[k])*u*u+(-a[k]+3*b[k]-3*c[k]+d[k])*u*u*u))};
const offset=(ps,t,n)=>{let a=cat(ps,Math.max(0,t-.004)),b=cat(ps,Math.min(1,t+.004)),c=cat(ps,t),dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1;return [c[0]-dy*n/l,c[1]+dx*n/l]};
const sky=[];const groups=[
{path:[[-25,122],[45,103],[119,72],[192,58],[248,71],[263,95],[251,117],[221,123],[196,111],[201,99]],width:39,cols:['#27466d','#315983','#416f98','#5b87a4','#80a5b5']},
{path:[[-22,174],[54,158],[127,142],[193,139],[244,154],[299,157],[350,143],[382,121]],width:27,cols:['#2d4d74','#3c6388','#527b9a','#7f9fa9']},
{path:[[287,34],[339,24],[383,40],[401,65],[397,98],[381,124]],width:19,cols:['#29486e','#3d678f','#5b86a1']},
{path:[[468,137],[506,151],[551,151],[602,126],[632,98]],width:22,cols:['#2a4a73','#41698a','#5d839c','#7d9ca5']}
];
for(let g of groups){for(let j=0;j<5;j++){let off=(j-2)*g.width*.23,pts=Array.from({length:30},(_,i)=>offset(g.path,i/29,off));sky.push(st(pts,g.cols[Math.min(g.cols.length-1,Math.floor(j/2))],g.width*.7,{brush:'flat',load:.78,thin:.39,edge:.66,taper:[.06,.12]}))}
 for(let band=0;band<Math.ceil(g.width/5.5);band++){let o=(band-(Math.ceil(g.width/5.5)-1)/2)*5.5;for(let t=R(.01,.04);t<.98;){let dt=R(.055,.105),start=t,stop=Math.min(.99,t+dt*1.35),pts=Array.from({length:6},(_,i)=>offset(g.path,start+(stop-start)*i/5,o+R(-1.3,1.3)));let c=pick(g.cols.slice(band%3===0?0:1));sky.push(st(pts,c,R(4.5,9),{load:R(.78,1.28),edge:R(.2,.48),taper:[.16,.27]}));t+=dt}}
}
// Moon halo in a blended underpainting, then restrained broken curves.
for(let radius of [59,46,34]){let c=radius>50?'#4b7088':radius>40?'#6c939d':'#b4b28a';for(let a=0;a<6.28;a+=1.3){let pts=Array.from({length:9},(_,i)=>{let t=a+1.4*i/8;return [444+radius*Math.cos(t),83+radius*.82*Math.sin(t)]});sky.push(st(pts,c,radius>40?18:13,{brush:'flat',load:.65,thin:.48,edge:.72,taper:[.16,.18]}))}}
for(let i=0;i<35;i++){let a=R(0,6.28),r=R(24,43),da=R(.11,.35),pts=Array.from({length:5},(_,j)=>[444+r*Math.cos(a+da*j/4),83+r*.9*Math.sin(a+da*j/4)]);sky.push(st(pts,pick(['#b9b780','#d4b96c','#a0a997','#e6ce82']),R(3.4,6.7),{load:R(.68,1.12),edge:.38}))}
sky.push(dab(444,83,'#d7ad59',36,{load:1.15,edge:.53}));sky.push(dab(445,82,'#f0d48d',31,{load:1.3,edge:.37}));sky.push(dab(445,82,'#f9e5a9',24,{load:1.35,edge:.38}));
for(let [x,y,z] of [[92,31,2.1],[181,51,3.8],[317,38,2.5],[545,52,2.8],[365,122,1.9],[61,117,1.8],[267,93,1.5],[534,124,1.3]]){sky.push(dab(x,y,'#b4ac85',z*2.7,{load:.7,edge:.65}));sky.push(dab(x,y,'#f4dda1',z,{load:1.15}))}
put('01-masses.js',get('01-masses.js'));put('02-sky.js',sky);
// Suppress bright reflection confetti in water, retain geometry and restrained light.
const water=get('03-distance-water.js').map(m=>{if(m.dry)return m;let y=m.points.reduce((a,p)=>a+p[1],0)/m.points.length,x=m.points.reduce((a,p)=>a+p[0],0)/m.points.length;if(y>185&&x>285&&x<383&&typeof m.color==='string'){let a=[1,3,5].map(i=>parseInt(m.color.slice(i,i+2),16));if(a[0]>a[2]*1.35&&a[0]>130){let factor=.63+(.27*(1-(y-185)/115)),b=[48,78,99];return {...m,color:'#'+a.map((v,k)=>Math.round(v*factor+b[k]*(1-factor)).toString(16).padStart(2,'0')).join(''),edge:.52,thin:.31,load:.85}}}return m});
put('03-distance-water.js',water);put('04-foreground.js',get('04-foreground.js'));
let fig=get('05-figures.js');fig.push(st([[143,277],[141,289],[143,306],[147,319]],'#744f3d',5.5,{load:.8,thin:.35,edge:.4}),st([[155,278],[159,291],[156,308],[152,324]],'#c28c57',4.2,{load:1,edge:.34}),st([[151,246],[150,260],[146,273]],'#9c7354',2.4,{brush:'round',edge:.42}),st([[214,266],[223,266],[232,271]],'#93aeb1',3.4,{load:1.05,edge:.27}),st([[232,286],[230,299],[226,309]],'#537b8c',5.5,{load:.85,edge:.38}));
put('05-figures.js',fig);let accent=get('06-accents.js').filter(m=>m.points?.[0]?.[0]<230);put('06-accents.js',accent);
fs.writeFileSync(path.join(dst,'painting.json'),JSON.stringify(cfg,null,2));fs.writeFileSync(path.join(dst,'review.json'),JSON.stringify({basedOn:'actual inspected preview-night-impasto and preview-tonal-oil',issues:['clouds were isolated blobs, looked stamped','moon looked like concentric petals','gold reflection was confetti','figures still too stiff'],changes:['replace sky pass with four continuous curved fields, layered related tones','soft halo then irregular tangent highlights','reduce reflection saturation, edge contrast and scatter','model selective coat and robot planes, no global sharpening'],status:'candidate, inspect final before adoption'},null,2));
console.log(JSON.stringify({skyStrokes:sky.length,dir:dst}));
