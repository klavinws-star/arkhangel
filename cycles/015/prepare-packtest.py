from pathlib import Path
import json,zipfile,hashlib
r=Path(__file__).parent
d=r/'packtest-qualified';d.mkdir(exist_ok=True)
packs={
'positive':{'stone':'#> Positive block test\nsetblock ~1 ~1 ~1 minecraft:stone\nassert block ~1 ~1 ~1 minecraft:stone\nassert not block ~1 ~1 ~1 minecraft:gold_block\n',
'components':'#> Positive inventory predicate test\nsetblock ~1 ~1 ~1 minecraft:chest\nitem replace block ~1 ~1 ~1 container.0 with minecraft:paper[minecraft:custom_model_data=13013]\nassert items block ~1 ~1 ~1 container.0 minecraft:paper[minecraft:custom_model_data=13013]\nassert not items block ~1 ~1 ~1 container.0 minecraft:paper[minecraft:custom_model_data=13014]\n'},
'negative':{'wrong_block':'#> Controlled failure\nsetblock ~1 ~1 ~1 minecraft:stone\nassert block ~1 ~1 ~1 minecraft:gold_block\n'}}
out=[]
for kind,tests in packs.items():
 f=d/(kind+'.zip')
 with zipfile.ZipFile(f,'w',zipfile.ZIP_DEFLATED) as z:
  z.writestr('pack.mcmeta',json.dumps({'pack':{'pack_format':48,'description':'Mastery Lab isolated '+kind+' tests'}}))
  for name,code in tests.items():z.writestr('data/mastery/test/'+name+'.mcfunction',code)
 with zipfile.ZipFile(f) as z:assert z.testzip() is None
 out.append({'file':f.name,'tests':list(tests),'sha256':hashlib.sha256(f.read_bytes()).hexdigest(),'status':'SOURCE_REVIEWED_NOT_EXECUTED'})
(d/'README_RU.md').write_text('PackTest 1.8.0, Minecraft 1.21.1, commit 1fdf05ef00ba0bb7be63a6918c40f2d448bc47f9. Точная версия использует test runall mastery, а не новый синтаксис test run *:*. Команды assert block / assert not block и assert items block проверены по AssertCommand.java, папка test и шаблон packtest:empty по PackTestFunction.java. Сценарий компонентов также зависит от штатного синтаксиса item replace версии 1.21.1. Не запускались. Не смешивать positive.zip и negative.zip. После отдельного согласия оператора с EULA, в отдельном серверном каталоге с Java 21, проверенными Fabric 0.19.3, API и PackTest: поместить только один ZIP в world/datapacks и использовать -Dpacktest.auto -Dpacktest.auto.annotations. Проверить реальный список тестов, логи и код выхода (ожидается 0 для двух положительных тестов, 1 для одного отрицательного при корректной загрузке). Не считать пустой список тестов успехом. Не запускать при нехватке памяти.\n',encoding='utf8')
(r/'packtest-source-review.json').write_text(json.dumps({'sourceCommit':'1fdf05ef00ba0bb7be63a6918c40f2d448bc47f9','packs':out,'runtime':'NOT_RUN'},indent=2),encoding='utf8')
print(json.dumps(out))
