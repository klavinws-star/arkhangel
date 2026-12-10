import pathlib,zipfile,io,json,tempfile,subprocess
root=pathlib.Path(__file__).parent
lab=root.parent.parent
mods=pathlib.Path(r'D:\MinecraftColony_1211\TLauncher\game\versions\Kingdoms1211-V11-WorldQA\mods')
inv=json.loads((root/'recursive-inventory.json').read_text(encoding='utf8'))
assert inv['sameInputs']
wrapper=lab/'skill/scripts/unique-probe.cjs'
def run(paths,name):
    r=subprocess.run(['node',str(wrapper),*[str(p) for p in paths]],capture_output=True,encoding='utf8',errors='replace')
    (root/(name+'.log')).write_text(r.stdout+'\n'+r.stderr,encoding='utf8')
    if r.returncode:return {'exit':r.returncode,'error':(r.stderr+r.stdout)[-2000:]}
    line=next(l for l in r.stdout.splitlines() if l.startswith('RESULT '))
    return {'exit':0,'selected':json.loads(line[7:])}
with tempfile.TemporaryDirectory(prefix='unique-fixture-',dir=lab) as tmp:
    temp=pathlib.Path(tmp); direct=[]; nested=[]
    for group in inv['candidates'].values():
        for c in group:
            bits=c['jar'].split('!');p=mods/bits[0]
            if len(bits)==1:direct.append(p);continue
            raw=p.read_bytes()
            for n in bits[1:]:
                with zipfile.ZipFile(io.BytesIO(raw)) as z:raw=z.read(n)
            import hashlib
            assert hashlib.sha256(raw).hexdigest()==c['sha256']
            d=temp/str(len(nested));d.mkdir();q=d/pathlib.Path(bits[-1]).name;q.write_bytes(raw);nested.append(q)
    first=run(direct+nested,'unique-real-direct-first')
    second=run(nested+direct,'unique-real-nested-first')
    def fixture(name,ids,version):
        p=temp/name
        with zipfile.ZipFile(p,'w') as z:
            z.writestr('META-INF/MANIFEST.MF','Manifest-Version: 1.0\r\n\r\n')
            z.writestr('META-INF/neoforge.mods.toml','modLoader="javafml"\nloaderVersion="[4,)"\nlicense="MIT"\n'+''.join(f'[[mods]]\nmodId="{i}"\nversion="{version}"\n' for i in ids))
        return p
    a=fixture('alpha-one.jar',['labalpha'],'1.0');b=fixture('alpha-two.jar',['labalpha'],'2.0')
    good=run([a,b],'unique-fixture-newest')
    c=fixture('beta.jar',['labbeta','labalpha'],'1.0')
    bad=run([a,c],'unique-fixture-overlap')
out={'directFirst':first,'nestedFirst':second,'newestFixture':good,'overlapFixture':bad,'scope':'actual UniqueModListBuilder on four candidate pairs, ordered input; not full discovery pipeline'}
(root/'unique-results.json').write_text(json.dumps(out,indent=2),encoding='utf8')
print(json.dumps(out,indent=2))
