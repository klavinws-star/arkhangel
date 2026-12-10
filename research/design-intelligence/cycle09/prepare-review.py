from pathlib import Path
import shutil
r=Path(__file__).parent
for n in ('app.mjs','index.html','style.css','header.mjs'):
 shutil.copyfile(r.parent/'cycle08/review'/n,r/'review'/n)
def edit(file,pairs):
 p=r/'review'/file;s=p.read_text(encoding='utf-8')
 for a,b in pairs:
  assert s.count(a)==1,(a,s.count(a))
  s=s.replace(a,b)
 p.write_bytes(s.encode('utf-8'))
edit('index.html',[
 ('DI / 008','DI / 009'),
 ('Сопоставьте два кадра в одинаковом размере. Карта покажет, где меняется изображение, а решение о качестве остаётся за вами.','Сверка двух кадров одинакового размера. Метрики показывают изменения, не оценивают дизайн.'),
 ('<div class="summary"><span id="ratio">—</span><p id="count">Нет результата сравнения</p></div>','<div class="summary"><div><span class="metric-label">Пиксельные различия</span><span id="ratio">—</span><p id="count">Нет результата сравнения</p></div><div><span class="metric-label">Структурное сходство (SSIM)</span><span id="ssim">—</span><p id="ssimNote">11 × 11, без уменьшения</p></div></div>'),
 ('<div class="key">','<div class="viewbar"><label for="view">Просмотр</label><select id="view"><option value="all">Все кадры</option><option value="a">Исходный</option><option value="b">Новый</option><option value="diff">Различия</option></select><a href="#proofs">К кадрам</a></div><div class="key">'),
 ('<section id="proofs" class="proofs"','<section id="proofs" class="proofs" data-view="all"'),
 ('<figure><figcaption><span>01','<figure data-proof="a"><figcaption><span>01'),
 ('<figure><figcaption><span>02','<figure data-proof="b"><figcaption><span>02'),
 ('<figure><figcaption><span>03','<figure data-proof="diff"><figcaption><span>03'),
 ('Даже 0% не означает, что продукт прошёл UX или accessibility-проверку.','Даже 0% различий и SSIM 1 не доказывают качество или доступность продукта. SSIM сравнивает яркостную структуру, прозрачность компонуется на белом фоне.')
])
edit('app.mjs',[
 ("import {dimensions} from './header.mjs';","import {dimensions} from './header.mjs';\nimport {structuralSimilarity} from '/design-intelligence/references/structural-similarity.mjs';"),
 ("let seq=0,pair=null,last=null;","let seq=0,pair=null,last=null,structure=null;\nfunction showStructure(){ $('ssim').textContent=structure?.score!==undefined?structure.score.toFixed(3).replace('.',','):'—';$('ssimNote').textContent=structure?.error??'11 × 11, без уменьшения'; }"),
 ("function clear(){last=null;","function clear(){last=null;structure=null;showStructure();"),
 ("last={scope:'exploratory_only'","if(!structure){try{structure=structuralSimilarity(a,b)}catch(e){structure={error:'SSIM недоступен для этого размера',automaticApproval:false}}}showStructure();last={structure,scope:'exploratory_only'"),
 ("$('threshold').oninput=","$('view').onchange=()=>{$('proofs').dataset.view=$('view').value}; if(matchMedia('(max-width: 650px)').matches){$('view').value='b';$('proofs').dataset.view='b'}\n$('threshold').oninput=")
])
p=r/'review/style.css';s=p.read_text(encoding='utf-8')+'''
/* Cycle 009: prioritize actual proofs, not a title or a single percentage. */
main{padding-top:18px}.heading{align-items:center;padding-bottom:14px;gap:18px}.heading h1{font-size:clamp(30px,3.8vw,48px);letter-spacing:-.04em;margin-bottom:6px}.heading p{font-size:14px;max-width:54ch}.summary{display:flex;gap:22px;text-align:left;min-width:0}.summary>div{min-width:130px}.summary>div>span:not(.metric-label){display:block;font:600 36px/1.1 "Segoe UI",sans-serif;font-variant-numeric:tabular-nums;letter-spacing:-.03em;color:#542b86}.metric-label{font-size:12px;font-weight:650;color:#504b56}.summary p{font-size:12px}.setup{padding:10px 0;gap:14px}.viewbar{display:flex;align-items:center;gap:10px;margin-bottom:8px;font-size:13px}.viewbar select{min-height:36px;padding:4px 10px}.viewbar a{margin-left:auto}.proofs[data-view=a] figure:not([data-proof=a]),.proofs[data-view=b] figure:not([data-proof=b]),.proofs[data-view=diff] figure:not([data-proof=diff]){display:none}.proofs:not([data-view=all]){grid-template-columns:1fr}.proofs:not([data-view=all]) figure{max-width:760px;margin:auto;width:100%}.proofs:not([data-view=all]) canvas{max-height:none;object-fit:contain}
@media(max-width:1000px){.summary{gap:12px}.summary>div{min-width:100px}.heading h1{font-size:34px}.summary>div>span:not(.metric-label){font-size:29px}}
@media(max-width:650px){main{padding-top:12px}.heading h1{font-size:30px}.heading p{font-size:13px}.summary{margin-top:12px;gap:12px}.summary>div{flex:1}.summary>div>span:not(.metric-label){font-size:30px}.metric-label{font-size:11px}.summary p{font-size:11px}.heading{padding-bottom:10px}.setup{padding:8px 0}.settings{gap:4px 8px}.settings #run{min-height:38px}.key{margin-bottom:8px}#status{margin:8px 0;font-size:12px}.proofs{padding:8px}.viewbar{margin-bottom:4px}}
'''
p.write_bytes(s.encode('utf-8'))
# Add strictly allowlisted new routes. Never rewrite historical product files.
p=r.parent/'serve.cjs';s=p.read_text(encoding='utf-8');a='const server=http.createServer';b='''for(const [f,t] of Object.entries({"index.html":"text/html","style.css":"text/css","app.mjs":"text/javascript","header.mjs":"text/javascript"}))routes["/cycle09/review/"+f]=["cycle09/review/"+f,t];
for(const n of ["references/structural-similarity.mjs","references/geometry-audit.mjs",...["defaults","gaussian","gaussianSymmetric","index","options","pixels","prepare","referenceSsim","result","types","weberSsim"].map(n=>"upstream/ssim/runtime/"+n+".mjs")])routes["/design-intelligence/"+n]=["design-intelligence/"+n,"text/javascript"];
routes["/cycle09/gallery.html"]=["cycle09/gallery.html","text/html"];
const server=http.createServer'''
assert s.count(a)==1;p.write_bytes(s.replace(a,b).encode('utf-8'))
p=r.parent/'atlas/index.html';s=p.read_text(encoding='utf-8');a='<a href="/cycle08/gallery.html">';assert s.count(a)==1;p.write_bytes(s.replace(a,'<a href="/cycle09/gallery.html">Структурная сверка / цикл 009</a>'+a).encode('utf-8'))
