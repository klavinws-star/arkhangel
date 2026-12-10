'use strict';
const A=require('node:assert/strict'),{Paint}=require('../v02/adapter.cjs');
class ReliablePaint extends Paint {
 constructor(p){super(p);this.colorRecoveries=[]}
 async color(v){
  const wanted=v.join(',');
  try{await super.color(v);return}catch(e){
    const windows=this.p.locator('.window:visible');let count=await windows.count();
    this.colorRecoveries.push({error:e.message.slice(0,200),wanted,windows:count});
    if(count===0){await this.guard();if((await this.foreground()).join(',')===wanted)return;await super.color(v);return}
    A.equal(count,1,'unexpected modal count');
    const dlg=windows.first(),fields=dlg.locator('input[data-component-letter]');
    A((await fields.count())>=3,'unrecognized modal');
    for(let [i,k] of ['r','g','b'].entries()){const f=dlg.locator('input[data-component-letter="'+k+'"]');A.equal(await f.count(),1);await f.fill(String(v[i]));await this.p.keyboard.press('Tab')}
    const submit=dlg.locator('button[type=submit]');A.equal(await submit.count(),1);await submit.click();await this.guard();A.equal((await this.foreground()).join(','),wanted,'recovery mismatch')
  }
 }
}
module.exports={ReliablePaint};
