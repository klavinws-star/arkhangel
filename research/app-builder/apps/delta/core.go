package main

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	dmp "github.com/sergi/go-diff/diffmatchpatch"
	"strings"
	"time"
	"unicode/utf8"
)

const maxBytes = 512 * 1024
const maxLines = 6000
const maxReport = 8 * 1024 * 1024

type Input struct {
	Left  string `json:"left"`
	Right string `json:"right"`
}
type Row struct {
	Kind  string `json:"kind"`
	Old   int    `json:"old"`
	New   int    `json:"new"`
	Left  string `json:"left"`
	Right string `json:"right"`
}
type Report struct {
	Version   int    `json:"version"`
	LeftHash  string `json:"leftHash"`
	RightHash string `json:"rightHash"`
	OldLines  int    `json:"oldLines"`
	NewLines  int    `json:"newLines"`
	Added     int    `json:"added"`
	Removed   int    `json:"removed"`
	Equal     int    `json:"equal"`
	Rows      []Row  `json:"rows"`
}

func hash(b []byte) string      { h := sha256.Sum256(b); return hex.EncodeToString(h[:]) }
func normalize(s string) string { return strings.ReplaceAll(s, "\r\n", "\n") }
func lines(s string) []string {
	if s == "" {
		return nil
	}
	x := strings.SplitAfter(s, "\n")
	if x[len(x)-1] == "" {
		x = x[:len(x)-1]
	}
	return x
}
func validate(in Input) (Input, error) {
	for _, s := range []string{in.Left, in.Right} {
		if len(s) > maxBytes || !utf8.ValidString(s) || strings.ContainsRune(s, 0) {
			return Input{}, errors.New("Только корректный UTF-8 текст до 512 КиБ с каждой стороны.")
		}
	}
	in.Left = normalize(in.Left)
	in.Right = normalize(in.Right)
	if len(lines(in.Left)) > maxLines || len(lines(in.Right)) > maxLines {
		return Input{}, errors.New("Не более 6000 строк с каждой стороны.")
	}
	return in, nil
}
func compare(in Input) (Report, error) {
	in, e := validate(in)
	if e != nil {
		return Report{}, e
	}
	a, b := lines(in.Left), lines(in.Right)
	r := Report{Version: 1, LeftHash: hash([]byte(in.Left)), RightHash: hash([]byte(in.Right)), OldLines: len(a), NewLines: len(b), Rows: []Row{}}
	ids := map[string]rune{}
	dict := map[rune]string{}
	encode := func(xs []string) []rune {
		out := make([]rune, len(xs))
		for i, s := range xs {
			id, ok := ids[s]
			if !ok {
				id = rune(0x10000 + len(ids))
				ids[s] = id
				dict[id] = s
			}
			out[i] = id
		}
		return out
	}
	x, y := encode(a), encode(b)
	engine := dmp.New()
	engine.DiffTimeout = 750 * time.Millisecond
	changes := engine.DiffMainRunes(x, y, false)
	oi, ni := 0, 0
	removed, added := []string{}, []string{}
	flush := func() {
		for i := 0; i < len(removed) || i < len(added); i++ {
			row := Row{Kind: "change"}
			if i < len(removed) {
				oi++
				row.Old = oi
				row.Left = removed[i]
				r.Removed++
			}
			if i < len(added) {
				ni++
				row.New = ni
				row.Right = added[i]
				r.Added++
			}
			if row.Old == 0 {
				row.Kind = "add"
			} else if row.New == 0 {
				row.Kind = "remove"
			}
			r.Rows = append(r.Rows, row)
		}
		removed = nil
		added = nil
	}
	for _, d := range changes {
		for _, c := range d.Text {
			s, ok := dict[c]
			if !ok {
				return Report{}, errors.New("Unexpected diff token")
			}
			switch d.Type {
			case dmp.DiffEqual:
				flush()
				oi++
				ni++
				r.Equal++
				r.Rows = append(r.Rows, Row{Kind: "equal", Old: oi, New: ni, Left: s, Right: s})
			case dmp.DiffDelete:
				removed = append(removed, s)
			case dmp.DiffInsert:
				added = append(added, s)
			default:
				return Report{}, errors.New("Unexpected diff operation")
			}
		}
	}
	flush()
	if err := verify(r, in); err != nil {
		return Report{}, err
	}
	return r, nil
}
func verify(r Report, in Input) error {
	if r.Version != 1 || r.Rows == nil || len(r.Rows) > 2*maxLines {
		return errors.New("Invalid report")
	}
	var a, b strings.Builder
	old, newN, added, removed, equal := 0, 0, 0, 0, 0
	for _, row := range r.Rows {
		if row.Old < 0 || row.New < 0 {
			return errors.New("Negative line number")
		}
		if row.Old > 0 {
			old++
			if row.Old != old || len(lines(row.Left)) != 1 {
				return errors.New("Old line sequence")
			}
			a.WriteString(row.Left)
		} else if row.Left != "" {
			return errors.New("Unexpected left text")
		}
		if row.New > 0 {
			newN++
			if row.New != newN || len(lines(row.Right)) != 1 {
				return errors.New("New line sequence")
			}
			b.WriteString(row.Right)
		} else if row.Right != "" {
			return errors.New("Unexpected right text")
		}
		switch row.Kind {
		case "equal":
			if row.Old == 0 || row.New == 0 || row.Left != row.Right {
				return errors.New("Invalid equal row")
			}
			equal++
		case "change":
			if row.Old == 0 || row.New == 0 {
				return errors.New("Invalid change")
			}
			added++
			removed++
		case "add":
			if row.Old != 0 || row.New == 0 {
				return errors.New("Invalid addition")
			}
			added++
		case "remove":
			if row.Old == 0 || row.New != 0 {
				return errors.New("Invalid removal")
			}
			removed++
		default:
			return errors.New("Invalid row kind")
		}
	}
	if old != r.OldLines || newN != r.NewLines || equal != r.Equal || added != r.Added || removed != r.Removed || a.String() != in.Left || b.String() != in.Right || r.LeftHash != hash([]byte(in.Left)) || r.RightHash != hash([]byte(in.Right)) {
		return fmt.Errorf("Report reconstruction mismatch")
	}
	return nil
}
func bytesReport(r Report) ([]byte, error) {
	b, e := json.MarshalIndent(r, "", "  ")
	if e != nil {
		return nil, e
	}
	if len(b) > maxReport {
		return nil, errors.New("Report exceeds limit")
	}
	return b, nil
}
func parseReport(b []byte) (Report, error) {
	var r Report
	if len(b) > maxReport {
		return r, errors.New("Report exceeds limit")
	}
	if e := json.Unmarshal(b, &r); e != nil {
		return r, e
	}
	var a, c strings.Builder
	for _, row := range r.Rows {
		a.WriteString(row.Left)
		c.WriteString(row.Right)
	}
	in, e := validate(Input{a.String(), c.String()})
	if e != nil {
		return r, e
	}
	return r, verify(r, in)
}
