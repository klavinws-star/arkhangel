# Partial-cutover regression (2026-12-10)

Added an optional pinned old-Relay phase to cloud-link/cloud-plans.test.cjs. It exercises only synthetic credentials and loopback fixtures, not a production account. Set ARK_CUTOVER_OLD_RELAY and ARK_CUTOVER_OLD_RELAY_SHA alongside the existing test fixture configuration.

The old Relay is started with a disposable stale grant. The same task-only poll parameters (including current taskRead/taskCancel/taskPlan negotiation) are submitted with the rotated grant and the configured stale grant. The rotated grant is rejected with HTTP 403 and the expected scoped authorization error. The matching configured grant makes taskLinkReady true. The old fixture is stopped before the existing new-Relay/two-Agent/real-Bridge/owner-manager test continues with the correct rotated grant.

Actual Windows test: PASS, 3011.3986 ms, overall 3175.1845 ms. Five scoped tools, three verified files, two ordered inventories, exact owner consent and receipts, scope denial, own-only revoke and ordinary status confirmed. Browser audit was not selected. The initial combined run successfully reproduced the old-Relay denial but then failed a mistyped Desktop SHA-256 test input; corrected the test invocation, not the hash gate, and reran successfully.

This reproduces the failure mode, not the exact live grant mismatch. Real ChatGPT tool registration and production cloud cutover remain separate acceptance gates. No live Railway credentials, variables, deployment, manager database or owner grant changed by this test.
