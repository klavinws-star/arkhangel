'use strict';
// Conservative admission policy; not an OS quota or a memory guarantee.
const os=require('node:os');
const {performance}=require('node:perf_hooks');
const MiB=1048576;
const COST=Object.freeze({'file-inventory':64,'file-report':64,'native-check':64,'native-timeout':64,'native-cancel':64,'paint-fixture':512,'app-review':512});
function hostSampler(){
 let last=null;
 return ()=>{
  const cpu=os.cpus().reduce((a,c)=>({idle:a.idle+c.times.idle,total:a.total+Object.values(c.times).reduce((x,y)=>x+y,0)}),{idle:0,total:0});
  const now=performance.now();let busy=null;
  if(last&&now-last.at>=200&&cpu.total>last.total&&cpu.idle>=last.idle){
   busy=Math.max(0,Math.min(100,100*(1-(cpu.idle-last.idle)/(cpu.total-last.total))));
  }
  if(!last||now-last.at>=200)last={...cpu,at:now};
  return {freeMiB:Math.floor(os.freemem()/MiB),totalMiB:Math.floor(os.totalmem()/MiB),cpuBusy:busy};
 };
}
class Admission{
 constructor({sample=hostSampler(),reserveMiB=1024,now=()=>performance.now()}={}){
  this.sample=sample;this.reserveMiB=reserveMiB;this.now=now;this.last=null;this.at=-Infinity;this.healthy=0;
 }
 refresh(){
  const t=this.now();
  if(t-this.at<500)return this.last;
  this.at=t;
  let s;try{s=this.sample()}catch{}
  const valid=s&&Number.isFinite(s.freeMiB)&&Number.isFinite(s.totalMiB)&&s.freeMiB>=0&&s.freeMiB<=s.totalMiB&&s.totalMiB>0&&(s.cpuBusy===null||Number.isFinite(s.cpuBusy)&&s.cpuBusy>=0&&s.cpuBusy<=100);
  if(!valid){this.healthy=0;return this.last={freeMiB:null,totalMiB:null,cpuBusy:null,limit:0,reason:'telemetry-unavailable',reserveMiB:this.reserveMiB}}
  let limit=0,reason='user-memory-reserve';
  if(s.freeMiB>=this.reserveMiB+64){
   if(s.cpuBusy===null){reason='cpu-sample-pending'}
   else if(s.cpuBusy>=90){reason='cpu-pressure'}
   else {limit=1;reason='conservative-cap';if(s.cpuBusy<70&&s.freeMiB>=this.reserveMiB+768){this.healthy++;if(this.healthy>=2){limit=2;reason='healthy'}}}
  }
  if(reason!=='healthy'&&!(s.cpuBusy!==null&&s.cpuBusy<70&&s.freeMiB>=this.reserveMiB+768))this.healthy=0;
  return this.last={...s,limit,reason,reserveMiB:this.reserveMiB};
 }
 reason(kind,activeKinds){
  const s=this.refresh(),cost=COST[kind];
  if(!Object.hasOwn(COST,kind))return 'unsupported-kind';
  if(s.limit===0)return s.reason;
  if(kind==='app-review'&&s.freeMiB<3072)return 'professional-browser-reserve';
  if(activeKinds.length>=s.limit)return 'adaptive-concurrency';
  const reserved=activeKinds.reduce((sum,k)=>sum+(COST[k]||0),0);
  if(s.freeMiB-reserved-cost<this.reserveMiB)return 'user-memory-reserve';
  return null;
 }
}
module.exports={Admission,hostSampler,COST};
