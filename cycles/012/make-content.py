import pathlib,json,zipfile,hashlib
r=pathlib.Path(__file__).parent
rows=json.loads((r/'pack-artifacts.json').read_text(encoding='utf8'))
van=pathlib.Path(r'D:\MinecraftColony_1211\TLauncher\game\versions\1.21.1\1.21.1.jar')
designs={
'harbor':{'mc':'1.21.1','format':48,'folder':'advancement','name':'Harbor: Coastal Living','promise':'A quiet home that grows through cooking, furnishing and travel. No forced linear grind.','nodes':[
('root',None,'minecraft:crafting_table',['minecraft:crafting_table'],'Пристань','Сделай верстак. Начни с маленького дома, а не с огромной базы.'),
('hearth','root','minecraft:campfire',['minecraft:campfire'],'Тёплый очаг','Подготовь костёр для первой стоянки.'),
('meal','hearth','farmersdelight:vegetable_soup',['farmersdelight:vegetable_soup'],'Домашний обед','Приготовь или найди овощной суп. Обустрой кухню.'),
('home','root','handcrafted:oak_table',['handcrafted:oak_table','handcrafted:oak_chair'],'Место для гостя','Собери дубовый стол и стул; оформи уголок для отдыха.'),
('journey','root','minecraft:compass',['minecraft:compass'],'За горизонт','Подготовь компас перед путешествием.'),
('connection','journey','waystones:waystone',['waystones:waystone'],'Дорога домой','Получи путевой камень. Это необязательная долгосрочная цель.')],
'playtest':['first 15 min: choose one branch without menu overload','first hour: make meal or furnish room, no required teleportation','late: connect exploration and home through waystones; record resource friction']},
'workshop':{'mc':'1.20.1','format':15,'folder':'advancements','name':'Workshop: Mechanical Workshop','promise':'Learn mechanical processes by building useful machines, not by reading a giant questbook.','nodes':[
('root',None,'minecraft:crafting_table',['minecraft:crafting_table'],'Мастерская','Подготовь верстак и выдели место под первое производство.'),
('power','root','create:water_wheel',['create:water_wheel'],'Сила воды','Получи водяное колесо. Установку и вращение проверь самостоятельно.'),
('press','power','create:mechanical_press',['create:mechanical_press'],'Первый станок','Получи механический пресс; попробуй обработать металл.'),
('transport','root','create:belt_connector',['create:belt_connector'],'Поток материалов','Подготовь ремни. Это независимая транспортная ветка.'),
('precision','press','create:precision_mechanism',['create:precision_mechanism'],'Точная сборка','Получи механизм точной сборки; сравни ручное и автоматическое производство.'),
('crafting','precision','create:mechanical_crafter',['create:mechanical_crafter'],'Сложный заказ','Получи механический сборщик; следующий эксперимент — автоматический заказ.')],
'playtest':['first 30 min: find required basic resources and plan wheel','first 2h: produce first useful part with press, observe downtime','later: precision assembly and belt routing; measure waiting vs meaningful choices']}
}
def writezip(p,files):
 with zipfile.ZipFile(p,'w',zipfile.ZIP_DEFLATED) as z:
  for name,data in sorted(files.items()):z.writestr(name,json.dumps(data,ensure_ascii=False,indent=2).encode())
def candidate_assets(name):
 ids=set()
 for x in rows:
  if x['pack']!=name:continue
  with zipfile.ZipFile(x['path']) as z:
   for n in z.namelist():
    a=n.split('/')
    if len(a)>4 and a[0]=='assets' and a[2:4]==['models','item'] and n.endswith('.json'):
     ids.add(a[1]+':'+('/'.join(a[4:])[:-5]))
 with zipfile.ZipFile(van) as z:
  for n in z.namelist():
   if n.startswith('assets/minecraft/models/item/') and n.endswith('.json'):ids.add('minecraft:'+n[len('assets/minecraft/models/item/'):-5])
 return ids
out=[]
for name,d in designs.items():
 base=r/'experiments'/name;content=base/'lab-content';content.mkdir(exist_ok=True)
 assets=candidate_assets(name);files={'pack.mcmeta':{'pack':{'pack_format':d['format'],'description':d['name']+' optional milestone datapack'}}};seen=set();refs=[]
 for key,parent,icon,items,title,desc in d['nodes']:
  assert key not in seen and (parent is None or parent in seen)
  assert all(x in assets for x in [icon,*items]),(name,key,[x for x in [icon,*items] if x not in assets])
  criteria={}
  for i,item in enumerate(items):criteria['item_'+str(i)]={'trigger':'minecraft:inventory_changed','conditions':{'items':[{'items':item if name=='harbor' else [item]}]}}
  display={'icon':{('id' if name=='harbor' else 'item'):icon},'title':{'text':title},'description':{'text':desc},'announce_to_chat':False,'show_toast':parent is not None}
  if parent is None:display['background']='minecraft:textures/gui/advancements/backgrounds/stone.png' if name=='harbor' else 'minecraft:textures/gui/advancements/backgrounds/stone.png'
  doc={'criteria':criteria,'requirements':[[x] for x in criteria],'display':display}
  if parent:doc['parent']=name+':'+parent
  files['data/'+name+'/'+d['folder']+'/'+key+'.json']=doc;seen.add(key);refs.extend(items)
 f=content/(name+'-milestones.zip');writezip(f,files)
 with zipfile.ZipFile(f) as z:assert z.testzip() is None and len(z.namelist())==7
 (content/'README_RU.txt').write_text('Экспериментальный прототип, НЕ прошёл запуск Minecraft.\n'+d['name']+'\nНеобязательный датапак: при создании нового мира добавьте '+f.name+' через меню наборов данных. Он не подключается автоматически.\nЦели отслеживают получение предметов, а не фактическую постройку/запуск механизмов.\nНе устанавливайте в рабочий мир.\n',encoding='utf8')
 (content/'DESIGN.json').write_text(json.dumps(d,ensure_ascii=False,indent=2),encoding='utf8')
 cfg=base/'pakku.json';v=json.loads(cfg.read_text(encoding='utf8'));v['description']=d['promise'];v['overrides']=list(dict.fromkeys(v.get('overrides',[])+['lab-content']));cfg.write_text(json.dumps(v,ensure_ascii=False,indent=4),encoding='utf8')
 out.append({'name':name,'advancements':len(d['nodes']),'verifiedModelCandidates':sorted(set(refs)),'datapackSHA256':hashlib.sha256(f.read_bytes()).hexdigest(),'scope':'asset-backed IDs and static JSON validation; not effective item registry or advancement codec/runtime. Vanilla common item candidate from local 1.21.1, Workshop version-specific format chosen separately.'})
(r/'content-results.json').write_text(json.dumps(out,indent=2),encoding='utf8')
print(json.dumps(out))
