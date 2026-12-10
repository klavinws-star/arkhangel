# Decision guide
Start with the task, not a style name. A frequent operations tool prioritizes scan speed, stable controls, recovery and keyboard; editorial pages prioritize narrative hierarchy and reading; ecommerce prioritizes finding, comparing, trust and purchase; creative tools prioritize workspace, direct manipulation and undo. Mobile is a change in priority and interaction, not a scaled desktop.
Style hypotheses (initial authored guide, not mastery):
| Direction | Structure | Useful for | Risks |
|---|---|---|---|
| Swiss/technical | asymmetrical grid, visible axes, typographic scale, functional rules | tools, catalogs, information | rigid hierarchy, cramped labels |
| Editorial | meaningful section breaks, variable rhythm, dominant headline or image | reading, stories, portfolios | too little utility, long scroll |
| Organic | soft shapes, material color, calm spacing, natural imagery | wellness, craft, leisure | weak contrast, decorative noise |
| Enterprise | persistent navigation, aligned rows, predictable controls, compact states | CRM, operations, data | clutter, identical cards |
| Game/immersive | context-specific visual language, HUD priorities, quick feedback | game menus, spatial worlds | illegibility, ornament blocking actions |
Select a direction by content and user journey. Set semantic tokens (surface/text/muted/accent/border/error/focus), typography roles, spacing scale and density. Reserve standout color and motion for meaningful hierarchy. A grid or cards is a tool, not a default. Explicitly decide what is visible first and what can be progressively disclosed.
For controls: accessible name, clear current value, hover/focus/disabled/error and recovery as applicable. Distinguish navigation links from action buttons. Do not rely on color alone. In tables align numeric values and preserve headings. In destructive workflows give accurate consequences, confirmation or undo as appropriate.


## Typography by role (stage 1, cycle020)
Start with target languages, content and semantic roles. Tested Russian/extended Cyrillic and currency samples rendered by Inter, Golos Text, Onest (UI), Manrope (brand/UI), Literata (reading), Cormorant Garamond (expressive heading with Literata), Unbounded (short display with Manrope), IBM Plex Mono (technical identifier candidate). Outfit had actual fallback; reject for Russian without verified alternate. No universal best. Compare nominal size against actual optical proportions and wrapping; use one family where coherent, pair only for purposeful contrast. Prefer local subset WOFF2 for deployment; do not assume weight/italic coverage. Original Utopia 1.6.0 generated role scales: UI base 16px, reading 17–19px, display base 16–18px across 360–1280; see ../../cycle20/scale-tokens.css, scales.json and LESSONS.md. Original UUPM is advisory; use CDP actual platform fonts instead of document.fonts.check alone. 25/25 browser checks, selected screenshots reviewed, no independent judgment or full WCAG.
