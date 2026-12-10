from pathlib import Path
import json,zipfile,struct,zlib,hashlib,shutil
r=Path(__file__).parent
src=r/'../013/experiments';dest=r/'experiments';dest.mkdir(exist_ok=True)
def write_json(p,x):p.write_text(json.dumps(x,ensure_ascii=False,indent=2),encoding='utf8')
def chunk(t,b):return struct.pack('>I',len(b))+t+b+struct.pack('>I',zlib.crc32(t+b)&0xffffffff)
def decode_simple_png(b):
 assert b[:8]==b'\x89PNG\r\n\x1a\n';p=8;data=b''
 while p<len(b):
  n=struct.unpack('>I',b[p:p+4])[0];t=b[p+4:p+8];v=b[p+8:p+8+n];p+=12+n
  if t==b'IHDR':assert struct.unpack('>IIBBBBB',v)==(32,32,8,6,0,0,0)
  if t==b'IDAT':data+=v
 raw=zlib.decompress(data);assert len(raw)==32*129 and all(raw[y*129]==0 for y in range(32))
 return [bytearray(raw[y*129+1:(y+1)*129]) for y in range(32)]
guides={
'harbor':'''# Harbor — первая стоянка
Цель первого сеанса — обустроить место, куда приятно возвращаться.
1. Выбери берег, добудь дерево, поставь костёр и кровать. Не нужно спешить с телепортацией.
2. Первый котелок Farmer's Delight: 5 железных слитков (тег c:ingots/iron), 2 кирпича, деревянная лопата, ведро воды. Рецепт подтверждён в JAR.
3. Выбери путь еды: овощной суп (морковь, картофель, свёкла, листовая зелень) или рыбное рагу (сырая безопасная рыба, томатный соус, лук). Наличие тегов и посевов в игровом мире проверять отдельно.
4. Домашняя кухня и столик Handcrafted — не обязательные замки. Waystone — долгосрочная связь с исследованными местами.
Проверка игроком: где понадобился внешний гайд? Сколько времени занял первый обед? Был ли выбор осмысленным? Не заявлять, что это уже проверено.
''',
'workshop':'''# Workshop — первый работающий станок
Цель — не просто иметь механизм, а получить полезный продукт.
1. Водяное колесо: 8 досок и вал. Подведи воду и убедись, что колесо вращается.
2. Пресс: вал, андезитовый корпус, железный блок (9 слитков). Подготовь металл и передачу вращения.
3. Прессование: железный слиток -> железный лист. Сравни ручное получение материала и работающий механизм.
4. Ремень: 6 сушёных ламинарий. Только после понимания одного станка развивай транспорт.
Все четыре рецепта найдены в фактическом JAR Create Fabric. Доступность ингредиентов, расход SU и срабатывание достижений требуют игровой проверки.
Проверка игроком: может ли новичок самостоятельно получить лист? Что мешает: материалы, энергия, размещение, интерфейс?
''',
'emberwatch':'''# Emberwatch — знак исследователя
Обустроить убежище, изготовить печать из бумаги, меди и аметиста, затем выбрать одну школу магии и освоить поддержание запаса рун. Печать — предмет идентичности и коллекционирования, не бонус к урону. Не вводить обязательные ежедневные задания или искусственный расход ресурсов.
В новой версии анимация огня подчёркивает знак, не меняет модель обычной бумаги. Перед игровым выпуском проверить рецепты, точное сопоставление custom_model_data и обычной бумаги, владение рунами, источник магии, отключение ресурспака.
'''}
out=[]
for name,version in [('harbor','0.3.0'),('workshop','0.3.0'),('emberwatch','0.2.0')]:
 d=dest/name;d.mkdir(exist_ok=False)
 for f in ['pakku.json','pakku-lock.json']:shutil.copyfile(src/name/f,d/f)
 for f in ['lab-content','resourcepacks']:
  if (src/name/f).exists():shutil.copytree(src/name/f,d/f)
 (d/'lab-content/FIRST_SESSION_RU.md').write_text(guides[name],encoding='utf8')
 cfg=json.loads((d/'pakku.json').read_text(encoding='utf8'));cfg['version']=version;write_json(d/'pakku.json',cfg)
 assert (d/'pakku-lock.json').read_bytes()==(src/name/'pakku-lock.json').read_bytes()
 row={'pack':name,'version':version,'lockUnchanged':True}
 if name=='emberwatch':
  rp=d/'resourcepacks/emberwatch-brass-ember.zip'
  with zipfile.ZipFile(rp) as z:files={n:z.read(n) for n in z.namelist()}
  key='assets/emberwatch/textures/item/field_seal.png';base=decode_simple_png(files[key]);raw=b''
  # Subtle pulse only in red-orange central pixels, keeping brass frame constant.
  for delta in [0,12,22,12]:
   for y,line in enumerate(base):
    a=bytearray(line)
    for x in range(32):
     rr,g,b,al=a[4*x:4*x+4]
     if 4<=x<=11 and 4<=y<=11 and rr>150 and g<190 and rr-g>65:
      a[4*x:4*x+4]=bytes((min(255,rr+delta),min(255,g+delta),min(255,b+delta//3),al))
    raw+=b'\x00'+bytes(a)
  assert len(raw)==128*129
  png=b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',32,128,8,6,0,0,0))+chunk(b'IDAT',zlib.compress(raw,9))+chunk(b'IEND',b'')
  meta={'animation':{'frametime':8,'width':32,'height':32,'frames':[0,1,2,3],'interpolate':True}}
  files[key]=png;files[key+'.mcmeta']=json.dumps(meta,indent=2).encode()
  with zipfile.ZipFile(rp,'w',zipfile.ZIP_DEFLATED) as z:
   for n,b in sorted(files.items()):z.writestr(n,b)
  with zipfile.ZipFile(rp) as z:assert z.testzip() is None
  (r/'models/field_seal-animated.png').write_bytes(png);write_json(r/'models/field_seal-animated.png.mcmeta',meta)
  row.update({'animatedTexture':'32x128, four 32x32 frames','resourcePackSHA256':hashlib.sha256(rp.read_bytes()).hexdigest(),'scope':'animation metadata and pixels, not in-game playback'})
 out.append(row)
write_json(r/'vertical-refinement.json',out);print(json.dumps(out))
