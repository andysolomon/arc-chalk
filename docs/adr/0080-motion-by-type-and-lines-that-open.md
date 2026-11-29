---
status: accepted
---

# A motion is given by type, and a zigzag follows a bend (amends ADR 0052)

A motion was a route whose _Kind of line_ had been switched: the panel under it was the Route panel
with fields taken out. Its head read _MOTION · Z · Motion · zigzag · 2 breaks_;
its one coaching field still asked for _Assignment — STICK_; _Flip_ and the
breaks count described a route; and what a Coach actually decides about a man
in motion — how it is drawn, when the ball is snapped — sat folded under
Appearance and Advanced. The _Route | Motion_ switch looked like two tabs and
was in fact a conversion: pressing it redrew the line.

Product request (2026-10-12): the motion menu is ugly and confusing and has to
be simpler.

## Decision

**A motion is given to the man, by type.** A motion is what he does before the
snap and a route what he does after it, so a man can have both and neither is
made out of the other. The five types are Jet, Orbit, Across, Return and
Shift. Giving a man one draws it from his stance. The _Kind of line_ picker no longer offers Motion on a route or Route on a motion
(`lineKindChoices`); it stays where it still chooses something — a back's
route and the ball's flight, a defender's drop, blitz and stunt. A motion by
hand is still drawn from the Draw row or with M (ADR 0052).

**A type is a shape, and the Coach still drags it** (`motion-calls.ts`). Each is
measured from the man's stance, the ball and the quarterback, the way a route
off the tree is measured from the man: a jet runs the lane between the line and
a quarterback in the gun, or behind one under center, to the near guard; an
orbit is one sweep bowed behind the quarterback; an across goes over to the far
slot, clear of whoever is in it; a return goes in level as far as the next man
allows and comes back underneath; a shift is four yards in for a man split wide
and out for one already in close. The type is kept on the line as its `preset`,
names it in the roster (_Jet motion_), and stays lit after a break is dragged,
as a quick route does. A man has one motion: a second type redraws the one he
has.

**Moving or Set replaces a motion's timing.** `atSnap` on a motion says what he
is doing when the ball is snapped. _Set_ is a motion as it has always played —
it finishes `MOTION_GAP_MS` before the snap — and is stored as the key's
absence, so no Play already saved moves. _Moving_ runs right up to the snap,
which moves where the timeline starts. Jet and orbit are given moving; the rest
set. A moving man whose next line starts somewhere other than where the motion
leaves him cannot be in both places, so he is given the breath to get there, as
a set man is.

**His routes start where the motion leaves him.** A route is run from where he
is at the snap (issue #164). When a type is given, changed or taken off — from
the panel, the row's ×, or Delete on the field — the routes that set out from
where he used to be at the snap are carried to where he is now, shape, bends
and forks with them. A route that never started there was drawn that way on
purpose and stays; a motion drawn or dragged by hand moves nothing, as before.

**A zigzag follows a bend.** The renderer drew a zigzag chord to chord and
ignored a bend the handles, the hit test and the playback all followed, so an
orbit was drawn straight through the quarterback. It is now drawn round the
bend, each tooth square to the curve; a straight zigzag is drawn exactly as it
was.

## Not done

Dragging the end of a motion does not carry the routes that start there; they
are carried only when the motion is given, retyped or removed.

## Evidence

`tests/e2e/motion-panel.spec.ts` walks the desktop: a type given from the
man's panel, Moving and Set moving the timeline's start, and a route carried by a retyped
motion and put back when it is taken off, ending on screenshots. `tests/e2e/phone-line-inspector.spec.ts` checks the sheet offers a
route no Motion. Isolated, written before
the code: `tests/domain/motion-calls.test.ts` (the shapes against the sets, and
the timeline), `tests/editor/motion-calls.test.ts` (one motion a man, routes
carried and left alone) and `tests/render/zigzag-bend.test.ts` (a zigzag round
a bend, and a straight one unchanged).
