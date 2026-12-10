'use strict';
const A=require('node:assert/strict');
class GuardedPaint {
 constructor(paint,{width,height,x=0,y=0,canvasWidth,canvasHeight,gate=()=>{}}){Object.assign(this,{paint,width,height,x,y,canvasWidth,canvasHeight,gate})}
 point([x,y]){return [(x+this.x)/this.canvasWidth,(y+this.y)/this.canvasHeight]}
 async observe(){return Buffer.from(await this.paint.c.evaluate((e,z)=>{let d=e.getContext('2d').getImageData(z.x,z.y,z.width,z.height).data,o=[];for(let i=0;i<d.length;i+=4)o.push(d[i],d[i+1],d[i+2]);return o},{x:this.x,y:this.y,width:this.width,height:this.height}))}
 async stroke(s){this.gate();await this.paint.tool('brush');let o=this.paint.p.locator('.chooser-option:visible');A.equal(await o.count(),12);await o.nth(s.brush).click();await this.paint.color(s.color);await this.paint.stroke(s.points.map(p=>this.point(p)))}
 async undo(expected){this.gate();await this.paint.p.getByRole('menuitem',{name:'Edit',exact:true}).click();await this.paint.p.getByRole('menuitem',{name:'Undo',exact:true}).click();await this.paint.p.waitForTimeout(150);A((await this.observe()).equals(expected),'Undo did not restore exact RGB')}
 async checked(s,planner){let before=await this.observe(),hash=await this.paint.digest();await this.stroke(s);let after=await this.observe(),delta=planner.changes(before,after,s.label),e0=planner.mae(before),e1=planner.mae(after),mutated=(await this.paint.digest())!==hash;let reject=!delta.changed||delta.outside>0||e1>=e0;if(reject&&mutated){await this.undo(before);A.equal(await this.paint.digest(),hash,'Undo full canvas mismatch')}return {stroke:s,...delta,before:e0,afterAttempt:e1,accepted:!reject,undone:reject&&mutated,after:reject?e0:e1}}
}
module.exports={GuardedPaint};
