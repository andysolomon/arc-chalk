---
status: accepted
amends: 0065-the-run-game-reads-the-play-side
---

# A run is a concept

Chalk drew ten concepts from the "Concepts" cards, and all ten were passes. A Coach who wanted Power gave each man his block by hand, 10 men in all, and drew the back's path.

Product request (2027-01-01): "The offensive concepts we have is for passing, we need running concepts as well".

## Decision

**There are ten run concepts.** They are Inside Zone, Outside Zone, Duo, Power, Counter, Trap, Iso, Toss, Jet Sweep and Draw. "Concepts" lists the passes under "Pass" and then the runs under "Run".

**A run gives every man but the quarterback a job.** The line and the men attached to it block. The deepest back carries the ball, the other backs block, and the receivers split out stalk. Jet Sweep gives the ball to a receiver in jet motion. A pass concept still gives the line nothing.

**The alignment decides the play side.** It is the side with more men attached to the line. When the sides match, it is the side away from an offset back, because he crosses the quarterback to take the ball. Nothing about the side is stored. Jet Sweep goes the way the man in motion is going.

**A concept replaces the lines of the last one.** A run replaces the routes and the blocks of the men it gives a job. A pass called over Power takes Power's blocks with it. A block the Coach put on himself stays under a pass.

**A run is on while its carrier runs it.** The Coach can change one man's block and the Play is still Power. Chalk names an unnamed Play for its run in the same way, as in "Power — I-Form Right".

**A run the set cannot draw is off.** Iso needs two backs. The others need one, except Jet Sweep, which needs a man off the line to go in motion. From Empty only Jet Sweep is on. All of them need five linemen.

**"Zone" and "Stalk" are block names.** The run concepts draw them, and the panels name them. The "Quick blocks" tiles do not offer them.

**The command palette draws concepts.** It listed the ten passes and could not run them. It now lists and runs all twenty.

## Considered Options

- **Put the runs behind a button of their own.** A Play has one concept, and a second row would have to say which of the two is on.
- **Ask the Coach for the side.** Every press would take two steps. He can put on the set's other hand, such as "I-Form Left".
- **Draw the handoff as a ball line.** Chalk moves the ball only along a line the Coach drew, so the quarterback keeps it in playback until the Coach draws one.

## Consequences

- To run Power away from the tight end, the Coach redraws it by hand. A control for the side can come later.
- The blocks are drawn without reading the defense on the field.

## Evidence

`tests/e2e/run-concepts.spec.ts` draws every run from all twenty stock sets. It checks that ten men have a job and one carries the ball. It checks that his path misses every other man, gains six yards and goes to the play side. It saves the field under each run. It also changes one block under Power, calls a pass over it, and calls Counter from the command palette. `tests/e2e/concept-cards.spec.ts` and `tests/e2e/phone-concept-cards.spec.ts` check the two lists.
