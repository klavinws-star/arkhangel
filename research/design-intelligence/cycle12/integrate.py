from pathlib import Path
import shutil
r=Path(__file__).parent.parent
p=r/'serve.cjs';s=p.read_text(encoding='utf-8');a='const server=http.createServer';b='''for(const [f,t] of Object.entries({"index.html":"text/html","style.css":"text/css","app.mjs":"text/javascript"}))routes["/cycle12/studio/"+f]=["cycle12/studio/"+f,t];
for(const f of ["ash-front","ash-detail","ember-front","ember-detail"])routes["/cycle12/studio/images/"+f+".png"]=["cycle12/studio/images/"+f+".png","image/png"];
routes["/cycle12/gallery.html"]=["cycle12/gallery.html","text/html"];
const server=http.createServer'''
assert s.count(a)==1;p.write_bytes(s.replace(a,b).encode('utf-8'))
p=r/'atlas/index.html';s=p.read_text(encoding='utf-8');a='<a href="/cycle11/gallery.html">';assert s.count(a)==1;p.write_bytes(s.replace(a,'<a href="/cycle12/gallery.html">Тихая форма / цикл 012</a>'+a).encode('utf-8'))
