//go:build ignore

package main
import("go/parser";"go/token";"go/ast";"crypto/sha256";"fmt";"encoding/json";"os";"path/filepath";"strings")
type Symbol struct{Name string `json:"name"`;Line int `json:"line"`;End int `json:"end"`}
type File struct{Path string `json:"path"`;SHA string `json:"sha256"`;Symbols []Symbol `json:"symbols"`;Imports []string `json:"imports"`}
func main(){if len(os.Args)!=3{panic("repo-map <delta source directory> <output>")};dir:=os.Args[1];names:=[]string{"core.go","main.go","core_test.go","worker_test.go"};out:=[]File{};for _,name:=range names{raw,e:=os.ReadFile(filepath.Join(dir,name));if e!=nil{panic(e)};fs:=token.NewFileSet();f,e:=parser.ParseFile(fs,name,raw,0);if e!=nil{panic(e)};item:=File{Path:"apps/delta/"+name,SHA:fmt.Sprintf("%x",sha256.Sum256(raw)),Symbols:[]Symbol{},Imports:[]string{}};for _,im:=range f.Imports{item.Imports=append(item.Imports,strings.Trim(im.Path.Value,"\""))};for _,d:=range f.Decls{if fn,ok:=d.(*ast.FuncDecl);ok{item.Symbols=append(item.Symbols,Symbol{fn.Name.Name,fs.Position(fn.Pos()).Line,fs.Position(fn.End()).Line})}};out=append(out,item)};raw,e:=json.MarshalIndent(out,"","  ");if e!=nil{panic(e)};if e=os.WriteFile(os.Args[2],raw,0600);e!=nil{panic(e)};fmt.Println("AST map: four source files; exact SHA256 and function ranges") }
