"""Held-out task checks; expectations declared before retrieval. No writes to upstream."""
import pathlib,sys,json
root=pathlib.Path(__file__).resolve().parent
sys.path.insert(0,str(root.parent/"cycle02"))
from lookup import open_engine,lookup
search=open_engine(root.parents[3]/"upstream-uupm")
from design_system import DesignSystemGenerator
from reasoning_contract import parse_decision_rules,apply_decision_rules
cases=[
("ru-library","Каталог библиотечных книг с поиском","library book catalog","product",["library","book"],False),
("ru-asset","Архив дизайн материалов, метаданные","digital asset management","product",["asset","file","digital library"],False),
("ru-clinic","Расписание пациентов без лендинга","medical appointment scheduling","product",["health","medical","clinic","appointment"],False),
("ru-access","Клавиатурный фокус в таблице","keyboard focus table","ux",["focus","keyboard"],False),
("ru-contrast","Контраст текста и фона","text contrast wcag","ux",["contrast"],False),
("unknown","crystalline quantum whisker barter","crystalline quantum whisker barter","product",[],True),
("negative","No glassmorphism, minimal interface","minimalism","style",["minimalism"],False),
("ambiguity","editorial typography for finance dashboard","editorial typography finance dashboard","typography",["editorial","finance","financial"],False),
("ru-palette","Тёплая палитра для музея","museum gallery","color",["museum","gallery"],False),
("ru-chart","Временной ряд температуры","time series chart","chart",["line","time series"],False),
("ru-file","Файловый менеджер","file manager","product",["file manager","file management"],False),
("ru-form","Ошибки при заполнении формы","form validation error","ux",["error","validation"],False)]
keys={"product":["Product Type"],"style":["Style Category"],"ux":["Issue","Category"],"typography":["Font Pairing Name"],"color":["Product Type"],"chart":["Chart Type","Data Type","Best For"]}
def evaluate(records,domain,expected,negative):
    names=[" / ".join(str(r.get(k,"")) for k in keys[domain]) for r in records]
    hits=[i+1 for i,n in enumerate(names) if any(s in n.casefold() for s in expected)]
    return {"names":names,"top1":not names if negative else 1 in hits,"top3":not names if negative else bool(hits)}
out=[]
for ident,brief,keywords,domain,expected,negative in cases:
    raw=search(brief,domain=domain,max_results=3,diagnostics=True)
    revised=lookup(search,brief,keywords,domain)
    out.append({"id":ident,"brief":brief,"keywords":keywords,"domain":domain,"expect":expected,"expect_empty":negative,"raw":evaluate(raw["results"],domain,expected,negative),"keywords_result":evaluate(revised["candidates"],domain,expected,negative),"advisory_status":revised["status"],"automatic_design":revised["automatic_design"]})
def ratio(a,b):
    def lum(h):
        c=[int(h[i:i+2],16)/255 for i in (1,3,5)]
        return sum(w*(x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4) for w,x in zip((.2126,.7152,.0722),c))
    x,y=sorted((lum(a),lum(b)));return round((y+.05)/(x+.05),2)
generator=DesignSystemGenerator()
designs=[]
for q in ["clinical scheduling dashboard no dark mode","digital asset management dense dashboard","museum gallery light mode","no glassmorphism minimal dashboard"]:
    d=generator.generate(q); c=d["colors"]; pairs={}
    for fg,bg in [("foreground","background"),("on_primary","primary"),("on_accent","accent")]:
        try:pairs[fg+"/"+bg]=ratio(c[fg],c[bg])
        except (ValueError,TypeError,IndexError):pairs[fg+"/"+bg]=None
    designs.append({"query":q,"category":d["category"],"style":d["style"]["name"],"mode":d["color_mode"],"activated":d["activated_rules"],"contrast":pairs})
# Literal phrase precedence: last matching mode assignment wins; order of rules matters.
rules=parse_decision_rules('{"must_have":["mode:light"],"if_dashboard":["mode:dark"]}')
precedence=apply_decision_rules(rules,"dashboard")
summary={"raw_top1":sum(x["raw"]["top1"] for x in out),"raw_top3":sum(x["raw"]["top3"] for x in out),"keywords_top1":sum(x["keywords_result"]["top1"] for x in out),"keywords_top3":sum(x["keywords_result"]["top3"] for x in out),"total":len(out)}
result={"summary":summary,"cases":out,"designs":designs,"precedence":precedence}
(root/"evidence"/"retrieval.json").write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding="utf-8")
print(json.dumps(result,ensure_ascii=False,indent=2))
