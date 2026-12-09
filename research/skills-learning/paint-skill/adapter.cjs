// Research prototype: scoped browser UI input only; no canvas writes.
const A=require('node:assert/strict');
const TOOL={pen:['Pencil','Карандаш'],fill:['Fill With Color','Заливка'],brush:['Brush','Кисть'],line:['Line','Линия'],ellipse:['Ellipse','Эллипс'],rect:['Rectangle','Прямоугольник']};
const COLOR={black:'black',white:'hsla(200deg, 100%, 100%, 100)',navy:'hsla(200deg, 100%, 25%, 100)',sky:'hsla(200deg, 100%, 55%, 100)',light:'hsla(200deg, 100%, 85%, 100)',gold:'hsl(49, 82%, 72%)',green:'hsl(159, 93%, 16%)',mint:'hsl(166, 93%, 38%)',red:'hsl(350, 100%, 50%)',brown:'#ad4632',wood:'#5b3b1d',pink:'#fcbaf8'};
const close=p=>[...p,p[0]];
const ellipse=(x,y,rx,ry,n=64)=>Array.from({length:n+1},(_,i)=>[x+rx*Math.cos(i*2*Math.PI/n),y+ry*Math.sin(i*2*Math.PI/n)]);
const bezier=(p0,p1,p2,p3,n=32)=>Array.from({length:n+1},(_,i)=>{let t=i/n,s=1-t;return [0,1].map(k=>s**3*p0[k]+3*s*s*t*p1[k]+3*s*t*t*p2[k]+t**3*p3[k])});
const heart=(x,y,sx,sy=sx,n=80)=>Array.from({length:n+1},(_,i)=>{let t=i*2*Math.PI/n;return [x+sx*16*Math.sin(t)**3,y-sy*(13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t))]});
class Paint{
constructor(page){this.p=page;this.c=page.locator('canvas.main-canvas');this.actions=0;this.moves=0;}
async guard(){const d=this.p.locator('.window:visible').filter({hasText:/Edit Colors|Изменение палитры|Изменение цветов/});A.equal(await d.count(),0,'unexpected color dialog');}
async box(){await this.guard();A.equal(new URL(this.p.url()).origin,'https://jspaint.app');const r=await this.c.boundingBox(),v=this.p.viewportSize();A(r&&v&&r.width>50&&r.height>50&&r.x>=0&&r.y>=0&&r.x+r.width<=v.width&&r.y+r.height<=v.height,'canvas unavailable or clipped');return r}
point(r,p){A(Array.isArray(p)&&p.length===2&&p.every(v=>Number.isFinite(v)&&v>=.005&&v<=.995),'outside canvas');return [r.x+p[0]*r.width,r.y+p[1]*r.height]}
async tool(k){A(TOOL[k]);const t=this.p.locator(TOOL[k].map(v=>'.tool[title='+JSON.stringify(v)+']').join(','));A.equal(await t.count(),1);await t.click();this.actions++;A(TOOL[k].includes(await this.p.locator('.tool.selected').getAttribute('title')))}
async color(k){A(COLOR[k]);const t=this.p.locator('.swatch.color-button[data-color='+JSON.stringify(COLOR[k])+']');A.equal(await t.count(),1,'palette incompatible');if(await this.p.locator('.foreground-color').getAttribute('data-color')!==COLOR[k]){await this.guard();await t.click();this.actions++;await this.guard();}A.equal(await this.p.locator('.foreground-color').getAttribute('data-color'),COLOR[k])}
async stroke(pts){A(Array.isArray(pts)&&pts.length>=2&&pts.length<=256);let r=await this.box(),v=pts.map(t=>this.point(r,t));await this.p.mouse.move(...v[0]);this.moves++;await this.p.mouse.down();try{for(const t of v.slice(1)){await this.p.mouse.move(...t);this.moves++}}finally{await this.p.mouse.up()}this.actions++}
async click(pt){await this.p.mouse.click(...this.point(await this.box(),pt));this.actions++}
async pixel(pt){return this.c.evaluate((e,q)=>Array.from(e.getContext('2d').getImageData(Math.floor(q[0]*e.width),Math.floor(q[1]*e.height),1,1).data),pt)}
async polygon(pts,seed,k){await this.tool('pen');await this.color(k);await this.stroke(close(pts));await this.tool('fill');await this.click(seed);const sw=this.p.locator('.swatch.color-button[data-color='+JSON.stringify(COLOR[k])+'] canvas');const rgb=await sw.evaluate(e=>Array.from(e.getContext('2d').getImageData(Math.floor(e.width/2),Math.floor(e.height/2),1,1).data));const actual=await this.pixel(seed);A.deepEqual(actual,rgb,'shape seed not filled with selected color');}
async region(pt,k){await this.tool('fill');await this.color(k);await this.click(pt)}
async line(pts,k){await this.tool('pen');await this.color(k);await this.stroke(pts)}
}
module.exports={Paint,close,ellipse,bezier,heart,TOOL,COLOR};
