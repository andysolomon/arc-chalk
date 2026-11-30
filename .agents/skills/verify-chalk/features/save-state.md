# Save and sync state

With the new shell on (`?shell=next`), the right end of the tab bar says where the open Play stands. "Saved" means it is stored on this device. "Synced" means it reached the cloud. "Saving…", "save failed", "Sync failed" and "Offline" name the other states. Under 1024 px "Saved" is a check, and the other states keep their words.

## Sub-features

- `save-state-saved` shows "Saved", or a check named "Saved" under 1024 px.
- `save-state-failed` shows "save failed" when the device refuses a write, and "Saved" again after the status bar's retry lands.
- `save-state-offline` shows "Offline" while the network is gone.
- `save-state-synced` shows "Synced" once the edits reach the cloud.
- `save-state-sync-failed` shows "Sync failed" when the cloud refuses the edits.
- `save-state-bottom-edge` keeps the offline notice, the playback dock, a toast and the drawing capsule apart.

## How to get to it (user POV)

- Open Chalk with `?shell=next`. The device remembers the choice until `?shell=old`.
- The cloud states need a signed-in Coach. On the dev server, `?cloud=test` signs one in and sends sync to `/__test-cloud/<call>`, which a spec answers with `page.route`.

## Driving it with chalk-verify

Preconditions:

- `$V doctor` reads `ok` on every line.
- The starter Playbook is open on `Stick — Thunder` with `/?shell=next&seed=starter`.

The spec `tests/e2e/shell-save-state.spec.ts` drives every sub-feature. Run it with `$V drive tests/e2e/shell-save-state.spec.ts`. It has 4 tests, and 3 of them skip on `webkit-ipad`.

- **Saved.** `page.getByRole("banner", { name: "Tab bar" }).getByRole("status")` has the text "Saved". At 834 px, `getByRole("status", { name: "Saved" })` holds a visible `svg`.
- **save failed.** The spec restamps the stored Play's hash in IndexedDB, as another writer would, then puts on the 4-3 Cover 3 defense. The status reads "save failed".
- **Offline.** `context.setOffline(true)`. The status reads "Offline".
- **Synced.** `context.setOffline(false)`. The status reads "Synced" once the test cloud takes the push.
- **Sync failed.** The test cloud answers 500, and the next edit makes the status read "Sync failed".
- **Proof.** The spec saves `tab-bar-save-failed.png`, `tab-bar-sync-failed.png`, `ipad-upright-save-failed.png` and `offline-bottom-edge.png`.

## Gotchas

- A journey cannot reach the cloud states without the test cloud and `page.route`. `$V launch` runs signed out, so the status never reads "Synced" there.
- WebKit may lack system libraries on this machine. The `webkit-ipad` test then fails at launch.
- After a reload without `?cloud=test`, the app is signed out again.
