from pathlib import Path
import shutil
r=Path(__file__).parent
for n in ('index.html','style.css','app.mjs'):
 shutil.copyfile(r/'exhibition'/n,r/'evidence'/('before-'+n))
p=r/'exhibition/index.html';s=p.read_text(encoding='utf-8');s=s.replace('Атлас / исследование','Атлас').replace('Линия<br class="break"> горизонта<span>.</span>','Линия<br class="break"> горизонта');p.write_bytes(s.encode('utf-8'))
p=r/'exhibition/style.css';s=p.read_text(encoding='utf-8')+'''
/* After visual inspection: artwork gets priority over editorial chrome. */
.index{display:none}.interpretation{padding-top:0}.mast h1{letter-spacing:-.04em}
@media(min-width:1000px){.mast h1{font-size:clamp(48px,5.4vw,82px);line-height:1}.break{display:none}.mast{grid-template-columns:1.75fr 1fr;gap:30px;margin-bottom:20px;align-items:center}.mast p{font-size:18px}.plate-nav{margin-bottom:20px}.reading{margin-top:24px}}
@media(min-width:651px) and (max-width:850px){.mast h1{font-size:clamp(46px,6.6vw,58px)}.break{display:none}.view{grid-template-columns:1fr;gap:20px}.print figcaption{display:flex;justify-content:space-between}.interpretation{display:grid;grid-template-columns:1fr 1fr;gap:10px 24px}.interpretation h2,.interpretation .meta:first-of-type{grid-column:1/-1}.interpretation .reading,.interpretation .observation{margin:0 0 10px}.interpretation .meta{margin:0}.interpretation .credit{margin:0}}
@media(max-width:650px){.site a{white-space:nowrap}.site span{max-width:65%;font-size:11px}.mast h1{letter-spacing:-.035em}.mast p{font-size:16px}.plate-nav button{font-size:13px}.interpretation{padding-top:16px}.compare-head p{font-size:15px}}
'''
p.write_bytes(s.encode('utf-8'))
