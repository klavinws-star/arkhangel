from pathlib import Path
import json
r=Path(__file__).parent;lab=r.parent
shots={}
for mood in ['day','dusk']:
 d=json.loads((r/'evidence'/f'{mood}-render.json').read_text(encoding='utf8'))
 for v in d['records']:
  shots[f"{mood}-{v['samples']}"]={k:v[k] for k in ['mood','samples','width','height','camera','target','fov','keyCenter','keyIntensity','fillIntensity','exposure','shadowMap','sha256','method']};shots[f"{mood}-{v['samples']}"]['file']=f"{mood}-{v['samples']}.png"
assert len(shots)==4
(r/'studio/shots.mjs').write_bytes(('export const shots='+json.dumps(shots,ensure_ascii=False,indent=2)+';\n').encode())
p=lab/'serve.cjs';s=p.read_text(encoding='utf8');a='const server=http.createServer';assert s.count(a)==1
p.write_bytes(s.replace(a,'''for(const [f,t] of Object.entries({"index.html":"text/html","style.css":"text/css","app.mjs":"text/javascript","shots.mjs":"text/javascript"}))routes["/cycle13/studio/"+f]=["cycle13/studio/"+f,t];
for(const f of ["day-1","day-24","dusk-1","dusk-24"])routes["/cycle13/studio/images/"+f+".png"]=["cycle13/studio/images/"+f+".png","image/png"];
routes["/cycle13/gallery.html"]=["cycle13/gallery.html","text/html"];
const server=http.createServer''').encode())
p=lab/'atlas/index.html';s=p.read_text(encoding='utf8');a='<a href="/cycle12/gallery.html">';assert s.count(a)==1
p.write_bytes(s.replace(a,'<a href="/cycle13/gallery.html">КАДР / цикл 013</a>'+a).encode())
