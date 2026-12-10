'use strict';
const fs=require('node:fs'),path=require('node:path'),A=require('node:assert/strict'),{createScene,selectStyle,spline,mix}=require('./scene-api.cjs');
const W=450,H=300,root=__dirname;
const choices=[
 {id:'A',fruit:[{x:171,y:195,s:1.04,tilt:-.14},{x:281,y:200,s:.82,tilt:.23}],cloth:[[0,220],[84,206],[165,235],[218,240],[280,300],[0,300]]},
 {id:'B',fruit:[{x:188,y:204,s:1.1,tilt:-.18},{x:272,y:183,s:.88,tilt:.28}],cloth:[[0,243],[90,218],[152,236],[225,227],[305,266],[352,300],[0,300]]},
 {id:'C',fruit:[{x:129,y:210,s:.9,tilt:-.25},{x:256,y:204,s:1.16,tilt:.18}],cloth:[[0,259],[89,226],[178,252],[275,231],[450,265],[450,300],[0,300]]}
];
const contour=[[-7,-109],[-24,-96],[-32,-72],[-46,-44],[-50,-18],[-40,0],[-13,9],[17,9],[39,-1],[49,-24],[43,-49],[25,-72],[20,-94],[9,-107],[-7,-109]];
function transform(f,p){const [x,y]=p,co=Math.cos(f.tilt),si=Math.sin(f.tilt);return [f.x+f.s*(x*co-y*si),f.y+f.s*(x*si+y*co)]}
const pts=(f,a)=>a.map(p=>transform(f,p));
function svgPoly(a,c){return '<polygon points="'+a.map(p=>p.join(',')).join(' ')+'" fill="'+c+'"/>'}
function thumb(ch){let shapes='<rect width="450" height="300" fill="#484848"/><rect y="165" width="450" height="135" fill="#8f8f8f"/>'+svgPoly(ch.cloth,'#bdbdbd');for(const f of [...ch.fruit].sort((a,b)=>a.y-b.y)){shapes+='<ellipse cx="'+(f.x+31)+'" cy="'+(f.y+9)+'" rx="'+(53*f.s)+'" ry="12" fill="#484848"/>'+svgPoly(pts(f,spline(contour,5)),'#dcdcdc')+svgPoly(pts(f,spline([[7,-106],[21,-87],[39,-48],[46,-19],[33,2],[5,7],[20,-22],[23,-55],[7,-83],[7,-106]],5)),'#8f8f8f');shapes+='<path d="M'+transform(f,[0,-105]).join(' ')+' L'+transform(f,[-4,-125]).join(' ')+'" stroke="#484848" stroke-width="4"/>'}return '<svg xmlns="http://www.w3.org/2000/svg" width="225" height="150" viewBox="0 0 450 300">'+shapes+'</svg>'}
if(process.argv[2]==='thumbs'){fs.writeFileSync(path.join(root,'thumbnails.html'),'<!doctype html><meta charset="utf-8"><body style="margin:0;background:#ddd;display:flex;gap:7px;font:14px Arial">'+choices.map(ch=>'<div>'+thumb(ch)+'<div>'+ch.id+'</div></div>').join(''));fs.writeFileSync(path.join(root,'composition-options.json'),JSON.stringify(choices,null,2));process.exit()}
const selected=JSON.parse(fs.readFileSync(path.join(root,'composition-review.json'),'utf8'));const ch=choices.find(c=>c.id===selected.choice);A(ch&&selected.reviewed===true&&selected.reason);
const style=process.argv[2]||selectStyle({motif:'still-life'}),imp=style==='night-impasto';const s=createScene({width:W,height:H,seed:2718,style,ground:'#51483d',title:'Two pears on blue linen'});
const C=imp?{wall:['#444347','#78736a'],table:['#715947','#a88e68'],cloth:['#3b586e','#789ca8'],fruit:['#6d6733','#c5b95c','#e7d692','#efe4b6'],red:'#b97542'}:{wall:['#514a44','#77716a'],table:['#79634c','#ad9472'],cloth:['#485b70','#8f9eae'],fruit:['#686335','#b3ac64','#d8c985','#ebddb0'],red:'#ae7955'};
s.stage('01-masses',p=>{
p.mass([[-20,-20],[470,-20],[470,180],[-20,180]],C.wall,46,{angle:-.07,variation:.22,opts:{brush:'flat',load:.98,thin:.55,edge:.65}});
p.mass([[-20,165],[470,165],[470,320],[-20,320]],C.table,42,{angle:.025,variation:.19,opts:{brush:'flat',load:1.03,edge:.55,thin:.48}});
p.pathStroke([[5,164],[128,165],[285,164],[449,164]],mix(C.wall[0],C.table[0],.52),18,{brush:'soft',load:0,opacity:.5});
p.mass(ch.cloth,C.cloth[0],21,{angle:.27,opts:{brush:'flat',load:1.05,edge:.36}});
for(let f of ch.fruit){p.pathStroke([[f.x-27,f.y+7],[f.x+10,f.y+8],[f.x+47,f.y+12],[f.x+75,f.y+18]],'#514436',21*f.s,{brush:'filbert',edge:.65,load:.85,thin:.5});}
p.dry()});
s.stage('02-form',p=>{
// actual silhouette and value families, back fruit first
for(const f of [...ch.fruit].sort((a,b)=>a.y-b.y)){
const poly=pts(f,spline(contour,6));p.mass(poly,C.fruit[0],18*f.s,{angle:1.45+f.tilt,opts:{load:1.15,edge:.3,brush:'filbert'}});
const light=spline([[-8,-105],[-24,-90],[-29,-67],[-42,-42],[-41,-16],[-26,1],[-5,4],[12,-5],[22,-26],[20,-49],[6,-72],[6,-91],[-8,-105]],6);
p.mass(pts(f,light),[C.fruit[1],C.fruit[2]],16*f.s,{angle:1.15+f.tilt,variation:.32,opts:{load:1.09,edge:.45,brush:'filbert'}});
p.pathStroke(pts(f,[[-12,-97],[-19,-77],[-30,-53],[-31,-29],[-20,-8]]),C.fruit[2],16*f.s,{brush:'filbert',load:1.14,edge:.55,taper:[.18,.25]});
p.pathStroke(pts(f,[[10,-91],[16,-71],[28,-49],[30,-25],[17,-3]]),mix(C.fruit[0],C.fruit[1],.38),18*f.s,{brush:'filbert',load:.92,edge:.54,thin:.35});
p.pathStroke(pts(f,[[33,-49],[40,-29],[34,-10],[21,0]]),mix(C.fruit[0],C.table[1],.25),8*f.s,{edge:.56,load:.75,thin:.46});
p.pathStroke(pts(f,[[4,-89],[7,-72],[15,-53],[21,-29],[10,-9]]),C.fruit[1],16*f.s,{brush:'soft',load:0,opacity:.66});
if(f.s>1)p.pathStroke(pts(f,[[-32,-56],[-38,-41],[-36,-24],[-27,-12]]),C.red,13*f.s,{brush:'filbert',opacity:.43,thin:.7,edge:.65,load:.87});
p.pathStroke(pts(f,[[-12,-79],[-22,-61],[-25,-42]]),C.fruit[3],8*f.s,{brush:'filbert',load:1.15,edge:.59,taper:[.22,.48]});
p.pathStroke(pts(f,[[0,-107],[-5,-119],[-2,-127]]),'#4a382c',4*f.s,{brush:'round',load:1.1,edge:.18});
p.pathStroke(pts(f,[[-2,-108],[-5,-119]]),'#a89160',1.8*f.s,{brush:'round',load:1.2});
}
p.dry()});
s.stage('03-cloth',p=>{
// connected folds: a trough and facing ridge per direction, no uniform stripes.
const folds=[{p:[[-8,254],[48,232],[87,225],[115,239],[153,250]],w:24},{p:[[62,300],[102,274],[142,254],[176,251],[213,274],[235,300]],w:27},{p:[[169,300],[211,272],[241,257],[278,268],[320,300]],w:22}];
for(const f of folds){p.pathStroke(f.p,C.cloth[0],f.w,{brush:'flat',load:1,edge:.54});p.pathStroke(f.p.map(([x,y])=>[x,y-6]),mix(C.cloth[0],C.cloth[1],.6),f.w*.67,{brush:'filbert',load:1.12,edge:.5,taper:[.15,.22]});p.pathStroke(f.p.map(([x,y])=>[x,y-8]),C.cloth[1],f.w*.23,{brush:'filbert',load:1.1,edge:.46,taper:[.25,.4]})}
p.pathStroke([[2,241],[49,226],[87,219],[125,231]],mix(C.cloth[0],C.cloth[1],.75),5,{brush:'filbert',edge:.5});
p.dry()});
s.stage('04-accents',p=>{for(let f of ch.fruit){p.pathStroke(pts(f,[[-10,7],[8,9],[23,5]]),'#514436',4*f.s,{brush:'filbert',edge:.5,load:.76});p.pathStroke(pts(f,[[-12,-83],[-19,-65],[-24,-55]]),C.fruit[3],4*f.s,{brush:'filbert',load:1.25,edge:.45});for(let i=0;i<(imp?11:5);i++){let y=p.R(-48,-14),x=p.R(-22,19);p.dab(...transform(f,[x,y]),mix(C.fruit[0],C.fruit[1],.7),p.R(1,2.1)*f.s,{opacity:.45,edge:.6,load:.8})}}});
fs.writeFileSync(path.join(root,'plan-'+style+'.json'),JSON.stringify({...s.finish(),composition:ch.id,atlas:['A01','A02','A03','A04'],referenceNotes:'Observed Manet Two Pears, Renoir Pears, Gifford Two Pears on a Tabletop; original arrangement; no image sampling'},null,2));
