'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict'),{spawnSync}=require('node:child_process'),{createHash}=require('node:crypto');
const stage=process.argv[2],go=process.argv[3],cache=process.argv[4],sha=b=>createHash('sha256').update(b).digest('hex');
assert.ok(path.isAbsolute(stage)&&path.basename(stage)==='cycle13-stdlib'&&!fs.existsSync(stage)&&path.isAbsolute(go)&&path.isAbsolute(cache));
assert.ok(os.freemem()>=2048*1024*1024,'memory gate');
fs.mkdirSync(stage);const cwd=path.join(stage,'empty');fs.mkdirSync(cwd);
const env={...process.env,GOTOOLCHAIN:'local',GOPROXY:'off',GOSUMDB:'off',GOWORK:'off',GOENV:'off',GOFLAGS:'',GOMAXPROCS:'2',CGO_ENABLED:'0',GOOS:'windows',GOARCH:'amd64',GOCACHE:cache};
function call(args){const r=spawnSync(go,args,{cwd,env,encoding:'utf8',timeout:120000,maxBuffer:4*1024*1024,windowsHide:true});assert.equal(r.status,0,r.error?.message||r.stderr);return r.stdout.trim()}
const version=call(['version']);assert.match(version,/go1\.26\.11 windows\/amd64$/);
const requested=['bytes','container/list','context','crypto/md5','crypto/rand','crypto/sha1','database/sql/driver','encoding/binary','encoding/hex','encoding/json','errors','flag','fmt','hash','io','io/ioutil','log','math','math/rand','net','net/http','os','os/exec','path/filepath','reflect','runtime','runtime/debug','sort','strings','sync','sync/atomic','testing','testing/quick','time','unsafe'];
const stdout=call(['list','-p=2','-export','-deps','-f','{{if and .Standard .Export}}{{.ImportPath}}|{{.Export}}{{end}}',...requested]);
const archiveMap={};let total=0;
for(const line of stdout.split(/\r?\n/).filter(Boolean)){
 const [name,p,...rest]=line.trim().split('|');assert.ok(!rest.length&&/^[a-zA-Z0-9_][a-zA-Z0-9_/.-]*$/.test(name)&&!Object.hasOwn(archiveMap,name));
 assert.ok(path.isAbsolute(p)&&fs.lstatSync(p).isFile()&&!fs.lstatSync(p).isSymbolicLink());
 const rel=path.relative(fs.realpathSync.native(cache),fs.realpathSync.native(p));assert.ok(rel&&!rel.startsWith('..')&&!path.isAbsolute(rel),'outside approved compiler cache');
 const n=fs.statSync(p).size;assert.ok(n>0&&n<=16*1024*1024);total+=n;assert.ok(total<=160*1024*1024,'export byte cap');
 const b=fs.readFileSync(p),h=sha(b),dest=path.join(stage,h+'.a');if(fs.existsSync(dest))assert.equal(sha(fs.readFileSync(dest)),h);else fs.writeFileSync(dest,b,{flag:'wx'});
 archiveMap[name]={sha256:h,size:n};
}
for(const p of requested)assert.ok(p==='unsafe'||Object.hasOwn(archiveMap,p),p);
const manifest={toolchain:'go1.26.11',goos:'windows',goarch:'amd64',requested,exports:archiveMap,totalBytes:total,source:'approved local standard-library go list -export -deps, offline, CGO disabled'};
const b=JSON.stringify(manifest,null,2)+'\n';fs.writeFileSync(path.join(stage,'manifest.json'),b);fs.writeFileSync(path.join(__dirname,'evidence/stdlib-manifest.json'),b);console.log(JSON.stringify({version,packages:Object.keys(archiveMap).length,totalBytes:total,manifestSha256:sha(b)}));
