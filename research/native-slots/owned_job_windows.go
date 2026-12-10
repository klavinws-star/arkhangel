//go:build windows

package slots

// A private kernel job for a disposable QA runtime. Never adopt an existing
// PID, use breakaway flags, elevate, or terminate by process name. All children
// are assigned before their first instruction can run.
import (
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"runtime"
	"sort"
	"strings"
	"syscall"
	"time"
	"unicode/utf16"
	"unsafe"
)

var kernel = syscall.NewLazyDLL("kernel32.dll")
var createJob = kernel.NewProc("CreateJobObjectW")
var setJob = kernel.NewProc("SetInformationJobObject")
var initializeAttrs = kernel.NewProc("InitializeProcThreadAttributeList")
var updateAttr = kernel.NewProc("UpdateProcThreadAttribute")
var deleteAttrs = kernel.NewProc("DeleteProcThreadAttributeList")
var isProcessInJob = kernel.NewProc("IsProcessInJob")
var queryJob = kernel.NewProc("QueryInformationJobObject")
var terminateJob = kernel.NewProc("TerminateJobObject")
var resumeThread = kernel.NewProc("ResumeThread")

type basicLimits struct {
	PerProcessUserTimeLimit, PerJobUserTimeLimit int64
	LimitFlags                                   uint32
	MinimumWorkingSetSize, MaximumWorkingSetSize uintptr
	ActiveProcessLimit                           uint32
	Affinity                                     uintptr
	PriorityClass, SchedulingClass               uint32
}
type ioCounters struct {
	ReadOperationCount, WriteOperationCount, OtherOperationCount uint64
	ReadTransferCount, WriteTransferCount, OtherTransferCount    uint64
}
type extendedLimits struct {
	BasicLimitInformation                                                        basicLimits
	IoInfo                                                                       ioCounters
	ProcessMemoryLimit, JobMemoryLimit, PeakProcessMemoryUsed, PeakJobMemoryUsed uintptr
}
type jobAccounting struct {
	TotalUserTime, TotalKernelTime, ThisPeriodTotalUserTime, ThisPeriodTotalKernelTime int64
	TotalPageFaultCount, TotalProcesses, ActiveProcesses, TotalTerminatedProcesses     uint32
}

type OwnedJob struct {
	handle syscall.Handle
	root   syscall.Handle
	pid    uint32
}

func NewOwnedJob() (*OwnedJob, error) {
	h, _, e := createJob.Call(0, 0)
	if h == 0 {
		return nil, fmt.Errorf("create private job: %w", e)
	}
	limits := extendedLimits{}
	limits.BasicLimitInformation.LimitFlags = 0x2000 // KILL_ON_JOB_CLOSE, no breakaway
	ok, _, e := setJob.Call(h, 9, uintptr(unsafe.Pointer(&limits)), unsafe.Sizeof(limits))
	if ok == 0 {
		syscall.CloseHandle(syscall.Handle(h))
		return nil, fmt.Errorf("configure job: %w", e)
	}
	return &OwnedJob{handle: syscall.Handle(h)}, nil
}

func environmentBlock(env []string) ([]uint16, error) {
	if len(env) == 0 {
		return nil, errors.New("explicit environment required")
	}
	sorted := append([]string(nil), env...)
	sort.Slice(sorted, func(i, j int) bool { return strings.ToUpper(sorted[i]) < strings.ToUpper(sorted[j]) })
	var b []uint16
	seen := map[string]bool{}
	for _, v := range sorted {
		name, _, ok := strings.Cut(v, "=")
		key := strings.ToUpper(name)
		if !ok || name == "" || strings.ContainsRune(v, 0) || seen[key] {
			return nil, errors.New("invalid or duplicate environment entry")
		}
		seen[key] = true
		b = append(b, utf16.Encode([]rune(v))...)
		b = append(b, 0)
	}
	b = append(b, 0)
	if len(b) > 32767 {
		return nil, errors.New("environment too large")
	}
	return b, nil
}

func (j *OwnedJob) Start(executable string, args, env []string, cwd string) error {
	return j.start(executable, args, env, cwd, nil)
}

// StartWithStdio inherits only three explicit handles through the kernel
// handle-list attribute. The private job is assigned at process creation.
func (j *OwnedJob) StartWithStdio(executable string, args, env []string, cwd string, stdio [3]*os.File) error {
	proc, e := syscall.GetCurrentProcess()
	if e != nil {
		return e
	}
	handles := make([]syscall.Handle, 3)
	defer func() {
		for _, h := range handles {
			if h != 0 {
				syscall.CloseHandle(h)
			}
		}
	}()
	for i, f := range stdio {
		if f == nil {
			return errors.New("explicit stdio required")
		}
		if e = syscall.DuplicateHandle(proc, syscall.Handle(f.Fd()), proc, &handles[i], 0, true, syscall.DUPLICATE_SAME_ACCESS); e != nil {
			return e
		}
	}
	return j.start(executable, args, env, cwd, handles)
}
func (j *OwnedJob) start(executable string, args, env []string, cwd string, inherited []syscall.Handle) error {
	if j == nil || j.handle == 0 || j.root != 0 {
		return errors.New("job unavailable or already started")
	}
	if !filepath.IsAbs(executable) || !filepath.IsAbs(cwd) {
		return errors.New("absolute paths required")
	}
	if e := safeFile(executable); e != nil {
		return e
	}
	if e := safeDir(cwd); e != nil {
		return e
	}
	app, e := syscall.UTF16PtrFromString(executable)
	if e != nil {
		return e
	}
	dir, e := syscall.UTF16PtrFromString(cwd)
	if e != nil {
		return e
	}
	argv := []string{syscall.EscapeArg(executable)}
	for _, a := range args {
		if strings.ContainsRune(a, 0) {
			return errors.New("invalid process argument")
		}
		argv = append(argv, syscall.EscapeArg(a))
	}
	cmd, e := syscall.UTF16FromString(strings.Join(argv, " "))
	if e != nil {
		return e
	}
	block, e := environmentBlock(env)
	if e != nil {
		return e
	}
	// Assign the private job at creation using STARTUPINFOEX. Do not retry
	// unsupported or denied job assignment by starting a detached process.
	var size uintptr
	count := uintptr(1)
	if len(inherited) == 3 {
		count = 2
	}
	initializeAttrs.Call(0, count, 0, uintptr(unsafe.Pointer(&size)))
	if size == 0 || size > 65536 {
		return errors.New("invalid process attribute list size")
	}
	attrs := make([]uintptr, (size+unsafe.Sizeof(uintptr(0))-1)/unsafe.Sizeof(uintptr(0)))
	handle := j.handle
	// Win32 retains the supplied attribute value until list deletion.
	// Keep the backing storage and job handle value pinned for that lifetime.
	var pins runtime.Pinner
	pins.Pin(&attrs[0])
	pins.Pin(&handle)
	defer pins.Unpin()
	ptr := uintptr(unsafe.Pointer(&attrs[0]))
	ok, _, callErr := initializeAttrs.Call(ptr, count, 0, uintptr(unsafe.Pointer(&size)))
	if ok == 0 {
		return fmt.Errorf("initialize process attributes: %w", callErr)
	}
	defer func() { deleteAttrs.Call(ptr); runtime.KeepAlive(attrs) }()
	// PROC_THREAD_ATTRIBUTE_JOB_LIST = 0x0002000D.
	ok, _, callErr = updateAttr.Call(ptr, 0, 0x0002000d, uintptr(unsafe.Pointer(&handle)), unsafe.Sizeof(handle), 0, 0)
	if ok == 0 {
		return fmt.Errorf("set private job attribute: %w", callErr)
	}
	if len(inherited) == 3 {
		pins.Pin(&inherited[0])
		ok, _, callErr = updateAttr.Call(ptr, 0, 0x00020002, uintptr(unsafe.Pointer(&inherited[0])), uintptr(len(inherited))*unsafe.Sizeof(inherited[0]), 0, 0)
		if ok == 0 {
			return fmt.Errorf("set explicit handle list: %w", callErr)
		}
	}
	type startupEx struct {
		Info  syscall.StartupInfo
		Attrs uintptr
	}
	startup := startupEx{Attrs: ptr}
	startup.Info.Cb = uint32(unsafe.Sizeof(startup))
	if len(inherited) == 3 {
		startup.Info.Flags = 0x100
		startup.Info.StdInput = inherited[0]
		startup.Info.StdOutput = inherited[1]
		startup.Info.StdErr = inherited[2]
	}
	var pi syscall.ProcessInformation
	// CREATE_SUSPENDED | CREATE_UNICODE_ENVIRONMENT | CREATE_NO_WINDOW |
	// EXTENDED_STARTUPINFO_PRESENT. No inherited handles.
	e = syscall.CreateProcess(app, &cmd[0], nil, nil, len(inherited) == 3, 0x4|0x400|0x08000000|0x80000, &block[0], dir, &startup.Info, &pi)
	runtime.KeepAlive(block)
	runtime.KeepAlive(cmd)
	runtime.KeepAlive(handle)
	runtime.KeepAlive(attrs)
	runtime.KeepAlive(inherited)
	if e != nil {
		return e
	}
	defer syscall.CloseHandle(pi.Thread)
	failure := func(err error) error {
		_ = syscall.TerminateProcess(pi.Process, 1)
		_, _ = syscall.WaitForSingleObject(pi.Process, 5000)
		syscall.CloseHandle(pi.Process)
		return err
	}
	var member uint32
	ok, _, callErr = isProcessInJob.Call(uintptr(pi.Process), uintptr(j.handle), uintptr(unsafe.Pointer(&member)))
	if ok == 0 || member == 0 {
		return failure(fmt.Errorf("private job membership not verified: %v", callErr))
	}
	n, _, callErr := resumeThread.Call(uintptr(pi.Thread))
	if uint32(n) == 0xffffffff {
		return failure(fmt.Errorf("resume owned process: %w", callErr))
	}
	j.root = pi.Process
	j.pid = pi.ProcessId
	return nil
}

func (j *OwnedJob) ActiveCount() (uint32, error) {
	if j == nil || j.handle == 0 {
		return 0, errors.New("job closed")
	}
	var a jobAccounting
	ok, _, e := queryJob.Call(uintptr(j.handle), 1, uintptr(unsafe.Pointer(&a)), unsafe.Sizeof(a), 0)
	if ok == 0 {
		return 0, fmt.Errorf("query job accounting: %w", e)
	}
	return a.ActiveProcesses, nil
}
func (j *OwnedJob) RootExited() (bool, error) {
	if j == nil || j.root == 0 {
		return false, errors.New("root not started")
	}
	state, e := syscall.WaitForSingleObject(j.root, 0)
	if e != nil {
		return false, e
	}
	switch state {
	case 0:
		return true, nil
	case 258:
		return false, nil
	}
	return false, fmt.Errorf("unexpected root wait state %d", state)
}
func (j *OwnedJob) ExitCode() (uint32, error) {
	exited, e := j.RootExited()
	if e != nil {
		return 0, e
	}
	if !exited {
		return 0, errors.New("root still running")
	}
	var code uint32
	e = syscall.GetExitCodeProcess(j.root, &code)
	return code, e
}
func (j *OwnedJob) WaitEmpty(timeout time.Duration) error {
	deadline := time.Now().Add(timeout)
	for {
		n, e := j.ActiveCount()
		if e != nil {
			return e
		}
		if n == 0 {
			return nil
		}
		if !time.Now().Before(deadline) {
			return fmt.Errorf("owned job still has %d process(es)", n)
		}
		time.Sleep(25 * time.Millisecond)
	}
}

// Abort is cleanup only for the job created here; it cannot select any
// external process. It is not a production drain or graceful-stop proof.
func (j *OwnedJob) Abort(timeout time.Duration) error {
	if j == nil || j.handle == 0 {
		return nil
	}
	n, e := j.ActiveCount()
	if e != nil {
		return e
	}
	if n == 0 {
		return nil
	}
	ok, _, e := terminateJob.Call(uintptr(j.handle), 1)
	if ok == 0 {
		return fmt.Errorf("terminate private QA job: %w", e)
	}
	return j.WaitEmpty(timeout)
}
func (j *OwnedJob) Close() error {
	if j == nil {
		return nil
	}
	var e error
	if j.handle != 0 {
		e = syscall.CloseHandle(j.handle)
		j.handle = 0
	}
	if j.root != 0 {
		ce := syscall.CloseHandle(j.root)
		j.root = 0
		if e == nil {
			e = ce
		}
	}
	return e
}

// Allowlist only basic process environment; never copy real agent tokens,
// settings or profiles into the isolated QA process.
func QAEnvironment(home, temp string) []string {
	var env []string
	for _, k := range []string{"SystemRoot", "WINDIR", "PATH", "PATHEXT", "COMSPEC", "SystemDrive", "OS", "PROCESSOR_ARCHITECTURE", "NUMBER_OF_PROCESSORS"} {
		if v, ok := os.LookupEnv(k); ok {
			env = append(env, k+"="+v)
		}
	}
	for _, k := range []string{"USERPROFILE", "HOME", "LOCALAPPDATA", "APPDATA"} {
		env = append(env, k+"="+home)
	}
	return append(env, "TEMP="+temp, "TMP="+temp)
}
