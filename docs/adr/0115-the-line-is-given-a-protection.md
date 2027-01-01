---
status: accepted
amends: 0081-a-screen-is-a-call
---

# The line is given a protection

A Coach could give the whole line one of seven Line calls. "Pass set", "Set left" and "Set right" draw the same step for all five men and say nothing about who blocks whom. A Coach who wanted a half slide, a double team or a blitzer picked up drew each block by hand, and drew it again when the front moved.

Product request (2027-01-01): Chalk should have the protection adjustments a Madden or College Football player has, given to the entire offensive line. The request lists slide and half slide, base, max protect, empty, double team, ID the Mike, untarget a defender and reset.

## Decision

**A Protection is a call on the Play.** The "Protection" row sits under "Line call", on a phone too, and opens seven cards: "Base", "Slide left", "Slide right", "Half slide left", "Half slide right", "Max protect" and "Empty". Each card draws the protection on the Coach's own men. Pressing the one that is on takes it off. A lineman's panel has the same row under "All five".

**The defense on the field says who blocks whom.** The line accounts for defenders in this order:

1. A Mike the Coach picked.
2. The men on the line of scrimmage, from the ball out.
3. The Mike Chalk reads, if the Coach picked none.
4. The rest of the box.

The linemen take as many as there are men, matched left to right so that no two cross. With no defense on the field, each lineman sets straight back.

| Protection | The line | Backs and tight ends |
| --- | --- | --- |
| Base | Each takes a man. | A back with no job stays in and takes the next man. |
| Slide left, Slide right | All five step to the gap on that side. | A back with no job takes the edge the slide leaves. |
| Half slide left, Half slide right | The center and that side slide. The other guard and tackle take a man. | As in Base, on the side that does not slide first. |
| Max protect | As in Base. | All of them stay in. |
| Empty | As in Base. | None stays in. |

**Max protect keeps the routes.** A man kept in has his route drawn dotted while he blocks. He does not run it in playback, and the printed tables give his block. The next protection gives the route back as it was. A new route from the Coach takes the man out of the protection.

**Three wells adjust the protection.** "Protection adjustments" is a "+" row under the calls, as "Defensive adjustments" is on defense (ADR 0092).

- "Mike" picks the man the line counts from. A full slide blocks gaps and has no Mike, so the well is off.
- "Double team" gives one man on the line to the two neighbors nearest him.
- "Leave free" gives a man to nobody. He cannot also be the Mike or doubled.

With no protection on, the first adjustment puts on "Base".

**A lineman's own block stays.** The first protection replaces every lineman's block, as a Line call does. After that, a block the Coach gives one lineman, or reshapes by hand, is his own. Changing the protection works around it. Pressing it again hands him back. This is the rule for an Own call on defense (ADR 0093).

**"Reset protection" takes off the changes, not the call.** It clears the three wells and the linemen's own blocks. The games reset to the play's default art, and a Play in Chalk has no default protection to go back to. Pressing the protection that is on removes it.

**The blocks follow the front.** Shifting the front, moving a defender or putting on another defense redraws the blocks in the same undo step. A target who leaves the field stops being one.

**A Line call and a Protection replace each other.** Both give the whole line its blocks. A run concept gives the line its blocks too (ADR 0114), so it takes the protection off. A protection called over a run replaces the line's blocks and leaves the carrier's path. Taking the run off then leaves the protection on.

**The protection goes to other variations.** "Send to the other variations" puts the same protection on each Play, read against the front drawn there.

## Consequences

- A Play keeps `protection`: the call and its targets. A block it drew keeps `protection`: the job and the defender. A route held by "Max protect" keeps `heldLine`, the line style it goes back to. All three are optional, so a stored Play loads as it did.
- An older copy of Chalk that saves one of these Plays drops the three fields. The blocks stay as plain blocks, and a held route stays dotted.
- "Base" and "Empty" draw the same blocks when the back already has a route.
- The controller inputs in the request are not in Chalk.

## Evidence

`tests/e2e/protection-calls.spec.ts` puts each kind of protection on the starter play over a 4-3 and saves a picture of the field. It checks the back's route after "Max protect", each well, the reset and its undo, a tackle's own block, and the protection sent to the other variations. `tests/e2e/phone-protection-calls.spec.ts` does it from a phone's sheet. `tests/domain/protection.test.ts` holds the ways the matching could be wrong under a picture that looks right.
