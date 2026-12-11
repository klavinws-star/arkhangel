# ARKHANGEL Artistic Engine вЂ” handover 0.7
## Start here
Read CURRENT_STATE.md, CONTINUE.md, ARTISTIC_ENGINE_HANDOVER_MANIFEST.json, artistic-vision/ATLAS.md and visual-observations.json. Verify actual branch and HEAD before work. All cumulative evidence is under research/skills-learning.
| Version | Capability | Key files |
|---|---|---|
| 0.1 | Original oil v6 and style profiles | artistic-engine-v01/LESSONS_RU.md, styles.json |
| 0.2 | Scene API, exact browser replay | artistic-engine-v02/scene-api.cjs, render-checkpoints.cjs, replay.html |
| 0.3 | Aquarelle, Stage and Atelier | artistic-engine-v03/reader-study.py, dependencies.json, reproduce-env.ps1, upstream-water/LICENSE |
| 0.4 | Original Atelier player and material recipes | artistic-engine-v04/test-player.cjs, aquarelle-materials.py, qualification.json |
| 0.5 | Fusain charcoal and graphite | artistic-engine-v05/raven-study.py, qualification.json, upstream/LICENSE |
| 0.6 | Explicit five-route dispatcher | artistic-engine-v06/studio.py, routes.json, scenes.json, LESSONS_RU.md |
| 0.7 | Art direction and tonal interior | artistic-engine-v07/art-direction.json, visual-references.json, interior.py, 03-finish.png, LESSONS_RU.md |
## Reproduction
Windows lab has isolated local python-libs under v03 and v05. These installed directories and wheels are not included. v03/dependencies.json and reproduce-env.ps1 describe the verified pinned wheels; v05/qualification.json records ContourPy wheel provenance and hash. Review dependencies before reproducing, install only to separate research targets, never into production runtime. Original sources pinned and licensed; use the existing v02 browser session and v06 router, not an invented replacement. Some scripts intentionally refuse overwriting reviewed evidence; use a new isolated study/output directory. v06 route regression uses an existing plan and unique output name, not new art.
## Honest limits
All five routes were technically executed, but none is independently art-qualified. Browser replay in v02 is exact against Node; v04 original Atelier browser replay exact against itself but not Python. Native Paint remains disabled pending safe isolation; procedural studio is not native Paint. No ImageGen. v06 report recovered from existing results, no new tests. Earlier local-only status in historical lessons describes those turns, not current branch status. The file manifest covers copied local evidence; additional handover files and Git attributes generated during packaging.
## Publication discipline
After each completed stage, update evidence, registry, current state, and CONTINUE. Only research/skills-learning, normal authorized Git workflow, no force push, no production/main changes. Verify remote HEAD matches actual commit; if blocked report it and keep local evidence. Do not circumvent restrictions. Never claim unpublished work is published. Preserve license/authorship and exclude sensitive files, logs, installed dependencies and private paths.

## Version 0.8 recovery
Both local studies found after 0.7 publication: artistic-engine-v08 (Aquarelle coast) and artistic-engine-v08-artwork (Atelier oil lighthouse). See continuation-review.json for new preview observations. No new art qualification or native Paint verification.
