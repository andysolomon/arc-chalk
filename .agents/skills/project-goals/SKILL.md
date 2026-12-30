---
name: project-goals
description: Priority order and verification bars for Chalk subsystems.
---

# Project goals

How success is measured in Chalk and what outranks what.

## Priority order

1. **Coach-facing parity** with zero regressions in play editing, drawing, or playbook management.
2. **Mobile and desktop layout reliability** (PWA, sidebars, touch ergonomics).
3. **Fast, safe continuous releases** with green CI and automated deploy verification.

## Subsystem verification bars

| Subsystem | Verification bar |
|---|---|
| Web app & packages | `bun run build` (`tsc -b` + Vite build) and `bun run test` pass with 0 failures. |
| Reference parity | `bun run test:parity` passes with zero unapproved diffs. |
| End-to-end & PWA | `bun run test:e2e` and `bun run test:pwa` pass on real flows. |
| UI fixes | Before and after live screenshots at desktop and mobile viewports. |

## Out of scope

- Unapproved UX redesigns that break coach muscle memory or reference parity.
