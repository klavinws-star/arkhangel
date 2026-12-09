'use strict';
const test=require('node:test'),A=require('node:assert/strict');
const {taskTiming}=require('./task-timing.cjs');
test('durations separate queue and cancellation; not actual CPU runtime',()=>{
 const h=[{state:'queued',at:10},{state:'running',at:30},{state:'cancel_requested',at:50},{state:'cancelled',at:80}];
 A.deepEqual(taskTiming(h,999),{queueMs:20,claimToSettlementMs:50,cancelToSettlementMs:30,settled:true,clock:'wall-clock; includes overhead'});
 A.equal(taskTiming(h.slice(0,1),20).queueMs,10);
 A.equal(taskTiming(h.slice(0,2),20).claimToSettlementMs,null);
 A.equal(taskTiming(h.slice(0,3),70).settled,false);
});
