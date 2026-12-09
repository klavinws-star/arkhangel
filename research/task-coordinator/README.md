# Task Coordinator lab 0.1 (experimental)
A local research prototype, not a production service or a public MCP tool.
Run on Node 24 with built-in SQLite: `node --test coordinator.test.cjs`.
Browser fixture: provide PLAYWRIGHT_CORE (installed playwright-core module path, optional if in module resolution) and CHROME_EXE (installed browser executable), then `node browser-fixture.cjs`.
The fixture uses a fresh headless browser, two contexts and a loopback HTTP server; never attaches to existing tabs. No external page requests are intended.
## Contract
Transactional enqueue and claims, exact canonical resource keys, global active cap, cooperative cancellation, persisted event log, explicit unknown-outcome reconciliation. No automatic replay. Worker exit proof and resource canonicalization belong to a trusted supervisor; this library is not an authorization boundary. Unknown tasks retain resources and consume the cap until reconciled. Node SQLite is a lab choice; compare with the existing Go journal and slot supervisor before integration.
## Evidence 2026-12-10
Windows Node 24.20.0: 6 tests passed, including child exit status 17, persistence, conflicting resource exclusion across connections, stale token rejection, cancellation and budget. Duration 328.32 ms (one run).
Headless Chrome 157.0.8103.81: two contexts, separate DOM and cookies, concurrent coordinator claims, close-before-completion; 729 ms for one run after browser launch. This is browser-context isolation, not OS user or desktop isolation.
## Limitations
No authenticated MCP boundary, process-tree supervisor, real cancellation signaling, external action verification, disk-full/power-loss testing, quota accounting, persistent browser profile or native GUI isolation. Exact resource keys do not detect path aliases or overlapping directory resources. Reconciliation requires independently verified evidence, not merely caller text. Not connected to live Desktop/Relay.
