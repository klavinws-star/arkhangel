//go:build windows

package slots

import (
	"fmt"
	"os"
	"syscall"
	"unsafe"
)

// Read-only identity probe for host-selected, existing QA paths. This is
// not a path authorization API. Parent traversal and hostile aliases are
// outside its contract; do not expose this to untrusted callers.
type QAIdentity struct {
	Volume    uint64
	ID        [16]byte
	Links     uint32
	Directory bool
}
type fileIDInfo struct {
	Volume uint64
	ID     [16]byte
}

var getFileIDInfo = syscall.NewLazyDLL("kernel32.dll").NewProc("GetFileInformationByHandleEx")

func openQAIdentity(path string) (*os.File, QAIdentity, error) {
	var result QAIdentity
	p, e := syscall.UTF16PtrFromString(path)
	if e != nil {
		return nil, result, e
	}
	// OPEN_REPARSE_POINT, BACKUP_SEMANTICS; no share-write or share-delete.
	h, e := syscall.CreateFile(p, syscall.GENERIC_READ, syscall.FILE_SHARE_READ, nil, syscall.OPEN_EXISTING, 0x00200000|0x02000000, 0)
	if e != nil {
		return nil, result, e
	}
	fail := func(err error) (*os.File, QAIdentity, error) { syscall.CloseHandle(h); return nil, result, err }
	var basic syscall.ByHandleFileInformation
	if e = syscall.GetFileInformationByHandle(h, &basic); e != nil {
		return fail(e)
	}
	if basic.FileAttributes&syscall.FILE_ATTRIBUTE_REPARSE_POINT != 0 {
		return fail(fmt.Errorf("reparse point rejected"))
	}
	var info fileIDInfo
	ok, _, callErr := getFileIDInfo.Call(uintptr(h), 18, uintptr(unsafe.Pointer(&info)), unsafe.Sizeof(info))
	if ok == 0 {
		return fail(fmt.Errorf("FileIdInfo: %w", callErr))
	}
	result = QAIdentity{Volume: info.Volume, ID: info.ID, Links: basic.NumberOfLinks, Directory: basic.FileAttributes&syscall.FILE_ATTRIBUTE_DIRECTORY != 0}
	if result.ID == ([16]byte{}) {
		return fail(fmt.Errorf("empty file identity"))
	}
	return os.NewFile(uintptr(h), path), result, nil
}

func (a QAIdentity) SameFile(b QAIdentity) bool {
	return a.Volume == b.Volume && a.ID == b.ID && a.ID != ([16]byte{})
}

// Conservative existing regular-file policy. Multiple links are not allowed.
func (a QAIdentity) SingleRegularFile() bool {
	return !a.Directory && a.Links == 1 && a.ID != ([16]byte{})
}
