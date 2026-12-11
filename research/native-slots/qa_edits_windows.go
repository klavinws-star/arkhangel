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
)

const editLimit = 64 * 1024

// ReadEdit reads a small, single-link file while the root and file are held.
// Flat names only. This is a separate owner-only backend, not inventory v2.
func (r *QARoot) ReadEdit(name string) ([]byte, error) {
	if !r.pinned || r.anchor == nil {
		return nil, fmt.Errorf("pinned root required")
	}
	parts, e := safeRelative(name)
	if e != nil || len(parts) != 1 {
		return nil, fmt.Errorf("flat file required")
	}
	f, id, e := openQAIdentity(filepath.Join(r.path, name))
	if e != nil {
		return nil, e
	}
	defer f.Close()
	if !id.SingleRegularFile() || id.Volume != r.ids[len(r.ids)-1].Volume {
		return nil, fmt.Errorf("unsafe edit input")
	}
	st, e := f.Stat()
	if e != nil {
		return nil, e
	}
	other, e := r.anchor.Stat(name)
	if e != nil || !os.SameFile(st, other) || !st.Mode().IsRegular() || st.Size() > editLimit {
		return nil, fmt.Errorf("edit input differs or exceeds limit")
	}
	data, e := io.ReadAll(io.LimitReader(f, editLimit+1))
	if e != nil || int64(len(data)) != st.Size() {
		return nil, fmt.Errorf("incomplete read")
	}
	return data, nil
}

// CreateEdit creates a new revision object only, never replaces any file.
// Any ambiguous result remains on disk for explicit reconciliation.
func (r *QARoot) CreateEdit(name string, data []byte) (FileDigest, error) {
	var zero FileDigest
	if !r.pinned || r.anchor == nil || len(data) > editLimit || !strings.HasPrefix(name, "v-") || !strings.HasSuffix(name, ".txt") {
		return zero, fmt.Errorf("invalid revision")
	}
	parts, e := safeRelative(name)
	if e != nil || len(parts) != 1 {
		return zero, fmt.Errorf("flat revision required")
	}
	f, e := r.anchor.OpenFile(name, os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0600)
	if e != nil {
		return zero, e
	}
	n, e := f.Write(data)
	if e == nil && n != len(data) {
		e = io.ErrShortWrite
	}
	if e == nil {
		e = f.Sync()
	}
	ce := f.Close()
	if e != nil {
		return zero, e
	}
	if ce != nil {
		return zero, ce
	}
	got, e := r.ReadEdit(name)
	sum := sha256.Sum256(data)
	actual := sha256.Sum256(got)
	if e != nil || len(got) != len(data) || actual != sum {
		return zero, fmt.Errorf("revision readback unconfirmed")
	}
	return FileDigest{Name: name, Bytes: int64(len(got)), SHA256: hex.EncodeToString(actual[:])}, nil
}

// ExportEdit writes one approved flat filename in a new directory. No replace,
// deletion, or reuse of a partly created destination.
func (r *QARoot) ExportEdit(exportID, name string, data []byte) (FileDigest, error) {
	var zero FileDigest
	if !r.pinned || r.anchor == nil || len(data) > editLimit || !pinPattern.MatchString(exportID) {
		return zero, fmt.Errorf("invalid export")
	}
	parts, e := safeRelative(name)
	if e != nil || len(parts) != 1 || strings.HasPrefix(strings.ToLower(name), "v-") {
		return zero, fmt.Errorf("invalid export name")
	}
	folder := "export-" + exportID[:48]
	if e = r.anchor.Mkdir(folder, 0700); e != nil {
		return zero, e
	}
	held, id, e := openQAIdentity(filepath.Join(r.path, folder))
	if e != nil {
		return zero, e
	}
	defer held.Close()
	if !id.Directory || id.Volume != r.ids[len(r.ids)-1].Volume {
		return zero, fmt.Errorf("unsafe export folder")
	}
	child, e := r.anchor.OpenRoot(folder)
	if e != nil {
		return zero, e
	}
	defer child.Close()
	a, e := held.Stat()
	if e != nil {
		return zero, e
	}
	b, e := child.Stat(".")
	if e != nil || !os.SameFile(a, b) {
		return zero, fmt.Errorf("export folder identity changed")
	}
	f, e := child.OpenFile(name, os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0600)
	if e != nil {
		return zero, e
	}
	n, e := f.Write(data)
	if e == nil && n != len(data) {
		e = io.ErrShortWrite
	}
	if e == nil {
		e = f.Sync()
	}
	ce := f.Close()
	if e != nil {
		return zero, e
	}
	if ce != nil {
		return zero, ce
	}
	// Independent guarded open; no assertion from the write handle alone.
	got, e := r.Digest(folder + "/" + name)
	sum := sha256.Sum256(data)
	if e != nil || got.Bytes != int64(len(data)) || got.SHA256 != hex.EncodeToString(sum[:]) {
		return zero, fmt.Errorf("export readback unconfirmed")
	}
	return got, nil
}
