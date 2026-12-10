from pathlib import Path
r=Path(__file__).parent
s=(r.parent/'cycle08/host-check.cjs').read_text(encoding='utf-8')
for a,b in [('a725a1bee19aa456b905a366b8f0540ab9a50f1d','0e626c79bef083a9907873f0199d4d967d2834ef'),('host-fixture008-','host-fixture009-'),('f1e880ec091094895442130318e5c7d63557dd6d04f86e5a7aad924d7d10772b','3ce5585a67be4ed3bec974a0594e05337b1da4b9498a608077a282ff2ae95f69'),("version,'0.8.0'","version,'0.9.0'"),("version,'0.7.0'","version,'0.8.0'")]:
 assert s.count(a)==1,(a,s.count(a));s=s.replace(a,b)
a="test('exact staged inventory matches manifest'"
b="""test('SSIM original and runtime bytes verified',()=>{const dir='upstream/ssim',inv=JSON.parse(read(dir+'/PROVENANCE.json')),build=JSON.parse(read(dir+'/BUILD.json'));for(const x of inv.files){const b=git(repo,'show',':research/design-intelligence/cycle09/upstream/ssim-original/'+x.path);assert.equal(sha(b),x.sha256);assert.equal(createHash('sha1').update('blob '+b.length+'\\0').update(b).digest('hex'),x.blob);if(x.path==='LICENSE')assert.deepEqual(read(dir+'/LICENSE'),b);if(x.path.startsWith('LICENSES/'))assert.deepEqual(read(dir+'/notices/'+inv.notice_map[x.path.slice(9)]),b)}for(const x of build.outputs)assert.equal(sha(read(dir+'/'+x.path)),x.sha256)});
test('structural diagnostics declared',()=>{for(const n of ['structural-similarity.mjs','geometry-audit.mjs','structural-review.md'])assert.ok(manifest.assets.includes('references/'+n))});
"""+a
assert s.count(a)==1;s=s.replace(a,b)
(r/'host-check.cjs').write_bytes(s.encode('utf-8'))
