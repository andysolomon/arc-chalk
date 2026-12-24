import { expect, test } from "./fixtures";
import { openFieldControls } from "./next-chrome";

/**
 * ADR 0058: the right inspector is assignments only. What is not about what
 * a man is asked to do — formation, ball, the shadow, library, layers, print,
 * field — lives in the sidebar or in Settings, on a desktop and an iPad.
 * phone-shell-editor.spec.ts covers the phone's sheet and drawer.
 */
const VIEWPORTS = [
  ["reviewed desktop", { width: 1363, height: 936 }],
  ["iPad landscape", { width: 1194, height: 834 }],
] as const;

for (const [label, viewport] of VIEWPORTS) {
  test.describe(label, () => {
    test.use({ viewport });

    test("keeps the inspector to the play call and the men", async ({
      page,
    }) => {
      await page.goto("/");
      const inspector = page.getByRole("complementary", {
        name: "Play inspector",
      });
      await expect(inspector).toBeVisible();
      await expect(inspector.getByText("Assignments")).toBeVisible();
      await expect(
        inspector.getByRole("button", { name: /Concept ›/ }),
      ).toBeVisible();
      await expect(
        inspector.getByRole("button", { name: /Line call ›/ }),
      ).toBeVisible();
      await expect(inspector.getByText("Skill", { exact: true })).toBeVisible();
      await expect(inspector.getByText("Line", { exact: true })).toBeVisible();

      // Nothing about the play's setup, the field or the outputs.
      for (const name of [
        /Browse formations/,
        /^Formation/,
        /^Ball on/,
        /^Shadow/,
        /^Library/,
        /^Layers/,
        /^Show on/,
        /^Print/,
        /^Field$/,
        /^Half field/,
        /^History/,
        /^Playbook settings/,
        /^Commands/,
        /^Shortcuts/,
      ]) {
        await expect(inspector.getByRole("button", { name })).toHaveCount(0);
      }
      await expect(inspector.getByTitle("Browse formations — ⇧⌘F")).toHaveCount(
        0,
      );
      await expect(inspector.getByTitle("Browse defenses — ⇧⌘D")).toHaveCount(
        0,
      );

      // A man's row opens his panel, which is his alone.
      await inspector.getByRole("button", { name: /^Y: / }).click();
      await expect(
        inspector.getByRole("region", { name: "Assignment", exact: true }),
      ).toBeVisible();
      for (const name of ["Route", "Motion", "Block"]) {
        await expect(
          inspector.getByRole("button", { name, exact: true }),
        ).toBeVisible();
      }
      await expect(inspector.getByTitle("Browse formations — ⇧⌘F")).toHaveCount(
        0,
      );
      await expect(
        inspector.getByRole("button", { name: /^Print/ }),
      ).toHaveCount(0);

      // Those things are the Play's own settings, in Play details (ADR
      // 0094): the set, the shadow, the ball, the library and what the
      // field shows.
      const details = await openFieldControls(page);
      for (const name of [
        /^Formation/,
        /^Shadow defense/,
        /^Ball on/,
        /^Library/,
        /^Show on field/,
      ]) {
        await expect(details.getByRole("button", { name })).toBeVisible();
      }
      await expect(
        details.getByRole("button", { name: /^Type of play/ }),
      ).toHaveCount(0);
      await expect(
        details.getByRole("button", { name: "Print & export" }),
      ).toHaveCount(0);
      // Settings and Shortcuts stand at the sidebar's foot.
      const sidebar = page.getByRole("navigation", { name: "Sidebar" });
      for (const name of ["Settings", "Shortcuts"]) {
        await expect(
          sidebar.getByRole("button", { name, exact: true }),
        ).toBeVisible();
      }
      await page.screenshot({
        path: test.info().outputPath("play-details.png"),
      });
    });
  });
}
