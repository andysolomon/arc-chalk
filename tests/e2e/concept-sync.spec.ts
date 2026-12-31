import type { Page } from "@playwright/test";

import {
  expect,
  openBlankEditor,
  pinClock,
  savedOnDevice,
  test,
} from "./fixtures";
import {
  choosePlaybooks,
  openFormations,
  openVersions,
  playDetails,
} from "./next-chrome";
import {
  chooseInLibrary,
  openPlayByName,
  renameOpenPlay,
} from "./next-library";
import {
  saveState,
  settleFonts,
  syncAgain,
  twoSyncedDevices,
} from "./two-devices";

/**
 * A Playbook opens and saves on every device, whatever its Plays name (ADR
 * 0109). In the first test a Coach saves a variation of a Play, which makes a
 * Concept, and finds both under it on his other device. He renames the
 * variation there and the first device shows the new name. In the second he
 * removes a set he saved while a Play still stands in it, and goes on working.
 *
 * Ends on concept-on-the-other-device.png and set-removed.png.
 */

const viewport = { width: 1440, height: 960 };
const HEAD = "Outside Zone — Pull";
const CONCEPT = "Outside Zone";
const VARIATION = `${CONCEPT} — Trips Lt`;

const listed = (page: Page, name: string) =>
  page
    .getByRole("navigation", { name: "Sidebar" })
    .locator(`[data-play][title="${name}"]`);

async function arrives(page: Page, name: string): Promise<void> {
  await expect(async () => {
    await syncAgain(page);
    await expect(listed(page, name)).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout: 30_000 });
}

test("A variation saved on one device opens under its Concept on the other", async ({
  browser,
}, testInfo) => {
  test.skip(
    testInfo.project.name !== "chromium",
    "Sync is the same for every browser, so one run covers it.",
  );
  test.setTimeout(120_000);
  const { first, second, close } = await twoSyncedDevices(
    browser,
    viewport,
    {},
    undefined,
    pinClock,
  );
  try {
    await openPlayByName(first, HEAD);
    const snapshots = await openVersions(first);
    await snapshots.getByRole("button", { name: "Save as variation" }).click();
    const name = playDetails(first).getByRole("textbox", {
      name: "Variation name",
    });
    await name.fill("Trips Lt");
    await name.press("Enter");
    await expect(listed(first, VARIATION)).toBeVisible();
    await expect(saveState(first)).toHaveText("Synced", { timeout: 15_000 });

    await arrives(second, VARIATION);
    await choosePlaybooks(second);
    await chooseInLibrary(second, /^Concepts/);
    const main = second.getByRole("main", { name: "Playbooks" });
    const card = main.locator(".pb-card").filter({
      has: second.getByText(CONCEPT, { exact: true }),
    });
    await expect(card).toContainText("2 plays");
    await expect(card.locator("img, svg").first()).toBeVisible();
    await settleFonts(second);
    await second.screenshot({
      path: testInfo.outputPath("concept-on-the-other-device.png"),
    });

    // The Playbook takes an edit there, and the first device gets it.
    await card.getByRole("button").click();
    await main
      .locator(".pb-card", { hasText: "Trips Lt" })
      .locator(".pb-card-open")
      .click();
    await expect(
      second.getByRole("img", { name: `${VARIATION} football play` }),
    ).toBeVisible();
    await renameOpenPlay(second, "Trips Lt Pull");
    await expect(saveState(second)).toHaveText("Synced", { timeout: 15_000 });
    await openPlayByName(first, "Four Verticals");
    await arrives(first, "Trips Lt Pull");
  } finally {
    await close();
  }
});

test("Removing a saved set leaves the Playbook of a Play that stands in it open", async ({
  page: first,
  context,
}, testInfo) => {
  let page = first;
  await openBlankEditor(page);
  let formations = await openFormations(page);
  await formations.getByText("Gun Trips Right", { exact: true }).click();
  await expect(page.locator("[data-scene-player]")).toHaveCount(11);

  formations = await openFormations(page);
  await formations
    .getByRole("textbox", { name: "Save the offense on the field as" })
    .fill("Friday Trips");
  await formations.getByRole("button", { name: "Save", exact: true }).click();
  await formations.getByRole("tab", { name: "Mine" }).click();
  await formations
    .getByRole("button", { name: "Friday Trips", exact: true })
    .click();
  await expect(formations).toBeHidden();
  await renameOpenPlay(page, "From my set");
  await expect(savedOnDevice(page)).toBeVisible();

  formations = await openFormations(page);
  await formations.getByRole("tab", { name: "Mine" }).click();
  await formations.getByRole("button", { name: "Remove Friday Trips" }).click();
  await expect(formations.getByText("Friday Trips")).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(formations).toBeHidden();

  // The next edit saves, and the Playbook is all there after a reload.
  await renameOpenPlay(page, "Set gone, Play here");
  await expect(savedOnDevice(page)).toBeVisible();
  // A new tab, because opening the first one again would empty the device.
  await page.close();
  page = await context.newPage();
  await page.goto("/");
  await expect(
    page.getByRole("img", { name: "Set gone, Play here football play" }),
  ).toBeVisible();
  await choosePlaybooks(page);
  await expect(
    page
      .getByRole("main", { name: "Playbooks" })
      .locator(".pb-card")
      .filter({ has: page.getByText("Set gone, Play here", { exact: true }) }),
  ).toBeVisible();
  await settleFonts(page);
  await page.screenshot({ path: testInfo.outputPath("set-removed.png") });
});
