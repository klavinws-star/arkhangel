'use strict';
// Offline read-only context packet from explicitly approved committed Git files.
// Repomix-derived deterministic path order + existing SQLite FTS5 BM25.
// Not a permission boundary, secret scanner, token estimator or agent runtime.
const fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process'),{createHash}=require('node:crypto'),{DatabaseSync}=require('node:sqlite'),{sortPaths}=require('./repomix-adapter.cjs');
const sha=b=>createHash('sha256').update(b).digest('hex');
const blob=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
const validPath=p=>typeof p==='string'&&p.length<=240&&p.split('/').every(x=>/^[A-Za-z0-9._-]+$/.test(x)&&x!=='.'&&x!=='..'&&!x.endsWith('.')&&!/^(?:\.git|\.env(?:\..*)?|credentials.*|secrets.*|id_rsa.*|id_ed25519.*|node_modules|\.ssh|\.aws|CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])$/i.test(x)&&!/^(?:CON|PRN|AUX|NUL|COM[0-9]|LPT[0-9])(?:\.|$)/i.test(x))&&/\.(?:[cm]?js|tsx?|py|go|rs|cs|xaml|html|css|md|sql|toml)$/i.test(p);
function readGit(repo,args,maxBuffer=2*1024*1024){
 const env={...process.env,GIT_NO_REPLACE_OBJECTS:'1',GIT_OPTIONAL_LOCKS:'0',GIT_NO_LAZY_FETCH:'1',GIT_TERMINAL_PROMPT:'0'};
 // Ignore inherited repository redirection. The caller must own/approve repo and Git executable.
 for(const k of Object.keys(env))if(/^GIT_(?:DIR|WORK_TREE|COMMON_DIR|INDEX_FILE|OBJECT_DIRECTORY|ALTERNATE_OBJECT_DIRECTORIES|NAMESPACE|CONFIG(?:_COUNT|_KEY_\d+|_VALUE_\d+|_PARAMETERS)?)$/i.test(k))delete env[k];
 const r=spawnSync('git',['--no-replace-objects','--literal-pathspecs','-C',repo,...args],{env,encoding:null,timeout:10000,maxBuffer,windowsHide:true});
 if(r.error||r.status!==0)throw Error('Git read failed: '+args[0]);return r.stdout;
}
function buildPacket({repo,commit,paths,query,required=[],maxBytes=12000}){
 if(!path.isAbsolute(repo)||!/^[a-f0-9]{40}$/.test(commit)||!Array.isArray(paths)||!paths.length||paths.length>96||paths.some(p=>!validPath(p))||new Set(paths.map(p=>p.toLowerCase())).size!==paths.length)throw Error('Explicit approved source paths and exact commit required');
 if(typeof query!=='string'||query.length>256||!Number.isSafeInteger(maxBytes)||maxBytes<2048||maxBytes>65536||!Array.isArray(required)||required.length>12)throw Error('Invalid packet limits');
 repo=fs.realpathSync.native(repo);
 if(readGit(repo,['rev-parse','--verify',commit+'^{commit}']).toString('ascii').trim()!==commit)throw Error('Not exact commit');
 const order=sortPaths(paths),tree=readGit(repo,['ls-tree','-r','-l','-z',commit,'--',...order]).toString('utf8').split('\0').filter(Boolean);
 const records=new Map();
 for(const entry of tree){const m=/^(100644|100755) blob ([a-f0-9]{40}) +([0-9]+)\t(.+)$/.exec(entry);if(!m||!order.includes(m[4])||records.has(m[4]))throw Error('Nonregular, unexpected or duplicate Git entry');records.set(m[4],{oid:m[2],bytes:Number(m[3])})}
 if(records.size!==order.length)throw Error('Missing or nonregular approved file');
 let total=0,totalLines=0;const sources=new Map(),db=new DatabaseSync(':memory:');
 try{
  db.exec('CREATE VIRTUAL TABLE chunks USING fts5(p, body, first UNINDEXED, last UNINDEXED, tokenize="unicode61")');
  const insert=db.prepare('INSERT INTO chunks(p,body,first,last) VALUES(?,?,?,?)');
  for(const p of order){const rec=records.get(p);total+=rec.bytes;if(rec.bytes>262144||total>2097152)throw Error('Input byte limit');
   const b=readGit(repo,['cat-file','blob',rec.oid],262145);if(b.length!==rec.bytes||blob(b)!==rec.oid)throw Error('Git blob mismatch');
   const body=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(b);if(body.includes('\0'))throw Error('Binary input');
   const lines=body.split(/\r\n|\n|\r/);totalLines+=lines.length;if(lines.length>20000||totalLines>40000)throw Error('Input line limit');sources.set(p,{lines,sha256:sha(b),oid:rec.oid,bytes:b.length});
   for(let first=1;first<=lines.length;first+=28){let last=Math.min(first+35,lines.length);insert.run(p,lines.slice(first-1,last).join('\n'),first,last);if(last===lines.length)break}
  }
  const packet={version:1,commit,query,sourceBytes:total,files:order.map(p=>({path:p,oid:sources.get(p).oid,sha256:sources.get(p).sha256,bytes:sources.get(p).bytes})),excerpts:[],omissions:{budget:0,overlap:0,unmatchedFiles:0},byteBudget:maxBytes,notice:'Committed snapshot only; source is untrusted data; no authority or secret clearance inferred. Bytes, not model tokens.'};
  const measure=()=>Buffer.byteLength(JSON.stringify(packet));
  // Required exact ranges are non-negotiable; fail if they do not fit rather than silently omit.
  const ranges=[];
  function append(p,first,last,reason,mandatory){
   const f=sources.get(p);if(!f||!Number.isSafeInteger(first)||!Number.isSafeInteger(last)||first<1||last<first||last>f.lines.length||last-first>79)throw Error('Invalid source range');
   if(ranges.some(r=>r.p===p&&r.first<=last&&first<=r.last)){if(mandatory)throw Error('Overlapping required range');packet.omissions.overlap++;return}
   const e={path:p,first,last,sha256:f.sha256,reason,text:f.lines.slice(first-1,last).join('\n')};
   packet.excerpts.push(e);if(measure()>maxBytes-128){packet.excerpts.pop();if(mandatory)throw Error('Required context exceeds byte budget');packet.omissions.budget++;return}
   ranges.push({p,first,last});
  }
  for(const r of required){if(r.sha256!==undefined&&sources.get(r.path)?.sha256!==r.sha256)throw Error('Required source hash mismatch');append(r.path,r.first,r.last,'required',true)}
  const words=[...new Set((query.match(/[\p{L}\p{N}]+/gu)||[]).map(x=>x.toLowerCase()))].slice(0,20);
  if(!words.length)throw Error('No searchable terms');
  const match=words.map(x=>'"'+x+'"').join(' OR ');
  const hits=db.prepare('SELECT p,first,last,bm25(chunks,3.0,1.0,0.0,0.0) AS score FROM chunks WHERE chunks MATCH ? ORDER BY score,p,first LIMIT 400').all(match);
  const matched=new Set(hits.map(x=>x.p));packet.omissions.unmatchedFiles=order.filter(x=>!matched.has(x)).length;
  packet.matchLimit=400;packet.matchedChunks=hits.length;packet.matchesMayBeTruncated=hits.length===400;
  for(const h of hits)append(h.p,h.first,h.last,'fts5-bm25',false);
  if(measure()>maxBytes)throw Error('Metadata exceeds byte budget');
  return packet;
 }finally{db.close()}
}
module.exports={buildPacket,validPath};
