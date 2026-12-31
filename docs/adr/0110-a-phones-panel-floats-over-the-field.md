---
status: accepted
amends: 0090-the-phone-editor-gives-the-field-the-whole-glass, 0092-the-defense-is-adjusted-beside-the-field, 0096-a-phone-opens-on-the-list-of-plays, 0106-the-sidebar-shows-what-a-coach-uses-first
amended_by: 0112-a-phones-field-has-no-assignment-bar
---

# A phone's panel floats over the field (amends ADR 0090, ADR 0092, ADR 0096 and ADR 0106)

A phone showed its inspector in half the screen, with the field squeezed into the other half. Neither half had room to work in. A tap on a man picked him and left the sheet at one row, so the Coach needed a second step to reach the man's assignment. "Play details" was a drawer with a strip of field beside it.

Product request (2026-12-25): no split screens on a phone, and a tap on a player goes straight to his adjustments. The product owner then sent T3 Code's model picker as the look to follow. It is a round sheet over a dimmed page, with a rail of icons at its left and its settings in cards.

## Decision

**A panel floats over the dimmed field.** It stands 8 px in from the edges, with round corners and a grabber. It takes three quarters of a tall phone, and all the height a short or sideways phone has. The field keeps its size, its zoom and its place under it, and takes no taps until the panel goes. A tap on the dimmed part, a pull down, "Done" or the arrow puts the panel away. "Play details" is the same panel.

**The sheet has two places.** It rests at its row of chips, or it is open. The half height of board 44 is gone. A drag up opens the rows of whatever is picked, and "All 11" when nothing is.

**A tap on a man opens his rows.** Dragging him moves him and opens nothing. Holding a finger on him opens his menu, as before. A tapped line leaves the panel down, because its breaks are dragged on the field. A drag up from there goes to the line's rows.

**A rail lists the men beside one man's rows.** Its first tile goes to "All 11", and each tile under it goes to a man. It replaces the "All 11" button in the head and the "Previous" and "Next" buttons at the foot, which moved one man at a time.

**Settings stand in cards.** The Line call, a defense's calls and its adjustments are cards over the men. In "Play details" each group is a card, and what the field shows is a row of switches.

**A pull on a list scrolls it first.** A drag that starts partway down a list only scrolls. One that starts at the top puts the panel away once it has gone 120 px.

**An adjustment that moves men puts the panel away.** "Shift left", "Shift right", "Tighten", "Widen", "Press" and "Back off" show their result only on the field. A control that shows its own setting, such as "Show blitz" or a depth, leaves the panel open. ADR 0092 left it open for all of them, when the field was in view over it.

**Back and Forward put the panel away when they open another Play.** The panel would hide that the Play had changed.

## Considered Options

- **Cover the whole screen, edge to edge.** This was built first. The product owner asked for the floating sheet instead. It still says which Play is open, and it can be tapped away.
- **Keep the half height for a man and open the rest in full.** That is the split screen the request is about.
- **Open a line's rows on a tap as well.** The panel would cover the breaks the Coach is about to drag.

## Consequences

- Drawing a route from a man's blue dot takes "Done" first. "Draw route" in his rows does it in one press.
- An iPad keeps its drawer, and a desktop keeps its inspector beside the field.
- Boards 12, 16, 44 and 82 of the Paper kit show the older panels. The phone follows this decision where they differ.

## Evidence

`tests/e2e/phone-floating-panel.spec.ts` checks upright and sideways that the panel stands clear of the edges and that nothing round it or under it takes a tap. It drives the rail, the tap past the panel, both pulls, a dragged man, a held man, a tapped line, a shifted front and the browser's Back. It saves a picture of each. `tests/e2e/phone-shell-editor.spec.ts` keeps the baselines of boards 11, 12, 17, 44 and 82.
