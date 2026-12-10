import pathlib,zipfile,json,hashlib
root=pathlib.Path(__file__).parent
jar=pathlib.Path(r'D:\MinecraftColony_1211\TLauncher\game\versions\Kingdoms1211-V11-WorldQA\mods\YungsApi-1.21.1-NeoForge-5.1.9.jar')
out=[]
with zipfile.ZipFile(jar) as z:
    for n in z.namelist():
        if n.endswith('.json') and 'mixin' in n.lower():
            s=z.read(n).decode('utf8','replace')
            if 'IncreaseStructureWeightLimitMixinNeoForge' in s:out.append({'entry':n,'config':json.loads(s)})
    meta=z.read('META-INF/neoforge.mods.toml').decode('utf8')
r={'jar':jar.name,'sha256':hashlib.sha256(jar.read_bytes()).hexdigest(),'configs':out,'metadataMixinLines':[s for s in meta.splitlines() if 'mixin' in s.lower()],'scope':'declared mixin, actual bytecode changes intRange args to 1,5000; runtime application not verified'}
(root/'yung-weight-mixin.json').write_text(json.dumps(r,indent=2),encoding='utf8')
print(json.dumps(r,ensure_ascii=False)[:5000])
