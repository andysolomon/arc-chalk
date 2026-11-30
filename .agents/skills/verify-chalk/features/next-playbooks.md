# Playbooks in the new shell

With the new shell on (`?shell=next`), Playbooks is a grid of Play cards drawn from the Paper kit's boards 07, 19 and 18. Each card shows the Play's diagram, its name, its type, its set and when it changed. A search and four filters narrow the cards, and each card has a menu that opens or deletes the Play.

## Sub-features

- `next-playbooks-grid` lays the cards out three across at 1440 px, two at 834 px and one at 390 px.
- `next-playbooks-library` narrows the page to one book from the library list, a sidebar at 1024 px and wider and a drawer under it.
- `next-playbooks-search` narrows the cards as the Coach types, and says "No Plays match" when none does.
- `next-playbooks-filters` narrows the cards by Unit, Type and Formation, and sorts them by Recent or Name.
- `next-playbooks-virtual` keeps fewer than 100 cards in the page for a book of 500 Plays.
- `next-playbooks-delete` asks before a card's menu deletes its Play.
- `next-playbooks-open` opens a Play in the editor from its card, and the Play's tab in the tab bar goes back to it.

## How to get to it (user POV)

- From the editor in the new shell, press "Playbooks" in the tab bar. Under 668 px the tab bar hides it.
- From the editor, open the command palette with Control+K and run "Playbooks".
- Open Chalk with `?shell=next&page=playbooks`.

## Driving it with chalk-verify

Preconditions:

- `$V doctor` reads `ok` on every line.
- The starter Playbook is open with `/?shell=next&seed=starter&page=playbooks`.

`tests/e2e/playbook-library.spec.ts` drives the desktop and iPad sub-features under "Playbooks in the new shell". `tests/e2e/phone-playbooks.spec.ts` drives the phone under "phone playbooks in the new shell".

- **Page.** `page.getByRole("banner", { name: "Tab bar" }).getByRole("button", { name: "Playbooks", exact: true })` opens it. `page.getByRole("main", { name: "Playbooks" })` holds 8 `.pb-card` elements, and the tab bar shows no Zoom or Share.
- **Search.** Fill `getByRole("searchbox", { name: "Search plays" })`. A string no Play matches shows `getByRole("status")` with "No Plays match".
- **Filters.** `getByRole("button", { name: /Unit/ })` opens the choices. The option "Defense" leaves "Cover 3 — Fire Zone".
- **Delete.** `getByRole("button", { name: "Actions for Four Verticals" })`, then `getByRole("menuitem", { name: "Delete…" })`. The `alertdialog` named `Delete "Four Verticals"?` offers "Cancel" and "Delete play".
- **Proof.** The specs keep the baselines `next-playbooks-desktop-1440x960.png`, `next-playbooks-ipad-834x1194.png` and `next-phone-playbooks-390x844.png`, and save `next-playbooks-500-plays-end.png`, `next-playbooks-no-match.png` and `next-playbooks-delete-asks.png`.

## Gotchas

- A card's "116 days ago" reads the clock, so a screenshot masks `.pb-card-when`.
- The baselines need the dark theme and Liberation fonts, which the specs set before the picture.
- A phone in the new shell has no control yet that opens Playbooks from the editor. Use `?page=playbooks`.
- WebKit may lack system libraries on this machine. The baselines are taken on Chromium only.
