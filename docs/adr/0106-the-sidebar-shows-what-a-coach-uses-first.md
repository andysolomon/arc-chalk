---
status: accepted
amends: 0091-a-mans-panel-opens-on-his-assignment, 0093-an-adjustment-changes-one-man
amended_by: 0108-the-sidebar-draws-what-a-man-can-run, 0110-a-phones-panel-floats-over-the-field
---

# The sidebar shows what a Coach uses first (amends ADR 0091 and ADR 0093)

A Coach who draws a Play writes the word under a man, gives him a job and shapes his line. The sidebar put other things first. The word under a man was his "Tag", at the foot of his panel in a folded row named "Appearance". A route's arrow, dot and stop were in one of its last rows, and its delay and its count of breaks were at the top. A zone that nobody played was named under every call and adjustment of a defense. Controls that a Coach seldom opens had a row on every man.

Product request (2026-12-25): audit the sidebar's buttons, icons and order against what coaches do, and take out what does not need to be there.

## Decision

**A defense's panel starts with its open zones.** They are tinted and stand over "Play call". The phone's "All 11" starts with them too. ADR 0093 named them under the calls.

**A man on offense starts with his tag.** The "Tag" field stands over "Assignment" and is never folded. A defender's tag stays beside his letter.

**Three dots at a panel's head hold the rest.** For a man, that is his letter, his shape, his fill and his color, and four actions: flip his lines, "Mirror him across the ball", "Put him back on his spot" and "Clear his lines". These replace the rows "Appearance" and "Flip, move or clear" from ADR 0091. An action closes the dots. A color or a shape leaves them open, so the Coach can try another, and Undo works while they are open. Where the panel lies over the field, on a phone or an iPad held upright, a color or a shape closes both, as every pick there does. A press outside closes the dots and leaves the man picked. On a phone the dots stand beside "Done" and open a sheet of their own. The sheet with a man's rows covers half the screen, so a list under its head would run off the bottom.

**A route's ending is at the top.** "Arrow", "Dot" and "Stop" stand under its depth, and the other endings stay with its line style. "Delay", "Hold" and "Speed" fold under "Timing". The folded row says what the Coach changed, such as "0.8 s delay · 1.5×". It says nothing for a route that keeps the timing Chalk gave it.

**A defender's rows start over for each man.** They used to stay the way the Coach left them, so "Reads" opened on the Mike was open on every man after him. Now "Assignment" is the one part in sight each time a defender is picked, and the rows under it are folded.

**A way to line men up says why it is off.** The Selection panel had four icons, and an icon that was off kept its reason in a name that only a screen reader reads. "Same depth" and "Even splits" are rows now, and the reason is printed on the row. Those are the command palette's words, and the Arrange menu over the field uses them too.

**The roster says which side a man is on when two read the same.** Two corners were both "C" and "Corner". They are "Left corner" and "Right corner" now, and so are two ends and two tackles. Left and right are as the field is drawn, which is how the zones are named.

**A panel row that folds has a chevron.** It had a plus, which on the tab bar makes a new Play.

**A note's panel is built like a man's.** Its text and its meaning are in sight. "Size, box and color" folds. "Belongs to" and "Delete" are behind the three dots.

**These are gone.**

- The "Offense" and "Defense" pills. The man's mark is in his unit's color.
- The count of a route's breaks. The field shows them.
- "Selection colors" at the foot of a panel. A group has six swatches under "Route color" while its men have lines.
- The arrow that hid the inspector. The tab bar's "Inspector" button and ⌥1 hide it.

## Considered Options

- **Keep the tag behind the three dots with the letter.** A Coach sets a letter once for a formation. He writes a tag for each Play.
- **Keep the icons and print a name under each.** Four names under four icons take the height of two rows, and there is still no room for the reason one is off.
- **Leave a defender's rows as the Coach left them.** That helps a Coach who sets the reads of eleven men in a row. It costs everyone else a panel that opens differently each time.

## Consequences

- A Coach who sets "Reads" on several defenders opens the row for each one.
- The dots are closed for each man picked. A Coach who kept "Appearance" open on his device presses once more to change a color.
- The Share panel and the Game Plans page have rows that fold with a plus. They keep it for now.
- Boards 03, 04, 06, 12, 24, 27, 44, 50 and 51 of the Paper kit show the older order. The panels follow this decision where they differ.

## Evidence

`tests/e2e/sidebar-controls.spec.ts` sends the Mike through a gap and checks that the zone he left is over the calls. It types a tag, picks a color in the three dots and takes it back with Undo, ends a route in a dot, and reads the words on a folded "Timing" row. It opens every row of every man and checks that no call's name is cut off. It saves `open-zone-first.png`, `tag-first.png`, `three-dots.png` and `ending-and-timing.png`. `tests/e2e/phone-sidebar-controls.spec.ts` does the same in the phone's sheet. `tests/e2e/arrange-menu.spec.ts` reads the reasons on the rows that line men up, and `tests/e2e/text-inspector.spec.ts` drives a note's panel.
