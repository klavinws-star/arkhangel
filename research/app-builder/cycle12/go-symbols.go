// Static indexing of approved text only, using Go's standard parser and type checker.
// Unknown imports are deliberately not resolved from disk or network.
package main

import (
	"encoding/json"
	"fmt"
	"go/ast"
	"go/parser"
	"go/token"
	"go/types"
	"io"
	"os"
	"path"
	"sort"
	"strings"
)

type Source struct {
	Path string `json:"path"`
	Text string `json:"text"`
}
type Input struct {
	Module string   `json:"module"`
	Files  []Source `json:"files"`
}
type Link struct {
	Key  string `json:"key"`
	Kind string `json:"kind"`
}
type Entry struct {
	Path      string `json:"path"`
	Key       string `json:"key"`
	Name      string `json:"name"`
	Qualified string `json:"qualified"`
	First     int    `json:"first"`
	Last      int    `json:"last"`
	Kind      string `json:"kind"`
	Links     []Link `json:"links"`
	node      ast.Node
	ident     *ast.Ident
	group     *Group
}
type Group struct {
	files    []*ast.File
	info     *types.Info
	pkg      *types.Package
	checking bool
}
type Output struct {
	Entries           []*Entry `json:"entries"`
	TypeErrors        int      `json:"typeErrors"`
	UnresolvedImports []string `json:"unresolvedImports"`
}
type Importer func(string) (*types.Package, error)

func (f Importer) Import(p string) (*types.Package, error) { return f(p) }
func receiver(e ast.Expr) string {
	switch v := e.(type) {
	case *ast.Ident:
		return v.Name
	case *ast.StarExpr:
		return receiver(v.X)
	case *ast.IndexExpr:
		return receiver(v.X)
	case *ast.IndexListExpr:
		return receiver(v.X)
	case *ast.ParenExpr:
		return receiver(v.X)
	}
	return "?"
}
func index(in Input) (Output, error) {
	out := Output{Entries: []*Entry{}, UnresolvedImports: []string{}}
	if in.Module == "" || strings.ContainsAny(in.Module, "\\ \r\n") || strings.HasPrefix(in.Module, "/") || len(in.Files) < 1 || len(in.Files) > 96 {
		return out, fmt.Errorf("invalid input")
	}
	fs := token.NewFileSet()
	groups := map[string]*Group{}
	seen := map[string]bool{}
	for _, s := range in.Files {
		if path.Clean(s.Path) != s.Path || strings.HasPrefix(s.Path, "../") || strings.HasPrefix(s.Path, "/") || strings.Contains(s.Path, "\\") || !strings.HasSuffix(s.Path, ".go") || seen[strings.ToLower(s.Path)] {
			return out, fmt.Errorf("invalid path")
		}
		seen[strings.ToLower(s.Path)] = true
		f, err := parser.ParseFile(fs, s.Path, s.Text, parser.ParseComments|parser.SkipObjectResolution)
		if err != nil {
			return out, err
		}
		gp := in.Module
		if d := path.Dir(s.Path); d != "." {
			gp += "/" + d
		}
		if strings.HasSuffix(f.Name.Name, "_test") {
			gp += "_test"
		}
		g := groups[gp]
		if g == nil {
			g = &Group{}
			groups[gp] = g
		}
		g.files = append(g.files, f)
		add := func(id *ast.Ident, q, k string, n ast.Node, start token.Pos) {
			first := fs.PositionFor(start, false).Line
			last := fs.PositionFor(n.End()-1, false).Line
			out.Entries = append(out.Entries, &Entry{Path: s.Path, Key: fmt.Sprintf("%s::%s@%d", s.Path, q, first), Name: id.Name, Qualified: q, First: first, Last: last, Kind: k, Links: []Link{}, node: n, ident: id, group: g})
		}
		for _, decl := range f.Decls {
			switch n := decl.(type) {
			case *ast.FuncDecl:
				q := n.Name.Name
				if n.Recv != nil && len(n.Recv.List) > 0 {
					q = receiver(n.Recv.List[0].Type) + "." + q
				}
				k := "function"
				if strings.HasSuffix(s.Path, "_test.go") && (strings.HasPrefix(q, "Test") || strings.HasPrefix(q, "Benchmark") || strings.HasPrefix(q, "Example")) {
					k = "test"
				}
				add(n.Name, q, k, n, n.Pos())
			case *ast.GenDecl:
				for _, spec := range n.Specs {
					switch v := spec.(type) {
					case *ast.TypeSpec:
						add(v.Name, v.Name.Name, "type", v, v.Pos())
					case *ast.ValueSpec:
						for _, id := range v.Names {
							if id.Name != "_" {
								add(id, id.Name, "assignment", v, v.Pos())
							}
						}
					}
				}
			}
		}
	}
	if len(out.Entries) > 10000 {
		return out, fmt.Errorf("symbol limit")
	}
	missing := map[string]bool{}
	var check func(string) (*types.Package, error)
	check = func(p string) (*types.Package, error) {
		g := groups[p]
		if g == nil {
			missing[p] = true
			return nil, fmt.Errorf("import outside approved snapshot")
		}
		if g.checking {
			return nil, fmt.Errorf("import cycle")
		}
		if g.pkg != nil {
			return g.pkg, nil
		}
		g.checking = true
		defer func() { g.checking = false }()
		g.info = &types.Info{Defs: map[*ast.Ident]types.Object{}, Uses: map[*ast.Ident]types.Object{}}
		conf := types.Config{Importer: Importer(check), Error: func(error) { out.TypeErrors++ }}
		pkg, err := conf.Check(p, fs, g.files, g.info)
		g.pkg = pkg
		if pkg != nil {
			return pkg, nil
		}
		return nil, err
	}
	paths := []string{}
	for p := range groups {
		paths = append(paths, p)
	}
	sort.Strings(paths)
	for _, p := range paths {
		_, _ = check(p)
	}
	byObj := map[types.Object]*Entry{}
	for _, e := range out.Entries {
		if e.group.info != nil {
			if obj := e.group.info.Defs[e.ident]; obj != nil {
				byObj[obj] = e
			}
		}
	}
	for _, e := range out.Entries {
		if e.group.info == nil {
			continue
		}
		found := map[string]bool{}
		ast.Inspect(e.node, func(n ast.Node) bool {
			if id, ok := n.(*ast.Ident); ok {
				if to := byObj[e.group.info.Uses[id]]; to != nil && to != e {
					found[to.Key] = true
				}
			}
			return true
		})
		for k := range found {
			e.Links = append(e.Links, Link{k, "go-types-declaration"})
		}
		sort.Slice(e.Links, func(i, j int) bool { return e.Links[i].Key < e.Links[j].Key })
	}
	for p := range missing {
		out.UnresolvedImports = append(out.UnresolvedImports, p)
	}
	sort.Strings(out.UnresolvedImports)
	sort.Slice(out.Entries, func(i, j int) bool {
		a, b := out.Entries[i], out.Entries[j]
		if a.Path != b.Path {
			return a.Path < b.Path
		}
		if a.First != b.First {
			return a.First < b.First
		}
		return a.Key < b.Key
	})
	return out, nil
}
func main() {
	b, err := io.ReadAll(io.LimitReader(os.Stdin, 4*1024*1024+1))
	if err != nil || len(b) > 4*1024*1024 {
		fmt.Fprintln(os.Stderr, "invalid input size")
		os.Exit(1)
	}
	var in Input
	if err = json.Unmarshal(b, &in); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
	out, err := index(in)
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
	if err = json.NewEncoder(os.Stdout).Encode(out); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}
