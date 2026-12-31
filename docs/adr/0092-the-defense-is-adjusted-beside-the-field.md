---
status: accepted
amends: 0079-select-and-hand
amended_by: 0110-a-phones-panel-floats-over-the-field
---

# The defense is adjusted beside the field, not in a dialog

"Defensive adjustments" opened a dialog in the middle of the window. It covered the men it moved, so a Coach pressed a button, closed the dialog, looked at the field and opened it again. It held 24 buttons and ten lists, and most of them did not show what was on. An "Apply to" list at the top said whom they changed.

Nine of those buttons and the "Point of attack" list gave men jobs, such as a slant, a blitz, a hook or a spy. The "Front" and "Linebackers" rows give most of the same jobs as Unit calls (ADR 0075). A job from the dialog was an Own call, so the next Unit call skipped that man.

Product request (2026-12-23): the dialog is odd and jarring. Rethink it or remove it.

## Decision

**The dialog is gone.** "Defensive adjustments" is a "+" row in the panel beside the field, under the "Coverage", "Front" and "Linebackers" rows. On a phone it is in "All 11", under the same rows. The field stays in view and shows each change.

**Who is picked is who changes.** With nobody picked the row changes the whole defense. With two defenders or more picked, their panel has the row and it changes only them. It shows only the controls that apply to them. "Apply to" is gone.

**It moves men and sets technique. It gives no jobs.** The row holds these controls:

- "Front" shifts left or right, tightens and widens. The dialog called the last two "Pinch" and "Spread", and "Pinch" is also a front call.
- "Linebackers" show blitz. Each keeps his drop.
- "Secondary" presses and backs off, and wells hold the depth and the width of the corners and of the safeties.
- "Zone shade", "Leverage" and "Zones" set how the men in coverage play.

Shifting the front leaves every Unit call on.

**A control says what is on.** A button that moves men is a plain button. A well shows where the men stand. A technique stays pressed until the Coach presses it again, which takes it off, so "Balanced" and "Reset techniques" are gone. The folded row names what is on.

**One defender has his own rows.** His panel has "Technique" and "Reads". "Reads" holds the keys, whom he watches and his plaster. In the dialog these were the last section, with a "Read defender" list to find the man again.

**The bar opens the row.** "Adjust defense" on the selection's bar raises the sheet on a phone. On a wider window the bar offers it only while the panel is folded, and it brings the panel back.

## What was removed

- "Slant in" and "Slant out" for the whole line. "Front" has "Slant left", "Slant right" and "Pinch", and one man's assignments still have both.
- "Contain" as a button. "Front" has it. The tip that uses contain still sets it.
- "Blitz", "Hook zone", "Curl / flat zone" and "QB spy". "Linebackers" and a man's assignments have them.
- "Point of attack", which sent the whole front through one gap. Nothing replaces it for the whole front. A Coach draws it by hand.

## Consequences

- "Press" puts the safeties at 10 yards. It put them at 8, where a safety lettered S reads as the Sam linebacker, so "Back off" then left him behind.
- A backer with no letter who shows blitz still counts as a linebacker. "Show blitz" could not walk him back before.
- A plaster no longer changes the coverage. The refill plan counted the scramble line as the man's Own call and moved other men to cover for him.
- Saved Plays need no migration. The document keeps the same fields.

## Evidence

`tests/e2e/defensive-adjustments.spec.ts` shifts a front under "Slant left", shows and hides a blitz, presses and backs off, shades the zones, sets one man's reads and plaster, and applies a tip. `tests/e2e/phone-selection-bar.spec.ts` and `tests/e2e/phone-defensive-coaching.spec.ts` do the same work on a phone. Each saves a picture of the field with the change on it.
