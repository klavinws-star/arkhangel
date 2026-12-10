# Revision Desk
Research-only practical local document editor; do not deploy to production or register as a coordinator backend. Node 24.20.0 node:sqlite, CodeMirror 6, TanStack Table v8, esbuild. Exact npm package-lock and actual tarball receipts in ../evidence/npm-inventory.json. Existing lab stage cycle14-app has the verified dependencies and browser bundle. No new download is needed there.

To use the existing Windows lab, open PowerShell in research/app-builder and set:
    $s = 'D:\ArkhangelDevelopment\AppBuilderLab\staging\cycle14-app'
    $w = Join-Path $s 'workspace'
    New-Item -ItemType Directory -Force $w
    node cycle14/revision-desk/server.cjs $w $s 0
Open the printed loopback URL. Ctrl+C stops the process. Use a separate approved workspace, never the test fixtures or user documents. A fixed unused loopback port can be explicitly passed instead of 0 to preserve origin across restart. No live server was left running by the test harness.

Rebuild in the isolated stage using the exact lock, npm ci --ignore-scripts --no-audit --no-fund, existing reviewed cache, copy app.mjs into the stage, then the pinned esbuild platform binary with --bundle --format=iife --platform=browser --outfile=<stage>/app.js --legal-comments=eof. The npm lock covers optional platform packages; 15 actually installed artifacts are verified. No npm publication, no global install.
Tests: node store-test.cjs <stage>, node browser-test.cjs <stage> <approved Chrome exe> <approved axe.min.js> <fresh label>. Store test uses a fresh store-qualified directory; never overwrite existing evidence; use a disposable clean stage for reproduction. Initial tests and failure notes retained. Browser memory gate 3072 MiB.
Scope: one local document, maximum 100000 characters, 700000-byte serialized state and 500 checkpoints, bounded history. Real CodeMirror deserialization and JSON roundtrip, not comprehensive adversarial history proof. No multiuser auth, remote sync, or cross-tab draft sharing. Session journal survives reload in same tab/origin and workspace; tab close/origin change can lose pending journal. Export is text-only; database is durable. App user schema migration tested in fixture, no real user DB migrated. Accessibility incomplete in aria-prohibited-attr and color-contrast. Browser screenshots are synthetic test data; independent design acceptance pending.
