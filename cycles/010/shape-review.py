import pathlib,json,zipfile,hashlib,collections
root=pathlib.Path(__file__).parent
base=pathlib.Path(r'D:\MinecraftColony_1211\TLauncher\game\versions\Kingdoms1211-V11-WorldQA')
qa=pathlib.Path(r'D:\MinecraftColony_1211\development\Kingdoms-Git\v11\rc5_qa_20261209_234358\progression_qa')
rows=json.loads((root/'box-input.json').read_text(encoding='utf8'));res=json.loads((root/'shape-results.json').read_text(encoding='utf8'))['rows']
over=[{**rows[x['id']],**x} for x in res if x['occupiedOverlap']]
assert len(over)==10 and all(x['rejects'] for x in over)
assert len({x['pool'] for x in over})==1
pool=over[0]['pool'];jar=base/'mods/dungeons-and-taverns-v4.4.4.jar'
with zipfile.ZipFile(jar) as z:
    raw=z.read(pool);d=json.loads(raw)
    elements=[]
    for e in d['elements']:
        v=e['element'];loc=v.get('location')
        if not isinstance(loc,str):continue
        if loc.split(':')[-1] in {x[k].split('/structure/')[1][:-4] for x in over for k in ('parent','child')}:
            elements.append({'location':loc,'projection':v.get('projection'),'processors':v.get('processors'),'type':v.get('element_type'),'weight':e['weight']})
    assert elements
    proc={}
    for e in elements:
        name=e['processors']
        if not isinstance(name,str):continue
        ns,key=(name.split(':',1) if ':' in name else ('minecraft',name))
        n=f'data/{ns}/worldgen/processor_list/{key}.json'
        if n in z.namelist():
            b=z.read(n);proc[name]={'source':jar.name,'sha256':hashlib.sha256(b).hexdigest(),'definition':json.loads(b)}
        else:proc[name]={'status':'not in this jar; unresolved here'}
road=qa/'colony_road_report_05.json';rd=json.loads(road.read_bytes())
assert rd['status']=='STATIC_COMPATIBLE_ROAD_REPAIR_NOT_INSTALLED'
out={'assertions':4,'tenCases':over,'poolSHA256':hashlib.sha256(raw).hexdigest(),'elements':elements,'processorDefinitions':proc,'developerRoadReport':{'sha256':hashlib.sha256(road.read_bytes()).hexdigest(),'status':rd['status'],'from':rd['from'],'to':rd['to'],'templatesParsed':rd['templatesParsed'],'compatibleTargetTemplates':rd['compatibleTargetTemplates'],'changed':len(rd['changed']),'limitations':rd['limitations']},'scope':'raw pool projection and processor references, native shape checks use static offsets; actual terrain projection or processor execution not performed. Different namespace/road set than MineColonies candidate.'}
(root/'shape-review.json').write_text(json.dumps(out,indent=2),encoding='utf8')
print(json.dumps({k:v for k,v in out.items() if k not in ('tenCases','processorDefinitions')}))
