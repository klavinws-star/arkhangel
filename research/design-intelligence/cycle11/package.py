from pathlib import Path
import json
r=Path(__file__).parent;skill=r.parent/'design-intelligence'
p=skill/'manifest.json';m=json.loads(p.read_text(encoding='utf-8'));assert m['version']=='0.10.0';m['version']='0.11.0';m['references'].append('references/artistic-review.md');m['assets']=sorted(m['assets']+['references/artistic-review.md']);m['evidence'].append('../cycle11/evidence');assert len(m['assets'])+2==64;p.write_bytes(json.dumps(m,indent=2).encode())
p=skill/'SKILL.md';s=p.read_text(encoding='utf-8').replace('0.10.0','0.11.0');s=s.replace('Read references/art-direction.md for visual thesis, asset construction and explicit requirement gates.','Read references/art-direction.md and references/artistic-review.md for subject-first composition, asset provenance, typography, observable art direction and independent acceptance.');p.write_bytes(s.encode())
p=skill/'references/knowledge-index.md';s=p.read_text(encoding='utf-8');p.write_bytes((s+'\nCycle 011: artistic-review.md, actual Met Open Access print exhibition, 40/40 corrected Light Table regression, original Design Pro checker 11 upstream tests and applied pending record; historic axe states and actual art-first before/after screens. No independent art approval.\n').encode())
p=skill/'references/transfer-contract.md';s=p.read_text(encoding='utf-8');p.write_bytes((s+'\nCycle011: deliver evidence-backed subject-first visual thesis, actual asset provenance and dimensions, observable composition and task outcomes, separate functional/brief/motion evidence; independent artistic approval remains pending. See artistic-review.md.\n').encode())
s=(r.parent/'cycle10/host-check.cjs').read_text(encoding='utf-8')
for a,b in [('8a4b63b12387b291431a4bd055283fb4c9021694','dc5d76e8bb9d945655bc31f8178f76401116036e'),('host-fixture010-','host-fixture011-'),('cb507a6eceae4e8f299e632a82c6b165f5433c2aa6a2e69a01ccfe161c86c1c6','a3cd3edf6b0d2ffa2c9545ee3a4bf12a3367b7fa300be30e7d6012cb2331cc96'),("version,'0.10.0'","version,'0.11.0'"),("version,'0.9.0'","version,'0.10.0'")]:
 assert s.count(a)==1,(a,s.count(a));s=s.replace(a,b)
a="test('exact staged inventory matches manifest'"
b="""test('64-member boundary and artistic review declared',()=>{assert.equal(members.length,64);assert.ok(manifest.references.includes('references/artistic-review.md'));assert.ok(fixture().read('references/artistic-review.md').toString('utf8').includes('independent'))});
test('exact Design Pro external original provenance',()=>{const dir='research/design-intelligence/cycle11/upstream/design-pro/',inv=JSON.parse(git(repo,'show',':'+dir+'PROVENANCE.json'));for(const x of inv.files){const b=git(repo,'show',':'+dir+x.path);assert.equal(sha(b),x.sha256);assert.equal(createHash('sha1').update('blob '+b.length+'\\0').update(b).digest('hex'),x.blob)}});
"""+a
assert s.count(a)==1;s=s.replace(a,b);(r/'host-check.cjs').write_bytes(s.encode())
