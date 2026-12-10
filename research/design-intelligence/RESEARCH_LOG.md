# Research log
## DI-001A — Foundation
Question: can an existing data-backed skill supply the knowledge base without rebuilding it? Compared data/search foundation (UUPM), subject-led design method (Anthropic), audit/QA workflow (OpenAI), skill packaging (Agent Skills). Retained UUPM datasets and exact core source, license and provenance; imported CSV with existing OS parser. Explicitly defer running upstream scripts until runtime and complete review. Knowledge content is upstream and unverified per row.
## DI-001B — Contour
Brief: a practical designer tool for live contrast evaluation, Russian UI, offline local operation. Direction chosen by lab: Swiss/technical grid, navy ink and blue action, Segoe UI to use installed Cyrillic glyphs, monospaced HEX inputs. Main visual statement is the live text specimen. Alternative (expressive editorial palette exploration) rejected for this exercise because calculation and result scanning are the task; alternative not built.
Token decisions: ink #17243A, muted #52647A, surface #F5F7FB, border #CBD5E1, action #1746A2, white #FFFFFF. Color pair is user data separate from chrome. Desktop: control rail + large preview + quantitative results; mobile: stack controls, specimen, result.
Observed initial screenshot: on 390x844 presets took most of the first screen; contrast result began below 1060 CSS px. Desktop CTA below 900px. Preserved before-source.html and captures. Correction: compact empty validation spaces and intro, collapse presets on mobile, attach export to result panel, smaller specimen height. Reviewed final desktop and mobile images: desktop CTA inside viewport, mobile ratio now begins within first viewport; verified in separate test. Residual issue: mobile export remains below first viewport, longer content needs scroll. Low-contrast samples intentionally display low contrast; surrounding UI remains readable. No full accessibility audit. Error field shows invalid input but preview retains last valid color; export blocked on invalid state. No persistence needed for this small tool.
Checks 13 before and 13 after: initial ratio, 21:1 for black/white, AAA, swap, invalid HEX, export blocked, preset failure, large text pass, clipboard, keyboard focus, mobile fit/visibility, no page errors. Test uses actual isolated Chromium session served via ephemeral loopback. Full-page screenshots before/after. No test-user claims.
## DI-001C — Catalog atlas
Initial text atlas: five domains, search, pagination, source provenance and link to demo. Screenshot review: mobile horizontal category list hid two domains; raw field identifiers and compressed risk text hindered scanning. Refined to wrapping tabs, Russian field labels and risk separator spacing. The 17 browser checks passed both before and after: all records, styles, pagination, match/no match, disabled paging, clear, product/UX domains, mobile fit, demo link, mobile presets collapse/open and selected preset, ratio in first viewport, no page errors, non-allowlisted route denied. Captures stored; full visual atlas with live style comparisons is future work.
## Transferable lessons
Make the primary result adjacent to its inputs and relevant action; hide optional presets until needed on narrow screens. Keep lookup evidence status separate from mastery. Do not force aesthetic labels onto all products. Use built-in parsing and a pinned dataset instead of unreviewed install/execute. Audit on screenshots at real viewport sizes; automated fit is only one gate. Next exercise must differ structurally and aesthetically, not merely recolor.

## Cycle 002
DI-002A: original UUPM engine exercised with installed Python; 33 selected upstream tests PASS, 11 retrieval cases and 5 generated designs. Russian-only zero results and generic fallback, clinical category mismatch. Advisory lookup 8 tests PASS after path correction. DI-002B: Atelier two structures; initial 52/54 then 54/54 after focus fix; visual revisions based on screenshots. DI-002C: gallery with real screenshots and state specimens; final 57/57, baseline regression 30/30. See cycle02/SOURCE_AUDIT.md, LESSONS.md and COMPETENCY_MAP.md. No production changes.

## Cycle 003 recovered checkpoint
See cycle03/LESSONS.md. 54 final checks and 87 regressions recorded; 12 retrieval cases. No independent review.

## Cycle 004
Sloy: 37+15 final browser checks, 3 original SVG artworks, two structures. Explicit gate 10 tests, 8 generator probes (5 blocked). See cycle04/LESSONS.md and HANDOFF.md. No independent review.

## Cycle 005
Verstack: 37+22 final checks. 12 canonical gate tests, 8 real probes; 193 prior product checks in isolated archive. Candidate host verification, not approval. See cycle05 docs/evidence.

Integration overlay regressions 193/193; host fixture 9/9 with 19 members; prior manifest incompatible, schema corrected. No independent execution or promotion.

## Cycle 006
Meridian: 17/17 model tests, 36 ordered pairs versus Floyd-Warshall; static SVG review and revisions with exact hashes. 16/16 canonical registry tests, 8 real repeated probes, 21/21 HTTP/byte regression, 10/10 host fixture. Browser qualification blocked (Windows 1753.61 MiB, Linux administrator policy); no independent model or Paint trial. See cycle06 docs/evidence.

## Cycle 007
Night Air: two original hand-authored scenes, exact static SVG review before/after, art-first mobile source order, optional synthesized sound. 11 model + 9 mocked lifecycle checks, 13 portable identity tests, nine held-out generator probes (2 blocked/7 manual), 30 HTTP/byte and 11 host fixture checks. Windows browser guard both blocked; no independent model/paint or actual audio proof. See cycle07 docs/evidence.

## Cycle 008 (recovered in 009)
See cycle08/LESSONS.md and evidence/recovery.md. Exact original Pixelmatch and Anthropic skill, portable comparison/token/source checks, Light Table and actual Chromium qualification. 34 members, SHA256 3ce5585a67be4ed3bec974a0594e05337b1da4b9498a608077a282ff2ae95f69. No activation.

## Cycle 009
Recovered and published 0.8.0 separately. SSIM.js 5.0.1 exact core, 3 original tests and 12 wrapper checks; Design2Code four pure functions 8/8, full file syntax failure; geometry 11 synthetic checks; 35 HTTP/byte, 15 host fixture, 55 members SHA256 cb507a6eceae4e8f299e632a82c6b165f5433c2aa6a2e69a01ccfe161c86c1c6. New browser blocked by RAM. No A/B or activation. See cycle09 evidence.

## Cycle 010
40/40 actual 0.9 browser, real axe contrast diagnosis and corrected 0.10 retest 17/17, original Color.js 34 published Lab pairs and 11 wrapper checks, HTTP 16/16, 63 members host 17/17 SHA256 a3cd3edf6b0d2ffa2c9545ee3a4bf12a3367b7fa300be30e7d6012cb2331cc96. No activation or independent A/B. See cycle10/evidence.

## Cycle 011
Corrected Light Table full 40/40; Line of Horizon original design with 3 genuine Met public-domain prints, 30/30 before and after, real visual improvement and axe states. Historic audit 14 valid states with incomplete findings; original Design Pro 11/11 and actual record needs_revision. Host 20/20 at 64 members SHA256 15d0e587b49b1f9f1a3b5c841a60e5c82cde20faf1c97b6852edcedc3bbe93aa. No independent evaluation, new generated art or activation. See cycle11 evidence.

## Cycle 012
Original Three.js r160 raster scene, 4 final 1000px captures, original Quiet Form configurator 28/28 before and after, 5 selected axe final states. Historic 9/9+3/3 and separate semantic repairs, actual color-region metrics, Design Pro record needs_revision, host 21/21 at 64 members SHA256 2a5aebe36b2735b6396034a3ad791e688ff8bc14c21eec6b45fb697ea4dc7f82. No independent evaluation, pretrained art or activation. See cycle12 evidence.

## Cycle 013
Original multi-object still life and four 1100x760 PNGs, actual soft-shadow accumulation and revision, Kadr final 35/35, 5 selected axe states no violations but note incomplete. Historic initial 12/14, corrected visibility3/3 and 21/21 actual historic, new Fond copy dialog4/4, actual diagnostics. Design Pro needs_revision, host23/23 exact64 SHA256 c5e30bac0600a0c57db8cdc319641dd399c167ef5c4583543cb4ea0b0aed9e9c. No independent evaluation, pretrained art or activation. See cycle13 evidence.

## Cycle 014
Original path tracer r163/0.0.22/BVH0.7.4, six CC0 maps, actual 1/32 sample 640x440 render, initial/refined CPU12/12, r160 GPU fail retained. Refined GPU and board browser blocked RAM. Sensitivity8/8, HTTP15/15, host25/25 exact64 SHA256 49fe174c0579895eb1d49ac504a953509155f7d3bc01f208a39c7374e706785a. No independent A/B, trained inference, activation. See cycle14 evidence.

## Cycle 015
Actual 128/256 sample path tracing and original denoise, exact CC0 glTF model and original loader, ten new PNGs. Persistent noise and blur. Impeccable source methods, architectural spread, final55/55 incl historic fixture6/6, actual exports and incomplete axe contrast. Design Pro needs_revision, metrics3/3, host27/27 exact64 SHA256 12320e659c2dddb35f213b77fcecc3d7f0b82f5a0cccb4e545c23250ce55843f. No independent A/B, trained inference, activation.

## Cycles 016–018
Recovered festival, shift planner, workshop and built mobile transit concept. Chrome final 37/37, 390px visual corrections, recorded failed run, isolated 64-member candidate 0.18.0. See cycle18/LESSONS.md. No independent aesthetic acceptance or activation.

## Cycle 019
Original Hiroshige visual essay: 3 verified Met assets, actual first 18/18 and final 23/23, desktop caption and narrow compare improvements; existing 64-member candidate 0.19.0 isolated verified. No independent approval/activation.

## Cycle 020 — stage 1
Owner-directed staged curriculum. Nine fonts and actual CDP coverage, three matched-role comparisons, Utopia scales, 25/25. Existing 64-member candidate 0.20.0. No new unrelated application.
