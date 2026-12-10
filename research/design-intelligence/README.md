# ARKHANGEL Design Intelligence / Research Lab
Cycle 006 - research candidate 0.6.0, not production. Read CURRENT_STATE.md, SOURCES.md, RESEARCH_LOG.md, CONTINUE.md.
- [Portable skill](design-intelligence/SKILL.md) with targeted references, no runtime privileges.
- [Contour practice, cycle001](demo/index.html), contrast tool; source and evidence preserved.
- [Atlas](atlas/index.html), five pinned upstream datasets, text search, categories/pagination. Derived JSON is not another independent knowledge source.
- [Atelier journal](cycle02/atelier/index.html) and [agenda](cycle02/atelier/agenda.html), two information architectures for the same fictional events, shared local plan and notes. [Visual gallery](cycle02/gallery.html) with real screenshots and live component specimens. [Cycle02 source audit](cycle02/SOURCE_AUDIT.md), [lessons](cycle02/LESSONS.md), [competency map](cycle02/COMPETENCY_MAP.md).
- Run from this directory: `node serve.cjs`; open printed loopback address. Ctrl+C stops it. To keep same browser origin for persistence, set DESIGN_PORT to an available fixed port before starting; no external deployment. App uses browser-local storage, no sync.
- Tests: `node tests/browser.cjs after`, `node tests/atlas.cjs`, `node cycle02/test.cjs final`. Existing installed Playwright Core and Chrome paths are lab-specific. Tests create isolated contexts and ephemeral loopback servers; no current browser profile used. Historical screenshots can be restored via Git if regression run overwrites them.
- Python: run approved installed Python with -B cycle02/probe.py or -B cycle02/lookup_test.py, pinned upstream clone in DesignLab/upstream-uupm. No dependency installation. lookup.py uses explicit brief/keywords/domain; original BM25 preserved. See source audit for details.
- Research only; no full accessibility conformance, independent user study, live skill registration or production integration.

Cycle 003: [Fond](cycle03/workspace/index.html), [gallery](cycle03/gallery.html), [lessons](cycle03/LESSONS.md). Run node cycle03/test.cjs and node cycle03/extra.cjs.

Cycle 004: [Sloy](cycle04/exhibit/index.html), [visual gallery](cycle04/gallery.html), [handoff](cycle04/HANDOFF.md). Run node cycle04/test.cjs after and node cycle04/extra.cjs. Python gate_test.py and gate_probe.py in cycle04.

Cycle 005: [Verstack](cycle05/editor/index.html), [visual gallery](cycle05/gallery.html), [transfer protocol](cycle05/PROTOCOL.md). Run node cycle05/test.cjs after and node cycle05/extra.cjs. Python gate_test.py and gate_probe.py in cycle05.

Cycle 006: [Meridian](cycle06/map/index.html), [visual gallery](cycle06/gallery.html), [source registry](cycle06/registry.json). Run node cycle06/model-test.cjs, node cycle06/render-map.cjs after, and Python registry_test.py in cycle06. Browser qualification pending.

Cycle 007: [Night Air](cycle07/edition/index.html), [visual gallery](cycle07/gallery.html), [portable identity checker](design-intelligence/references/identity-audit.py). Run node cycle07/model-test.cjs, node cycle07/audio-fixture.cjs, and Python cycle07/identity_test.py; browser pending resource gate.

Cycle 008: [Light Table](cycle08/review/index.html), [gallery](cycle08/gallery.html). Recovered in 009, browser tests 19/19; Meridian 36/36 and Night Air 22/22. Run node serve.cjs and use printed loopback address.

Cycle 009: [Structural proof desk](cycle09/review/index.html), [gallery](cycle09/gallery.html), original SSIM and explicit geometry. New UI browser qualification pending RAM gate; 0.8 historical qualified. node serve.cjs.

Cycle 010: [professional audit](cycle10/gallery.html), [corrected Light Table](cycle10/review/index.html), color and accessibility diagnostics. Full browser baseline 0.9 qualified; corrected caption axe retested. Run node serve.cjs.

Cycle 011: [Line of Horizon exhibition](cycle11/exhibition/index.html), [gallery](cycle11/gallery.html). Original design with Met Open Access images; provenance and before/after evidence retained. node serve.cjs.

Cycle 012: [Quiet Form configurator](cycle12/studio/index.html), [gallery](cycle12/gallery.html). Original authored 3D scene, raster PNGs, original Three.js runtime external to portable Skill, real browser proof. node serve.cjs.

Cycle 013: [Kadr lighting proof](cycle13/studio/index.html), [gallery](cycle13/gallery.html), [Fond container-query repair](cycle13/repairs/fond/index.html). Original scene and actual renders. node serve.cjs.

Cycle 014: [Quiet Hall prototype](cycle14/scene/board.html), [gallery](cycle14/gallery.html). Original path traced PNGs, CC0 maps, browser qualification pending. node serve.cjs.

Cycle 015: [Quiet Hall architectural spread](cycle15/board/board.html), [gallery](cycle15/gallery.html). Original path tracing and imported CC0 model, actual browser qualification; artistic acceptance pending. node serve.cjs.
