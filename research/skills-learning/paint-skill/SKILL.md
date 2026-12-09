---
name: paint-skill
description: Experimental Arkhangel JSPaint skill for drawing through browser UI gestures, bounded normalized paths, palette selection and verified fill/undo. Use only in an authorized isolated JSPaint context.
metadata:
  version: "0.1.0"
  status: "experimental"
---
# Paint skill
1. Open a new owned browser context at https://jspaint.app/; never attach to personal tabs. Check origin, wait for visible canvas and palette.
2. Read canvas boundingBox every operation, transform normalized coordinates to viewport CSS pixels. The two axes scale separately; use actual aspect ratio when drawing a physical circle.
3. Choose tool by exact unique localized title, confirm .tool.selected. Choose palette by exact data-color, confirm foreground-color. Winter palette observed; no fallback to indices if missing.
4. Compose paths, validate all coordinates before mouse down, cap at 256 points, release in finally. Use pencil for closed contours and actual Fill tool to fill seed inside; verify interior and exterior pixels. Never use canvas write APIs or imported images. Undo/redo by UI keyboard and compare content digest where needed.
5. If origin, bounds, palette or focus assumptions fail, stop; preserve evidence. On timeout inspect existing output and process rather than rerunning unknown side effects. This prototype does not enforce OS-level grants or all workspace constraints, not deployable to arbitrary user tabs.
6. Read adapter.cjs, geometry.cjs, geometry-results.json, and the benchmark protocol. Only run reviewed scripts in a fresh QA context. Geometry case demonstrated 6 checks per config; independent model skill transfer remains untested.

## Proven opaque drawing procedure (E06/E07)
For overlaying previous colours, use native filled shapes rather than contiguous flood fill. In observed EN JSPaint select Polygon/Rectangle/Ellipse, select third .choose-shape-style .chooser-option (fill only), choose foreground once. For Polygon drag first edge, click intermediate vertices, double-click final vertex; rectangle/ellipse drag bounding-box corners. Validate all vertices before input, verify seed pixels including areas with different prior colors, outside sample and visual screenshot. See native-overlap.cjs (2 PASS checks) and winter-native.cjs (27 PASS checks + visual review). This exact native selector procedure currently validated only EN; do not assume other locales/themes. Native method must be extracted into adapter and re-tested. Avoid duplicate palette clicks, inspect unexpected dialogs. Actual artwork in winter-native-canvas.png; winter-canvas.png is rejected evidence, NOT an example to imitate.