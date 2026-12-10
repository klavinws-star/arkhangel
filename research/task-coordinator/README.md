# Task Coordinator lab 0.3 (experimental)
This is a research prototype, not a production service or public MCP tool.
## Run
Node 24 (built-in SQLite): node --test coordinator.test.cjs skill-review.test.cjs skill-bundle.test.cjs
Windows Native: in ../native-slots run go test -count=1 -run 'TestRunOwned|TestOwnedJobOwnerCrash' -v ./...
Build the test-only helper: go build -trimpath -o <private-output-dir>/owned-fixture.exe ./cmd/owned-fixture
Set ARK_OWNED_FIXTURE to the absolute reviewed binary path and ARK_OWNED_FIXTURE_SHA to its separately approved lowercase SHA-256, then node --test native-bridge.test.cjs. Do not approve arbitrary executables. The helper accepts only synthetic fixture modes. A hash check followed by path-based execution is not immune to TOCTOU.
Browser: provide PLAYWRIGHT_CORE (installed playwright-core module path, optional if in module resolution) and CHROME_EXE (installed browser executable). Run node browser-fixture.cjs and node offline-paint.test.cjs. The latter uses reviewed local fixture bytes with all page network requests blocked. Preserve exact fixture bytes (.gitattributes).
## Architecture
Reuse Go native-slots for Windows process-tree ownership, cancellation/deadline and exit proof. Node/SQLite coordinates tasks in the lab. Agent Journal and Relay Ledger retain their separate existing dispatch-outcome responsibilities; do not merge ledgers until a typed cross-layer identity and outcome contract is tested.
Coordinator: transactional admission, logical fs:<host-workspace-id>/<relative-path> resource overlap and case folding, bounded active tasks, token fencing, explicit reconciliation. Host must resolve physical roots, junctions, hard links and aliases; logical resource checks are not a filesystem security boundary. Existing persistent DBs require reviewed schema/namespace migration before use.
## Skills and Learning
skill-bundle.cjs snapshots exact bytes of declared inventory and hashes a length-framed canonical list, denies undeclared/changed files, and intersects capabilities with host grants. The offline fixture uses a declarative adapter and trusted fixed dispatcher; no arbitrary script execution through a skill. It is not a generic sandbox or proof of transitive runtime dependency isolation. Real JSPaint's existing profile and adapter still need full inventory review and app version pinning.
learning-registry.cjs stores candidate, immutable review decision/evidence digest, active generation and promotion history; rollback is an explicit new activation of an approved prior version. Reviewer authority and actual evidence verification must be supplied by a trusted host; a digest alone proves neither quality nor authorization. No automatic self-promotion.
## Evidence
See QA_REPORT.md. All tests are isolated; no live deployment. A stopped process does not prove external effects were rolled back. Generic tasks must preserve uncertainty and locks until independently verified. The native bridge settles only the known synthetic no-external-effect fixture.

## Checkpoint 003 / lab 0.4
Owner-visible local QA Task Manager: see MANAGER_QA.md for launch and testing. Real fixed native/paint jobs, queue, cancellation, result evidence and persistent history. dispatch-contract.cjs separates fixture effect and stop verification; no general command API or production migration. Next: NEXT_STAGE_004.md.

## Checkpoint 004 / lab 0.5
See OWNER_LIFECYCLE.md for the new OS-backed lease, explicit pause/stop/resume, durable fixture receipts and Node launcher. NEXT_STAGE_005.md supersedes prior next-step files. See QA_REPORT.md for both failed parallel run and successful sequential rerun; not load-qualified.

## Checkpoint 005 / lab 0.6
See ADAPTIVE_EXECUTION.md, PHYSICAL_IDENTITY_QA.md and QA_REPORT.md for adaptive admission, task timing, actual Node launcher lifecycle and Windows identity probe. NEXT_STAGE_006.md supersedes prior next-step files. Still not load-qualified or production-ready.

## Checkpoint 006 / lab 0.7
See REGISTERED_INVENTORY_QA.md, QA_REPORT.md and NEXT_STAGE_007.md. Actual read-only inventory, Windows root registration, existing task ledger, manual CLI and optional Task Manager catalog. New panel API passed; browser UI pending, not production qualified.

## Checkpoint 007 / lab 0.8 candidate
See WORKSPACE_REPORT_QA.md, QA_REPORT.md and NEXT_STAGE_008.md. Verified local physical root approval, exclusive report with independent readback and crash/unknown retention; optional pinned Task Manager read adapter is runtime-pending. No production-ready write capability or native GUI isolation.

## Checkpoint 008 / lab 0.9 candidate
See REPORT_RECOVERY_QA.md, OWNER_SHELL_QA.md, QA_REPORT.md and NEXT_STAGE_009.md. Prior pinned API and browser tests qualified; guarded report and explicit recovery, C# owner lifecycle start/status/quit/EOF tested. Not production-ready; no native GUI isolation or installer fix.

## Checkpoint 010 — shared Desktop task link candidate
See DESKTOP_LINK_QA.md and NEXT_STAGE_011.md. Actual native Desktop opt-in tool catalog uses the same owner Task Manager with a distinct revocable client grant. No duplicate permanent service or production deployment.

## Checkpoint 011 — owner-managed link and professional candidates
See OWNER_LINK_QA.md, PROFESSIONAL_CATALOG_QA.md and NEXT_STAGE_012.md. Existing C# owner lifecycle can issue and revoke a restricted local Go client grant, execute real inventory and stop an active native fixture. Two pinned professional App Builder versions visible in existing owner registry, instruction-only and inactive. No live plugin registration or release.

## Checkpoint 012 — existing product panel
See PRODUCT_PANEL_QA.md, APP_REVIEW_QA.md and NEXT_STAGE_013.md. Existing PanelWindow now builds an opt-in local task candidate with actual external UIA acceptance. Professional read-only browser review candidate gated by 3072 MiB; browser execution not qualified. No production replacement.

## Checkpoint 013 — request reconciliation and review scope
See SCOPED_RETRY_QA.md, REVIEW_ACCESS_QA.md, RELEASE_BLOCKERS_013.md and NEXT_STAGE_014.md. Actual Go QA client supports scoped read-only inventory request reconciliation; audit browser candidate no longer receives the owner credential. No actual browser qualification or production deployment.

## Checkpoint 014 — existing Relay/Agent integration
See CLOUD_TASK_LINK_QA.md. Actual isolated single-owner Relay and Agent now route three explicitly scoped QA task operations to the existing manager, using their original durable journals and real native inventory. Loopback-only candidate; not a production or ChatGPT registration.

## Checkpoint 015 — read-only recovery and normal Bridge compatibility
See READ_RECOVERY_QA.md, PLUGIN_SCOPE_QA.md and NEXT_STAGE_016.md. Actual scoped status after unknown, ordinary Bridge/Desktop status and legacy negotiation fence tested. Production authorization/update remains separate.

## Checkpoint 017
See CANCEL_LIFECYCLE_QA.md, PROFESSIONAL_BROWSER_017.md and NEXT_STAGE_018.md. Cancellation v2 qualified on real disposable product chains, professional Chromium review and adaptive parallel inventory tested. Existing published connection preserved; coordinated v2 deployment pending.

## Checkpoint 018
Owner-authenticated work plans in the existing task database and UI, verified receipt dependencies and bounded budget; real ordered inventory/app-review qualified. See WORK_PLANS_018.md, ROLLOUT_PRESERVATION_018.md, PROFILE_IMPORT_018.md and NEXT_STAGE_019.md. Current cloud connection unchanged pending authorized coordinated release.

## Checkpoint 020
Existing owner-ledger cloud candidate transports native stop receipts. New scoped local plan proposal intake with exact owner approval, durable consent and existing work-plan execution. Opt-in only; no new public MCP tools yet. See CLOUD_ACTIVE_STOP_020.md, PLAN_INTAKE_020.md and NEXT_STAGE_021.md.

## Checkpoint 021
Two narrow MCP plan proposal/result tools in matching owner-ledger candidate, triple explicit opt-in and local owner approval. Actual file/audit chain passed. Supported authenticated Railway access confirmed; coordinated owner-grant cutover next. See CLOUD_PLANS_021.md and RAILWAY_ACCESS_021.md.
