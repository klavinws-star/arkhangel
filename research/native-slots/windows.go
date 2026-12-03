//go:build windows

package slots

import (
	"fmt"
	"os"
	"syscall"
	"unsafe"
)

var moveFileEx = syscall.NewLazyDLL("kernel32.dll").NewProc("MoveFileExW")

// Both paths are in the same store directory. Never permit a cross-volume
// copy/delete fallback. Flush the file before publishing the name.
func publish(src, dst string, replace bool) error {
	a, e := syscall.UTF16PtrFromString(src)
	if e != nil {
		return e
	}
	b, e := syscall.UTF16PtrFromString(dst)
	if e != nil {
		return e
	}
	flags := uintptr(8) // MOVEFILE_WRITE_THROUGH
	if replace {
		flags |= 1
	} // MOVEFILE_REPLACE_EXISTING
	ok, _, callErr := moveFileEx.Call(uintptr(unsafe.Pointer(a)), uintptr(unsafe.Pointer(b)), flags)
	if ok == 0 {
		return fmt.Errorf("publish: %w", callErr)
	}
	return nil
}
func noReparse(path string) error {
	p, e := syscall.UTF16PtrFromString(path)
	if e != nil {
		return e
	}
	a, e := syscall.GetFileAttributes(p)
	if e != nil {
		return e
	}
	if a&syscall.FILE_ATTRIBUTE_REPARSE_POINT != 0 {
		return fmt.Errorf("reparse point rejected: %s", path)
	}
	return nil
}

// A kernel-held exclusive handle is released even when the owner crashes.
// The lock file is never removed or truncated by the updater.
func acquire(path string) (*os.File, error) {
	p, e := syscall.UTF16PtrFromString(path)
	if e != nil {
		return nil, e
	}
	h, e := syscall.CreateFile(p, syscall.GENERIC_READ|syscall.GENERIC_WRITE, 0, nil, syscall.OPEN_ALWAYS, syscall.FILE_ATTRIBUTE_NORMAL|0x00200000, 0)
	if e != nil {
		return nil, fmt.Errorf("exclusive store lock: %w", e)
	}
	f := os.NewFile(uintptr(h), path)
	info, e := f.Stat()
	if e != nil || !info.Mode().IsRegular() {
		f.Close()
		return nil, fmt.Errorf("invalid lock file")
	}
	if e = noReparse(path); e != nil {
		f.Close()
		return nil, e
	}
	return f, nil
}
