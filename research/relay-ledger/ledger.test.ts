import {test,expect} from "bun:test";
import {mkdtemp,rm,realpath} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join,dirname} from "node:path";
import {fileURLToPath} from "node:url";
const here=dirname(fileURLToPath(import.meta.url));
test("settlement, interrupted assignment, fencing and exact-ID replay barrier",async()=>{
 const root=await mkdtemp(join(await realpath(tmpdir()),"arkhangel-ledger-fixture-"));
 try{
  // End the fixture process before removing its SQLite directory on Windows.
  const child=Bun.spawn([process.execPath,join(here,"fixture-runner.ts"),root],{stdout:"pipe",stderr:"pipe",windowsHide:true});
  const [code,out,err]=await Promise.all([child.exited,new Response(child.stdout).text(),new Response(child.stderr).text()]);
  if(code!==0)throw Error(err||out);
  expect(out).toContain("PASS all 10 assertions");
 }finally{await rm(root,{recursive:true,force:true,maxRetries:10,retryDelay:200});}
},15000);
