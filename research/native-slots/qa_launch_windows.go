//go:build windows

package slots

import (
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"io"
	"os"
	"path/filepath"
)

// HoldQAExecutable is a trusted local bootstrap primitive. It pins the
// existing executable and ancestor directory handles until Close. It is
// not an executable allowlist, signature verifier or hostile-user sandbox.
type QAExecutable struct {
	registry QARootRegistry
	file     *os.File
	Path     string
}

func (g *QAExecutable) Close() {
	if g.file != nil {
		_ = g.file.Close()
		g.file = nil
	}
	g.registry.Close()
}
func HoldQAExecutable(path, pin string) (*QAExecutable, error) {
	if !pinPattern.MatchString(pin) || filepath.Ext(path) != ".exe" || filepath.Clean(path) != path || !filepath.IsAbs(path) {
		return nil, fmt.Errorf("canonical exe and pin required")
	}
	g := &QAExecutable{Path: path}
	fail := func(e error) (*QAExecutable, error) { g.Close(); return nil, e }
	root, e := g.registry.Register(filepath.Dir(path))
	if e != nil {
		return fail(e)
	}
	f, id, e := openQAIdentity(path)
	if e != nil {
		return fail(e)
	}
	g.file = f
	if !id.SingleRegularFile() {
		return fail(fmt.Errorf("unsafe executable identity"))
	}
	stat, e := f.Stat()
	if e != nil {
		return fail(e)
	}
	anchored, e := root.anchor.Stat(filepath.Base(path))
	if e != nil || !os.SameFile(stat, anchored) || !stat.Mode().IsRegular() || stat.Size() < 1 || stat.Size() > 64*1024*1024 {
		return fail(fmt.Errorf("executable identity or size invalid"))
	}
	h := sha256.New()
	n, e := io.Copy(h, io.LimitReader(f, 64*1024*1024+1))
	if e != nil || n != stat.Size() || hex.EncodeToString(h.Sum(nil)) != pin {
		return fail(fmt.Errorf("held executable hash mismatch"))
	}
	return g, nil
}
