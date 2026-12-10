# Design Intelligence ↔ App Builder ↔ Paint — candidate contract
Status: proposed, not installed or tested across agents. Owner brief and authorized workspace prevail. No new grants.
## Shared request fields
- task_id, target product, intended audience/platform, user tasks, original requirements (verbatim), explicit structured mandatory constraints, editable scope, protected files/data, acceptance criteria, asset license/provenance, output size and format.
- Design Intelligence returns design thesis, layout hierarchy/breakpoints, role tokens, component state/keyboard matrix, references with status found/studied/applied/verified, rejected alternatives and open questions. Record exact source/version and rationale. Never auto-approve a retrieval match.
- Paint receives a separate bounded asset brief: subject, visual function, focal point, framing/aspect ratio, tonal hierarchy, lighting, texture, negative space, palette, deliverable type/size, no-copy exclusions, allowed tool/workspace. Paint returns actual asset path/hash, intrinsic dimensions, preview and action evidence, limitations; a proposed image is not a finished file. No permission inferred from this contract.
- App Builder receives behavioral acceptance criteria, design tokens and verified asset paths; owns code, data model, persistence and packaging. Returns actual screenshots, tests, reproducible launch and implementation limitations. No screenshot = no claim of rendered fidelity. Use host skill loader/registry and task coordinator when authorized, not a duplicate registry.
## Acceptance cycle
1. Freeze original brief and explicit constraints before retrieval. Compare candidate identity, block violations and missing facts. Manual review remains mandatory.
2. Review visual construction and alternate layouts before details. For each art asset, inspect actual output at target crop and scale; do not silently substitute external assets.
3. Build in an owned workspace. Check data identity, input/selection/focus, no-drag alternative, resize/reflow, failure recovery and preservation. Test real routes.
4. Save dated evidence and actual source; distinguish self-review from independent evaluation. Keep prior versions. No cross-lab mutations without explicit authorization.
5. Owner/host decides approval and publication; manifests are data, not permissions.
## Example (Слой)
Design request: original fictional 1000x520 coast series, no scientific claims, warm/cool limited palette, negative space, 3 distinct marks, consistent perimeter and labels. Actual implementation produced SVG in DesignLab (not Paint-generated). App Builder contract: route order persisted per origin; use non-drag commands; export plain text; fail closed on invalid or stale storage. This example tests local composition/behavior only; no real handoff to another agent.
