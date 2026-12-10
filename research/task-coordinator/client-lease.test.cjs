'use strict';
const test=require('node:test'),A=require('node:assert/strict');
const {Coordinator}=require('./coordinator.cjs'),{createClientLease}=require('./client-lease.cjs');
const binding=Object.freeze({root:'fixture',rootPin:'a'.repeat(64),grantHash:'b'.repeat(64)});
const requestId='0123456789abcdef0123456789abcdef';
test('committed task remains owned if submission response fails, repeat and revoke are safe',()=>{
 const c=new Coordinator(':memory:');let lost=true,attempts=0;
 const make=()=>createClientLease({enabled:false,provisioning:true,binding,submit:(kind,id)=>{
  attempts++;const old=c.get(id);const row=c.enqueue({id,kind,resources:['fixture:readonly']});
  if(lost){lost=false;throw Error('simulated lost acknowledgement after actual SQLite commit')}
  return {code:old?200:201,data:{id:row.id,reused:!!old}};
 },cancel:id=>{if(!c.get(id))return false;c.cancel(id);return true},view:all=>all?c.db.prepare('SELECT * FROM tasks').all():{}});
 try{
  const lease=make();lease.issue();
  const req={action:'inventory',requestId};
  A.throws(()=>lease.call(req),/lost acknowledgement/);
  const rows=lease.call({action:'tasks'}).data.tasks;
  A.equal(rows.length,1);A.equal(rows[0].state,'queued');
  const first=lease.call(req);A.equal(first.code,200);A.equal(first.data.id,rows[0].id);
  A.equal(c.history(rows[0].id).length,1);A.equal(attempts,2);
  A.equal(lease.call({action:'stop'}).code,202);
  A.equal(c.get(rows[0].id).state,'cancelled');
  A.equal(lease.call(req).code,403);
  const other=make();other.issue();
  A.deepEqual(other.call({action:'tasks'}).data.tasks,[]);
  A.equal(other.call({action:'cancel',id:rows[0].id}).code,409);
  const next=other.call(req);A.notEqual(next.data.id,rows[0].id);
  A.equal(c.get(rows[0].id).state,'cancelled');
 }finally{c.close()}
});
test('bounded grant permits existing request reconciliation at capacity; no invalid request slots',()=>{
 const c=new Coordinator(':memory:');
 try{
  const lease=createClientLease({enabled:true,binding,submit:(kind,id)=>{
   const old=c.get(id);const t=c.enqueue({id,kind,resources:['fixture:readonly']});
   return {code:old?200:201,data:{id:t.id}};
  },cancel:()=>false,view:all=>all?c.db.prepare('SELECT * FROM tasks').all():{}});
  A.equal(lease.call({action:'inventory',requestId:'bad'}).code,400);
  const ids=[];
  for(let i=0;i<20;i++){const requestId=i.toString(16).padStart(32,'0');const r=lease.call({action:'inventory',requestId});A.equal(r.code,201);ids.push(r.data.id)}
  A.equal(new Set(ids).size,20);A.equal(lease.call({action:'inventory'}).code,409);
  A.equal(lease.call({action:'inventory',requestId:'0'.repeat(32)}).data.id,ids[0]);
  A.equal(c.db.prepare('SELECT count(*) n FROM tasks').get().n,20);
 }finally{c.close()}
});
