//go:build windows

package slots

import (
	"errors"
	"os"
	"path/filepath"
	"testing"
)

func TestPersistentReaderFloor(t *testing.T) {
	s, root := prepared(t)
	if e := s.enablePersistentQA(); e != nil {
		t.Fatal(e)
	}
	if _, e := s.authorizePersistentLaunch("old"); e != nil {
		t.Fatal(e)
	}
	trial, e := s.Prepare("next")
	if e != nil {
		t.Fatal(e)
	}
	if _, e = s.authorizePersistentLaunch("next"); e != nil {
		t.Fatal(e)
	}
	if _, e = s.Recover(); !errors.Is(e, errIncompatiblePersistentState) {
		t.Fatal("incompatible recovery accepted", e)
	}
	state, e := s.Commit(trial, health("next"))
	if e != nil {
		t.Fatal(e)
	}
	called := false
	if _, e = s.Rollback(state, func(string, uint64) error { called = true; return nil }); !errors.Is(e, errIncompatiblePersistentState) || called {
		t.Fatal("incompatible rollback invoked probe", e)
	}
	if e = s.Close(); e != nil {
		t.Fatal(e)
	}
	reopened, e := Open(root, fixtures())
	if e != nil {
		t.Fatal(e)
	}
	defer reopened.Close()
	floor, enabled, e := reopened.compatibility()
	if e != nil || !enabled || floor.MinimumReader != 2 {
		t.Fatal(floor, enabled, e)
	}
	if _, e = reopened.Prepare("old"); !errors.Is(e, errIncompatiblePersistentState) {
		t.Fatal("downgrade after restart accepted", e)
	}
	if e = os.Remove(filepath.Join(root, compatibilityFile)); e != nil {
		t.Fatal(e)
	}
	if _, e = reopened.authorizePersistentLaunch("next"); e == nil {
		t.Fatal("missing metadata accepted")
	}
}
