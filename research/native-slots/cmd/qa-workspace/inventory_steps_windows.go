//go:build windows

package main

// Read-only inventory with real per-file checkpoints. The reviewed guard
// controls each next step; no mutation, delay, or synthetic file result.
import (
	slots "arkhangel/native-slots"
	"bufio"
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"os"
	"regexp"
	"strings"
)

func inventorySteps() error {
	input := bufio.NewScanner(os.Stdin)
	input.Buffer(make([]byte, 8192), 8193)
	if !input.Scan() {
		return fmt.Errorf("request missing")
	}
	d := json.NewDecoder(bytes.NewReader(input.Bytes()))
	d.DisallowUnknownFields()
	var q request
	hex := regexp.MustCompile(`^[a-f0-9]{64}$`)
	if d.Decode(&q) != nil || d.Decode(new(any)) != io.EOF || q.Version != 2 || q.Operation != "inventory" || !hex.MatchString(q.DispatchID) || !hex.MatchString(q.Challenge) || !hex.MatchString(q.RootPin) || len(q.Names) < 1 || len(q.Names) > 4 {
		return fmt.Errorf("inventory request denied")
	}
	reg := &slots.QARootRegistry{}
	defer reg.Close()
	root, e := reg.RegisterPinned(q.Root, q.RootPin)
	if e != nil {
		return e
	}
	seen := map[string]bool{}
	for _, n := range q.Names {
		if len(n) > 128 || seen[strings.ToLower(n)] {
			return fmt.Errorf("invalid file list")
		}
		seen[strings.ToLower(n)] = true
	}
	r := response{Version: 2, DispatchID: q.DispatchID, Challenge: q.Challenge, RootPin: q.RootPin, Files: []slots.FileDigest{}}
	enc := json.NewEncoder(os.Stdout)
	for i, n := range q.Names {
		f, e := root.Digest(n)
		if e != nil {
			return e
		}
		r.Files = append(r.Files, f)
		if e = enc.Encode(map[string]any{"event": "file-read", "index": i, "file": f}); e != nil {
			return e
		}
		// The actual digest has been computed. Root handles remain held until
		// the guard advances or proves the owned process has exited.
		if !input.Scan() || input.Text() != "next" {
			return fmt.Errorf("inventory control lost")
		}
	}
	return enc.Encode(r)
}
