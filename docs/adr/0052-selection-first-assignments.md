---
status: accepted
---

# Assignments start from the selected man

The original's left rail
carries seven tools — Select, Player, Route, Motion, Block, Zone drop, Text — and a line
is drawn by picking a tool and then clicking the man it starts from. The Player tool
drops a new man wherever the Coach clicks, and a dragged man goes wherever the pointer
takes him, across the line of scrimmage included.

Product decision (GitHub #110, 2026-09-21): a Coach gives a player an assignment by selecting him
first and working in the inspector. The rail tools existed for free drawing, which is
rare and, since the schema still requires a Player on every path, not something the
production app does at all. Free drawing is set aside for now.

## Decision

**A line by hand starts from the selected man.** The Player panel gains a _Draw_ row —
Route, Motion, Block for a receiver or back; Block for a lineman; Zone drop and Blitz
for a defender — and the R, M, B, Z keys do the same for the one man selected. The
blue-dot drag above a selected man still draws his route. Quick calls, alternates and
flip are unchanged. The command palette reaches the same four draws by name.

**Eleven a side is the roster.** There is no Player tool. Men arrive with a Formation or
a defensive call and are never added one at a time. Nor are they deleted one at a time:
deleting a selected man clears what he was given — every line drawn from his stance —
and he stays where he stood. The More → Clear… page and formation changes remain the
ways a side is replaced.

**Nobody crosses the ball.** Offense stands at negative depth,
defense at positive, and a man's centre keeps a yard — about his own symbol's radius —
clear of the line of scrimmage. A drag or nudge that would carry a man across is held
at the line, and the whole selection is held with him so a dragged group keeps its
shape; only the way toward the ball is held, so a man somehow already across it may
always come back. A pasted man lands on his side.

## Consequences

- Guided tours under Help still replay the original's seven-tool rail as they were
  filmed; their captions name tools the editor no longer shows. Reshooting them for
  the selection-first flow is follow-up work.
