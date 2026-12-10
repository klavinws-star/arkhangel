'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const MAX=2*1024*1024,MAX_FILES=60,MAX_BATCHES=30;
const categories=['documents','images','archives','audio','other'];
const safe=n=>typeof n==='string'&&n.length>0&&n.length<=120&&!/[<>:"/\\|?*\x00-\x1f]/.test(n)&&!/[. ]$/.test(n)&&!/^\.{1,2}$/.test(n)&&!/^(con|prn|aux|nul|com[0-9¹²³]|lpt[0-9¹²³])(?:\.|$)/i.test(n);
const uuid=n=>typeof n==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(n);
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const group=n=>{const e=path.extname(n).toLowerCase();return ['.pdf','.txt','.docx','.md','.xlsx','.csv'].includes(e)?'documents':['.png','.jpg','.jpeg','.gif','.webp','.svg'].includes(e)?'images':['.zip','.7z','.rar','.tar','.gz'].includes(e)?'archives':['.mp3','.wav','.flac','.ogg'].includes(e)?'audio':'other'};
function fail(code,message){throw Object.assign(Error(message),{code})}
function exists(p){try{fs.lstatSync(p);return true}catch(e){if(e.code==='ENOENT')return false;throw e}}
function directory(p){const s=fs.lstatSync(p);if(!s.isDirectory()||s.isSymbolicLink()||fs.realpathSync(p)!==p)fail('SCOPE','Unsafe directory');return p}
function regular(p){const s=fs.lstatSync(p);if(!s.isFile()||s.isSymbolicLink()||s.nlink!==1||s.size>MAX||fs.realpathSync(p)!==p)fail('SCOPE','Unsupported or unsafe file');return s}
function read(p){regular(p);const b=fs.readFileSync(p);if(b.length>MAX)fail('LIMIT','File too large');return b}
function writeNew(p,b){const fd=fs.openSync(p,'wx');try{fs.writeFileSync(fd,b);fs.fsyncSync(fd)}finally{fs.closeSync(fd)}}
function createWorkspace(parent){const root=fs.realpathSync(fs.mkdtempSync(path.join(fs.realpathSync(parent),'sortdesk-')));for(const n of ['inbox','active','archive','pending'])fs.mkdirSync(path.join(root,n));writeNew(path.join(root,'marker.json'),JSON.stringify({kind:'sortdesk-workspace',version:1}));return root}
function engine(root,{beforeCopy}={}){
 root=directory(path.resolve(root));if(JSON.parse(read(path.join(root,'marker.json'))).kind!=='sortdesk-workspace')fail('SCOPE','Invalid workspace');
 const folder=n=>directory(path.join(directory(root),n));for(const n of ['inbox','active','archive','pending'])folder(n);
 let plan=null;
 function inventory(){return fs.readdirSync(folder('inbox')).sort().map(name=>{if(!safe(name))return{name,blocked:true};try{const b=read(path.join(folder('inbox'),name));return{name,size:b.length,hash:hash(b),category:group(name)}}catch{return{name,blocked:true}}})}
 function batchFolder(loc,id){if(!uuid(id)||!['active','archive','pending'].includes(loc))fail('SCOPE','Invalid batch');return path.join(folder(loc),id)}
 function list(loc){return fs.readdirSync(folder(loc)).filter(uuid).sort().map(id=>{try{const b=directory(batchFolder(loc,id));const m=JSON.parse(read(path.join(b,'manifest.json')));return{id,count:m.items.length,time:m.time}}catch{return{id,count:null,time:null}}})}
 function state(){return{files:inventory(),active:list('active'),archive:list('archive'),pending:list('pending'),plan}}
 function add(name,data){if(!safe(name)||!Buffer.isBuffer(data)||data.length>MAX)fail('LIMIT','Invalid filename or size');if(inventory().length>=MAX_FILES)fail('LIMIT','Workspace file limit');if(exists(path.join(folder('inbox'),name)))fail('CONFLICT','A file already has this name');writeNew(path.join(folder('inbox'),name),data);plan=null;return state()}
 function preview(names){if(!Array.isArray(names)||!names.length||names.length>MAX_FILES||new Set(names.map(x=>typeof x==='string'?x.toLowerCase():x)).size!==names.length||names.some(n=>!safe(n)))fail('INPUT','Select valid unique files');const files=inventory(),items=names.map(n=>{const f=files.find(x=>x.name===n&&!x.blocked);if(!f)fail('SCOPE','File unavailable');return f});plan={id:crypto.randomUUID(),items};return structuredClone(plan)}
 function cancel(){plan=null;return state()}
 function execute(id){if(!plan||id!==plan.id)fail('STALE','Preview again before copying');const items=plan.items;plan=null;if(list('active').length+list('archive').length+list('pending').length>=MAX_BATCHES)fail('LIMIT','Workspace batch limit');for(const f of items){const b=read(path.join(folder('inbox'),f.name));if(hash(b)!==f.hash)fail('STALE','Source changed: '+f.name)}
 const stage=batchFolder('pending',id),dest=batchFolder('active',id);fs.mkdirSync(stage);const manifest={id,time:new Date().toISOString(),items};writeNew(path.join(stage,'manifest.json'),JSON.stringify(manifest,null,2));try{for(const f of items){if(beforeCopy)beforeCopy(f);const dir=path.join(directory(stage),f.category);if(!exists(dir))fs.mkdirSync(dir);directory(dir);const b=read(path.join(folder('inbox'),f.name));if(hash(b)!==f.hash)fail('STALE','Source changed during copy');writeNew(path.join(dir,f.name),b);if(hash(read(path.join(dir,f.name)))!==f.hash)fail('VERIFY','Copy verification failed')}if(exists(dest))fail('CONFLICT','Destination exists');fs.renameSync(stage,dest);return state()}catch(e){fail('PENDING','Batch not published; partial files retained in recovery: '+(e.code||'ERROR'))}}
 function verified(loc,id){const base=directory(batchFolder(loc,id)),m=JSON.parse(read(path.join(base,'manifest.json')));if(m.id!==id||!Array.isArray(m.items)||!m.items.length||m.items.length>MAX_FILES)fail('VERIFY','Invalid manifest');const expected=new Map();for(const f of m.items){if(!safe(f.name)||!categories.includes(f.category)||f.category!==group(f.name)||!(/^[a-f0-9]{64}$/).test(f.hash)||expected.has(f.category+'/'+f.name))fail('VERIFY','Invalid item');expected.set(f.category+'/'+f.name,f.hash)}
 const seen=new Set();for(const dir of fs.readdirSync(base)){if(dir==='manifest.json')continue;if(!categories.includes(dir))fail('VERIFY','Unexpected file or directory');const p=directory(path.join(base,dir));for(const n of fs.readdirSync(p)){const k=dir+'/'+n;if(!expected.has(k)||hash(read(path.join(p,n)))!==expected.get(k))fail('VERIFY','Batch changed; retained untouched');seen.add(k)}}if(seen.size!==expected.size)fail('VERIFY','Missing copy');return base}
 function move(from,to,id){const source=verified(from,id),target=batchFolder(to,id);if(exists(target))fail('CONFLICT','Destination exists');fs.renameSync(source,target);return state()}
 function retry(id){if(!uuid(id))fail('SCOPE','Invalid batch');const source=directory(batchFolder('pending',id));const m=JSON.parse(read(path.join(source,'manifest.json')));if(m.id!==id||!Array.isArray(m.items)||m.items.length>MAX_FILES)fail('VERIFY','Invalid pending manifest');return preview(m.items.map(f=>f.name))}
 return {state,add,preview,cancel,execute,undo:id=>move('active','archive',id),restore:id=>move('archive','active',id),retry};
}
module.exports={createWorkspace,engine,MAX,MAX_FILES};
