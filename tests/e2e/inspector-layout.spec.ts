import type { Page } from "@playwright/test";

import {
  expect,
  openViewAndLibrary,
  savedOnDevice,
  shellUnderTest,
  test,
} from "./fixtures";
import { expectPlayName, openNextFold, renamePlay } from "./next-inspector";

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

    test("keeps the play call and the first men in reach, with formation and the library in the sidebar", async ({
      page,
    }) => {
      await longPlay(page);
      const inspector = await inspectorFits(page);
      const box = (await inspector.boundingBox())!;
      const within = async (name: RegExp) => {
        const target = inspector.getByRole("button", { name });
        const rect = (await target.boundingBox())!;
        expect(rect.y).toBeGreaterThanOrEqual(box.y);
        expect(rect.y + rect.height).toBeLessThanOrEqual(box.y + box.height);
      };
      await within(/^No concept yet/);
      await within(/^No line call yet/);
      // The roster follows: the first man's row is in reach.
      await within(/^X: /);
      // Formation, the shadow and the library are sidebar rows (ADR 0058);
      // the library folds under View & library (ADR 0074). The new shell's
      // sidebar shows the library row on its Play page.
      const sidebar = page.getByRole("navigation", { name: "Sidebar" });
      if (shellUnderTest === "old") await openViewAndLibrary(page);
      await expect(
        sidebar.getByRole("button", {
          name: /Browse formations|Custom alignment|Formation/,
        }),
      ).toBeVisible();
      await expect(
        sidebar.getByRole("button", { name: /^Library/ }),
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

    test("puts the assignment first on a selected route and takes a dense note", async ({
      page,
    }) => {
      await longPlay(page);
      await page
        .getByRole("list", { name: "Everything on the field" })
        .getByRole("button", { name: "X route" })
        .press("Enter");
      const inspector = await inspectorFits(page);
      // The new shell keeps the Assignment and the note under Coaching
      // note, below the timing, as board 04 draws them.
      await openNextFold(inspector, "Coaching note");
      const box = (await inspector.boundingBox())!;
      const assignment = inspector.getByRole("textbox", { name: "Assignment" });
      const rect = (await assignment.boundingBox())!;
      expect(rect.y + rect.height).toBeLessThanOrEqual(box.y + box.height);

      const note = inspector.getByRole("textbox", { name: "Coaching note" });
      await note.fill(DENSE_NOTE);
      await note.press("Tab");
      // The route panel keeps a note to 90 characters, as it always did.
      await expect(note).toHaveValue(DENSE_NOTE.slice(0, 90));
      // Line style and timing stay folded until asked for. Board 04 puts
      // the timing at the top of the new shell's panel.
      if (shellUnderTest === "old") {
        await expect(inspector.getByLabel("Dashed")).toHaveCount(0);
        await expect(inspector.getByLabel("Delay")).toHaveCount(0);
        await inspector.getByRole("button", { name: /^Advanced/ }).click();
      } else {
        // A closed "+" row keeps its controls on the page, hidden until
        // found, which WebKit and Chromium report differently. The row's
        // own button says it is folded.
        await expect(
          inspector.getByRole("button", { name: "Line style and ending" }),
        ).toHaveAttribute("aria-expanded", "false");
      }
      await expect(inspector.getByLabel("Delay")).toBeVisible();
      await inspectorFits(page);
      await page.screenshot({ path: test.info().outputPath("route.png") });
    });
  });
}
