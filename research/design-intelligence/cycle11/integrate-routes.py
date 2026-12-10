from pathlib import Path
r=Path(__file__).parent.parent
p=r/'serve.cjs';s=p.read_text(encoding='utf-8');a='const server=http.createServer';b='''for(const [f,t] of Object.entries({"index.html":"text/html","style.css":"text/css","app.mjs":"text/javascript","data.mjs":"text/javascript"}))routes["/cycle11/exhibition/"+f]=["cycle11/exhibition/"+f,t];
for(const n of ["wave","storm","fisher"])for(const suffix of ["","-detail"])routes["/cycle11/exhibition/images/"+n+suffix+".jpg"]=["cycle11/exhibition/images/"+n+suffix+".jpg","image/jpeg"];
routes["/cycle11/gallery.html"]=["cycle11/gallery.html","text/html"];
const server=http.createServer'''
assert s.count(a)==1;p.write_bytes(s.replace(a,b).encode('utf-8'))
p=r/'atlas/index.html';s=p.read_text(encoding='utf-8');a='<a href="/cycle10/gallery.html">';assert s.count(a)==1;p.write_bytes(s.replace(a,'<a href="/cycle11/gallery.html">Линия горизонта / цикл 011</a>'+a).encode('utf-8'))
