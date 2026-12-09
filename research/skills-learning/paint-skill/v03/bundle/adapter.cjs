const A=require('node:assert/strict'), crypto=require('node:crypto');
const ORIGIN='https://jspaint.app', TOOLS={pen:['Pencil','Карандаш'],brush:['Brush','Кисть'],fill:['Fill With Color','Заливка'],polygon:['Polygon','Многоугольник'],rect:['Rectangle','Прямоугольник'],ellipse:['Ellipse','Эллипс'],line:['Line','Линия']};
const rgb=v=>{A(Array.isArray(v)&&v.length===3&&v.every(x=>Number.isInteger(x)&&x>=0&&x<=255),'invalid RGB');return v};
const pt=v=>{A(Array.isArray(v)&&v.length===2&&v.every(x=>Number.isFinite(x)&&x>=.005&&x<=.995),'invalid point');return v};
const path=(ps,min=2,max=256)=>{A(Array.isArray(ps)&&ps.length>=min&&ps.length<=max,'invalid path');return ps.map(pt)};
const bezier=(p0,p1,p2,p3,n=32)=>{[p0,p1,p2,p3].forEach(pt);A(Number.isInteger(n)&&n>=2&&n<=255);return Array.from({length:n+1},(_,i)=>{const t=i/n,s=1-t;return [0,1].map(k=>s**3*p0[k]+3*s*s*t*p1[k]+3*s*t*t*p2[k]+t**3*p3[k])})};
const equal=(a,b)=>a.join()===b.join();
const sample=el=>{const c=el.tagName==='CANVAS'?el:el.querySelector('canvas');if(!c)return null;return [...c.getContext('2d').getImageData(Math.floor(c.width/2),Math.floor(c.height/2),1,1).data]};
class Paint {
 constructor(p){this.p=p;this.c=p.locator('canvas.main-canvas');this.actions=0;this.moves=0;this.busy=false;this.unknown=false;this.revision=0;}
 async guard(){A(!this.unknown,'workspace blocked');A.equal(new URL(this.p.url()).origin,ORIGIN);A.equal(await this.p.locator('.window:visible').count(),0,'unexpected window');}
 async box(){await this.guard();A.equal(await this.c.count(),1);const r=await this.c.boundingBox(),v=this.p.viewportSize();A(r&&v&&r.width>50&&r.height>50&&r.x>=0&&r.y>=0&&r.x+r.width<=v.width&&r.y+r.height<=v.height,'canvas clipped');return r}
 point(r,p){pt(p);return [r.x+p[0]*r.width,r.y+p[1]*r.height]}
 async tool(k){await this.guard();A(TOOLS[k]);const t=this.p.locator(TOOLS[k].map(x=>'.tool[title='+JSON.stringify(x)+']').join(','));A.equal(await t.count(),1);if(!TOOLS[k].includes(await this.p.locator('.tool.selected').getAttribute('title'))){await t.click();this.actions++}A(TOOLS[k].includes(await this.p.locator('.tool.selected').getAttribute('title')));}
 async foreground(){return (await this.p.locator('.foreground-color').evaluate(sample)).slice(0,3)}
 async color(v){rgb(v);await this.guard();if(equal(await this.foreground(),v))return;const sw=this.p.locator('.swatch.color-button:not(.pattern)');const colors=await sw.evaluateAll((els)=>els.map(e=>{const c=e.querySelector('canvas');return c?[...c.getContext('2d').getImageData(Math.floor(c.width/2),Math.floor(c.height/2),1,1).data]:null}));const index=colors.findIndex(c=>c&&c[3]===255&&c.slice(0,3).join()===v.join());
 if(index>=0){await sw.nth(index).click();this.actions++;await this.guard();}else{
 // Edit an owned context's first palette swatch; no global user setting.
 await sw.first().dblclick();this.actions++;const dialog=this.p.locator('.window:visible');A.equal(await dialog.count(),1);const define=dialog.locator('.define-custom-colors-button');if(await define.isEnabled()){await define.click();this.actions++}
 for(const [i,k] of ['r','g','b'].entries()){const f=dialog.locator('input[data-component-letter="'+k+'"]');A.equal(await f.count(),1);await f.fill(String(v[i]));await f.press('Tab');this.actions++;}
 const submit=dialog.locator('button[type=submit]');A.equal(await submit.count(),1);await submit.click();this.actions++;await this.guard();}
 A.deepEqual(await this.foreground(),v,'foreground mismatch');
 }
 async stroke(ps){path(ps);const r=await this.box(),v=ps.map(p=>this.point(r,p));await this.p.mouse.move(...v[0]);this.moves++;await this.p.mouse.down();try{for(const t of v.slice(1)){await this.p.mouse.move(...t);this.moves++}}finally{await this.p.mouse.up()}this.actions++;await this.guard()}
 async shape(k,ps,col){A(['polygon','rect','ellipse'].includes(k));path(ps,k==='polygon'?3:2,k==='polygon'?64:2);rgb(col);await this.box();await this.tool(k);const opts=this.p.locator('.choose-shape-style .chooser-option');A.equal(await opts.count(),3);await opts.nth(2).click();this.actions++;await this.color(col);const r=await this.box(),v=ps.map(p=>this.point(r,p));if(k==='polygon'){await this.stroke(ps.slice(0,2));for(const t of v.slice(2,-1)){await this.p.mouse.click(...t);this.actions++}await this.p.mouse.dblclick(...v.at(-1));this.actions++}else await this.stroke(ps);await this.guard()}
 async paintStroke(ps,col,k='pen'){path(ps);rgb(col);A(['pen','brush','line'].includes(k));await this.tool(k);await this.color(col);await this.stroke(ps)}
 async pixel(p){pt(p);return this.c.evaluate((e,q)=>[...e.getContext('2d').getImageData(Math.floor(q[0]*e.width),Math.floor(q[1]*e.height),1,1).data],p)}
 async digest(){return crypto.createHash('sha256').update(await this.c.evaluate(e=>e.toDataURL())).digest('hex')}
 async observe(){A.equal(new URL(this.p.url()).origin,ORIGIN);return {revision:this.revision,unknown:this.unknown,modalCount:await this.p.locator('.window:visible').count(),hash:await this.digest(),canvas:await this.c.boundingBox(),size:await this.c.evaluate(e=>[e.width,e.height])}}
 async batch(expected,ops){A(!this.busy&&!this.unknown,'workspace blocked');A.equal(expected,this.revision,'stale revision');A(Array.isArray(ops)&&ops.length>=1&&ops.length<=32);for(const o of ops){A(o&&Object.keys(o).sort().join(',')==='color,kind,points,type'&&['shape','stroke'].includes(o.type),'invalid operation schema');rgb(o.color);if(o.type==='shape'){A(['polygon','rect','ellipse'].includes(o.kind));path(o.points,o.kind==='polygon'?3:2,o.kind==='polygon'?64:2)}else{A(['pen','brush','line'].includes(o.kind));path(o.points)}}A(ops.reduce((n,o)=>n+o.points.length,0)<=512,'batch point budget');this.busy=true;const deadline=Date.now()+30000;try{for(const o of ops){A(Date.now()<deadline,'batch deadline');if(o.type==='shape')await this.shape(o.kind,o.points,o.color);else await this.paintStroke(o.points,o.color,o.kind)}this.revision++;return await this.observe()}catch(e){this.unknown=true;throw e}finally{this.busy=false}}
}
module.exports={Paint,rgb,pt,path,bezier};
