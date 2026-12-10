from pathlib import Path
import json,re
r=Path(__file__).parent
p=r/'axe-retest.mjs';s=p.read_text(encoding='utf-8')
s="import {auditPage} from '../design-intelligence/references/axe-audit.mjs';\nimport {exerciseVisibility} from './visibility-fixture.mjs';\n"+s
s,n=re.subn(r'async function audit\(p,label\)\{.*?\ntry\{',"""async function audit(p,label){const result=await auditPage(p,lib);results.push({label,...result});console.log(label,result.violations.map(x=>x.id),'manual',result.incomplete.map(x=>x.id));return result}
try{""",s,flags=re.S);assert n==1
a="check('actual pinned engine version',results.every(x=>x.engine.version==='4.10.3'));"
assert s.count(a)==1;s=s.replace(a,a+"""\nconst vis=await exerciseVisibility(p);fs.writeFileSync(path.join(root,'evidence/visibility.json'),JSON.stringify(vis,null,2));for(const c of vis.checks)check(c.name,c.pass);""")
p.write_bytes(s.encode())
skill=r.parent/'design-intelligence';p=skill/'manifest.json';m=json.loads(p.read_text(encoding='utf-8'));assert m['version']=='0.9.0';m['version']='0.10.0';m['references'].append('references/professional-audit.md');m['evidence'].append('../cycle10/evidence');new=['references/professional-audit.md','references/color-regions.mjs','references/axe-audit.mjs','references/visibility-audit.mjs']+[x.relative_to(skill).as_posix() for x in (skill/'upstream/colorjs').iterdir() if x.is_file()];m['assets']=sorted(set(m['assets']+new));assert len(m['assets'])+2<=64;p.write_bytes(json.dumps(m,indent=2).encode())
p=skill/'SKILL.md';s=p.read_text(encoding='utf-8');assert '0.9.0' in s;s=s.replace('0.9.0','0.10.0');s+="\nFor evidence-led acceptance, read references/professional-audit.md: CIEDE2000 region diagnostics, actual axe-core findings, viewport clipping and pointer hit testing. Do not equate any diagnostic with aesthetic quality or WCAG conformance.\n";p.write_bytes(s.encode())
p=skill/'references/knowledge-index.md';s=p.read_text(encoding='utf-8');p.write_bytes((s+"\nCycle 010: professional-audit.md; original Color.js, bounded region comparison, local axe-core, real 0.9 browser qualification and concrete contrast finding. See cycle10 evidence.\n").encode())
p=skill/'references/transfer-contract.md';s=p.read_text(encoding='utf-8');p.write_bytes((s+"\nCycle010: independent audit dimensions and local axe adapter, report actual state, violations/incomplete separately, fix and remeasure. See professional-audit.md.\n").encode())
s=(r.parent/'cycle09/host-check.cjs').read_text(encoding='utf-8')
for a,b in [('0e626c79bef083a9907873f0199d4d967d2834ef','8a4b63b12387b291431a4bd055283fb4c9021694'),('host-fixture009-','host-fixture010-'),('3ce5585a67be4ed3bec974a0594e05337b1da4b9498a608077a282ff2ae95f69','cb507a6eceae4e8f299e632a82c6b165f5433c2aa6a2e69a01ccfe161c86c1c6'),("version,'0.9.0'","version,'0.10.0'"),("version,'0.8.0'","version,'0.9.0'")]:
 assert s.count(a)==1,(a,s.count(a));s=s.replace(a,b)
a="test('exact staged inventory matches manifest'"
b="""test('Color.js exact release and source integrity',()=>{const dir='upstream/colorjs',inv=JSON.parse(read(dir+'/PROVENANCE.json'));for(const x of inv.files){const b=read(dir+'/'+x.local);assert.equal(sha(b),x.sha256);if(x.gitBlob)assert.equal(createHash('sha1').update('blob '+b.length+'\\0').update(b).digest('hex'),x.gitBlob)}});
test('professional audit modules declared',()=>{for(const n of ['professional-audit.md','color-regions.mjs','axe-audit.mjs','visibility-audit.mjs'])assert.ok(manifest.assets.includes('references/'+n))});
"""+a
assert s.count(a)==1;s=s.replace(a,b);(r/'host-check.cjs').write_bytes(s.encode())
