//go:build windows

package slots

import (
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"strings"
	"unicode/utf8"
)

type TreeMember struct {
	Name string `json:"name"`
	Hash string `json:"hash"`
	Body []byte `json:"body"`
}

// A bounded tree in a newly created child directory. Never replace or delete.
// Verification holds the child and every file handle until all hashes and
// directory membership have been checked. No guarantee after handles close.
func (r *QARoot) ProjectTree(treeID string, members []TreeMember, create bool) ([]FileDigest, error) {
	if !r.pinned || r.anchor == nil || !pinPattern.MatchString(treeID) || len(members) < 1 || len(members) > 8 {
		return nil, fmt.Errorf("invalid tree")
	}
	seen := map[string]bool{}
	for _, m := range members {
		p, e := safeRelative(m.Name)
		sum := sha256.Sum256(m.Body)
		key := strings.ToLower(m.Name)
		if e != nil || len(p) != 1 || seen[key] || strings.HasPrefix(key, "v-") || len(m.Body) > editLimit || !utf8.Valid(m.Body) || hex.EncodeToString(sum[:]) != m.Hash {
			return nil, fmt.Errorf("invalid tree member")
		}
		seen[key] = true
	}
	folder := "tree-" + treeID[:48]
	if create {
		if e := r.anchor.Mkdir(folder, 0700); e != nil {
			return nil, e
		}
	}
	held, id, e := openQAIdentity(filepath.Join(r.path, folder))
	if e != nil {
		return nil, e
	}
	defer held.Close()
	if !id.Directory || id.Volume != r.ids[len(r.ids)-1].Volume {
		return nil, fmt.Errorf("invalid tree folder")
	}
	child, e := r.anchor.OpenRoot(folder)
	if e != nil {
		return nil, e
	}
	defer child.Close()
	a, e := held.Stat()
	if e != nil {
		return nil, e
	}
	b, e := child.Stat(".")
	if e != nil || !os.SameFile(a, b) {
		return nil, fmt.Errorf("tree identity changed")
	}
	if create {
		for _, m := range members {
			f, e := child.OpenFile(m.Name, os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0600)
			if e != nil {
				return nil, e
			}
			n, e := f.Write(m.Body)
			if e == nil && n != len(m.Body) {
				e = io.ErrShortWrite
			}
			if e == nil {
				e = f.Sync()
			}
			ce := f.Close()
			if e != nil {
				return nil, e
			}
			if ce != nil {
				return nil, ce
			}
		}
	}
	var files []*os.File
	defer func() {
		for _, f := range files {
			f.Close()
		}
	}()
	out := make([]FileDigest, 0, len(members))
	for _, m := range members {
		f, identity, e := openQAIdentity(filepath.Join(r.path, folder, m.Name))
		if e != nil {
			return nil, e
		}
		files = append(files, f)
		if !identity.SingleRegularFile() || identity.Volume != id.Volume {
			return nil, fmt.Errorf("unsafe member")
		}
		st, e := f.Stat()
		if e != nil {
			return nil, e
		}
		other, e := child.Stat(m.Name)
		if e != nil || !os.SameFile(st, other) || st.Size() != int64(len(m.Body)) {
			return nil, fmt.Errorf("member identity or size mismatch")
		}
		h := sha256.New()
		n, e := io.Copy(h, io.LimitReader(f, editLimit+1))
		digest := hex.EncodeToString(h.Sum(nil))
		if e != nil || n != st.Size() || digest != m.Hash {
			return nil, fmt.Errorf("tree member digest mismatch")
		}
		out = append(out, FileDigest{Name: m.Name, Bytes: n, SHA256: digest})
	}
	listing, e := child.Open(".")
	if e != nil {
		return nil, e
	}
	defer listing.Close()
	entries, e := listing.ReadDir(-1)
	if e != nil || len(entries) != len(members) {
		return nil, fmt.Errorf("unexpected tree members")
	}
	for _, entry := range entries {
		if !seen[strings.ToLower(entry.Name())] || entry.IsDir() {
			return nil, fmt.Errorf("unexpected tree entry")
		}
	}
	return out, nil
}
