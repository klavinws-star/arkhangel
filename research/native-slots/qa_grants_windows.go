//go:build windows

package slots

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"os"
	"regexp"
)

// RootPin is a local QA approval fingerprint, not a credential. It binds
// a volume, directory ID and normalized volume GUID path. File IDs may be
// reused after deletion; this is not a permanent security boundary.
func (r *QARoot) RootPin() (string, error) {
	if len(r.handles) == 0 || r.anchor == nil {
		return "", fmt.Errorf("closed root")
	}
	id := r.ids[len(r.ids)-1]
	raw, e := json.Marshal([]any{"qa-root-v1", id.Volume, id.ID, r.physical})
	if e != nil {
		return "", e
	}
	sum := sha256.Sum256(raw)
	return hex.EncodeToString(sum[:]), nil
}

var pinPattern = regexp.MustCompile(`^[a-f0-9]{64}$`)

func (reg *QARootRegistry) RegisterPinned(path, pin string) (*QARoot, error) {
	if !pinPattern.MatchString(pin) {
		return nil, fmt.Errorf("explicit root pin required")
	}
	r, e := reg.Register(path)
	if e != nil {
		return nil, e
	}
	actual, e := r.RootPin()
	if e != nil || actual != pin {
		r.close()
		reg.roots = reg.roots[:len(reg.roots)-1]
		return nil, fmt.Errorf("root approval mismatch")
	}
	r.pinned = true
	return r, nil
}

// CreateReport exclusively creates one fixed-format report within the
// held root. No caller-supplied output path, overwrite, deletion or retry.
// On any post-create failure the file may exist: leave it for reconciliation.
func (r *QARoot) CreateReport(dispatch string, files []FileDigest) (FileDigest, error) {
	var zero FileDigest
	if len(r.handles) == 0 || r.anchor == nil || !r.pinned || !pinPattern.MatchString(dispatch) || len(files) < 1 || len(files) > 4 {
		return zero, fmt.Errorf("invalid report")
	}
	for _, f := range files {
		if _, e := safeRelative(f.Name); e != nil || f.Bytes < 0 || f.Bytes > 16777216 || !pinPattern.MatchString(f.SHA256) {
			return zero, fmt.Errorf("invalid digest")
		}
	}
	name := "report-" + dispatch[:52] + ".json"
	data, e := json.MarshalIndent(struct {
		Version  int          `json:"version"`
		Dispatch string       `json:"dispatchId"`
		Files    []FileDigest `json:"files"`
	}{1, dispatch, files}, "", "  ")
	if e != nil {
		return zero, e
	}
	data = append(data, '\n')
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
	closeErr := f.Close()
	if e != nil {
		return zero, e
	}
	if closeErr != nil {
		return zero, closeErr
	}
	got, e := r.Digest(name)
	want := sha256.Sum256(data)
	if e != nil || got.Bytes != int64(len(data)) || got.SHA256 != hex.EncodeToString(want[:]) {
		return zero, fmt.Errorf("report readback unconfirmed")
	}
	return got, nil
}
