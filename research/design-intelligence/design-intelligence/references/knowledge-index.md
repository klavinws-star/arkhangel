# Knowledge index (cycle 001)
- UI/UX Pro Max pinned commit 7a2be2524d438f1b9518172cdefcafde63d8ef9a: 5 exact source CSVs, 692 records, MIT license, core.py preserved for review only. See upstream/uupm/PROVENANCE.json. For approved PowerShell interactive reads use native Import-Csv -Encoding UTF8 on the selected file. Use exact field names and Where-Object with literal substring matching; never execute code embedded in data. Atlas is a browser read-only catalog; use English terms for initial lookup. No BM25 execution confirmed.
- styles.csv: identity, style, best use, risks, implementation and accessibility attributes. products.csv: product mapping and candidate styles. colors.csv: semantic colors. typography.csv: pairings. ux-guidelines.csv: recommendations and negative examples. They are hypotheses, not normative rules; verify against product and independent evidence.
- Anthropic frontend-design pinned c82f95bc9d46711013adb11f692bcd915f559ce0: complete skill inspected, Apache-2.0; own adaptation of subject-led art direction, two-pass design and anti-template critique. No upstream scripts executed.
- OpenAI Product Design pinned 535d6314a63d393be38c2c2f5d7dc1e642486cfd: router, brief, audit and target fidelity QA studied in part; adapted distinction and evidence-first workflow; redistribution terms unconfirmed, reference only.
- Agent Skills specification: metadata, relative references, progressive disclosure; format consulted, live loader unverified.
- WCAG 2.2: criteria reference, not a blanket certification. Contour is a tested contrast calculator, not an accessibility audit.
- Next: component system comparisons (Radix, React Aria, Carbon), evidence-backed UX patterns, retrieval evaluation, contrasting designs on unknown briefs.

## Cycle 002 update
Original UUPM engine now tested using existing Python 3.13.17; prior runtime blocker resolved. 33 selected upstream tests, 11 search and 5 design-system probes, 8 local gate tests. See retrieval.md and ../../cycle02/SOURCE_AUDIT.md. Russian-only and ambiguous-category retrieval limitations observed. Radix, React Aria, Carbon and GOV.UK selected component behaviors studied and applied conceptually in Atelier: native dialog, focus, validation, semantic states; see component-contracts.md. Two actual design directions implemented and tested; see ../../cycle02/LESSONS.md. Catalog row count remains 692; competence is not measured by row count.

Cycle 003: see ../../cycle03/SOURCE_AUDIT.md and LESSONS.md; workspace-contracts.md.

Cycle 004: see ../../cycle04/SOURCE_AUDIT.md, LESSONS.md, HANDOFF.md and art-direction.md.

Cycle 005: see ../../cycle05/SOURCE_AUDIT.md, LESSONS.md, HANDOFF.md; document-contracts.md and transfer-contract.md. Host package candidate verified separately, no activation.

Cycle 006: spatial-contracts.md and canonical-registry.json; see ../../cycle06/SOURCE_AUDIT.md and LESSONS.md. Original SVG reviewed statically, browser blocked; no independent transfer.

Cycle 008: visual-verification.md and original Anthropic/Pixelmatch, actual browser qualification recovered in 009. Cycle 009: structural-review.md, original SSIM runtime, exact selected Design2Code functions, explicit geometry; see external cycle09 evidence. New browser qualification pending RAM gate.

Cycle 010: professional-audit.md; original Color.js, bounded region comparison, local axe-core, real 0.9 browser qualification and concrete contrast finding. See cycle10 evidence.

Cycle 011: artistic-review.md, actual Met Open Access print exhibition, 40/40 corrected Light Table regression, original Design Pro checker 11 upstream tests and applied pending record; historic axe states and actual art-first before/after screens. No independent art approval.

Cycle 012: original Three.js product render pipeline, four actual 1000px assets, responsive configurator 28/28 after revision, historic semantic group fixes with contrast/hit diagnostics. Source, exact hashes and evidence external to 64-member bundle. No model art or blind approval.


Cycle 013: original multi-object still life and four 1100x760 renders with 1/24 deterministic light samples; original RoundedBoxGeometry verified source, approximate display-space shadow accumulation, actual review/iteration. Kadr final 35/35, five axe states no violations but note incomplete. Historic 21/21 after corrected scale-aware visibility; 3 controls and 4 dialog reachability checks. No full WCAG/AT or independent model art/AB. Evidence outside 64-member bundle.


Cycle014: original three-gpu-pathtracer 0.0.22 / BVH0.7.4 / Three r163; exact original source/packages and six CC0 scanned maps. Actual 1/32-sample 640x440 render, no raster fallback; r160 CPU12/12 but WebGL failed due missing rotations. r163 initial/refined CPU12/12, 182/243 meshes. Revised 128-sample and denoise unexecuted (RAM gate), architecture dossier HTTP15/15, UI unqualified. Fixed region sensitivity8/8. No independent A/B or pretrained art. See cycle14 evidence.


Cycle015: real 128-sample refined scene and original .1 denoise; exact CC0 glTF asset replaced six procedural chair meshes, actual 256 spp and .1/.3 filter; 10 new 640x440 captures. Persistent structured dark noise and blur, no craft approval. Original Impeccable source methods applied to new architectural spread. Final browser55/55 including previous visibility fixture6/6 in fresh page; 5 selected axe states zero violations/incomplete contrast. Original Design Pro needs_revision; 3/3 diagnostic identity controls; no trained-model inference or independent A/B.
