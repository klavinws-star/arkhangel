from pathlib import Path
import math, json, hashlib
p=Path(__file__).parent
p.joinpath('art').mkdir(exist_ok=True)
# Original digital print artwork. Exact vector geometry, not photographs or museum reproductions.
arts=[
 ('estuary','Устье','Течение и берег','Охра, графит, тёплая бумага', '#e8d8ae', '''<rect width="600" height="800" fill="#e8d8ae"/><path fill="#a6412b" d="M0 0H600V280C430 235 338 130 170 190S75 340 0 310Z"/><path fill="#293b3a" d="M0 800V530C110 470 126 400 251 395S418 490 600 334V800Z"/><path fill="#c58342" d="M600 0V120C415 115 359 242 257 288S95 288 0 391V435C115 339 200 357 294 310S451 178 600 177Z"/><path fill="#e8d8ae" d="M0 570C135 500 205 509 311 557S496 609 600 513V565C489 653 414 642 302 595S114 558 0 630Z"/><circle cx="428" cy="330" r="58" fill="#a6412b"/>'''),
 ('strata','Слои','Разрез земли','Кобальт, глина, песок','#e6d3b2','''<rect width="600" height="800" fill="#e6d3b2"/><path d="M0 80 600 0V155L0 338Z" fill="#244b6c"/><path d="M0 365 600 183V315L0 517Z" fill="#ad593c"/><path d="M0 548 600 344V496L0 726Z" fill="#294d64"/><path d="M0 758 600 525V800H0Z" fill="#cc9b5b"/><path d="M278 0V800M304 0V800" stroke="#e6d3b2" stroke-width="2" opacity=".8"/><circle cx="432" cy="610" r="68" fill="#244b6c"/>'''),
 ('orbit','Орбита','Свет над горизонтом','Чернильный, шафран, мел','#dedbd1','''<rect width="600" height="800" fill="#dedbd1"/><circle cx="300" cy="317" r="224" fill="#263139"/><circle cx="337" cy="260" r="168" fill="#dedbd1"/><circle cx="393" cy="199" r="93" fill="#d68b37"/><path d="M0 556H600V800H0Z" fill="#263139"/><path d="M0 595H600M0 643H600M0 714H600" stroke="#dedbd1" stroke-width="3"/><path d="M52 87 548 520" stroke="#b7653c" stroke-width="5"/>'''),
 ('dune','Дюна','Ветер и тишина','Олива, терракота, лён','#ddcfa9','''<rect width="600" height="800" fill="#ddcfa9"/><circle cx="447" cy="180" r="90" fill="#b85036"/><path fill="#77774c" d="M0 380C185 210 291 326 600 242V800H0Z"/><path fill="#c69558" d="M0 470C250 270 398 488 600 380V800H0Z"/><path fill="#394b43" d="M0 595C170 480 390 650 600 478V800H0Z"/><path fill="#ddcfa9" d="M0 656C193 550 381 710 600 593V628C380 745 198 588 0 696Z"/>''')]
products=[]
for i,(id,title,sub,colors,paper,body) in enumerate(arts):
    # restrained deterministic paper grain, embedded SVG filter; no external assets.
    svg=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 800"><title>{title}</title><defs><filter id="grain"><feTurbulence type="fractalNoise" baseFrequency="0.63" numOctaves="3" stitchTiles="stitch" seed="{12+i}"/></filter></defs>{body}<rect width="600" height="800" opacity=".075" filter="url(#grain)" style="mix-blend-mode:multiply"/></svg>'
    f=p/'art'/f'{id}.svg';f.write_text(svg,encoding='utf-8');products.append(dict(id=id,title=title,subtitle=sub,colors=colors,paper=paper,number=f'{i+1:02}',price=3200+i*300,sha256=hashlib.sha256(f.read_bytes()).hexdigest()))
(p/'products.json').write_text(json.dumps(products,ensure_ascii=False,indent=2)+'\n')
