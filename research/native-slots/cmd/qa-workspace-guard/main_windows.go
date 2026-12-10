//go:build windows

// Trusted local QA bootstrap. Starts one reviewed workspace helper with
// explicit pipe handles and an owned kernel job. No network or shell.
package main

import (
	slots "arkhangel/native-slots"
	"fmt"
	"os"
	"path/filepath"
	"time"
)

func run() error {
	if len(os.Args) > 1 && os.Args[1] == "--inventory-cancellable" {
		return runInventoryGuard()
	}
	if len(os.Args) != 3 {
		return fmt.Errorf("explicit helper path and digest required")
	}
	g, e := slots.HoldQAExecutable(os.Args[1], os.Args[2])
	if e != nil {
		return e
	}
	defer g.Close()
	j, e := slots.NewOwnedJob()
	if e != nil {
		return e
	}
	defer j.Close()
	env := []string{}
	for _, k := range []string{"SystemRoot", "WINDIR", "SystemDrive", "TEMP", "TMP"} {
		if v, ok := os.LookupEnv(k); ok {
			env = append(env, k+"="+v)
		}
	}
	if e = j.StartWithStdio(g.Path, nil, env, filepath.Dir(g.Path), [3]*os.File{os.Stdin, os.Stdout, os.Stderr}); e != nil {
		return e
	}
	if e = j.WaitEmpty(3500 * time.Millisecond); e != nil {
		if stopErr := j.Abort(1000 * time.Millisecond); stopErr != nil {
			return fmt.Errorf("guard cleanup unconfirmed")
		}
		return fmt.Errorf("guard deadline")
	}
	code, e := j.ExitCode()
	if e != nil || code != 0 {
		return fmt.Errorf("helper exit unconfirmed")
	}
	return nil
}
func main() {
	if e := run(); e != nil {
		fmt.Fprintln(os.Stderr, e.Error())
		os.Exit(2)
	}
}
