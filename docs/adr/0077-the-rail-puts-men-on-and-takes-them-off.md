---
status: accepted
---

# A new play opens on its set, and one clear takes every player (amends ADR 0052)

A new play opened on a blank field with nothing on it saying what to do
next. The set was a row in the sidebar (Formation, or Defensive call) and a
key (⇧⌘F, ⇧⌘D); the rail beside the field held Text, Clear every line, the
shadow's on/off and the trash. On a play with no other unit yet, the shadow
button changed a setting nobody could see, and nothing on the rail could
take the men off short of More → Clear….

Product request (2026-10-07): whenever a Coach starts a new play he should
be offered a formation; if the canvas is blank for whatever reason he
should be able to put players on quickly from a formation, on the rail,
since the rail holds little. The rail should clear every route, clear every
player, add the shadow opponent, remove what is selected, and add or change
the formation, each with an obvious, clean icon.

## Decision

**A new play opens on its set.** New offensive play opens the Formations
browser and New defensive play the Defenses browser, from the header, More,
the palette, or an empty book's page, once the blank Play is the one in the
editor. Picking a card puts the set on; closing the browser leaves the field
blank. A browser the Coach opened meanwhile is left as it is. The Formations
page's _new play in this set_ already puts its set on, so it opens nothing.

**One clear takes every player.** A new
erasure, `players`, takes every man on both sides of the ball with his
lines, his Assignment and his slot in the set or call, and leaves the
notes. The palette lists it as _Clear every player_. More → Clear… keeps
its six scopes.

Each clear is grey when it would take nothing, says in the toast what
went (ADR 0064 amended), and is one press of undo.

## Evidence

`tests/e2e/toolbar.spec.ts` starts an offensive play on the browser it
opens, closes one unpicked to a blank field, clears
every line and every player, and undoes the clear; a defensive play starts
on its call. Each test ends on a
screenshot of the field and of the rail. `tests/e2e/phone-toolbar.spec.ts`
starts a play on the Formations browser, clears every
player and puts a set back on, ending on a screenshot. The shared
`startNewPlay` fixture closes the browser a new play opens on, so the specs
that start from a blank play still do. Chromium's desktop and phone
projects were run locally; the WebKit iPad and iPhone projects were not,
as WebKit is not installed on that machine.
