# ARKHANGEL Design Intelligence / Research Lab
Cycle 001 — research candidate 0.1.0, not production. Read CURRENT_STATE.md, SOURCES.md and CONTINUE.md.
- [Portable skill](design-intelligence/SKILL.md) with targeted references, no runtime privileges.
- [Contour practice](demo/index.html), original contrast tool, source and screenshots in demo/evidence.
- [Atlas](atlas/index.html), five pinned upstream datasets, text search, categories and pagination. The generated JSON is a derived browser representation, not an independent knowledge source.
- Run locally: from this directory, `node serve.cjs`; open printed loopback address in browser. Ctrl+C stops it. No external deployment or package installation. The direct HTML file works for most Contour functions, but clipboard depends on browser permissions; the atlas requires the server.
- Tests: `node tests/browser.cjs before`, `node tests/browser.cjs after`, `node tests/atlas.cjs`. They use existing installed Playwright Core and Chrome on the research PC; adjust paths only in an authorized environment. The two refine scripts are historical one-shot transformations, not needed to run the final version.
- [Before and after](demo/evidence/): same app, viewport 1280x900 and 390x844, full-page captures. Atlas captures at the same viewport sizes; before-source retained.
- Source records are advice to evaluate, not automatic design rules or accessibility certification. No independent user study or live skill registration.
