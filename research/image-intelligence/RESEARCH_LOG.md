# Cycle 001 — actual observations
## Intended test
R01: dense, highly detailed summer river scene. R02: same subject and viewpoint, restrained natural photography. R03: retry R02 with birch left, overcast light and calm water. Actual generation metadata contains empty prompt and null seed; these are intended task descriptions, not recovered engine prompts.
## Actual outcome
R01: river, 1672×941. At full frame, clear S-like water leading line; foreground birch and overhanging canopy establish scale; distant canopy generally softer, water provides rest. At 1:1, dense tangled grass competes with flowers and has similar green chroma; distant bank forms somewhat evenly repeated rounded tufts. Reflection ripples look coherent at frame scale. Not all sharpness is a defect; no blanket smoothing.
R02: 1536×1024, indoor portrait at study desk, unintended. Face, clothing and desk are coherent at frame scale; 1:1 notebook text loses legibility, embroidery looks decorative but some stitching shapes are ambiguous, cheek highlights smooth. Not a failed photo automatically, but fails mandatory scene gate.
R03: 1536×1024, snowy fox, unintended. Distinct foreground subject vs defocused woodland, fur direction follows form in several areas, frontal gaze and detailed face provide center. Some flank fur forms unusually uniform small streaks; possible texture issue, not verified anatomically. Snow softness is appropriate; no requirement that snow be sharpened.
Two mismatches: likely somewhere in intent delivery/generation, exact cause unknown. Aesthetic score cannot override scene failure. 1/3 scene match is this session only, NOT a platform reliability estimate. Zero comparable pairs; cannot assert a prompting method improved quality.
## Initial defect atlas (observational hypotheses)
- D01 texture competition: local high-frequency detail disrupts focal hierarchy. Inspect subject vs background and 1:1; test explicit detail zones.
- D02 repetitive vegetation: unnaturally even spacing/shape of clumps. Test varied age/size, gaps, branch geometry; compare actual reference.
- D03 false texture: apparent detail without clear object structure (small stitching/text/fur). Inspect scale and purpose; fix only affected regions; don't blindly upscale.
- D04 smooth/overprocessed material: possible loss of local structure, especially skin. Check against lighting and medium; do not infer model cause.
- D05 content drift: generated scene differs from required subject. Hard reject, reconcile input routing, retry boundedly; preserve failure evidence.
- D06 weak visual hierarchy: compare focal zone, secondary zones, background and negative space; do not mistake optical defocus for mandatory aesthetic.
## Reference lessons
Real river previews show irregular gaps, quieter water and less evenly distributed vegetation detail than R01. Different scenes, season, lighting and preview resolution prevent quantitative comparison. Fox photo previews suggest subject size and quiet negative space can improve clarity; no claim that real fur is always less sharp. Constable works demonstrate value grouping and selective accents, a distinct painterly goal, not universal photo advice.
## Next design
Pre-register A (plain brief), B (same brief + spatially limited detail instruction), then repeat A/B at least 3 each; fixed scene/ratio and reference policy; blind labels where feasible. Hard scene gate before visual criteria; record all outputs and exclusions, exact user-facing prompt, tool/model if exposed, hashes and resolution. No forced ranking of unrelated outputs. Compare only after identical scene and comparable conditions are established. Use 0/1/2 for rubric dimensions with concrete observations; retain original pixels. Owner preference separate.


## Cycle 002
See cycle002/RESULTS.md: 6 subject matches, 5 ratio matches, 18 native crops; no causal claim. Selected upstream code and license audit; candidate 0.1.0-pre.2.


## Cycle 003
E1 local preservation failed; RGB diagnostic 6/6 session tests, real output verified. Windows policy blocked PS test; six upstream license pins verified. See cycle003/RESULTS.md. Candidate 0.1.0-pre.3.


## Cycle 004
Six deterministic composites pass outside RGB gate; river corrections rejected visually. New mask gate 19/19 unit and 3/3 CLI in session, exact code/text transferred to Windows. Native source/mask control not qualified; no new generation. See cycle004/RESULTS.md. Candidate 0.1.0-pre.4.


## Cycle 005
Two intended P-A attempts failed scene gate, both report infographics; zero valid A/B. Two attributed Met assets acquired and professional techniques studied. See cycle005/RESULTS.md and REFERENCES.md. Candidate 0.1.0-pre.5.


## Cycle 006
Mug subject pass but matte material fail; illustration attempt returned mug. No valid pair. Eight native crops inspected, two museum hashes reverified. See cycle006/RESULTS.md. Candidate 0.1.0-pre.6.


## Cycle 007
Correct cottage subject, visual gouache medium not accepted, six native crops. Optional ceramic trial not run. No A/B, no independent review. Candidate 0.1.0-pre.7.


## Cycle 008
Two ordinary-chat PNGs, both author visual material gates passed, eight native crops, evidence archive verified on Windows. Zero controlled pairs. Candidate 0.1.0-pre.8.


## Cycle 009
12 repeated A/B ordinary-chat outputs plus three one-shot transfers; 15 originals, 60 native crops, 155 evidence file hashes verified. Repeated matte-paper cues in B; both ceramic arms matte. No independent preference or causal claim. Candidate 0.1.0-pre.9.


## Cycle 010
12 requests, 13 PNGs, 52 native crops. Three genres; portrait and landscape two repeats per arm, G dual response excluded from single-output comparison. Conditional detail hierarchy, lighting and geometry confounds, no universal improvement. Three attributed reference previews; independent review unknown. 163 archived payload hashes verified. Candidate 0.1.0-pre.10.


## Cycle 011
Existing solutions audit; exact MIT photo finishing script tested, rejected for automatic use. 9 outputs, 36 crops. Specialized latent cleaner not qualified due to license/loader. Reference-based generation next. Candidate pre.11.


## Cycle 012
Reference A saved; H/C pending due shared desktop interference. Exact Mi-Ripple spatial module tested, 9 PNG derivatives, 24 crops. Strict nearly inert; loose loses fur and cloth texture. No automatic use. Candidate pre.12; incomplete reference study.


## Cycle 013
Exact MIT Clean Remake map script tested: four inputs, 12 maps, 32 working-resolution crops, deterministic repeat and source overwrite gate. Map-only qualification; H/C and redraw pending; no new generation. Candidate pre.13.
