---
status: accepted
amends: 0090-the-phone-editor-gives-the-field-the-whole-glass, 0110-a-phones-panel-floats-over-the-field
---

# A phone's field has no assignment bar (amends ADR 0090 and ADR 0110)

ADR 0110 left the phone's sheet at one row over the tools when it was put away. The row held a chip for each man with a job, the count, the call and an arrow. A tap on a man on the field already opened his rows, so the chips repeated what the field does and took 59 px from it.

Product request (2026-12-26): "We don't need this assignment bar on mobile".

## Decision

**The row is gone.** The panel is off the glass until the Coach opens it, and the field runs down to the tools. "Done", the arrow, a pull down and a tap on the dimmed field put the whole panel away.

**A button on the field opens "All 11".** It stands in the bottom left corner, across from playback, and shows the count and the call, such as "11 of 11" and "Cover 3". The product owner chose a button on the field over an entry in More.

**A picked line has a button named for its kind.** "Edit route" stands beside the first button while one line is picked, and opens the line's rows. A tap on the line still opens nothing, because its breaks are dragged on the field.

**The buttons leave when they would be in the way.** Neither shows while a line is drawn. Playback opened on an upright phone hides "Edit route" until it folds.

**The panel keeps its rows while it slides away.** Closed, it draws nothing and takes no focus.

## Considered Options

- **Put "All 11" in More.** The field would hold no button for it, but the count and the call would be out of sight.
- **Open a line's rows on a tap.** ADR 0110 rejected this, and the reason stands.

## Consequences

- A man who is picked with the panel closed is opened by a tap on him or on his row in "All 11".
- While a line is drawn, only the note at the top of the field says whose it is.
- Boards 11 and 17 of the Paper kit show the older row. The phone follows this decision where they differ.

## Evidence

`tests/e2e/phone-floating-panel.spec.ts` opens "All 11" from the field, opens a line's rows with "Edit route", and checks at 360 px wide that playback opened does not cover the first button. `tests/e2e/phone-shell-editor.spec.ts` checks that the field ends at the tools, and keeps the baselines of boards 11, 12, 17, 44 and 82. `tests/e2e/phone-unit-calls.spec.ts` reads the coverage off the button.
