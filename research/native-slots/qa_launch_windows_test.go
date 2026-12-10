//go:build windows

package slots

import (
	"crypto/sha256"
	"fmt"
	"os"
	"path/filepath"
	"testing"
)

func TestQAExecutableHeld(t *testing.T) {
	base := t.TempDir()
	dir := filepath.Join(base, "bin")
	if e := os.Mkdir(dir, 0700); e != nil {
		t.Fatal(e)
	}
	p := filepath.Join(dir, "fixture.exe")
	data := []byte("synthetic hash fixture")
	if e := os.WriteFile(p, data, 0600); e != nil {
		t.Fatal(e)
	}
	pin := fmt.Sprintf("%x", sha256.Sum256(data))
	g, e := HoldQAExecutable(p, pin)
	if e != nil {
		t.Fatal(e)
	}
	defer g.Close()
	if e = os.WriteFile(p, []byte("replacement"), 0600); e == nil {
		t.Fatal("write allowed")
	}
	if e = os.Rename(p, p+".old"); e == nil {
		t.Fatal("file rename allowed")
	}
	if e = os.Rename(dir, dir+"-old"); e == nil {
		t.Fatal("parent rename allowed")
	}
	g.Close()
	if e = os.Link(p, filepath.Join(dir, "alias.exe")); e != nil {
		t.Fatal(e)
	}
	if g, e = HoldQAExecutable(p, pin); e == nil {
		g.Close()
		t.Fatal("hardlink allowed")
	}
}
