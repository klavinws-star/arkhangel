//go:build windows

package slots

import (
	"context"
	"errors"
	"time"
)

// OwnedOutcome distinguishes evidence of process-tree exit from application
// effects. An exit code is never evidence that an external write succeeded.
type OwnedOutcome struct {
	TreeEmpty   bool
	RootCode    uint32
	Interrupted bool
}

// RunOwned reuses the private kernel Job Object; no arbitrary PID adoption.
// Call only from a trusted supervisor with a reviewed executable and args.
func RunOwned(ctx context.Context, exe string, args, env []string, cwd string, cleanup time.Duration) (out OwnedOutcome, err error) {
	if ctx == nil || cleanup <= 0 || cleanup > 30*time.Second {
		return out, errors.New("invalid execution budget")
	}
	if _, ok := ctx.Deadline(); !ok {
		return out, errors.New("execution deadline required")
	}
	if err = ctx.Err(); err != nil {
		return out, err
	}
	job, err := NewOwnedJob()
	if err != nil {
		return out, err
	}
	defer func() { err = errors.Join(err, job.Close()) }()
	if err = job.Start(exe, args, env, cwd); err != nil {
		return out, err
	}
	ticker := time.NewTicker(20 * time.Millisecond)
	defer ticker.Stop()
	for {
		n, e := job.ActiveCount()
		if e != nil {
			return out, errors.Join(e, job.Abort(cleanup))
		}
		if n == 0 {
			out.TreeEmpty = true
			out.RootCode, err = job.ExitCode()
			return out, err
		}
		select {
		case <-ctx.Done():
			out.Interrupted = true
			if e = job.Abort(cleanup); e != nil {
				return out, errors.Join(ctx.Err(), e)
			}
			out.TreeEmpty = true
			out.RootCode, e = job.ExitCode()
			return out, errors.Join(ctx.Err(), e)
		case <-ticker.C:
		}
	}
}
