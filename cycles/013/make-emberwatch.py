import pathlib,json,zipfile,hashlib,struct,zlib,math
r=pathlib.Path(__file__).parent
base=r/'experiments/emberwatch'
content=base/'lab-content'; content.mkdir(exist_ok=True)
registry=json.loads((r/'mcmeta-registry.json').read_text(encoding='utf8'))
vanilla={x if ':' in x else 'minecraft:'+x for x in registry['item']}
rows=json.loads((r/'rpg-artifacts.json').read_text(encoding='utf8'))
assert len(rows)==14 and all(x['status']=='verified' for x in rows)
ids=set(vanilla)
for row in rows:
 with zipfile.ZipFile(row['path']) as z:
  for n in z.namelist():
   a=n.split('/')
   if len(a)>4 and a[0]=='assets' and a[2:4]==['models','item'] and n.endswith('.json'):
    ids.add(a[1]+':'+('/'.join(a[4:])[:-5]))
def j(d):return json.dumps(d,ensure_ascii=False,indent=2).encode()
def pack(p,files):
 with zipfile.ZipFile(p,'w',zipfile.ZIP_DEFLATED) as z:
  for n,b in sorted(files.items()):z.writestr(n,b if isinstance(b,bytes) else j(b))
 with zipfile.ZipFile(p) as z:assert z.testzip() is None
 return hashlib.sha256(p.read_bytes()).hexdigest()
palette={'shadow':(42,36,39,255),'edge':(88,56,41,255),'bronze':(162,100,51,255),'gold':(222,167,84,255),'light':(250,220,143,255),'ember':(181,54,30,255),'red':(237,103,42,255),'glow':(255,187,78,255),'dark':(61,24,27,255),'ink':(30,27,35,255)}
# A hand-authored 32x32 texture atlas: face inset, edge bands and brass cap.
# Pixel positions fixed to readable forms, not random noise.
pixels=[[palette['shadow'] for x in range(32)] for y in range(32)]
for y in range(16):
 for x in range(16):
  v='shadow' if min(x,y,15-x,15-y)==0 else 'edge' if min(x,y,15-x,15-y)==1 else 'bronze' if min(x,y,15-x,15-y)<=3 else 'dark'
  if min(x,y,15-x,15-y)==2:v='gold' if x+y<16 else 'bronze'
  if 4<=x<=11 and 4<=y<=11:
   dx=x-7.5;dy=y-7.5
   if abs(dx)+abs(dy)<=4.5:v='ember'
   if abs(dx)+abs(dy)<=2.5:v='red'
   if abs(dx)+abs(dy)<=1.5:v='glow'
   if x==7 and y in (4,5,6):v='light'
  if (x,y) in ((3,3),(12,3),(3,12),(12,12)):v='light'
  pixels[y][x]=palette[v]
for y in range(16):
 for x in range(16,32):
  k=y%8
  pixels[y][x]=palette['shadow' if k in (0,7) else 'edge' if k in (1,6) else 'gold' if k==2 else 'bronze']
for y in range(16,32):
 for x in range(32):
  k=(x%8,y%8)
  pixels[y][x]=palette['light' if k==(1,1) else 'gold' if min(k)>=1 and max(k)<=5 else 'edge']
def chunk(t,b):return struct.pack('>I',len(b))+t+b+struct.pack('>I',zlib.crc32(t+b)&0xffffffff)
raw=b''.join(b'\x00'+bytes(v for px in row for v in px) for row in pixels)
png=b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',32,32,8,6,0,0,0))+chunk(b'IDAT',zlib.compress(raw,9))+chunk(b'IEND',b'')
# Cuboid with engraved face and metallic edge. Model units and UV in Java 0..16 coordinates.
faces={k:{'uv':uv,'texture':'#seal'} for k,uv in [('north',[0,0,8,8]),('south',[0,0,8,8]),('east',[8,0,16,4]),('west',[8,0,16,4]),('up',[8,0,16,4]),('down',[8,0,16,4])]}
model={'credit':'ARKHANGEL Mastery Lab original field seal','textures':{'seal':'emberwatch:item/field_seal','particle':'emberwatch:item/field_seal'},'elements':[{'from':[3,3,7],'to':[13,13,9],'faces':faces},{'from':[6.5,13,7.25],'to':[9.5,15,8.75],'faces':{k:{'uv':[0,8,4,12],'texture':'#seal'} for k in faces}}],'display':{'gui':{'rotation':[15,25,0],'scale':[0.9,0.9,0.9]},'ground':{'translation':[0,2,0],'scale':[0.5,0.5,0.5]},'firstperson_righthand':{'rotation':[0,-20,0],'translation':[0,0,0],'scale':[0.65,0.65,0.65]}}}
resource={'pack.mcmeta':{'pack':{'pack_format':34,'description':'Emberwatch | Brass & Ember'}},'assets/emberwatch/textures/item/field_seal.png':png,'assets/emberwatch/models/item/field_seal.json':model,'assets/minecraft/models/item/paper.json':{'parent':'minecraft:item/generated','textures':{'layer0':'minecraft:item/paper'},'overrides':[{'predicate':{'custom_model_data':13013},'model':'emberwatch:item/field_seal'}]},'assets/emberwatch/lang/en_us.json':{'item.emberwatch.field_seal':'Emberwatch Field Seal'},'assets/emberwatch/lang/ru_ru.json':{'item.emberwatch.field_seal':'Печать Дозора'}}
# Branches: craft field seal, choose a magical tradition, prepare a rune altar.
nodes=[
('root',None,'minecraft:crafting_table',['minecraft:crafting_table'],'Дозор на границе','Подготовь верстак и небольшое убежище.'),
('seal','root','minecraft:paper',['minecraft:paper'],'Печать Дозора','Создай печать из бумаги, меди и аметиста. Это знак исследователя, не усиление урона.'),
('novice','root','wizards:wand_novice',['wizards:wand_novice'],'Первое заклинание','Получи жезл новичка. Проверь заклинания и расход рун самостоятельно.'),
('altar','root','runes:crafting_altar',['runes:crafting_altar'],'Мастерская рун','Получи алтарь. Организуй устойчивый источник рун.'),
('fire','novice','runes:fire_stone',['wizards:wand_novice','runes:fire_stone'],'Тропа огня','Подготовь огненную руну. Выбор школы необязателен.'),
('frost','novice','runes:frost_stone',['wizards:wand_novice','runes:frost_stone'],'Тропа инея','Подготовь ледяную руну.'),
('arcane','novice','runes:arcane_stone',['wizards:wand_novice','runes:arcane_stone'],'Тропа эфира','Подготовь магическую руну.'),
('return','seal','minecraft:amethyst_shard',['minecraft:paper','minecraft:amethyst_shard'],'Возвращение с находкой','Вернись к мастерской с печатью и аметистом. Цель фиксирует предметы, не место или путешествие.')]
data={'pack.mcmeta':{'pack':{'pack_format':48,'description':'Emberwatch | optional field milestones'}},'data/emberwatch/recipe/field_seal.json':{'type':'minecraft:crafting_shapeless','category':'misc','ingredients':[{'item':x} for x in ['minecraft:paper','minecraft:copper_ingot','minecraft:amethyst_shard']],'result':{'id':'minecraft:paper','count':1,'components':{'minecraft:custom_model_data':13013,'minecraft:custom_name':json.dumps({'translate':'item.emberwatch.field_seal','italic':False})}}}}
seen=set()
for key,parent,icon,items,title,desc in nodes:
 assert key not in seen and (parent is None or parent in seen)
 assert all(x in ids for x in [icon,*items]),(key,icon,items)
 criteria={}
 for i,item in enumerate(items):
  pred={'items':item}
  if item=='minecraft:paper' and key in ('seal','return'):pred['components']={'minecraft:custom_model_data':13013}
  criteria['item_'+str(i)]={'trigger':'minecraft:inventory_changed','conditions':{'items':[pred]}}
 display={'icon':{'id':icon},'title':{'text':title},'description':{'text':desc},'announce_to_chat':False,'show_toast':parent is not None}
 if key=='seal':display['icon']['components']={'minecraft:custom_model_data':13013}
 if parent is None:display['background']='minecraft:textures/gui/advancements/backgrounds/stone.png'
 doc={'criteria':criteria,'requirements':[[x] for x in criteria],'display':display}
 if parent:doc['parent']='emberwatch:'+parent
 data['data/emberwatch/advancement/'+key+'.json']=doc;seen.add(key)
assert all(x in vanilla for x in ['minecraft:paper','minecraft:copper_ingot','minecraft:amethyst_shard'])
assert 'custom_model_data' in registry['data_component_type'] or 'minecraft:custom_model_data' in registry['data_component_type']
out={'datapack':pack(content/'emberwatch-milestones.zip',data),'resourcepack':pack(base/'resourcepacks'/'emberwatch-brass-ember.zip',resource) if (base/'resourcepacks').exists() else None}
if out['resourcepack'] is None:
 (base/'resourcepacks').mkdir();out['resourcepack']=pack(base/'resourcepacks'/'emberwatch-brass-ember.zip',resource)
models=r/'models';models.mkdir(exist_ok=True);(models/'field_seal.json').write_bytes(j(model));(models/'field_seal.png').write_bytes(png)
(content/'README_RU.txt').write_text('EMBERWATCH / экспериментальный прототип.\nВключите ресурс-пак Emberwatch и при создании нового мира подключите emberwatch-milestones.zip через меню наборов данных.\nПечать: бумага + медный слиток + аметист. Это коллекционный знак, не даёт боевых преимуществ. Три школы заклинаний и производство рун — независимые направления.\nНе проверено в запущенной игре: кодеки рецепта, достижений, отрисовка и фактическая регистрация mod items. Не используйте в существующем мире.\n',encoding='utf8')
cfg=base/'pakku.json';v=json.loads(cfg.read_text(encoding='utf8'));v['description']='A compact arcane frontier: establish a safe outpost, choose a school of magic, sustain rune crafting and return with discoveries.';v['overrides']=list(dict.fromkeys(v.get('overrides',[])+['lab-content','resourcepacks']));cfg.write_bytes(j(v))
result={**out,'advancements':len(nodes),'recipeCount':1,'originalTexture':'32x32 RGBA, hand-authored palette','originalModelElements':len(model['elements']),'vanillaItemRegistryCount':len(vanilla),'scope':'static assets and pinned mcmeta IDs; not runtime codec/registry/render/playtest'}
(r/'emberwatch-content.json').write_bytes(j(result));print(json.dumps(result))
