# Conflict Inbox

A Play changed on two devices shows "Conflict Inbox (1)" in the tab bar, before the save state. It opens the Conflict Inbox: a dialog over the editor on a desktop, a full sheet under 668 px. The inbox shows both copies of the Play, each with the button that keeps it, and "Keep both as separate Plays" and "Combine manually" under them. Under 1024 px the tab bar shows the cloud alone, named "Conflict Inbox (1)".

## Sub-features

- `conflict-entry` shows "Conflict Inbox (N)" in the tab bar while N Plays differ, and nothing when none do.
- `conflict-compare` shows "This device" and "Other device", each with its counts, its diagram and its button.
- `conflict-keep-other` keeps "Use the other version", and the field takes the other device's Play.
- `conflict-keep-both` keeps "Keep both as separate Plays". The two Plays stand in one Play group: the one the Play was in, or a new one under its name.
- `conflict-empty` shows "No unresolved conflicts." once the last one is settled.

## How to get to it (user POV)

- The tab bar's "Conflict Inbox (N)".
- The status bar's "conflict" button, and "Conflict Inbox" on Settings' Account page. Both open the same inbox.

## Driving it with chalk-verify

Preconditions:

- `$V doctor` reads `ok` on every line.
- Two devices need one cloud. `tests/e2e/two-devices.ts` opens two browser contexts on `/?seed=starter&cloud=test` and answers both from one sync engine over a store in memory.

`tests/e2e/shell-conflicts.spec.ts` drives `conflict-entry`, `conflict-compare`, `conflict-keep-other` and `conflict-empty` at 1440×960. `tests/e2e/phone-shell-conflicts.spec.ts` drives the full sheet and `conflict-keep-both` at 390×844. The first also drives `conflict-keep-both` on a Play that is already in a group.

- **Make the conflict.** The second device goes offline. The first puts on the 4-3 Cover 3 defense and syncs. The second presses Delete with Z selected, which drops Z's route, and comes back online.
- **Open it.** `getByRole("banner", { name: "Tab bar" }).getByRole("button", { name: "Conflict Inbox (1)" })`.
- **Compare.** `getByRole("dialog", { name: "Conflict Inbox" })` holds the regions "This device" with "11P · 4R" and "Other device" with "22P · 16R".
- **Keep one.** The button under a copy, or "Keep both as separate Plays". The dialog then reads "No unresolved conflicts.", and the tab bar's button is gone.
- **Proof.** The specs save `conflict-inbox-desktop.png`, `conflict-inbox-desktop-dark.png`, `conflict-inbox-empty.png`, `conflict-inbox-phone.png`, `conflict-inbox-phone-dark.png`, `conflict-settled-phone.png`, `conflict-settled-list-phone.png` and `conflict-keep-both-grouped.png`. The dark ones show both copies on the dark field.

## Gotchas

- "Use this device's version" on the Play open in the editor brings a new conflict back on the same device, with "Diagram unavailable" for the other copy. The cloud's "local" resolution adds a revision, and the device's next pull records a conflict for the open Play under an id the cloud never made. This is `FindingOpenPlayConflict` in the verify-sync skill, and the specs do not drive that button for that reason.
- `$V launch` runs signed out, so a journey cannot reach the inbox without the test cloud and `page.route`.
- WebKit may lack system libraries on this machine.
