package journal

// Local append-only outcome ledger. Never stores command arguments, output,
// credentials or raw job IDs. This is a conservative maintenance barrier,
// not an execution retry queue. There is deliberately no remote reset.
import (
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"strings"
	"sync"
)

const outcomeHeader = "ARKHANGEL-OUTCOME-1"
const outcomeMaxJobs = 4096
const outcomeMaxBytes = 1024 * 1024

type OutcomeJournal struct {
	mu          sync.Mutex
	file        *os.File
	files       []*os.File
	dir         string
	segment     int
	segmentJobs int
	prepared    *os.File
	seen        map[string]bool
	confirmed   map[string]bool
	pending     string
	broken      bool
}

func outcomeDigest(id string) string {
	sum := sha256.Sum256([]byte(id))
	return hex.EncodeToString(sum[:])
}
func validOutcomeDigest(id string) bool {
	b, e := hex.DecodeString(id)
	return e == nil && len(b) == 32 && strings.ToLower(id) == id
}

// Open requires an existing dedicated directory chosen by the caller.
// This public research module has no connection to real device permissions.
func Open(dir string) (*OutcomeJournal, error) {
	if !filepath.IsAbs(dir) || filepath.Clean(dir) != dir {
		return nil, errors.New("absolute clean journal directory required")
	}
	info, e := os.Lstat(dir)
	if e != nil {
		return nil, e
	}
	if !info.IsDir() || info.Mode()&os.ModeSymlink != 0 {
		return nil, errors.New("unsafe journal directory")
	}
	resolved, e := filepath.EvalSymlinks(dir)
	if e != nil {
		return nil, e
	}
	if !strings.EqualFold(resolved, dir) {
		return nil, errors.New("redirected journal directory")
	}
	return openSegmentedJournal(dir)
}
func digest(b []byte) string { sum := sha256.Sum256(b); return hex.EncodeToString(sum[:]) }
func (j *OutcomeJournal) append(line string) error {
	if j.broken || j.file == nil {
		return errors.New("outcome journal unavailable")
	}
	n, e := j.file.WriteString(line + "\n")
	if e == nil && n != len(line)+1 {
		e = io.ErrShortWrite
	}
	if e == nil {
		e = j.file.Sync()
	}
	if e != nil {
		j.broken = true
		return fmt.Errorf("outcome journal write failed: %w", e)
	}
	return nil
}
func (j *OutcomeJournal) Begin(id string) error {
	j.mu.Lock()
	defer j.mu.Unlock()
	if j.broken || j.file == nil || j.pending != "" {
		return errors.New("previous control outcome unresolved; local reconciliation required")
	}
	if len(id) == 0 || len(id) > 256 {
		return errors.New("invalid control job ID")
	}
	key := outcomeDigest(id)
	if j.seen[key] {
		return errors.New("duplicate control job rejected")
	}
	if j.segmentJobs >= outcomeMaxJobs {
		if e := j.rotate(); e != nil {
			return e
		}
	}
	if e := j.append("begin " + key); e != nil {
		return e
	}
	j.seen[key] = true
	j.segmentJobs++
	j.pending = key
	return nil
}
func (j *OutcomeJournal) Complete(id string) error {
	j.mu.Lock()
	defer j.mu.Unlock()
	key := outcomeDigest(id)
	if j.pending != key || !j.seen[key] {
		return errors.New("outcome completion mismatch")
	}
	if e := j.append("done " + key); e != nil {
		return e
	}
	j.confirmed[key] = true
	j.pending = ""
	return nil
}

// A proposal must be positively acknowledged, not merely reviewed, and
// its distinct local application must never have been attempted before.
func (j *OutcomeJournal) automaticApprovalAllowed(proposalDigest, approvalID string) bool {
	if j == nil {
		return proposalDigest == ""
	}
	j.mu.Lock()
	defer j.mu.Unlock()
	return !j.broken && j.file != nil && j.pending == "" && validOutcomeDigest(proposalDigest) && j.confirmed[proposalDigest] && !j.seen[outcomeDigest(approvalID)]
}
func (j *OutcomeJournal) Quiescent() bool {
	if j == nil {
		return true
	} // legacy opt-out
	j.mu.Lock()
	defer j.mu.Unlock()
	return !j.broken && j.file != nil && j.pending == ""
}
func (j *OutcomeJournal) Close() error {
	j.mu.Lock()
	defer j.mu.Unlock()
	var e error
	for i := len(j.files) - 1; i >= 0; i-- {
		e = errors.Join(e, j.files[i].Close())
	}
	j.files = nil
	j.file = nil
	return e
}

// Local-only owner acknowledgement. This is not a verified OS result, a
// permission grant or an execution replay. The original digest stays in
// seen forever within this ledger, including when the owner says not applied.
func (j *OutcomeJournal) reviewPending(expected, disposition string) error {
	j.mu.Lock()
	defer j.mu.Unlock()
	if j.broken || j.file == nil || !validOutcomeDigest(expected) || j.pending != expected || !j.seen[expected] {
		return errors.New("pending outcome changed or unavailable")
	}
	var event string
	switch disposition {
	case "applied":
		event = "reviewed-applied"
	case "not-applied":
		event = "reviewed-not-applied"
	default:
		return errors.New("invalid local review disposition")
	}
	if e := j.append(event + " " + expected); e != nil {
		return e
	}
	j.pending = ""
	return nil
}

type OutcomeStatus struct {
	Recorded int
	Pending  string
	Capacity int
}

func (j *OutcomeJournal) Status() (OutcomeStatus, error) {
	j.mu.Lock()
	defer j.mu.Unlock()
	if j.broken || j.file == nil {
		return OutcomeStatus{}, errors.New("outcome journal unavailable")
	}
	return OutcomeStatus{Recorded: len(j.seen), Pending: j.pending, Capacity: outcomeMaxJobs * outcomeSegmentLimit}, nil
}
