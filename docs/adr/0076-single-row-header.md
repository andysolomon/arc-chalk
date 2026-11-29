---
status: accepted
---

# The header always occupies one row

The iPad portrait header deliberately broke after the play name and type. At
834 CSS px with touch enabled, it occupied 112 px and took drawing space.
The product request on 2026-10-07 requires a single row at every width.

The header never wraps. All primary touch controls keep real 44 px targets.

The rule applies to both touch and mouse input, including an iPad
used with a trackpad.

Evidence: `tests/e2e/header-single-row.spec.ts` measures one row, in-bounds
controls and non-overlapping boxes at 668–1366 px with both pointer types,
including long names and both destinations. It exercises New play,
Present, Print & export and Versions in light and dark themes at 834×1194.
`tests/e2e/phone-header-single-row.spec.ts` verifies the single row, navigation,
Undo/Redo and classification at 360, 390, 430 and 844 px. Screenshots are
reproducible test artifacts. The old implementation fails the new 834 px test (112 px header);
the fix measures 56 px. Chromium was run locally. WebKit and a physical iPad
Safari check were not run locally because WebKit dependencies are unavailable.
