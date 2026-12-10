"""Advisory wrapper around original UI/UX Pro Max. No generated instructions execute."""
import argparse,json,pathlib,subprocess,sys
PIN="7a2be2524d438f1b9518172cdefcafde63d8ef9a"
DOMAINS=("product","style","ux","color","typography","landing","chart","web")
def open_engine(clone):
    clone=pathlib.Path(clone).resolve()
    actual=subprocess.check_output(["git","-C",str(clone),"rev-parse","HEAD"],text=True).strip()
    if actual!=PIN: raise ValueError("Upstream revision differs from reviewed pin")
    modified=subprocess.check_output(["git","-C",str(clone),"status","--porcelain","--untracked-files=no"],text=True)
    if modified.strip(): raise ValueError("Tracked upstream files changed; review before lookup")
    scripts=clone/"src"/"ui-ux-pro-max"/"scripts"
    sys.path.insert(0,str(scripts))
    from core import search
    return search
def lookup(search,brief,keywords,domain):
    if domain not in DOMAINS: raise ValueError("Unsupported domain")
    if not brief.strip() or not keywords.strip(): raise ValueError("Brief and keywords required")
    if len(brief)>2000 or len(keywords)>300: raise ValueError("Input too long")
    result=search(keywords,domain=domain,max_results=3,diagnostics=True)
    candidates=result.get("results",[])
    return {"brief":brief,"retrieval_keywords":keywords,"domain":domain,"status":"candidate_review_required" if candidates else "no_evidence","candidates":candidates,"diagnostics":result.get("diagnostics"),"error":result.get("error"),"automatic_design":False,"note":"Compare candidate product identity, task, audience, platform, constraints and negations against the original brief. A match is not a design decision. No evidence means no generic generator fallback."}
def main():
    p=argparse.ArgumentParser()
    p.add_argument("brief");p.add_argument("--keywords",required=True);p.add_argument("--domain",choices=DOMAINS,required=True)
    p.add_argument("--clone",default=str(pathlib.Path(__file__).resolve().parents[4]/"upstream-uupm"))
    args=p.parse_args()
    print(json.dumps(lookup(open_engine(args.clone),args.brief,args.keywords,args.domain),ensure_ascii=False,indent=2))
if __name__=="__main__":main()
