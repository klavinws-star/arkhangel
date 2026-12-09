# Task Coordinator lab 0.2 (experimental)
A local research prototype, not a production service or a public MCP tool.
Run on Node 24 with built-in SQLite: `node --test coordinator.test.cjs skill-review.test.cjs`.
Browser fixture: provide PLAYWRIGHT_CORE (installed playwright-core module path, optional if in module resolution) and CHROME_EXE (installed browser executable), then `node browser-fixture.cjs`.
The fixture uses a fresh headless browser, two contexts and a loopback HTTP server; never attaches to existing tabs. No external page requests are intended.
## Contract
Transactional enqueue and claims, exact canonical resource keys, global active cap, cooperative cancellation, persisted event log, explicit unknown-outcome reconciliation. No automatic replay. Worker exit proof and resource canonicalization belong to a trusted supervisor; this library is not an authorization boundary. Unknown tasks retain resources and consume the cap until reconciled. Node SQLite is a lab choice; compare with the existing Go journal and slot supervisor before integration.
## Skill review
`skill-review.cjs` verifies the exact manifest/instruction bytes against an operator-pinned SHA-256, parses UTF-8 BOM without discarding it from the hash, validates capability names and intersects them with separately granted host capabilities. No automatic execution or approval; the pin must come from a trusted review. This does not yet verify adapter code, transitive assets, or instructions against prompt injection.
## Paint fixture
`paint-profile-smoke.cjs` requires a separately reviewed local JSPaint skill directory (manifest.json, SKILL.md, adapter.cjs exporting Paint), expected manifest/instruction digest PAINT_PROFILE_SHA, an output directory PAINT_QA_OUT, PLAYWRIGHT_CORE and CHROME_EXE. Only use a trusted adapter. It opens a fresh context and draws a closed rectangle via UI actions, verifies red interior and unchanged exterior. Live JSPaint build is unpinned; no quality or transfer benchmark claim.
## Evidence
See QA_REPORT.md. The prototype is not integrated with the live Desktop, Relay or OAuth.
## Limitations
No authenticated MCP boundary, process-tree supervisor, real cancellation signaling, external action verification, disk-full/power-loss testing, quota accounting, persistent browser profile or native GUI isolation. Exact resource keys do not detect path aliases or overlapping directory resources. Reconciliation requires independently verified evidence, not merely caller text. Profile grants are a library contract, not an OS sandbox.
