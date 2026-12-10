from pathlib import Path
import shutil
r=Path(__file__).parent
d=r/'review';d.mkdir(exist_ok=True)
for n in ('app.mjs','index.html','style.css','header.mjs'):
 shutil.copyfile(r.parent/'cycle09/review'/n,d/n)
p=d/'index.html';s=p.read_text(encoding='utf-8');assert s.count('DI / 009')==1;p.write_bytes(s.replace('DI / 009','DI / 010').encode())
p=d/'style.css';s=p.read_text(encoding='utf-8');assert s.count('figcaption span{color:#665c6c')==1;s=s.replace('figcaption span{color:#665c6c','figcaption span{color:#514552');s+='\n/* Review 010: increase caption contrast and readable label size. */\nfigcaption span{font-size:12px}\n';p.write_bytes(s.encode())
p=r.parent/'serve.cjs';s=p.read_text(encoding='utf-8');a='const server=http.createServer';assert s.count(a)==1;p.write_bytes(s.replace(a,'for(const [f,t] of Object.entries({"index.html":"text/html","style.css":"text/css","app.mjs":"text/javascript","header.mjs":"text/javascript"}))routes["/cycle10/review/"+f]=["cycle10/review/"+f,t];\nroutes["/cycle10/gallery.html"]=["cycle10/gallery.html","text/html"];\n'+a).encode())
p=r.parent/'atlas/index.html';s=p.read_text(encoding='utf-8');a='<a href="/cycle09/gallery.html">';assert s.count(a)==1;p.write_bytes(s.replace(a,'<a href="/cycle10/gallery.html">Профессиональная приёмка / цикл 010</a>'+a).encode())
