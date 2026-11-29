---
status: accepted
---

# Document-bound Unit · Type classification

The original prototype's header carries a flat category `<select>` — Pass, Run, RPO,
Screen, Defense, Special — seeded with **Pass** and bound to nothing. It reads the same
whatever Play is open, so a Coach who opens **Cover 3 — Fire Zone** sees **Pass**, and
choosing an option changes the control without changing the Play. The list also mixes
whole units (Defense, Special) with offensive sub-types, while the domain already
distinguishes Unit from Play Type (CONTEXT.md; `packages/domain/src/classifications.ts`).

Product decision (GitHub #63, 2026-09-13): the control must tell the truth about
the open Play.

## Decision

The pill reads the open Play's classification and shows it as **Unit · Type** —
`Defense · Coverage`, or `Defense` alone when no Type is chosen.

- Opening the pill offers only the live Types the
  Playbook defines for the Play's Unit, plus an explicit **Unclassified** choice. A Play
  never needs a Type below its Unit, and the pill never shows a default it does not hold.
- Changing the Type applies a `set-play-type` command. It takes part in undo/redo,
  continuous local save, search projections, and every print or export that names a
  category.
- A Play keeps the Unit it was created with (ADR 0053).
- The diagram (players, routes, labels, assignments) is never touched by classification.
- A Coach can define a Type of his own for the current Unit from the same pill. It is
  stored in the Playbook's existing `playTypes` definition model beside the built-ins;
  archiving retires a Type from the choices without reclassifying Plays that carry it.
- Legacy `Defense` and `Special` categories migrate to their Unit with no Type. Chalk does
  not guess whether an old Defense play was a Coverage or a Pressure.

## One vocabulary

`formatClassification` in `packages/domain/src/play-classification.ts` is the single
source of the words. The pill, the Playbook browser cards and chips, the call
sheet's fallback group, the install page, practice cards, quiz, slide, and the field
print all read it. A call sheet no longer files an untagged defensive play under
**Other**; it lands under `Defense · Coverage` or `Defense`.

## Consequences

- The `<select>` and its six-option list are gone.
- `playCategory` in `@chalk/exports` now returns the Unit · Type words, so printed
  footers read `Stick — Thunder · Offense · Pass` rather than `Stick — Thunder · Pass`.
- Regression coverage: `tests/domain/play-classification.test.ts` and the
  end-to-end reload check in `tests/e2e/editor-shell.spec.ts`.
