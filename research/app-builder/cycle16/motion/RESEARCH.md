# Cycle 016 / motion and mobile art direction

## Observed sources and transfer
- Filtru (https://filtru.coffee/): a separate guided brewing surface and journal. Transfer the current step, timing and measured-target distinction; do not copy appearance, scale integrations or recipe claims.
- Timer.Coffee (https://apps.apple.com/pl/app/timer-coffee/id6449322787): adjustable coffee/water amounts and stage timing. Transfer calculation and stage state, not promised background operation or notifications.
- Apple HIG Motion (https://developer.apple.com/design/human-interface-guidelines/motion) and Reduced Motion (https://developer.apple.com/help/app-store-connect/manage-app-accessibility/reduced-motion-evaluation-criteria): motion as feedback, accessible alternatives, reduced movement. Transfer brief phase transitions and immediate control response, not decorative motion or Apple branding.
- NN/g (https://www.nngroup.com/articles/animation-purpose-ux/; https://www.nngroup.com/articles/animation-duration/): motion should explain changes, with duration and characteristics tied to purpose. Transfer short phase transitions, do not make users wait for animation.
- Material (https://m1.material.io/motion/duration-easing.html): responsive duration and easing; independent implementation, not framework adoption.
These are documentary observations, not upstream source-code audits or copied visuals. No external runtime assets. No font files included.

## Experiment
Frozen brief: same 4-stage example recipe and dose, time-first vs recipe-first. Actual DOM order changes with composition, not CSS-only order. Strong dark-blue / amber instrument visual language, sans-serif with script coverage from installed fallbacks, large tabular numeric display. Phase transition only on state change, 180ms; reduced-motion removes it. No invented measurements: water target is calculated, not sensed. Time uses monotonic elapsed and catch-up, not frame counting. Skip and elapsed are distinct. Scheduled recipe position includes skipped time, not a claim of actual elapsed duration. The reset confirmation does not pause an ongoing timer; cancel retains its current state. Session-only, no OS alerts or background/reload guarantee. Example educational recipe, not optimized coffee advice.

## Evidence
54 passing Chromium checks, virtual clock + actual DOM, keyboard and control geometry, both layouts at 320/390/768/1440 CSS pixels. No page errors or external requests. Screenshots reviewed. The reduced-motion setting disables the phase animation without changing completion logic. Corrected monotonic anchor and boundary skip semantics before the qualifying run. No independent user test, screen reader qualification, actual phone, background timer or full WCAG claim. All four cycle016 studies are authored probes, not a statistically independent design evaluation. 
