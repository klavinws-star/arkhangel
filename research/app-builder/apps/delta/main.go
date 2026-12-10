package main

import (
	"bytes"
	"context"
	"embed"
	"encoding/json"
	"errors"
	"fmt"
	"github.com/wailsapp/wails/v2"
	"github.com/wailsapp/wails/v2/pkg/options"
	"github.com/wailsapp/wails/v2/pkg/options/assetserver"
	"github.com/wailsapp/wails/v2/pkg/options/windows"
	"io"
	"io/fs"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"strings"
	"sync"
	"time"
)

//go:embed ui/*
var assets embed.FS
var validID = regexp.MustCompile("^[a-f0-9]{64}$")

type State struct {
	Status  string  `json:"status"`
	Message string  `json:"message"`
	ID      string  `json:"id"`
	Report  *Report `json:"report,omitempty"`
}
type Entry struct {
	ID      string `json:"id"`
	Added   int    `json:"added"`
	Removed int    `json:"removed"`
	Equal   int    `json:"equal"`
}
type App struct {
	mu            sync.Mutex
	root          *os.Root
	state         State
	cancel        context.CancelFunc
	done          chan struct{}
	cancelled     bool
	closing       bool
	workerExe     string
	workerStarted chan int
}
type bounded struct {
	b   bytes.Buffer
	max int
}

func (b *bounded) Write(p []byte) (int, error) {
	if b.b.Len()+len(p) > b.max {
		return 0, errors.New("output limit")
	}
	return b.b.Write(p)
}
func worker() error {
	var in Input
	d := json.NewDecoder(io.LimitReader(os.Stdin, 13*maxBytes))
	d.DisallowUnknownFields()
	if e := d.Decode(&in); e != nil {
		return e
	}
	if d.Decode(new(any)) != io.EOF {
		return errors.New("trailing worker input")
	}
	r, e := compare(in)
	if e != nil {
		return e
	}
	b, e := bytesReport(r)
	if e != nil {
		return e
	}
	_, e = os.Stdout.Write(b)
	return e
}
func (a *App) Start(in Input) (State, error) {
	in, e := validate(in)
	if e != nil {
		return State{}, e
	}
	a.mu.Lock()
	defer a.mu.Unlock()
	if a.closing || a.done != nil {
		return State{}, errors.New("Сравнение уже выполняется.")
	}
	ctx, cancel := context.WithTimeout(context.Background(), 8*time.Second)
	a.cancel = cancel
	a.cancelled = false
	a.done = make(chan struct{})
	a.state = State{Status: "running", Message: "Сравнение строк…"}
	done := a.done
	go func() {
		exe, err := os.Executable()
		if a.workerExe != "" {
			exe = a.workerExe
			err = nil
		}
		var output bounded
		output.max = maxReport
		if err == nil {
			var payload []byte
			payload, err = json.Marshal(in)
			if err == nil {
				cmd := exec.CommandContext(ctx, exe, "--compare-worker")
				cmd.Stdin = bytes.NewReader(payload)
				cmd.Stdout = &output
				cmd.Stderr = io.Discard
				cmd.WaitDelay = time.Second
				err = cmd.Start()
				if err == nil {
					if a.workerStarted != nil {
						a.workerStarted <- cmd.Process.Pid
					}
					err = cmd.Wait()
				}
			}
		}
		var r Report
		if err == nil {
			r, err = parseReport(output.b.Bytes())
			if err == nil {
				err = verify(r, in)
			}
		}
		a.mu.Lock()
		defer a.mu.Unlock()
		defer close(done)
		defer cancel()
		a.done = nil
		a.cancel = nil
		if a.cancelled {
			a.state = State{Status: "cancelled", Message: "Сравнение остановлено; результат не опубликован."}
			return
		}
		if err != nil {
			a.state = State{Status: "failed", Message: "Не удалось завершить сравнение. Исходные данные не изменены."}
			return
		}
		raw, err := bytesReport(r)
		if err != nil {
			a.state = State{Status: "failed", Message: "Отчёт слишком велик."}
			return
		}
		a.state = State{Status: "done", ID: hash(raw), Report: &r, Message: "Сравнение завершено."}
	}()
	return a.state, nil
}
func (a *App) Poll() State { a.mu.Lock(); defer a.mu.Unlock(); return a.state }
func (a *App) Cancel() State {
	a.mu.Lock()
	defer a.mu.Unlock()
	if a.done != nil {
		a.cancelled = true
		a.cancel()
		a.state = State{Status: "cancelling", Message: "Ожидание остановки процесса…"}
	}
	return a.state
}
func (a *App) shutdown() {
	a.mu.Lock()
	a.closing = true
	done := a.done
	if a.cancel != nil {
		a.cancelled = true
		a.cancel()
	}
	a.mu.Unlock()
	if done != nil {
		<-done
	}
}
func (a *App) read(id string) (Report, error) {
	if !validID.MatchString(id) {
		return Report{}, errors.New("Invalid report ID")
	}
	f, e := a.root.Open("delta-" + id + ".json")
	if e != nil {
		return Report{}, e
	}
	defer f.Close()
	st, e := f.Stat()
	if e != nil || !st.Mode().IsRegular() || st.Size() > maxReport {
		return Report{}, errors.New("Invalid report file")
	}
	b, e := io.ReadAll(io.LimitReader(f, maxReport+1))
	if e != nil || hash(b) != id {
		return Report{}, errors.New("Report hash mismatch")
	}
	return parseReport(b)
}
func (a *App) Export(id string) (string, error) {
	a.mu.Lock()
	defer a.mu.Unlock()
	if a.state.Status != "done" || a.state.ID != id || a.state.Report == nil || !validID.MatchString(id) {
		return "", errors.New("Отчёт устарел.")
	}
	raw, e := bytesReport(*a.state.Report)
	if e != nil {
		return "", e
	}
	name := "delta-" + id + ".json"
	if _, e = a.read(id); e == nil {
		return name, nil
	}
	if _, e = a.root.Lstat(name); !errors.Is(e, fs.ErrNotExist) {
		return "", errors.New("Конфликт существующего отчёта.")
	}
	// Publish via exclusive hard link; staged partial file never becomes a report.
	tmp := "pending-" + id + ".json"
	f, e := a.root.OpenFile(tmp, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
	if e != nil {
		return "", errors.New("Найдена незавершённая запись; требуется проверка папки.")
	}
	if _, e = f.Write(raw); e == nil {
		e = f.Sync()
	}
	ce := f.Close()
	if e == nil {
		e = ce
	}
	if e != nil {
		return "", e
	}
	if e = a.root.Link(tmp, name); e != nil {
		return "", e
	}
	if _, e = a.read(id); e != nil {
		return "", e
	}
	_ = a.root.Remove(tmp)
	return name, nil
}
func (a *App) History() ([]Entry, error) {
	a.mu.Lock()
	defer a.mu.Unlock()
	f, e := a.root.Open(".")
	if e != nil {
		return nil, e
	}
	defer f.Close()
	entries, e := f.ReadDir(300)
	if e != nil && e != io.EOF {
		return nil, e
	}
	if len(entries) >= 300 {
		return nil, errors.New("Слишком много объектов в рабочей папке.")
	}
	out := []Entry{}
	for _, item := range entries {
		n := item.Name()
		if !strings.HasPrefix(n, "delta-") || !strings.HasSuffix(n, ".json") {
			continue
		}
		id := strings.TrimSuffix(strings.TrimPrefix(n, "delta-"), ".json")
		r, e := a.read(id)
		if e == nil {
			out = append(out, Entry{id, r.Added, r.Removed, r.Equal})
		}
	}
	return out, nil
}
func (a *App) Restore(id string) (State, error) {
	a.mu.Lock()
	defer a.mu.Unlock()
	if a.done != nil {
		return State{}, errors.New("Сравнение выполняется.")
	}
	r, e := a.read(id)
	if e != nil {
		return State{}, errors.New("Отчёт повреждён или недоступен.")
	}
	a.state = State{Status: "done", ID: id, Report: &r, Message: "Сохранённый отчёт открыт."}
	return a.state, nil
}
func main() {
	if len(os.Args) == 2 && os.Args[1] == "--compare-worker" {
		if e := worker(); e != nil {
			os.Exit(2)
		}
		return
	}
	if len(os.Args) != 2 {
		fmt.Fprintln(os.Stderr, "Provide existing dedicated delta-* workspace")
		os.Exit(2)
	}
	abs, e := filepath.Abs(os.Args[1])
	if e != nil || !strings.HasPrefix(filepath.Base(abs), "delta-") {
		os.Exit(2)
	}
	abs, e = filepath.EvalSymlinks(abs)
	if e != nil || !strings.HasPrefix(filepath.Base(abs), "delta-") {
		os.Exit(2)
	}
	root, e := os.OpenRoot(abs)
	if e != nil {
		os.Exit(2)
	}
	defer root.Close()
	lock, e := root.OpenFile("owner.lock", os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
	if e != nil {
		os.Exit(3)
	}
	defer func() { lock.Close(); root.Remove("owner.lock") }()
	if st, err := root.Lstat("webview"); errors.Is(err, fs.ErrNotExist) {
		if e = root.Mkdir("webview", 0700); e != nil {
			os.Exit(2)
		}
	} else if err != nil || !st.IsDir() || st.Mode()&os.ModeSymlink != 0 {
		os.Exit(2)
	}
	a := &App{root: root, state: State{Status: "idle", Message: "Добавьте два текста."}}
	ui, e := fs.Sub(assets, "ui")
	if e != nil {
		panic(e)
	}
	e = wails.Run(&options.App{Title: "Delta — сравнение текстов", Width: 1240, Height: 790, MinWidth: 780, MinHeight: 540, BackgroundColour: options.NewRGB(244, 242, 237), AssetServer: &assetserver.Options{Assets: ui}, Bind: []interface{}{a}, OnShutdown: func(context.Context) { a.shutdown() }, Windows: &windows.Options{WebviewUserDataPath: filepath.Join(abs, "webview"), Theme: windows.Light, DLLSearchPaths: windows.DLLSearchApplicationDir | windows.DLLSearchSystem32, DisablePinchZoom: true}})
	if e != nil {
		fmt.Fprintln(os.Stderr, e)
		os.Exit(1)
	}
}
