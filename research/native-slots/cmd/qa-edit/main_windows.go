//go:build windows

package main

import (
	slots "arkhangel/native-slots"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"io"
	"os"
	"regexp"
	"strings"
	"unicode/utf8"
)

type request struct {
	Root      string `json:"root"`
	RootPin   string `json:"rootPin"`
	Operation string `json:"operation"`
	Name      string `json:"name"`
	Data      string `json:"data"`
	Challenge string `json:"challenge"`
	ExportID  string `json:"exportId"`
}

func run() error {
	if len(os.Args) != 1 {
		return fmt.Errorf("invalid invocation")
	}
	raw, e := io.ReadAll(io.LimitReader(os.Stdin, 100001))
	if e != nil || len(raw) > 100000 {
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
	if !regexp.MustCompile("^[a-f0-9]{64}$").MatchString(q.Challenge) {
		return fmt.Errorf("challenge")
	}
	reg := &slots.QARootRegistry{}
	defer reg.Close()
	root, e := reg.RegisterPinned(q.Root, q.RootPin)
	if e != nil {
		return e
	}
	result := map[string]any{"challenge": q.Challenge, "rootPin": q.RootPin, "name": q.Name}
	if q.Operation != "export" && q.Operation != "verify-export" && q.ExportID != "" {
		return fmt.Errorf("unexpected export id")
	}
	switch q.Operation {
	case "read":
		if q.Data != "" {
			return fmt.Errorf("unexpected bytes")
		}
		b, e := root.ReadEdit(q.Name)
		if e != nil {
			return e
		}
		result["data"] = base64.StdEncoding.EncodeToString(b)
	case "create":
		if !regexp.MustCompile("^v-[a-f0-9]{48}\\.txt$").MatchString(q.Name) {
			return fmt.Errorf("revision name")
		}
		b, e := base64.StdEncoding.Strict().DecodeString(q.Data)
		if e != nil || !utf8.Valid(b) {
			return fmt.Errorf("invalid UTF8")
		}
		d, e := root.CreateEdit(q.Name, b)
		if e != nil {
			return e
		}
		result["digest"] = d
	case "export", "verify-export":
		if !regexp.MustCompile("^[a-f0-9]{64}$").MatchString(q.ExportID) || !regexp.MustCompile("^[A-Za-z0-9][A-Za-z0-9_.-]{0,62}$").MatchString(q.Name) {
			return fmt.Errorf("invalid export identity")
		}
		if q.Operation == "verify-export" {
			if q.Data != "" {
				return fmt.Errorf("unexpected bytes")
			}
			d, e := root.Digest("export-" + q.ExportID[:48] + "/" + q.Name)
			if e != nil {
				return e
			}
			result["digest"] = d
		} else {
			b, e := base64.StdEncoding.Strict().DecodeString(q.Data)
			if e != nil || !utf8.Valid(b) {
				return fmt.Errorf("invalid UTF8")
			}
			d, e := root.ExportEdit(q.ExportID, q.Name, b)
			if e != nil {
				return e
			}
			result["digest"] = d
		}
	default:
		return fmt.Errorf("unknown operation")
	}
	return json.NewEncoder(os.Stdout).Encode(result)
}
func main() {
	if e := run(); e != nil {
		fmt.Fprintln(os.Stderr, "edit operation denied or unconfirmed")
		os.Exit(2)
	}
}
