//go:build windows

// Disposable test-only helper. No general shell, process selection or user files.
package main

import (
	"bufio"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"strconv"
	"syscall"
	"time"

	slots "arkhangel/native-slots"
)

type result struct {
	Protocol    int    `json:"protocol"`
	TreeEmpty   bool   `json:"treeEmpty"`
	RootCode    uint32 `json:"rootCode"`
	Interrupted bool   `json:"interrupted"`
	Outcome     string `json:"outcome"`
}

func main() {
	if len(os.Args) == 2 {
		switch os.Args[1] {
		case "fixture-normal":
			return
		case "fixture-leaf":
			time.Sleep(12 * time.Second)
			return
		case "fixture-tree":
			cmd := exec.Command(os.Args[0], "fixture-leaf")
			cmd.SysProcAttr = &syscall.SysProcAttr{HideWindow: true, CreationFlags: 0x08000000}
			if err := cmd.Start(); err != nil {
				os.Exit(3)
			}
			if err := cmd.Wait(); err != nil {
				os.Exit(4)
			}
			return
		}
	}
	if len(os.Args) != 4 || os.Args[1] != "run" {
		fmt.Fprintln(os.Stderr, "invalid fixture request")
		os.Exit(2)
	}
	mode := os.Args[2]
	if mode != "normal" && mode != "tree" {
		os.Exit(2)
	}
	ms, err := strconv.Atoi(os.Args[3])
	if err != nil || ms < 100 || ms > 10000 {
		os.Exit(2)
	}
	dir, err := os.MkdirTemp("", "ark-owned-fixture-")
	if err != nil {
		os.Exit(2)
	}
	ctx, cancel := context.WithTimeout(context.Background(), time.Duration(ms)*time.Millisecond)
	defer cancel()
	go func() {
		// If the supervising client goes away, stdin closes and the owned job is cancelled.
		line, err := bufio.NewReader(os.Stdin).ReadString('\n')
		if line == "cancel\n" || err != nil {
			cancel()
		}
	}()
	out, err := slots.RunOwned(ctx, os.Args[0], []string{"fixture-" + mode}, slots.QAEnvironment(dir, dir), dir, 5*time.Second)
	if out.TreeEmpty {
		_ = os.RemoveAll(dir)
	}
	r := result{Protocol: 1, TreeEmpty: out.TreeEmpty, RootCode: out.RootCode, Interrupted: out.Interrupted, Outcome: "unknown"}
	switch {
	case !out.TreeEmpty:
	case errors.Is(err, context.DeadlineExceeded):
		r.Outcome = "deadline"
	case errors.Is(err, context.Canceled):
		r.Outcome = "cancelled"
	case err == nil && out.RootCode == 0:
		r.Outcome = "normal"
	}
	if e := json.NewEncoder(os.Stdout).Encode(r); e != nil {
		os.Exit(5)
	}
}
