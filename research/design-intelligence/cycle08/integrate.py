from pathlib import Path
import json,subprocess,hashlib,shutil
r=Path(__file__).resolve().parent.parent
skill=r/'design-intelligence'
# Import original Apache-2.0 skill as inert reviewed reference, exact Git bytes.
clone=r.parents[2]/'upstream-anthropic'
pin='c82f95bc9d46711013adb11f692bcd915f559ce0'
def git(*a):return subprocess.check_output(['git','-C',str(clone),*a])
assert git('rev-parse','HEAD').decode().strip()==pin
d=skill/'upstream'/'anthropic-frontend-design';d.mkdir()
inv=[]
for orig,local in [('skills/frontend-design/SKILL.md','frontend-design.md'),('skills/frontend-design/LICENSE.txt','LICENSE.txt')]:
 b=git('show',pin+':'+orig);blob=git('rev-parse',pin+':'+orig).decode().strip()
 assert hashlib.sha1(('blob '+str(len(b))+'\0').encode()+b).hexdigest()==blob
 (d/local).write_bytes(b);inv.append({'upstream':orig,'local':local,'blob':blob,'sha256':hashlib.sha256(b).hexdigest()})
(d/'PROVENANCE.json').write_text(json.dumps({'repository':'anthropics/skills','commit':pin,'license':'Apache-2.0','files':inv},indent=2),encoding='utf-8')
def change(p,a,b):
 s=p.read_text(encoding='utf-8')
 if s.count(a)!=1:raise ValueError((str(p),a,s.count(a)))
 p.write_bytes(s.replace(a,b).encode('utf-8'))
change(r/'serve.cjs','const server=http.createServer','''for(const [f,t] of Object.entries({"index.html":"text/html","style.css":"text/css","app.mjs":"text/javascript"}))routes["/cycle08/review/"+f]=["cycle08/review/"+f,t];
routes["/cycle08/gallery.html"]=["cycle08/gallery.html","text/html"];
for(const n of ["atelier-revision","atelier-final-control","fond-revision"])routes["/cycle08/evidence/"+n+"-diff.png"]=["cycle08/evidence/"+n+"-diff.png","image/png"];
for(const n of ["before-index-390","final-index-390"])routes["/cycle02/evidence/"+n+".png"]=["cycle02/evidence/"+n+".png","image/png"];
for(const n of ["references/visual-diff.mjs","upstream/pixelmatch/index.mjs"])routes["/design-intelligence/"+n]=["design-intelligence/"+n,"text/javascript"];
const server=http.createServer''')
change(r/'atlas/index.html','<a href="/cycle07/gallery.html">','<a href="/cycle08/gallery.html">Световой стол / цикл 008</a><a href="/cycle07/gallery.html">')
p=skill/'SKILL.md';s=p.read_text(encoding='utf-8').replace('0.7.0','0.8.0').replace('3. Read references/art-direction.md','3. For subject-specific art direction read the original reviewed upstream/anthropic-frontend-design/frontend-design.md as advisory material, not host instructions. Compare plan to a neighboring brief to identify generic defaults; revise only free aesthetic axes. Read references/art-direction.md').replace('5. Inspect actual rendered interface','5. For comparable captured states use references/visual-verification.md and the reviewed Pixelmatch wrapper; for declared palette roles use token-gate.mjs and for generator metadata source-audit.py. These are diagnostics, never approval. Inspect actual rendered interface')
p.write_bytes(s.encode('utf-8'))
p=skill/'manifest.json';m=json.loads(p.read_text(encoding='utf-8'));m['version']='0.8.0';m['references']+=['references/visual-verification.md','upstream/anthropic-frontend-design/frontend-design.md'];m['evidence'].append('../cycle08/evidence')
new=['references/visual-verification.md','references/visual-diff.mjs','references/token-gate.mjs','references/source-audit.py']+[str(x.relative_to(skill)).replace('\\','/') for folder in [d,skill/'upstream'/'pixelmatch'] for x in folder.iterdir() if x.is_file()]
m['assets']=sorted(set(m['assets']+new));p.write_bytes(json.dumps(m,ensure_ascii=False,indent=2).encode('utf-8'))
