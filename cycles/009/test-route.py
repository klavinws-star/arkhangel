import pathlib,json,importlib.util,zipfile,hashlib
root=pathlib.Path(__file__).parent
def load(n):
    s=importlib.util.spec_from_file_location(n,root.parent.parent/'skill/scripts'/f'{n}.py');m=importlib.util.module_from_spec(s);s.loader.exec_module(m);return m
m=load('route-planner');qty=load('quantity-planner')
rule=lambda out,groups,count=1,requires=():{'out':out,'groups':groups,'count':count,'requires':list(requires)}
assert m.route([rule('a',[['x']]),rule('b',[['a']])],{'x':1},{'b':1})['status']=='reachable'
assert m.route([rule('a',[['x']]),rule('b',[['a'],['a']])],{'x':1},{'b':1})['status']=='unreachable_in_model'
assert m.route([rule('a',[['x']],2),rule('b',[['a'],['a']])],{'x':1},{'b':1})['final']=={'b':1}
assert m.route([rule('a',[['x','y']]),rule('b',[['a'],['x']])],{'x':1,'y':1},{'b':1})['status']=='reachable'
assert m.route([rule('a',[['b']]),rule('b',[['a']])],{}, {'a':1})['status']=='unreachable_in_model'
assert m.route([rule('a',[['x']],requires=['skill:3'])],{'x':1},{'a':1})['status']=='unreachable_in_model'
assert m.route([rule('a',[['x']],requires=['skill:3'])],{'x':1},{'a':1},['skill:3'])['status']=='reachable'
assert m.route([rule('a',[['x']])],{'x':1},{'a':1},max_states=1)['status']=='unknown'
qa=json.loads((root.parent/'008/quantity-results.json').read_text(encoding='utf8'));recipes=qa['recipes']
rs=[{**v,'id':k} for k,v in recipes.items() if k in ('minecraft:conduit','minecraft:ender_eye','endrem:exotic_eye')]
start=qa['exoticExpandedVanillaIngredients'];g=['station:crafting']
r=m.route(rs,start,{'endrem:exotic_eye':1},g);assert r['status']=='reachable' and len(r['steps'])==4
bad={**start,'minecraft:nautilus_shell':15};assert m.route(rs,bad,{'endrem:exotic_eye':1},g)['status']=='unreachable_in_model'
# independent real vanilla recipes only, separate from Kingdoms modpack
jar=pathlib.Path(r'D:\MinecraftColony_1211\TLauncher\game\versions\1.21.1\1.21.1.jar')
van=[]
with zipfile.ZipFile(jar) as z:
    for name in ['oak_planks','stick','crafting_table','wooden_pickaxe']:
        raw=z.read('data/minecraft/recipe/'+name+'.json');d=json.loads(raw)
        groups=qty.inputs(d,{'minecraft:planks':['minecraft:oak_planks'],'minecraft:oak_logs':['minecraft:oak_log']})
        result=d['result'];van.append({'out':result['id'],'groups':groups,'count':result.get('count',1),'requires':[],'id':name,'sha256':hashlib.sha256(raw).hexdigest()})
v=m.route(van,{'minecraft:oak_log':3},{'minecraft:wooden_pickaxe':1,'minecraft:crafting_table':1})
assert v['status']=='reachable'
assert v['final']['minecraft:wooden_pickaxe']==1 and v['final']['minecraft:crafting_table']==1
out={'assertions':12,'status':'PASS','exotic':r,'vanilla':v,'vanillaRecipeSources':van,'scope':'bounded candidate inventory search, explicit stock and gates; vanilla tag sample explicitly restricted to oak, crafting station capability assumed; no effective registry or real acquisition'}
(root/'route-results.json').write_text(json.dumps(out,indent=2),encoding='utf8');print(json.dumps({'assertions':12,'exoticSteps':len(r['steps']),'vanillaSteps':len(v['steps']),'visited':v['visited']}))
