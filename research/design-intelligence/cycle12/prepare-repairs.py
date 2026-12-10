from pathlib import Path
import shutil
r=Path(__file__).parent.parent
for old,new,anchor,replacement in [('cycle05/editor','workbench','<div id="sections" aria-label=','<div id="sections" role="group" aria-label='),('cycle06/map','meridian','<div class="pan" aria-label=','<div class="pan" role="group" aria-label=')]:
 dest=r/'cycle12/repairs'/new;dest.mkdir(parents=True,exist_ok=True)
 for name in ['index.html','app.js','style.css','model.js']:shutil.copyfile(r/old/name,dest/name)
 p=dest/'index.html';s=p.read_text(encoding='utf-8');assert s.count(anchor)==1;p.write_bytes(s.replace(anchor,replacement).encode('utf-8'))
p=r/'serve.cjs';s=p.read_text(encoding='utf-8');a='const server=http.createServer';b='''for(const n of ["workbench","meridian"])for(const [f,t] of Object.entries({"index.html":"text/html","style.css":"text/css","app.js":"text/javascript","model.js":"text/javascript"}))routes["/cycle12/repairs/"+n+"/"+f]=["cycle12/repairs/"+n+"/"+f,t];
const server=http.createServer'''
assert s.count(a)==1;p.write_bytes(s.replace(a,b).encode('utf-8'))
