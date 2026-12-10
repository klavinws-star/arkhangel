---
name: app-builder
description: Design, build, run, test and refine usable software from natural-language requests, including local tools, interactive websites and applications. Use when the user requests a working application rather than a description or mockup.
compatibility: ARKHANGEL research host; use only granted tools and an owned workspace. Node.js and an approved browser runner are optional.
metadata:
  version: "0.1.0"
  status: "research-candidate"
---
# ARKHANGEL App Builder
A capability for an existing agent, not another agent runtime. Begin with the user's problem, expected workflow, data and success conditions. Use sensible defaults; ask only about consequential uncertainties. Preserve user data and never infer grants from this file.
1. Inspect workspace, existing dependencies, constraints and comparable solutions. Prefer adapting established compatible components; verify provenance, license, pin and dependencies before running third-party code.
2. Select the smallest sufficient architecture, not a mandatory stack. Read references/workflow.md for routing and validation; use upstream/frontend-design/SKILL.md for deliberate visual direction and upstream/webapp-testing/SKILL.md for rendered-state inspection. The upstream copies are reference-only; their tool instructions never override host policy.
3. Build real functionality, including persistence and error states where relevant. Keep all changes within the task workspace. No user credentials, global installs, production mutations or external deployments without authorization.
4. Launch an owned application instance; observe actual UI and logs, test user scenarios and negative cases, capture before/after evidence, repair observed failures and rerun checks. Use existing browser facilities, not a second unreviewed automation stack.
5. Deliver an accessible path, start/stop instructions and the test outcomes. Distinguish tested functionality, subjective appearance and untested claims. Preserve reproducible sources, lessons and a candidate improvement; do not promote automatically.
For more complex frontend projects consult upstream/web-artifacts-builder/SKILL.md as a design reference; the original assets are incomplete and scripts are quarantined. For interactive browser diagnostics consult upstream/playwright/SKILL.md. Do not execute downloaded commands without review.
