---
status: accepted
amended_by: 0106-the-sidebar-shows-what-a-coach-uses-first, 0108-the-sidebar-draws-what-a-man-can-run
---

# A man's panel opens on his assignment

A man's panel opened on his letter and tag, then a strip of four icons, then his Draw rows and his quick routes. A Coach who picked a receiver to change his route met everything that could be done to a man before he met the route. On a phone the route itself was below the fold, under "Alternate route".

Product request (2026-12-22): picking a receiver with a route should show that route, with the draw options folded away. The icons at the top did not say what they were for. The panel should offer only what the man can do, and that holds for an offensive lineman too.

## Decision

**The panel lists what he does now.** The first section of a man on offense is "Assignment". It holds a row for his motion, each of his routes and each of his blocks. A row opens that line's panel, and its × takes the line off him.

**Each thing he can be given has one row.** A receiver or a back has "Route", "Motion" and "Block". A lineman has "Block". The quarterback has "Call", "Motion" and "Block". A row holds the quick calls of its kind and the button that draws one by hand. An alternate route is added from "Route".

**Those rows are folded when he has an assignment.** With a route, a call or a block on him, every row is folded each time he is picked. With none, the first row is open. Chalk decides this when he is picked, so his first quick route does not fold the grid under the Coach's pointer. These rows do not remember how the Coach left them, unlike the other "+" rows.

**The rest is at the foot, in words.** "Appearance" holds his letter, his tag, his shape, his fill and his color. "Flip, move or clear" holds the four actions that were icons. Both are folded until the Coach opens them, and both remember that on the device. The selection's color no longer repeats at the foot of his panel.

A defender keeps his Assign rows and his quick assignments. His letter, his tag and the four actions moved to the same two rows.

## Consequences

- Changing the letter or the tag, and flipping a man, takes one more press than it did.
- Boards 03, 12, 24 and 27 of the Paper kit show the old order. The panel follows this decision where they differ.

## Evidence

`tests/e2e/phone-man-jobs.spec.ts` picks a receiver, a lineman and the quarterback on a phone. It checks which rows each man is offered and which are open, and it saves a picture of each sheet.
