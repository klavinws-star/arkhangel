# Source audit — cycle 001
## UI/UX Pro Max
https://github.com/nextlevelbuilder/ui-ux-pro-max-skill/tree/7a2be2524d438f1b9518172cdefcafde63d8ef9a
License: MIT root license included verbatim; source Git blobs verified on local working files using git hash-object --no-filters. Selected five CSVs (styles 89, products 194, colors 194, typography 74, UX 141), core.py and LICENSE: 7 exact matching files. The full source clone is local outside the public worktree.
Reviewed core.py configuration, BM25 ranking, synonym normalization, domain routing, thresholds, exact identities, deprecated style redirects, RTL and stack selection, cache signatures and abstention. Inspected sample style rows and schema for all five catalogs; design_system.py entry/imports and reasoning dependency were inspected, not the complete decision generator. Important caveat: qualitative style recommendations, historical claims, conversion claims, framework-version claims and accessibility flags require independent verification. English search is not Russian semantic retrieval. No execution of upstream Python code, no complete upstream tests. The native Python launcher was unavailable, only Windows Store python alias detected. Candidate foundation: preserve the upstream data and ranking logic rather than invent a weaker duplicate; interim atlas uses simple substring lookup and the native PowerShell CSV parser. No claim that all 692 entries are studied.
## Anthropic frontend-design
https://github.com/anthropics/skills/tree/c82f95bc9d46711013adb11f692bcd915f559ce0/skills/frontend-design
Complete 71-line SKILL.md and its Apache-2.0 LICENSE.txt inspected in pinned local sparse clone; also inspected App Builder reference. Adopted methods: subject-led visual identity, token plan before build, critique generic defaults, clear action wording, render and refine. Own skill prose; no new upstream source copied into this lab. Do not equate style advice with universal rules.
## OpenAI Product Design
https://github.com/openai/plugins/tree/535d6314a63d393be38c2c2f5d7dc1e642486cfd/plugins/product-design
Inspected index, get-context, substantial audit and design-qa instructions, research/ideate descriptions. Differentiates design-brief routing, workflow audit, visual target fidelity QA and implementation. Adopt evidence capture before judgments and separate source-fidelity evaluation from UX assessment. Root LICENSE was not found and product-design redistribution terms not established: no upstream text/code copied into this lab; source clone/reference local only. Do not follow upstream runtime-specific tool/permission instructions.
## Agent Skills and standards
https://agentskills.io/specification — metadata, directory-name match, targeted references; format consulted, not live host validation.
https://www.w3.org/TR/WCAG22/#contrast-minimum — ratio calculation criterion context; no full WCAG conformance claim. Confirm applicable criteria in later audit.
## ARKHANGEL local references
App Builder Lab at 65ec63216d06c903938370a0ce38852b6567bf68, existing SKILL.md, CURRENT_STATE and upstream frontend-design. ResearchLab SKILL_SPECIFICATION.md and INTEGRATION_PLAN.md; current Paint state; EngineeringLab README and MASTER-ROADMAP. No AGENTS.md found among tracked files of chosen base, not proof of absence across all workspaces. Other active worktrees observed, not changed.
## Next sources (not studied)
Radix UI, React Aria, Carbon, GOV.UK, Apple HIG, Material Design, Nielsen Norman Group and Baymard; compare real component state machines, keyboard behavior and evidence, not just screenshots.

## Cycle 002 update
See [cycle02/SOURCE_AUDIT.md](cycle02/SOURCE_AUDIT.md) for exact pinned source paths, licenses, original engine tests and limitations. Python blocker resolved; UI/UX Pro Max is now actually tested, not merely archived. Radix, React Aria, Carbon and GOV.UK studied at selected component level. No upstream library code copied in cycle002.

## Cycle 003
See cycle03/SOURCE_AUDIT.md.

## Cycle 004
See cycle04/SOURCE_AUDIT.md.

## Cycle 005
See cycle05/SOURCE_AUDIT.md.

## Cycle 006
See cycle06/SOURCE_AUDIT.md.

## Cycle 007
See cycle07/SOURCE_AUDIT.md.

## Cycle 008
See cycle08/SOURCE_AUDIT.md.

## Cycle 009
See cycle09/SOURCE_AUDIT.md.

## Cycle 010
See cycle10/SOURCE_AUDIT.md.

## Cycle 011
See cycle11/SOURCE_AUDIT.md.

## Cycle 012
See cycle12/SOURCE_AUDIT.md.

## Cycle 013
See cycle13/SOURCE_AUDIT.md.

## Cycle 014
See cycle14/SOURCE_AUDIT.md.

## Cycle 015
See cycle15/SOURCE_AUDIT.md.

## Cycles 016–018
See cycle18/SOURCE_AUDIT.md; cycle17/LESSONS.md retains prior source notes. Public Mobbin/Refero metadata and three historical mobile app images, not full gallery inspection.

## Cycle 019
See cycle19/SOURCE_AUDIT.md: actual Met CC0 assets and three visual reference interfaces; no third-party interface screenshots redistributed.

## Cycle 020
See cycle20/SOURCE_AUDIT.md: exact original fonts, UUPM typography search, Utopia published package, actual glyph coverage.
