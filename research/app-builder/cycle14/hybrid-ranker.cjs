'use strict';
// Standard reciprocal rank fusion from Cormack et al. SIGIR 2009, k=60.
// Qdrant implementation reviewed; this is a bounded independent JS implementation.
const {DatabaseSync}=require('node:sqlite'),{createHash}=require('node:crypto'),assert=require('node:assert/strict');
const sha=b=>createHash('sha256').update(b).digest('hex');
function fuse(lists,n){
 assert.ok(Number.isSafeInteger(n)&&n>=1&&n<=20000&&Array.isArray(lists)&&lists.length>=1&&lists.length<=4);
 const scores=new Map();
 for(const l of lists){assert.ok(Array.isArray(l)&&l.length<=n&&new Set(l).size===l.length&&l.every(i=>Number.isSafeInteger(i)&&i>=0&&i<n));for(const [rank,id] of l.entries())scores.set(id,(scores.get(id)||0)+1/(60+rank+1))}
 return [...scores].sort((a,b)=>b[1]-a[1]||a[0]-b[0]).map(x=>x[0])
}
function bm25(cs,query,terms){
 assert.ok(Array.isArray(cs)&&cs.length>0&&cs.length<=20000&&typeof query==='string'&&query.length<=512);
 const q=[...new Set(terms(query))].slice(0,30);if(!q.length)return [];
 const db=new DatabaseSync(':memory:');
 try{db.exec("CREATE VIRTUAL TABLE idx USING fts5(name,body,tokenize='unicode61')");const ins=db.prepare('INSERT INTO idx(rowid,name,body) VALUES(?,?,?)');cs.forEach((c,i)=>ins.run(i+1,terms(c.qualified+' '+c.path).join(' '),terms(c.text).join(' ')));
 return db.prepare('SELECT rowid FROM idx WHERE idx MATCH ? ORDER BY bm25(idx,5.0,1.0),rowid LIMIT 400').all(q.map(w=>'"'+w+'"').join(' OR ')).map(x=>x.rowid-1)
 }finally{db.close()}
}
function hybridRank(cs,query,dense,M){
 assert.equal(dense.chunkDigest,M.chunkDigest(cs));assert.equal(dense.querySha256,sha(Buffer.from(query)));assert.equal(dense.order.length,cs.length);
 const sparse=bm25(cs,query,M.terms),order=fuse([dense.order,sparse],cs.length);assert.equal(order.length,cs.length);
 return {chunkDigest:dense.chunkDigest,querySha256:dense.querySha256,order,sparseMatches:sparse.length}
}
module.exports={fuse,bm25,hybridRank};
