# Playbooks pages in the new shell

With the new shell on (`?shell=next`), the Playbooks library list holds "All Plays", "Concepts" and "Formations", then the books. The Concepts and Formations pages, the list, picking several Plays and the first load are drawn from the Paper kit's boards 57 to 62. Picked Plays move to another Playbook in one step, and one undo puts them all back.

## Sub-features

- `next-playbooks-concepts` shows each Concept with the Play it is named for, its count of Plays and its Playbook. A Concept opens All Plays narrowed to it.
- `next-playbooks-formations` shows each set as its men stand, its personnel and how many Plays use it, most used first. A set opens All Plays narrowed to it.
- `next-playbooks-list` shows one row a Play: diagram, name, set, Type, Playbook and when it changed. Under 1024 px the Playbook column goes.
- `next-playbooks-pick` picks Plays by a card's ring, its menu's "Select", or a ⌘-click. A capsule counts them, "Move to" lists the books, and Escape stops picking.
- `next-playbooks-move` moves the picked Plays in one step and says so in a toast. Its "Undo", or ⌘Z while it shows, puts every one back.
- `next-playbooks-loading` draws bars where the counts, books and cards will be until the shelf is read.

## How to get to it (user POV)

- Open Playbooks as `next-playbooks.md` says, then press "Concepts" or "Formations" in the library list. Under 1024 px the library button before the title (iPad) or before search (iPhone) opens the list.
- The list: the "List" segment beside the filters. A phone has no list.
- Picking: hover a card and press its ring, or open its "…" menu and choose "Select".

## Driving it with chalk-verify

Preconditions:

- `$V doctor` reads `ok` on every line.
- The starter Playbook is open with `/?shell=next&seed=starter&page=playbooks`.
- A move needs a second book. The specs write "Red Zone" into the device's `playbooks` store and reload; see `addRedZone` in `tests/e2e/playbooks-pages.spec.ts`.

`tests/e2e/playbooks-pages.spec.ts` drives every sub-feature on Chromium at 1440×960, and board 62 at 390×844. `tests/e2e/phone-playbooks.spec.ts` drives picking, moving and Undo by touch.

- **Library rows.** `page.getByRole("navigation", { name: "Library" })` holds a `.pb-library-row` for each page and book, with its count in `.pb-library-count`.
- **Concepts.** The starter book has one, "Stick — Thunder", with 5 plays. Its card opens a page headed "Stick — Thunder" over "Concept, 5 plays".
- **Formations.** 20 cards, `.pb-scroll[data-sets]`. The first card's set opens a page headed with its name over "Formation, N plays".
- **List.** `getByRole("radiogroup", { name: "Layout" }).getByRole("radio", { name: "List" })`. The scroller reads `data-grid="list"`.
- **Pick and move.** `getByRole("button", { name: "Select Four Verticals" })` after a hover, then press other cards. `getByRole("toolbar", { name: "Selected plays" })` says "3 selected". Its "Move to" opens `getByRole("menu", { name: "Move to" })`.
- **Undo.** The toast's `getByRole("status")` reads "3 plays moved to Red Zone". `ControlOrMeta+z` or its "Undo" puts the counts back.
- **Proof.** The specs keep the baselines `playbooks-concepts-desktop-1440x960.png`, `playbooks-formations-desktop-1440x960.png`, `playbooks-list-desktop-1440x960.png`, `playbooks-multiselect-desktop-1440x960.png`, `playbooks-loading-desktop-1440x960.png` and `playbooks-multiselect-phone-390x844.png`, and save `playbooks-moved-to-red-zone.png`, `playbooks-move-undone.png`, `phone-playbooks-moved.png` and `phone-playbooks-move-undone.png`.

## Gotchas

- The first load lasts a moment on a real device. The spec holds it by queueing the answer to the `searchProjections` read until it calls `releaseShelf()`.
- Concepts are read from every shelved book when the page opens, and again when the Plays change.
- A move copies each Play into the other book and puts the original in the Trash, as one Play's move does today. Undo puts the copies in the Trash and takes the originals out.
- WebKit may lack system libraries on this machine. The baselines are taken on Chromium only.
