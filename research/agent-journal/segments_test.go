//go:build windows

package journal

import (
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
)

func seedOutcomeSegment(t *testing.T, dir string, index int, previous []byte, seal bool) []byte {
	t.Helper()
	var b strings.Builder
	b.WriteString(outcomeHeaderFor(index, previous))
	for i := 0; i < outcomeMaxJobs; i++ {
		id := outcomeDigest(fmt.Sprintf("fixture-%d-%d", index, i))
		event := "done"
		if i == 1 {
			event = "reviewed-not-applied"
		} else if i == 2 {
			event = "reviewed-applied"
		}
		fmt.Fprintf(&b, "begin %s\n%s %s\n", id, event, id)
	}
	if seal {
		fmt.Fprintf(&b, "rotate %s\n", digest([]byte(b.String())))
	}
	raw := []byte(b.String())
	if e := os.WriteFile(filepath.Join(dir, outcomeSegmentName(index)), raw, 0600); e != nil {
		t.Fatal(e)
	}
	return raw
}
func ledgerFixture(t *testing.T) string {
	t.Helper()
	dir := t.TempDir()
	t.Setenv("ARKHANGEL_PUBLIC_JOURNAL_FIXTURE", dir)
	return dir
}
func TestOutcomeRotationPreservesAllIDs(t *testing.T) {
	dir := ledgerFixture(t)
	old := seedOutcomeSegment(t, dir, 0, nil, false)
	j, e := Open(dir)
	if e != nil {
		t.Fatal(e)
	}
	if e = j.Begin("fixture-0-0"); e == nil {
		t.Fatal("replayed legacy job")
	}
	if e = j.Begin("new-segment-job"); e != nil {
		t.Fatal(e)
	}
	if j.segment != 1 || j.segmentJobs != 1 || j.Quiescent() {
		t.Fatal("rotation state wrong")
	}
	if other, e := Open(dir); e == nil {
		other.Close()
		t.Fatal("second agent acquired original lock")
	}
	if e = j.Complete("new-segment-job"); e != nil {
		t.Fatal(e)
	}
	if e = j.Close(); e != nil {
		t.Fatal(e)
	}
	actual, e := os.ReadFile(filepath.Join(dir, outcomeSegmentName(0)))
	if e != nil {
		t.Fatal(e)
	}
	expected := string(old) + "rotate " + digest(old) + "\n"
	if string(actual) != expected {
		t.Fatal("prior history changed")
	}
	j, e = Open(dir)
	if e != nil {
		t.Fatal(e)
	}
	defer j.Close()
	state, e := j.Status()
	if e != nil || state.Recorded != outcomeMaxJobs+1 || state.Capacity != outcomeMaxJobs*outcomeSegmentLimit || state.Pending != "" {
		t.Fatal(state, e)
	}
	for _, id := range []string{"fixture-0-0", "fixture-0-1", "fixture-0-2", "new-segment-job"} {
		if e = j.Begin(id); e == nil {
			t.Fatal("history lost", id)
		}
	}
	if !j.automaticApprovalAllowed(outcomeDigest("fixture-0-0"), "local-approval:unused") {
		t.Fatal("confirmed old proposal lost")
	}
	if j.automaticApprovalAllowed(outcomeDigest("fixture-0-1"), "local-approval:unused") {
		t.Fatal("reviewed ID became confirmed")
	}
	if e = j.Begin("pending-after-rotation"); e != nil {
		t.Fatal(e)
	}
	j.Close()
	j, e = Open(dir)
	if e != nil {
		t.Fatal(e)
	}
	defer j.Close()
	if j.Quiescent() {
		t.Fatal("pending after rotation lost")
	}
	if e = j.Begin("new"); e == nil {
		t.Fatal("unresolved pending did not block")
	}
	if e = j.reviewPending(outcomeDigest("pending-after-rotation"), "not-applied"); e != nil {
		t.Fatal(e)
	}
	if e = j.Begin("pending-after-rotation"); e == nil {
		t.Fatal("reviewed ID replayed")
	}
}
func TestOutcomeRotationInterruptedOrCorrupt(t *testing.T) {
	for _, mode := range []string{"orphan", "missing", "changed-sealed", "missing-base", "bad-successor", "truncated-seal"} {
		t.Run(mode, func(t *testing.T) {
			dir := ledgerFixture(t)
			seal := mode != "orphan"
			previous := seedOutcomeSegment(t, dir, 0, nil, seal)
			base := filepath.Join(dir, outcomeSegmentName(0))
			next := filepath.Join(dir, outcomeSegmentName(1))
			if mode != "missing" {
				header := outcomeHeaderFor(1, previous)
				if mode == "bad-successor" {
					header = outcomeHeaderFor(1, []byte("wrong predecessor"))
				}
				if e := os.WriteFile(next, []byte(header), 0600); e != nil {
					t.Fatal(e)
				}
			}
			switch mode {
			case "changed-sealed":
				changed := strings.Replace(string(previous), "done ", "reviewed-applied ", 1)
				if e := os.WriteFile(base, []byte(changed), 0600); e != nil {
					t.Fatal(e)
				}
			case "missing-base":
				if e := os.Remove(base); e != nil {
					t.Fatal(e)
				}
			case "truncated-seal":
				if e := os.WriteFile(base, previous[:len(previous)-10], 0600); e != nil {
					t.Fatal(e)
				}
			}
			if j, e := Open(dir); e == nil {
				j.Close()
				t.Fatal("ambiguous chain accepted")
			}
			if mode == "missing-base" {
				if _, e := os.Stat(base); !os.IsNotExist(e) {
					t.Fatal("missing history silently recreated")
				}
			}
		})
	}
}
func TestOutcomeRotationAcrossThreeSegments(t *testing.T) {
	dir := ledgerFixture(t)
	prev := seedOutcomeSegment(t, dir, 0, nil, true)
	seedOutcomeSegment(t, dir, 1, prev, false)
	j, e := Open(dir)
	if e != nil {
		t.Fatal(e)
	}
	if e = j.Begin("third"); e != nil {
		t.Fatal(e)
	}
	if e = j.Complete("third"); e != nil {
		t.Fatal(e)
	}
	j.Close()
	j, e = Open(dir)
	if e != nil {
		t.Fatal(e)
	}
	defer j.Close()
	st, e := j.Status()
	if e != nil || st.Recorded != 2*outcomeMaxJobs+1 || j.segment != 2 {
		t.Fatal(st, e)
	}
	for _, id := range []string{"fixture-0-3", "fixture-1-3", "third"} {
		if e = j.Begin(id); e == nil {
			t.Fatal("replay", id)
		}
	}
}
func TestOutcomeRotationCrashFixture(t *testing.T) {
	if os.Getenv("ARKHANGEL_ROTATE_CRASH_FIXTURE") != "1" {
		return
	}
	dir := os.Getenv("ARKHANGEL_PUBLIC_JOURNAL_FIXTURE")
	if dir == "" {
		t.Fatal("missing fixture directory")
	}
	j, e := Open(dir)
	if e != nil {
		t.Fatal(e)
	}
	if e = j.rotate(); e != nil {
		t.Fatal(e)
	}
	os.Exit(73)
}
func TestOutcomeRotationProcessCrash(t *testing.T) {
	dir := ledgerFixture(t)
	seedOutcomeSegment(t, dir, 0, nil, false)
	cmd := exec.Command(os.Args[0], "-test.run=^TestOutcomeRotationCrashFixture$")
	cmd.Env = append(os.Environ(), "ARKHANGEL_ROTATE_CRASH_FIXTURE=1")
	output, e := cmd.CombinedOutput()
	if x, ok := e.(*exec.ExitError); !ok || x.ExitCode() != 73 {
		t.Fatalf("fixture did not exit after rotation: %v %s", e, output)
	}
	j, e := Open(dir)
	if e != nil {
		t.Fatal(e)
	}
	defer j.Close()
	st, e := j.Status()
	if e != nil || st.Recorded != outcomeMaxJobs || j.segment != 1 || st.Pending != "" {
		t.Fatal(st, e)
	}
	if e = j.Begin("fixture-0-0"); e == nil {
		t.Fatal("crash lost historical ID")
	}
	if e = j.Begin("first-after-crash"); e != nil {
		t.Fatal(e)
	}
	if e = j.Complete("first-after-crash"); e != nil {
		t.Fatal(e)
	}
}
func TestOutcomeRotationTotalCapacity(t *testing.T) {
	dir := ledgerFixture(t)
	var previous []byte
	for i := 0; i < outcomeSegmentLimit; i++ {
		previous = seedOutcomeSegment(t, dir, i, previous, i < outcomeSegmentLimit-1)
	}
	j, e := Open(dir)
	if e != nil {
		t.Fatal(e)
	}
	defer j.Close()
	st, e := j.Status()
	if e != nil || st.Recorded != 131072 || st.Capacity != 131072 {
		t.Fatal(st, e)
	}
	if e = j.Begin("capacity-overflow"); e == nil {
		t.Fatal("capacity overflow accepted")
	}
	if !j.Quiescent() {
		t.Fatal("capacity error falsely reported uncertain execution")
	}
	if e = j.Begin("fixture-0-0"); e == nil {
		t.Fatal("earliest tombstone lost")
	}
	if e = j.Begin("fixture-31-4095"); e == nil {
		t.Fatal("latest tombstone lost")
	}
	entries, e := os.ReadDir(dir)
	if e != nil || len(entries) != outcomeSegmentLimit {
		t.Fatal("capacity overflow altered journal directory", e)
	}
}

func TestOutcomeRotationResumeExactPreparation(t *testing.T) {
	dir := ledgerFixture(t)
	old := seedOutcomeSegment(t, dir, 0, nil, false)
	seal := "rotate " + digest(old) + "\n"
	sealed := append(append([]byte(nil), old...), []byte(seal)...)
	header := outcomeHeaderFor(1, sealed)
	next := filepath.Join(dir, outcomeSegmentName(1))
	if e := os.WriteFile(next, []byte(header), 0600); e != nil {
		t.Fatal(e)
	}
	j, e := Open(dir)
	if e != nil {
		t.Fatal(e)
	}
	if j.prepared == nil || j.segment != 0 || !j.Quiescent() {
		t.Fatal("valid prepared state not restored")
	}
	j.Close()
	raw, e := os.ReadFile(filepath.Join(dir, outcomeSegmentName(0)))
	if e != nil || string(raw) != string(old) {
		t.Fatal("inspection modified original", e)
	}
	j, e = Open(dir)
	if e != nil {
		t.Fatal(e)
	}
	if e = j.Begin("resume-prepared"); e != nil {
		t.Fatal(e)
	}
	if j.segment != 1 || j.prepared != nil {
		t.Fatal("prepared segment not activated")
	}
	if e = j.Complete("resume-prepared"); e != nil {
		t.Fatal(e)
	}
	j.Close()
	j, e = Open(dir)
	if e != nil {
		t.Fatal(e)
	}
	defer j.Close()
	if e = j.Begin("resume-prepared"); e == nil {
		t.Fatal("resumed ID lost")
	}
	if e = j.Begin("fixture-0-0"); e == nil {
		t.Fatal("old ID lost")
	}
}
func TestOutcomeRotationPreparedWithRecordsRejected(t *testing.T) {
	dir := ledgerFixture(t)
	old := seedOutcomeSegment(t, dir, 0, nil, false)
	sealed := append(append([]byte(nil), old...), []byte("rotate "+digest(old)+"\n")...)
	body := outcomeHeaderFor(1, sealed) + "begin " + outcomeDigest("unexpected") + "\n"
	if e := os.WriteFile(filepath.Join(dir, outcomeSegmentName(1)), []byte(body), 0600); e != nil {
		t.Fatal(e)
	}
	if j, e := Open(dir); e == nil {
		j.Close()
		t.Fatal("uncommitted successor with records accepted")
	}
}
