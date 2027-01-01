---
status: accepted
amends: 0108-the-sidebar-draws-what-a-man-can-run
---

# A man can hesitate at a break (amends ADR 0108)

A receiver sells a route before he runs it. He hesitates at the top of his stem, or he sits down as if on a hitch and then goes. Playback ran him through both at full speed, and nothing on the drawing said that he hesitates.

Product request (2027-01-01): a Coach should be able to add a hezzy or a hitch and go at a node that is not at the end of a line. He then drew the hitch and go himself with one more node, and asked to keep only the hezzy.

## Decision

**A break he goes on from can be a hezzy.** While one is picked, the route's panel shows "Hezzy at this break". Pressing it again takes the hezzy off. The route's start and its end do not have the button, because there is nothing to go on to. A break in a choice has it.

**It is a mark and a pause.** Two short bars cross the line just before the break, on the field and in everything Chalk prints or exports. The route keeps its shape. In playback he stands at the break for 0.4 s and then goes on.

**A hitch and go is drawn with a break.** A double click on the line adds one, and the Coach drags it back toward the line. A hezzy on that break gives it the pause.

**The break stores it.** A point on a line has an optional `hezzy`. A Play saved before this has none and plays as it did.

**A click on a break leaves it where it is.** A break followed the pointer from its first pixel, so a click to pick one could move it half a yard. A press now has to travel as far as it does on a man before it drags.

## Considered Options

- **A "Hitch and go" button that adds the spot where he sits down.** It was built and dropped. It saved a double click and a drag.
- **Use the `tick` a point already has.** The starter Play puts a tick on H where he chips, so his chip would have become a hezzy.

## Consequences

- A copy of Chalk from before this change drops the hezzy when it saves the Play.

## Evidence

`tests/e2e/route-hezzy.spec.ts` gives a Post a hezzy, checks that nothing else in the stored route changed, takes it off, and steps playback through the pause. `tests/e2e/phone-route-hezzy.spec.ts` does it from the phone's sheet.
