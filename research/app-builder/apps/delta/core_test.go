package main

import (
	"fmt"
	"math/rand"
	"os"
	"path/filepath"
	"reflect"
	"strings"
	"testing"
	"time"
)

func TestCompare(t *testing.T) {
	cases := []Input{{"", ""}, {"a\n", "a\n"}, {"a\nб\n", "a\nв\n"}, {"a\r\n", "a\n"}, {"x", "x\n"}, {"<script>\n", "😀\n"}, {"a\n", ""}, {"", "b\n"}, {"a\na\nb\n", "a\nb\na\n"}}
	for _, in := range cases {
		r, e := compare(in)
		if e != nil {
			t.Fatal(e)
		}
		norm, _ := validate(in)
		if e = verify(r, norm); e != nil {
			t.Fatal(e)
		}
		if in.Left == "a\r\n" && r.Equal != 1 {
			t.Fatal("CRLF policy")
		}
	}
}
func TestKnownCounts(t *testing.T) {
	r, e := compare(Input{"a\nb\nc\n", "a\nz\nc\nd\n"})
	if e != nil || r.Added != 2 || r.Removed != 1 || r.Equal != 2 || len(r.Rows) != 4 {
		t.Fatalf("%+v %v", r, e)
	}
}
func TestBounds(t *testing.T) {
	for _, in := range []Input{{strings.Repeat("x", maxBytes+1), ""}, {strings.Repeat("a\n", maxLines+1), ""}, {"a\x00", ""}, {string([]byte{0xff}), ""}} {
		if _, e := compare(in); e == nil {
			t.Fatal("invalid input accepted")
		}
	}
}
func TestReconstructionRandom(t *testing.T) {
	rng := rand.New(rand.NewSource(42))
	for i := 0; i < 100; i++ {
		build := func() string {
			var b strings.Builder
			for j := 0; j < rng.Intn(80); j++ {
				fmt.Fprintf(&b, "%d строка 😀\n", rng.Intn(20))
			}
			return b.String()
		}
		in := Input{build(), build()}
		r, e := compare(in)
		if e != nil {
			t.Fatal(e)
		}
		if e = verify(r, in); e != nil {
			t.Fatal(e)
		}
	}
}
func TestLargeBounded(t *testing.T) {
	var a, b strings.Builder
	for i := 0; i < maxLines; i++ {
		fmt.Fprintf(&a, "left-%04d example line\n", i)
		fmt.Fprintf(&b, "right-%04d example line\n", i)
	}
	start := time.Now()
	r, e := compare(Input{a.String(), b.String()})
	if e != nil {
		t.Fatal(e)
	}
	t.Logf("real 6000+6000 unrelated lines elapsed=%s", time.Since(start))
	if r.Added != 6000 || r.Removed != 6000 || r.Equal != 0 {
		t.Fatal("counts")
	}
}
func TestArchive(t *testing.T) {
	dir := t.TempDir()
	root, e := os.OpenRoot(dir)
	if e != nil {
		t.Fatal(e)
	}
	defer root.Close()
	r, e := compare(Input{"a\n", "b\n"})
	if e != nil {
		t.Fatal(e)
	}
	raw, _ := bytesReport(r)
	id := hash(raw)
	app := &App{root: root, state: State{Status: "done", ID: id, Report: &r}}
	name, e := app.Export(id)
	if e != nil {
		t.Fatal(e)
	}
	before, e := os.ReadFile(filepath.Join(dir, name))
	if e != nil {
		t.Fatal(e)
	}
	if !reflect.DeepEqual(before, raw) {
		t.Fatal("export mismatch")
	}
	again, e := app.Export(id)
	if e != nil || again != name {
		t.Fatal("idempotent export", e)
	}
	h, e := app.History()
	if e != nil || len(h) != 1 {
		t.Fatal(h, e)
	}
	fresh := &App{root: root}
	s, e := fresh.Restore(id)
	if e != nil || !reflect.DeepEqual(*s.Report, r) {
		t.Fatal("restore", e)
	}
	if _, e = fresh.Restore("../outside"); e == nil {
		t.Fatal("invalid ID")
	}
	if e = os.WriteFile(filepath.Join(dir, name), []byte("tampered"), 0600); e != nil {
		t.Fatal(e)
	}
	if _, e = app.Export(id); e == nil {
		t.Fatal("overwrote tampered file")
	}
	if _, e = fresh.Restore(id); e == nil {
		t.Fatal("accepted corrupt file")
	}
	v, _ := os.ReadFile(filepath.Join(dir, name))
	if string(v) != "tampered" {
		t.Fatal("tampered file changed")
	}
}
func TestPartialArchive(t *testing.T) {
	dir := t.TempDir()
	root, e := os.OpenRoot(dir)
	if e != nil {
		t.Fatal(e)
	}
	defer root.Close()
	r, _ := compare(Input{"a\n", "x\n"})
	raw, _ := bytesReport(r)
	id := hash(raw)
	app := &App{root: root, state: State{Status: "done", ID: id, Report: &r}}
	if e = os.WriteFile(filepath.Join(dir, "pending-"+id+".json"), []byte("partial"), 0600); e != nil {
		t.Fatal(e)
	}
	if _, e = app.Export(id); e == nil {
		t.Fatal("pending should block")
	}
	h, e := app.History()
	if e != nil || len(h) != 0 {
		t.Fatal("partial published")
	}
	v, _ := os.ReadFile(filepath.Join(dir, "pending-"+id+".json"))
	if string(v) != "partial" {
		t.Fatal("partial changed")
	}
}
func TestInvalidReport(t *testing.T) {
	r, _ := compare(Input{"a\n", "b\n"})
	r.Rows[0].New = 99
	b, _ := bytesReport(r)
	if _, e := parseReport(b); e == nil {
		t.Fatal("bad row accepted")
	}
}

func TestNegativeLine(t *testing.T) {
	r, _ := compare(Input{"", "x"})
	r.Rows[0].Old = -1
	r.Rows[0].Kind = "change"
	r.Removed = 1
	b, _ := bytesReport(r)
	if _, e := parseReport(b); e == nil {
		t.Fatal("negative line accepted")
	}
}
