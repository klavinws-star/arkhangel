//go:build windows

package slots

import (
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"syscall"
	"testing"
)

func fixtureManifest(id string) Manifest {
	m := Manifest{ID: id, Hashes: map[string]string{}}
	for _, n := range names {
		h := sha256.Sum256([]byte(id + ":" + n))
		m.Hashes[n] = hex.EncodeToString(h[:])
	}
	return m
}
func fixtures() []Manifest { return []Manifest{fixtureManifest("old"), fixtureManifest("next")} }
func source(t *testing.T, id string) string {
	t.Helper()
	p := t.TempDir()
	for _, n := range names {
		if e := os.WriteFile(filepath.Join(p, n), []byte(id+":"+n), 0600); e != nil {
			t.Fatal(e)
		}
	}
	return p
}
func prepared(t *testing.T) (*Store, string) {
	t.Helper()
	root := t.TempDir()
	s, e := Open(root, fixtures())
	if e != nil {
		t.Fatal(e)
	}
	t.Cleanup(func() { s.Close() })
	for _, id := range []string{"old", "next"} {
		if e = s.Stage(id, source(t, id)); e != nil {
			t.Fatal(e)
		}
	}
	if e = s.Initialize("old"); e != nil {
		t.Fatal(e)
	}
	return s, root
}
func health(want string) func(string, uint64) error {
	return func(path string, g uint64) error {
		if filepath.Base(path) != "release-"+want || g == 0 {
			return errors.New("wrong local trial")
		}
		return nil
	}
}
func TestLifecycle(t *testing.T) {
	s, _ := prepared(t)
	v, e := s.Prepare("next")
	if e != nil || v.Active != "old" || v.Pending != "next" {
		t.Fatal(v, e)
	}
	if _, e = s.Commit(v, nil); e == nil {
		t.Fatal("missing probe accepted")
	}
	if _, e = s.Commit(v, func(string, uint64) error { return errors.New("fixture health failed") }); e == nil {
		t.Fatal("failed probe accepted")
	}
	if got, e := s.State(); e != nil || got != v {
		t.Fatal("failed probe changed committed state", got, e)
	}
	v, e = s.Commit(v, health("next"))
	if e != nil || v.Active != "next" || v.Previous != "old" || v.Pending != "" {
		t.Fatal(v, e)
	}
	if _, e = s.Commit(v, health("next")); e == nil {
		t.Fatal("stale commit accepted")
	}
	v, e = s.Rollback(v, health("old"))
	if e != nil || v.Active != "old" || v.Previous != "next" {
		t.Fatal(v, e)
	}
	if e = s.Verify("next"); e != nil {
		t.Fatal(e)
	}
}
func TestStageTampering(t *testing.T) {
	s, root := prepared(t)
	p := filepath.Join(root, "release-next", names[1])
	if e := os.WriteFile(p, []byte("tampered"), 0600); e != nil {
		t.Fatal(e)
	}
	if e := s.Stage("next", source(t, "next")); e == nil {
		t.Fatal("tampered existing slot was silently replaced")
	}
	if _, e := s.Prepare("next"); e == nil {
		t.Fatal("tampered release accepted")
	}
	if v, e := s.State(); e != nil || v.Active != "old" || v.Pending != "" {
		t.Fatal(v, e)
	}
}
func TestInterruptedCopy(t *testing.T) {
	root := t.TempDir()
	s, e := Open(root, fixtures())
	if e != nil {
		t.Fatal(e)
	}
	defer s.Close()
	src := source(t, "next")
	if e = os.WriteFile(filepath.Join(src, names[2]), []byte("wrong"), 0600); e != nil {
		t.Fatal(e)
	}
	if e = s.Stage("next", src); e == nil {
		t.Fatal("wrong pin accepted")
	}
	if _, e = os.Stat(filepath.Join(root, "release-next")); !os.IsNotExist(e) {
		t.Fatal("partial slot was published")
	}
	entries, e := os.ReadDir(root)
	if e != nil {
		t.Fatal(e)
	}
	for _, v := range entries {
		if strings.HasPrefix(v.Name(), "stage-") {
			t.Fatal("partial stage leaked")
		}
	}
}
func TestExclusiveLock(t *testing.T) {
	s, root := prepared(t)
	if other, e := Open(root, fixtures()); e == nil {
		other.Close()
		t.Fatal("second writer acquired lock")
	}
	if e := s.Close(); e != nil {
		t.Fatal(e)
	}
	other, e := Open(root, fixtures())
	if e != nil {
		t.Fatal(e)
	}
	defer other.Close()
}
func TestPointerPublishFailure(t *testing.T) {
	s, root := prepared(t)
	p, e := syscall.UTF16PtrFromString(filepath.Join(root, "state.json"))
	if e != nil {
		t.Fatal(e)
	}
	h, e := syscall.CreateFile(p, syscall.GENERIC_READ, syscall.FILE_SHARE_READ, nil, syscall.OPEN_EXISTING, syscall.FILE_ATTRIBUTE_NORMAL, 0)
	if e != nil {
		t.Fatal(e)
	}
	if _, e = s.Prepare("next"); e == nil {
		syscall.CloseHandle(h)
		t.Fatal("blocked pointer publish succeeded")
	}
	syscall.CloseHandle(h)
	v, e := s.State()
	if e != nil || v.Active != "old" || v.Pending != "" || v.Generation != 1 {
		t.Fatal(v, e)
	}
}
func TestCrashHelper(t *testing.T) {
	root := os.Getenv("ARKHANGEL_SLOT_CRASH_FIXTURE")
	if root == "" {
		return
	}
	s, e := Open(root, fixtures())
	if e != nil {
		t.Fatal(e)
	}
	v, e := s.Prepare("next")
	if e != nil {
		t.Fatal(e)
	}
	if os.Getenv("ARKHANGEL_SLOT_CRASH_PHASE") == "committed" {
		if _, e = s.Commit(v, health("next")); e != nil {
			t.Fatal(e)
		}
	}
	os.Exit(73) // intentionally skip Close; kernel must release exclusive handle
}
func TestProcessCrashRecovery(t *testing.T) {
	for _, phase := range []string{"pending", "committed"} {
		t.Run(phase, func(t *testing.T) {
			s, root := prepared(t)
			s.Close()
			cmd := exec.Command(os.Args[0], "-test.run=^TestCrashHelper$")
			cmd.Env = append(os.Environ(), "ARKHANGEL_SLOT_CRASH_FIXTURE="+root, "ARKHANGEL_SLOT_CRASH_PHASE="+phase)
			b, e := cmd.CombinedOutput()
			var exit *exec.ExitError
			if !errors.As(e, &exit) || exit.ExitCode() != 73 {
				t.Fatalf("fixture did not crash at requested phase: %v %s", e, b)
			}
			reopened, e := Open(root, fixtures())
			if e != nil {
				t.Fatal(e)
			}
			defer reopened.Close()
			v, e := reopened.Recover()
			if e != nil {
				t.Fatal(e)
			}
			want := "old"
			if phase == "committed" {
				want = "next"
			}
			if v.Active != want || v.Pending != "" {
				t.Fatal(v)
			}
		})
	}
}
func TestInvalidCatalogAndState(t *testing.T) {
	root := t.TempDir()
	for _, id := range []string{"../outside", "CON.txt", "COM1", "a/b", "a."} {
		if s, e := Open(root, []Manifest{fixtureManifest(id)}); e == nil {
			s.Close()
			t.Fatal("bad ID accepted", id)
		}
	}
	s, root := prepared(t)
	if e := os.WriteFile(filepath.Join(root, "state.json"), []byte(`{"schema":1,"generation":2,"active":"untrusted"}`), 0600); e != nil {
		t.Fatal(e)
	}
	if _, e := s.Recover(); e == nil {
		t.Fatal("untrusted state accepted")
	}
}
func TestStaleProbeAndCorruptedActive(t *testing.T) {
	s, root := prepared(t)
	v, e := s.Prepare("next")
	if e != nil {
		t.Fatal(e)
	}
	if _, e = s.Commit(v, func(string, uint64) error { _, err := s.Recover(); return err }); e == nil {
		t.Fatal("obsolete proof committed")
	}
	v, e = s.Prepare("next")
	if e != nil {
		t.Fatal(e)
	}
	v, e = s.Commit(v, health("next"))
	if e != nil {
		t.Fatal(e)
	}
	if e = os.WriteFile(filepath.Join(root, "release-next", names[1]), []byte("corrupted active"), 0600); e != nil {
		t.Fatal(e)
	}
	state, e := s.State()
	if e == nil || state != v {
		t.Fatal("corruption undetected", state, e)
	}
	restored, e := s.Rollback(v, health("old"))
	if e != nil || restored.Active != "old" {
		t.Fatal(restored, e)
	}
}
func TestProbeTamperDetected(t *testing.T) {
	s, root := prepared(t)
	v, e := s.Prepare("next")
	if e != nil {
		t.Fatal(e)
	}
	_, e = s.Commit(v, func(string, uint64) error {
		return os.WriteFile(filepath.Join(root, "release-next", names[0]), []byte("tampered during health check"), 0600)
	})
	if e == nil {
		t.Fatal("modified candidate committed")
	}
	current, e := s.Recover()
	if e != nil || current.Active != "old" {
		t.Fatal(current, e)
	}
}
