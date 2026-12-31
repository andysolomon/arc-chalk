---
name: design-principles
description: Durable tradeoffs, defaults, and hard invariants for Chalk.
---

# Design principles

Settle tradeoffs in Chalk without asking the user.

## Hard invariants

- **Parity-first UX.** Coach-facing design, workflows, controls, shortcuts, interactions, and outputs must match the reference `Chalk Play Editor` unless a parity exception is explicitly approved.
- **Local-first reliability.** Coach edits must never be lost offline or across refreshes.
- **Allow or block checks.** Convert recurring UI or state regressions into Playwright parity or Vitest checks rather than prose reminders.
- **Before/after visual proof.** UI changes require live screenshots or video proving the fix.

## Ranked tradeoffs

1. **Parity and data durability** over internal architectural elegance.
2. **Responsive canvas interaction** (zero jank on mobile and desktop) over extra chrome.
3. **Deterministic state transitions** over ad hoc DOM effects.

## Defaults

- Runtime and scripts use Bun 1.2.19+ (`bun run typecheck`, `bun run test`, `bun run test:parity`, `bun run test:e2e`).
- Auto-deploys on `main` ship via the release timer; never merge breaking work to `main`.
