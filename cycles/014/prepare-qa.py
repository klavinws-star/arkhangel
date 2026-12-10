from pathlib import Path
import json,zipfile,hashlib,shutil
r=Path(__file__).parent
pin=json.loads((r/'packtest-pin.json').read_text(encoding='utf-8'))
with zipfile.ZipFile(pin['path']) as z:
 m=json.loads(z.read('fabric.mod.json')); print('PACKTEST',m['id'],m['version'],m.get('depends'))
q=r/'packtest-staging';q.mkdir(exist_ok=True)
(q/'pack.mcmeta').write_text(json.dumps({'pack':{'pack_format':48,'description':'Isolated positive and negative PackTest fixtures'}}))
# Separate positive/negative data packs; no intentional failing test distributed with product.
for name,body in [('positive','setblock ~ ~ ~ minecraft:stone\nassert block ~ ~ ~ minecraft:stone\n'),('negative','setblock ~ ~ ~ minecraft:stone\nassert block ~ ~ ~ minecraft:gold_block\n')]:
 d=q/name;d.mkdir(exist_ok=True);shutil.copyfile(q/'pack.mcmeta',d/'pack.mcmeta')
 f=d/'data/mastery/test'/f'{name}.mcfunction';f.parent.mkdir(parents=True,exist_ok=True);f.write_text(body,encoding='utf-8')
(q/'README.md').write_text('Draft commands for PackTest 1.8 on Minecraft 1.21.1; must verify against exact version documentation before executing. Run positive and negative fixtures separately, on new disposable worlds, with accepted operator EULA. Expect success for positive and failure for negative. Neither has been executed. Do not copy negative fixture into release packs.\n',encoding='utf-8')
# Real recipe evidence: retain concise derived ingredient/output summaries, not upstream assets.
a=json.loads((r/'../013/pack-artifacts.json').read_text(encoding='utf-8'))
spec={'harbor':('farmers-delight-refabricated',['data/farmersdelight/recipe/cooking_pot.json','data/farmersdelight/recipe/cooking/fish_stew.json','data/farmersdelight/recipe/cooking/vegetable_soup.json']), 'workshop':('create-fabric',['data/create/recipes/crafting/kinetics/water_wheel.json','data/create/recipes/crafting/kinetics/mechanical_press.json','data/create/recipes/pressing/iron_ingot.json','data/create/recipes/crafting/kinetics/belt_connector.json'])}
out={}
for pack,(slug,names) in spec.items():
 x=next(x for x in a if x['pack']==pack and x['slug']==slug)
 with zipfile.ZipFile(x['path']) as z:
  out[pack]=[]
  for n in names:
   b=z.read(n);j=json.loads(b);out[pack].append({'path':n,'sha256':hashlib.sha256(b).hexdigest(),'type':j.get('type'),'ingredients':j.get('ingredients',j.get('key')),'pattern':j.get('pattern'),'result':j.get('result',j.get('results'))})
(r/'recipe-evidence.json').write_text(json.dumps(out,indent=2),encoding='utf-8')
print(json.dumps(out,ensure_ascii=False))
