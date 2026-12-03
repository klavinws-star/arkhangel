//go:build windows

package slots

// Conservative persistent-state compatibility policy for the isolated QA
// supervisor. A candidate may change durable data during its first launch,
// before health/commit; therefore advance the reader floor BEFORE launch.
// Never downgrade it during rollback. This is not a signed production catalog.
import (
	"crypto/sha256"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"strings"
)

const compatibilityFile = "compatibility.json"
const persistentDir = "persistent-qa"

var errIncompatiblePersistentState = errors.New("incompatible persistent state")

type compatibilityState struct {
	Schema        int `json:"schema"`
	MinimumReader int `json:"minimumReader"`
}

func readerLevel(m Manifest) int {
	// Public fixture pins only; no real release fingerprints. Capabilities are bound to the exact content hash.
	switch strings.ToLower(m.Hashes[names[1]]) {
	case fmt.Sprintf("%x", sha256.Sum256([]byte("old:"+names[1]))):
		return 1
	case fmt.Sprintf("%x", sha256.Sum256([]byte("next:"+names[1]))):
		return 2
	default:
		return 0
	}
}
func (s *Store) compatibility() (compatibilityState, bool, error) {
	var v compatibilityState
	path := filepath.Join(s.root, compatibilityFile)
	data := filepath.Join(s.root, persistentDir)
	_, pe := os.Lstat(path)
	_, de := os.Lstat(data)
	if os.IsNotExist(pe) && os.IsNotExist(de) {
		return v, false, nil
	}
	if pe != nil || de != nil {
		return v, true, errors.New("persistent QA compatibility metadata or directory missing")
	}
	if e := safeDir(data); e != nil {
		return v, true, e
	}
	if e := safeFile(path); e != nil {
		return v, true, e
	}
	f, e := os.Open(path)
	if e != nil {
		return v, true, e
	}
	defer f.Close()
	b, e := io.ReadAll(io.LimitReader(f, 1025))
	if e != nil {
		return v, true, e
	}
	if len(b) > 1024 {
		return v, true, errors.New("oversized compatibility metadata")
	}
	dec := json.NewDecoder(strings.NewReader(string(b)))
	dec.DisallowUnknownFields()
	if e = dec.Decode(&v); e != nil {
		return v, true, e
	}
	if dec.Decode(new(any)) != io.EOF || v.Schema != 1 || v.MinimumReader < 0 || v.MinimumReader > 2 {
		return v, true, errors.New("invalid compatibility metadata")
	}
	return v, true, nil
}
func (s *Store) writeCompatibility(v compatibilityState, replace bool) error {
	f, e := os.CreateTemp(s.root, "compat-tmp-")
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
	return publish(f.Name(), filepath.Join(s.root, compatibilityFile), replace)
}
func (s *Store) enablePersistentQA() error {
	s.mu.Lock()
	defer s.mu.Unlock()
	if e := s.check(); e != nil {
		return e
	}
	_, enabled, e := s.compatibility()
	if e != nil {
		return e
	}
	if enabled {
		return nil
	}
	if e = s.writeCompatibility(compatibilityState{Schema: 1}, false); e != nil {
		return e
	}
	// A partial initialization is fail-closed, not a reason to reset state.
	return os.Mkdir(filepath.Join(s.root, persistentDir), 0700)
}
func (s *Store) checkCompatible(id string) error {
	state, enabled, e := s.compatibility()
	if e != nil {
		return e
	}
	if !enabled {
		return nil
	}
	m, e := s.manifest(id)
	if e != nil {
		return e
	}
	level := readerLevel(m)
	if level < state.MinimumReader {
		return fmt.Errorf("%w: release reader %d, required %d", errIncompatiblePersistentState, level, state.MinimumReader)
	}
	// No unknown/legacy reader ever gets the persistent QA directory.
	if level == 0 {
		return errors.New("release not approved for persistent QA")
	}
	return nil
}
func (s *Store) authorizePersistentLaunch(id string) (string, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if e := s.verify(id); e != nil {
		return "", e
	}
	state, enabled, e := s.compatibility()
	if e != nil {
		return "", e
	}
	if !enabled {
		return "", nil
	}
	if e = s.checkCompatible(id); e != nil {
		return "", e
	}
	m, e := s.manifest(id)
	if e != nil {
		return "", e
	}
	level := readerLevel(m)
	if level > state.MinimumReader {
		state.MinimumReader = level
		if e = s.writeCompatibility(state, true); e != nil {
			return "", e
		}
	}
	return filepath.Join(s.root, persistentDir), nil
}
