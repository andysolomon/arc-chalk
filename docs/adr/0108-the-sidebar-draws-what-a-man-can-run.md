---
status: accepted
amends: 0091-a-mans-panel-opens-on-his-assignment, 0093-an-adjustment-changes-one-man, 0106-the-sidebar-shows-what-a-coach-uses-first
---

# The sidebar draws what a man can run (amends ADR 0091, ADR 0093 and ADR 0106)

ADR 0106 put what a Coach uses first at the top of each panel. The panels were still lists of words. "Curl" and "Hitch" were two buttons that looked the same. A route's depth was a number with no picture of the route beside it. A defense was a list of eleven names, and a zone nobody played was one more line over it. A Coach draws these things on a board.

Product request (2026-12-25): of the three treatments in the sidebar audit, build "Chalkboard", and ship the pruning in ADR 0106 before it.

## Decision

**With nobody picked, the panel says what is left to do.** The unit's calls are at the top. Under them is a count, such as "6 of 11 need a job". On offense the men with no job come next, and the men who have one fold under a row, such as "5 have one". Linemen with the same job share one row of letters. On defense each man stands where his job is, in the rows "Deep", "Under", "Man" and "Rush". A zone nobody plays is an empty place in its row, with its name on it, and "1 zone is open" stands over the calls. ADR 0106 named the open zones in a list. A field with nobody on it has one button, "Pick a formation" or "Pick a defense".

**A man's calls are a picture.** A receiver or a back has the route tree. It draws every quick route off one stem and turns to his side of the ball. A Coach presses a route's name or its line. A man who blocks has a tile for each block, and the tile draws the block Chalk would draw on the field from where he stands. A defender has his zones and his gaps in the places they have on the field. The call he has now is blue in each picture.

**A man on offense is given one kind of line at a time.** "Route", "Block" and "Motion" are three tabs under his tag. The quarterback has "Call" in place of "Route". The panel opens on the kind he has. ADR 0091 gave each kind a row that folds. A lineman has "Just him" and "All five" instead, and "All five" gives the whole line one call.

**His lines are listed under the picture.** ADR 0091 listed them first. The picture says what he runs now, so the list is where a Coach opens a line or takes it off. A man with no lines has no "Assignment" section.

**A line's panel draws the line to scale.** The yard lines are behind it. Its depth and its width are numbers on the picture, and a Coach types them, steps them or drags them. Under a finger the numbers stand below the picture. The call is at the top and opens the picture of calls again. When the Coach picks another call there, he stays on the line he was on. "Call", "Cue" and "Note" are in view. "Timing" and "Line" fold, and each says what is set.

**While a Coach draws a line, the panel shows that line and nothing else.** It follows the pointer and says how deep and how wide the next break is.

**Two men or more are drawn with the yards between them.** The picture stands over "Split" and "Depth". It is for six men at most.

**The foot of a panel goes to the next man.** It names the men on either side and says "3 of 11". A Coach can give eleven men their jobs and never go back to the list. A phone's sheet had this already.

**The three dots do what the field's right-click menu does.** A man's and a group's hold "Duplicate", "Bring forward", "Send back" and "Delete", because a finger has no right click. A line's hold "Flip", "Straighten" and "Remove route".

**These are gone.**

- The rows "Picking his man" and "Alignment and depth" on a defender. "Covers", "Pick on field", "Depth" and "Show blitz" are in view.
- The Route, Motion and Block tabs on a line's panel. They are on the man's.
- The paragraph that told an alternate from a choice.
- The words "No route yet" and "No assignment yet" beside each man who has none. His ring is dashed, and a screen reader still reads the words.

## Considered Options

- **"Call sheet", which keeps all eleven men in one list and opens a man in his own place.** It is the tallest of the three, and a man's controls open at a different height each time.
- **"Slim strip", which shrinks the sidebar and opens a man in a tray under the Play.** A Coach looks right for the list and down for the controls. In a window under about 750 px tall, a lineman's tray reaches the backfield.
- **Draw the route tree to scale.** A hitch and a curl would stand a few pixels apart, with no room for their names. The tree keeps the order of the depths instead. The line's own panel is to scale.
- **Keep the numbers on the picture under a finger.** A finger needs 44 px to press. Two numbers that tall cover a short route.

## Consequences

- A Coach who wants all eleven men with their jobs opens the "5 have one" row, or picks a man and goes on from the foot. The device remembers that he left the row open.
- A new quick route needs a place on the tree. Until it has one, its button stands under the tree.
- A Coach who removed a choice from a button in the panel does it from the three dots, or with Backspace.
- Boards 03, 04, 06, 24, 27, 50 and 51 of the Paper kit show the older panels. The panels follow this decision where they differ.
- The phone's "All 11" list keeps its rows. Its empty calls say "None yet", as the desktop's do.

## Evidence

`tests/e2e/chalkboard.spec.ts` presses a route's line on the tree and checks that the field draws the route the same way round. It types a depth on the picture and checks it in the saved Play. It gives one lineman a block and then all five, reads the yards between men picked together, steps through men from the foot, and follows a line in hand. It flips and straightens a route from the three dots, and checks that the row "5 have one" is still open after a reload. `tests/e2e/phone-chalkboard.spec.ts` checks that the whole tree is in view on a 390 by 844 phone, taps a route by its name and by its line, and sets a depth below the picture with both numbers in view. `tests/e2e/defender-call-order.spec.ts` checks where a defender's calls stand. `tests/e2e/sidebar-controls.spec.ts` and `tests/e2e/linebacker-calls.spec.ts` check the empty place a man leaves in the defense. `tests/e2e/assignments-inspector.spec.ts` checks that the panel holds the unit's calls and the men and nothing about the Play's setup.
