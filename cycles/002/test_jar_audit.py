import json, pathlib, zipfile, io, subprocess, collections
root=pathlib.Path(__file__).resolve().parent
fixtures=root/'fixtures'
fixtures.mkdir(exist_ok=True)
def metadata(mod,version,deps=()):
    s=f'modLoader="javafml"\nloaderVersion="[4,)"\nlicense="MIT"\n[[mods]]\nmodId="{mod}"\nversion="{version}"\n'
    for target,typ,ran,side in deps:
        s+=f'[[dependencies.{mod}]]\nmodId="{target}"\ntype="{typ}"\nversionRange="{ran}"\nside="{side}"\n'
    return s
def jar(path,meta,manifest=None,extra=None):
    with zipfile.ZipFile(path,'w') as z:
        z.writestr('META-INF/neoforge.mods.toml',meta)
        if manifest: z.writestr('META-INF/MANIFEST.MF',manifest)
        for k,v in (extra or {}).items(): z.writestr(k,v)
jar(fixtures/'alpha.jar',metadata('alpha','1.0',[
 ('beta','required','[2,3)','BOTH'),('beta','required','[3,4)','BOTH'),
 ('missing','required','[1,)','BOTH'),('absent_optional','optional','[1,)','BOTH'),
 ('server_only','required','[1,)','SERVER'),('beta','incompatible','[2.0]','BOTH'),
 ('beta','discouraged','[2,3)','BOTH'),('nestedmod','required','[1,)','BOTH'),
 ('beta','required','2.0','BOTH'),('beta','required','[bogus','BOTH'),
 ('beta','required','*','BOTH'),('minecraft','required','[1.21.1]','BOTH'),('neoforge','required','[21.1,22)','BOTH')]))
jar(fixtures/'beta.jar',metadata('beta','${file.jarVersion}'),'Manifest-Version: 1.0\nImplementation-Version: 2.0\n\n')
b=io.BytesIO()
jar(b,metadata('nestedmod','1.2'))
jar(fixtures/'parent.jar',metadata('parent','1'),extra={'META-INF/jarjar/metadata.json':json.dumps({'jars':[{'path':'META-INF/jarjar/nested.jar'}]}),'META-INF/jarjar/nested.jar':b.getvalue()})
jar(fixtures/'bad.jar','[[mods]\n')
wrapper=root.parent.parent/'skill'/'scripts'/'jar-audit.cjs'
def run(side):
    raw=subprocess.check_output(['node',str(wrapper),str(fixtures),'1.21.1','21.1.266',side],encoding='utf-8')
    (root/f'fixture-{side.lower()}.json').write_text(raw,encoding='utf-8')
    return json.loads(raw)
a=run('CLIENT'); f=a['findings']; counts=collections.Counter(x['code'] for x in f)
assert len(a['inventory'])==4
assert any(m['id']=='beta' and m['version']=='2.0' for m in a['mods'])
assert any(m['id']=='nestedmod' and m['nested'] for m in a['mods'])
assert counts=={'version_outside_range':1,'required_not_in_inventory':1,'declared_incompatible':1,'declared_discouraged':1,'nested_provider':1,'unresolved_version':1,'invalid_range':1,'unreadable_jar':1},counts
assert not any(x['target']=='server_only' for x in f)
assert not any(x['target']=='absent_optional' for x in f)
assert not any(x['target']=='minecraft' or x['target']=='neoforge' for x in f)
assert not any(x['range']=='*' for x in f)
assert any(x['target']=='missing' for x in f)
s=run('SERVER')
assert any(x['target']=='server_only' and x['code']=='required_not_in_inventory' for x in s['findings'])
out={'status':'PASS','assertions':10,'client_findings':dict(counts),'scope':'synthetic metadata JARs, no executable code or game'}
(root/'jar-selftest.json').write_text(json.dumps(out,indent=2),encoding='utf-8')
print(json.dumps(out))
