//go:build windows

package slots

import (
	"context"
	"errors"
	"os"
	"path/filepath"
	"testing"
	"time"
)

func TestRunOwnedDeadline(t *testing.T) {
	dir := t.TempDir()
	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()
	env := append(QAEnvironment(dir, dir), "ARKHANGEL_OWNED_TREE=1", "ARKHANGEL_OWNED_FIXTURE="+dir)
	out, err := RunOwned(ctx, os.Args[0], []string{"-test.run=^TestOwnedTreeFixture$"}, env, dir, 5*time.Second)
	if !errors.Is(err, context.DeadlineExceeded) || !out.Interrupted || !out.TreeEmpty {
		t.Fatal(out, err)
	}
	if _, err = os.Stat(filepath.Join(dir, "leaf-ready")); err != nil {
		t.Fatal("leaf never started", err)
	}
}
func TestRunOwnedCancel(t *testing.T) {
	dir := t.TempDir()
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	done := make(chan struct{})
	go func() {
		defer close(done)
		if _, err := waitFixtureFile(filepath.Join(dir, "leaf-ready"), 5*time.Second); err == nil {
			cancel()
		}
	}()
	env := append(QAEnvironment(dir, dir), "ARKHANGEL_OWNED_TREE=1", "ARKHANGEL_OWNED_FIXTURE="+dir)
	out, err := RunOwned(ctx, os.Args[0], []string{"-test.run=^TestOwnedTreeFixture$"}, env, dir, 5*time.Second)
	<-done
	if !errors.Is(err, context.Canceled) || !out.Interrupted || !out.TreeEmpty {
		t.Fatal(out, err)
	}
}
func TestRunOwnedNormalAndBudget(t *testing.T) {
	dir := t.TempDir()
	if _, err := RunOwned(context.Background(), os.Args[0], nil, QAEnvironment(dir, dir), dir, time.Second); err == nil {
		t.Fatal("unbounded run accepted")
	}
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	out, err := RunOwned(ctx, os.Args[0], []string{"-test.run=^TestNoSuchFixture$"}, QAEnvironment(dir, dir), dir, time.Second)
	if err != nil || !out.TreeEmpty || out.RootCode != 0 || out.Interrupted {
		t.Fatal(out, err)
	}
}
