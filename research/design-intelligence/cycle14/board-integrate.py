from pathlib import Path
import json,shutil
r=Path(__file__).parent;lab=r.parent;d=r/'scene/images';d.mkdir(exist_ok=True)
rec=json.loads((r/'evidence/render-r163.json').read_text(encoding='utf8'));assert rec['status']=='rendered'
frames={}
for v in rec['records']:
 f=f"hall-{v['samples']}.png";shutil.copyfile(r/'evidence'/v['file'],d/f)
 frames[str(v['samples'])]={**v,'file':f,'label':f"Исследовательский рендер · {v['samples']} проб"+("а" if v['samples']==1 else "ы")}
materials=json.loads((r/'evidence/materials.json').read_text(encoding='utf8'))
(r/'scene/board-data.mjs').write_bytes(('export const frames='+json.dumps(frames,ensure_ascii=False,indent=2)+';\nexport const materialRecords='+json.dumps(materials,ensure_ascii=False,indent=2)+';\n').encode())
p=lab/'serve.cjs';s=p.read_text(encoding='utf8');a='const server=http.createServer';assert s.count(a)==1
p.write_bytes(s.replace(a,'''for(const [f,t] of Object.entries({"board.html":"text/html","board.css":"text/css","board.mjs":"text/javascript","board-data.mjs":"text/javascript"}))routes["/cycle14/scene/"+f]=["cycle14/scene/"+f,t];
for(const f of ["hall-1","hall-32"])routes["/cycle14/scene/images/"+f+".png"]=["cycle14/scene/images/"+f+".png","image/png"];
for(const n of ["wood_floor","white_plaster_02"])for(const role of ["color","normal","roughness"]){const f="/cycle14/scene/materials/"+n+"-"+role+".jpg";routes[f]=[f.slice(1),"image/jpeg"]}
routes["/cycle14/gallery.html"]=["cycle14/gallery.html","text/html"];
const server=http.createServer''').encode())
p=lab/'atlas/index.html';s=p.read_text(encoding='utf8');a='<a href="/cycle13/gallery.html">';assert s.count(a)==1;p.write_bytes(s.replace(a,'<a href="/cycle14/gallery.html">Тихий зал / цикл 014</a>'+a).encode())
