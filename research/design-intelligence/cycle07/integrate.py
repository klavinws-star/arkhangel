from pathlib import Path
import json,re
r=Path(__file__).parent.parent
ref=r/'design-intelligence'/'references'
old=(r/'cycle06'/'registry.py').read_text(encoding='utf-8')
new=(r/'cycle07'/'identity.py').read_text(encoding='utf-8')
# Exact reviewed function source, no generator or git execution in the portable module.
portable='"""Standalone advisory checker; pass the pinned canonical registry explicitly."""\nimport unicodedata\nfrom collections import defaultdict\nPIN="7a2be2524d438f1b9518172cdefcafde63d8ef9a"\n'+old[old.index('def norm('):old.index('def git(')]+old[old.index('def index('):old.index('def coverage(')]+new[new.index('def identity('):]
(ref/'identity-audit.py').write_bytes(portable.encode('utf-8'))
(r/'cycle07'/'identity.py').write_text('''"""Load the exact portable advisory checker; not automatically executed by host."""
import importlib.util,pathlib
p=pathlib.Path(__file__).resolve().parent.parent/"design-intelligence"/"references"/"identity-audit.py"
spec=importlib.util.spec_from_file_location("di_identity_audit",p)
module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)
identity,audit,evaluate=module.identity,module.audit,module.evaluate
''',encoding='utf-8')
def change(p,a,b):
 s=p.read_text(encoding='utf-8')
 if s.count(a)!=1:raise ValueError((p,a,s.count(a)))
 p.write_bytes(s.replace(a,b).encode('utf-8'))
change(r/'serve.cjs','const server=http.createServer','''for(const [f,t] of Object.entries({"index.html":"text/html","style.css":"text/css","app.js":"text/javascript","model.js":"text/javascript","rain.svg":"image/svg+xml","dawn.svg":"image/svg+xml"}))routes["/cycle07/edition/"+f]=["cycle07/edition/"+f,t];
routes["/cycle07/gallery.html"]=["cycle07/gallery.html","text/html"];
for(const n of ["rain","dawn"])routes["/cycle07/evidence/"+n+"-before.svg"]=["cycle07/evidence/"+n+"-before.svg","image/svg+xml"];
const server=http.createServer''')
change(r/'atlas/index.html','<a href="/cycle06/gallery.html">','<a href="/cycle07/gallery.html">Ночной эфир / цикл 007</a><a href="/cycle06/gallery.html">')
p=r/'design-intelligence'/'SKILL.md';s=p.read_text(encoding='utf-8').replace('0.6.0','0.7.0').replace('Abstain on missing evidence rather than trusting generic generator fallbacks.','Audit all candidate identities independently of the explicit requirement gate; see references/narrative-contracts.md and the optional standalone identity-audit.py. Abstain on missing evidence rather than trusting generic generator fallbacks.').replace('For maps and canvases read references/spatial-contracts.md.','For maps and canvases read references/spatial-contracts.md; for narrative and optional media read references/narrative-contracts.md.')
p.write_bytes(s.encode('utf-8'))
p=r/'design-intelligence'/'manifest.json';m=json.loads(p.read_text(encoding='utf-8'));m['version']='0.7.0';m['references'].append('references/narrative-contracts.md');m['assets']=sorted(m['assets']+['references/narrative-contracts.md','references/identity-audit.py']);m['evidence'].append('../cycle07/evidence');p.write_bytes(json.dumps(m,ensure_ascii=False,indent=2).encode('utf-8'))
