from pathlib import Path
import shutil,re
r=Path(__file__).parent
for n in ('index.html','style.css','app.mjs'):shutil.copyfile(r/'studio'/n,r/'evidence'/('ui-before-'+n))
p=r/'studio/index.html';s=p.read_text(encoding='utf8')
m=re.search(r'<fieldset class="moods">.*?</fieldset><fieldset class="samples">.*?</fieldset>',s)
assert m
controls=m.group(0).replace('name="mood"','name="mood" form="proofForm"').replace('name="samples"','name="samples" form="proofForm"')
s=s[:m.start()]+s[m.end():];s=s.replace('<div class="frames" id="frames">','<div class="quick">'+controls+'</div><div class="frames" id="frames">')
s=s.replace('<h2>Выбор кадра</h2>','<h2>Лист согласования</h2>').replace('Один источник','Одна проба').replace('Утверждаемый кадр','Выбранный кадр').replace('Исходная сцена и сравнения','Исследование и сравнения')
s=s.replace('placeholder="Например, важнее читаемость формы…"','aria-describedby="count"')
p.write_bytes(s.encode('utf8'))
p=r/'studio/style.css';s=p.read_text(encoding='utf8')+'''
/* After first real browser review: keep selection adjacent to the proof, not below both images. */
.quick{display:grid;grid-template-columns:1.55fr 1fr;gap:12px;margin:0 0 12px;border-top:1px solid #55594f;border-bottom:1px solid #55594f;padding:10px 0}
.quick .moods,.quick .samples{margin:0;display:flex;flex-wrap:wrap;gap:6px;align-items:start}
.quick legend{margin-bottom:5px;color:#d0c8b6;font-size:12px}.quick .moods label{margin:0;min-height:42px;padding:7px;gap:6px;flex:1}
.quick .moods label small{display:none}.quick .moods .sample{width:17px;height:20px}.quick .samples label{border:1px solid #63695f;padding:7px;min-height:42px;flex:1;white-space:nowrap;gap:5px}
.quick .samples label:has(input:checked){border-color:#e4bb83}.quick .samples label span{font-size:12px}
textarea{resize:none;min-height:86px}.sidehead{margin-bottom:14px}.intro{padding-bottom:16px;margin-bottom:16px}
@media(max-width:1050px){.quick{grid-template-columns:1fr;gap:8px}.quick .moods label{flex:1}.quick .samples label{flex:1}}
@media(max-width:700px){main{padding-top:13px}.intro{gap:7px;padding-bottom:10px;margin-bottom:12px}.intro>p{font-size:13px;line-height:1.4}.stagehead{margin-bottom:8px;align-items:center}.stagehead .overline{display:none}.stagehead h2{font-size:22px}.view label{min-height:40px;padding:6px}.quick{padding:7px 0;margin-bottom:8px}.quick .moods label,.quick .samples label{min-height:44px}.quick .moods b{font-size:12px}.quick legend{font-size:11px}.frames figcaption{min-height:30px}}
'''
p.write_bytes(s.encode('utf8'))
