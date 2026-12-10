//go:build windows

package slots

import (
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"syscall"
	"unsafe"
)

// QA only: short-lived, read-only registry for owner-selected local roots.
// Hold ancestor handles while resolving each strict relative component.
// No general sandbox, no write API, no untrusted absolute paths.
type QARoot struct {
	path     string
	anchor   *os.Root
	physical string
	pinned   bool
	handles  []*os.File
	ids      []QAIdentity
}
type QARootRegistry struct{ roots []*QARoot }
type FileDigest struct {
	Name   string `json:"name"`
	Bytes  int64  `json:"bytes"`
	SHA256 string `json:"sha256"`
}

var safeComponent = regexp.MustCompile(`^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$`)
var deviceName = regexp.MustCompile(`(?i)^(con|prn|aux|nul|com[0-9]|lpt[0-9])(?:\.|$)`)

func safeRelative(name string) ([]string, error) {
	parts := strings.Split(name, "/")
	if len(parts) > 8 {
		return nil, fmt.Errorf("path too deep")
	}
	for _, p := range parts {
		if !safeComponent.MatchString(p) || strings.HasSuffix(p, ".") || deviceName.MatchString(p) {
			return nil, fmt.Errorf("invalid relative component")
		}
	}
	return parts, nil
}
func (r *QARoot) close() {
	if r.anchor != nil {
		_ = r.anchor.Close()
		r.anchor = nil
	}
	for i := len(r.handles) - 1; i >= 0; i-- {
		_ = r.handles[i].Close()
	}
	r.handles = nil
}
func (reg *QARootRegistry) Close() {
	for _, r := range reg.roots {
		r.close()
	}
	reg.roots = nil
}
func (reg *QARootRegistry) Register(path string) (*QARoot, error) {
	vol := filepath.VolumeName(path)
	if len(vol) != 2 || vol[1] != ':' || !filepath.IsAbs(path) || filepath.Clean(path) != path || len(path) <= 3 {
		return nil, fmt.Errorf("explicit local directory required")
	}
	drive, e := syscall.UTF16PtrFromString(vol + "\\")
	if e != nil {
		return nil, e
	}
	// DRIVE_FIXED only, reject UNC/device namespace and network roots.
	kind, _, _ := syscall.NewLazyDLL("kernel32.dll").NewProc("GetDriveTypeW").Call(uintptr(unsafe.Pointer(drive)))
	if kind != 3 {
		return nil, fmt.Errorf("fixed drive required")
	}
	r := &QARoot{path: path}
	fail := func(e error) (*QARoot, error) { r.close(); return nil, e }
	cur := vol + "\\"
	for _, p := range strings.Split(path[3:], "\\") {
		if p == "" || p == "." || p == ".." || strings.ContainsAny(p, ":/") || strings.HasSuffix(p, ".") || strings.HasSuffix(p, " ") {
			return fail(fmt.Errorf("unsafe root component"))
		}
		cur = filepath.Join(cur, p)
		f, id, e := openQAIdentity(cur)
		if e != nil {
			return fail(e)
		}
		r.handles = append(r.handles, f)
		r.ids = append(r.ids, id)
		if !id.Directory {
			return fail(fmt.Errorf("root ancestor not directory"))
		}
	}
	anchor, e := os.OpenRoot(path)
	if e != nil {
		return fail(e)
	}
	r.anchor = anchor
	anchored, e := anchor.Stat(".")
	if e != nil {
		return fail(e)
	}
	held, e := r.handles[len(r.handles)-1].Stat()
	if e != nil || !os.SameFile(anchored, held) {
		return fail(fmt.Errorf("root identity changed"))
	}
	buf := make([]uint16, 32768)
	// VOLUME_NAME_GUID, normalized final path for local physical overlap.
	n, _, callErr := syscall.NewLazyDLL("kernel32.dll").NewProc("GetFinalPathNameByHandleW").Call(r.handles[len(r.handles)-1].Fd(), uintptr(unsafe.Pointer(&buf[0])), uintptr(len(buf)), 1)
	if n == 0 || n >= uintptr(len(buf)) {
		return fail(fmt.Errorf("final root path unavailable: %v", callErr))
	}
	r.physical = strings.ToLower(strings.TrimRight(syscall.UTF16ToString(buf[:n]), string(rune(92))))
	for _, old := range reg.roots {
		if r.physical == old.physical || strings.HasPrefix(r.physical, old.physical+string(rune(92))) || strings.HasPrefix(old.physical, r.physical+string(rune(92))) {
			return fail(fmt.Errorf("overlapping physical root"))
		}
		a, b := r.ids[len(r.ids)-1], old.ids[len(old.ids)-1]
		for _, id := range old.ids {
			if a.SameFile(id) {
				return fail(fmt.Errorf("overlapping root"))
			}
		}
		for _, id := range r.ids {
			if b.SameFile(id) {
				return fail(fmt.Errorf("overlapping root"))
			}
		}
	}
	reg.roots = append(reg.roots, r)
	return r, nil
}
func (r *QARoot) Digest(name string) (FileDigest, error) {
	var result FileDigest
	if len(r.handles) == 0 {
		return result, fmt.Errorf("closed root")
	}
	parts, e := safeRelative(name)
	if e != nil {
		return result, e
	}
	var held []*os.File
	defer func() {
		for i := len(held) - 1; i >= 0; i-- {
			held[i].Close()
		}
	}()
	cur := r.path
	for i, p := range parts {
		cur = filepath.Join(cur, p)
		f, id, e := openQAIdentity(cur)
		if e != nil {
			return result, e
		}
		held = append(held, f)
		if id.Volume != r.ids[len(r.ids)-1].Volume {
			return result, fmt.Errorf("volume changed")
		}
		if i < len(parts)-1 {
			if !id.Directory {
				return result, fmt.Errorf("not directory")
			}
			continue
		}
		if !id.SingleRegularFile() {
			return result, fmt.Errorf("not single-link regular file")
		}
		stat, e := f.Stat()
		if e != nil {
			return result, e
		}
		anchored, e := r.anchor.Stat(filepath.FromSlash(name))
		if e != nil || !os.SameFile(stat, anchored) {
			return result, fmt.Errorf("file identity differs from anchored root")
		}
		if !stat.Mode().IsRegular() || stat.Size() > 16*1024*1024 {
			return result, fmt.Errorf("file exceeds budget")
		}
		h := sha256.New()
		n, e := io.Copy(h, io.LimitReader(f, 16*1024*1024+1))
		if e != nil || n != stat.Size() {
			return result, fmt.Errorf("read incomplete")
		}
		return FileDigest{Name: name, Bytes: n, SHA256: hex.EncodeToString(h.Sum(nil))}, nil
	}
	return result, fmt.Errorf("empty path")
}
