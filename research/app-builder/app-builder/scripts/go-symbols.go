// Static indexing of approved text only, using Go's standard parser and type checker.
// Unknown imports are deliberately not resolved from disk or network.
package main

import (
	"bytes"
	"crypto/sha256"
	"encoding/json"
	"fmt"
	"go/ast"
	"go/build"
	"go/importer"
	"go/parser"
	"go/token"
	"go/types"
	"io"
	"os"
	"path"
	"path/filepath"
	"regexp"
	"runtime"
	"sort"
	"strings"
)

type Source struct {
	Path string `json:"path"`
	Text string `json:"text"`
}
type Export struct {
	SHA256 string `json:"sha256"`
	Size   int64  `json:"size"`
}
type Standard struct {
	Root      string            `json:"root"`
	Toolchain string            `json:"toolchain"`
	GOOS      string            `json:"goos"`
	GOARCH    string            `json:"goarch"`
	Exports   map[string]Export `json:"exports"`
}
type Target struct {
	GOOS   string `json:"goos"`
	GOARCH string `json:"goarch"`
}
type Exclusion struct {
	Path   string `json:"path"`
	Reason string `json:"reason"`
}
type Input struct {
	Standard *Standard `json:"standard,omitempty"`
	Target   *Target   `json:"target,omitempty"`
	Module   string    `json:"module"`
	Files    []Source  `json:"files"`
}
type Link struct {
	Key  string `json:"key"`
	Kind string `json:"kind"`
}
type Entry struct {
	Cuts      []int  `json:"cuts,omitempty"`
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
	Excluded          []Exclusion `json:"excluded"`
	StandardImports   []string    `json:"standardImports"`
	Entries           []*Entry    `json:"entries"`
	TypeErrors        int         `json:"typeErrors"`
	UnresolvedImports []string    `json:"unresolvedImports"`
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
func statementCuts(fs *token.FileSet, n ast.Node, first, last int) []int {
	cuts := map[int]bool{}
	ast.Inspect(n, func(x ast.Node) bool {
		if st, ok := x.(ast.Stmt); ok {
			p := fs.PositionFor(st.End()-1, false).Line
			if p >= first && p < last {
				cuts[p] = true
			}
		}
		return true
	})
	out := []int{}
	for k := range cuts {
		out = append(out, k)
	}
	sort.Ints(out)
	return out
}
func index(in Input) (Output, error) {
	out := Output{Entries: []*Entry{}, UnresolvedImports: []string{}, Excluded: []Exclusion{}, StandardImports: []string{}}
	if in.Module == "" || strings.ContainsAny(in.Module, "\\ \r\n") || strings.HasPrefix(in.Module, "/") || len(in.Files) < 1 || len(in.Files) > 96 {
		return out, fmt.Errorf("invalid input")
	}
	fs := token.NewFileSet()
	groups := map[string]*Group{}
	seen := map[string]bool{}
	var buildCtx *build.Context
	virtual := map[string]string{}
	if in.Target != nil {
		if !(in.Target.GOOS == "windows" || in.Target.GOOS == "linux") || in.Target.GOARCH != "amd64" {
			return out, fmt.Errorf("unsupported analysis target")
		}
		ctx := build.Default
		ctx.GOOS = in.Target.GOOS
		ctx.GOARCH = in.Target.GOARCH
		ctx.CgoEnabled = false
		ctx.BuildTags = nil
		ctx.JoinPath = path.Join
		ctx.IsAbsPath = path.IsAbs
		ctx.OpenFile = func(p string) (io.ReadCloser, error) {
			v, ok := virtual[p]
			if !ok {
				return nil, fmt.Errorf("unapproved virtual file")
			}
			return io.NopCloser(strings.NewReader(v)), nil
		}
		buildCtx = &ctx
	}
	var stdImporter types.Importer
	var stdIntegrityError error
	stdUsed := map[string]bool{}
	if std := in.Standard; std != nil {
		if in.Target == nil || std.Toolchain != runtime.Version() || std.GOOS != in.Target.GOOS || std.GOARCH != in.Target.GOARCH || std.GOOS != runtime.GOOS || std.GOARCH != runtime.GOARCH || !filepath.IsAbs(std.Root) || len(std.Exports) < 1 || len(std.Exports) > 512 {
			return out, fmt.Errorf("invalid standard-library manifest/target")
		}
		digest := regexp.MustCompile("^[0-9a-f]{64}$")
		pkgName := regexp.MustCompile("^[A-Za-z0-9_][A-Za-z0-9_/.-]*$")
		var total int64
		for p, e := range std.Exports {
			if !pkgName.MatchString(p) || !digest.MatchString(e.SHA256) || e.Size <= 0 || e.Size > 16*1024*1024 {
				return out, fmt.Errorf("invalid standard export pin")
			}
			total += e.Size
		}
		if total > 160*1024*1024 {
			return out, fmt.Errorf("standard export byte cap")
		}
		stdImporter = importer.ForCompiler(fs, "gc", func(p string) (io.ReadCloser, error) {
			e, ok := std.Exports[p]
			if !ok {
				return nil, fmt.Errorf("unapproved standard import %s", p)
			}
			f := filepath.Join(std.Root, e.SHA256+".a")
			st, err := os.Lstat(f)
			if err != nil || !st.Mode().IsRegular() || st.Size() != e.Size {
				stdIntegrityError = fmt.Errorf("standard export missing or changed: %s", p)
				return nil, stdIntegrityError
			}
			h, err := os.Open(f)
			if err != nil {
				stdIntegrityError = err
				return nil, err
			}
			b, err := io.ReadAll(io.LimitReader(h, e.Size+1))
			h.Close()
			if err != nil || int64(len(b)) != e.Size || fmt.Sprintf("%x", sha256.Sum256(b)) != e.SHA256 {
				stdIntegrityError = fmt.Errorf("standard export hash mismatch: %s", p)
				return nil, stdIntegrityError
			}
			stdUsed[p] = true
			return io.NopCloser(bytes.NewReader(b)), nil
		})
	}
	for _, s := range in.Files {
		if path.Clean(s.Path) != s.Path || strings.HasPrefix(s.Path, "../") || strings.HasPrefix(s.Path, "/") || strings.Contains(s.Path, "\\") || !strings.HasSuffix(s.Path, ".go") || seen[strings.ToLower(s.Path)] {
			return out, fmt.Errorf("invalid path")
		}
		seen[strings.ToLower(s.Path)] = true
		if buildCtx != nil {
			virtual[s.Path] = s.Text
			ok, err := buildCtx.MatchFile(path.Dir(s.Path), path.Base(s.Path))
			if err != nil {
				return out, err
			}
			if !ok {
				out.Excluded = append(out.Excluded, Exclusion{s.Path, "build-constraint"})
				continue
			}
		}
		f, err := parser.ParseFile(fs, s.Path, s.Text, parser.ParseComments|parser.SkipObjectResolution)
		if err != nil {
			return out, err
		}
		if buildCtx != nil {
			cgo := false
			for _, im := range f.Imports {
				if im.Path.Value == "\"C\"" {
					cgo = true
				}
			}
			if cgo {
				out.Excluded = append(out.Excluded, Exclusion{s.Path, "cgo-disabled"})
				continue
			}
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
			out.Entries = append(out.Entries, &Entry{Cuts: statementCuts(fs, n, first, last), Path: s.Path, Key: fmt.Sprintf("%s::%s@%d", s.Path, q, first), Name: id.Name, Qualified: q, First: first, Last: last, Kind: k, Links: []Link{}, node: n, ident: id, group: g})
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
			if p == "unsafe" && in.Standard != nil {
				return types.Unsafe, nil
			}
			if stdImporter != nil {
				if _, ok := in.Standard.Exports[p]; ok {
					pkg, err := stdImporter.Import(p)
					if err == nil {
						return pkg, nil
					}
				}
			}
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
		conf := types.Config{Importer: Importer(check), Sizes: types.SizesFor("gc", "amd64"), Error: func(error) { out.TypeErrors++ }}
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
	if stdIntegrityError != nil {
		return out, stdIntegrityError
	}
	for p := range stdUsed {
		out.StandardImports = append(out.StandardImports, p)
	}
	sort.Strings(out.StandardImports)
	sort.Slice(out.Excluded, func(i, j int) bool { return out.Excluded[i].Path < out.Excluded[j].Path })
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
