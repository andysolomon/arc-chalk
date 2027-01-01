# Playback

A Coach presses Play and watches the Play run on the field: the men move along their lines with a trail behind each one, and a football goes from hand to hand. Present and a Share Link run the same Play.

On a desktop and an iPad, playback in the editor is one round play button in the field's bottom right corner. It opens leftward into a bar with the scrubber, the clock, the three speeds and "Step back", which goes to the start of the Play. The play button stays where it was. [The iPhone editor](./iphone.md) covers the phone's pill, which follows the same rules for folding and has no scrubber.

## Sub-features

- `playback-run` plays, pauses, scrubs, changes speed and rewinds to the first frame when the Play ends.
- `playback-trails` draws a solid trail behind each man while he runs, and a dotted one behind a throw. A defender following his man has none.
- `playback-reset` puts every man back at his stance, also when it is pressed while the Play runs. The button is "Step back" in the editor, in Present and on a Share Link. The app menu's "Reset positions" does the same.
- `playback-football` shows a football only while the Play runs. It waits on the line of scrimmage, goes to the quarterback at the snap, and leaves a man only along a Ball line.
- `playback-rest` shows the play button alone, 36 px wide with a mouse and 44 px with a finger, 14 px in from the field's edges.
- `playback-open` opens the bar when the Play runs, when the mouse is over the button, and when the keyboard reaches it.
- `playback-fold` folds the bar 2.5 seconds after the Play ends. Paused part way, the bar stays open until a press elsewhere. The mouse or the keyboard on the bar keeps it open.
- `playback-clear` keeps the button under the field's map, and beside a panel that slides over the field under 1024 px.

## How to get to it (user POV)

- The round play button in the field's corner, or Space with nothing focused. A Play with no lines has no play button.
- To scrub without playing, put the mouse over the button and drag the scrubber. With the keyboard, Tab to the button, then Tab again to the scrubber.
- Share, then "Present".
- The round button on a phone's field.
- A Share Link. [Share Links](./share-links.md) covers how a spec answers one.
- The command palette's "Export: Progression strip — 4 frames" and "Export: Frame sequence — PNGs", which draw the same frames.

## Driving it with chalk-verify

Preconditions:

- `$V doctor` reads `ok` on every line.
- The device opens on `Stick — Thunder`, which has no Ball line.

Run `$V drive tests/e2e/editor-playback.spec.ts` and `$V drive tests/e2e/football.spec.ts`.

- **Run.** `getByRole("button", { name: "Play", exact: true })` turns into "Pause". `[data-scene-player="x"]` changes its `transform`.
- **Trails.** `[data-scene-path="rx-trail"]` has an `L` in its `d` while the button still reads "Pause".
- **Reset.** Press `getByRole("button", { name: "Step back", exact: true })` before the Play ends. The `transform` of `[data-scene-player="x"]` is what it was before Play.
- **Football.** `getByRole("img", { name: "Football", exact: true })` has a count of 0 at rest and 1 while the Play runs. Draw a route from the quarterback, open "Kind of line" and pick "Ball" to throw it.
- **Open or folded.** `.timeline-dock` carries `data-open`. Folded, `getByLabel("Playback controls")` holds one button and no slider.
- **A fixed frame.** Hover the "Play" button to open the bar. Focus `getByRole("slider", { name: "Scrub the play" })` and press Home, End or the arrow keys. Each arrow moves the clock a tenth of a second. `openScrubber(page)` in `tests/e2e/playback-dock.ts` opens the bar and returns the slider.
- **Proof.** `trails.png` and `after-reset.png` for each view, `thrown-to-z.png`, `progression-strip.png`, `in-the-air.png`, `before-the-snap.png`, `handed-off.png` and `open-grass.png`, and for the bar `playback-rest.png`, `playback-paused.png`, `playback-map.png` and `playback-beside-panel.png`.

## Gotchas

- The seeded Play lasts 2.4 seconds and then rewinds. A slow check finds the men back at their stances.
- A pause draws the trails and the men from the paused time. To prove what the run itself drew, read the field before the pause.
- `getByRole` skips the scrubber while the bar is folded. Pass `includeHidden: true` to read its times without opening the bar.
- After a click on "Play" the mouse is over the bar, so the bar stays open. Move the mouse away to see it fold.
- The drawing capsule and the selection bar take playback's place while they show.
