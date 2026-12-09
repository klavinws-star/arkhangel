//go:build windows

// One-shot read-only QA inventory. No network, child processes, or writes.
package main

import (
	slots "arkhangel/native-slots"
	"encoding/json"
	"fmt"
	"io"
	"os"
	"regexp"
	"strings"
)

type request struct {
	Version    int      `json:"version"`
	DispatchID string   `json:"dispatchId"`
	Challenge  string   `json:"challenge"`
	Root       string   `json:"root"`
	Names      []string `json:"names"`
}
type response struct {
	Version    int                `json:"version"`
	DispatchID string             `json:"dispatchId"`
	Challenge  string             `json:"challenge"`
	Files      []slots.FileDigest `json:"files"`
}

func run() error {
	if len(os.Args) != 1 {
		return fmt.Errorf("no arguments accepted")
	}
	raw, e := io.ReadAll(io.LimitReader(os.Stdin, 8193))
	if e != nil || len(raw) > 8192 {
		return fmt.Errorf("request size")
	}
	dec := json.NewDecoder(strings.NewReader(string(raw)))
	dec.DisallowUnknownFields()
	var q request
	if e = dec.Decode(&q); e != nil {
		return e
	}
	var extra any
	if e = dec.Decode(&extra); e != io.EOF {
		return fmt.Errorf("trailing request")
	}
	hex := regexp.MustCompile(`^[a-f0-9]{64}$`)
	if q.Version != 1 || !hex.MatchString(q.DispatchID) || !hex.MatchString(q.Challenge) || len(q.Names) < 1 || len(q.Names) > 4 {
		return fmt.Errorf("invalid request")
	}
	reg := &slots.QARootRegistry{}
	defer reg.Close()
	root, e := reg.Register(q.Root)
	if e != nil {
		return e
	}
	r := response{Version: 1, DispatchID: q.DispatchID, Challenge: q.Challenge}
	seen := map[string]bool{}
	for _, name := range q.Names {
		if len(name) > 128 || seen[strings.ToLower(name)] {
			return fmt.Errorf("invalid or duplicate name")
		}
		seen[strings.ToLower(name)] = true
		f, e := root.Digest(name)
		if e != nil {
			return e
		}
		r.Files = append(r.Files, f)
	}
	return json.NewEncoder(os.Stdout).Encode(r)
}
func main() {
	if e := run(); e != nil {
		fmt.Fprintln(os.Stderr, "inventory denied")
		os.Exit(2)
	}
}
