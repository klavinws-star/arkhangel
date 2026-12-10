'use strict';
// Preserve raw evidence locally; public copies remove host-specific paths only.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict'),{createHash}=require('node:crypto');
const root=path.resolve(__dirname,'..'),stage=process.argv[2];assert.ok(path.isAbsolute(stage)&&path.basename(stage)==='cycle09-private-evidence');fs.mkdirSync(stage);
const sha=b=>createHash('sha256').update(b).digest('hex'),files=['benchmark-executed.json','benchmark-executed-recovered8.json','repair-gate-recovered.json','repair-gate-regression.json','path-baseline.txt'];
const roots=[[fs.realpathSync.native(root),'<lab>'],[root,'<lab>'],[os.tmpdir(),'<temp>'],[os.homedir(),'<home>']];
function redact(s){
 for(const [p,label] of roots){for(const x of [p,p.replace(/\\/g,'/'),p.replace(/\\/g,'\\\\')])if(x)s=s.split(x).join(label)}
 // Node test runner sometimes prints a relative path from a disposable fixture to the lab.
 const escaped=fs.realpathSync.native(root).replace(/^[A-Za-z]:[\\/]/,'');for(const x of [escaped,escaped.replace(/\\/g,'\\\\'),escaped.replace(/\\/g,'/')])if(x)s=s.split(x).join('<lab>');
 return s;
}
function map(v){if(typeof v==='string')return redact(v);if(Array.isArray(v))return v.map(map);if(v&&typeof v==='object')return Object.fromEntries(Object.entries(v).map(([k,x])=>[k,map(x)]));return v}
const rows=[];
for(const n of files){const f=path.join(__dirname,'evidence',n),raw=fs.readFileSync(f);fs.writeFileSync(path.join(stage,n),raw,{flag:'wx'});
 const text=raw.toString('utf8'),publicText=n.endsWith('.json')?JSON.stringify(map(JSON.parse(text)),null,2)+'\n':redact(text);
 // Ensure no recognized home or actual lab path remains in the public evidence.
 assert.ok(!/([A-Za-z]:[\\/]+Users[\\/]+[^\\/\s"]+|[\\/]+AppData[\\/]+Local[\\/]+Temp)/i.test(publicText),n);
 fs.writeFileSync(f,publicText);rows.push({file:n,rawSha256:sha(raw),publicSha256:sha(Buffer.from(publicText)),changed:sha(raw)!==sha(Buffer.from(publicText))});
}
fs.writeFileSync(path.join(__dirname,'evidence/public-evidence-redaction.json'),JSON.stringify({rows,notice:'Raw files retained locally in dedicated staging; public copies redact machine-specific absolute paths. Raw hashes remain separately recorded; no outcome or source hash modified.'},null,2)+'\n');
const summary=path.join(__dirname,'evidence/benchmark-summary.json'),s=JSON.parse(fs.readFileSync(summary));s.rawExecutionSha256=s.executionSha256;s.publicExecutionSha256=sha(fs.readFileSync(path.join(__dirname,'evidence/benchmark-executed.json')));delete s.executionSha256;fs.writeFileSync(summary,JSON.stringify(s,null,2)+'\n');
console.log(JSON.stringify(rows));
