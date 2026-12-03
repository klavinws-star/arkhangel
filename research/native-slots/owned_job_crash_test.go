//go:build windows

package slots

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"syscall"
	"testing"
	"time"
	"unsafe"
)

func waitFixtureFile(path string, timeout time.Duration) ([]byte, error) {
	deadline := time.Now().Add(timeout)
	for {
		b, e := os.ReadFile(path)
		if e == nil && len(b) > 0 {
			return b, nil
		}
		if !time.Now().Before(deadline) {
			return nil, fmt.Errorf("fixture deadline: %s", filepath.Base(path))
		}
		time.Sleep(25 * time.Millisecond)
	}
}
func TestOwnedLeafFixture(t *testing.T) {
	if os.Getenv("ARKHANGEL_OWNED_LEAF") != "1" {
		return
	}
	dir := os.Getenv("ARKHANGEL_OWNED_FIXTURE")
	if e := os.WriteFile(filepath.Join(dir, "leaf-ready"), []byte(strconv.Itoa(os.Getpid())), 0600); e != nil {
		t.Fatal(e)
	}
	// Finite lifetime if a test is interrupted unexpectedly.
	time.Sleep(30 * time.Second)
}
func TestOwnedTreeFixture(t *testing.T) {
	if os.Getenv("ARKHANGEL_OWNED_TREE") != "1" {
		return
	}
	dir := os.Getenv("ARKHANGEL_OWNED_FIXTURE")
	cmd := exec.Command(os.Args[0], "-test.run=^TestOwnedLeafFixture$")
	cmd.Env = append(os.Environ(), "ARKHANGEL_OWNED_LEAF=1")
	cmd.SysProcAttr = &syscall.SysProcAttr{HideWindow: true, CreationFlags: 0x08000000}
	if e := cmd.Start(); e != nil {
		t.Fatal(e)
	}
	defer func() { _ = cmd.Process.Kill(); _ = cmd.Wait() }()
	if _, e := waitFixtureFile(filepath.Join(dir, "leaf-ready"), 5*time.Second); e != nil {
		t.Fatal(e)
	}
	time.Sleep(25 * time.Second)
}
func TestOwnedOwnerCrashFixture(t *testing.T) {
	dir := os.Getenv("ARKHANGEL_OWNED_OWNER")
	if dir == "" {
		return
	}
	job, e := NewOwnedJob()
	if e != nil {
		t.Fatal(e)
	}
	defer job.Close()
	env := append(QAEnvironment(dir, dir), "ARKHANGEL_OWNED_TREE=1", "ARKHANGEL_OWNED_FIXTURE="+dir)
	if e = job.Start(os.Args[0], []string{"-test.run=^TestOwnedTreeFixture$"}, env, dir); e != nil {
		t.Fatal(e)
	}
	leaf, e := waitFixtureFile(filepath.Join(dir, "leaf-ready"), 8*time.Second)
	if e != nil {
		t.Fatal(e)
	}
	leafPID, e := strconv.ParseUint(string(leaf), 10, 32)
	if e != nil {
		t.Fatal(e)
	}
	ids, e := job.processIDs()
	if e != nil || len(ids) < 2 {
		t.Fatal(ids, e)
	}
	rootFound, leafFound := false, false
	for _, pid := range ids {
		if pid == job.pid {
			rootFound = true
		}
		if pid == uint32(leafPID) {
			leafFound = true
		}
	}
	if !rootFound || !leafFound {
		t.Fatal("expected actual fixture members not present")
	}
	b, e := json.Marshal(ids)
	if e != nil {
		t.Fatal(e)
	}
	tmp := filepath.Join(dir, "members.tmp")
	if e = os.WriteFile(tmp, b, 0600); e != nil {
		t.Fatal(e)
	}
	if e = os.Rename(tmp, filepath.Join(dir, "members.json")); e != nil {
		t.Fatal(e)
	}
	if _, e = waitFixtureFile(filepath.Join(dir, "owner-crash"), 10*time.Second); e != nil {
		t.Fatal(e)
	}
	os.Exit(73) // no Close or child cleanup; kernel must terminate owned tree
}
func TestOwnedJobOwnerCrash(t *testing.T) {
	dir := t.TempDir()
	cmd := exec.Command(os.Args[0], "-test.run=^TestOwnedOwnerCrashFixture$")
	cmd.Env = append(QAEnvironment(dir, dir), "ARKHANGEL_OWNED_OWNER="+dir)
	var output bytes.Buffer
	cmd.Stdout = &output
	cmd.Stderr = &output
	cmd.SysProcAttr = &syscall.SysProcAttr{HideWindow: true, CreationFlags: 0x08000000}
	if e := cmd.Start(); e != nil {
		t.Fatal(e)
	}
	waited := false
	defer func() {
		if !waited {
			_ = cmd.Process.Kill()
			_ = cmd.Wait()
		}
	}()
	b, e := waitFixtureFile(filepath.Join(dir, "members.json"), 12*time.Second)
	if e != nil {
		_ = cmd.Process.Kill()
		_ = cmd.Wait()
		waited = true
		t.Fatalf("%v; owner fixture output: %s", e, output.String())
	}
	var ids []uint32
	if e = json.Unmarshal(b, &ids); e != nil || len(ids) < 2 {
		t.Fatal(ids, e)
	}
	var handles []syscall.Handle
	defer func() {
		for _, h := range handles {
			syscall.CloseHandle(h)
		}
	}()
	for _, id := range ids {
		h, e := syscall.OpenProcess(syscall.SYNCHRONIZE, false, id)
		if e != nil {
			t.Fatal(e)
		}
		handles = append(handles, h)
	}
	// An independently started, disposable sentinel is not a member of the
	// private job. It must remain alive when the job-owning process dies.
	sentinelDir := t.TempDir()
	sentinel := exec.Command(os.Args[0], "-test.run=^TestOwnedLeafFixture$")
	sentinel.Env = append(QAEnvironment(sentinelDir, sentinelDir), "ARKHANGEL_OWNED_LEAF=1", "ARKHANGEL_OWNED_FIXTURE="+sentinelDir)
	sentinel.SysProcAttr = &syscall.SysProcAttr{HideWindow: true, CreationFlags: 0x08000000}
	if e = sentinel.Start(); e != nil {
		t.Fatal(e)
	}
	defer func() { _ = sentinel.Process.Kill(); _ = sentinel.Wait() }()
	if _, e = waitFixtureFile(filepath.Join(sentinelDir, "leaf-ready"), 5*time.Second); e != nil {
		t.Fatal(e)
	}
	sh, e := syscall.OpenProcess(syscall.SYNCHRONIZE, false, uint32(sentinel.Process.Pid))
	if e != nil {
		t.Fatal(e)
	}
	defer syscall.CloseHandle(sh)
	if e = os.WriteFile(filepath.Join(dir, "owner-crash"), []byte("yes"), 0600); e != nil {
		t.Fatal(e)
	}
	e = cmd.Wait()
	waited = true
	if x, ok := e.(*exec.ExitError); !ok || x.ExitCode() != 73 {
		t.Fatal("owner did not exit at injected failure", e, output.String())
	}
	assertExited(t, handles)
	if status, e := syscall.WaitForSingleObject(sh, 0); e != nil || status != 258 {
		t.Fatal("independent sentinel unexpectedly stopped", status, e)
	}
	t.Logf("PASS owner exited without cleanup; kernel closed its private job, all %d captured member handles exited, independent synthetic sentinel stayed alive", len(handles))
}
func (j *OwnedJob) processIDs() ([]uint32, error) {
	if j == nil || j.handle == 0 {
		return nil, errors.New("job unavailable")
	}
	var list struct {
		Assigned, Count uint32
		IDs             [128]uintptr
	}
	ok, _, e := queryJob.Call(uintptr(j.handle), 3, uintptr(unsafe.Pointer(&list)), unsafe.Sizeof(list), 0)
	if ok == 0 {
		return nil, fmt.Errorf("query job members: %w", e)
	}
	if list.Count > 128 || list.Assigned != list.Count {
		return nil, errors.New("incomplete job process list")
	}
	ids := make([]uint32, list.Count)
	for i := range ids {
		ids[i] = uint32(list.IDs[i])
	}
	return ids, nil
}
func assertExited(t *testing.T, handles []syscall.Handle) {
	t.Helper()
	for _, h := range handles {
		state, e := syscall.WaitForSingleObject(h, 5000)
		if e != nil || state != 0 {
			t.Fatal("owned process did not exit", state, e)
		}
	}
}
