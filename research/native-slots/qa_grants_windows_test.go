//go:build windows

package slots

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestQAPinnedRootAndExclusiveReport(t *testing.T) {
	base := t.TempDir()
	root := filepath.Join(base, "approved")
	if e := os.Mkdir(root, 0700); e != nil {
		t.Fatal(e)
	}
	if e := os.WriteFile(filepath.Join(root, "input.txt"), []byte("engineering evidence"), 0600); e != nil {
		t.Fatal(e)
	}
	reg := &QARootRegistry{}
	defer reg.Close()
	r, e := reg.Register(root)
	if e != nil {
		t.Fatal(e)
	}
	if _, e := r.CreateReport(strings.Repeat("b", 64), []FileDigest{{Name: "input.txt", Bytes: 1, SHA256: strings.Repeat("a", 64)}}); e == nil {
		t.Fatal("unapproved root write")
	}
	pin, e := r.RootPin()
	if e != nil {
		t.Fatal(e)
	}
	reg.Close()
	r, e = reg.RegisterPinned(root, pin)
	if e != nil {
		t.Fatal(e)
	}
	f, e := r.Digest("input.txt")
	if e != nil {
		t.Fatal(e)
	}
	dispatch := strings.Repeat("a", 64)
	report, e := r.CreateReport(dispatch, []FileDigest{f})
	if e != nil {
		t.Fatal(e)
	}
	if report.Name != "report-"+dispatch[:52]+".json" {
		t.Fatal(report)
	}
	original, e := os.ReadFile(filepath.Join(root, report.Name))
	if e != nil {
		t.Fatal(e)
	}
	if _, e = r.CreateReport(dispatch, []FileDigest{f}); e == nil {
		t.Fatal("overwrite accepted")
	}
	after, e := os.ReadFile(filepath.Join(root, report.Name))
	if e != nil || string(after) != string(original) {
		t.Fatal("report changed")
	}
	reg.Close()
	if e = os.Rename(root, filepath.Join(base, "old")); e != nil {
		t.Fatal(e)
	}
	if e = os.Mkdir(root, 0700); e != nil {
		t.Fatal(e)
	}
	if _, e = reg.RegisterPinned(root, pin); e == nil {
		t.Fatal("replacement accepted")
	}
	if _, e = reg.RegisterPinned(root, ""); e == nil {
		t.Fatal("missing approval accepted")
	}
	entries, e := os.ReadDir(root)
	if e != nil || len(entries) != 0 {
		t.Fatal("replacement modified", e)
	}
}
