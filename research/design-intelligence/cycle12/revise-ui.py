from pathlib import Path
import shutil
r=Path(__file__).parent
for n in ('index.html','style.css','app.mjs'):shutil.copyfile(r/'studio'/n,r/'evidence'/('ui-before-'+n))
p=r/'studio/index.html';s=p.read_text(encoding='utf-8').replace('Сосуд<br>«Пауза»','Сосуд<br> «Пауза»').replace('Сохранить спецификацию <span aria-hidden="true">↓</span>','Сохранить спецификацию').replace('02 / Форма и поверхность','Сосуд «Пауза» / 02');p.write_bytes(s.encode('utf-8'))
p=r/'studio/style.css';s=p.read_text(encoding='utf-8')+'''
/* After actual narrow screen review: retain image size, shorten chrome and duplicate text. */
.primary{justify-content:center;text-align:center}
@media(max-width:720px){header{padding:10px 16px}.wordmark{font-size:24px}main{gap:16px;padding-top:12px}.stage figcaption{padding:6px 0}.views button{min-height:44px}.views img{width:34px;height:34px}.folio{display:none}.config h1{font-size:clamp(38px,10vw,54px);line-height:1.04;margin-bottom:9px;letter-spacing:-.04em}.lede{font-size:16px;line-height:1.4;margin-bottom:12px}.description{margin:8px 0 12px}.finishes label{min-height:56px}.stage figcaption span:last-child{white-space:nowrap}legend{margin-bottom:6px}}
'''
p.write_bytes(s.encode('utf-8'))
