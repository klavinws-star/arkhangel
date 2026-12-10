import pathlib,zipfile,json,re
root=pathlib.Path(__file__).parent
mods=pathlib.Path(r'D:\MinecraftColony_1211\TLauncher\game\versions\Kingdoms1211-V11-WorldQA\mods')
rows=[]
for f in sorted(mods.glob('*.jar')):
    if not ('yung' in f.name.lower()):continue
    with zipfile.ZipFile(f) as z:
        for n in z.namelist():
            if n.endswith('.class') and ('mixin' in n.lower() or 'pool' in n.lower()):
                b=z.read(n)
                if b'StructureTemplatePool' in b or b'intRange' in b or b'150' in b and b'weight' in b:
                    rows.append({'jar':f.name,'class':n[:-6].replace('/','.'),'matches':[s.decode() for s in [b'StructureTemplatePool',b'intRange',b'weight'] if s in b]})
(root/'mixin-candidates.json').write_text(json.dumps(rows,indent=2),encoding='utf8')
print(json.dumps(rows,indent=2))
