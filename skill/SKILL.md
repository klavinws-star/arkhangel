---
name: minecraft-engineering
description: Diagnose Minecraft modpacks and design reproducible development and QA workflows. Experimental; read-only audit first.
---
# Minecraft Engineering — 0.20.0
Use approved workspace, exact versions and pinned evidence. Distinguish source evidence, static checks, library runtime, compile, in-game and unknown. Never change live pack or world. Review licenses before external code execution.
## Dependency diagnosis
Read cycles/002/DEPENDENCY_PROCEDURE_RU.md, cycles/003/LOADER_PROCEDURE_RU.md, cycles/004/PROCEDURE_RU.md relative to lab root. jar-audit.cjs inventories TOML; loader-probe.cjs invokes actual pinned FML matrix and JarJarSelector. unique-probe.cjs tests actual UniqueModListBuilder subset; equal versions need identity/order verification. No automatic fixes or full discovery claim.
## Worldgen
worldgen-audit.cjs static inventory union; NbtProbe/ConnectorProbe use real NbtIo, preserve size/palette/coordinates/orientation/connector data. Read cycles/005/RESOURCE_PROCEDURE_RU.md, cycles/006/PROCEDURE_RU.md and cycles/007/PROCEDURE_RU.md. Actual resource manager/filter and exact NeoForge pack-loader bytecode studied; full runtime stack unresolved. Observer candidate in cycles/007/observer compiles on mixed classpath; not exact build or run. YUNG mixin registered and historical transformation logs found, successful injection unverified. Missing templates require active roots and actual connector/geometry analysis; no name-only substitution.
## Agent engineering
task-executor.cjs in-memory cancellation; task-journal.cjs and durable-executor.cjs SQLite experiments; external-executor.cjs separate external DB; leased-executor.cjs multi-step fixture. Use existing ARKHANGEL owner lease, require lease inside API, enforce active guard, durable cancel, verified child-handle witness and fresh external readback. 23 final leased-executor assertions. Lost exit witness or unattributed effects must block replay. Trusted local fixture, not an actual Minecraft adapter or hostile local security boundary; real game and authority integration require independent review.
## GameTest
Candidate cycles/003/gametest; cycle004 mixed-classpath javac succeeded. Observer cycle007 also mixed-classpath compile only. Exact Gradle build and game tests not run. Respect resource gate; separate cache and worlds.
## Performance
Read cycles/005/PERFORMANCE_RU.md and cycle007 procedure. perf-readback.py parses JFR/GC/PresentMon v1 CSV; spark-probe uses installed native protobuf. Actual isolated JVM ABBA four runs with artificial forced GC, not Minecraft performance. No fresh gameplay benchmark. Capture local-only, fixed route/settings/warmup, interleaved repetitions, raw logs; no upload without permission.
## Progression
QuestProbe native FTB SNBT. cycles/007/progression-graph.py and progression-gates.py produce candidate rules; progression-core.py is portable Boolean AND/OR solver with derivation witness/missing groups. Real candidate graph 9838 rules; conditional eye result 16 with both dimensions and source seeds, 10 overworld only. Not a proof of 12 obtainable; no quantities/XP/odds/effective registry. Explicitly classify unknowns.
## Visual diagnostics
cycles/007/visual-audit.py candidate asset union, model/texture and animation inventory. AnimationProbe uses real Minecraft animation metadata serializer + Java ImageIO, 36 actual animation records and five synthetic assertions. Model inheritance/atlases/custom loaders/EMF/ETF/language merge/FancyMenu rendering remain unverified. Read exact version conventions; no automatic removal or fixes.
## Host contract and portability
Manifest is not a permission grant; existing registry/loader, independent review, pinned hashes; unknown outcomes require reconciliation, not replay. Some collectors still use WorldQA paths; adapt explicit inputs and rerun tests on independent target. No independent transfer or production integration yet. Cycle007 procedures and evidence are in lab root cycles/007.

## Cycle 008 — transferable contracts (0.8.0)
See cycles/008/PROCEDURE_RU.md and RESEARCH.md. environment.cjs verifies publisher metadata and actual universal hash, not exact development build. geometry.py and jigsaw-geometry.py are connector geometry helpers; 200 native coordinate comparisons from the first session and explicit pair crosscheck, no missing-original or full-block equivalence. Java guarded contract and MinecraftReadPort candidate are read-only/mixed compile, no real authority IPC or durable mutation. asset_resolver.py and pack-resolver.py use explicit pack inputs and limited atlas/model/tag/lang semantics, reject filter/overlay uncertainty; independent synthetic pack transfer only. quantity-planner.py handles individual ingredient quantities and gates, bounded allocations and conditional chance; no full route or XP proof. Actual 12-eye pre-End availability remains unknown. Preserve previous evidence; no live profile writes.

## Cycle 009 — native evidence and counted routes (0.9.0)
Read cycles/009/PROCEDURE_RU.md and RESEARCH.md. Exact userdev downloaded and publisher hash verified, not exact dev build. OccupiedProbe and occupied-geometry.py compare nonair/nonvoid voxels, parent pool analysis static subset; no collision or replacement proof. ActionFence and MinecraftActionPort in cycle009 are prototypes, no actual game/authority IPC; never block server tick with durable I/O in production. route-planner.py bounded counted inventory search, explicit gates, independent real vanilla recipes. ModelResolveProbe actual native model inheritance, no atlas bake; visual CEM syntax and panorama CRC only. No 12-eye practical proof, no game tests.

## Cycle 010 — native shapes and async fence (0.10.0)
Read cycles/010/PROCEDURE_RU.md and RESEARCH.md. Exact userdev retained, 49/57 direct declared coordinates found, no exact build. ShapeProbe uses native Shapes/AABB containment on static parent-only space, not actual JigsawPlacement execution or terrain. AsyncFence fixture separates main and IO, revalidates authority/snapshot, unknown effects remain unverified; no actual authority IPC, game action or restart recovery. AtlasProbe native source and language resolution, no GPU; eye scenario conditional on eligible sources, staged balance not installed. Native probe runner requires explicit pinned Java/classpath and allowlisted probe; no implicit Kingdoms paths. Preserve evidence and do not claim end-to-end gameplay.

## Cycle 011 — cross-platform qualification (0.11.0)
Read cycles/011/PROCEDURE_RU.md and RESEARCH.md. AsyncFence.java and AsyncFenceTest.java exact portable sources passed 45 fixture checks on Linux and Windows, bounded queue/owner/process witness/recovery, not a game mod or actual authority. Current actual host rejects minecraft backend; no permission grant. Eight missing direct artifacts verified; exact POM/module staged; Gradle tasks succeeded, exact compile failed before staging. ChunkLootProbe.java read saved QA regions, 8139 records and 428 unopened containers, not acquisition proof; RealPackProbe.java real vanilla/Stay True native source/atlas/language checks without rendering. Processor Bootstrap failed without initialized FML; do not fabricate runtime. Preserve original evidence and work in isolated directories.

## Cycle 012 — universal product development (0.12.0)
Primary method: read MASTERY_RU.md. Historical engineering remains a library, Kingdoms not the central curriculum. Use vetted external pack managers and AI tools before writing duplicates. Actual Pakku 1.6.0, mc-modpack-mcp 1.3.0 (23 tests and 6 MCP calls), explicit native Fabric predicate gate. Two independent prototypes Harbor/Workshop 0.1.1, no game startup. See cycles/012/RESEARCH.md and mastery/catalog.json; source samples retained locally with license/pins, not vendored into Skill.

## Cycle 013 — practical external AI and creative workflow (0.13.0)
Read CREATIVE_RU.md and MASTERY_RU.md. mc_develop actual MCP, ModLens actual pure parser on identical local archive; full server and source index incomplete. Actual Blockbench Headless import/validate/export of original Field Seal; native model parser/PNG checks without rendering. Three independent pack candidates exported, 728 Fabric predicate comparisons, no runtime. Source licenses and pinned evidence preserved.

## Cycle 014 — native qualification and creative production (0.14.0)
Read QUALIFICATION_RU.md, CREATIVE_RU.md and MASTERY_RU.md. Native Fabric discovery and selection on real pinned JARs, synthetic builtin identities, no game. ModLens MCP database and KubeJS operations verified, partial mcdev index compared to exact source. Actual Blockbench render and revision fence; native texture animation parsed. PackTest resolved but not executed. Three independent product exports; no gameplay claims.

## Cycle 015 — native content and professional creative assets (0.15.0)
Read NATIVE_CONTENT_RU.md. Actual isolated pre-patch Minecraft registry bootstrap, original Emberwatch recipe match/assemble, three vanilla advancement codecs; mod-dependent registry unresolved. Exact official owner and descriptor mapping wrapper over ModLens parser. Independent Deepslate + native StructureTemplate roundtrip. Actual four-bone animated entity asset and render, not entity registration. minecraft-skills MCP practical comparison and exact-version PackTest source review, no game tests. No arbitrary pack version increments.

## Cycle 016 — native cross-system verification (0.16.0)
Read INTEGRATION_RU.md. Native content flow 12 checks, actual GeckoLib 4.9.6 geometry and animation bake 9 checks, Sponge v2 roundtrip 441 cells. New MCP metadata qualified, method comparison failed within limits. Keep memory safety, event delivery and actual runtime separate. CAB/TFG source lessons; no product version increments or production changes.

## Cycle 017 — modular world design and material study (0.17.0)
Read WORLD_ART_RU.md. Deepslate modular ensemble NBT, exact bytecode mapping crosscheck and authored LabPBR channel maps. Source study of embeddedt and langyo. No game, actual PBR render, entity registration or new MCP execution; memory gate blocked.

## Cycle 018 — independent mod and quest tooling (0.18.0)
Read MOD_PRODUCTION_RU.md. Five Java classes compiled and candidate JAR with previously native-tested recipe; no runtime. Actual MappingIO, Universal Questbook selected checks, QuestGen name heuristic, differentiated NBT ensemble. No game, ProbeJS declarations or PBR render.

## Cycle 019 — native visual predicate and purposeful quest design (0.19.0)
Read PLAYABLE_QUALIFICATION_RU.md. Actual BakedOverride 6 boundary checks, exact KubeJS Java signatures, Harbor seven advancement tasks and upstream SNBT/validation, external inspector 6 checks, pinned source review. No game, actual rendering, ProbeJS dump or production changes.

## Cycle 020 — actual professional build and runtime staging (0.20.0)
Read RUNTIME_QUALIFICATION_RU.md. Actual MDG build product and separate QA with 3 native tests, prepared isolated Fabric PackTest profiles, preflight EULA blocked. Actual MineMind graph and AutoQuestGen chain comparisons, professional source study. No game, ProbeJS or rendering claims.
