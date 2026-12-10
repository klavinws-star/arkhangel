package main

import (
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func TestActualWorkerCancellation(t *testing.T) {
	exe, e := filepath.Abs("Delta.exe")
	if e != nil {
		t.Fatal(e)
	}
	if _, e = os.Stat(exe); e != nil {
		t.Fatal("build Delta.exe before this test", e)
	}
	var a, b strings.Builder
	for i := 0; i < 6000; i++ {
		fmt.Fprintf(&a, "left-%04d example line\n", i)
		fmt.Fprintf(&b, "right-%04d example line\n", i)
	}
	app := &App{workerExe: exe, workerStarted: make(chan int, 1)}
	if _, e = app.Start(Input{a.String(), b.String()}); e != nil {
		t.Fatal(e)
	}
	select {
	case pid := <-app.workerStarted:
		t.Logf("real worker started pid %d", pid)
	case <-time.After(5 * time.Second):
		t.Fatal("worker never started")
	}
	s := app.Cancel()
	if s.Status != "cancelling" {
		t.Fatal("worker completed before cancellation", s.Status)
	}
	app.mu.Lock()
	done := app.done
	app.mu.Unlock()
	if done != nil {
		select {
		case <-done:
		case <-time.After(5 * time.Second):
			t.Fatal("worker did not exit")
		}
	}
	if s = app.Poll(); s.Status != "cancelled" || s.Report != nil || s.ID != "" {
		t.Fatal("no cancelled terminal state", s.Status)
	}
}
