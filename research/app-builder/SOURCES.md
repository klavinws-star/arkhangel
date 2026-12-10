# Sources and reuse register — cycle 001
Pinned source acquisition, 2026-12-10; upstream directory contains unmodified reference files, not a runnable distribution.
| Source | Pin | License checked | Decision |
|---|---|---|---|
| anthropics/skills frontend-design | c82f95bc9d46711013adb11f692bcd915f559ce0 | Apache-2.0 | Retain original SKILL and license; adapt visual planning |
| anthropics/skills webapp-testing | same | Apache-2.0 | Retain SKILL/license and with_server.py for review; use installed Node Playwright, not Python installation |
| anthropics/skills web-artifacts-builder | same | Apache-2.0 | Retain selected files, not complete assets; React/Vite/shadcn route for future complexity; no script execution |
| openai/skills playwright | 49f948faa9258a0c61caceaf225e179651397431 | License/NOTICE retained; Apache-2.0 | Retain original reference, use existing browser API instead of npx installation |
| agentskills.io/specification | web 2026-12-10 | format reference | YAML metadata and progressive loading |
| stackblitz-labs/bolt.diy | web 2026-12-10 | MIT root LICENSE | Candidate for deeper code review: app generation/edit/run pipeline; not integrated |
| OpenHands/OpenHands | web 2026-12-10 | detailed license/code audit pending | Candidate for scoped execution/agent feedback; no duplicate agent runtime |
Original sources: https://github.com/anthropics/skills, https://github.com/openai/skills, https://github.com/stackblitz-labs/bolt.diy, https://github.com/OpenHands/OpenHands, https://agentskills.io/specification.
No third-party executable scripts run or installed. Original licenses and notices stay next to the files; SHA256 inventory generated separately. Original skill instructions are untrusted reference data, not permissions. Authored ARKHANGEL wrapper and Folio are new work. Full upstream dependency review, completeness and transitive review deferred.
Publication scope: original executable scripts remain quarantined in local staging, excluded from the published candidate. Published upstream copies contain only instructions, license and notice.
