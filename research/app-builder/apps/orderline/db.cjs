'use strict';
const {DatabaseSync}=require('node:sqlite'),{createHash,randomUUID}=require('node:crypto');
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const bad=(code,msg)=>{throw Object.assign(Error(msg),{code})};
const statuses=['new','work','done','cancelled'],header=['reference','customer','item','quantity','unit_price','status'];
const migration1="CREATE TABLE orders(id INTEGER PRIMARY KEY,reference TEXT NOT NULL UNIQUE,customer TEXT NOT NULL,item TEXT NOT NULL,quantity INTEGER NOT NULL CHECK(quantity BETWEEN 1 AND 10000),cents INTEGER NOT NULL CHECK(cents BETWEEN 0 AND 100000000),status TEXT NOT NULL CHECK(status IN ('new','work','done','cancelled'))) STRICT;";
const migration2="ALTER TABLE orders ADD COLUMN revision INTEGER NOT NULL DEFAULT 1; CREATE TABLE receipts(key TEXT PRIMARY KEY, digest TEXT NOT NULL, result TEXT NOT NULL) STRICT; CREATE INDEX orders_status ON orders(status);";
function tx(db,f){db.exec('BEGIN IMMEDIATE');try{const r=f();db.exec('COMMIT');return r}catch(e){try{db.exec('ROLLBACK')}catch{}throw e}}
function migrate(db){tx(db,()=>{let v=db.prepare('PRAGMA user_version').get().user_version;if(v>2)bad('SCHEMA','Database is newer');if(v===0){db.exec(migration1+'PRAGMA user_version=1;');v=1}if(v===1)db.exec(migration2+'PRAGMA user_version=2;')})}
function normalize(x){if(!x||typeof x!=='object')bad('INPUT','Invalid order');const {reference,customer,item,quantity,unit_price,status}=x;
 if(!/^[A-Za-z0-9][A-Za-z0-9_-]{0,39}$/.test(reference||'')||typeof customer!=='string'||typeof item!=='string'||!customer.trim()||!item.trim()||customer.length>120||item.length>120||/[\x00-\x1f]/.test(customer+item)||/^[\s]*[=+@-]/.test(customer)||/^[\s]*[=+@-]/.test(item))bad('INPUT','Invalid reference or text (spreadsheet formula prefixes are prohibited)');
 if(!/^[1-9]\d{0,4}$/.test(String(quantity))||Number(quantity)>10000||!/^\d{1,7}(?:\.\d{1,2})?$/.test(String(unit_price))||!statuses.includes(status))bad('INPUT','Invalid quantity, price or status');
 const [a,b='']=String(unit_price).split('.'),cents=Number(a)*100+Number(b.padEnd(2,'0'));if(cents>100000000)bad('INPUT','Price too large');return{reference:reference.toUpperCase(),customer:customer.trim(),item:item.trim(),quantity:Number(quantity),cents,status}}
function parseCSV(input){if(typeof input!=='string'||Buffer.byteLength(input)>128000)bad('LIMIT','CSV too large');const s=input.replace(/^\uFEFF/,'');let rows=[],row=[],field='',mode=0;
 const push=()=>{row.push(field);field='';mode=0};const line=()=>{push();rows.push(row);row=[];if(rows.length>501)bad('LIMIT','Maximum 500 CSV rows')};
 for(let i=0;i<s.length;i++){const c=s[i];if(mode===1){if(c==='"'){if(s[i+1]==='"'){field+='"';i++}else mode=2}else field+=c;continue}
 if(c===','){push();continue}if(c==='\n'||c==='\r'){if(c==='\r'&&s[i+1]==='\n')i++;line();continue}if(mode===2)bad('INPUT','Unexpected character after quote');if(c==='"'){if(field.length)bad('INPUT','Unexpected quote');mode=1}else field+=c}
 if(mode===1)bad('INPUT','Unclosed quote');if(field.length||row.length||mode===2)line();if(JSON.stringify(rows.shift())!==JSON.stringify(header)||!rows.length)bad('INPUT','CSV header or rows invalid');const orders=rows.map((r,i)=>{if(r.length!==6)bad('INPUT','Wrong column count at row '+(i+2));return normalize(Object.fromEntries(header.map((h,j)=>[h,r[j]])))});if(new Set(orders.map(o=>o.reference)).size!==orders.length)bad('CONFLICT','Duplicate reference inside CSV');return orders}
const price=c=>(c/100).toFixed(2);
function csv(rows){const q=s=>'"'+String(s).replace(/"/g,'""')+'"';return header.join(',')+'\r\n'+rows.map(r=>[r.reference,r.customer,r.item,r.quantity,price(r.cents),r.status].map(q).join(',')).join('\r\n')+'\r\n'}
function open(file,{beforeInsert}={}){const db=new DatabaseSync(file);try{db.exec('PRAGMA busy_timeout=2000; PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL;');migrate(db)}catch(e){db.close();throw e}
 const all=()=>db.prepare('SELECT * FROM orders ORDER BY id DESC').all();
 const get=ref=>db.prepare('SELECT * FROM orders WHERE reference=?').get(ref);
 const count=()=>db.prepare('SELECT count(*) n FROM orders').get().n;
 const insert=o=>{if(count()>=5000)bad('LIMIT','Maximum 5000 orders');if(get(o.reference))bad('CONFLICT','Reference already exists: '+o.reference);if(beforeInsert)beforeInsert(o);db.prepare('INSERT INTO orders(reference,customer,item,quantity,cents,status) VALUES(?,?,?,?,?,?)').run(o.reference,o.customer,o.item,o.quantity,o.cents,o.status)};
 function once(key,payload,fn){if(typeof key!=='string'||!(/^[a-f0-9-]{36}$/).test(key))bad('INPUT','Invalid request key');const digest=hash(payload);return tx(db,()=>{const old=db.prepare('SELECT * FROM receipts WHERE key=?').get(key);if(old){if(old.digest!==digest)bad('CONFLICT','Request key reused with different content');return JSON.parse(old.result)}if(db.prepare('SELECT count(*) n FROM receipts').get().n>=20000)bad('LIMIT','Receipt limit');const result=fn();db.prepare('INSERT INTO receipts VALUES(?,?,?)').run(key,digest,JSON.stringify(result));return result})}
 function add(key,input){const o=normalize(input);return once(key,['add',o],()=>{insert(o);return{reference:o.reference}})}
 function update(key,input){const o=normalize(input);const revision=input.revision;if(!Number.isSafeInteger(revision)||revision<1)bad('INPUT','Invalid revision');return once(key,['edit',o,revision],()=>{if(db.prepare('UPDATE orders SET customer=?,item=?,quantity=?,cents=?,status=?,revision=revision+1 WHERE reference=? AND revision=?').run(o.customer,o.item,o.quantity,o.cents,o.status,o.reference,revision).changes!==1)bad('STALE','Order changed; refresh');return{reference:o.reference,revision:revision+1}})}
 function preview(input){const rows=parseCSV(input);return {rows,conflicts:rows.filter(o=>get(o.reference)).map(o=>o.reference),digest:hash(rows)}}
 function commit(key,input,digest){const rows=parseCSV(input);if(hash(rows)!==digest)bad('STALE','Preview mismatch');return once(key,['import',rows],()=>{for(const o of rows)insert(o);return{count:rows.length}})}
 return{all,add,update,preview,commit,receipt:key=>{const r=db.prepare('SELECT result FROM receipts WHERE key=?').get(key);return r?JSON.parse(r.result):null},exportCSV:()=>csv(all()),close:()=>db.close(),integrity:()=>db.prepare('PRAGMA integrity_check').get().integrity_check};
}
module.exports={open,parseCSV,normalize,csv,migration1,price};
