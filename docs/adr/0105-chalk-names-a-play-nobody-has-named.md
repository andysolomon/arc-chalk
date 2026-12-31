---
status: accepted
---

# Chalk names a Play nobody has named

A new Play was called "Untitled play" until the Coach typed a name. A Coach who draws ten Plays in a sitting got ten rows with one name. Product request (2026-12-25): generate the name, with cheap AI inference if that is what it takes.

Most of the name is already on the field. Chalk knows the set, the stock concept, the front and the coverage by name. The one thing it cannot name is a combination of routes the Coach drew by hand.

## Decision

**Chalk names the Play from what it can read, on the device.** An offense takes its concept and its set, as in "Stick — Gun Doubles Right". It takes the set alone when no stock concept is on the field. A defense takes its call, as in "Nickel Cover 3". The sets and fronts the Coach saved count too. This needs no account and no network.

**The name goes on in the same save as the edit.** The store adds it to the edit's command, so one undo takes off both. The name changes only when the reading changes. Moving a man a yard renames nothing.

**A name another Play in the Playbook has gets a number.** The second "Gun Doubles Right" is "Gun Doubles Right 2".

**The Coach's name is never touched.** The Play records the name Chalk gave it in `autoName`. The name is Chalk's while the two match or while it is "Untitled play". A Play made from a Concept keeps the name it was made with. Opening an old Play renames nothing. An old "Untitled play" gets a name at its next edit.

**A model names routes drawn by hand.** This happens when the Play is in no stock concept and at least two men have a job. The device puts each man's job into words, as in "Z (right): 12-yard in", and sends those words with the unit and the set. It sends no coordinates, no Playbook name and no notes. An assignment the Coach typed for a man is sent, because it is that man's job. The model answers with the idea, "Slant Flat", and Chalk writes "Slant Flat — Gun Doubles Right".

**The model runs on Workers AI behind Chalk's own Worker.** `POST /api/plays/name` takes a signed-in Coach and allows 20 names a minute. The model is `@cf/google/gemma-4-26b-a4b-it`. The Worker drops an answer that is a sentence, is over four words or repeats the set. When no answer can be used, the Play keeps the name Chalk read.

**The model is asked 2.5 seconds after the last edit, once that edit has synced.** Two saves of one Play that sync together conflict with each other (`FindingOwnEditsConflict` in the `verify-sync` skill). A name saved right behind its edit would do that every time. The name joins the undo step of the edit it is about. It is dropped when the Play changed while the model was answering, or when the Coach has a Redo to take.

## Considered Options

- **Ask a model for every name.** A stock concept in a stock set would cost a request and a wait to be told what Chalk already knows. A Coach who is offline or signed out would still have "Untitled play".
- **Send the diagram to the model.** A small model reads "12-yard in" better than it reads a list of points. The words are also shorter.
- **Run a model in the browser.** The download is hundreds of megabytes for a name of three words.
- **Suggest a name and wait for a yes.** It adds a step to every Play. Typing over a name costs the Coach the same as typing over "Untitled play".
- **Save the name on its own after the edit.** The first undo would take off the name and leave the edit. `BugNameUndoStep.cfg` in `models/save-queue` shows it.

## Consequences

- A blank Play is still "Untitled play". There is nothing on it to read.
- A model's idea stays on the name when the Coach changes the set. It changes when a man's job changes.
- The Coach's other device on an older version of Chalk drops `autoName` from a Play it pulls. The name is the Coach's from then on.
- A device that goes back to an earlier release of Chalk refuses a Play that holds `autoName`, because the Play no longer matches its stored hash. Every optional field added to a Play has done this. Fix a problem with a new release and do not roll back.
- The model names Plays only at an address the Worker serves (ADR 0099). Anywhere else a Play has only the names Chalk reads.
- No name comes from the model while the Conflict Inbox holds a conflict, because sync is not settled.
- A name costs about 4 neurons by estimate, at the price Cloudflare lists for this model. Workers AI gives 10,000 a day free, which is about 2,500 names.
- The model has not been tried on real Plays. The specs replace it with a fixed answer. Read the names it gives before relying on them.

## Evidence

`tests/e2e/play-names.spec.ts` names an offense, a defense and a second Play in one set, and checks undo and a name the Coach typed. Two of its tests sign in to a local Worker with a stand-in for the model. `tests/editor/chalk-names.test.ts` and `tests/cloud/play-names.test.ts` list the ways this could fail and test each one. `models/save-queue` checks the model's name against every order of edits, saves and undos within its bounds.
