'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
let s=fs.readFileSync('app-builder/scripts/go-symbols.go','utf8');
function swap(a,b){assert.equal(s.split(a).length,2,a);s=s.replace(a,b)}
swap('"encoding/json"', '"bytes"\n "crypto/sha256"\n "encoding/json"\n "go/build"\n "go/importer"\n "path/filepath"\n "regexp"\n "runtime"');
swap('type Input struct {',`type Export struct {
 SHA256 string \`json:"sha256"\`
 Size int64 \`json:"size"\`
}
type Standard struct {
 Root string \`json:"root"\`
 Toolchain string \`json:"toolchain"\`
 GOOS string \`json:"goos"\`
 GOARCH string \`json:"goarch"\`
 Exports map[string]Export \`json:"exports"\`
}
type Target struct {
 GOOS string \`json:"goos"\`
 GOARCH string \`json:"goarch"\`
}
type Exclusion struct {
 Path string \`json:"path"\`
 Reason string \`json:"reason"\`
}
type Input struct {
 Standard *Standard \`json:"standard,omitempty"\`
 Target *Target \`json:"target,omitempty"\``);
swap('type Output struct {',`type Output struct {
 Excluded []Exclusion \`json:"excluded"\`
 StandardImports []string \`json:"standardImports"\``);
swap('type Entry struct {',`type Entry struct {
 Cuts []int \`json:"cuts,omitempty"\``);
swap('out := Output{Entries: []*Entry{}, UnresolvedImports: []string{}}','out := Output{Entries: []*Entry{}, UnresolvedImports: []string{}, Excluded: []Exclusion{}, StandardImports: []string{}}');
swap('seen := map[string]bool{}',`seen := map[string]bool{}
 var buildCtx *build.Context
 virtual := map[string]string{}
 if in.Target != nil {
  if !(in.Target.GOOS=="windows"||in.Target.GOOS=="linux") || in.Target.GOARCH!="amd64" {return out,fmt.Errorf("unsupported analysis target")}
  ctx:=build.Default;ctx.GOOS=in.Target.GOOS;ctx.GOARCH=in.Target.GOARCH;ctx.CgoEnabled=false;ctx.BuildTags=nil;ctx.JoinPath=path.Join;ctx.IsAbsPath=path.IsAbs
  ctx.OpenFile=func(p string)(io.ReadCloser,error){v,ok:=virtual[p];if !ok{return nil,fmt.Errorf("unapproved virtual file")};return io.NopCloser(strings.NewReader(v)),nil}
  buildCtx=&ctx
 }
 var stdImporter types.Importer
 var stdIntegrityError error
 stdUsed:=map[string]bool{}
 if std:=in.Standard; std!=nil {
  if in.Target==nil||std.Toolchain!=runtime.Version()||std.GOOS!=in.Target.GOOS||std.GOARCH!=in.Target.GOARCH||std.GOOS!=runtime.GOOS||std.GOARCH!=runtime.GOARCH||!filepath.IsAbs(std.Root)||len(std.Exports)<1||len(std.Exports)>512{return out,fmt.Errorf("invalid standard-library manifest/target")}
  digest:=regexp.MustCompile("^[0-9a-f]{64}$")
  pkgName:=regexp.MustCompile("^[A-Za-z0-9_][A-Za-z0-9_/.-]*$")
  var total int64
  for p,e:=range std.Exports {if !pkgName.MatchString(p)||!digest.MatchString(e.SHA256)||e.Size<=0||e.Size>16*1024*1024{return out,fmt.Errorf("invalid standard export pin")};total+=e.Size}
  if total>160*1024*1024{return out,fmt.Errorf("standard export byte cap")}
  stdImporter=importer.ForCompiler(fs,"gc",func(p string)(io.ReadCloser,error){
   e,ok:=std.Exports[p];if !ok{return nil,fmt.Errorf("unapproved standard import %s",p)}
   f:=filepath.Join(std.Root,e.SHA256+".a");st,err:=os.Lstat(f)
   if err!=nil||!st.Mode().IsRegular()||st.Size()!=e.Size{stdIntegrityError=fmt.Errorf("standard export missing or changed: %s",p);return nil,stdIntegrityError}
   h,err:=os.Open(f);if err!=nil{stdIntegrityError=err;return nil,err}
   b,err:=io.ReadAll(io.LimitReader(h,e.Size+1));h.Close()
   if err!=nil||int64(len(b))!=e.Size||fmt.Sprintf("%x",sha256.Sum256(b))!=e.SHA256{stdIntegrityError=fmt.Errorf("standard export hash mismatch: %s",p);return nil,stdIntegrityError}
   stdUsed[p]=true
   return io.NopCloser(bytes.NewReader(b)),nil
  })
 }`);
swap('seen[strings.ToLower(s.Path)] = true\n\t\tf, err := parser.ParseFile',`seen[strings.ToLower(s.Path)] = true
  if buildCtx!=nil {virtual[s.Path]=s.Text;ok,err:=buildCtx.MatchFile(path.Dir(s.Path),path.Base(s.Path));if err!=nil{return out,err};if !ok{out.Excluded=append(out.Excluded,Exclusion{s.Path,"build-constraint"});continue}}
  f, err := parser.ParseFile`);
swap('gp := in.Module',`if buildCtx!=nil {cgo:=false;for _,im:=range f.Imports{if im.Path.Value=="\\"C\\""{cgo=true}};if cgo{out.Excluded=append(out.Excluded,Exclusion{s.Path,"cgo-disabled"});continue}}
  gp := in.Module`);
swap('out.Entries = append(out.Entries, &Entry{Path: s.Path,','out.Entries = append(out.Entries, &Entry{Cuts: statementCuts(fs,n,first,last),Path: s.Path,');
swap('func index(in Input)',`func statementCuts(fs *token.FileSet,n ast.Node,first,last int) []int{
 cuts:=map[int]bool{}
 ast.Inspect(n,func(x ast.Node)bool{if st,ok:=x.(ast.Stmt);ok{p:=fs.PositionFor(st.End()-1,false).Line;if p>=first&&p<last{cuts[p]=true}};return true})
 out:=[]int{};for k:=range cuts{out=append(out,k)};sort.Ints(out);return out
}
func index(in Input)`);
swap('if g == nil {\n\t\t\tmissing[p] = true',`if g == nil {
   if p=="unsafe" && in.Standard!=nil{return types.Unsafe,nil}
   if stdImporter!=nil {if _,ok:=in.Standard.Exports[p];ok {pkg,err:=stdImporter.Import(p);if err==nil{return pkg,nil}}}
   missing[p] = true`);
swap('conf := types.Config{Importer: Importer(check), Error:', 'conf := types.Config{Importer: Importer(check), Sizes:types.SizesFor("gc","amd64"), Error:');
swap('byObj := map[types.Object]*Entry{}',`if stdIntegrityError!=nil{return out,stdIntegrityError}
 for p:=range stdUsed{out.StandardImports=append(out.StandardImports,p)};sort.Strings(out.StandardImports)
 sort.Slice(out.Excluded,func(i,j int)bool{return out.Excluded[i].Path<out.Excluded[j].Path})
 byObj := map[types.Object]*Entry{}`);
fs.writeFileSync('cycle13/go-symbols.go',s);
let js=fs.readFileSync('app-builder/scripts/structural-index.cjs','utf8');
function repl(a,b){assert.equal(js.split(a).length,2,a);js=js.replace(a,b)}
repl('function goIndex(files,{goExecutable,goModule}){','function goIndex(files,{goExecutable,goModule,goStandard,goTarget}){');
repl('const r=spawnSync(goExecutable,[],{input:JSON.stringify({module:goModule,files:files.map(({path,text})=>({path,text}))}),','const r=spawnSync(goExecutable,[],{input:JSON.stringify({module:goModule,standard:goStandard,target:goTarget,files:files.map(({path,text})=>({path,text}))}),');
repl('function index(files,{ts,python,pythonScript,goExecutable,goModule,onGoDiagnostics}){','function index(files,{ts,python,pythonScript,goExecutable,goModule,onGoDiagnostics,goStandard,goTarget}){');
repl('goIndex(gf,{goExecutable,goModule});if(g.typeErrors||g.unresolvedImports.length)','goIndex(gf,{goExecutable,goModule,goStandard,goTarget});if(g.typeErrors||g.unresolvedImports.length||g.excluded?.length)');
repl('onGoDiagnostics({typeErrors:g.typeErrors,unresolvedImports:g.unresolvedImports})','onGoDiagnostics({typeErrors:g.typeErrors,unresolvedImports:g.unresolvedImports,...(goTarget?{excluded:g.excluded,standardImports:g.standardImports}: {})})');
repl('const e={path:sf.fileName.slice(1),key:k,name,qualified,first,last,kind,node:n,links:[]};','const cuts=new Set();function visitCuts(x){if(ts.isStatement(x)&&x!==n){const p=sf.getLineAndCharacterOfPosition(x.getEnd()-1).line+1;if(p>=first&&p<last)cuts.add(p)}ts.forEachChild(x,visitCuts)}visitCuts(n);const e={path:sf.fileName.slice(1),key:k,name,qualified,first,last,kind,node:n,links:[],cuts:[...cuts].sort((a,b)=>a-b)};');
repl("['lexical','lexical40','structural','graph'].includes(mode)","['lexical','lexical40','structural','graph','ast-chunks','ast-graph'].includes(mode)");
repl("else{for(const e of entries){for(let first=e.first;first<=e.last;first+=40)push(e.path,first,Math.min(first+39,e.last),e)}}","else{for(const e of entries){let first=e.first;while(first<=e.last){const limit=Math.min(first+39,e.last);let last=limit;if((mode==='ast-chunks'||mode==='ast-graph')&&limit<e.last){const boundaries=(e.cuts||[]).filter(n=>Number.isSafeInteger(n)&&n>=first+15&&n<=limit);if(boundaries.length)last=Math.max(...boundaries)}push(e.path,first,last,e);first=last+1}}}");
repl("if(mode==='graph')for","if(mode==='graph'||mode==='ast-graph')for");
repl('module.exports={read,index,packet,typescript,terms,goIndex};','module.exports={read,index,packet,typescript,terms,goIndex,chunks};');
fs.writeFileSync('cycle13/structural-index.cjs',js);
let py=fs.readFileSync('app-builder/scripts/python-symbols.py','utf8');
assert.ok(py.includes('n=e.pop("node");cls='));
py=py.replace('n=e.pop("node");cls=', 'n=e.pop("node");e["cuts"]=sorted({x.end_lineno for x in ast.walk(n) if isinstance(x,ast.stmt) and x is not n and e["first"]<=x.end_lineno<e["last"]});cls=');
fs.writeFileSync('cycle13/python-symbols.py',py);
