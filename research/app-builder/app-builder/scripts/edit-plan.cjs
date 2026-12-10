'use strict';
// Exact-match scan adapted from OpenAI Codex seek_sequence.rs, Apache-2.0,
// pin 9c98a710f5e7dd4c7f555f37b1c5fe79949aa71d. See ../upstream/codex/LICENSE and NOTICE.
// Adaptation: enumerate every exact match; no fuzzy/EOF fallback. In-memory only.
// Ordered non-overlapping edits refer to original bytes, not intermediate states.
const {createHash}=require('node:crypto'),{validPath}=require('./context-packet.cjs');
const sha=b=>createHash('sha256').update(b).digest('hex');
function exactMatches(lines,pattern){
 if(!pattern.length||pattern.length>lines.length)return [];
 const matches=[];
 for(let i=0;i<=lines.length-pattern.length;i++){
  if(pattern.every((p,j)=>lines[i+j]===p))matches.push(i);
  if(matches.length>1)break; // enough to reject ambiguity
 }
 return matches;
}
function planEdits(files,edits){
 if(!(files instanceof Map)||files.size<1||files.size>8||!Array.isArray(edits)||!edits.length||edits.length>24)throw Error('Invalid bounded edit input');
 const base=new Map(),seen=new Set();let total=0;
 for(const [name,bytes] of files){
  if(!validPath(name)||seen.has(name.toLowerCase())||!Buffer.isBuffer(bytes)||bytes.length>262144)throw Error('Invalid approved file');
  seen.add(name.toLowerCase());total+=bytes.length;if(total>1048576)throw Error('Input limit');
  const body=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes);
  if(body.includes('\0')||/\r(?!\n)/.test(body)||(body.includes('\r\n')&&/(^|[^\r])\n/.test(body)))throw Error('Unsupported binary or mixed EOL');
  const eol=body.includes('\r\n')?'\r\n':'\n',lines=body.split(eol);
  if(lines.length>20000)throw Error('Line limit');
  base.set(name,{bytes:Buffer.from(bytes),hash:sha(bytes),lines,eol,ranges:[]});
 }
 const validLines=a=>Array.isArray(a)&&a.length<=160&&a.every(s=>typeof s==='string'&&s.length<=16000&&!/[\r\n\0]/.test(s));
 for(const e of edits){
  if(!e||Object.keys(e).sort().join(',')!=='beforeSha256,path,replace,search'||!base.has(e.path)||!validLines(e.search)||!e.search.length||!e.search.some(s=>s.trim())||!validLines(e.replace))throw Error('Invalid edit or path outside approved files');
  const f=base.get(e.path);if(e.beforeSha256!==f.hash)throw Error('Stale source hash');
  const found=exactMatches(f.lines,e.search);if(found.length!==1)throw Error(found.length?'Ambiguous exact match':'No exact match');
  const first=found[0],end=first+e.search.length;
  if(f.ranges.some(r=>first<r.end&&r.first<end))throw Error('Overlapping original ranges');
  f.ranges.push({first,end,replace:[...e.replace]});
 }
 const outputs=[];
 for(const [name,f] of base){
  if(!f.ranges.length)continue;
  const lines=[];let cursor=0;
  for(const r of f.ranges.sort((a,b)=>a.first-b.first)){lines.push(...f.lines.slice(cursor,r.first),...r.replace);cursor=r.end}
  lines.push(...f.lines.slice(cursor));const after=Buffer.from(lines.join(f.eol));
  if(after.length>262144)throw Error('Output limit');
  if(!after.equals(f.bytes))outputs.push({path:name,beforeSha256:f.hash,afterSha256:sha(after),bytes:after,edits:f.ranges.map(r=>({first:r.first+1,last:r.end}))});
 }
 if(!outputs.length)throw Error('No effective changes');
 return outputs;
}
module.exports={planEdits,exactMatches};
