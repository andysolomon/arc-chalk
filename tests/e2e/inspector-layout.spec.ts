import type { Locator, Page } from "@playwright/test";

import { expect, savedOnDevice, test } from "./fixtures";
import { expectPlayName, renamePlay, unitCallRow } from "./next-inspector";
import { openPlayDetails } from "./next-chrome";

/**
 * Issue #64: the idle inspector leads with the coach's next action and folds
 * the rest away, so a formation, a concept and an assignment are all within
 * reach without scrolling past print or library settings — on the desktop
 * the review measured and on an iPad in landscape, with a long play name
 * and dense coaching notes.
 */
const LONG_NAME =
  "Trips Right Slot Motion — Stick Thunder Alert Smash vs Two-High Shell (Red Zone Only)";
const DENSE_NOTE =
  "Win the apex, throttle at 6 vs zone, carry to the far hash vs man, eyes on the Mike the whole way";

async function longPlay(page: Page): Promise<void> {
  await page.goto("/");
  await expectPlayName(page, "Stick — Thunder");
  await renamePlay(page, LONG_NAME);
  await expect(savedOnDevice(page)).toBeVisible();
}

const inspectorFits = async (page: Page) => {
  const inspector = page.getByRole("complementary", { name: "Play inspector" });
  await expect(inspector).toBeVisible();
  // Nothing spills sideways, whatever the viewport.
  expect(
    await inspector.evaluate(
      (node) => node.scrollWidth <= node.clientWidth + 1,
    ),
  ).toBe(true);
  return inspector;
};

for (const [label, viewport] of [
  ["reviewed desktop", { width: 1363, height: 936 }],
  ["iPad landscape", { width: 1194, height: 834 }],
] as const) {
  test.describe(label, () => {
    test.use({ viewport });

    test("keeps the unit's calls and the first men in reach, with formation and the library in Play details", async ({
      page,
    }) => {
      await longPlay(page);
      const inspector = await inspectorFits(page);
      const box = (await inspector.boundingBox())!;
      const within = async (target: Locator) => {
        const rect = (await target.boundingBox())!;
        expect(rect.y).toBeGreaterThanOrEqual(box.y);
        expect(rect.y + rect.height).toBeLessThanOrEqual(box.y + box.height);
      };
      await within(unitCallRow(page, "concept"));
      await within(unitCallRow(page, "line"));
      // The men who need a job follow, and all six are in reach.
      const men = inspector.getByRole("button", { name: /: No \w+ yet — / });
      await expect(men).toHaveCount(6);
      for (const man of await men.all()) await within(man);
      // Formation, the shadow and the library are rows in Play details
      // (ADR 0094).
      const details = await openPlayDetails(page);
      await expect(
        details.getByRole("button", {
          name: /Browse formations|Custom alignment|Formation/,
        }),
      ).toBeVisible();
      await expect(
        details.getByRole("button", { name: /^Library/ }),
      ).toBeVisible();
      await expect(
        inspector.getByRole("button", { name: /^Library/ }),
      ).toHaveCount(0);
      await expect(inspector.getByTitle("Browse formations — ⇧⌘F")).toHaveCount(
        0,
      );
      // Print, Field profile, Playbook settings and History moved into the
      // Settings overlay; they should not be folded disclosures on the
      // inspector any more.
      await expect(
        inspector.getByRole("button", { name: /^Print & export/ }),
      ).toHaveCount(0);
      await expect(
        inspector.getByRole("button", { name: /^Field$/ }),
      ).toHaveCount(0);
      await expect(
        inspector.getByRole("button", { name: /^Playbook settings/ }),
      ).toHaveCount(0);
      await expect(
        inspector.getByRole("button", { name: /^History/ }),
      ).toHaveCount(0);
      await expect(
        inspector.getByRole("button", { name: "Half field" }),
      ).toHaveCount(0);
      await page.screenshot({ path: test.info().outputPath("idle.png") });
    });

    test("shows what a Coach writes on a selected route with nothing to open, and takes a dense note", async ({
      page,
    }) => {
      await longPlay(page);
      await page
        .getByRole("list", { name: "Everything on the field" })
        .getByRole("button", { name: "X route" })
        .press("Enter");
      const inspector = await inspectorFits(page);
      const box = (await inspector.boundingBox())!;
      const note = inspector.getByRole("textbox", { name: "Coaching note" });
      for (const words of [
        inspector.getByRole("textbox", { name: "Assignment" }),
        inspector.getByRole("textbox", { name: "Conversion" }),
        note,
      ]) {
        const rect = (await words.boundingBox())!;
        expect(rect.y + rect.height).toBeLessThanOrEqual(box.y + box.height);
      }

      await note.fill(DENSE_NOTE);
      await note.press("Tab");
      // The route panel keeps a note to 90 characters, as it always did.
      await expect(note).toHaveValue(DENSE_NOTE.slice(0, 90));
      // Its timing and its style stay folded until asked for, and its depth
      // and what it ends in are at the top. A closed row keeps its controls
      // on the page, hidden until found, which WebKit and Chromium report
      // differently, so the row's own button says it is folded.
      for (const name of ["Timing", "Line"]) {
        await expect(
          inspector.getByRole("button", { name, exact: true }),
        ).toHaveAttribute("aria-expanded", "false");
      }
      await expect(
        inspector.getByRole("spinbutton", { name: "Depth" }),
      ).toBeVisible();
      await expect(
        inspector.getByRole("group", { name: "Ending", exact: true }),
      ).toBeVisible();
      await inspectorFits(page);
      await page.screenshot({ path: test.info().outputPath("route.png") });
    });
  });
}
