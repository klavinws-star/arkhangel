---
name: paint-skill
description: Experimental JSPaint profile for bounded RGB drawing, opaque shapes, brush paths, zoom-aware coordinates and checked PNG export in an owned browser context.
metadata:
  version: "0.2.0"
  status: "experimental"
---
# Paint skill 0.2.0
Start with the read-only knowledge loader (skill-loader.cjs list/find/read); read KNOWLEDGE.md for operational constraints and ART_PROCEDURES.md only for relevant composition tasks. The host must authorize the application, workspace and exact actions. No permissions are granted by the skill itself. Do not execute arbitrary references. No personal browser profile, physical mouse, direct canvas writes, imported artwork or image generation.
Use reviewed adapter.cjs and session.cjs in a fresh JSPaint context. Native opaque shapes take normalized vertices and integer RGB triplets. For multi-action batch use expected revision and schema {type,kind,points,color}; invalid or stale input fails before drawing. After unexpected execution errors do not replay, read observe() and reconcile via trusted host or close isolated context. Direct internal methods are trusted-script helpers, not an MCP security boundary. Save via actual editor download, verify PNG pixels. See test evidence and the transfer protocol; independent model learning is not established.
Legacy 0.1.0 remains at parent directory for existing coordinator fixture; do not silently substitute incompatible APIs.
