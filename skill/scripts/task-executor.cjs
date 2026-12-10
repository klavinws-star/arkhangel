'use strict';
const {createHash}=require('node:crypto');
const clone=x=>structuredClone(x);
class TaskExecutor {
 #active=null; #generation=0; #receipts=new Map(); #world={items:0}; #mutations=[];
 get observation(){return clone(this.#world)}
 get mutations(){return clone(this.#mutations)}
 receipt(id){return clone(this.#receipts.get(id)?.receipt)}
 #live(owner){return this.#active===owner&&!owner.controller.signal.aborted}
 #finish(owner,status,reason){if(!this.#live(owner))return this.receipt(owner.id);const r=this.#receipts.get(owner.id).receipt;r.status=status;r.reason=reason;r.observed=this.#world.items;r.delta=this.#world.items-owner.baseline;this.#active=null;clearTimeout(owner.timer);return clone(r)}
 stop(reason='user_stop'){const o=this.#active;if(!o)return null;const r=this.#finish(o,'cancelled',reason);++this.#generation;o.controller.abort(reason);return r}
 start(plan,prepare){
  if(!plan||typeof plan.id!=='string'||!/^[-a-zA-Z0-9_]{1,64}$/.test(plan.id)||!Number.isInteger(plan.target)||plan.target<1||plan.target>64||!Array.isArray(plan.steps)||plan.steps.length<1||plan.steps.length>12||plan.steps.some(s=>!Number.isInteger(s)||s<1||s>16)||typeof prepare!=='function')throw Error('invalid plan');
  const fixed=clone({id:plan.id,target:plan.target,steps:plan.steps});const fp=createHash('sha256').update(JSON.stringify(fixed)).digest('hex');
  const existing=this.#receipts.get(fixed.id);if(existing){if(existing.fp!==fp)throw Error('request ID conflict');return existing.promise}
  if(this.#active)throw Error('busy; stop first');
  const owner={id:fixed.id,generation:++this.#generation,controller:new AbortController(),baseline:this.#world.items};
  this.#active=owner;const r={id:fixed.id,generation:owner.generation,status:'running',delta:0,observed:owner.baseline};const rec={fp,receipt:r,promise:null};this.#receipts.set(fixed.id,rec);
  owner.timer=setTimeout(()=>{if(this.#live(owner))this.stop('deadline')},1000);
  rec.promise=(async()=>{
   try{for(const units of fixed.steps){if(!this.#live(owner))return this.receipt(owner.id);const signal=owner.controller.signal;let abortHandler;
    const aborted=new Promise(resolve=>{abortHandler=()=>resolve(null);signal.addEventListener('abort',abortHandler,{once:true});});
    let result;try{result=await Promise.race([Promise.resolve().then(()=>{if(!this.#live(owner))return null;return prepare({units,signal,generation:owner.generation});}),aborted]);}finally{signal.removeEventListener('abort',abortHandler);}
    if(!this.#live(owner))return this.receipt(owner.id);
    // Only host-owned synchronous commit may change fixture state; tool's claimed success is ignored.
    if(!result||!Number.isInteger(result.actual)||result.actual<0||result.actual>units)return this.#finish(owner,'unknown','invalid observation');
    if(result.actual>0){this.#world.items+=result.actual;this.#mutations.push({id:owner.id,generation:owner.generation,units:result.actual});}
    if(this.#world.items-owner.baseline>=fixed.target)return this.#finish(owner,'completed','observed delta met');
    if(result.blocked)return this.#finish(owner,this.#world.items>owner.baseline?'partial':'blocked','observed blocker');
   }return this.#finish(owner,this.#world.items>owner.baseline?'partial':'blocked','target not met');
   }catch(e){if(!this.#live(owner))return this.receipt(owner.id);return this.#finish(owner,'unknown','prepare failed');}
  })();return rec.promise;
 }
}
module.exports={TaskExecutor};
