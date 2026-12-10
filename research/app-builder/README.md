# ARKHANGEL App Builder Research Lab
Cycle 002 — research candidate 0.2.0. Start with CURRENT_STATE.md, SOURCES.md, app-builder/SKILL.md and CONTINUE.md. Detailed source audit, integration test, eval plan and evidence in cycle02/.
- Folio (cycle001): personal planner, localStorage; from apps/folio run node serve.cjs and open http://127.0.0.1:18743/. No restore UI in v1.
- Sortdesk (cycle002): safe copy-first file organizer with real Node filesystem backend, preview, archive undo, recovery. See apps/sortdesk/README.md for start/resume/test and limits. Local URL http://127.0.0.1:18744/.
Both use existing Node, with Playwright/Chrome only for tests. Test screenshots use synthetic data, not user files. Original upstream references retained with licenses; not a runnable distribution and not approved to execute. The candidate must be independently reviewed before integration.
