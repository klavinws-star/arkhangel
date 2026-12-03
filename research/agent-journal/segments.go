package journal

// Rotating, append-only outcome ledger. Sealed segments are retained. The
// original events.log remains locked for the whole agent lifetime; older
// readers reject the first rotation marker rather than silently losing IDs.
// No archive deletion, compaction of identities, or remote reset.
import (
	"errors"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"strings"
)

const outcomeSegmentLimit = 32
const outcomeSegmentHeader = "ARKHANGEL-OUTCOME-2"

func outcomeSegmentName(n int) string {
	if n == 0 {
		return "events.log"
	}
	return fmt.Sprintf("events-%06d.log", n)
}
func outcomeHeaderFor(n int, previous []byte) string {
	if n == 0 {
		return outcomeHeader + "\n"
	}
	return fmt.Sprintf("%s %06d %s\n", outcomeSegmentHeader, n, digest(previous))
}
func outcomeDirectoryEntries(dir string) (int, error) {
	list, e := os.ReadDir(dir)
	if os.IsNotExist(e) {
		return 0, nil
	}
	if e != nil {
		return 0, e
	}
	if len(list) > outcomeSegmentLimit {
		return 0, errors.New("too many outcome journal entries")
	}
	// Require exact contiguous names; missing base/segment or any unexpected
	// file fails closed. Never reconstruct history from remaining suffix.
	known := map[string]bool{}
	for _, ent := range list {
		if ent.IsDir() || ent.Type()&os.ModeSymlink != 0 {
			return 0, errors.New("unsafe journal directory entry")
		}
		known[ent.Name()] = true
	}
	for i := 0; i < len(list); i++ {
		if !known[outcomeSegmentName(i)] {
			return 0, errors.New("missing or unexpected outcome segment")
		}
	}
	return len(list), nil
}
func readOutcomeSegment(f *os.File) ([]byte, error) {
	st, e := f.Stat()
	if e != nil {
		return nil, e
	}
	if !st.Mode().IsRegular() || st.Size() > outcomeMaxBytes {
		return nil, errors.New("invalid or oversized outcome segment")
	}
	if _, e = f.Seek(0, io.SeekStart); e != nil {
		return nil, e
	}
	b, e := io.ReadAll(io.LimitReader(f, outcomeMaxBytes+1))
	if e != nil {
		return nil, e
	}
	if len(b) > outcomeMaxBytes {
		return nil, errors.New("oversized outcome segment")
	}
	if _, e = f.Seek(0, io.SeekEnd); e != nil {
		return nil, e
	}
	return b, nil
}
func syncOutcomeHeader(f *os.File, header string) error {
	n, e := f.WriteString(header)
	if e == nil && n != len(header) {
		e = io.ErrShortWrite
	}
	if e == nil {
		e = f.Sync()
	}
	return e
}

// Header is bound to the exact sealed predecessor bytes, including its
// marker. The marker itself binds the predecessor body. Both are checked.
func (j *OutcomeJournal) parseSegment(b []byte, header string, index int) (bool, error) {
	if !strings.HasPrefix(string(b), header) || !strings.HasSuffix(string(b), "\n") {
		return false, errors.New("invalid or incomplete outcome segment header/data")
	}
	lines := strings.Split(strings.TrimSuffix(string(b[len(header):]), "\n"), "\n")
	if len(b) == len(header) {
		lines = nil
	}
	j.segmentJobs = 0
	offset := len(header)
	sealed := false
	for i, line := range lines {
		fields := strings.Split(line, " ")
		if len(fields) != 2 || !validOutcomeDigest(fields[1]) {
			return false, errors.New("invalid outcome ledger record")
		}
		id := fields[1]
		switch fields[0] {
		case "begin":
			if sealed || j.pending != "" || j.seen[id] || j.segmentJobs >= outcomeMaxJobs {
				return false, errors.New("invalid outcome begin record")
			}
			j.seen[id] = true
			j.pending = id
			j.segmentJobs++
		case "done", "reviewed-applied", "reviewed-not-applied":
			if sealed || j.pending != id {
				return false, errors.New("invalid outcome completion record")
			}
			if fields[0] == "done" {
				j.confirmed[id] = true
			}
			j.pending = ""
		case "rotate":
			if i != len(lines)-1 || j.pending != "" || j.segmentJobs != outcomeMaxJobs || index >= outcomeSegmentLimit-1 || digest(b[:offset]) != id {
				return false, errors.New("invalid outcome rotation seal")
			}
			sealed = true
		default:
			return false, errors.New("unknown outcome record")
		}
		offset += len(line) + 1
	}
	return sealed, nil
}
func openSegmentedJournal(dir string) (*OutcomeJournal, error) {
	count, e := outcomeDirectoryEntries(dir)
	if e != nil {
		return nil, e
	}
	j := &OutcomeJournal{dir: dir, seen: map[string]bool{}, confirmed: map[string]bool{}}
	fail := func(err error) (*OutcomeJournal, error) { _ = j.Close(); return nil, err }
	if count == 0 {
		f, e := openOutcomeFileMode(filepath.Join(dir, outcomeSegmentName(0)), true)
		if e != nil {
			return fail(e)
		}
		j.files = append(j.files, f)
		j.file = f
		if e = syncOutcomeHeader(f, outcomeHeader+"\n"); e != nil {
			return fail(e)
		}
		return j, nil
	}
	var previous []byte
	var sealed bool
	for index := 0; index < count; index++ {
		f, e := openOutcomeFileMode(filepath.Join(dir, outcomeSegmentName(index)), false)
		if e != nil {
			return fail(e)
		}
		j.files = append(j.files, f)
		b, e := readOutcomeSegment(f)
		if e != nil {
			return fail(e)
		}
		if index > 0 && !sealed {
			// The only safe interrupted preparation is an exact empty successor
			// of a full, completely settled segment. No history is invented.
			seal := "rotate " + digest(previous) + "\n"
			expected := outcomeHeaderFor(index, append(append([]byte(nil), previous...), []byte(seal)...))
			if index != count-1 || j.pending != "" || j.segmentJobs != outcomeMaxJobs || string(b) != expected {
				return fail(errors.New("uncommitted or damaged outcome rotation; local inspection required"))
			}
			j.prepared = f
			return j, nil
		}
		header := outcomeHeaderFor(index, previous)
		sealed, e = j.parseSegment(b, header, index)
		if e != nil {
			return fail(e)
		}
		j.file = f
		j.segment = index
		previous = b
	}
	// A seal without its linked successor is ambiguous (lost file vs crash).
	// Refuse to reconstruct or drop any historical replay barrier.
	if sealed {
		return fail(errors.New("sealed journal is missing its next segment; local inspection required"))
	}
	return j, nil
}

// Rotation never replaces or deletes an existing segment. Prepare the next
// header before sealing the old one. A fully matching empty preparation
// can be resumed on next Begin; all ambiguous states fail closed. No operation
// can be dispatched into a new segment before both writes have been synced.
func (j *OutcomeJournal) rotate() error {
	if j.broken || j.file == nil || j.pending != "" || j.segmentJobs != outcomeMaxJobs {
		return errors.New("journal not ready for rotation")
	}
	if j.segment+1 >= outcomeSegmentLimit {
		return errors.New("outcome journal capacity reached; local archival policy required")
	}
	old, e := readOutcomeSegment(j.file)
	if e != nil {
		j.broken = true
		return e
	}
	seal := "rotate " + digest(old) + "\n"
	sealed := append(append([]byte(nil), old...), []byte(seal)...)
	nextIndex := j.segment + 1
	f := j.prepared
	header := outcomeHeaderFor(nextIndex, sealed)
	if f == nil {
		f, e = openOutcomeFileMode(filepath.Join(j.dir, outcomeSegmentName(nextIndex)), true)
		if e != nil {
			j.broken = true
			return e
		}
		j.files = append(j.files, f)
		if e = syncOutcomeHeader(f, header); e != nil {
			j.broken = true
			return e
		}
	} else {
		b, readErr := readOutcomeSegment(f)
		if readErr != nil || string(b) != header {
			j.broken = true
			return errors.New("prepared outcome segment changed")
		}
		if e = f.Sync(); e != nil {
			j.broken = true
			return e
		}
	}
	if e = j.append(strings.TrimSuffix(seal, "\n")); e != nil {
		return e
	}
	j.prepared = nil
	j.file = f
	j.segment = nextIndex
	j.segmentJobs = 0
	return nil
}
