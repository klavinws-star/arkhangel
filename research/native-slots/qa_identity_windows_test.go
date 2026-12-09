//go:build windows

package slots

import (
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"testing"
)

func TestQAIdentityAliasesAndReplacement(t *testing.T) {
	d := t.TempDir()
	p := filepath.Join(d, "sample.txt")
	alias := filepath.Join(d, "alias.txt")
	if e := os.WriteFile(p, []byte("original"), 0600); e != nil {
		t.Fatal(e)
	}
	f, a, e := openQAIdentity(p)
	if e != nil {
		t.Fatal(e)
	}
	if !a.SingleRegularFile() {
		f.Close()
		t.Fatal("expected single file")
	}
	g, b, e := openQAIdentity(filepath.Join(d, "SAMPLE.TXT"))
	if e != nil {
		f.Close()
		t.Fatal(e)
	}
	if !a.SameFile(b) {
		g.Close()
		f.Close()
		t.Fatal("case identity differs")
	}
	g.Close()
	if e = os.Rename(p, filepath.Join(d, "held.txt")); e == nil {
		f.Close()
		t.Fatal("rename succeeded while handle held")
	}
	raw, e := io.ReadAll(f)
	f.Close()
	if e != nil || string(raw) != "original" {
		t.Fatal(raw, e)
	}
	if e = os.Link(p, alias); e != nil {
		t.Fatal(e)
	}
	f, a, e = openQAIdentity(p)
	if e != nil {
		t.Fatal(e)
	}
	g, b, e = openQAIdentity(alias)
	if e != nil {
		f.Close()
		t.Fatal(e)
	}
	if !a.SameFile(b) || a.SingleRegularFile() || b.SingleRegularFile() {
		t.Error("hardlink not recognized")
	}
	g.Close()
	f.Close()
	if e = os.Remove(alias); e != nil {
		t.Fatal(e)
	}
	if e = os.Rename(p, filepath.Join(d, "old.txt")); e != nil {
		t.Fatal(e)
	}
	if e = os.WriteFile(p, []byte("replacement"), 0600); e != nil {
		t.Fatal(e)
	}
	f, b, e = openQAIdentity(p)
	if e != nil {
		t.Fatal(e)
	}
	defer f.Close()
	if a.SameFile(b) {
		t.Fatal("replacement reused identity while old file exists")
	}
}
func TestQAIdentityDirectoryAndJunction(t *testing.T) {
	d := t.TempDir()
	sub := filepath.Join(d, "child")
	link := filepath.Join(d, "junction")
	if e := os.Mkdir(sub, 0700); e != nil {
		t.Fatal(e)
	}
	f, a, e := openQAIdentity(d)
	if e != nil {
		t.Fatal(e)
	}
	f.Close()
	f, b, e := openQAIdentity(sub)
	if e != nil {
		t.Fatal(e)
	}
	f.Close()
	if !a.Directory || !b.Directory || a.SameFile(b) {
		t.Fatal("directory identity invalid")
	}
	cmd := exec.Command("cmd.exe", "/d", "/c", "mklink", "/J", link, sub)
	if out, e := cmd.CombinedOutput(); e != nil {
		t.Fatalf("junction fixture not created: %v %s", e, out)
	}
	defer os.Remove(link)
	if f, _, e := openQAIdentity(link); e == nil {
		f.Close()
		t.Fatal("junction accepted")
	}
}
