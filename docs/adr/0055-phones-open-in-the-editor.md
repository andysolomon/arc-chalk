---
status: accepted
---

# Phones open in the editor

A screen below the editor's floor (`EDITOR_MIN_SCREEN`, 668 × 440) opened
on a reading shell: the Play, the three destinations, a _Read only_ chip and an **Edit on
this screen** control whose answer lasted for the session. Issue #92 then gave that
answer a real phone workspace — a two-row header, the tools in a tray along the bottom,
the inspector as a sheet.

The session was the problem. A phone browser reloads a page it put in the background, so
a Coach who switched to his messages and came back lost the answer and landed on the
reading shell again, one tap away from the work he was doing — every time.

Product decision (2026-09-25): a phone opens straight into the phone workspace, and the
reading shell is gone.

## Decision

**No gate below the floor.** The floor still decides the layout — the phone workspace
below it, the tablet and desktop layouts above — but not whether the Coach may edit.
There is no _Read only_ chip, no **Edit on this screen**, and no _Read only_ button in
the phone header. Turning the phone over or resizing a Split View moves between layouts
without a reload, and a screen that becomes a phone still starts from the whole field.

**Where he left off.** A reload reopens the Play he last changed (the runtime already
opens the most recently updated one) with its undo history; now it also reopens ready
to draw.

## Consequences

- A thumb on the glass can move a man on a phone, as it can on a tablet; Undo is in the
  header on every screen.
- The field's outline list (`Everything on the field`) stays, as it is part of the
  editor on every screen.
- ADR 0089 amends "starts from the whole field" for a phone held upright: the whole
  field across, with the field filling the card above and below the frame.
