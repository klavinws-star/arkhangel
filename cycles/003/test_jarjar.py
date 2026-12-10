import pathlib,zipfile,io,json,subprocess
root=pathlib.Path(__file__).parent
wrapper=root.parent.parent/'skill/scripts/loader-probe.cjs'
def pack(folder, name, ver, ran):
    folder.mkdir(exist_ok=True)
    b=io.BytesIO()
    with zipfile.ZipFile(b,'w') as z:z.writestr('marker.txt',ver)
    path='META-INF/jarjar/lib-'+ver+'.jar'
    meta={'jars':[{'identifier':{'group':'lab','artifact':'fixture'},'version':{'range':ran,'artifactVersion':ver},'path':path,'isObfuscated':False}]}
    with zipfile.ZipFile(folder/name,'w') as z:
        z.writestr('META-INF/jarjar/metadata.json',json.dumps(meta))
        z.writestr(path,b.getvalue())
def run(folder, name):
    r=subprocess.run(['node',str(wrapper),'select',str(folder)],capture_output=True,encoding='utf8')
    (root/(name+'.log')).write_text(r.stdout+'\n'+r.stderr,encoding='utf8')
    return r
good=root/'jarjar-fixtures-good'
pack(good,'a.jar','1.0','[1,3)')
pack(good,'b.jar','2.0','[2,3)')
g=run(good,'jarjar-fixture-good')
assert g.returncode==0,g.stderr
d=json.loads(g.stdout[g.stdout.index('{'):])
assert d['selected']==['b.jar!META-INF/jarjar/lib-2.0.jar'],d
bad=root/'jarjar-fixtures-conflict'
pack(bad,'a.jar','1.0','[1,2)')
pack(bad,'b.jar','2.0','[2,3)')
b=run(bad,'jarjar-fixture-conflict')
assert b.returncode!=0
assert 'JarJar resolution failed' in b.stderr,b.stderr
out={'status':'PASS','assertions':4,'compatible_selected':d['selected'],'conflict_exit':b.returncode,'scope':'actual JarJarSelector 0.4.1 on generated metadata fixtures'}
(root/'jarjar-fixture-results.json').write_text(json.dumps(out,indent=2),encoding='utf8')
print(json.dumps(out))
