import { expect, openSeededEditor, test } from "./fixtures";
import { openPhoneSettings } from "./next-phone";

/**
 * Dark on a phone (ADR 0061, ADR 0083): the list of Plays opens Settings straight
 * on Appearance, Dark is picked from its Chrome theme radios, and the phone
 * bar and the field turn dark. The test ends with screenshots of the
 * Settings page and of the editor in the dark.
 */
test.use({ viewport: { width: 390, height: 844 } });

test("picks Dark from the Settings page and the field goes dark with it", async ({
  page,
}, testInfo) => {
  await page.emulateMedia({ colorScheme: "light" });
  await openSeededEditor(page);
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
});
