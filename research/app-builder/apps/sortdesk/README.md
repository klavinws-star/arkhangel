# Sortdesk
Local research file-copy organizer. Run Node 24 (no runtime packages). On Windows:
```powershell
$parent = 'D:\ArkhangelDevelopment\AppBuilderLab\runtime'
New-Item -ItemType Directory -Force $parent | Out-Null
node .\server.cjs $parent
```
Open http://127.0.0.1:18744/. Server prints the exact WORKSPACE path. Results are in active/<batch id>/<category>, archived batches in archive, partial operations in pending; original imports in inbox. Open the workspace in Explorer yourself using its printed path. Only copies, no original file deletion/moving. Browser import has no recursion, max 2 MiB per file, 60 inbox files and 30 batches. Classification uses extensions, not content or metadata. Each import is independent; on multi-file error previous imports remain.
Ctrl+C stops the process. To resume an existing workspace: node server.cjs <parent> <printed-workspace-path>. Exclusive lock prevents simultaneous normal resume. After abrupt termination a stale lock requires trusted manual reconciliation of the PID and workspace; do not remove it automatically. Pending data remains; retry creates a new plan/batch and retains the partial one. Cancel is pre-commit only; synchronous bounded copy is not interruptible from UI. No automatic cleanup; review archive/pending manually. This is a scoped demonstration, not an adversarial OS isolation boundary. Concurrent external writes/reparse races, power-loss durability, disk-full and actual OS ACL denial not fully verified. No broad personal-folder permission requested.
Run tests with approved existing playwright-core and Chrome:
```powershell
$env:PLAYWRIGHT_CORE='D:\ArkhangelDevelopment\release-qa\node_modules\playwright-core'
$env:CHROME_PATH='C:\Program Files\Google\Chrome\Application\chrome.exe'
node .\test.cjs
```
Test workspaces are newly created in OS temp and retained for inspection; no user files imported. Do not publish absolute test paths. See cycle02/evidence.

Additional test: node crash-test.cjs exercises actual child process exit at controlled checkpoint, reopen/retry, and actual Windows junction/hard-link entries. This is not power failure or an arbitrary crash-time proof; filesystem ACL and disk-full tests remain pending. A failed disk write during import could leave a partial inbox file; inspect workspace after an I/O failure before sorting. Manifest is not a trusted signature against malicious local modifications.
