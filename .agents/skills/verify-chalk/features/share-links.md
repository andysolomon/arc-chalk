# Share Links

Someone who opens a Share Link sees the shared Play on its field, can play it, and can open its attached images and Film References. Nothing on the page edits, keeps history or shows the Coach's notes. With `?shell=next` the page is drawn to boards 38, 39 and 40 of the Paper kit. Without the flag it is today's page.

## Sub-features

- `share-link-play` draws the Play, its name and "1 / 1 · <title>", and plays it with Space, the play tile, the scrubber, the speeds and "Reset positions".
- `share-link-assets` opens an attached image over the page and links each Film Reference in a new tab. The Coach attaches both to the open Play from "Attach image" and "Film Reference" in the Share panel in the new shell, or from More's "Share & assets" in today's shell. `share-link.spec.ts` "attaches an image and a Film Reference to the open Play, and keeps both" drives it in either shell.
- `share-link-states` says "This Share Link has been revoked.", "This Share Link has expired.", "This Share Link is not valid." or that the address needs the part after #, and "Opening the publication…" while it loads.
- `share-link-read-only` offers no editor controls, no history and no notes.
- `share-link-flag` opens the redrawn page with `?shell=next`, remembers it, and goes back to today's page with `?shell=old`.

## How to get to it (user POV)

- Open a link of the form `/s/<public id>#<secret>`. Add `?shell=next` for the redrawn page.
- On the dev server, `?cloud=test` sends the page's share calls to `/__test-cloud/sharesOpen` and `/__test-cloud/shareAttachment`, which a spec answers with `page.route`. `$V launch` runs with no cloud, so every link there reads "This Share Link is not valid."

## Driving it with chalk-verify

Preconditions:

- `$V doctor` reads `ok` on every line.
- The spec answers the share calls with the publication in `tests/e2e/share-link.ts`: `Stick — Thunder` in "Week 4 install", with one attached image and one Film Reference.

Run `$V drive tests/e2e/share-link.spec.ts` and `$V drive tests/e2e/phone-share-link.spec.ts`.

- **Play.** `getByRole("main", { name: "Share Link" })` holds `getByRole("img", { name: "Stick — Thunder football play" })`. Space turns `getByRole("button", { name: "Play" })` into "Pause". `End` on `getByRole("slider", { name: "Scrub the play" })` moves the clock to its end.
- **Assets.** `getByRole("button", { name: "Attached image" })` opens `getByRole("dialog", { name: "Attached image" })`. `getByRole("link", { name: "Film Reference" })` points at the Film Reference.
- **States.** `getByRole("alert")` has each state's words.
- **Read only.** No button named "Undo", "Redo", "More actions", "Versions…", "Share", "Present" or "Delete", no textbox, and none of the Play's notes.
- **Flag.** Today's page is `.present-mode.share-shell`. The redrawn page is `.share-next`.
- **Proof.** Baselines `share-link-board-38.png`, `share-link-revoked.png` and `share-link-board-39.png`, and a picture of each state.

## Gotchas

- A link whose address differs only after # does not reload the page. Give each load its own query, as the spec's `state=` does.
- Geist is not bundled. The baselines pin Liberation Sans and Liberation Mono first.
- WebKit may lack system libraries on this machine. The Playwright Docker image `mcr.microsoft.com/playwright:v1.62.1-noble` runs `webkit-ipad` and `phone-webkit`.
