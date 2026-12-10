from pathlib import Path
import shutil,re,json
r=Path(__file__).parent;lab=r.parent;d=r/'board';d.mkdir(exist_ok=True)
old=lab/'cycle14/scene';e=r/'evidence'
# Preserve exact older frames; serve their original paths, not duplicate binaries.
frames={}
orig=json.loads((lab/'cycle14/evidence/render-r163.json').read_text(encoding='utf8'))
for v in orig['records']:
 k=str(v['samples']);frames[k]={**v,'file':f"hall-{k}.png",'url':f"/cycle14/scene/images/hall-{k}.png",'label':f"Исходная сцена · {k} проб"}
rec=json.loads((e/'render-cycle015-01.json').read_text(encoding='utf8'));assert rec['status']=='rendered'
for v in rec['records']:
 k='refined-denoise' if 'sigma' in v else 'refined-'+str(v['samples']);frames[k]={**v,'url':'/cycle15/evidence/'+v['file'],'label':'Уточнённая сцена · '+('фильтр, 128 проб' if 'sigma' in v else f"{v['samples']} проб")}
model_path=e/'render-model01.json';has_model=False
if model_path.exists():
 model=json.loads(model_path.read_text(encoding='utf8'))
 for v in model.get('records',[]):
  k='model-denoise-'+str(v['threshold']).replace('.','') if 'sigma' in v else 'model-'+str(v['samples'])
  frames[k]={**v,'url':'/cycle15/evidence/'+v['file'],'label':'Стул Poly Haven · '+(f"фильтр {v['threshold']}, 256 проб" if 'sigma' in v else f"{v['samples']} проб"),'modelProvenance':json.loads((e/'model.json').read_text(encoding='utf8'))}
  has_model=True
default='model-denoise-03' if 'model-denoise-03' in frames else 'refined-denoise'
order=[default,'refined-128','refined-denoise','32','1']+(['model-256','model-denoise-01'] if 'model-256' in frames else [])
order=list(dict.fromkeys(k for k in order if k in frames))
s=(old/'board.html').read_text(encoding='utf8')
s=s.replace('ПРОСТРАНСТВО <span>014</span>','ПРОСТРАНСТВО <span>015</span>').replace('Архитектурное исследование · прототип','Архитектурное досье').replace('/cycle14/gallery.html','/cycle15/gallery.html').replace('01 / Читальный павильон','Читальный павильон').replace('02 / Сценарий посещения','').replace('03 / Материалы','')
s=s.replace('<section class="hero"','<div class="spread"><section class="hero"').replace('<div class="below"><section id="plan"','<section id="plan"').replace('</section>\n<section class="materials"','</section></div>\n<div class="below"><section class="materials"')
s=s.replace('Концепция, не фотография построенного объекта. Интерфейс ожидает браузерной проверки.','Концептуальная визуализация, не фотография.')
s=s.replace('src="images/hall-32.png"','src="'+frames[default]['url']+'"').replace('Исследовательский рендер · 32 пробы',frames[default]['label'])
s=re.sub(r'<select id="frame">.*?</select>','<select id="frame">'+''.join(f'<option value="{k}"'+(' selected' if k==default else '')+'>'+frames[k]['label']+'</option>' for k in order)+'</select>',s)
m=re.search(r'<div class="render-options">.*?</div>',s);assert m;s=s[:m.start()]+s[m.end():];s=s.replace('</div><figure>','</div>'+m.group(0)+'<figure>',1)
s=s.replace('src="materials/','src="/cycle14/scene/materials/').replace('ARKHANGEL Design Intelligence / 014','ARKHANGEL Design Intelligence / 015')
s=s.replace('<g fill="#292b26" font-size="12"','<g fill="#171c19" font-size="12"').replace('fill="#b66a4d"','fill="#ca987b"')
s=s.replace('<p class="eyebrow"></p>','')
(d/'board.html').write_bytes(s.encode())
s=(old/'board.mjs').read_text(encoding='utf8').replace("'images/'+frame.file","frame.url").replace("materials:materialRecords","materials:materialRecords,model:frames[$('#frame').value].modelProvenance??null")
(d/'board.mjs').write_bytes(s.encode())
materials=json.loads((lab/'cycle14/evidence/materials.json').read_text(encoding='utf8'))
(d/'board-data.mjs').write_bytes(('export const frames='+json.dumps(frames,ensure_ascii=False,indent=2)+';\nexport const materialRecords='+json.dumps(materials,ensure_ascii=False,indent=2)+';\n').encode())
s=(old/'board.css').read_text(encoding='utf8')+'''
/* Architectural spread: visual experience adjacent to actual location choice. */
main{max-width:1380px;padding-top:22px} .mast{padding-bottom:17px;margin-bottom:17px;grid-template-columns:1.3fr 1fr}
h1{font-size:clamp(54px,6.3vw,82px);letter-spacing:-.035em}.mast>p{font-size:15px}
.spread{display:grid;grid-template-columns:minmax(0,1.9fr) minmax(0,1fr);gap:30px;align-items:start}
.image-head{align-items:baseline}.image-head h2{font-size:15px}.image-head span{font-size:11px}
figure{background:#e5ded2}figure img{max-height:none;object-fit:contain;aspect-ratio:640/440}
figcaption{background:#e5ded2;color:#393b32;padding:9px 10px}
.render-options{border-top:1px solid #a9a395;border-bottom:0;padding:7px 0 9px;justify-content:space-between}
.render-options select{max-width:75%;min-height:40px}
#plan{border-left:1px solid #a9a395;padding-left:23px}
#plan h2{font:400 31px/1.05 Georgia,serif;margin:0 0 9px;letter-spacing:-.015em}
.planwrap{grid-template-columns:minmax(0,1fr);gap:7px}.planwrap svg{max-height:270px;display:block}
fieldset{display:grid;grid-template-columns:1fr;gap:4px}fieldset label{min-height:43px;padding:5px 8px;margin:0}
fieldset label:has(input:checked){padding:4px 7px}.zone-info{margin-top:11px;padding-top:8px}
.below{display:block;border-top:1px solid #a9a395;padding-top:19px;margin-top:24px}.materials{display:grid;grid-template-columns:1fr 1fr;gap:12px 24px}.materials>h2{grid-column:1/-1;margin:0}.materials form{grid-column:1/-1;max-width:640px;margin-top:4px}
textarea{resize:none}
@media(max-width:850px){.spread{grid-template-columns:1fr;gap:22px}.mast{grid-template-columns:1fr;gap:9px}#plan{border-left:0;border-top:1px solid #a9a395;padding:18px 0 0}.planwrap{grid-template-columns:1fr 1fr}.planwrap svg{max-height:300px}.materials{display:block}}
@media(max-width:500px){h1{font-size:50px}.mast{padding-bottom:11px;margin-bottom:11px}main{padding-top:14px}.image-head{flex-direction:column;gap:3px}.render-options{align-items:start;gap:3px;padding:7px 0}.render-options select{max-width:100%;width:100%;min-height:44px}.planwrap{grid-template-columns:1fr}.planwrap svg{max-height:275px}.spread{gap:16px}#plan{padding-top:13px}#plan h2{font-size:29px}fieldset label{min-height:48px}figcaption{padding:7px 9px}}
'''
(d/'board.css').write_bytes(s.encode())
# serve exact known files, not arbitrary evidence
p=lab/'serve.cjs';s=p.read_text(encoding='utf8');a='const server=http.createServer';assert s.count(a)==1
lines=['for(const [f,t] of Object.entries({"board.html":"text/html","board.css":"text/css","board.mjs":"text/javascript","board-data.mjs":"text/javascript"}))routes["/cycle15/board/"+f]=["cycle15/board/"+f,t];']
for v in frames.values():
 if v['url'].startswith('/cycle15/'):lines.append(f'routes[{json.dumps(v["url"])}]=[{json.dumps(v["url"][1:])},"image/png"];')
lines.append('routes["/cycle15/gallery.html"]=["cycle15/gallery.html","text/html"];')
p.write_bytes(s.replace(a,'\n'.join(lines)+'\n'+a).encode())
p=lab/'atlas/index.html';s=p.read_text(encoding='utf8');a='<a href="/cycle14/gallery.html">';assert s.count(a)==1;p.write_bytes(s.replace(a,'<a href="/cycle15/gallery.html">Тихий зал / цикл 015</a>'+a).encode())
(r/'gallery.html').write_bytes(('<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Тихий зал / 015</title><link rel="stylesheet" href="/cycle15/board/board.css"><body><header><a href="/atlas/">К атласу</a><span>DI / 015</span></header><main><h1>Тихий зал.</h1><p>Настоящая трассировка путей, уточнённая архитектура, исследовательские изображения. Не фотография и не подтверждение коммерческого качества.</p><p><a href="/cycle15/board/board.html">Открыть досье</a></p><figure><img src="'+frames[default]['url']+'" width="640" height="440" alt="Рендер читального павильона"><figcaption>'+frames[default]['label']+'</figcaption></figure></main></body></html>').encode())
print('default',default,'frames',len(frames),'model',has_model)
