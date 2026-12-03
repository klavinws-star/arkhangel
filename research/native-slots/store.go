//go:build windows

// Package slots implements local, hash-pinned release storage. It does not
// launch or stop processes, change consent, touch the registry or accept
// remote commands. The supervisor must establish local quiescence separately.
package slots

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"sync"
)

var names = []string{"ArkhangelMCP.exe", "ArkhangelCloudAgent.exe", "ArkhangelBridge.exe"}
var idPattern = regexp.MustCompile(`^[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}$`)

type Manifest struct {
	ID     string
	Hashes map[string]string
}
type State struct {
	Schema     int    `json:"schema"`
	Generation uint64 `json:"generation"`
	Active     string `json:"active"`
	Previous   string `json:"previous,omitempty"`
	Pending    string `json:"pending,omitempty"`
}
type Store struct {
	mu      sync.Mutex
	root    string
	lock    *os.File
	catalog map[string]Manifest
}

func validID(s string) bool {
	return idPattern.MatchString(s) && !strings.HasSuffix(s, ".") && s != "." && s != ".." && !strings.EqualFold(s, "CON") && !strings.EqualFold(s, "NUL") && !strings.EqualFold(s, "PRN") && !strings.EqualFold(s, "AUX") && !regexp.MustCompile(`(?i)^(COM|LPT)[1-9](\.|$)`).MatchString(s) && !regexp.MustCompile(`(?i)^(CON|NUL|PRN|AUX)\.`).MatchString(s)
}
func checkManifest(m Manifest) error {
	if !validID(m.ID) || len(m.Hashes) != len(names) {
		return errors.New("invalid release manifest")
	}
	for _, n := range names {
		h, e := hex.DecodeString(m.Hashes[n])
		if e != nil || len(h) != 32 {
			return fmt.Errorf("invalid pin for %s", n)
		}
	}
	return nil
}
func safeDir(path string) error {
	st, e := os.Lstat(path)
	if e != nil {
		return e
	}
	if !st.IsDir() {
		return errors.New("not a regular directory")
	}
	return noReparse(path)
}
func safeFile(path string) error {
	st, e := os.Lstat(path)
	if e != nil {
		return e
	}
	if !st.Mode().IsRegular() {
		return errors.New("not a regular file")
	}
	return noReparse(path)
}
func Open(root string, manifests []Manifest) (*Store, error) {
	if !filepath.IsAbs(root) || filepath.Clean(root) != root || filepath.Dir(root) == root {
		return nil, errors.New("store requires dedicated absolute directory")
	}
	// The caller supplies an existing, dedicated root; never create or migrate a live install.
	for a := root; ; a = filepath.Dir(a) {
		if e := safeDir(a); e != nil {
			return nil, e
		}
		if filepath.Dir(a) == a {
			break
		}
	}
	cat := map[string]Manifest{}
	for _, m := range manifests {
		if e := checkManifest(m); e != nil {
			return nil, e
		}
		k := strings.ToLower(m.ID)
		if _, exists := cat[k]; exists {
			return nil, errors.New("duplicate manifest ID")
		}
		cp := Manifest{ID: m.ID, Hashes: map[string]string{}}
		for n, h := range m.Hashes {
			cp.Hashes[n] = strings.ToLower(h)
		}
		cat[k] = cp
	}
	if len(cat) == 0 {
		return nil, errors.New("empty trusted catalog")
	}
	lock, e := acquire(filepath.Join(root, "slots.lock"))
	if e != nil {
		return nil, e
	}
	s := &Store{root: root, lock: lock, catalog: cat}
	return s, nil
}
func (s *Store) Close() error {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.lock == nil {
		return nil
	}
	e := s.lock.Close()
	s.lock = nil
	return e
}
func (s *Store) check() error {
	if s.lock == nil {
		return errors.New("store closed")
	}
	return safeDir(s.root)
}
func (s *Store) manifest(id string) (Manifest, error) {
	m, ok := s.catalog[strings.ToLower(id)]
	if !ok || m.ID != id {
		return Manifest{}, errors.New("release not in trusted catalog")
	}
	return m, nil
}
func hashFile(path string) (string, error) {
	if e := safeFile(path); e != nil {
		return "", e
	}
	f, e := os.Open(path)
	if e != nil {
		return "", e
	}
	defer f.Close()
	h := sha256.New()
	n, e := io.Copy(h, io.LimitReader(f, 128*1024*1024+1))
	if e != nil {
		return "", e
	}
	if n > 128*1024*1024 {
		return "", errors.New("release file too large")
	}
	return hex.EncodeToString(h.Sum(nil)), nil
}
func verifyDir(dir string, m Manifest) error {
	if e := safeDir(dir); e != nil {
		return e
	}
	list, e := os.ReadDir(dir)
	if e != nil {
		return e
	}
	if len(list) != len(names) {
		return errors.New("unexpected files in release directory")
	}
	for _, n := range names {
		got, e := hashFile(filepath.Join(dir, n))
		if e != nil {
			return e
		}
		if got != m.Hashes[n] {
			return fmt.Errorf("hash mismatch: %s", n)
		}
	}
	return nil
}
func (s *Store) Verify(id string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.verify(id)
}
func (s *Store) verify(id string) error {
	if e := s.check(); e != nil {
		return e
	}
	m, e := s.manifest(id)
	if e != nil {
		return e
	}
	return verifyDir(filepath.Join(s.root, "release-"+m.ID), m)
}
func copyPinned(src, dst, pin string) error {
	if e := safeFile(src); e != nil {
		return e
	}
	in, e := os.Open(src)
	if e != nil {
		return e
	}
	defer in.Close()
	out, e := os.OpenFile(dst, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
	if e != nil {
		return e
	}
	h := sha256.New()
	n, e := io.Copy(io.MultiWriter(out, h), io.LimitReader(in, 128*1024*1024+1))
	if e == nil && (n > 128*1024*1024 || hex.EncodeToString(h.Sum(nil)) != pin) {
		e = errors.New("source pin mismatch or oversized")
	}
	if e == nil {
		e = out.Sync()
	}
	ce := out.Close()
	if e == nil {
		e = ce
	}
	return e
}

// Stage copies only the three pinned binaries into a new immutable slot.
// Existing slots are verified, never overwritten.
func (s *Store) Stage(id string, source string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	if e := s.check(); e != nil {
		return e
	}
	m, e := s.manifest(id)
	if e != nil {
		return e
	}
	dst := filepath.Join(s.root, "release-"+id)
	if _, e = os.Lstat(dst); e == nil {
		return s.verify(id)
	} else if !os.IsNotExist(e) {
		return e
	}
	if e = safeDir(source); e != nil {
		return e
	}
	tmp, e := os.MkdirTemp(s.root, "stage-")
	if e != nil {
		return e
	}
	defer os.RemoveAll(tmp)
	for _, n := range names {
		if e = copyPinned(filepath.Join(source, n), filepath.Join(tmp, n), m.Hashes[n]); e != nil {
			return e
		}
	}
	if e = verifyDir(tmp, m); e != nil {
		return e
	}
	if e = publish(tmp, dst, false); e != nil {
		return e
	}
	return s.verify(id)
}
func (s *Store) read() (State, error) {
	var v State
	if e := s.check(); e != nil {
		return v, e
	}
	path := filepath.Join(s.root, "state.json")
	if e := safeFile(path); e != nil {
		return v, e
	}
	f, e := os.Open(path)
	if e != nil {
		return v, e
	}
	defer f.Close()
	b, e := io.ReadAll(io.LimitReader(f, 8193))
	if e != nil {
		return v, e
	}
	if len(b) > 8192 {
		return v, errors.New("state oversized")
	}
	dec := json.NewDecoder(strings.NewReader(string(b)))
	dec.DisallowUnknownFields()
	if e = dec.Decode(&v); e != nil {
		return v, e
	}
	if dec.Decode(new(any)) != io.EOF {
		return v, errors.New("trailing state data")
	}
	if v.Schema != 1 || v.Generation == 0 || v.Generation == ^uint64(0) || v.Active == "" || v.Active == v.Pending || v.Active == v.Previous {
		return v, errors.New("invalid state")
	}
	for _, id := range []string{v.Active, v.Pending, v.Previous} {
		if id != "" {
			if _, e = s.manifest(id); e != nil {
				return v, e
			}
		}
	}
	return v, nil
}
func (s *Store) write(v State) error {
	if e := s.check(); e != nil {
		return e
	}
	dst := filepath.Join(s.root, "state.json")
	if e := safeFile(dst); e != nil && !os.IsNotExist(e) {
		return e
	}
	f, e := os.CreateTemp(s.root, "state-tmp-")
	if e != nil {
		return e
	}
	defer os.Remove(f.Name())
	e = json.NewEncoder(f).Encode(v)
	if e == nil {
		e = f.Sync()
	}
	ce := f.Close()
	if e == nil {
		e = ce
	}
	if e != nil {
		return e
	}
	return publish(f.Name(), dst, true)
}
func (s *Store) Initialize(id string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	if e := s.verify(id); e != nil {
		return e
	}
	if e := s.checkCompatible(id); e != nil {
		return e
	}
	if _, e := os.Lstat(filepath.Join(s.root, "state.json")); !os.IsNotExist(e) {
		return errors.New("store state already exists or inaccessible")
	}
	return s.write(State{Schema: 1, Generation: 1, Active: id})
}
func (s *Store) State() (State, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.state()
}
func (s *Store) state() (State, error) {
	v, e := s.read()
	if e != nil {
		return v, e
	}
	return v, s.verify(v.Active)
}

// Prepare preserves the committed active pointer; pending is a trial only.
func (s *Store) Prepare(id string) (State, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	v, e := s.state()
	if e != nil {
		return v, e
	}
	if v.Pending != "" || id == v.Active {
		return v, errors.New("trial already active or same release")
	}
	if e = s.verify(id); e != nil {
		return v, e
	}
	if e = s.checkCompatible(id); e != nil {
		return v, e
	}
	v.Pending = id
	v.Generation++
	return v, s.write(v)
}

// Commit requires an external local supervisor health probe of the exact
// candidate and generation. No remote request or merely empty queue suffices.
func (s *Store) Commit(expected State, probe func(string, uint64) error) (State, error) {
	return s.transition(expected, probe, false)
}

// Probe may be slow. Unlock during the probe and compare the complete
// generation/state again before publishing; never commit stale proof.
func (s *Store) transition(expected State, probe func(string, uint64) error, rollback bool) (State, error) {
	s.mu.Lock()
	v, e := s.read()
	if e != nil {
		s.mu.Unlock()
		return v, e
	}
	target := v.Pending
	if rollback {
		target = v.Previous
	}
	if v != expected || target == "" || probe == nil || (rollback && v.Pending != "") {
		s.mu.Unlock()
		return v, errors.New("stale or absent trial health proof")
	}
	// A corrupted current slot must not prevent an explicit, verified rollback.
	if !rollback {
		if e = s.verify(v.Active); e != nil {
			s.mu.Unlock()
			return v, e
		}
	}
	if e = s.verify(target); e != nil {
		s.mu.Unlock()
		return v, e
	}
	if e = s.checkCompatible(target); e != nil {
		s.mu.Unlock()
		return v, e
	}
	path := filepath.Join(s.root, "release-"+target)
	s.mu.Unlock()
	if e = probe(path, v.Generation); e != nil {
		return v, e
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	current, e := s.read()
	if e != nil {
		return current, e
	}
	if current != expected {
		return current, errors.New("trial changed during health probe")
	}
	if !rollback {
		if e = s.verify(current.Active); e != nil {
			return current, e
		}
	}
	if e = s.verify(target); e != nil {
		return current, e
	}
	if e = s.checkCompatible(target); e != nil {
		return current, e
	}
	current.Previous = current.Active
	current.Active = target
	current.Pending = ""
	current.Generation++
	return current, s.write(current)
}

// Recover discards an interrupted trial while preserving its staged files.
// No automatic activation or execution of the previous release.
func (s *Store) Recover() (State, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	v, e := s.state()
	if e != nil {
		return v, e
	}
	if e = s.checkCompatible(v.Active); e != nil {
		return v, e
	}
	if v.Pending == "" {
		return v, nil
	}
	v.Pending = ""
	v.Generation++
	return v, s.write(v)
}
func (s *Store) Rollback(expected State, probe func(string, uint64) error) (State, error) {
	return s.transition(expected, probe, true)
}
