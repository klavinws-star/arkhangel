import {Database} from "bun:sqlite";
import {createHash} from "node:crypto";
import {lstatSync,realpathSync} from "node:fs";
import {isAbsolute,dirname} from "node:path";

// Opt-in, pre-provisioned persistent DB. No remote reset, automatic database
// creation, command replay, or storage of arguments, output, or secrets.
// Only the exact hashed dispatch identity and its outcome classification.
const durableEnabled=Bun.env.ARKHANGEL_DURABLE_RELAY==="enabled";
const durablePath=Bun.env.ARKHANGEL_RELAY_DB||"";
const durableLimit=131072;
type DurableSnapshot={enabled:boolean,healthy:boolean,owner:boolean,assigned:number,unknown:number,recorded:number,capacity:number};
let durableDb:Database|null=null;
let durableFault=false;
const instance=crypto.randomUUID();
const jobHash=(id:string)=>createHash("sha256").update(id).digest("hex");
function transaction<T>(fn:()=>T):T{
 const db=durableDb!;
 db.exec("BEGIN IMMEDIATE");
 try{const result=fn();db.exec("COMMIT");return result}
 catch(e){try{db.exec("ROLLBACK")}catch{};throw e}
}
function ownsDb():boolean{
 return durableDb!.query("SELECT owner FROM relay_meta WHERE singleton=1").get()?.owner===instance;
}
function dbCounts(){
 return durableDb!.query("SELECT COUNT(*) AS recorded, COALESCE(SUM(state='assigned'),0) AS assigned, COALESCE(SUM(state='unknown'),0) AS unknown FROM relay_outcomes").get() as {recorded:number,assigned:number,unknown:number};
}
export function openDurable(){
 if(!durableEnabled){if(durablePath)throw Error("Persistent Relay database configured but durable mode disabled");return}
 if(!durablePath||!isAbsolute(durablePath))throw Error("Durable Relay requires pre-provisioned absolute database path");
 const st=lstatSync(durablePath);
 if(!st.isFile()||st.isSymbolicLink()||st.nlink!==1||realpathSync(dirname(durablePath))!==dirname(durablePath))throw Error("Invalid persistent database path");
 durableDb=new Database(durablePath,{create:false,readwrite:true,strict:true});
 durableDb.exec("PRAGMA busy_timeout=1000; PRAGMA synchronous=FULL;");
 const mode=durableDb.query("PRAGMA journal_mode").get()?.journal_mode;
 if(mode!=="delete")throw Error("Unexpected Relay database journal mode");
 if(durableDb.query("PRAGMA user_version").get()?.user_version!==1)throw Error("Unsupported persistent Relay schema");
 if(durableDb.query("PRAGMA quick_check").get()?.quick_check!=="ok")throw Error("Persistent Relay integrity check failed");
 transaction(()=>{
  const meta=durableDb!.query("SELECT singleton,owner,format FROM relay_meta").all();
  if(meta.length!==1||meta[0].singleton!==1||meta[0].format!=="arkhangel-relay-outcomes-1")throw Error("Invalid persistent Relay metadata");
  const count=dbCounts();if(count.recorded>durableLimit||count.assigned>1)throw Error("Invalid persistent Relay outcome count");
  const invalid=durableDb!.query("SELECT 1 FROM relay_outcomes WHERE length(digest)!=64 OR digest GLOB '*[^0-9a-f]*' OR state NOT IN ('assigned','settled','unknown') LIMIT 1").get();
  if(invalid)throw Error("Invalid persistent Relay outcomes");
  // A new instance fences any old writer, and interrupted assignments are
  // unknown, never re-enqueued. Commit before opening the listener.
  durableDb!.query("UPDATE relay_outcomes SET state='unknown' WHERE state='assigned'").run();
  const changed=durableDb!.query("UPDATE relay_meta SET owner=? WHERE singleton=1").run(instance);
  if(changed.changes!==1)throw Error("Persistent Relay ownership failed");
 });
}
export function durableSnapshot():DurableSnapshot{
 const bad={enabled:durableEnabled,healthy:false,owner:false,assigned:0,unknown:0,recorded:0,capacity:durableLimit};
 if(!durableEnabled)return {...bad,healthy:true,owner:true};
 if(durableFault||!durableDb)return bad;
 try{
  // Read count and owner in one SQL snapshot to prevent stale owner proof.
  const row=durableDb.query("SELECT owner,(SELECT COUNT(*) FROM relay_outcomes) AS recorded,(SELECT COUNT(*) FROM relay_outcomes WHERE state='assigned') AS assigned,(SELECT COUNT(*) FROM relay_outcomes WHERE state='unknown') AS unknown FROM relay_meta WHERE singleton=1").get() as {owner:string,recorded:number,assigned:number,unknown:number}|null;
  if(!row||row.owner!==instance){durableFault=true;return bad}
  return {enabled:true,healthy:true,owner:true,assigned:row.assigned,unknown:row.unknown,recorded:row.recorded,capacity:durableLimit};
 }catch{durableFault=true;return bad}
}
export function durableAdmission(){
 const state=durableSnapshot();
 return !state.enabled||(state.healthy&&state.owner&&state.unknown===0&&state.recorded<state.capacity);
}
export function durableAssign(id:string){
 if(!durableEnabled)return true;
 if(durableFault||!durableDb)return false;
 try{return transaction(()=>{
  if(!ownsDb()){durableFault=true;return false}
  const c=dbCounts();
  if(c.assigned||c.unknown||c.recorded>=durableLimit)return false;
  const digest=jobHash(id);
  if(durableDb!.query("SELECT 1 FROM relay_outcomes WHERE digest=?").get(digest))return false;
  return durableDb!.query("INSERT INTO relay_outcomes(digest,state) VALUES(?,'assigned')").run(digest).changes===1;
 })}catch{durableFault=true;return false}
}
export function durableFinish(id:string,unknown:boolean){
 if(!durableEnabled)return true;
 if(durableFault||!durableDb)return false;
 try{return transaction(()=>{
  if(!ownsDb()){durableFault=true;return false}
  const change=durableDb!.query("UPDATE relay_outcomes SET state=? WHERE digest=? AND state='assigned'").run(unknown?"unknown":"settled",jobHash(id));
  if(change.changes!==1){durableFault=true;return false}
  return true;
 })}catch{durableFault=true;return false}
}
// Explicit close for this standalone research module; no reset of persistent state.
export function closeDurable(){durableDb?.close();durableDb=null;}
