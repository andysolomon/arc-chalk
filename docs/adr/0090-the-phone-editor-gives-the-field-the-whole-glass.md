---
status: accepted
amended_by: 0110-a-phones-panel-floats-over-the-field, 0112-a-phones-field-has-no-assignment-bar
---

# The phone editor gives the field the whole glass

On 2026-12-22 the product owner opened the editor in Safari on an iPhone and found a blank band above the header. The Paper kit draws a 47 px status bar and a 34 px home indicator on its phone boards, and the phone shell kept that much padding even when the browser reported no insets. Safari already lays the page out under the status bar and above its own bars, so 81 px of the page showed nothing.

The sheet's peek and the field's margins took more. At 402 × 714 the field had 388 px of the height, or 52% of the page. The product owner asked for the largest canvas the phone can give and a cleaner layout around it.

## Decision

**The insets come from the phone.** The shell pads by `env(safe-area-inset-*)` alone. In Safari that is 0. Where the browser draws the page under the status bar, it reports the size and the shell keeps clear of it.

**The field runs edge to edge.** It has no margin, border or round corners on a phone, and it runs on under the sheet's top corners.

**The peek is one row.** The chips, the count and the call share a row 59 px high, where the title and the chips took two rows and 125 px. The chips lose their boxes, and only the picked man has a fill. The count and the call sit in the button that brings "All 11". A line in hand already kept one row, so the field no longer refits when a Coach picks up or puts down a line.

**The bar and the pill are a finger tall.** The bar is 45 px and the playback pill 46 px. Both were 52 px. The pill keeps a strip of its own only under 541 px of height, where it would stand over the men. Amended 2026-12-22: the pill is folded into one 44 px play button in the field's bottom right corner and opens while the Play runs. Amended 2026-12-23: the desktop and iPad editor folds its playback bar the same way, into a 36 px button for a mouse and a 44 px button for a finger. Its bar holds a scrubber, so the mouse over the button or the keyboard on it opens the bar too. This amends the centred bar on boards 02, 10, 14 and 15.

This amends boards 11, 16, 17, 44, 45, 82 and 83 of the Paper kit for the phone. ADR 0089 stands: the field still fills an upright stage and a Fit still shows the whole frame across.

## Considered Options

- Set `viewport-fit=cover` and draw under the status bar. Rejected: Safari does not give the page that room upright, and held sideways every other page would need side insets.
- Hide the peek until a man is picked. Rejected: the chips are the quickest way to a man's rows, and the field would refit on each pick.
- Move the pill into the tool row upright, as it is held sideways. Rejected: the row is full at 360 px.

## Consequences

- At 402 × 714 the field's height goes from 388 to 566 px, 79% of the page. Held sideways at 750 × 340 it goes from 148 to 184 px, and the men are drawn larger.
- `tests/e2e/phone-shell-editor.spec.ts` checks that no blank band is left when the phone reports no insets, and that controls stay clear when it does.
- The kit's boards still draw the old peek. The spec's baselines are the reference for the phone until the boards are redrawn.
