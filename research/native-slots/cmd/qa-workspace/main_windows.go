//go:build windows

// One-shot owner-configured QA inventory and exclusive report. No network,
// child processes, arbitrary output paths, or implicit approval.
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
	RootPin    string   `json:"rootPin"`
	Operation  string   `json:"operation"`
	Names      []string `json:"names"`
}
type response struct {
	Version    int                `json:"version"`
	DispatchID string             `json:"dispatchId"`
	Challenge  string             `json:"challenge"`
	RootPin    string             `json:"rootPin"`
	Files      []slots.FileDigest `json:"files"`
	Report     *slots.FileDigest  `json:"report,omitempty"`
}

func decode(v any) error {
	raw, e := io.ReadAll(io.LimitReader(os.Stdin, 8193))
	if e != nil || len(raw) > 8192 {
		return fmt.Errorf("request size")
	}
	dec := json.NewDecoder(strings.NewReader(string(raw)))
	dec.DisallowUnknownFields()
	if e = dec.Decode(v); e != nil {
		return e
	}
	var extra any
	if e = dec.Decode(&extra); e != io.EOF {
		return fmt.Errorf("trailing request")
	}
	return nil
}
func run() error {
	if len(os.Args) == 2 && os.Args[1] == "--inventory-steps" {
		return inventorySteps()
	}
	reg := &slots.QARootRegistry{}
	defer reg.Close()
	// Explicit inspection only. Does not grant access or update any config.
	if len(os.Args) == 2 && os.Args[1] == "--inspect-root" {
		var p struct {
			Root string `json:"root"`
		}
		if e := decode(&p); e != nil {
			return e
		}
		root, e := reg.Register(p.Root)
		if e != nil {
			return e
		}
		pin, e := root.RootPin()
		if e != nil {
			return e
		}
		return json.NewEncoder(os.Stdout).Encode(map[string]string{"rootPin": pin})
	}
	if len(os.Args) != 1 {
		return fmt.Errorf("invalid invocation")
	}
	var q request
	if e := decode(&q); e != nil {
		return e
	}
	hex := regexp.MustCompile(`^[a-f0-9]{64}$`)
	if q.Version != 2 || !hex.MatchString(q.DispatchID) || !hex.MatchString(q.Challenge) || !hex.MatchString(q.RootPin) {
		return fmt.Errorf("invalid request")
	}
	if q.Operation != "inventory" && q.Operation != "report" && q.Operation != "verify-report" {
		return fmt.Errorf("invalid operation")
	}
	if q.Operation == "verify-report" {
		if len(q.Names) != 0 {
			return fmt.Errorf("verify takes no filenames")
		}
	} else if len(q.Names) < 1 || len(q.Names) > 4 {
		return fmt.Errorf("invalid file list")
	}
	root, e := reg.RegisterPinned(q.Root, q.RootPin)
	if e != nil {
		return e
	}
	r := response{Version: 2, DispatchID: q.DispatchID, Challenge: q.Challenge, RootPin: q.RootPin, Files: []slots.FileDigest{}}
	if q.Operation == "verify-report" {
		f, e := root.Digest("report-" + q.DispatchID[:52] + ".json")
		if e != nil {
			return e
		}
		r.Report = &f
		return json.NewEncoder(os.Stdout).Encode(r)
	}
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
	if q.Operation == "report" {
		f, e := root.CreateReport(q.DispatchID, r.Files)
		if e != nil {
			return e
		}
		r.Report = &f
	}
	return json.NewEncoder(os.Stdout).Encode(r)
}
func main() {
	if e := run(); e != nil {
		fmt.Fprintln(os.Stderr, "workspace operation denied or unconfirmed")
		os.Exit(2)
	}
}
