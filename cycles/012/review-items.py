import json,pathlib,zipfile
r=pathlib.Path(__file__).parent
rows=json.loads((r/'pack-artifacts.json').read_text(encoding='utf8'))
for row in rows:
 if row['slug'] not in ('farmers-delight-refabricated','handcrafted','waystones','create-fabric'):continue
 with zipfile.ZipFile(row['path']) as z:
  m=json.loads(z.read('fabric.mod.json')); print(row['slug'],m['id'])
  names=z.namelist()
  for n in names:
   if '/models/item/' in n and n.endswith('.json') and any(w in n for w in ('vegetable_soup','oak_table','oak_chair','waystone.json','water_wheel.json','mechanical_press.json','precision_mechanism.json','mechanical_crafter.json')):print(n)
