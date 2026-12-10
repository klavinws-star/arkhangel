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

## Cycle 002 pinned source audit
Bolt.diy MIT 5b1f276f26c0f116c88833ecf9d36c54a7f1135d; OpenHands MIT e4fa18414cf494c5660c412dfd3aa8f76d80ab11; OpenHands SDK MIT f2cdcb011a73e99bf61494351587eed4c844048e; Anthropic Skill Creator Apache-2.0 c82f95bc9d46711013adb11f692bcd915f559ce0. Actual source segments and decisions in cycle02/SOURCE_AUDIT.md. Original skill-creator SKILL.md/license retained unchanged, SHA256 dcd4803e61e913e6fc27294184cd3a71f09f5e924ff20c8a9a20173e7b3c2bcf and bc6b3af2f331cbc7fb0da1344efb2cbe5877a31498b4d70dbc7000f3405a1362. No external runtime code installed or copied into Sortdesk. Coordinator modules retrieved separately for local test with exact SHA256 checks; not vendored. Integration fixture only, no approval. Full per-file license/dependency audit not claimed.

## Cycle 003 pinned source audit
Drizzle ORM Apache-2.0 3bcb6a27ec1f4f1602aeeb0af2f5aec61010d72d; Aider Apache-2.0 5dc9490bb35f9729ef2c95d00a19ccd30c26339c; d3-dsv ISC 485751b00344f95f0fd9aee75e262ee09eef7f88. Actual source, limitations and decisions in cycle03/SOURCE_AUDIT.md. Official SQLite and Node references, Shopify order filtering and Polaris IndexFilters studied. No external runtime code installed or vendored; built-in SQLite used. Actual host modules read/pinned at 4642c98692e9381b71f9e44cd7af20f3e13546bb, SHA256 verified by cycle03/integration-test.cjs; no live approval or integration.

## Cycle 004 source audit
Pinned WPF MIT 8afe72d4e192ae67a1c8f2a060b2a6ba9643ae2c, Wails MIT 1e51823e308e6ab87d1bb3297294ac91745c8d53, Tauri MIT/Apache-2.0 4d6afebc6b90d1390b136d32b4a527ef019593e4, WinUI MIT d7b408df042e3e6396865618eebe48b760fffa6d, Cline Apache-2.0 271201e0432e841a32e04ed4b00ee95d75cf7624. Source paths and decisions in cycle04/SOURCE_AUDIT.md. No third-party code vendored or executable installed; installed .NET 8 and Node SQLite used. Actual host modules pin aa6bb249e80b8640d31000b3f6e093fa99443420. Design Lab pin 0da2e1e22a186ce86df58761b207c1b88451b363. No independent approval.

## Cycle 005 source audit
Pinned Wails MIT 1e51823e308e6ab87d1bb3297294ac91745c8d53, expressjs/session MIT 30e5f8ad74e16dd7edb512cad03d1d92ce394ee0, Piscina 226f3d7239f6e3462f71a68b67a0221d720b9e13 (MIT root LICENSE, metadata NOASSERTION), TanStack Table MIT 9fd5282b5d7d62401a7b60bcef21e7d0675f49c8, Aider Apache-2.0 5dc9490bb35f9729ef2c95d00a19ccd30c26339c. Source paths and decisions cycle05/SOURCE_AUDIT.md. OWASP, GitHub Projects, Linear, Node Worker; no external runtime vendored/installed. Design Lab pin 62057fcc0f593a5a8fe803abde2dfd73f6d1bd26. Engineering pin aa6bb249e80b8640d31000b3f6e093fa99443420. Candidate inactive.

## Cycle 006 source audit and runtime reuse
Actual Wails v2.17.1 MIT and sergi/go-diff v1.4.0 MIT imported and compiled, Go 1.26.11 and installed WebView2 Runtime 158.0.4370.61 verified. Direct source/license blobs, linked 19 module inventory and notices, checksums and limits in cycle06/SOURCE_AUDIT.md and apps/delta/dependency-inventory.json. Aider RepoMap pinned 5dc9490bb35f9729ef2c95d00a19ccd30c26339c; actual Go AST map generated. Design Lab 6815ec863c4aa165f15fcf7cb4bc25e283914f9e cycle04 handoff, Prompter local decision method 017, Engineering ca8938f9b42a3d4b03927cb562a605cace3160f6. No full vulnerability or transitive license audit, independent review or production activation.

## Cycle 007 — AI-native developer tools
OpenAI Skills 49f948faa9258a0c61caceaf225e179651397431; Anthropic Skills c82f95bc9d46711013adb11f692bcd915f559ce0; Agent Skills 83021e2be457a9b6679148719c1f6074f0ad975e; Superpowers MIT 22f0b463e7a5e579904dd6211a520321035526f7; Microsoft Playwright CLI Apache-2.0 783ef86e2b59985e5af2d0056c64801266c8e0a9. 51 original files pinned, per-skill/root notices retained. OpenAI Codex 9c98a710f5e7dd4c7f555f37b1c5fe79949aa71d and Continue 5522c6f44ca0ac3528b37244818fbfa39b5af470 actual source segments read; not wholesale runtime import. Actual Agent Skills validation, OpenAI metadata generation, Anthropic package and aggregation, adapted Superpowers wait code and two observed Codex CLI threads. Exact roles and limits cycle07/SOURCE_AUDIT.md. Engineering 0064bd8e410fbdcd2dc867f9c63fc6bcf188043b. No approval or production activation.
