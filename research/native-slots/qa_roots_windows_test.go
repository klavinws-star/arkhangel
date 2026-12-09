//go:build windows

package slots

import (
	"crypto/sha256"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
)

func TestQARegisteredRoot(t *testing.T) {
	base := t.TempDir()
	root := filepath.Join(base, "root")
	sub := filepath.Join(root, "sub")
	outside := filepath.Join(base, "outside")
	for _, p := range []string{sub, outside, filepath.Join(outside, "nested")} {
		if e := os.MkdirAll(p, 0700); e != nil {
			t.Fatal(e)
		}
	}
	data := []byte("ARKHANGEL inventory proof\n")
	for _, p := range []string{filepath.Join(sub, "report.txt"), filepath.Join(outside, "secret.txt")} {
		if e := os.WriteFile(p, data, 0600); e != nil {
			t.Fatal(e)
		}
	}
	if e := os.Link(filepath.Join(outside, "secret.txt"), filepath.Join(root, "alias.txt")); e != nil {
		t.Fatal(e)
	}
	link := filepath.Join(root, "junction")
	if out, e := exec.Command("cmd.exe", "/d", "/c", "mklink", "/J", link, outside).CombinedOutput(); e != nil {
		t.Fatal(e, string(out))
	}
	defer os.Remove(link)
	reg := &QARootRegistry{}
	defer reg.Close()
	r, e := reg.Register(root)
	if e != nil {
		t.Fatal(e)
	}
	for _, p := range []string{root, filepath.Join(base, strings.ToUpper(filepath.Base(root))), sub, base, filepath.Join(root, "junction"), filepath.Join(link, "nested")} {
		if _, e := reg.Register(p); e == nil {
			t.Fatal("overlap/reparse accepted", p)
		}
	}
	for _, p := range []string{"../outside/secret.txt", "junction/secret.txt", "alias.txt", "sub/../alias.txt", "C:/test.txt", "sub/report.txt:stream", "NUL", "sub\\report.txt"} {
		if _, e := r.Digest(p); e == nil {
			t.Fatal("unsafe path accepted", p)
		}
	}
	if _, e := reg.Register(outside); e != nil {
		t.Fatal("disjoint root denied", e)
	}
	got, e := r.Digest("sub/report.txt")
	if e != nil || got.SHA256 != fmt.Sprintf("%x", sha256.Sum256(data)) || got.Bytes != int64(len(data)) {
		t.Fatal(got, e)
	}
	if e = os.Rename(root, filepath.Join(base, "renamed")); e == nil {
		t.Fatal("registered root rename accepted")
	}
	reg.Close()
	if _, e = r.Digest("sub/report.txt"); e == nil {
		t.Fatal("closed root usable")
	}
	if _, e = reg.Register(filepath.Join(link, "nested")); e == nil {
		t.Fatal("parent junction accepted")
	}
}
