'use strict';
const fs=require('node:fs'),path=require('node:path'),A=require('node:assert/strict'),cp=require('node:child_process'),crypto=require('node:crypto'),os=require('node:os');
const root=__dirname,up=path.join(root,'upstream'),render=path.join(up,'render.js'),log=path.join(root,'qualification.json');
const hash=f=>crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
A.equal(hash(path.join(up,'oilpaint.js')),'ed440dd8f9f524aa95c6c3059fa14386238196fdaed2d5e1c2bb1726bde483be');
const r={status:'RUNNING',start:new Date().toISOString(),results:[]};const save=()=>fs.writeFileSync(log,JSON.stringify(r,null,2));
save();
try{for(const style of ['night-impasto','tonal-oil']){
A(os.freemem()/1048576>=1250,'RAM start');
const source=path.join(root,'scene-'+style),dest=path.join(root,'preview-'+style);A(!fs.existsSync(dest),'output exists');fs.mkdirSync(dest);
const cfg=JSON.parse(fs.readFileSync(path.join(source,'painting.json'),'utf8')),scale=.75;cfg.width=Math.round(cfg.width*scale);cfg.height=Math.round(cfg.height*scale);fs.writeFileSync(path.join(dest,'painting.json'),JSON.stringify(cfg,null,2));
for(const file of cfg.passes){A(/^[0-9]{2}-[a-z-]+\.js$/.test(file));let s=fs.readFileSync(path.join(source,file),'utf8'),line=s.split('\n')[1];A(line.startsWith('const marks=')&&line.endsWith(';'));let arr=JSON.parse(line.slice(12,-1));for(let m of arr){if(m.dry)continue;m.points=m.points.map(([x,y,p])=>p==null?[x*scale,y*scale]:[x*scale,y*scale,p]);m.size*=scale}fs.writeFileSync(path.join(dest,file),"'use strict';\nconst marks="+JSON.stringify(arr)+";\nfor(const m of marks){if(m.dry)p.dry();else p.stroke(m)}\n")}
let item={style,status:'RUNNING',start:new Date().toISOString()};r.results.push(item);save();let fd=fs.openSync(path.join(dest,'render.log'),'w'),t=Date.now();try{const p=cp.spawnSync(process.execPath,[render,dest,'--progress'],{cwd:root,windowsHide:true,stdio:['ignore',fd,fd],timeout:180000});A.equal(p.status,0,JSON.stringify({error:p.error?.message,status:p.status}));}finally{fs.closeSync(fd)}
const out=path.join(dest,'final.png');const png=fs.readFileSync(out),strokes=JSON.parse(fs.readFileSync(path.join(dest,'strokes.json'),'utf8'));A.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a');A.equal(png.readUInt32BE(16),cfg.width);A.equal(png.readUInt32BE(20),cfg.height);item.status='PASS';item.ms=Date.now()-t;item.strokes=strokes.strokes.filter(x=>!x.dry&&!x.wipe).length;item.sha256=hash(out);item.width=cfg.width;item.height=cfg.height;save();
}r.status='PASS'}catch(e){r.status='FAIL';r.error=e.message;process.exitCode=1}finally{r.end=new Date().toISOString();save()}
