import pathlib,json,collections,zipfile,hashlib
root=pathlib.Path(__file__).parent
base=pathlib.Path(r'D:\MinecraftColony_1211\TLauncher\game\versions\Kingdoms1211-V11-WorldQA')
rules=json.loads((root/'candidate-rules.json').read_text(encoding='utf8'))
quests=json.loads((root.parent/'006/quest-rows.json').read_text(encoding='utf8'))
eye_rows=json.loads((root.parent/'006/existing-qa-comparison.json').read_text(encoding='utf8'))['eyeSourceReport']['rows']
def rule(out,*groups):return {'out':out,'groups':[list(g) for g in groups]}
def close(rules,seeds):
    reached=set(seeds)
    while True:
        new=reached|{r['out'] for r in rules if all(any(v in reached for v in group) for group in r['groups'])}
        if new==reached:return reached
        reached=new
locks=json.loads((base/'config/reskillable/skill_locks.json').read_text(encoding='utf-8-sig'))['skillLocks']
gate_rules=[]
for item,requirements in locks.items():
    if isinstance(requirements,list) and all(isinstance(x,str) for x in requirements):gate_rules.append(rule('use:'+item,['item:'+item],*[['skill:'+r] for r in requirements]))
for q in quests:
    groups=[['quest:'+d] for d in q['deps']]
    for t in q['tasks']:
        if t['type']=='item':groups.append(['item:'+t['item']])
        elif t['type']=='advancement':groups.append(['advancement:'+t['advancement']])
        else:groups.append(['manual:'+t['id']])
    gate_rules.append(rule('quest:'+q['id'],*groups))
eye_config={}
for f in (base/'config/EndRemastered-NeoForge/Eyes').glob('*.json'):
    d=json.loads(f.read_text(encoding='utf-8-sig'));eye_config['endrem:'+d['id']]=d
global_config=json.loads((base/'config/EndRemastered-NeoForge/endrem.json').read_text(encoding='utf-8-sig'))
assert len(eye_config)==16
recipe_eyes={r['out']:r['groups'] for r in rules if r['out'] in ['item:endrem:exotic_eye','item:endrem:undead_eye','item:endrem:witch_eye']}
# Eyes from loot/events/trades require an explicit source capability; crafting requires real candidate ingredients.
eye_rules=[];sources=[];missing_recipe=[]
for x in eye_rows:
    i=x['eye_id'];d=x['dimensions'];dim=[['dimension:overworld']]
    if d=='Nether':dim=[['dimension:nether']]
    elif 'Nether' in d:dim.append(['dimension:nether'])
    if i in ('endrem:exotic_eye','endrem:undead_eye','endrem:witch_eye'):
        g=recipe_eyes.get('item:'+i)
        if g is None:missing_recipe.append(i);continue
        eye_rules.append(rule('item:'+i,*dim,*g))
    elif i=='endrem:cryptic_eye' and not global_config.get('IS_CRYPTIC_EYE_OBTAINABLE'):continue
    elif i=='endrem:evil_eye' and not global_config.get('IS_EVIL_EYE_OBTAINABLE'):continue
    else:
        source='source:'+i;sources.append(source);eye_rules.append(rule('item:'+i,*dim,[source]))
dims=['dimension:overworld','dimension:nether']
# Do not include raw eye recipes in closure bypassing dimension gates.
non_eye=[r for r in rules if r['out'] not in {'item:'+x['eye_id'] for x in eye_rows}]
craft_capabilities=sorted({x for groups in recipe_eyes.values() for g in groups for x in g})
combined=non_eye+gate_rules+eye_rules
strict=close(combined,dims)
conditional=close(combined,dims+sources+craft_capabilities)
no_nether=close(combined,['dimension:overworld']+sources+craft_capabilities)
def eyes(s):return sorted(x[5:] for x in s if x.startswith('item:endrem:') and x[5:] in eye_config)
assert not eyes(strict)
assert len(eyes(conditional))==16
assert len(eyes(no_nether))<16
assert 'use:x' not in close([rule('use:x',['item:x'],['skill:mining:3'])],['item:x'])
assert 'use:x' in close([rule('use:x',['item:x'],['skill:mining:3'])],['item:x','skill:mining:3'])
out={'scope':'candidate rules plus real quest/skill gates, actual eye config and documented source capabilities. Craft inputs assumed in conditional scenario; source capabilities not independently proven. Boolean only, no quantities/XP probabilities/registry availability','rules':len(combined),'questRules':len(quests),'useGateRules':len(gate_rules)-len(quests),'eyeConfigCount':len(eye_config),'eyeCraftRules':recipe_eyes,'missingCraftRules':missing_recipe,'conditionalEyeIds':eyes(conditional),'overworldOnlyConditionalIds':eyes(no_nether),'strictEyeIds':eyes(strict),'sourceCapabilities':sources,'assumedCraftCapabilities':craft_capabilities,'questReachableStrict':sum(x.startswith('quest:') for x in strict),'questReachableConditional':sum(x.startswith('quest:') for x in conditional),'assertions':6}
(root/'progression-gates.json').write_text(json.dumps(out,indent=2,ensure_ascii=False),encoding='utf8')
(root/'progression-combined-rules.json').write_text(json.dumps(combined,ensure_ascii=False),encoding='utf8')
print(json.dumps({k:v for k,v in out.items() if k not in ('eyeCraftRules','conditionalEyeIds','overworldOnlyConditionalIds','sourceCapabilities','assumedCraftCapabilities')},indent=2))
