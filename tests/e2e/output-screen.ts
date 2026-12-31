import { expect, type Locator, type Page } from "@playwright/test";

/**
 * Print & export, for the specs that print from it (#329). It opens from
 * Share's "Print…" and lists each format as a radio under "Format".
 */

/** Opens the Share panel from the tab bar. */
export async function openOutputMenu(page: Page): Promise<Locator> {
  await page
    .getByRole("banner", { name: "Tab bar" })
    .getByRole("button", { name: "Share", exact: true })
    .click();
  const share = page.getByRole("dialog", { name: "Share" });
  await expect(share).toBeVisible();
  return share;
}

/** Opens Print & export, and returns the screen. */
export async function openPrintExport(page: Page): Promise<Locator> {
  const menu = await openOutputMenu(page);
  await menu.getByRole("menuitem", { name: "Print…" }).click();
  const output = page.getByRole("region", { name: "Print & export" });
  await expect(output).toBeVisible();
  return output;
}

/** Picks a format on the open screen by its name. */
export async function pickFormat(output: Locator, name: string): Promise<void> {
  await output
    .getByRole("radiogroup", { name: "Format" })
    .getByText(name, { exact: true })
    .click();
}

/** Picks a source on the open screen by its name, such as "Game plan". */
export async function pickSource(output: Locator, name: string): Promise<void> {
  await output
    .getByRole("radiogroup", { name: "Source" })
    .getByText(name, { exact: true })
    .click();
}

/** The paper as it prints. */
export const previewFrame = (page: Page) =>
  page.frameLocator('iframe[title="Preview"]');

/** Opens the current Play's Install page, and returns its preview. */
export async function installPreview(page: Page) {
  const output = await openPrintExport(page);
  await pickFormat(output, "Install page");
  return previewFrame(page);
}

/** Back to the editor from Print & export. */
export async function leavePrintExport(page: Page): Promise<void> {
  const output = page.getByRole("region", { name: "Print & export" });
  await output.getByRole("button", { name: "Back", exact: true }).click();
  await expect(output).toBeHidden();
}

/**
 * A choice in one of the screen's segmented rows, such as Detail's
 * "Coaching", drawn as a radio.
 */
export function segment(output: Locator, name: string): Locator {
  return output.getByRole("radio", { name, exact: true });
}
