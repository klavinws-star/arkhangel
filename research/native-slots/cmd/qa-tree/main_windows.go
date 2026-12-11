//go:build windows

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
	Root      string             `json:"root"`
	RootPin   string             `json:"rootPin"`
	Operation string             `json:"operation"`
	TreeID    string             `json:"treeId"`
	Challenge string             `json:"challenge"`
	Files     []slots.TreeMember `json:"files"`
}

func run() error {
	if len(os.Args) != 1 {
		return fmt.Errorf("invalid invocation")
	}
	raw, e := io.ReadAll(io.LimitReader(os.Stdin, 750001))
	if e != nil || len(raw) > 750000 {
		return fmt.Errorf("request size")
	}
	dec := json.NewDecoder(strings.NewReader(string(raw)))
	dec.DisallowUnknownFields()
	var q request
	if e = dec.Decode(&q); e != nil {
		return e
	}
	var extra any
	if dec.Decode(&extra) != io.EOF {
		return fmt.Errorf("trailing data")
	}
	if !regexp.MustCompile("^[a-f0-9]{64}$").MatchString(q.Challenge) || !regexp.MustCompile("^[a-f0-9]{64}$").MatchString(q.TreeID) || (q.Operation != "create" && q.Operation != "verify") {
		return fmt.Errorf("invalid operation")
	}
	reg := &slots.QARootRegistry{}
	defer reg.Close()
	root, e := reg.RegisterPinned(q.Root, q.RootPin)
	if e != nil {
		return e
	}
	files, e := root.ProjectTree(q.TreeID, q.Files, q.Operation == "create")
	if e != nil {
		return e
	}
	return json.NewEncoder(os.Stdout).Encode(map[string]any{"challenge": q.Challenge, "rootPin": q.RootPin, "treeId": q.TreeID, "folder": "tree-" + q.TreeID[:48], "files": files})
}
func main() {
	if e := run(); e != nil {
		fmt.Fprintln(os.Stderr, "project tree operation denied or unconfirmed")
		os.Exit(2)
	}
}
