# ARKHANGEL App Builder Research Lab
Cycle 003 — research candidate 0.3.0. Start with CURRENT_STATE.md, SOURCES.md, app-builder/SKILL.md and CONTINUE.md. Source audit, integration test, lessons and evidence in cycle03/.
- Folio (cycle001): personal planner, localStorage; from apps/folio run node serve.cjs and open http://127.0.0.1:18743/. No restore UI in v1.
- Sortdesk (cycle002): safe copy-first file organizer with real Node filesystem backend, preview, archive undo, recovery. See apps/sortdesk/README.md. Local URL http://127.0.0.1:18744/.
- Orderline (cycle003): local SQLite order tracker with transactions, migration, import preview, export, optimistic revision and receipt reconciliation. See apps/orderline/README.md. Local URL http://127.0.0.1:18745/.
All use existing Node, Playwright/Chrome only for tests. Test screenshots use synthetic data, not user files. Original upstream references retained with licenses; not a runnable distribution and not approved to execute. The candidate must be independently reviewed before integration.
