'use strict';
const {parentPort,workerData}=require('node:worker_threads'),{createHash}=require('node:crypto');
const run=()=>{const text=JSON.stringify(workerData.snapshot,null,2);parentPort.postMessage({text,hash:createHash('sha256').update(text).digest('hex')})};
if(workerData.delay)setTimeout(run,workerData.delay);else run();
