'use strict';
// node:test reporter, no parsing of arbitrary console output into test status.
module.exports=async function*(source){
 for await(const event of source){
  if(['test:pass','test:fail'].includes(event.type)){
   const d=event.data;
   if(d.details?.type==='suite')continue;
   yield JSON.stringify({kind:'test',name:d.name,nesting:d.nesting,status:d.skip?'skipped':d.todo?'todo':event.type==='test:pass'?'passed':'failed',failureType:d.details?.error?.failureType??null,errorCode:d.details?.error?.cause?.code??null})+'\n';
  }else if(event.type==='test:summary'){
   const d=event.data;
   yield JSON.stringify({kind:'summary',counts:d.counts,success:d.success,file:d.file??null})+'\n';
  }
 }
};
