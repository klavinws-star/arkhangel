from pathlib import Path
r=Path(__file__).parent
s=(r.parent/'cycle07/host-check.cjs').read_text(encoding='utf-8')
for a,b in [('d32f00bbcd2328718c4af526c32fb7d6447b25c9','936b0dc423ca297c7bd6042fc8509497fe5443fc'),('ed23099f9761ba4ed23a913f9983d5c848f53693','a725a1bee19aa456b905a366b8f0540ab9a50f1d'),('host-fixture007-','host-fixture008-'),('9e247d52ae6666910e76593bcc2755a122a5285d1891d101be6842661bd8603e','f1e880ec091094895442130318e5c7d63557dd6d04f86e5a7aad924d7d10772b'),("version,'0.7.0'","version,'0.8.0'"),("version,'0.6.0'","version,'0.7.0'")]:
 assert s.count(a)==1,(a,s.count(a));s=s.replace(a,b)
a="test('exact staged inventory matches manifest'"
b="""test('exact vendored files match provenance',()=>{for(const dir of ['upstream/pixelmatch','upstream/anthropic-frontend-design']){const inv=JSON.parse(read(dir+'/PROVENANCE.json'));for(const x of inv.files){const b=read(dir+'/'+x.local);assert.equal(sha(b),x.sha256);assert.equal(createHash('sha1').update('blob '+b.length+'\\0').update(b).digest('hex'),x.blob)}}});
test('new modules declared',()=>{for(const n of ['visual-diff.mjs','token-gate.mjs','source-audit.py'])assert.ok(manifest.assets.includes('references/'+n))});
"""+a
assert s.count(a)==1;s=s.replace(a,b)
(r/'host-check.cjs').write_bytes(s.encode('utf-8'))
