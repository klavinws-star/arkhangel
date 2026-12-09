'use strict';
const test=require('node:test'),A=require('node:assert/strict');
const {Admission}=require('./admission.cjs');
const {Coordinator}=require('./coordinator.cjs');
function fixture(){let time=0,s={freeMiB:3000,totalMiB:16000,cpuBusy:30};const a=new Admission({sample:()=>s,now:()=>time});return {a,set(v){s={...s,...v};time+=501}}}
test('reserve, pressure, telemetry and cautious recovery',()=>{
 const {a,set}=fixture();A.equal(a.refresh().limit,1);set({});A.equal(a.refresh().limit,2);
 set({freeMiB:575});A.equal(a.reason('native-check',[]),'user-memory-reserve');
 set({freeMiB:3000,cpuBusy:95});A.equal(a.reason('native-check',[]),'cpu-pressure');
 set({cpuBusy:NaN});A.equal(a.refresh().limit,0);
 set({cpuBusy:30});A.equal(a.refresh().limit,1);set({});A.equal(a.refresh().limit,2);
});
test('costs, pending CPU sample and active limit',()=>{
 const {a,set}=fixture();set({freeMiB:1200});A.equal(a.reason('paint-fixture',[]),'user-memory-reserve');A.equal(a.reason('native-check',[]),null);
 A.equal(a.reason('native-check',['native-check']),'adaptive-concurrency');set({cpuBusy:null});A.equal(a.refresh().limit,0);
});
test('admission evaluated before claim, denied task remains queued and unlocked',t=>{
 const c=new Coordinator(':memory:');t.after(()=>c.close());const {a,set}=fixture();
 c.enqueue({id:'paint',kind:'paint-fixture',resources:['browser:offline']});c.enqueue({id:'native',kind:'native-check',resources:['native:fixture']});
 set({freeMiB:575});A.equal(c.claim(t=>!a.reason(t.kind,[])),null);A.equal(c.db.prepare('SELECT count(*) n FROM locks').get().n,0);
 set({freeMiB:1200});A.equal(c.claim(t=>!a.reason(t.kind,[])).id,'native');A.equal(c.get('paint').state,'queued');
});
