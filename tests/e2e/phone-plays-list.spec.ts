import type { Page } from "@playwright/test";

import { expect, pinClock, test } from "./fixtures";
import {
  newPlayFromDrawer,
  openPhoneDrawer,
  phoneBar,
  phoneDrawer,
} from "./next-phone";

/**
 * On a phone the drawer has two pages (ADR 0095). "Plays" lists every Play,
 * the way the sidebar does on a wider screen, with its search, its filter
 * and "New play". "Play details" holds the open Play's settings. Opening or
 * starting a Play puts the drawer away. Held sideways, the list still has
 * room to scroll and every control can be scrolled to.
 *
 * Ends on phone-plays.png, two Playbooks' Plays in the list, on
 * phone-play-details.png and on phone-plays-sideways.png. Every run starts
 * from the Stick starter Playbook with the clock pinned.
 */
test.use({ viewport: { width: 390, height: 844 } });

const PLAY = "Stick — Thunder";

const rows = (page: Page) => phoneDrawer(page).locator("[data-play]");
const row = (page: Page, name: string) =>
  rows(page).filter({
    has: page.locator(".next-play-name").getByText(name, { exact: true }),
  });
const current = (page: Page) =>
  phoneDrawer(page).locator("[data-play][aria-current=page]");
const drawn = (page: Page, name: string) =>
  page.getByRole("img", { name: `${name} football play` });

async function openEditor(page: Page): Promise<void> {
  await pinClock(page);
  await page.goto("/?seed=starter");
  await expect(drawn(page, PLAY)).toBeVisible({ timeout: 30_000 });
}

test("lists every Play in the drawer, and opens one with a tap", async ({
  page,
}) => {
  await openEditor(page);
  const drawer = await openPhoneDrawer(page);
  await expect(rows(page)).toHaveCount(8);
  await expect(current(page)).toHaveAttribute("title", PLAY);
  for (const name of ["Search plays", "Filter plays", "New play"]) {
    const control = drawer
      .getByRole("searchbox", { name })
      .or(drawer.getByRole("button", { name, exact: true }));
    await expect(control).toBeVisible();
  }
  for (const name of ["Filter plays", "New play"]) {
    const box = (await drawer
      .getByRole("button", { name, exact: true })
      .boundingBox())!;
    expect(box.height, name).toBeGreaterThanOrEqual(44);
    expect(box.width, name).toBeGreaterThanOrEqual(44);
  }

  await row(page, "Four Verticals").tap();
  await expect(phoneDrawer(page)).toHaveCount(0);
  await expect(drawn(page, "Four Verticals")).toBeVisible();
  await expect(
    phoneBar(page).getByRole("heading", { name: "Four Verticals" }),
  ).toBeVisible();

  await openPhoneDrawer(page);
  await expect(current(page)).toHaveAttribute("title", "Four Verticals");
});

test("narrows the drawer's list, and starts a Play in the Playbook it shows", async ({
  page,
}, testInfo) => {
  await openEditor(page);
  const drawer = await openPhoneDrawer(page);
  const search = drawer.getByRole("searchbox", { name: "Search plays" });
  await search.fill("verticals");
  await expect(rows(page)).toHaveCount(1);
  await search.fill("");
  await expect(rows(page)).toHaveCount(8);

  // The filter opens over the drawer, and makes a Playbook to show.
  await drawer.getByRole("button", { name: "Filter plays" }).tap();
  const filter = page.getByRole("dialog", { name: "Filter plays" });
  await filter.getByRole("menuitem", { name: "New playbook" }).tap();
  const name = filter.getByRole("textbox", { name: "New playbook" });
  await name.fill("Red Zone");
  await name.press("Enter");
  await expect(filter).toHaveCount(0);
  await expect(drawer.locator(".next-sidebar-title")).toHaveText("Red Zone");
  await expect(rows(page)).toHaveCount(0);
  await drawer.getByRole("button", { name: "Close the sidebar" }).tap();

  const browser = await newPlayFromDrawer(page);
  await expect(phoneDrawer(page)).toHaveCount(0);
  await browser.getByTitle("Close — esc").tap();
  await openPhoneDrawer(page);
  await expect(rows(page)).toHaveCount(1);
  await expect(current(page)).toContainText("Red Zone");

  await phoneDrawer(page).getByRole("button", { name: "Filter plays" }).tap();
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

test("keeps the open Play's settings on the drawer's other page", async ({
  page,
}, testInfo) => {
  await openEditor(page);
  const drawer = await openPhoneDrawer(page, "Play details");
  await expect(rows(page)).toHaveCount(0);
  for (const name of [
    "This play",
    "Variations",
    "On the field",
    "Show on field",
    "Field profile",
  ]) {
    await expect(drawer.getByRole("region", { name })).toBeAttached();
  }
  await page.screenshot({
    path: testInfo.outputPath("phone-play-details.png"),
    animations: "disabled",
  });

  // The drawer opens on the page it was closed on.
  await drawer.getByRole("button", { name: "Close the sidebar" }).tap();
  await phoneBar(page).getByRole("button", { name: "Menu", exact: true }).tap();
  await expect(
    phoneDrawer(page).getByRole("radio", { name: "Play details" }),
  ).toBeChecked();
});

test("keeps the list and the foot in reach when the phone is sideways", async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await openEditor(page);
  const drawer = await openPhoneDrawer(page);
  const list = drawer.locator(".next-plays");
  await list.scrollIntoViewIfNeeded();
  // Two rows and more of the list at once.
  expect((await list.boundingBox())!.height).toBeGreaterThanOrEqual(136);
  await page.screenshot({
    path: testInfo.outputPath("phone-plays-sideways.png"),
    animations: "disabled",
  });
  const last = row(page, "Stick — Thunder — Red zone");
  await list.evaluate((node) => node.scrollTo(0, node.scrollHeight));
  await expect(last).toBeInViewport({ ratio: 1 });
  const settings = drawer.getByRole("button", { name: "Settings" });
  await settings.scrollIntoViewIfNeeded();
  await expect(settings).toBeInViewport({ ratio: 1 });
  await last.tap();
  await expect(drawn(page, "Stick — Thunder — Red zone")).toBeVisible();
});
