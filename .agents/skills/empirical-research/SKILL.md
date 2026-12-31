---
name: empirical-research
description: Validate Chalk changes against parity specs and live behavior.
---

# Empirical research

Test UX changes, refactors, and bug hypotheses empirically against the reference app and real browser behavior.

## Steps

1. **Check principles and goals.** Read `.agents/skills/design-principles/SKILL.md` and `.agents/skills/project-goals/SKILL.md`. Completion: parity impact is stated.
2. **Inspect primary sources.** Compare directly against the reference `Chalk Play Editor` behavior and actual runtime state, never guesswork. Completion: observed reference vs current behavior is cited.
3. **Run a falsifying prototype.** Reproduce the bug in a minimal Playwright test or spike before editing production components; confirm the test fails before the fix and passes after. Completion: red-to-green evidence is recorded.
4. **Decide.** Proceed only when parity and performance hold; otherwise revise or drop. Completion: explicit go/no-go verdict.
