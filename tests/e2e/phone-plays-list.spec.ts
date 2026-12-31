import type { Page } from "@playwright/test";

import { expect, pinClock, test } from "./fixtures";
import {
  backToPlays,
  newPhonePlay,
  openPhoneDetails,
  phoneBar,
  phoneDetails,
  phonePlaybooks,
  phonePlays,
} from "./next-phone";

/**
 * A phone opens on its list of Plays (ADR 0096). A tap opens a Play over the
 * whole glass, and the bar's "Back to plays" leads back. The list has the
 * search, the filter and "New play" of a wider screen's sidebar, and
 * "Playbooks" and "Game Plans" end its title's line (ADR 0097). The open
 * Play's settings are behind More. A reload stays on the Play, and a new tab
 * starts on the list.
 *
 * Ends on phone-plays.png, two Playbooks' Plays in the list, on
 * phone-play-details.png, phone-plays-offline.png and
 * phone-plays-sideways.png. Every run starts from the Stick starter Playbook
 * with the clock pinned.
 */
test.use({ viewport: { width: 390, height: 844 }, phoneStartsInPlay: false });

const PLAY = "Stick — Thunder";

const rows = (page: Page) => phonePlays(page).locator("[data-play]");
const row = (page: Page, name: string) =>
  rows(page).filter({
    has: page.locator(".next-play-name").getByText(name, { exact: true }),
  });
const current = (page: Page) =>
  phonePlays(page).locator("[data-play][aria-current=page]");
const title = (page: Page, name: string) =>
  phoneBar(page).getByRole("heading", { name, exact: true });

async function openList(page: Page): Promise<void> {
  await pinClock(page);
  await page.goto("/?seed=starter");
  // The list draws only the rows near the screen, so ask it for its length.
  await expect(
    phonePlays(page).locator("li[aria-setsize]").first(),
  ).toHaveAttribute("aria-setsize", "8", { timeout: 30_000 });
}

test("opens on the list, opens a Play with a tap, and goes back", async ({
  page,
}) => {
  await openList(page);
  await expect(current(page)).toHaveAttribute("title", PLAY);
  // The list is the whole screen, and nothing under it takes a press.
  const screen = (await phonePlays(page).boundingBox())!;
  expect(screen).toEqual({ x: 0, y: 0, width: 390, height: 844 });
  for (const name of ["Filter plays", "New play"]) {
    const box = (await phonePlays(page)
      .getByRole("button", { name, exact: true })
      .boundingBox())!;
    expect(box.height, name).toBeGreaterThanOrEqual(44);
    expect(box.width, name).toBeGreaterThanOrEqual(44);
  }
  // The two other pages share the title's line, so the first Play starts
  // under two rows of controls and not three.
  const heading = (await phonePlays(page)
    .locator(".next-sidebar-title")
    .boundingBox())!;
  for (const name of ["Playbooks", "Game Plans"]) {
    const box = (await phonePlays(page)
      .getByRole("button", { name, exact: true })
      .boundingBox())!;
    expect(box.height, name).toBeGreaterThanOrEqual(44);
    expect(
      Math.abs(box.y + box.height / 2 - (heading.y + heading.height / 2)),
      name,
    ).toBeLessThan(2);
    expect(box.x, name).toBeGreaterThan(heading.x + heading.width - 1);
  }
  const first = (await rows(page).first().boundingBox())!;
  expect(first.y).toBeLessThan(120);
  // A row is two lines, and tall enough for a finger.
  expect(first.height).toBe(54);

  await row(page, "Four Verticals").tap();
  await expect(phonePlays(page)).toHaveCount(0);
  await expect(title(page, "Four Verticals")).toBeVisible();
  // The Play answers a finger at once.
  const more = phoneBar(page).getByRole("button", { name: "More" });
  await expect(more).toBeEnabled();

  await backToPlays(page);
  await expect(current(page)).toHaveAttribute("title", "Four Verticals");
  // The Play last open opens again too.
  await current(page).tap();
  await expect(title(page, "Four Verticals")).toBeVisible();
});

test("stays on the Play over a reload, and starts a new tab on the list", async ({
  context,
  page,
}) => {
  await openList(page);
  await row(page, "Four Verticals").tap();
  await expect(title(page, "Four Verticals")).toBeVisible();
  await page.reload();
  await expect(title(page, "Four Verticals")).toBeVisible({ timeout: 30_000 });
  await expect(phonePlays(page)).toHaveCount(0);

  const tab = await context.newPage();
  await tab.goto("/");
  await expect(phonePlays(tab)).toBeVisible({ timeout: 30_000 });
  await expect(rows(tab)).toHaveCount(8);
});

test("stops the Play when the Coach goes back to the list", async ({
  page,
}) => {
  await openList(page);
  await row(page, "Four Verticals").tap();
  await page
    .getByRole("button", { name: /^Play\b/ })
    .first()
    .tap();
  const pause = page.getByRole("button", { name: /^Pause/ });
  await expect(pause).toBeVisible();
  await backToPlays(page);
  await current(page).tap();
  await expect(title(page, "Four Verticals")).toBeVisible();
  await expect(pause).toHaveCount(0);
});

test("goes to Playbooks and Game Plans from the list, and back to it", async ({
  page,
}) => {
  await openList(page);
  await phonePlaybooks(page);
  await backToPlays(page);
  await phonePlays(page).getByRole("button", { name: "Game Plans" }).tap();
  await expect(page.getByRole("main", { name: "Game Plans" })).toBeVisible();
  await backToPlays(page);

  // A Play opened from Playbooks opens on the glass, not behind the list.
  const main = await phonePlaybooks(page);
  await main
    .locator(".pb-card")
    .filter({ has: page.getByText("Four Verticals", { exact: true }) })
    .locator(".pb-card-open")
    .tap();
  await expect(title(page, "Four Verticals")).toBeVisible();
  await expect(phonePlays(page)).toHaveCount(0);
});

test("narrows the list, and starts a Play in the Playbook it shows", async ({
  page,
}, testInfo) => {
  await openList(page);
  const plays = phonePlays(page);
  const search = plays.getByRole("searchbox", { name: "Search plays" });
  await search.fill("verticals");
  await expect(rows(page)).toHaveCount(1);
  await search.fill("");
  await expect(rows(page)).toHaveCount(8);

  // The filter opens over the list, and makes a Playbook to show.
  await plays.getByRole("button", { name: "Filter plays" }).tap();
  const filter = page.getByRole("dialog", { name: "Filter plays" });
  await filter.getByRole("menuitem", { name: "New playbook" }).tap();
  const name = filter.getByRole("textbox", { name: "New playbook" });
  await name.fill("Red Zone");
  await name.press("Enter");
  await expect(filter).toHaveCount(0);
  await expect(plays.locator(".next-sidebar-title")).toHaveText("Red Zone");
  await expect(rows(page)).toHaveCount(0);

  const browser = await newPhonePlay(page);
  await expect(plays).toHaveCount(0);
  await browser.getByTitle("Close — esc").tap();
  await backToPlays(page);
  await expect(rows(page)).toHaveCount(1);
  await expect(current(page)).toHaveAccessibleName(/, Red Zone(,|$)/);

  await plays.getByRole("button", { name: "Filter plays" }).tap();
  await page
    .getByRole("dialog", { name: "Filter plays" })
    .getByRole("menuitemradio", { name: "All playbooks" })
    .tap();
  await expect(rows(page)).toHaveCount(9);
  await page.screenshot({
    path: testInfo.outputPath("phone-plays.png"),
    animations: "disabled",
  });
});

test("keeps the open Play's settings behind More", async ({
  page,
}, testInfo) => {
  await openList(page);
  await current(page).tap();
  const details = await openPhoneDetails(page);
  for (const name of [
    "This play",
    "Variations",
    "On the field",
    "Show on field",
    "Field profile",
  ]) {
    await expect(details.getByRole("region", { name })).toBeAttached();
  }
  await page.screenshot({
    path: testInfo.outputPath("phone-play-details.png"),
    animations: "disabled",
  });
  await details.getByRole("button", { name: "Close Play details" }).tap();
  await expect(phoneDetails(page)).toHaveCount(0);

  // A tap past the panel closes it too, and the Play stays.
  await openPhoneDetails(page);
  await page.touchscreen.tap(195, 120);
  await expect(phoneDetails(page)).toHaveCount(0);
  await expect(title(page, PLAY)).toBeVisible();
});

test("says on the list what the field would say", async ({
  context,
  page,
}, testInfo) => {
  await openList(page);
  await context.setOffline(true);
  await page.evaluate(() => window.dispatchEvent(new Event("offline")));
  const notice = page.locator(".notice.offline");
  await expect(notice).toHaveCount(1);
  await expect(phonePlays(page).locator(".notice.offline")).toBeInViewport();
  await page.screenshot({
    path: testInfo.outputPath("phone-plays-offline.png"),
    animations: "disabled",
  });
  await current(page).tap();
  await expect(notice).toHaveCount(1);
  await expect(notice).toBeInViewport();
});

test("keeps the list and the foot in reach when the phone is sideways", async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await openList(page);
  const list = phonePlays(page).locator(".next-plays");
  // Two rows and more of the list at once, with the foot under it.
  expect((await list.boundingBox())!.height).toBeGreaterThanOrEqual(136);
  await expect(
    phonePlays(page).getByRole("button", { name: "Settings" }),
  ).toBeInViewport({ ratio: 1 });
  await page.screenshot({
    path: testInfo.outputPath("phone-plays-sideways.png"),
    animations: "disabled",
  });
  const last = row(page, "Stick — Thunder — Red zone");
  await list.evaluate((node) => node.scrollTo(0, node.scrollHeight));
  await expect(last).toBeInViewport({ ratio: 1 });
  await last.tap();
  await expect(title(page, "Stick — Thunder — Red zone")).toBeVisible();
});
