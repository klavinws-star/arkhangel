'use strict';
// Durations from persisted lifecycle timestamps, not CPU execution time.
function taskTiming(history,now=Date.now()){
 const queued=history.find(e=>e.state==='queued');
 const started=history.find(e=>e.state==='running');
 const stop=history.find(e=>e.state==='cancel_requested');
 const terminal=history.find(e=>['succeeded','failed','cancelled'].includes(e.state));
 const elapsed=(a,b)=>a!==undefined&&b!==undefined&&b>=a?b-a:null;
 const last=terminal?.at??now;
 return {queueMs:elapsed(queued?.at,started?.at??last),
  claimToSettlementMs:started?elapsed(started.at,last):null,
  cancelToSettlementMs:stop?elapsed(stop.at,last):null,
  settled:!!terminal,clock:'wall-clock; includes overhead'};
}
module.exports={taskTiming};
