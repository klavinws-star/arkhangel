from pathlib import Path
import shutil
r=Path(__file__).parent
for n in ('board.html','board.mjs','board.css'):
 shutil.copyfile(r/'board'/n,r/'evidence'/('spread01-'+n))
p=r/'browser.mjs';shutil.copyfile(p,r/'evidence/browser-spread01.mjs');s=p.read_text(encoding='utf8').replace('path.join(root.parent,','path.join(path.dirname(root),')
# Explicit check for the original fixture in fresh page and actual colors of the SVG annotations.
needle="const historic=await exerciseVisibility(control);"
assert s.count(needle)==1
s=s.replace(needle,"""const historic=await exerciseVisibility(control);""")
# Exact source record and actual selected plan state preserved; use a separate actual page before fixture.
needle="const control=await c.newPage();"
s=s.replace(needle,"""await p.goto(href);await l('#plan').scrollIntoViewIfNeeded();const pairs=await p.evaluate(()=>{const lum=s=>{const n=s.match(/\\d+/g).map(Number).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4});return .2126*n[0]+.7152*n[1]+.0722*n[2]};return [['text[x="69"]','#zoneWindow'],['text[x="140"]','#zoneTable'],['text[x="203"]','#zoneChair'],['text[x="179"]','svg rect'],['#note','#note']].map(([a,b])=>{const e=document.querySelector(a),f=document.querySelector(b),x=getComputedStyle(e),y=getComputedStyle(f),fg=a==='#note'?x.color:x.fill,bg=a==='#note'?y.backgroundColor:y.fill,L=[lum(fg),lum(bg)].sort((a,b)=>a-b);return {a,b,fg,bg,ratio:(L[1]+.05)/(L[0]+.05)}})});check('selected nominal text/background pairs >=4.5',pairs.every(x=>x.ratio>=4.5),pairs);await l('#note').focus();await p.keyboard.type('Actual contrast check');const vis=await p.evaluate(inspectVisibility,{note:'#note'});check('note typed and hit-tested',await l('#note').inputValue()==='Actual contrast check'&&vis.results.note.viewportVisibleFraction>.95&&vis.results.note.nonTargetHits===0,vis.results.note);await p.screenshot({path:path.join(root,'evidence','ui-'+run+'-note-visible.png')});const control=await c.newPage();""")
p.write_bytes(s.encode())
p=r/'board/board.html';s=p.read_text(encoding='utf8').replace('03 · Кресло','03 · Стул').replace('Индивидуальное чтение','Индивидуальное чтение').replace('кресло справа от стола','стул справа от стола').replace('столом, креслом и стеллажами','столом, стулом и стеллажами')
s=s.replace('Концептуальная визуализация, не фотография.','Исследовательская визуализация, не фотография. Шум и резкость ещё не приняты.')
p.write_bytes(s.encode())
p=r/'board/board.mjs';s=p.read_text(encoding='utf8').replace("title:'Кресло'","title:'Стул'");p.write_bytes(s.encode())
