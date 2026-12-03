//go:build !windows

package journal

import (
	"errors"
	"os"
)

func openOutcomeFileMode(path string, create bool) (*os.File, error) {
	return nil, errors.New("durable outcome ledger currently requires Windows")
}
