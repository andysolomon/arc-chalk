import { expect, openViewAndLibrary, shellUnderTest, test } from "./fixtures";

/**
 * ADR 0058: the right inspector is assignments only. What is not about what
 * a man is asked to do — formation, ball, the shadow, library, layers, print,
 * field — lives in the sidebar or in Settings, on a desktop, an iPad and a
 * phone alike.
 */
const VIEWPORTS = [
  ["reviewed desktop", { width: 1363, height: 936 }, false],
  ["iPad landscape", { width: 1194, height: 834 }, false],
  ["phone", { width: 390, height: 844 }, true],
] as const;

for (const [label, viewport, phone] of VIEWPORTS) {
  test.describe(label, () => {
    test.use({
      viewport,
      ...(phone
        ? { hasTouch: true, isMobile: true, deviceScaleFactor: 2 }
        : {}),
    });

    test("keeps the inspector to the play call and the men", async ({
      page,
    }) => {
      test.skip(
        phone && shellUnderTest === "next",
        "The new shell's phone sheet and drawer are boards 11 to 17; phone-shell-editor.spec.ts covers them in the new shell",
      );
      await page.goto("/");
      const inspector = page.getByRole("complementary", {
        name: "Play inspector",
      });
      await expect(inspector).toBeVisible();
      if (phone) {
        await expect(inspector).toHaveAttribute("data-sheet", "peek");
        await page.getByRole("button", { name: "Show all assignments" }).tap();
        await expect(inspector).toHaveAttribute("data-sheet", "full");
      }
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
        inspector.getByRole("textbox", { name: "Tag under" }),
      ).toBeVisible();
      await expect(inspector.getByText("Quick routes")).toBeVisible();
      await expect(
        inspector.getByRole("button", { name: /^Quick blocks/ }),
      ).toBeVisible();
      await expect(inspector.getByTitle("Browse formations — ⇧⌘F")).toHaveCount(
        0,
      );
      await expect(
        inspector.getByRole("button", { name: /^Print/ }),
      ).toHaveCount(0);

      // Those things are the sidebar's: docked on a desktop, a drawer off ≡
      // on a phone.
      if (phone) {
        await page.getByRole("button", { name: "Open the sidebar" }).tap();
      }
      const sidebar = page.getByRole("navigation", { name: "Sidebar" });
      await expect(sidebar).toBeVisible();
      if (shellUnderTest === "next") {
        // Board 02's sidebar: the set, the shadow, the ball and the library
        // on its Play page, what the field shows on its Field page, and
        // Settings and Shortcuts at its foot.
        for (const name of [
          /^Formation/,
          /^Shadow defense/,
          /^Ball on/,
          /^Library/,
          /^Settings/,
          /^Shortcuts/,
        ]) {
          await expect(sidebar.getByRole("button", { name })).toBeVisible();
        }
        await sidebar.getByRole("radio", { name: "Field" }).click();
        await expect(
          sidebar.getByRole("region", { name: "Show on field" }),
        ).toBeVisible();
        await expect(
          sidebar.getByRole("button", { name: /^Type of play/ }),
        ).toHaveCount(0);
        await expect(
          sidebar.getByRole("button", { name: "Print & export" }),
        ).toHaveCount(0);
        await page.screenshot({
          path: test.info().outputPath("sidebar-field-page.png"),
        });
        return;
      }
      await expect(sidebar.getByTitle("Browse formations — ⇧⌘F")).toBeVisible();
      for (const name of [
        /^Ball on/,
        /^Shadow defense/,
        /^Settings/,
        /^Help/,
      ]) {
        await expect(sidebar.getByRole("button", { name })).toBeVisible();
      }
      // Show on field and the Library fold under View & library; the Play
      // type is the header pill's alone (ADR 0074).
      await openViewAndLibrary(page);
      for (const name of [/^Show on field/, /^Library/]) {
        await expect(sidebar.getByRole("button", { name })).toBeVisible();
      }
      await expect(
        sidebar.getByRole("button", { name: /^Type of play/ }),
      ).toHaveCount(0);
      // Print & export is the header's, except in a phone's drawer, whose
      // header has no room for it.
      await expect(
        sidebar.getByRole("button", { name: "Print & export" }),
      ).toHaveCount(phone ? 1 : 0);
    });
  });
}
