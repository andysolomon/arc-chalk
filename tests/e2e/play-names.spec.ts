import type { Locator, Page } from "@playwright/test";

import { SYNC_DEBOUNCE_MS } from "@chalk/contracts";

import { startLocalCloud, type LocalCloud } from "../cloud/local-cloud";
import {
  expect,
  openBlankEditor,
  openSeededEditor,
  savedOnDevice,
  startNewPlay,
  test,
} from "./fixtures";
import { historyCommand, openFormations } from "./next-chrome";
import {
  conceptRow,
  expectPlayName,
  newPlayInBrowser,
  putDownSet,
  renamePlay,
} from "./next-inspector";
import { nextPlayAction, nextPlayNames, toPlaybooks } from "./next-library";
import { settleFonts } from "./two-devices";
import { startWorkerApp } from "./worker-app";

/**
 * A Play the Coach has not named is called what is on the field (ADR 0105):
 * the set, the concept, the front and the coverage, read on this device.
 * Routes he drew by hand are named by a model in Chalk's cloud when he is
 * signed in. The model is the one part here that is not real. A name he
 * types is his. The editor with the name on its tab is each run's artifact.
 */

async function pick(browser: Locator, name: string) {
  await browser.getByText(name, { exact: true }).click();
  await expect(browser).toBeHidden();
  await putDownSet(browser.page());
}

async function concept(page: Page, name: string) {
  await (await conceptRow(page)).click();
  const cards = page.getByRole("dialog", { name: "Concepts" });
  await cards.getByRole("button", { name, exact: true }).click();
  await expect(cards).toBeHidden();
}

test("a new play is named for the set and the concept on it until the Coach names it", async ({
  page,
}, testInfo) => {
  await openBlankEditor(page);
  await pick(await newPlayInBrowser(page, "offensive"), "Gun Doubles Right");
  await expectPlayName(page, "Gun Doubles Right");
  await concept(page, "Stick");
  await expectPlayName(page, "Stick — Gun Doubles Right");

  // The name goes with the edit that gave it, in one Undo.
  const undo = historyCommand(page, "Undo");
  await undo.click();
  await expectPlayName(page, "Gun Doubles Right");
  await expect(page.locator("[data-scene-path-group]")).toHaveCount(0);
  await historyCommand(page, "Redo").click();
  await expectPlayName(page, "Stick — Gun Doubles Right");

  // A second one like it is told apart by a number.
  await pick(await newPlayInBrowser(page, "offensive"), "Gun Doubles Right");
  await concept(page, "Stick");
  await expectPlayName(page, "Stick — Gun Doubles Right 2");
  await settleFonts(page);
  await page.screenshot({
    path: testInfo.outputPath("named-for-the-field.png"),
  });

  // Once he names it, a new set changes the men and not the name.
  await renamePlay(page, "Thunder");
  await pick(await openFormations(page), "Gun Trips Right");
  await expect(savedOnDevice(page)).toBeVisible();
  await expectPlayName(page, "Thunder");
});

test("a defensive play is named for its front and the coverage it is changed to", async ({
  page,
}, testInfo) => {
  await openBlankEditor(page);
  await pick(await newPlayInBrowser(page, "defensive"), "Nickel Cover 1");
  await expectPlayName(page, "Nickel Cover 1");
  await page
    .getByRole("navigation", { name: "Drawing tools" })
    .getByRole("button", { name: "Add or change the coverage", exact: true })
    .click();
  const cards = page.getByRole("dialog", { name: "Coverages" });
  await cards.getByRole("button", { name: "Cover 3", exact: true }).click();
  await expect(cards).toBeHidden();
  await expectPlayName(page, "Nickel Cover 3");
  await settleFonts(page);
  await page.screenshot({
    path: testInfo.outputPath("named-for-the-coverage.png"),
  });
});

test("a play brought back from the Trash keeps its name to itself", async ({
  page,
}, testInfo) => {
  await openSeededEditor(page);
  await pick(await newPlayInBrowser(page, "offensive"), "Gun Doubles Right");
  await expectPlayName(page, "Gun Doubles Right");
  await pick(await newPlayInBrowser(page, "offensive"), "Gun Trips Right");
  await expect(savedOnDevice(page)).toBeVisible();

  await toPlaybooks(page);
  await nextPlayAction(page, "Gun Doubles Right", "Delete…");
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Delete play" })
    .click();
  await expect(
    nextPlayNames(page).getByText("Gun Doubles Right", { exact: true }),
  ).toHaveCount(0);
  await page.locator(".pb-toast").getByRole("button", { name: "Undo" }).click();
  await expect(
    nextPlayNames(page).getByText("Gun Doubles Right", { exact: true }),
  ).toBeVisible();

  await pick(await newPlayInBrowser(page, "offensive"), "Gun Doubles Right");
  await expectPlayName(page, "Gun Doubles Right 2");
  await settleFonts(page);
  await page.screenshot({
    path: testInfo.outputPath("named-beside-a-restored-play.png"),
  });
});

/** Draws a route by hand off a man: up `stem` pixels, then across to its end. */
async function drawByHand(
  page: Page,
  letter: string,
  stem: number,
  end: { readonly x: number; readonly y: number },
) {
  const man = page
    .locator("[data-scene-player]")
    .and(page.getByLabel(new RegExp(`^${letter}\\b`)));
  const box = await man.boundingBox();
  if (!box) throw new Error(`${letter} is not on the field.`);
  const at = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  await page.mouse.click(at.x, at.y);
  await page.keyboard.press("r");
  await page.mouse.click(at.x, at.y - stem);
  await page.mouse.click(at.x + end.x, at.y - stem + end.y);
  await page.keyboard.press("Enter");
  await page.keyboard.press("Escape");
}

test.describe("signed in to Chalk's cloud", () => {
  test.skip(
    ({ browserName }) => browserName !== "chromium",
    "The cloud is the same for every browser, so one run covers it.",
  );
  // One after the other, because each starts an app server on the same cache.
  test.describe.configure({ mode: "default", timeout: 120_000 });

  let cloud: LocalCloud;
  let app: Awaited<ReturnType<typeof startWorkerApp>>;
  let asked: string[];
  let answer: () => string;

  test.beforeEach(async () => {
    asked = [];
    answer = () => "Slant Flat";
    cloud = await startLocalCloud({
      model: (input) => {
        asked.push(JSON.stringify(input));
        return { choices: [{ message: { content: answer() } }] };
      },
    });
    app = await startWorkerApp(cloud, "chalk-spec.apps.googleusercontent.com");
  });

  test.afterEach(async () => {
    await app.close();
    await cloud.dispose();
  });

  /** Waits past the pause before a push, then for the push. */
  async function synced(page: Page) {
    await page.waitForTimeout(SYNC_DEBOUNCE_MS + 250);
    await expect(page.getByRole("status", { name: "Synced" })).toBeVisible({
      timeout: 15_000,
    });
  }

  async function slantAndFlat(page: Page) {
    // The Worker's sign-in for specs, from the page, so the browser keeps the
    // session cookie as it does a Coach's.
    await page.goto(app.origin);
    const signedIn = await page.evaluate(async () => {
      const response = await fetch("/api/auth/test", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ subject: "coach_names" }),
      });
      return response.status;
    });
    expect(signedIn).toBe(200);
    await page.reload();
    await expect(page.getByRole("status", { name: "Synced" })).toBeVisible({
      timeout: 60_000,
    });
    // Each edit waits for the one before it to sync. Two saves of a Play in
    // one push conflict with each other today (FindingOwnEditsConflict in
    // the verify-sync skill), and that is not what this spec is about.
    const browser = await newPlayInBrowser(page, "offensive");
    await synced(page);
    await pick(browser, "Gun Doubles Right");
    await expectPlayName(page, "Gun Doubles Right");
    await synced(page);
    await drawByHand(page, "X", 40, { x: 70, y: -70 });
    await synced(page);
    await drawByHand(page, "H", 10, { x: -80, y: -6 });
    await expect(page.locator("[data-scene-path-group]")).toHaveCount(2);
  }

  test("a model names the routes the Coach drew by hand, once he pauses", async ({
    page,
  }, testInfo) => {
    await slantAndFlat(page);
    await expect(
      page.getByRole("img", {
        name: "Slant Flat — Gun Doubles Right football play",
      }),
    ).toBeVisible({ timeout: 20_000 });
    await expectPlayName(page, "Slant Flat — Gun Doubles Right");
    expect(asked).toHaveLength(1);
    expect(asked[0]).toContain("X (left): slant");
    expect(asked[0]).toContain("H (left): flat");
    await settleFonts(page);
    await page.screenshot({
      path: testInfo.outputPath("named-by-the-model.png"),
    });

    // The idea stays through a change of set, and nobody is asked again.
    await synced(page);
    await pick(await openFormations(page), "Gun Trips Right");
    await expectPlayName(page, "Slant Flat — Gun Trips Right");

    // One Undo takes the set back, and one more the last route.
    await historyCommand(page, "Undo").click();
    await expectPlayName(page, "Slant Flat — Gun Doubles Right");
    await historyCommand(page, "Undo").click();
    await expect(page.locator("[data-scene-path-group]")).toHaveCount(1);
    await expectPlayName(page, "Gun Doubles Right");

    // Naming it made no conflict with the Coach's own edits.
    await expect(
      page.getByRole("button", { name: /^Conflict Inbox/ }),
    ).toBeHidden();
  });

  test("a play keeps the name read off it when the model has none", async ({
    page,
  }, testInfo) => {
    answer = () => "I can't tell what this play is.";
    await slantAndFlat(page);
    await expect.poll(() => asked.length, { timeout: 15_000 }).toBe(1);
    await synced(page);
    await expectPlayName(page, "Gun Doubles Right");

    // A name the Coach gave is never sent for another.
    await startNewPlay(page, "offensive");
    await synced(page);
    await renamePlay(page, "Thunder");
    await synced(page);
    await pick(await openFormations(page), "Gun Doubles Right");
    await synced(page);
    await drawByHand(page, "X", 40, { x: 70, y: -70 });
    await synced(page);
    await drawByHand(page, "H", 10, { x: -80, y: -6 });
    await page.waitForTimeout(4_000);
    await expectPlayName(page, "Thunder");
    expect(asked).toHaveLength(1);
    await settleFonts(page);
    await page.screenshot({
      path: testInfo.outputPath("the-coachs-name.png"),
    });
  });
});
