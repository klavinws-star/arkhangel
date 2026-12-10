//go:build windows

package main

// Opt-in inventory-only protocol. The one-shot report guard is unchanged.
import (
	slots "arkhangel/native-slots"
	"bufio"
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"regexp"
	"time"
)

type inventoryFrame struct {
	Version    int      `json:"version"`
	DispatchID string   `json:"dispatchId"`
	Challenge  string   `json:"challenge"`
	Root       string   `json:"root"`
	RootPin    string   `json:"rootPin"`
	Operation  string   `json:"operation"`
	Names      []string `json:"names"`
}
type fileProgress struct {
	Event string           `json:"event"`
	Index int              `json:"index"`
	File  slots.FileDigest `json:"file"`
}
type guardEvent struct {
	Protocol     int             `json:"protocol"`
	Event        string          `json:"event"`
	DispatchID   string          `json:"dispatchId"`
	Challenge    string          `json:"challenge"`
	TreeEmpty    bool            `json:"treeEmpty,omitempty"`
	ActiveBefore uint32          `json:"activeBefore,omitempty"`
	RootExited   bool            `json:"rootExited,omitempty"`
	FilesRead    int             `json:"filesRead"`
	Progress     *fileProgress   `json:"progress,omitempty"`
	Response     json.RawMessage `json:"response,omitempty"`
}

func runInventoryGuard() error {
	if len(os.Args) != 4 {
		return fmt.Errorf("inventory guard invocation")
	}
	hex := regexp.MustCompile(`^[a-f0-9]{64}$`)
	input := bufio.NewScanner(os.Stdin)
	input.Buffer(make([]byte, 8192), 8193)
	if !input.Scan() {
		return fmt.Errorf("inventory request missing")
	}
	raw := append([]byte(nil), input.Bytes()...)
	q := inventoryFrame{}
	dec := json.NewDecoder(bytes.NewReader(raw))
	dec.DisallowUnknownFields()
	if dec.Decode(&q) != nil || dec.Decode(new(any)) != io.EOF || q.Version != 2 || q.Operation != "inventory" || !hex.MatchString(q.DispatchID) || !hex.MatchString(q.Challenge) || !hex.MatchString(q.RootPin) || len(q.Names) < 1 || len(q.Names) > 4 {
		return fmt.Errorf("inventory request denied")
	}
	g, e := slots.HoldQAExecutable(os.Args[2], os.Args[3])
	if e != nil {
		return e
	}
	defer g.Close()
	j, e := slots.NewOwnedJob()
	if e != nil {
		return e
	}
	defer j.Close()
	r, w, e := os.Pipe()
	if e != nil {
		return e
	}
	defer r.Close()
	defer w.Close()
	outR, outW, e := os.Pipe()
	if e != nil {
		return e
	}
	defer outR.Close()
	defer outW.Close()
	env := []string{}
	for _, k := range []string{"SystemRoot", "WINDIR", "SystemDrive", "TEMP", "TMP"} {
		if v, ok := os.LookupEnv(k); ok {
			env = append(env, k+"="+v)
		}
	}
	if e = j.StartWithStdio(g.Path, []string{"--inventory-steps"}, env, filepath.Dir(g.Path), [3]*os.File{r, outW, os.Stderr}); e != nil {
		return e
	}
	r.Close()
	outW.Close()
	frames := make(chan []byte, 6)
	go func() {
		defer close(frames)
		scan := bufio.NewScanner(outR)
		scan.Buffer(make([]byte, 4096), 4097)
		for i := 0; i < 5 && scan.Scan(); i++ {
			frames <- append([]byte(nil), scan.Bytes()...)
		}
		if scan.Scan() || scan.Err() != nil {
			frames <- nil
		}
	}()
	commands := make(chan string, 1)
	go func() {
		defer close(commands)
		for input.Scan() {
			commands <- input.Text()
		}
	}()
	sent := make(chan error, 1)
	go func() { _, err := w.Write(append(raw, '\n')); sent <- err }()
	deadline := time.Now().Add(3500 * time.Millisecond)
	emit := func(ev guardEvent) error {
		ev.Protocol = 2
		ev.DispatchID = q.DispatchID
		ev.Challenge = q.Challenge
		return json.NewEncoder(os.Stdout).Encode(ev)
	}
	if e = emit(guardEvent{Event: "started"}); e != nil {
		return e
	}
	count := 0
	waiting := false
	cancelSeen := false
	var final []byte
	for {
		select {
		case err := <-sent:
			if err != nil {
				return fmt.Errorf("request delivery unconfirmed")
			}
		case cmd, ok := <-commands:
			if !ok {
				_ = j.Abort(time.Second)
				return fmt.Errorf("control channel lost")
			}
			if cmd == "cancel" && !cancelSeen {
				cancelSeen = true
				active, err := j.ActiveCount()
				if err != nil {
					return err
				}
				if active > 0 {
					cleanupDeadline := time.Now().Add(time.Second)
					if e = j.Abort(900 * time.Millisecond); e != nil {
						return e
					}
					// Windows job accounting may reach zero before the root
					// process handle is signaled. Require both within budget.
					for {
						exited, err := j.RootExited()
						if err != nil {
							return err
						}
						if exited {
							break
						}
						if !time.Now().Before(cleanupDeadline) {
							return fmt.Errorf("root stop unconfirmed")
						}
						time.Sleep(2 * time.Millisecond)
					}
					return emit(guardEvent{Event: "cancelled", ActiveBefore: active, TreeEmpty: true, RootExited: true, FilesRead: count})
				}
			} else if cmd == "next" && waiting && !cancelSeen {
				waiting = false
				if _, e = w.Write([]byte("next\n")); e != nil {
					return e
				}
			} else {
				return fmt.Errorf("invalid inventory control")
			}
		case b, ok := <-frames:
			if !ok {
				frames = nil
				if final == nil {
					return fmt.Errorf("helper response missing")
				}
			} else {
				if !json.Valid(b) || final != nil {
					return fmt.Errorf("invalid helper output")
				}
				var progress fileProgress
				if json.Unmarshal(b, &progress) == nil && progress.Event == "file-read" {
					if waiting || count >= len(q.Names) || progress.Index != count || progress.File.Name != q.Names[count] || progress.File.Bytes < 0 || progress.File.Bytes > 16777216 || !hex.MatchString(progress.File.SHA256) {
						return fmt.Errorf("invalid file checkpoint")
					}
					count++
					waiting = true
					if e = emit(guardEvent{Event: "progress", Progress: &progress, FilesRead: count}); e != nil {
						return e
					}
				} else {
					if waiting || count != len(q.Names) {
						return fmt.Errorf("premature helper result")
					}
					final = b
				}
			}
		case <-time.After(5 * time.Millisecond):
		}
		if final != nil && frames == nil {
			n, err := j.ActiveCount()
			if err != nil {
				return err
			}
			exited, err := j.RootExited()
			if err != nil {
				return err
			}
			if n == 0 && exited {
				code, err := j.ExitCode()
				if err != nil || code != 0 {
					return fmt.Errorf("helper exit unconfirmed")
				}
				return emit(guardEvent{Event: "completed", TreeEmpty: true, RootExited: true, FilesRead: count, Response: final})
			}
		}
		if !time.Now().Before(deadline) {
			if e = j.Abort(time.Second); e != nil {
				return e
			}
			return fmt.Errorf("guard deadline")
		}
	}
}
