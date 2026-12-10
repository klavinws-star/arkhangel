'use strict';
// Adapted from obra/superpowers systematic-debugging/condition-based-waiting-example.ts
// pinned 22f0b463e7a5e579904dd6211a520321035526f7, MIT, Jesse Vincent.
// Original example and full LICENSE retained in ../upstream/superpowers/.
// Changes: generic event source, monotonic deadline, abort support, cleanup,
// bounded polling and exception propagation. Observes; never retries an effect.
const {performance}=require('node:perf_hooks');
function waitForEventMatch(getEvents,predicate,description,{timeoutMs=5000,intervalMs=10,signal}={}){
 if(typeof getEvents!=='function'||typeof predicate!=='function'||typeof description!=='string'||!Number.isFinite(timeoutMs)||timeoutMs<=0||timeoutMs>600000||!Number.isFinite(intervalMs)||intervalMs<1||intervalMs>1000)throw new TypeError('Invalid event wait');
 return new Promise((resolve,reject)=>{
  const deadline=performance.now()+timeoutMs;
  let timer,finished=false;
  const finish=(error,value)=>{if(finished)return;finished=true;clearTimeout(timer);signal?.removeEventListener('abort',abort);if(error)reject(error);else resolve(value)};
  const abort=()=>finish(Object.assign(new Error('Observation aborted: '+description),{code:'ABORTED'}));
  const check=()=>{
   if(signal?.aborted)return abort();
   if(performance.now()>=deadline)return finish(Object.assign(new Error('Timeout waiting for '+description),{code:'TIMEOUT'}));
   try{
    const events=getEvents();if(!Array.isArray(events))throw new TypeError('Expected event array');
    const event=events.find(predicate);
    if(event!==undefined)return finish(null,event);
   }catch(e){return finish(e)}
   timer=setTimeout(check,Math.min(intervalMs,Math.max(1,deadline-performance.now())));
  };
  signal?.addEventListener('abort',abort,{once:true});check();
 });
}
module.exports={waitForEventMatch};
