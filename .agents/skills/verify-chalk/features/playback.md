# Playback

A Coach presses Play and watches the Play run on the field: the men move along their lines with a trail behind each one, and a football goes from hand to hand. Present and a Share Link run the same Play.

## Sub-features

- `playback-run` plays, pauses, scrubs, changes speed and rewinds to the first frame when the Play ends.
- `playback-trails` draws a solid trail behind each man while he runs, and a dotted one behind a throw. A defender following his man has none.
- `playback-reset` puts every man back at his stance, also when it is pressed while the Play runs.
- `playback-football` shows a football only while the Play runs. It waits on the line of scrimmage, goes to the quarterback at the snap, and leaves a man only along a Ball line.

## How to get to it (user POV)

- The bar under the field in the editor, or Space.
- Share, then "Present".
- The round button on a phone's field. [The iPhone editor](./iphone.md) covers its pill.
- A Share Link. [Share Links](./share-links.md) covers how a spec answers one.
- The command palette's "Export: Progression strip — 4 frames" and "Export: Frame sequence — PNGs", which draw the same frames.

## Driving it with chalk-verify

Preconditions:

- `$V doctor` reads `ok` on every line.
- The device opens on `Stick — Thunder`, which has no Ball line.

Run `$V drive tests/e2e/editor-playback.spec.ts` and `$V drive tests/e2e/football.spec.ts`.

- **Run.** `getByRole("button", { name: "Play", exact: true })` turns into "Pause". `[data-scene-player="x"]` changes its `transform`.
- **Trails.** `[data-scene-path="rx-trail"]` has an `L` in its `d` while the button still reads "Pause".
- **Reset.** Press `getByRole("button", { name: "Reset positions", exact: true })` before the Play ends. The `transform` of `[data-scene-player="x"]` is what it was before Play.
- **Football.** `getByRole("img", { name: "Football", exact: true })` has a count of 0 at rest and 1 while the Play runs. Draw a route from the quarterback, open "Kind of line" and pick "Ball" to throw it.
- **A fixed frame.** Focus `getByRole("slider", { name: "Scrub the play" })` and press Home, End or the arrow keys. Each arrow moves the clock a tenth of a second.
- **Proof.** `trails.png` and `after-reset.png` for each view, and `thrown-to-z.png`, `progression-strip.png`, `in-the-air.png`, `before-the-snap.png`, `handed-off.png` and `open-grass.png`.

## Gotchas

- The seeded Play lasts 2.4 seconds and then rewinds. A slow check finds the men back at their stances.
- A pause draws the trails and the men from the paused time. To prove what the run itself drew, read the field before the pause.
