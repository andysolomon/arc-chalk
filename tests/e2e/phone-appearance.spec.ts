import { expect, openSeededEditor, shellUnderTest, test } from "./fixtures";
import { openPhoneSettings } from "./next-phone";

/**
 * Dark on a phone (ADR 0061, ADR 0083): Settings is a page with pill tabs,
 * and Appearance is one of them. Picking Dark turns the header, the tools,
 * the assignments sheet and the field dark. The test ends with screenshots
 * of the Settings page and of the editor in the dark. The new shell (#280)
 * opens Settings from its drawer straight on Appearance, picks Dark from
 * its Chrome theme radios, and paints its phone bar and field its own dark.
 */
test.use({ viewport: { width: 390, height: 844 } });

test("picks Dark from the Settings page and the field goes dark with it", async ({
  page,
}, testInfo) => {
  await page.emulateMedia({ colorScheme: "light" });
  await openSeededEditor(page);
  if (shellUnderTest === "next") {
    const settings = await openPhoneSettings(page);
    await settings
      .getByRole("radiogroup", { name: "Chrome theme" })
      .getByRole("radio", { name: "Dark" })
      .tap();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await settings.screenshot({
      path: testInfo.outputPath("phone-settings-appearance.png"),
    });
    await settings.getByRole("button", { name: "Close" }).tap();
    await expect(settings).toHaveCount(0);
    const paint = (selector: string, property: "backgroundColor" | "fill") =>
      page
        .locator(selector)
        .first()
        .evaluate((node, name) => getComputedStyle(node)[name], property);
    expect(await paint("header.next-phone-bar", "backgroundColor")).toBe(
      "rgb(20, 20, 21)",
    );
    expect(await paint(".field-paper", "fill")).toBe("rgb(20, 20, 21)");
    await page.screenshot({
      path: testInfo.outputPath("phone-editor-dark.png"),
    });
    return;
  }
  await expect(page.locator("header.topbar.phone-topbar")).toBeVisible();

  // Settings is the gear at the foot of the sidebar's drawer (ADR 0074).
  await page.getByRole("button", { name: "Open the sidebar" }).tap();
  await page
    .getByRole("navigation", { name: "Sidebar" })
    .getByRole("button", { name: "Settings", exact: true })
    .tap();
  const settings = page.getByRole("dialog", { name: "Settings" });
  await settings.getByRole("tab", { name: "Appearance" }).tap();
  await settings
    .getByRole("group", { name: "Theme" })
    .getByRole("button", { name: "Dark" })
    .tap();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await settings.screenshot({
    path: testInfo.outputPath("phone-settings-appearance.png"),
  });
  await settings.getByRole("button", { name: "Close" }).tap();
  await expect(settings).toHaveCount(0);

  const color = (selector: string, property: "backgroundColor" | "fill") =>
    page
      .locator(selector)
      .first()
      .evaluate((node, name) => getComputedStyle(node)[name], property);
  expect(await color("header.topbar", "backgroundColor")).toBe(
    "rgb(17, 17, 17)",
  );
  expect(await color(".field-paper", "fill")).toBe("rgb(24, 24, 24)");

  await page.screenshot({ path: testInfo.outputPath("phone-editor-dark.png") });
});
