import pathlib,json,zipfile,shutil,hashlib
r=pathlib.Path(__file__).parent
rows=json.loads((r/'../012/pack-artifacts.json').read_text(encoding='utf8'))
def readmod(pack,slug,n):
 a=next(x for x in rows if x['pack']==pack and x['slug']==slug)
 with zipfile.ZipFile(a['path']) as z:return json.loads(z.read(n))
out=[]
for name,folder in [('harbor','advancement'),('workshop','advancements')]:
 old=r/'../012/experiments'/name; d=r/'experiments'/name;d.mkdir(exist_ok=False)
 for f in ['pakku.json','pakku-lock.json']:shutil.copyfile(old/f,d/f)
 content=d/'lab-content';shutil.copytree(old/'lab-content',content)
 f=content/(name+'-milestones.zip')
 with zipfile.ZipFile(f) as z:files={n:json.loads(z.read(n)) for n in z.namelist()}
 prefix='data/'+name+'/'+folder+'/'
 if name=='harbor':
  recipe=readmod(name,'farmers-delight-refabricated','data/farmersdelight/recipe/cooking/fish_stew.json');assert recipe['result']['id']=='farmersdelight:fish_stew'
  meal=files[prefix+'meal.json'];meal['criteria']['fish_stew']={'trigger':'minecraft:inventory_changed','conditions':{'items':[{'items':'farmersdelight:fish_stew'}]}};meal['requirements']=[list(meal['criteria'])];meal['display']['description']={'text':'Приготовь или найди овощной суп либо рыбное рагу. Выбирай по местным ресурсам.'}
  files[prefix+'rest.json']={'parent':'harbor:hearth','criteria':{'rest':{'trigger':'minecraft:slept_in_bed'}},'requirements':[['rest']],'display':{'icon':{'id':'minecraft:red_bed'},'title':{'text':'Первая тихая ночь'},'description':{'text':'Переночуй в кровати. Это фиксирует реальный сон, а не наличие кровати.'},'announce_to_chat':False,'show_toast':True}}
  changes=['alternative meal based on actual fish stew recipe','native sleep criterion from vanilla 1.21.1']
 else:
  for key,source in [('power','water_wheel'),('press','mechanical_press')]:
   upstream=readmod(name,'create-fabric','data/create/advancements/'+source+'.json')
   assert all(x['trigger'].startswith('create:') for x in upstream['criteria'].values())
   a=files[prefix+key+'.json'];a['criteria']=upstream['criteria'];a['requirements']=upstream['requirements'];a['display']['description']={'text':'Выполни штатное достижение Create для '+('водяного колеса.' if key=='power' else 'механического пресса.')+' Точное поведение события требует проверки в игре.'}
  files[prefix+'plate.json']={'parent':'workshop:press','criteria':{'sheet':{'trigger':'minecraft:inventory_changed','conditions':{'items':[{'items':['create:iron_sheet']}]}}},'requirements':[['sheet']],'display':{'icon':{'item':'create:iron_sheet'},'title':{'text':'Первый полезный полуфабрикат'},'description':{'text':'Получи железный лист. Проверь производство на своём прессе; цель фиксирует наличие листа.'},'announce_to_chat':False,'show_toast':True}}
  changes=['reuse actual Create advancement trigger IDs and empty conditions; original texts','iron sheet outcome goal']
 # Explicit criterion closure, not actual codec/engine.
 for n,a in files.items():
  if not n.endswith('.json'):continue
  assert all(k in a['criteria'] for group in a['requirements'] for k in group)
  if a.get('parent'):assert prefix+a['parent'].split(':')[1]+'.json' in files
 with zipfile.ZipFile(f,'w',zipfile.ZIP_DEFLATED) as z:
  for n,a in sorted(files.items()):z.writestr(n,json.dumps(a,ensure_ascii=False,indent=2))
 with zipfile.ZipFile(f) as z:assert z.testzip() is None
 cfg=d/'pakku.json';v=json.loads(cfg.read_text(encoding='utf8'));v['version']='0.2.0';cfg.write_text(json.dumps(v,ensure_ascii=False,indent=2),encoding='utf8')
 (content/'README_RU.txt').write_text('Кандидат 0.2.0. Добавьте датапак при создании нового мира. Не проверено в запущенной игре. Цели разделяют факт получения предмета и штатное игровое событие.\n',encoding='utf8')
 assert (d/'pakku-lock.json').read_bytes()==(old/'pakku-lock.json').read_bytes()
 out.append({'pack':name,'version':'0.2.0','changes':changes,'advancements':len(files)-1,'datapackSHA256':hashlib.sha256(f.read_bytes()).hexdigest(),'lockIdentical':True,'scope':'static upgrade; actual advancement triggers from source, not runtime verified'})
(r/'vertical-upgrades.json').write_text(json.dumps(out,indent=2),encoding='utf8');print(json.dumps(out))
