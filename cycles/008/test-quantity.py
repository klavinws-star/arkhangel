import pathlib,sys,json,zipfile,collections,csv,hashlib,importlib.util
root=pathlib.Path(__file__).parent
s=importlib.util.spec_from_file_location('qp',root.parent.parent/'skill/scripts/quantity-planner.py');m=importlib.util.module_from_spec(s);s.loader.exec_module(m)
assert m.consume([['a','b'],['a']],{'a':1,'b':1})=={}
assert m.consume([['a'],['a']],{'a':1}) is None
assert m.consume([['a'],['a']],{'a':2,'b':1})=={'b':1}
assert m.apply({'groups':[['a']],'out':'b','requires':['skill:mining:3']},{'a':1},[]) is None
assert m.apply({'groups':[['a']],'out':'b','requires':['skill:mining:3']},{'a':1},['skill:mining:3'])=={'b':1}
assert m.apply({'groups':[['emerald']]*2+[['foot']],'out':'eye','requires':['trade:cleric5']},{'emerald':2,'foot':1},['trade:cleric5'])=={'eye':1}
assert m.attempts(.3,.95)==9
assert m.attempts(1,.95)==1
base=pathlib.Path(r'D:\MinecraftColony_1211\TLauncher\game\versions\Kingdoms1211-V11-WorldQA')
jar=base/'mods/endrem-neoforge-1.21.1-6.3.0.jar';van=base.parent/'1.21.1/1.21.1.jar'
recipes={}
for f,ns,names in [(jar,'endrem',['exotic_eye','undead_eye','witch_eye']),(van,'minecraft',['conduit','ender_eye'])]:
    with zipfile.ZipFile(f) as z:
        for name in names:
            n='data/'+ns+'/recipe/'+name+'.json';d=json.loads(z.read(n));groups=m.inputs(d);recipes[ns+':'+name]={'out':ns+':'+name,'groups':groups,'count':d.get('result',{}).get('count',1),'requires':['station:crafting'],'source':f.name+'!'+n,'sha256':hashlib.sha256(z.read(n)).hexdigest()}
ex=recipes['endrem:exotic_eye'];cnt=collections.Counter(g[0] for g in ex['groups']);assert cnt['minecraft:conduit']==2 and cnt['minecraft:glow_ink_sac']==2
assert m.apply(ex,{**cnt,'minecraft:conduit':1},['station:crafting']) is None
assert m.apply(ex,dict(cnt),['station:crafting'])=={'endrem:exotic_eye':1}
con=collections.Counter(g[0] for g in recipes['minecraft:conduit']['groups']);assert con['minecraft:nautilus_shell']==8 and con['minecraft:heart_of_the_sea']==1
eye=collections.Counter(g[0] for g in recipes['minecraft:ender_eye']['groups'])
expanded=cnt.copy();del expanded['minecraft:conduit'];del expanded['minecraft:ender_eye']
for i,n in con.items():expanded[i]+=2*n
for i,n in eye.items():expanded[i]+=n
assert expanded['minecraft:nautilus_shell']==16 and expanded['minecraft:heart_of_the_sea']==2
qa=json.loads((root.parent/'006/existing-qa-comparison.json').read_text(encoding='utf8'))['eyeSourceReport']['rows']
probs=[]
for row in qa:
    raw=row['primary_probability_per_eligible_attempt']
    if raw:
        p=float(raw);probs.append({'eye':row['eye_id'],'p':p,'n95':m.attempts(p,.95),'n99':m.attempts(p,.99),'source':row['source'],'assumption':'independent eligible attempts; conditional on source actually available'})
assert len(probs)==15
out={'status':'PASS','assertions':14,'recipes':recipes,'exoticDirectIngredients':dict(cnt),'exoticExpandedVanillaIngredients':dict(expanded),'probabilities':probs,'scope':'raw installed recipe definitions, explicit source gates, conditional probabilities from prior developer evidence; not effective server recipes or verified acquisition'}
(root/'quantity-results.json').write_text(json.dumps(out,indent=2),encoding='utf8');print(json.dumps({'assertions':14,'expandedExotic':dict(expanded),'conditionalProbabilityRows':len(probs)}))
