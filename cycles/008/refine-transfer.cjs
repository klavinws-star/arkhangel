const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');const f=path.resolve(__dirname,'../../skill/scripts/pack-resolver.py'),t=path.join(__dirname,'test-transfer.py');fs.copyFileSync(path.join(__dirname,'tag-transfer-results.json'),path.join(__dirname,'tag-transfer-before-guards.json'));let s=fs.readFileSync(f,'utf8');function rep(a,b){assert.ok(s.includes(a),a);s=s.replace(a,b)}
rep('self.packs.append(p)\n            for n in names:',"self.packs.append(p)\n            if 'pack.mcmeta' in names:\n                meta=json.loads(self.read(i,'pack.mcmeta'))\n                if meta.get('filter') or meta.get('overlays'):raise ValueError('filters/overlays require native stack')\n            for n in names:");
rep('except ValueError:\n                    if required:raise','except ValueError as e:\n                    if required or not str(e).startswith("missing tag "):raise');fs.writeFileSync(f,s);
let q=fs.readFileSync(t,'utf8');q=q.replace("out={'status':'PASS','assertions':11",`put(high,'data/lab/tags/item/optional_loop.json',{'values':[{'id':'#lab:optional_loop','required':False}]})
try:m.Stack([low,high]).tag('lab:optional_loop')
except ValueError as e:assert 'cycle' in str(e)
else:raise AssertionError('optional cycle')
blocked=d/'filter';put(blocked,'pack.mcmeta',{'pack':{'pack_format':34,'description':'fixture'},'filter':{'block':[{'namespace':'lab'}]}})
try:m.Stack([low,blocked])
except ValueError as e:assert 'native stack' in str(e)
else:raise AssertionError('unsupported filter')
out={'status':'PASS','assertions':13`);fs.writeFileSync(t,q);