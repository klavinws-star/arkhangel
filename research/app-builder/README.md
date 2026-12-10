# ARKHANGEL App Builder Research Lab
Cycle 001 — research candidate. Start with CURRENT_STATE.md, SOURCES.md, app-builder/SKILL.md and CONTINUE.md.
Folio: from apps/folio run `node serve.cjs`, then open http://127.0.0.1:18743/; stop with Ctrl+C. No external runtime dependencies beyond Node. Stable browser origin preserves localStorage; export JSON before clearing browser data. No restore UI in v1.
Tests: set PLAYWRIGHT_CORE to an approved installed playwright-core path, CHROME_PATH to approved Chrome executable, then `node apps/folio/test.cjs`. Tests use a separate browser context and ephemeral loopback; evidence is synthetic test tasks, not user data. Existing release-qa installation reused on the test PC.
Upstream files are retained for review; not a complete install and not approved to execute. The candidate must be reviewed before integration.
