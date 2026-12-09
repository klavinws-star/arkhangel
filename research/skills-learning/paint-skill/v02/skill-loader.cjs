// Data-only skill reference loader. Host must pin/review catalog; never executes references.
const fs=require('node:fs'),path=require('node:path'),A=require('node:assert/strict'),crypto=require('node:crypto');
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const validId=s=>typeof s==='string'&&/^[a-z][a-z0-9-]{0,40}$/.test(s);
function checked(root,rel){A(typeof rel==='string'&&rel.length<=160&&/^[a-zA-Z0-9][a-zA-Z0-9._/-]*$/.test(rel)&&rel.split('/').every(s=>s&&s!=='.'&&s!=='..'),'invalid reference path');const r=fs.realpathSync(root);let p=r;for(const seg of rel.split('/')){p=path.join(p,seg);A(!fs.lstatSync(p).isSymbolicLink(),'symlink rejected')}A(fs.realpathSync(p).startsWith(r+path.sep),'path escaped');const st=fs.statSync(p);A(st.isFile()&&st.size<=65536,'reference too large or not regular');return p}
class Loader{
 constructor(root){this.root=fs.realpathSync(root);const file=checked(this.root,'skill-index.json');this.catalog=JSON.parse(fs.readFileSync(file,'utf8'));const c=this.catalog;A.equal(c.schema,1);A.equal(c.status,'experimental');A(Array.isArray(c.references)&&c.references.length<=32);const ids=new Set();for(const r of c.references){A(validId(r.id)&&!ids.has(r.id));ids.add(r.id);A(/^[0-9a-f]{64}$/.test(r.sha256));A(Number.isInteger(r.bytes)&&r.bytes>=0&&r.bytes<=65536);A(Array.isArray(r.tags)&&r.tags.length<=16&&r.tags.every(validId));checked(this.root,r.path)}}
 list(){return this.catalog.references.map(({id,tags,bytes})=>({id,tags,bytes}))}
 find(tag){A(validId(tag));return this.list().filter(r=>r.tags.includes(tag))}
 read(id){A(validId(id));const r=this.catalog.references.find(x=>x.id===id);A(r,'unknown reference');const b=fs.readFileSync(checked(this.root,r.path));A.equal(b.length,r.bytes,'length mismatch');A.equal(hash(b),r.sha256,'hash mismatch');return b.toString('utf8')}
}
if(require.main===module){try{const l=new Loader(__dirname),[mode,id]=process.argv.slice(2);if(mode==='list')console.log(JSON.stringify(l.list(),null,2));else if(mode==='find')console.log(JSON.stringify(l.find(id),null,2));else if(mode==='read')process.stdout.write(l.read(id));else throw Error('use list, find or read')}catch(e){console.error(e.message);process.exitCode=1}}
module.exports={Loader,checked,hash};
