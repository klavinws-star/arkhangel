from pathlib import Path
import shutil
r=Path(__file__).parent;lab=r.parent
p=r/'studio/index.html';s=p.read_text(encoding='utf8').replace('<dd>Усреднение направлений</dd>','<dd id="methodValue">Усреднение направлений</dd>');p.write_bytes(s.encode())
p=r/'studio/app.mjs';s=p.read_text(encoding='utf8').replace("$('#shot').textContent=s.mood+'-'+s.samples+'.png';","$('#shot').textContent=s.mood+'-'+s.samples+'.png';$('#methodValue').textContent=s.samples===1?'Одна проба направления':'Усреднение 24 направлений';");p.write_bytes(s.encode())
p=r/'browser.mjs';s=p.read_text(encoding='utf8').replace("check('selected marker correct',","check('method follows selection',await l('#methodValue').textContent()==='Одна проба направления');check('selected marker correct',");p.write_bytes(s.encode())
d=r/'repairs/fond';d.mkdir(parents=True,exist_ok=True)
for n in ('index.html','app.js','style.css'):shutil.copyfile(lab/'cycle03/workspace'/n,d/n)
p=d/'style.css';s=p.read_text(encoding='utf8')+'''
/* Container sizing supplements media queries when CSS zoom reduces usable layout width. */
body{container-type:inline-size;container-name:fond}
@container fond (max-width:1050px){.shell{grid-template-columns:160px minmax(0,1fr) 226px}main{padding:20px 14px}.inspector{padding:20px 12px}.thumb{width:39px;height:34px}th.format,td.format{display:none}}
@container fond (max-width:800px){.shell{grid-template-columns:148px minmax(0,1fr)}.inspector{grid-column:2;border-top:1px solid var(--line);border-left:0;display:grid;grid-template-columns:150px minmax(0,1fr);gap:8px 14px}.inspector .overline,.inspector .spec{grid-column:1/-1}#preview{grid-row:2/6;min-height:100px}#edit{margin:0}.railbottom,.project{display:none}}
@container fond (max-width:520px){header{padding:10px 12px;flex-wrap:wrap}.topactions{width:100%;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px}.topactions button{padding:5px 3px;font-size:12px;min-height:44px}.shell{display:block}.rail{padding:10px 12px;border-right:0;border-bottom:1px solid var(--line)}.rail>.overline{display:none}.rail nav{display:grid;grid-template-columns:1fr 1fr;gap:4px}.rail nav button{border:1px solid var(--line);min-height:38px;justify-content:space-between;font-size:12px;padding:6px 9px}main{padding:16px 12px}.heading{margin-bottom:11px;align-items:center}.heading h1{font-size:29px;letter-spacing:-.6px}.heading .primary{white-space:nowrap;padding:6px 9px}.tools{grid-template-columns:1fr 1fr;gap:7px}.search{grid-column:1/-1}.batch button:disabled{display:none}th.check{width:34px}th:last-child{width:75px}td,th{padding:8px 5px}.thumb{width:33px;height:30px}.name{gap:6px;font-size:13px}.inspector{display:block;padding:18px 12px}#preview{min-height:130px}footer{padding:12px;flex-wrap:wrap}}
'''
p.write_bytes(s.encode())
p=lab/'serve.cjs';s=p.read_text(encoding='utf8');a='const server=http.createServer';assert s.count(a)==1
p.write_bytes(s.replace(a,'''for(const [f,t] of Object.entries({"index.html":"text/html","style.css":"text/css","app.js":"text/javascript"}))routes["/cycle13/repairs/fond/"+f]=["cycle13/repairs/fond/"+f,t];
const server=http.createServer''').encode())
p=r/'dialog-reach.mjs';shutil.copyfile(p,r/'evidence/dialog-reach-first.mjs');shutil.copyfile(r/'evidence/dialog-reach.json',r/'evidence/dialog-reach-first.json')
s=p.read_text(encoding='utf8').replace("'cycle03/workspace/index.html'","'cycle13/repairs/fond/index.html'").replace("dialog-'+name","dialog-fixed-'+name").replace("dialog-reach.json","dialog-reach-fixed.json")
p.write_bytes(s.encode())
shutil.copyfile(r/'evidence/ui-after.json',r/'evidence/ui-after-first.json')
